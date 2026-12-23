-- Purchases: a draft is checked by the owner, and only then adds stock, updates cost and creates the bills.
-- Everything here shows cost, so only the owner reads it.

alter type public.movement_kind add value 'purchase';
alter type public.movement_kind add value 'purchase_return';

create type public.purchase_status as enum ('draft', 'received', 'cancelled');

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  document text unique check (document ~ '^([0-9]{11}|[0-9A-Z]{12}[0-9]{2})$'),
  created_at timestamptz not null default now()
);

-- What each supplier calls our parts, learned when a purchase is received.
create table public.supplier_parts (
  supplier_id uuid not null references public.suppliers (id) on delete cascade,
  supplier_code text not null,
  -- The unit they sell by, such as CX. Another unit needs another answer.
  unit text not null,
  part_id uuid not null references public.parts (id) on delete cascade,
  pack numeric(12, 3) not null check (pack > 0),
  primary key (supplier_id, supplier_code, unit)
);
create index supplier_parts_part_idx on public.supplier_parts (part_id);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity unique,
  store_id smallint not null references public.stores (id),
  supplier_id uuid not null references public.suppliers (id),
  status public.purchase_status not null default 'draft',
  invoice_key text check (invoice_key ~ '^[0-9A-Z]{44}$'),
  invoice_number text,
  issued_on date,
  -- What is paid to the supplier, with freight, taxes and discount.
  total numeric(12, 2) not null check (total >= 0),
  -- [{due_on, amount}]. They become bills when the purchase is received.
  installments jsonb not null default '[]',
  created_by text not null,
  created_at timestamptz not null default now(),
  received_by text,
  received_at timestamptz,
  cancelled_by text,
  cancelled_at timestamptz
);
-- The same invoice never enters twice.
create unique index purchases_invoice_idx on public.purchases (invoice_key) where status <> 'cancelled';
create index purchases_store_idx on public.purchases (store_id, status, created_at desc);
create index purchases_supplier_idx on public.purchases (supplier_id);

create table public.purchase_items (
  purchase_id uuid not null references public.purchases (id) on delete cascade,
  line smallint not null,
  supplier_code text,
  description text not null check (trim(description) <> ''),
  unit text not null,
  quantity numeric(12, 4) not null check (quantity > 0),
  total numeric(12, 2) not null check (total >= 0),
  -- Empty until somebody says which part it is.
  part_id uuid references public.parts (id),
  -- How many of our units come in each of theirs: a box of 12 is 12, a 50 m roll is 50.
  pack numeric(12, 3) not null default 1 check (pack > 0),
  -- False for what the store uses and does not sell, such as cleaning supplies.
  stocked boolean not null default true,
  primary key (purchase_id, line)
);
create index purchase_items_part_idx on public.purchase_items (part_id);

create table public.bills (
  id uuid primary key default gen_random_uuid(),
  store_id smallint not null references public.stores (id),
  -- Empty for bills such as rent and electricity, when the owner does not name anyone.
  supplier_id uuid references public.suppliers (id),
  purchase_id uuid references public.purchases (id),
  description text not null check (trim(description) <> ''),
  due_on date not null,
  amount numeric(12, 2) not null check (amount > 0),
  paid_on date,
  -- May differ from the amount because of interest or discount.
  paid_amount numeric(12, 2) check (paid_amount > 0),
  paid_by text,
  created_by text not null,
  created_at timestamptz not null default now(),
  cancelled_by text,
  cancelled_at timestamptz,
  constraint paid_together check ((paid_on is null) = (paid_amount is null)),
  constraint paid_or_cancelled check (paid_on is null or cancelled_at is null)
);
create index bills_open_idx on public.bills (due_on) where paid_on is null and cancelled_at is null;
create index bills_store_idx on public.bills (store_id, paid_on);
create index bills_supplier_idx on public.bills (supplier_id);
create index bills_purchase_idx on public.bills (purchase_id);

alter table public.cash_entries add column bill_id uuid references public.bills (id);
create index cash_entries_bill_idx on public.cash_entries (bill_id);

create trigger audit_bills after update on public.bills for each row execute function private.audit_update();

-- Row level security ----------------------------------------------------

alter table public.suppliers enable row level security;
alter table public.supplier_parts enable row level security;
alter table public.purchases enable row level security;
alter table public.purchase_items enable row level security;
alter table public.bills enable row level security;

