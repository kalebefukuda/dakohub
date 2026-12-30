-- Customers of both stores. Every order has one, with a document, so it is there for whatever comes later.

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  phone text check (phone ~ '^[0-9]{10,11}$'),
  document text not null unique check (document ~ '^([0-9]{11}|[0-9A-Z]{12}[0-9]{2})$'),
  created_by text not null,
  created_at timestamptz not null default now(),
  search_text text not null generated always as (
    private.normalize(name) || ' ' || coalesce(phone, '') || ' ' || lower(document)
  ) stored
);

-- The order keeps its own copy of the name and the document, so it does not change when the register does.
-- Empty on sales from before the register, and after a customer is erased.
alter table public.orders add column customer_id uuid references public.customers (id) on delete set null;
create index orders_customer_idx on public.orders (customer_id, paid_at);

alter table public.customers enable row level security;
-- One register for both stores. As with repairs, the accountant does not need phones.
create policy "staff read customers" on public.customers for select to authenticated
  using ((select private.my_role()) in ('owner', 'employee'));
revoke all on public.customers from anon, authenticated;
grant select on public.customers to authenticated;
grant all on public.customers to service_role;
create trigger audit_customers after update on public.customers for each row execute function private.audit_update();

-- By any part of the name, the phone or the document. Who bought or was registered last comes first.
-- An employee only sees purchases of the own store, as everywhere else.
create function public.search_customers(p_query text default '', p_limit int default 20, p_offset int default 0)
returns table (id uuid, name text, phone text, document text, last_purchase_at timestamptz, total bigint)
language sql stable security invoker set search_path = ''
as $$
  with words as (
    select replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') as word,
           -- People type phones and documents with dots, dashes and brackets.
           case when w ~ '[0-9]' then regexp_replace(w, '[^a-z0-9]', '', 'g') else '' end as compact
      from regexp_split_to_table(trim(private.normalize(p_query)), '\s+') w
     where w <> ''
  )
  select c.id, c.name, c.phone, c.document, bought.at, count(*) over ()
    from public.customers c
    left join lateral (
      select max(o.paid_at) as at from public.orders o where o.customer_id = c.id and o.status = 'paid'
    ) bought on true
   where not exists (
     select 1 from words
      where not (c.search_text like '%' || word || '%' or (compact <> '' and c.search_text like '%' || compact || '%'))
   )
   order by greatest(bought.at, c.created_at) desc, c.name, c.id
   limit least(p_limit, 100) offset p_offset
$$;

