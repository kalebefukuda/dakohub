-- Repairs: service order from arrival to delivery. Parts leave the stock when used, money comes in on delivery.

alter type public.movement_kind add value 'repair_use';
alter type public.movement_kind add value 'repair_return';

create type public.repair_status as enum ('received', 'quoted', 'approved', 'ready', 'refused', 'delivered', 'cancelled');

create table public.technicians (
  id smallint generated always as identity primary key,
  name text not null check (trim(name) <> ''),
  active boolean not null default true
);

-- Printed on the delivery receipt. Empty means nothing is printed.
alter table public.settings add column repair_warranty_days smallint check (repair_warranty_days between 1 and 3650);

create table public.repairs (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  store_id smallint not null references public.stores (id),
  status public.repair_status not null default 'received',
  -- Where the service goes in the cash book.
  category public.cash_category not null
    check (category in ('service_appliance', 'service_refrigeration', 'service_workshop', 'service_external')),
  customer_name text not null check (trim(customer_name) <> ''),
  customer_phone text check (customer_phone ~ '^[0-9]{10,11}$'),
  appliance text not null check (trim(appliance) <> ''),
  brand_model text,
  defect text not null check (trim(defect) <> ''),
  accessories text,
  technician_id smallint references public.technicians (id),
  diagnosis text,
  labor numeric(12, 2) not null default 0 check (labor >= 0),
  parts_total numeric(12, 2) not null default 0 check (parts_total >= 0),
  -- What the customer pays: labor and parts, or only the fee when the quote was refused.
  total numeric(12, 2) not null default 0 check (total >= 0),
  -- Empty until the customer agrees. A higher quote needs a new answer.
  approved_total numeric(12, 2),
  warranty_days smallint,
  created_by text not null,
  created_at timestamptz not null default now(),
  delivered_by text,
  delivered_at timestamptz,
  cancelled_by text,
  cancel_reason text,
  cancelled_at timestamptz
);
create index repairs_store_idx on public.repairs (store_id, status, created_at);
create index repairs_technician_idx on public.repairs (technician_id);

create table public.repair_items (
  repair_id uuid not null references public.repairs (id) on delete cascade,
  part_id uuid not null references public.parts (id),
  line smallint not null,
  code text not null,
  name text not null,
  unit text not null,
  quantity numeric(12, 3) not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price > 0),
  total numeric(12, 2) not null,
  -- True while the part is out of the stock because of this repair.
  used boolean not null default false,
  primary key (repair_id, part_id)
);
create index repair_items_part_idx on public.repair_items (part_id);

alter table public.cash_entries add column repair_id uuid references public.repairs (id);
create index cash_entries_repair_idx on public.cash_entries (repair_id);

-- Row level security ----------------------------------------------------

alter table public.technicians enable row level security;
alter table public.repairs enable row level security;
alter table public.repair_items enable row level security;

create policy "staff read technicians" on public.technicians for select to authenticated
  using ((select private.my_role()) is not null);
-- Repairs hold customer phones. The accountant only needs the cash book.
create policy "store reads its repairs" on public.repairs for select to authenticated
  using ((select private.my_role()) = 'owner'
         or ((select private.my_role()) = 'employee' and store_id = (select private.my_store())));
create policy "store reads its repair items" on public.repair_items for select to authenticated
  using (exists (select 1 from public.repairs r where r.id = repair_id));

revoke all on public.technicians, public.repairs, public.repair_items from anon, authenticated;
grant select on public.technicians, public.repairs, public.repair_items to authenticated;
grant all on public.technicians, public.repairs, public.repair_items to service_role;

create trigger audit_repairs after update on public.repairs for each row execute function private.audit_update();

-- Helpers ---------------------------------------------------------------

-- The repair, locked, after checking the store and that it is in one of the expected steps.
create function private.lock_repair(p_repair uuid, variadic p_allowed public.repair_status[]) returns public.repairs
language plpgsql security definer set search_path = ''
as $$
declare
  v_repair public.repairs;