create policy "owner reads suppliers" on public.suppliers for select to authenticated
  using ((select private.my_role()) = 'owner');
create policy "owner reads supplier parts" on public.supplier_parts for select to authenticated
  using ((select private.my_role()) = 'owner');
create policy "owner reads purchases" on public.purchases for select to authenticated
  using ((select private.my_role()) = 'owner');
create policy "owner reads purchase items" on public.purchase_items for select to authenticated
  using ((select private.my_role()) = 'owner');
create policy "owner reads bills" on public.bills for select to authenticated
  using ((select private.my_role()) = 'owner');

revoke all on public.suppliers, public.supplier_parts, public.purchases, public.purchase_items, public.bills from anon, authenticated;
grant select on public.suppliers, public.supplier_parts, public.purchases, public.purchase_items, public.bills to authenticated;
grant all on public.suppliers, public.supplier_parts, public.purchases, public.purchase_items, public.bills to service_role;

-- Helpers ---------------------------------------------------------------

create function private.today() returns date
language sql stable set search_path = ''
as $$ select (now() at time zone 'America/Cuiaba')::date $$;

-- The document decides. Without one, the same name is the same supplier.
create function private.supplier_for(p_name text, p_document text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_document text := nullif(trim(p_document), '');
  v_id uuid;
begin
  if nullif(trim(p_name), '') is null then
    raise exception 'Escreva o nome do fornecedor.' using errcode = '22023';
  end if;
  if v_document is not null then
    select id into v_id from public.suppliers where document = v_document;
  end if;
  if v_id is null then
    select id into v_id from public.suppliers
     where private.normalize(name) = private.normalize(trim(p_name)) and (v_document is null or document is null)
     order by created_at limit 1;
    if v_id is null then
      insert into public.suppliers (name, document) values (trim(p_name), v_document) returning id into v_id;
    elsif v_document is not null then
      update public.suppliers set document = v_document where id = v_id;
    end if;
  end if;
  return v_id;
end $$;

create function private.lock_purchase(p_purchase uuid, p_status public.purchase_status) returns public.purchases
language plpgsql security definer set search_path = ''
as $$
declare
  v_purchase public.purchases;
begin
  perform private.require_role('owner');
  select * into v_purchase from public.purchases where id = p_purchase for update;
  if v_purchase.id is null then
    raise exception 'Compra não encontrada.' using errcode = 'P0002';
  end if;
  if v_purchase.status <> p_status then
    raise exception 'Esta compra já mudou. Atualize a tela.' using errcode = '22023';
  end if;
  return v_purchase;
end $$;

create function private.lock_bill(p_bill uuid, p_paid boolean) returns public.bills
language plpgsql security definer set search_path = ''
as $$
declare
  v_bill public.bills;
begin
  perform private.require_role('owner');
  select * into v_bill from public.bills where id = p_bill for update;
  if v_bill.id is null then
    raise exception 'Conta não encontrada.' using errcode = 'P0002';
  end if;
  if v_bill.cancelled_at is not null or (v_bill.paid_on is not null) <> p_paid then
    raise exception 'Esta conta já mudou. Atualize a tela.' using errcode = '22023';
  end if;
  return v_bill;
end $$;

-- Purchases -------------------------------------------------------------

-- Creates or replaces a draft. It may be incomplete: only receiving checks everything.
-- p_items: [{supplier_code, description, unit, quantity, total, part_id, pack, stocked}]
create function public.save_purchase(
  p_store smallint, p_supplier_name text, p_supplier_document text, p_total numeric, p_items jsonb, p_installments jsonb,
  p_invoice_key text default null, p_invoice_number text default null, p_issued_on date default null, p_id uuid default null
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_supplier uuid;
  v_key text := nullif(trim(p_invoice_key), '');
  v_other bigint;
begin
  perform private.require_role('owner');
  if p_id is not null then
    perform private.lock_purchase(p_id, 'draft');
  end if;
  if p_total is null or p_total < 0 then
    raise exception 'Confira o total da compra.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'Coloque pelo menos um item.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_to_recordset(p_items) as x(quantity numeric, total numeric, pack numeric)
              where coalesce(round(x.quantity, 4), 0) <= 0 or coalesce(x.total, -1) < 0 or coalesce(round(x.pack, 3), 0) <= 0) then
    raise exception 'Confira a quantidade e o valor dos itens.' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_to_recordset(p_installments) as x(due_on date, amount numeric)
              where x.due_on is null or coalesce(round(x.amount, 2), 0) <= 0) then
    raise exception 'Confira a data e o valor das parcelas.' using errcode = '22023';
  end if;
  select number into v_other from public.purchases
   where invoice_key = v_key and status <> 'cancelled' and id is distinct from p_id;
  if v_other is not null then
    raise exception 'Esta nota já está na compra %.', v_other using errcode = '22023';
  end if;

  v_supplier := private.supplier_for(p_supplier_name, p_supplier_document);
  if v_id is null then
    insert into public.purchases (store_id, supplier_id, invoice_key, invoice_number, issued_on, total, installments, created_by)
    values (p_store, v_supplier, v_key, nullif(trim(p_invoice_number), ''), p_issued_on, round(p_total, 2), p_installments, private.my_name())
    returning id into v_id;
  else
    update public.purchases
       set store_id = p_store, supplier_id = v_supplier, invoice_key = v_key, invoice_number = nullif(trim(p_invoice_number), ''),
           issued_on = p_issued_on, total = round(p_total, 2), installments = p_installments
     where id = v_id;
    delete from public.purchase_items where purchase_id = v_id;
  end if;

  insert into public.purchase_items (purchase_id, line, supplier_code, description, unit, quantity, total, part_id, pack, stocked)
  select v_id, x.line, nullif(trim(x.item ->> 'supplier_code'), ''), trim(x.item ->> 'description'),
         coalesce(nullif(upper(trim(x.item ->> 'unit')), ''), 'UN'), (x.item ->> 'quantity')::numeric, round((x.item ->> 'total')::numeric, 2),
         (x.item ->> 'part_id')::uuid, (x.item ->> 'pack')::numeric, coalesce((x.item ->> 'stocked')::boolean, true)
    from jsonb_array_elements(p_items) with ordinality as x(item, line);
  return v_id;
