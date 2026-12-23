-- Sales: the seller builds the order, the cashier confirms the payment, and stock and cash book follow.

alter type public.movement_kind add value 'sale';
alter type public.movement_kind add value 'sale_return';

create type public.order_status as enum ('open', 'paid', 'cancelled');
create type public.payment_method as enum ('cash', 'pix', 'debit', 'credit');
create type public.cash_category as enum (
  'part_sale', 'service_appliance', 'service_refrigeration', 'service_workshop', 'service_external',
  'other_income', 'expense', 'cash_supply', 'cash_withdrawal'
);
create type public.invoice_status as enum ('simulated', 'blocked', 'cancelled');

create table public.settings (
  id boolean primary key default true check (id),
  -- Percent of the order an employee may take off alone. The owner has no limit.
  employee_discount_limit numeric(5, 2) not null default 10 check (employee_discount_limit between 0 and 100),
  -- Percent a repair technician gets. An employee may give it on orders marked as a technician's.
  technician_discount numeric(5, 2) not null default 20 check (technician_discount between 0 and 100)
);
insert into public.settings default values;

create table public.orders (
  -- Chosen by the device, so sending the same order twice never creates two.
  id uuid primary key,
  number bigint generated always as identity unique,
  store_id smallint not null references public.stores (id),
  status public.order_status not null default 'open',
  customer_name text,
  customer_document text check (customer_document ~ '^([0-9]{11}|[0-9A-Z]{12}[0-9]{2})$'),
  technician boolean not null default false,
  subtotal numeric(12, 2) not null,
  discount numeric(12, 2) not null default 0 check (discount >= 0),
  total numeric(12, 2) not null check (total >= 0),
  seller_id uuid references auth.users (id) on delete set null,
  seller_name text not null,
  cashier_id uuid references auth.users (id) on delete set null,
  cashier_name text,
  cancelled_by text,
  cancel_reason text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  cancelled_at timestamptz
);
create index orders_open_idx on public.orders (store_id, created_at) where status = 'open';
create index orders_seller_idx on public.orders (seller_id);
create index orders_cashier_idx on public.orders (cashier_id);

create table public.order_items (
  order_id uuid not null references public.orders (id) on delete cascade,
  line smallint not null,
  part_id uuid not null references public.parts (id),
  -- Store where the part is taken from. May be the other one.
  source_store_id smallint not null references public.stores (id),
  code text not null,
  name text not null,
  unit text not null,
  quantity numeric(12, 3) not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price > 0),
  total numeric(12, 2) not null,
  primary key (order_id, line)
);
create index order_items_part_idx on public.order_items (part_id);
create index order_items_source_idx on public.order_items (source_store_id);

create table public.cash_sessions (
  id bigint generated always as identity primary key,
  store_id smallint not null references public.stores (id),
  opening_amount numeric(12, 2) not null check (opening_amount >= 0),
  opened_by text not null,
  opened_at timestamptz not null default now(),
  expected_amount numeric(12, 2),
  counted_amount numeric(12, 2) check (counted_amount >= 0),
  closed_by text,
  closed_at timestamptz,
  note text
);
create unique index one_open_session_per_store on public.cash_sessions (store_id) where closed_at is null;
create index cash_sessions_store_idx on public.cash_sessions (store_id, opened_at desc);

create table public.cash_entries (
  id bigint generated always as identity primary key,
  store_id smallint not null references public.stores (id),
  session_id bigint not null references public.cash_sessions (id),
  category public.cash_category not null,
  method public.payment_method not null,
  -- Positive came in, negative went out.
  amount numeric(12, 2) not null check (amount <> 0),
  description text,
  order_id uuid references public.orders (id),
  reverses_id bigint unique references public.cash_entries (id),
  actor_id uuid references auth.users (id) on delete set null,
  actor_name text not null,
  created_at timestamptz not null default now()
);
create index cash_entries_store_idx on public.cash_entries (store_id, created_at desc);
create index cash_entries_session_idx on public.cash_entries (session_id);
create index cash_entries_order_idx on public.cash_entries (order_id);
create index cash_entries_actor_idx on public.cash_entries (actor_id);

