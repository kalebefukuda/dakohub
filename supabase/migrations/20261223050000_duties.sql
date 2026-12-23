-- Separate sign-ins for the counter and the cashier. An employee may still do both, as in a small shift.

create type public.duty as enum ('both', 'seller', 'cashier');
alter table public.profiles add column duty public.duty not null default 'both';

-- Only employees are limited by duty. What each role may do is checked elsewhere.
create function private.has_duty(p_duty public.duty) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select role <> 'employee' or duty in ('both', p_duty)
                     from public.profiles where user_id = (select auth.uid()) and active), false)
$$;
revoke execute on function private.has_duty(public.duty) from public, anon;
grant execute on function private.has_duty(public.duty) to authenticated;

create function private.require_duty(p_duty public.duty) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.has_duty(p_duty) then
    raise exception '%', case p_duty when 'seller' then 'Só o vendedor monta e altera pedidos.' else 'Só quem trabalha no caixa pode fazer isso.' end
      using errcode = '42501';
  end if;
end $$;
revoke execute on function private.require_duty(public.duty) from public, anon, authenticated;

alter policy "read cash sessions of my stores" on public.cash_sessions
  using (private.can_read_store(store_id) and (select private.has_duty('cashier')));
alter policy "read cash entries of my stores" on public.cash_entries
  using (private.can_read_store(store_id) and (select private.has_duty('cashier')));

create function public.set_duty(p_user uuid, p_duty public.duty) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_role('owner');
  update public.profiles set duty = p_duty where user_id = p_user;
end $$;
revoke execute on function public.set_duty(uuid, public.duty) from public, anon;
grant execute on function public.set_duty(uuid, public.duty) to authenticated;

-- Same functions as before, now checking the duty -------------------------

create or replace function public.save_order(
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
  perform private.require_duty('seller');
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

-- Everything that moves money goes through here, including cancelling a paid sale.
create or replace function private.open_session(p_store smallint) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_id bigint;
begin
  perform private.require_duty('cashier');
  select id into v_id from public.cash_sessions where store_id = p_store and closed_at is null for share;
  if v_id is null then
    raise exception 'O caixa está fechado. Abra o caixa primeiro.' using errcode = '22023';
  end if;
  return v_id;
end $$;

create or replace function public.open_cash(p_store smallint, p_amount numeric) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_store(p_store);
  perform private.require_duty('cashier');
  if p_amount is null or p_amount < 0 then
    raise exception 'Informe quanto tem de troco na gaveta.' using errcode = '22023';
  end if;
  insert into public.cash_sessions (store_id, opening_amount, opened_by) values (p_store, p_amount, private.my_name());
exception when unique_violation then
  raise exception 'O caixa desta loja já está aberto.' using errcode = '23505';
end $$;

create or replace function public.close_cash(p_store smallint, p_counted numeric, p_note text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_id bigint;
begin
  perform private.require_store(p_store);
  perform private.require_duty('cashier');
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
