begin;
select plan(51);

create function pg_temp.login(n text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true) $$;
-- a: 48.00 with doubtful NCM; b: 22.50; z: no price
create temp table t as select
  (select id from public.parts where code = '00101') a,
  (select id from public.parts where code = '00102') b,
  (select id from public.parts where code = '00112') z;
grant select on t to authenticated, anon;
insert into public.customers (id, name, document, created_by) values ('30000000-0000-0000-0000-00000000000a', 'Ana', '52998224725', 'x');
update public.stock set quantity = 10 where part_id in (select a from t union select b from t);
insert into public.part_taxes (part_id, ncm) select b, '00000000' from t on conflict (part_id) do update set ncm = excluded.ncm;
create function pg_temp.o(n int) returns uuid language sql as $$ select ('10000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.qty(p uuid, s int) returns numeric language sql as $$ select quantity from public.stock where part_id = p and store_id = s $$;

grant execute on function pg_temp.o(int), pg_temp.qty(uuid, int) to anon, authenticated;
set local role anon;
select throws_ok('select * from public.orders', '42501', null, 'anon cannot read orders');
select throws_ok('select public.open_cash(1::smallint, 1)', '42501', null, 'anon cannot open the cash');
reset role;

-- Employee of the main store builds the order
select pg_temp.login('b');
select lives_ok($$ select public.save_order(pg_temp.o(1), 1::smallint,
  (select jsonb_build_array(
    jsonb_build_object('part_id', a, 'quantity', 2, 'source_store_id', 1, 'unit_price', 1),
    jsonb_build_object('part_id', b, 'quantity', 1, 'source_store_id', 2)) from t), '30000000-0000-0000-0000-00000000000a', 10) $$, 'employee creates an order');
select is((select total from public.orders where id = pg_temp.o(1)), 108.50, 'price comes from the register, not from the device');
select is((select customer_name from public.orders where id = pg_temp.o(1)), 'Ana', 'customer name comes from the register');
select is(pg_temp.qty((select a from t), 1), 10::numeric, 'an unpaid order does not touch stock');
select is(public.save_order(pg_temp.o(1), 1::smallint, (select jsonb_build_array(
    jsonb_build_object('part_id', a, 'quantity', 2, 'source_store_id', 1),
    jsonb_build_object('part_id', b, 'quantity', 1, 'source_store_id', 2)) from t), '30000000-0000-0000-0000-00000000000a', 10),
  (select number from public.orders where id = pg_temp.o(1)), 'sending twice keeps the same order');
select is((select count(*)::int from public.order_items where order_id = pg_temp.o(1)), 2, 'and does not repeat items');
select throws_ok($$ select public.save_order(pg_temp.o(2), 1::smallint, (select jsonb_build_array(jsonb_build_object('part_id', b, 'quantity', 1)) from t), '30000000-0000-0000-0000-00000000000a', 5) $$,
  '42501', null, 'employee discount has a limit');
select lives_ok($$ select public.save_order(pg_temp.o(3), 1::smallint, (select jsonb_build_array(jsonb_build_object('part_id', b, 'quantity', 1)) from t), '30000000-0000-0000-0000-00000000000a', 4.50, true) $$,
  'a technician gets 20%');
select is((select technician from public.orders where id = pg_temp.o(3)), true, 'and the order says so');
select throws_ok($$ select public.save_order(pg_temp.o(3), 1::smallint, (select jsonb_build_array(jsonb_build_object('part_id', b, 'quantity', 1)) from t), '30000000-0000-0000-0000-00000000000a', 4.51, true) $$,
  '42501', null, 'but not more than that');
select throws_ok('select public.set_discounts(50, 50)', '42501', null, 'employee cannot change the discounts');
select throws_ok($$ select public.save_order(pg_temp.o(2), 1::smallint, (select jsonb_build_array(jsonb_build_object('part_id', z, 'quantity', 1)) from t), '30000000-0000-0000-0000-00000000000a') $$,
  '22023', null, 'a part without price needs one');
select throws_ok($$ select public.save_order(pg_temp.o(2), 1::smallint, '[]', '30000000-0000-0000-0000-00000000000a') $$, '22023', null, 'empty order refused');
select throws_ok($$ select public.save_order(pg_temp.o(2), 1::smallint, (select jsonb_build_array(jsonb_build_object('part_id', b, 'quantity', -1)) from t), '30000000-0000-0000-0000-00000000000a') $$,
  '22023', null, 'negative quantity refused');
select throws_ok($$ select public.save_order(pg_temp.o(2), 2::smallint, (select jsonb_build_array(jsonb_build_object('part_id', b, 'quantity', 1)) from t), '30000000-0000-0000-0000-00000000000a') $$,
  '42501', null, 'employee cannot sell for the other store');
select throws_ok('update public.orders set total = 1', '42501', null, 'no direct order write');
select throws_ok($$ insert into public.cash_entries (store_id, session_id, category, method, amount, actor_name) values (1, 1, 'expense', 'cash', -1, 'x') $$,
  '42501', null, 'no direct cash write');

-- Payment
select throws_ok($$ select public.pay_order(pg_temp.o(1), 108.50, '[{"method":"cash","amount":108.50}]') $$, '22023', null, 'closed cash takes no payment');
select lives_ok('select public.open_cash(1::smallint, 50)', 'employee opens the cash');
select throws_ok('select public.open_cash(1::smallint, 50)', '23505', null, 'only one open cash per store');
select throws_ok($$ select public.pay_order(pg_temp.o(1), 108.50, '[{"method":"cash","amount":100}]') $$, '22023', null, 'payments must add up');
select throws_ok($$ select public.pay_order(pg_temp.o(1), 100, '[{"method":"cash","amount":108.50}]') $$, '22023', null, 'stale total refused');
select lives_ok($$ select public.pay_order(pg_temp.o(1), 108.50, '[{"method":"cash","amount":8.50},{"method":"pix","amount":100}]') $$, 'split payment accepted');
select throws_ok($$ select public.pay_order(pg_temp.o(1), 108.50, '[{"method":"cash","amount":108.50}]') $$, '22023', null, 'never paid twice');
select is(pg_temp.qty((select a from t), 1), 8::numeric, 'sale takes from own stock');
select is(array[pg_temp.qty((select b from t), 1), pg_temp.qty((select b from t), 2)], array[10, 9]::numeric[], 'part from the other store leaves the other store');
select is((select sum(amount) from public.cash_entries where order_id = pg_temp.o(1)), 108.50, 'cash book gets the sale');
select is((select status::text from public.invoices where order_id = pg_temp.o(1)), 'blocked', 'doubtful NCM blocks the receipt');
select is((select array_length(blocked_parts, 1) from public.invoices where order_id = pg_temp.o(1)), 1, 'and says which part');
select throws_ok($$ select public.save_order(pg_temp.o(1), 1::smallint, (select jsonb_build_array(jsonb_build_object('part_id', b, 'quantity', 1)) from t), '30000000-0000-0000-0000-00000000000a') $$,
  '22023', null, 'a paid order cannot change');
select throws_ok($$ select public.cancel_order(pg_temp.o(1), ' ') $$, '22023', null, 'undoing a paid sale needs a reason');

-- Other entries
select throws_ok($$ select public.add_cash_entry(1::smallint, 'part_sale', 'cash', 5) $$, '22023', null, 'part sale only through an order');
select lives_ok($$ select public.add_cash_entry(1::smallint, 'cash_withdrawal', 'pix', 20) $$, 'withdrawal');
select is((select amount from public.cash_entries where category = 'cash_withdrawal' and method = 'cash'), -20.00, 'withdrawal leaves the drawer in cash');
select throws_ok('select public.reverse_cash_entry(1)', '42501', null, 'employee cannot reverse');
reset role;

-- The other store sees nothing of it
select pg_temp.login('c');
select is((select count(*)::int from public.orders) + (select count(*)::int from public.order_items) + (select count(*)::int from public.cash_entries)
  + (select count(*)::int from public.cash_sessions) + (select count(*)::int from public.invoices), 0, 'the other store employee sees no numbers');
select throws_ok($$ select public.close_cash(1::smallint, 1) $$, '42501', null, 'nor closes its cash');
select throws_ok($$ select public.cancel_order(pg_temp.o(1), 'x') $$, '42501', null, 'nor cancels its sales');
reset role;

-- Accountant reads, changes nothing
select pg_temp.login('d');
select isnt_empty('select * from public.cash_entries', 'accountant reads the book');
select throws_ok($$ select public.add_cash_entry(1::smallint, 'expense', 'cash', 5, 'x') $$, '42501', null, 'accountant adds nothing');
select throws_ok($$ select public.cancel_order(pg_temp.o(1), 'x') $$, '42501', null, 'accountant cancels nothing');
reset role;

-- The cashier undoes the sale
select pg_temp.login('b');
select lives_ok($$ select public.cancel_order(pg_temp.o(1), 'Desistiu') $$, 'cashier cancels a paid sale');
select is((select sum(amount) from public.cash_entries where order_id = pg_temp.o(1)), 0.00, 'money is reversed');
select is(pg_temp.qty((select a from t), 1), 10::numeric, 'stock comes back');
select isnt((select cancelled_by from public.orders where id = pg_temp.o(1)), null, 'who cancelled is recorded');
reset role;

select pg_temp.login('a');
select lives_ok('select public.set_discounts(5, 25)', 'owner changes the discounts');
select lives_ok($$ select public.reverse_cash_entry((select id from public.cash_entries where category = 'cash_withdrawal')) $$, 'owner reverses an entry');
select lives_ok('select public.close_cash(1::smallint, 49)', 'owner closes the cash');
select is((select expected_amount from public.cash_sessions), 50.00, 'expected amount matches the book');
reset role;

select * from finish();
rollback;