-- No tax value yet: this only shows whether the sale could become a real receipt.
create table public.invoices (
  order_id uuid primary key references public.orders (id),
  store_id smallint not null references public.stores (id),
  status public.invoice_status not null,
  blocked_parts text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index invoices_store_idx on public.invoices (store_id, created_at desc);

alter table public.stock_movements add column order_id uuid references public.orders (id);
create index stock_movements_order_idx on public.stock_movements (order_id);

-- Row level security ----------------------------------------------------

create function private.can_read_store(p_store smallint) returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce(private.my_role() in ('owner', 'accountant') or private.my_store() = p_store, false) $$;
revoke execute on function private.can_read_store(smallint) from public, anon;
grant execute on function private.can_read_store(smallint) to authenticated;

alter table public.settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.cash_sessions enable row level security;
alter table public.cash_entries enable row level security;
alter table public.invoices enable row level security;

create policy "staff read settings" on public.settings for select to authenticated
  using ((select private.my_role()) is not null);
create policy "read orders of my stores" on public.orders for select to authenticated
  using (private.can_read_store(store_id));
create policy "read items of my stores" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id));
create policy "read cash sessions of my stores" on public.cash_sessions for select to authenticated
  using (private.can_read_store(store_id));
create policy "read cash entries of my stores" on public.cash_entries for select to authenticated
  using (private.can_read_store(store_id));
create policy "read invoices of my stores" on public.invoices for select to authenticated
  using (private.can_read_store(store_id));

revoke all on public.settings, public.orders, public.order_items, public.cash_sessions, public.cash_entries, public.invoices
  from anon, authenticated;
grant select on public.settings, public.orders, public.order_items, public.cash_sessions, public.cash_entries, public.invoices
  to authenticated;
grant all on public.settings, public.orders, public.order_items, public.cash_sessions, public.cash_entries, public.invoices
  to service_role;

create trigger audit_settings after update on public.settings for each row execute function private.audit_update();

-- Helpers ---------------------------------------------------------------

create function private.my_name() returns text
language sql stable security definer set search_path = ''
as $$ select coalesce((select full_name from public.profiles where user_id = (select auth.uid())), 'Sistema') $$;

drop function private.apply_movement(uuid, smallint, numeric, public.movement_kind, text, uuid);
create function private.apply_movement(
  p_part uuid, p_store smallint, p_delta numeric, p_kind public.movement_kind,
  p_note text default null, p_transfer uuid default null, p_order uuid default null
) returns numeric
language plpgsql security definer set search_path = ''
as $$
declare
  v_balance numeric;
begin
  insert into public.stock as s (part_id, store_id, quantity)
  values (p_part, p_store, p_delta)
  on conflict (part_id, store_id) do update set quantity = s.quantity + excluded.quantity
  returning quantity into v_balance;

  insert into public.stock_movements
    (part_id, store_id, kind, delta, balance, note, transfer_id, order_id, actor_id, actor_name)
  values (p_part, p_store, p_kind, p_delta, v_balance, nullif(trim(p_note), ''), p_transfer, p_order, auth.uid(), private.my_name());
  return v_balance;
end $$;

-- The open session of a store, locked so it cannot close in the middle of a payment.
create function private.open_session(p_store smallint) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_id bigint;
begin
  select id into v_id from public.cash_sessions where store_id = p_store and closed_at is null for share;
  if v_id is null then
    raise exception 'O caixa está fechado. Abra o caixa primeiro.' using errcode = '22023';
  end if;
  return v_id;
end $$;

-- Orders ----------------------------------------------------------------

