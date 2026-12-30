begin;
select plan(21);

create function pg_temp.login(n text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true) $$;
-- 00102 costs 22.50 in the register
create function pg_temp.sale(n int, price numeric, discount numeric, total numeric, who text default null, document text default null) returns bigint language sql as $$
  select public.record_offline_sale(('30000000-0000-0000-0000-00000000000' || n)::uuid, 1::smallint, now() - interval '2 hours', 'Ana',
    (select jsonb_build_array(jsonb_build_object('part_id', id, 'quantity', 1, 'unit_price', sale.price)) from public.parts where code = '00102'),
    discount, total, jsonb_build_array(jsonb_build_object('method', 'cash', 'amount', total)), who, document, false) $$;
grant execute on function pg_temp.sale(int, numeric, numeric, numeric, text, text) to anon, authenticated;
update public.stock set quantity = 10 where part_id = (select id from public.parts where code = '00102');

set local role anon;
select throws_ok('select public.offline_data()', '42501', null, 'anon copies nothing');
select throws_ok('select pg_temp.sale(1, 22.50, 0, 22.50)', '42501', null, 'anon sends nothing');
reset role;

select pg_temp.login('e');
select is(jsonb_array_length(public.offline_data() -> 'parts'), (select count(*)::int from public.parts where active), 'staff copies the parts');
select ok(public.offline_data()::text !~ 'cost', 'without cost');
select throws_ok('select pg_temp.sale(1, 22.50, 0, 22.50)', '42501', null, 'seller sends no paid sale');
reset role;

select pg_temp.login('c');
select throws_ok('select pg_temp.sale(1, 22.50, 0, 22.50)', '42501', null, 'nor does the other store');
reset role;

select pg_temp.login('f');
select throws_ok('select pg_temp.sale(1, 22.50, 0, 22.50)', '22023', null, 'waits for the cash to open');
select is((select count(*)::int from public.orders), 0, 'and leaves nothing behind');
select public.open_cash(1::smallint, 0);
select lives_ok('select pg_temp.sale(1, 22.50, 0, 22.50)', 'cashier sends the sale');
select is(pg_temp.sale(1, 22.50, 0, 22.50), (select number from public.orders), 'sending again records nothing new');
select is((select sum(amount) from public.cash_entries), 22.50, 'money enters once');
select is((select quantity from public.stock where store_id = 1 and part_id = (select id from public.parts where code = '00102')), 9::numeric, 'stock leaves once');
select is((select review from public.orders), '{}'::text[], 'nothing to review');
select lives_ok('select pg_temp.sale(2, 20, 5, 15)', 'old price and big discount are accepted');
select is((select array_length(review, 1) from public.orders where total = 15), 2, 'but both are marked for review');
select is((select count(*)::int from public.customers), 0, 'a sale without a customer is accepted, and registers nobody');
select lives_ok($$ select pg_temp.sale(4, 22.50, 0, 22.50, ' Bia ', '52998224725'), pg_temp.sale(5, 22.50, 1, 21.50, 'Beatriz', '52998224725') $$, 'two sales to the same document');
select results_eq('select name, document from public.customers', $$ values ('Bia', '52998224725') $$, 'register one customer');
select is((select count(*)::int from public.orders o join public.customers c on c.id = o.customer_id and c.name = o.customer_name), 2, 'and both sales are of that customer');
select throws_ok('select pg_temp.sale(3, 22.50, 0, 20)', '22023', null, 'payments must match the total');
select throws_ok('select pg_temp.sale(3, 0, 0, 0)', '22023', null, 'a price is required');
reset role;

select * from finish();
rollback;
