-- Customers of both stores, so the seller picks one instead of typing the name and the document again.

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (trim(name) <> ''),
  phone text check (phone ~ '^[0-9]{10,11}$'),
  document text unique check (document ~ '^([0-9]{11}|[0-9A-Z]{12}[0-9]{2})$'),
  created_by text not null,
  created_at timestamptz not null default now(),
  search_text text not null generated always as (
    private.normalize(name) || ' ' || coalesce(phone, '') || ' ' || lower(coalesce(document, ''))
  ) stored
);

-- The order keeps its own copy of the name and the document, so it does not change when the register does.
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
create function public.save_customer(p_name text, p_phone text default null, p_document text default null, p_id uuid default null)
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
  if v_document !~ '^([0-9]{11}|[0-9A-Z]{12}[0-9]{2})$' then
    raise exception 'O CPF ou CNPJ não confere.' using errcode = '22023';
  end if;
  select name into v_other from public.customers where document = v_document and id is distinct from p_id;
  if found then
    raise exception 'Este CPF ou CNPJ já é de %.', v_other using errcode = '23505';
  end if;
  if exists (
    select 1 from public.customers
     where private.normalize(name) = private.normalize(v_name) and phone is not distinct from v_phone
       and (document is null or v_document is null) and id is distinct from p_id
  ) then
    raise exception 'Já existe um cliente com este nome. Procure na lista ou coloque o telefone para não confundir os dois.' using errcode = '23505';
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

-- Same function as before, now with the customer. The version of the site already online keeps working:
-- the new argument is optional and comes last.
drop function public.save_order(uuid, smallint, jsonb, numeric, text, text, boolean);
create function public.save_order(
  p_id uuid, p_store smallint, p_items jsonb, p_discount numeric default 0,
  p_customer_name text default null, p_customer_document text default null, p_technician boolean default false,
  p_customer uuid default null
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

  if p_customer is not null then
    select * into v_customer from public.customers where id = p_customer;
    if v_customer.id is null then
      raise exception 'Este cliente foi apagado. Escolha outro ou tire o cliente do pedido.' using errcode = 'P0002';
    end if;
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
         customer_id = v_customer.id,
         customer_name = coalesce(v_customer.name, nullif(trim(p_customer_name), '')),
         customer_document = case when v_customer.id is null then nullif(p_customer_document, '') else v_customer.document end
   where id = p_id
  returning * into v_order;
  return v_order.number;
end $$;

revoke execute on function
  public.search_customers(text, int, int), public.save_customer(text, text, text, uuid), public.delete_customer(uuid),
  public.save_order(uuid, smallint, jsonb, numeric, text, text, boolean, uuid)
from public, anon;
grant execute on function
  public.search_customers(text, int, int), public.save_customer(text, text, text, uuid), public.delete_customer(uuid),
  public.save_order(uuid, smallint, jsonb, numeric, text, text, boolean, uuid)
to authenticated;