exception when unique_violation then
  raise exception 'Esta nota já está em outra compra.' using errcode = '23505';
end $$;

-- The goods arrived and were checked: stock, cost and bills change together.
create function public.receive_purchase(p_purchase uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_purchase public.purchases;
  v_items numeric;
  v_installments numeric;
  v_missing text;
  i record;
begin
  v_purchase := private.lock_purchase(p_purchase, 'draft');
  select description into v_missing from public.purchase_items
   where purchase_id = p_purchase and stocked and part_id is null order by line limit 1;
  if v_missing is not null then
    raise exception 'Falta dizer qual é a peça: %.', v_missing using errcode = '22023';
  end if;
  if exists (select 1 from public.purchase_items where purchase_id = p_purchase and stocked and round(quantity * pack, 3) <= 0) then
    raise exception 'Confira a quantidade dos itens.' using errcode = '22023';
  end if;
  select sum(round((x ->> 'amount')::numeric, 2)) into v_installments from jsonb_array_elements(v_purchase.installments) x;
  if v_installments <> v_purchase.total then
    raise exception 'As parcelas não somam o total da compra.' using errcode = '22023';
  end if;

  for i in select part_id, round(quantity * pack, 3) as quantity from public.purchase_items
            where purchase_id = p_purchase and stocked order by part_id, line loop
    perform private.apply_movement(i.part_id, v_purchase.store_id, i.quantity, 'purchase', 'Compra ' || v_purchase.number);
  end loop;

  -- Freight, taxes and discount of the whole invoice are shared by the value of each item.
  select sum(total) into v_items from public.purchase_items where purchase_id = p_purchase;
  if v_items > 0 and v_purchase.total > 0 then
    insert into public.part_costs (part_id, cost)
    select part_id, round(sum(total) * v_purchase.total / v_items / sum(round(quantity * pack, 3)), 4)
      from public.purchase_items where purchase_id = p_purchase and stocked
     group by part_id having sum(total) > 0
    on conflict (part_id) do update set cost = excluded.cost;
    -- So importing the old system again does not bring the old cost back.
    update public.parts set edited_at = now()
     where id in (select part_id from public.purchase_items where purchase_id = p_purchase and stocked);
  end if;

  insert into public.supplier_parts (supplier_id, supplier_code, unit, part_id, pack)
  select distinct on (supplier_code, unit) v_purchase.supplier_id, supplier_code, unit, part_id, pack
    from public.purchase_items where purchase_id = p_purchase and stocked and supplier_code is not null
   order by supplier_code, unit, line desc
  on conflict (supplier_id, supplier_code, unit) do update set part_id = excluded.part_id, pack = excluded.pack;

  insert into public.bills (store_id, supplier_id, purchase_id, description, due_on, amount, created_by)
  select v_purchase.store_id, v_purchase.supplier_id, p_purchase,
         'Compra ' || v_purchase.number || coalesce(', nota ' || v_purchase.invoice_number, '') ||
           case when jsonb_array_length(v_purchase.installments) > 1
                then ', parcela ' || x.line || ' de ' || jsonb_array_length(v_purchase.installments) else '' end,
         (x.item ->> 'due_on')::date, round((x.item ->> 'amount')::numeric, 2), private.my_name()
    from jsonb_array_elements(v_purchase.installments) with ordinality as x(item, line);

  update public.purchases set status = 'received', received_at = now(), received_by = private.my_name() where id = p_purchase;
end $$;

-- Back to a draft, to fix a mistake. The cost stays: receiving again corrects it.
create function public.undo_purchase(p_purchase uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_purchase public.purchases;
  i record;
begin
  v_purchase := private.lock_purchase(p_purchase, 'received');
  -- Waits for a payment being made right now.
  perform 1 from public.bills where purchase_id = p_purchase for update;
  if exists (select 1 from public.bills where purchase_id = p_purchase and paid_on is not null) then
    raise exception 'Uma conta desta compra já foi paga. Desfaça o pagamento primeiro.' using errcode = '22023';
  end if;
  for i in select part_id, round(quantity * pack, 3) as quantity from public.purchase_items
            where purchase_id = p_purchase and stocked order by part_id, line loop
    perform private.apply_movement(i.part_id, v_purchase.store_id, -i.quantity, 'purchase_return', 'Compra ' || v_purchase.number || ' desfeita');
  end loop;
  update public.bills set cancelled_at = now(), cancelled_by = private.my_name()
   where purchase_id = p_purchase and cancelled_at is null;
  update public.purchases set status = 'draft', received_at = null, received_by = null where id = p_purchase;
end $$;

create function public.cancel_purchase(p_purchase uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.lock_purchase(p_purchase, 'draft');
  update public.purchases set status = 'cancelled', cancelled_at = now(), cancelled_by = private.my_name() where id = p_purchase;
end $$;

-- Bills -----------------------------------------------------------------

-- A bill without a purchase, or a change in one not paid yet. The amount of a purchase bill comes from the purchase.
create function public.save_bill(
  p_store smallint, p_description text, p_due_on date, p_amount numeric, p_supplier_name text default null, p_id uuid default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_bill public.bills;
  v_supplier uuid;
begin
  perform private.require_role('owner');
  if nullif(trim(p_description), '') is null then
    raise exception 'Escreva do que é a conta.' using errcode = '22023';
  end if;
  if p_due_on is null then
    raise exception 'Informe o vencimento.' using errcode = '22023';
  end if;
  if coalesce(round(p_amount, 2), 0) <= 0 then
    raise exception 'Informe um valor maior que zero.' using errcode = '22023';
  end if;
  if p_id is not null then
    v_bill := private.lock_bill(p_id, false);
    if v_bill.purchase_id is not null then
      update public.bills set due_on = p_due_on where id = p_id;
      return;
    end if;
  end if;
  if nullif(trim(p_supplier_name), '') is not null then
    v_supplier := private.supplier_for(p_supplier_name, null);
  end if;
  if p_id is null then
    insert into public.bills (store_id, supplier_id, description, due_on, amount, created_by)
    values (p_store, v_supplier, trim(p_description), p_due_on, round(p_amount, 2), private.my_name());
  else
    update public.bills
       set store_id = p_store, supplier_id = v_supplier, description = trim(p_description), due_on = p_due_on, amount = round(p_amount, 2)
     where id = p_id;
  end if;
end $$;

-- Money from the drawer goes to the cash book. Money from the bank does not pass through the store's cash.
create function public.pay_bill(p_bill uuid, p_amount numeric, p_paid_on date, p_from_drawer boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_bill public.bills;
  v_amount numeric := round(p_amount, 2);
begin
  v_bill := private.lock_bill(p_bill, false);
  if coalesce(v_amount, 0) <= 0 then
    raise exception 'Informe um valor maior que zero.' using errcode = '22023';
  end if;
  if not p_from_drawer and (p_paid_on is null or p_paid_on > private.today()) then
    raise exception 'Confira o dia do pagamento. Ele não pode ser no futuro.' using errcode = '22023';
  end if;
  if p_from_drawer then
    insert into public.cash_entries (store_id, session_id, category, method, amount, description, bill_id, actor_id, actor_name)
    values (v_bill.store_id, private.open_session(v_bill.store_id), 'expense', 'cash', -v_amount,
            'Conta paga: ' || v_bill.description, p_bill, auth.uid(), private.my_name());
  end if;
  update public.bills
     set paid_on = case when p_from_drawer then private.today() else p_paid_on end, paid_amount = v_amount, paid_by = private.my_name()
   where id = p_bill;
end $$;

create function public.undo_bill_payment(p_bill uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.lock_bill(p_bill, true);
  -- A bill may be paid, undone and paid again: only what is not reversed yet counts.
  insert into public.cash_entries
    (store_id, session_id, category, method, amount, description, bill_id, reverses_id, actor_id, actor_name)
  select e.store_id, private.open_session(e.store_id), e.category, e.method, -e.amount, 'Pagamento de conta desfeito',
         p_bill, e.id, auth.uid(), private.my_name()
    from public.cash_entries e
   where e.bill_id = p_bill and e.reverses_id is null
     and not exists (select 1 from public.cash_entries r where r.reverses_id = e.id);
  update public.bills set paid_on = null, paid_amount = null, paid_by = null where id = p_bill;
end $$;

create function public.cancel_bill(p_bill uuid) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_bill public.bills;
begin
  v_bill := private.lock_bill(p_bill, false);
  if v_bill.purchase_id is not null then
    raise exception 'Esta conta veio de uma compra. Desfaça a entrada da compra.' using errcode = '22023';
  end if;
  update public.bills set cancelled_at = now(), cancelled_by = private.my_name() where id = p_bill;
end $$;

-- Same as before, but money from a bill is only undone on the bill itself.
create or replace function public.reverse_cash_entry(p_entry bigint) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_entry public.cash_entries;
begin
  perform private.require_role('owner');
  select * into v_entry from public.cash_entries where id = p_entry;
  if v_entry.id is null or v_entry.order_id is not null or v_entry.repair_id is not null or v_entry.bill_id is not null
     or v_entry.reverses_id is not null then
    raise exception 'Este lançamento não pode ser desfeito por aqui.' using errcode = '22023';
  end if;
  insert into public.cash_entries (store_id, session_id, category, method, amount, description, reverses_id, actor_id, actor_name)
  values (v_entry.store_id, private.open_session(v_entry.store_id), v_entry.category, v_entry.method, -v_entry.amount,
          'Lançamento desfeito', v_entry.id, auth.uid(), private.my_name());
exception when unique_violation then
  raise exception 'Este lançamento já foi desfeito.' using errcode = '23505';
end $$;

revoke execute on function
  private.today(), private.supplier_for(text, text), private.lock_purchase(uuid, public.purchase_status), private.lock_bill(uuid, boolean)
from public, anon, authenticated;
revoke execute on function
  public.save_purchase(smallint, text, text, numeric, jsonb, jsonb, text, text, date, uuid),
  public.receive_purchase(uuid),
  public.undo_purchase(uuid),
  public.cancel_purchase(uuid),
  public.save_bill(smallint, text, date, numeric, text, uuid),
  public.pay_bill(uuid, numeric, date, boolean),
  public.undo_bill_payment(uuid),
  public.cancel_bill(uuid)
from public, anon;
grant execute on function
  public.save_purchase(smallint, text, text, numeric, jsonb, jsonb, text, text, date, uuid),
  public.receive_purchase(uuid),
  public.undo_purchase(uuid),
  public.cancel_purchase(uuid),
  public.save_bill(smallint, text, date, numeric, text, uuid),
  public.pay_bill(uuid, numeric, date, boolean),
  public.undo_bill_payment(uuid),
  public.cancel_bill(uuid)
to authenticated;