-- Without p_id a new customer is registered. Whoever is at the counter may do it.
create function public.save_customer(p_name text, p_document text, p_phone text default null, p_id uuid default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text := nullif(trim(p_name), '');
  v_phone text := nullif(p_phone, '');
  v_document text := nullif(p_document, '');
  v_other text;
  v_id uuid := p_id;
begin
  perform private.require_role('owner', 'employee');
  if v_name is null then
    raise exception 'Escreva o nome do cliente.' using errcode = '22023';
  end if;
  if v_phone !~ '^[0-9]{10,11}$' then
    raise exception 'Confira o telefone. Ele precisa do DDD.' using errcode = '22023';
  end if;
  if v_document is null then
    raise exception 'Escreva o CPF ou CNPJ do cliente.' using errcode = '22023';
  end if;
  if v_document !~ '^([0-9]{11}|[0-9A-Z]{12}[0-9]{2})$' then
    raise exception 'O CPF ou CNPJ não confere.' using errcode = '22023';
  end if;
  select name into v_other from public.customers where document = v_document and id is distinct from p_id;
  if found then
    raise exception 'Este CPF ou CNPJ já é de %.', v_other using errcode = '23505';
  end if;
  if p_id is null then
    insert into public.customers (name, phone, document, created_by)
    values (v_name, v_phone, v_document, private.my_name()) returning id into v_id;
  else
    update public.customers set name = v_name, phone = v_phone, document = v_document where id = p_id;
    if not found then
      raise exception 'Cliente não encontrado.' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
end $$;

-- For a repeated register, or when the person asks for it (LGPD). Old sales keep what was printed on them.
create function public.delete_customer(p_customer uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_role('owner');
  delete from public.customers where id = p_customer;
  delete from public.audit_log where table_name = 'customers' and record_id = p_customer::text;
end $$;

-- Same function as before, but the customer comes from the register and is required.
-- From here on, the version of the site from before the register no longer sends orders.
drop function public.save_order(uuid, smallint, jsonb, numeric, text, text, boolean);
create function public.save_order(
  p_id uuid, p_store smallint, p_items jsonb, p_customer uuid, p_discount numeric default 0, p_technician boolean default false
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_subtotal numeric(12, 2);
  v_discount numeric(12, 2) := round(coalesce(p_discount, 0), 2);
  v_limit numeric;
  v_missing text;
  v_customer public.customers;
begin
  perform private.require_store(p_store);
  perform private.require_duty('seller');
  select * into v_order from public.orders where id = p_id for update;
  if v_order.id is not null and (v_order.status <> 'open' or v_order.store_id <> p_store) then
    raise exception 'Este pedido já foi pago ou cancelado.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 200 then
    raise exception 'Coloque pelo menos uma peça no pedido.' using errcode = '22023';
  end if;

  select * into v_customer from public.customers where id = p_customer;
  if v_customer.id is null then
    raise exception 'Escolha o cliente do pedido.' using errcode = '22023';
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
         customer_id = v_customer.id, customer_name = v_customer.name, customer_document = v_customer.document
   where id = p_id
  returning * into v_order;
  return v_order.number;
end $$;

-- Same function as before. The device does not have the register, so the document says who the customer is,
-- and someone new is registered. A sale already paid is never refused for not having one.
create or replace function public.record_offline_sale(
  p_id uuid, p_store smallint, p_sold_at timestamptz, p_sold_by text, p_items jsonb, p_discount numeric,
  p_total numeric, p_payments jsonb, p_customer_name text, p_customer_document text, p_technician boolean
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
  v_customer public.customers;
  v_subtotal numeric(12, 2);
  v_discount numeric(12, 2) := round(coalesce(p_discount, 0), 2);
  v_limit numeric;
  v_review text[];
  v_sold_at timestamptz := least(coalesce(p_sold_at, now()), now());
begin
  perform private.require_store(p_store);
  perform private.require_duty('cashier');
  select * into v_order from public.orders where id = p_id for update;
  if v_order.id is not null and v_order.store_id <> p_store then
    raise exception 'Este pedido é de outra loja.' using errcode = '22023';
  elsif v_order.status = 'paid' then
    return v_order.number;
  elsif v_order.status = 'cancelled' then
    raise exception 'O pedido % já tinha sido cancelado.', v_order.number using errcode = '22023';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 200
     or exists (select 1 from jsonb_to_recordset(p_items) as x(part_id uuid, quantity numeric, unit_price numeric)
                  left join public.parts p on p.id = x.part_id
                 where p.id is null or coalesce(round(x.quantity, 3), 0) <= 0 or coalesce(round(x.unit_price, 2), 0) <= 0) then
    raise exception 'Confira as peças, as quantidades e os preços desta venda.' using errcode = '22023';
  end if;

  if v_order.id is null then
    insert into public.orders (id, store_id, subtotal, total, seller_id, seller_name)
    values (p_id, p_store, 0, 0, auth.uid(), coalesce(nullif(trim(p_sold_by), ''), private.my_name()));
  end if;
  delete from public.order_items where order_id = p_id;
  insert into public.order_items
    (order_id, line, part_id, source_store_id, code, name, unit, quantity, unit_price, total)
  select p_id, x.line, p.id, coalesce(x.source_store_id, p_store), p.code, p.name, p.unit, x.quantity, x.unit_price,
         round(x.quantity * x.unit_price, 2)
    from (select (i.item ->> 'part_id')::uuid as part_id, round((i.item ->> 'quantity')::numeric, 3) as quantity,
                 (i.item ->> 'source_store_id')::smallint as source_store_id,
                 round((i.item ->> 'unit_price')::numeric, 2) as unit_price, i.line
            from jsonb_array_elements(p_items) with ordinality as i(item, line)) x
    join public.parts p on p.id = x.part_id;

  select sum(total) into v_subtotal from public.order_items where order_id = p_id;
  if v_discount < 0 or v_discount > v_subtotal then
    raise exception 'O desconto não pode ser maior que o pedido.' using errcode = '22023';
  end if;

  select coalesce(array_agg('Preço diferente do cadastro: ' || i.name order by i.line), '{}') into v_review
    from public.order_items i join public.parts p on p.id = i.part_id
   where i.order_id = p_id and p.price > 0.10 and p.price <> i.unit_price;
  if private.my_role() = 'employee' then
    select case when p_technician then greatest(employee_discount_limit, technician_discount) else employee_discount_limit end
      into v_limit from public.settings;
    if v_discount > round(v_subtotal * v_limit / 100, 2) then
      v_review := v_review || 'Desconto acima do limite'::text;
    end if;
  end if;

  if nullif(trim(p_customer_name), '') is not null and nullif(p_customer_document, '') is not null then
    insert into public.customers (name, document, created_by) values (trim(p_customer_name), p_customer_document, private.my_name())
    on conflict (document) do nothing;
  end if;
  select * into v_customer from public.customers where document = p_customer_document;

  update public.orders
     set technician = coalesce(p_technician, false), subtotal = v_subtotal, discount = v_discount, total = v_subtotal - v_discount,
         customer_id = v_customer.id, customer_name = coalesce(v_customer.name, nullif(trim(p_customer_name), '')), customer_document = nullif(p_customer_document, ''),
         offline_sold_at = v_sold_at, review = v_review
   where id = p_id
  returning * into v_order;

  perform public.pay_order(p_id, p_total, p_payments);
  update public.cash_entries
     set description = 'Venda sem internet de ' || to_char(v_sold_at at time zone 'America/Cuiaba', 'DD/MM "às" HH24:MI')
                       || case when v_review = '{}' then '' else ', conferir' end
   where order_id = p_id;
  return v_order.number;
end $$;

revoke execute on function
  public.search_customers(text, int, int), public.save_customer(text, text, text, uuid), public.delete_customer(uuid),
  public.save_order(uuid, smallint, jsonb, uuid, numeric, boolean)
from public, anon;
grant execute on function
  public.search_customers(text, int, int), public.save_customer(text, text, text, uuid), public.delete_customer(uuid),
  public.save_order(uuid, smallint, jsonb, uuid, numeric, boolean)
to authenticated;
