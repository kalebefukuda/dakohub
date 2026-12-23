-- Sales made while the internet was down. The device keeps them and sends them later.

alter table public.orders
  -- When the customer really paid. Empty for ordinary sales.
  add column offline_sold_at timestamptz,
  -- What the owner should look at, because nobody could check it at the time.
  add column review text[] not null default '{}';

-- Everything a device needs to sell alone. Never includes cost.
create function public.offline_data() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'technicianDiscount', (select technician_discount from public.settings),
    'employeeLimit', (select employee_discount_limit from public.settings),
    'parts', coalesce((
      select jsonb_agg(jsonb_build_array(
               p.id, p.code, p.name, p.manufacturer_code, p.unit, p.price, concat_ws(' ', p.notes, p.group_name),
               (select coalesce(jsonb_object_agg(s.store_id, s.quantity), '{}'::jsonb) from public.stock s where s.part_id = p.id)
             ) order by p.name, p.code)
        from public.parts p where p.active), '[]'::jsonb))
$$;
revoke execute on function public.offline_data() from public, anon;
grant execute on function public.offline_data() to authenticated;

-- The customer already paid and left, so the sale is accepted with the price of the device.
-- Anything out of the rules is written in "review" instead of being refused.
-- Sending the same sale twice records it once.
create function public.record_offline_sale(
  p_id uuid, p_store smallint, p_sold_at timestamptz, p_sold_by text, p_items jsonb, p_discount numeric,
  p_total numeric, p_payments jsonb, p_customer_name text, p_customer_document text, p_technician boolean
) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare
  v_order public.orders;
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

  update public.orders
     set technician = coalesce(p_technician, false), subtotal = v_subtotal, discount = v_discount, total = v_subtotal - v_discount,
         customer_name = nullif(trim(p_customer_name), ''), customer_document = nullif(p_customer_document, ''),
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
revoke execute on function public.record_offline_sale(uuid, smallint, timestamptz, text, jsonb, numeric, numeric, jsonb, text, text, boolean) from public, anon;
grant execute on function public.record_offline_sale(uuid, smallint, timestamptz, text, jsonb, numeric, numeric, jsonb, text, text, boolean) to authenticated;