-- Creates the order, or replaces it while nobody has paid.
-- p_items: [{part_id, quantity, source_store_id, unit_price}]. The price only counts for parts without one.
create function public.save_order(
  p_id uuid, p_store smallint, p_items jsonb, p_discount numeric default 0,
  p_customer_name text default null, p_customer_document text default null, p_technician boolean default false
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_subtotal numeric(12, 2);
  v_discount numeric(12, 2) := round(coalesce(p_discount, 0), 2);
  v_limit numeric;
  v_missing text;
begin
  perform private.require_store(p_store);
  select * into v_order from public.orders where id = p_id for update;
  if v_order.id is not null and (v_order.status <> 'open' or v_order.store_id <> p_store) then
    raise exception 'Este pedido já foi pago ou cancelado.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 200 then
    raise exception 'Coloque pelo menos uma peça no pedido.' using errcode = '22023';
  end if;

  if v_order.id is null then
    insert into public.orders (id, store_id, subtotal, total, seller_id, seller_name)
    values (p_id, p_store, 0, 0, auth.uid(), private.my_name());
  end if;
  delete from public.order_items where order_id = p_id;

  select p.name into v_missing
    from jsonb_to_recordset(p_items) as x(part_id uuid, unit_price numeric)
    left join public.parts p on p.id = x.part_id
   where p.id is null or not p.active or (coalesce(p.price, 0) <= 0.10 and coalesce(round(x.unit_price, 2), 0) <= 0)
   limit 1;
  if found then
    raise exception 'Informe o preço de %.', coalesce(v_missing, 'todas as peças') using errcode = '22023';
  end if;

  if exists (select 1 from jsonb_to_recordset(p_items) as x(quantity numeric) where coalesce(round(x.quantity, 3), 0) <= 0) then
    raise exception 'Confira as quantidades do pedido.' using errcode = '22023';
  end if;

  insert into public.order_items
    (order_id, line, part_id, source_store_id, code, name, unit, quantity, unit_price, total)
  select p_id, x.line, p.id, coalesce(x.source_store_id, p_store), p.code, p.name, p.unit, round(x.quantity, 3), price.value,
         round(round(x.quantity, 3) * price.value, 2)
    from (select (i.item ->> 'part_id')::uuid as part_id, (i.item ->> 'quantity')::numeric as quantity,
                 (i.item ->> 'source_store_id')::smallint as source_store_id,
                 (i.item ->> 'unit_price')::numeric as unit_price, i.line
            from jsonb_array_elements(p_items) with ordinality as i(item, line)) x
    join public.parts p on p.id = x.part_id
   cross join lateral (select case when p.price > 0.10 then p.price else round(x.unit_price, 2) end as value) price;

  select sum(total) into v_subtotal from public.order_items where order_id = p_id;
  if v_discount < 0 or v_discount > v_subtotal then
    raise exception 'O desconto não pode ser maior que o pedido.' using errcode = '22023';
  end if;
  if private.my_role() = 'employee' then
    select case when p_technician then greatest(employee_discount_limit, technician_discount) else employee_discount_limit end
      into v_limit from public.settings;
    if v_discount > round(v_subtotal * v_limit / 100, 2) then
      raise exception 'O desconto máximo é de %. Peça para o dono liberar.', rtrim(to_char(v_limit, 'FM990D99'), '.,') || '%'
        using errcode = '42501';
    end if;
  end if;

  update public.orders
     set technician = coalesce(p_technician, false), subtotal = v_subtotal, discount = v_discount, total = v_subtotal - v_discount,
         customer_name = nullif(trim(p_customer_name), ''),
         customer_document = nullif(p_customer_document, '')
   where id = p_id
  returning * into v_order;
  return v_order.number;
end $$;

-- p_payments: [{method, amount}], adding up to the total of the order.
-- p_total is what the cashier saw on screen, in case the seller changed the order meanwhile.
create function public.pay_order(p_order uuid, p_total numeric, p_payments jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_session bigint;
  v_blocked text[];
  i record;
  v_transfer uuid;
begin
  select * into v_order from public.orders where id = p_order for update;
  if v_order.id is null then
    raise exception 'Pedido não encontrado.' using errcode = 'P0002';
  end if;
  perform private.require_store(v_order.store_id);
  if v_order.status = 'paid' then
    raise exception 'Este pedido já foi pago.' using errcode = '22023';
  elsif v_order.status = 'cancelled' then
    raise exception 'Este pedido foi cancelado.' using errcode = '22023';
  end if;
  if v_order.total is distinct from p_total then
    raise exception 'O pedido mudou. Confira o novo valor antes de receber.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_payments) is distinct from 'array'
     or exists (select 1 from jsonb_to_recordset(p_payments) as x(amount numeric) where coalesce(round(x.amount, 2), 0) <= 0)
     or coalesce((select sum(round(x.amount, 2)) from jsonb_to_recordset(p_payments) as x(amount numeric)), 0) <> v_order.total then
    raise exception 'A soma dos pagamentos precisa ser igual ao total.' using errcode = '22023';
  end if;
  v_session := private.open_session(v_order.store_id);

  insert into public.cash_entries (store_id, session_id, category, method, amount, order_id, actor_id, actor_name)
  select v_order.store_id, v_session, 'part_sale', x.method, sum(round(x.amount, 2)), p_order, auth.uid(), private.my_name()
    from jsonb_to_recordset(p_payments) as x(method public.payment_method, amount numeric)
   group by x.method;

  -- Lock every stock row in a fixed order, so two sales of the same parts cannot deadlock.
  insert into public.stock (part_id, store_id)
  select distinct part_id, store from public.order_items, unnest(array[source_store_id, v_order.store_id]) store
   where order_id = p_order order by 1, 2
  on conflict do nothing;
  perform 1 from public.stock s
   where exists (select 1 from public.order_items oi
                  where oi.order_id = p_order and oi.part_id = s.part_id
                    and s.store_id in (oi.source_store_id, v_order.store_id))
   order by s.part_id, s.store_id for update;

  for i in select * from public.order_items where order_id = p_order order by line loop
    if i.source_store_id <> v_order.store_id then
      v_transfer := gen_random_uuid();
      perform private.apply_movement(i.part_id, i.source_store_id, -i.quantity, 'transfer_out', 'Pedido ' || v_order.number, v_transfer, p_order);
      perform private.apply_movement(i.part_id, v_order.store_id, i.quantity, 'transfer_in', 'Pedido ' || v_order.number, v_transfer, p_order);
    end if;
    perform private.apply_movement(i.part_id, v_order.store_id, -i.quantity, 'sale', 'Pedido ' || v_order.number, null, p_order);
  end loop;

  update public.orders
     set status = 'paid', paid_at = now(), cashier_id = auth.uid(), cashier_name = private.my_name()
   where id = p_order;

  -- Without a trusted NCM the real receipt would be refused.
  select coalesce(array_agg(distinct oi.name order by oi.name), '{}') into v_blocked
    from public.order_items oi left join public.part_taxes t on t.part_id = oi.part_id
   where oi.order_id = p_order and (t.ncm is null or t.status = 'doubtful');
  insert into public.invoices (order_id, store_id, status, blocked_parts)
  values (p_order, v_order.store_id, case when v_blocked = '{}' then 'simulated' else 'blocked' end::public.invoice_status, v_blocked);
end $$;

-- Anyone in the store may cancel. A paid order needs a reason, and who did it is recorded.
create function public.cancel_order(p_order uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_session bigint;
  i record;
begin
  select * into v_order from public.orders where id = p_order for update;
  if v_order.id is null then
    raise exception 'Pedido não encontrado.' using errcode = 'P0002';
  end if;
  perform private.require_store(v_order.store_id);
  if v_order.status = 'cancelled' then
    raise exception 'Este pedido já foi cancelado.' using errcode = '22023';
  end if;

  if v_order.status = 'paid' then
    if nullif(trim(p_reason), '') is null then
      raise exception 'Escreva o motivo do cancelamento.' using errcode = '22023';
    end if;
    v_session := private.open_session(v_order.store_id);
    insert into public.cash_entries
      (store_id, session_id, category, method, amount, description, order_id, reverses_id, actor_id, actor_name)
    select store_id, v_session, category, method, -amount, 'Venda cancelada: ' || trim(p_reason), order_id, id, auth.uid(), private.my_name()
      from public.cash_entries where order_id = p_order and reverses_id is null;
    -- The part stays in the store that sold it, even if it came from the other one.
    for i in select * from public.order_items where order_id = p_order order by part_id, line loop
      perform private.apply_movement(i.part_id, v_order.store_id, i.quantity, 'sale_return', 'Pedido ' || v_order.number, null, p_order);
    end loop;
    update public.invoices set status = 'cancelled' where order_id = p_order;
  end if;

  update public.orders
     set status = 'cancelled', cancelled_at = now(), cancelled_by = private.my_name(), cancel_reason = nullif(trim(p_reason), '')
   where id = p_order;
end $$;

-- Cash ------------------------------------------------------------------

create function public.open_cash(p_store smallint, p_amount numeric) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_store(p_store);
  if p_amount is null or p_amount < 0 then
    raise exception 'Informe quanto tem de troco na gaveta.' using errcode = '22023';
  end if;
  insert into public.cash_sessions (store_id, opening_amount, opened_by) values (p_store, p_amount, private.my_name());
exception when unique_violation then
  raise exception 'O caixa desta loja já está aberto.' using errcode = '23505';
end $$;

create function private.cash_in_drawer(p_session bigint) returns numeric
language sql stable security definer set search_path = ''
as $$
  select s.opening_amount + coalesce((select sum(e.amount) from public.cash_entries e
                                       where e.session_id = s.id and e.method = 'cash'), 0)
    from public.cash_sessions s where s.id = p_session
$$;

create function public.close_cash(p_store smallint, p_counted numeric, p_note text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_id bigint;
begin
  perform private.require_store(p_store);
  if p_counted is null or p_counted < 0 then
    raise exception 'Conte o dinheiro da gaveta e informe o valor.' using errcode = '22023';
  end if;
  -- Waits for payments being confirmed right now.
  select id into v_id from public.cash_sessions where store_id = p_store and closed_at is null for update;
  if v_id is null then
    raise exception 'O caixa já está fechado.' using errcode = '22023';
  end if;
  update public.cash_sessions
     set expected_amount = private.cash_in_drawer(v_id), counted_amount = p_counted,
         closed_by = private.my_name(), closed_at = now(), note = nullif(trim(p_note), '')
   where id = v_id;
end $$;

-- Everything that is not a sale: services, expenses, money put in or taken from the drawer.
create function public.add_cash_entry(
  p_store smallint, p_category public.cash_category, p_method public.payment_method, p_amount numeric, p_description text default null
) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_store(p_store);
  if p_category = 'part_sale' then
    raise exception 'Venda de peça entra pelo pedido.' using errcode = '22023';
  end if;
  if p_amount is null or round(p_amount, 2) <= 0 then
    raise exception 'Informe um valor maior que zero.' using errcode = '22023';
  end if;
  if p_category in ('expense', 'other_income') and nullif(trim(p_description), '') is null then
    raise exception 'Escreva do que se trata.' using errcode = '22023';
  end if;
  insert into public.cash_entries (store_id, session_id, category, method, amount, description, actor_id, actor_name)
  values (
    p_store, private.open_session(p_store), p_category,
    case when p_category in ('cash_supply', 'cash_withdrawal') then 'cash' else p_method end,
    case when p_category in ('expense', 'cash_withdrawal') then -round(p_amount, 2) else round(p_amount, 2) end,
    nullif(trim(p_description), ''), auth.uid(), private.my_name()
  );
end $$;

-- Mistakes are never erased: an opposite entry is added and both stay in the book.
create function public.reverse_cash_entry(p_entry bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_entry public.cash_entries;
begin
  perform private.require_role('owner');
  select * into v_entry from public.cash_entries where id = p_entry;
  if v_entry.id is null or v_entry.order_id is not null or v_entry.reverses_id is not null then
    raise exception 'Este lançamento não pode ser desfeito por aqui.' using errcode = '22023';
  end if;
  insert into public.cash_entries (store_id, session_id, category, method, amount, description, reverses_id, actor_id, actor_name)
  values (v_entry.store_id, private.open_session(v_entry.store_id), v_entry.category, v_entry.method, -v_entry.amount,
          'Lançamento desfeito', v_entry.id, auth.uid(), private.my_name());
exception when unique_violation then
  raise exception 'Este lançamento já foi desfeito.' using errcode = '23505';
end $$;

create function public.set_discounts(p_employee_limit numeric, p_technician numeric) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_role('owner');
  if p_employee_limit is null or p_technician is null
     or p_employee_limit not between 0 and 100 or p_technician not between 0 and 100 then
    raise exception 'Informe um valor entre 0 e 100.' using errcode = '22023';
  end if;
  update public.settings set employee_discount_limit = p_employee_limit, technician_discount = p_technician where id;
end $$;

grant execute on function
  public.save_order(uuid, smallint, jsonb, numeric, text, text, boolean),
  public.pay_order(uuid, numeric, jsonb),
  public.cancel_order(uuid, text),
  public.open_cash(smallint, numeric),
  public.close_cash(smallint, numeric, text),
  public.add_cash_entry(smallint, public.cash_category, public.payment_method, numeric, text),
  public.reverse_cash_entry(bigint),
  public.set_discounts(numeric, numeric)
to authenticated;