begin
  select * into v_repair from public.repairs where id = p_repair for update;
  if v_repair.id is null then
    raise exception 'Conserto não encontrado.' using errcode = 'P0002';
  end if;
  perform private.require_store(v_repair.store_id);
  if not (v_repair.status = any (p_allowed)) then
    raise exception 'Este conserto já mudou de situação. Atualize a tela e confira.' using errcode = '22023';
  end if;
  return v_repair;
end $$;

create function private.return_repair_parts(p_repair public.repairs) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  i record;
begin
  for i in select * from public.repair_items where repair_id = p_repair.id and used order by part_id loop
    perform private.apply_movement(i.part_id, p_repair.store_id, i.quantity, 'repair_return', 'Conserto ' || p_repair.number);
  end loop;
  update public.repair_items set used = false where repair_id = p_repair.id and used;
end $$;

-- Repairs ---------------------------------------------------------------

-- Without p_id a new repair is opened.
create function public.save_repair(
  p_store smallint, p_category public.cash_category, p_customer_name text, p_customer_phone text,
  p_appliance text, p_brand_model text, p_defect text, p_accessories text, p_id uuid default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid := p_id;
begin
  perform private.require_store(p_store);
  if nullif(trim(p_customer_name), '') is null or nullif(trim(p_appliance), '') is null or nullif(trim(p_defect), '') is null then
    raise exception 'Preencha o cliente, o aparelho e o defeito.' using errcode = '22023';
  end if;
  if nullif(p_customer_phone, '') !~ '^[0-9]{10,11}$' then
    raise exception 'Confira o telefone. Ele precisa ter o DDD.' using errcode = '22023';
  end if;
  if p_category is null or p_category not in ('service_appliance', 'service_refrigeration', 'service_workshop', 'service_external') then
    raise exception 'Escolha o tipo de serviço.' using errcode = '22023';
  end if;

  if v_id is null then
    insert into public.repairs (store_id, category, customer_name, appliance, defect, created_by)
    values (p_store, p_category, trim(p_customer_name), trim(p_appliance), trim(p_defect), private.my_name())
    returning id into v_id;
  else
    perform private.lock_repair(v_id, 'received', 'quoted', 'approved', 'ready', 'refused');
  end if;
  update public.repairs
     set category = p_category, customer_name = trim(p_customer_name), customer_phone = nullif(p_customer_phone, ''),
         appliance = trim(p_appliance), brand_model = nullif(trim(p_brand_model), ''),
         defect = trim(p_defect), accessories = nullif(trim(p_accessories), '')
   where id = v_id;
  return v_id;
end $$;

-- p_items: [{part_id, quantity, unit_price}]. A part already quoted keeps its price, so the customer pays what was agreed.
-- Otherwise the price comes from the register, and unit_price only counts for parts without one.
create function public.save_repair_quote(
  p_repair uuid, p_diagnosis text, p_labor numeric, p_items jsonb, p_technician smallint default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_repair public.repairs;
  v_labor numeric(12, 2) := round(coalesce(p_labor, 0), 2);
  v_parts numeric(12, 2);
  v_missing text;
begin
  v_repair := private.lock_repair(p_repair, 'received', 'quoted', 'approved');
  if v_labor < 0 then
    raise exception 'Confira o valor da mão de obra.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 200 then
    raise exception 'Confira as peças do orçamento.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_to_recordset(p_items) as x(quantity numeric) where coalesce(round(x.quantity, 3), 0) <= 0)
     or (select count(*) <> count(distinct x.part_id) from jsonb_to_recordset(p_items) as x(part_id uuid)) then
    raise exception 'Confira as quantidades do orçamento.' using errcode = '22023';
  end if;
  select i.name into v_missing from public.repair_items i
   where i.repair_id = p_repair and i.used
     and not exists (select 1 from jsonb_to_recordset(p_items) as x(part_id uuid, quantity numeric)
                      where x.part_id = i.part_id and round(x.quantity, 3) = i.quantity)
   limit 1;
  if found then
    raise exception '% já foi usada. Devolva ao estoque antes de mudar.', v_missing using errcode = '22023';
  end if;
  select p.name into v_missing
    from jsonb_to_recordset(p_items) as x(part_id uuid, unit_price numeric)
    left join public.parts p on p.id = x.part_id
    left join public.repair_items i on i.repair_id = p_repair and i.part_id = x.part_id
   where p.id is null or (i.part_id is null and not p.active)
      or (coalesce(p.price, 0) <= 0.10 and coalesce(round(x.unit_price, 2), 0) <= 0)
   limit 1;
  if found then
    raise exception 'Informe o preço de %.', coalesce(v_missing, 'todas as peças') using errcode = '22023';
  end if;

  delete from public.repair_items i
   where i.repair_id = p_repair
     and not exists (select 1 from jsonb_to_recordset(p_items) as x(part_id uuid) where x.part_id = i.part_id);
  insert into public.repair_items as i (repair_id, part_id, line, code, name, unit, quantity, unit_price, total)
  select p_repair, p.id, x.line, p.code, p.name, p.unit, x.quantity, price.value, round(x.quantity * price.value, 2)
    from (select (e.item ->> 'part_id')::uuid as part_id, round((e.item ->> 'quantity')::numeric, 3) as quantity,
                 (e.item ->> 'unit_price')::numeric as unit_price, e.line
            from jsonb_array_elements(p_items) with ordinality as e(item, line)) x
    join public.parts p on p.id = x.part_id
    left join public.repair_items old on old.repair_id = p_repair and old.part_id = p.id
   cross join lateral (select case when coalesce(p.price, 0) <= 0.10 then round(x.unit_price, 2)
                                   else coalesce(old.unit_price, p.price) end as value) price
  on conflict (repair_id, part_id) do update
     set line = excluded.line, quantity = excluded.quantity, unit_price = excluded.unit_price, total = excluded.total;

  select coalesce(sum(total), 0) into v_parts from public.repair_items where repair_id = p_repair;
  update public.repairs
     set technician_id = p_technician, diagnosis = nullif(trim(p_diagnosis), ''),
         labor = v_labor, parts_total = v_parts, total = v_labor + v_parts,
         status = case when v_repair.status = 'approved' and v_labor + v_parts <= v_repair.approved_total
                       then 'approved' else 'quoted' end::public.repair_status
   where id = p_repair;
end $$;

-- p_total is the quote seen on screen, in case someone changed it meanwhile.
create function public.approve_repair(p_repair uuid, p_total numeric) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_repair public.repairs;
begin
  v_repair := private.lock_repair(p_repair, 'quoted', 'refused');
  if v_repair.labor + v_repair.parts_total is distinct from p_total then
    raise exception 'O orçamento mudou. Confira o novo valor com o cliente.' using errcode = '22023';
  end if;
  update public.repairs set status = 'approved', total = p_total, approved_total = p_total where id = p_repair;
end $$;

-- The customer said no, or gave up halfway. Parts go back to the stock.
create function public.refuse_repair(p_repair uuid, p_fee numeric default 0) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_repair public.repairs;
begin
  v_repair := private.lock_repair(p_repair, 'quoted', 'approved');
  if p_fee is null or p_fee < 0 then
    raise exception 'Confira o valor da taxa.' using errcode = '22023';
  end if;
  perform private.return_repair_parts(v_repair);
  update public.repairs set status = 'refused', total = round(p_fee, 2), approved_total = null where id = p_repair;
end $$;

create function public.use_repair_part(p_repair uuid, p_part uuid, p_used boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_repair public.repairs;
  v_item public.repair_items;
begin
  if p_used then
    v_repair := private.lock_repair(p_repair, 'approved');
  else
    v_repair := private.lock_repair(p_repair, 'quoted', 'approved');
  end if;
  select * into v_item from public.repair_items where repair_id = p_repair and part_id = p_part;
  if v_item.part_id is null then
    raise exception 'Esta peça não está mais no orçamento.' using errcode = 'P0002';
  end if;
  -- Tapping twice must not move the stock twice.
  if v_item.used is not distinct from p_used then
    return;
  end if;
  perform private.apply_movement(p_part, v_repair.store_id, case when p_used then -v_item.quantity else v_item.quantity end,
    case when p_used then 'repair_use' else 'repair_return' end::public.movement_kind, 'Conserto ' || v_repair.number);
  update public.repair_items set used = p_used where repair_id = p_repair and part_id = p_part;
end $$;

create function public.finish_repair(p_repair uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text;
begin
  perform private.lock_repair(p_repair, 'approved');
  select name into v_name from public.repair_items where repair_id = p_repair and not used order by line limit 1;
  if found then
    raise exception '% não foi marcada como usada. Marque ou tire do orçamento.', v_name using errcode = '22023';
  end if;
  update public.repairs set status = 'ready' where id = p_repair;
end $$;

create function public.reopen_repair(p_repair uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.lock_repair(p_repair, 'ready');
  update public.repairs set status = 'approved' where id = p_repair;
end $$;

-- p_payments: [{method, amount}], adding up to the total. Empty when there is nothing to pay.
create function public.deliver_repair(p_repair uuid, p_total numeric, p_payments jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_repair public.repairs;
  v_session bigint;
  v_parts_left numeric(12, 2);
  v_part numeric(12, 2);
  i record;
begin
  v_repair := private.lock_repair(p_repair, 'ready', 'refused');
  if v_repair.total is distinct from p_total then
    raise exception 'O valor mudou. Confira antes de receber.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_payments) is distinct from 'array'
     or exists (select 1 from jsonb_to_recordset(p_payments) as x(amount numeric) where coalesce(round(x.amount, 2), 0) <= 0)
     or coalesce((select sum(round(x.amount, 2)) from jsonb_to_recordset(p_payments) as x(amount numeric)), 0) <> v_repair.total then
    raise exception 'A soma dos pagamentos precisa ser igual ao total.' using errcode = '22023';
  end if;

  if v_repair.total > 0 then
    v_session := private.open_session(v_repair.store_id);
    -- Parts and service are separate in the book, so a split payment fills the parts first.
    v_parts_left := case when v_repair.status = 'refused' then 0 else v_repair.parts_total end;
    for i in select x.method, sum(round(x.amount, 2)) as amount
               from jsonb_to_recordset(p_payments) as x(method public.payment_method, amount numeric)
              group by x.method order by x.method loop
      v_part := least(i.amount, v_parts_left);
      v_parts_left := v_parts_left - v_part;
      insert into public.cash_entries (store_id, session_id, category, method, amount, description, repair_id, actor_id, actor_name)
      select v_repair.store_id, v_session, e.category, i.method, e.amount, 'Conserto ' || v_repair.number, p_repair, auth.uid(), private.my_name()
        from (values ('part_sale'::public.cash_category, v_part), (v_repair.category, i.amount - v_part)) as e(category, amount)
       where e.amount > 0;
    end loop;
  end if;

  update public.repairs
     set status = 'delivered', delivered_at = now(), delivered_by = private.my_name(),
         warranty_days = case when v_repair.status = 'ready' then (select repair_warranty_days from public.settings) end
   where id = p_repair;
end $$;

-- Takes the money out of the book and puts the repair back where it was. The parts stay used.
create function public.undo_repair_delivery(p_repair uuid, p_reason text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_repair public.repairs;
begin
  v_repair := private.lock_repair(p_repair, 'delivered');
  if nullif(trim(p_reason), '') is null then
    raise exception 'Escreva o motivo.' using errcode = '22023';
  end if;
  if v_repair.total > 0 then
    -- A repair may be paid, undone and paid again: only what is not reversed yet counts.
    insert into public.cash_entries
      (store_id, session_id, category, method, amount, description, repair_id, reverses_id, actor_id, actor_name)
    select e.store_id, s.id, e.category, e.method, -e.amount, 'Conserto ' || v_repair.number || ' desfeito: ' || trim(p_reason),
           p_repair, e.id, auth.uid(), private.my_name()
      from public.cash_entries e, (select private.open_session(v_repair.store_id) as id) s
     where e.repair_id = p_repair and e.reverses_id is null
       and not exists (select 1 from public.cash_entries r where r.reverses_id = e.id);
  end if;
  update public.repairs
     set status = case when approved_total is null then 'refused' else 'ready' end::public.repair_status,
         delivered_at = null, delivered_by = null, warranty_days = null
   where id = p_repair;
end $$;

create function public.cancel_repair(p_repair uuid, p_reason text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_repair public.repairs;
begin
  v_repair := private.lock_repair(p_repair, 'received', 'quoted', 'approved', 'ready', 'refused');
  if nullif(trim(p_reason), '') is null then
    raise exception 'Escreva o motivo do cancelamento.' using errcode = '22023';
  end if;
  perform private.return_repair_parts(v_repair);
  update public.repairs
     set status = 'cancelled', cancelled_at = now(), cancelled_by = private.my_name(), cancel_reason = trim(p_reason)
   where id = p_repair;
end $$;

-- Settings --------------------------------------------------------------

create function public.add_technician(p_name text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_role('owner');
  if nullif(trim(p_name), '') is null then
    raise exception 'Escreva o nome do técnico.' using errcode = '22023';
  end if;
  insert into public.technicians (name) values (trim(p_name));
end $$;

create function public.set_technician_active(p_technician smallint, p_active boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_role('owner');
  update public.technicians set active = p_active where id = p_technician;
end $$;

create function public.set_repair_warranty(p_days smallint default null) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_role('owner');
  if p_days not between 1 and 3650 then
    raise exception 'Informe a garantia em dias, ou deixe em branco.' using errcode = '22023';
  end if;
  update public.settings set repair_warranty_days = p_days where id;
end $$;

-- Same as before, but money from a repair is only undone on the repair itself.
create or replace function public.reverse_cash_entry(p_entry bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_entry public.cash_entries;
begin
  perform private.require_role('owner');
  select * into v_entry from public.cash_entries where id = p_entry;
  if v_entry.id is null or v_entry.order_id is not null or v_entry.repair_id is not null or v_entry.reverses_id is not null then
    raise exception 'Este lançamento não pode ser desfeito por aqui.' using errcode = '22023';
  end if;
  insert into public.cash_entries (store_id, session_id, category, method, amount, description, reverses_id, actor_id, actor_name)
  values (v_entry.store_id, private.open_session(v_entry.store_id), v_entry.category, v_entry.method, -v_entry.amount,
          'Lançamento desfeito', v_entry.id, auth.uid(), private.my_name());
exception when unique_violation then
  raise exception 'Este lançamento já foi desfeito.' using errcode = '23505';
end $$;

grant execute on function
  public.save_repair(smallint, public.cash_category, text, text, text, text, text, text, uuid),
  public.save_repair_quote(uuid, text, numeric, jsonb, smallint),
  public.approve_repair(uuid, numeric),
  public.refuse_repair(uuid, numeric),
  public.use_repair_part(uuid, uuid, boolean),
  public.finish_repair(uuid),
  public.reopen_repair(uuid),
  public.deliver_repair(uuid, numeric, jsonb),
  public.undo_repair_delivery(uuid, text),
  public.cancel_repair(uuid, text),
  public.add_technician(text),
  public.set_technician_active(smallint, boolean),
  public.set_repair_warranty(smallint)
to authenticated;
