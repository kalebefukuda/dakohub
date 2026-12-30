begin;
select plan(16);

create function pg_temp.login(n text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true) $$;
insert into public.customers (id, name, document, created_by) values ('30000000-0000-0000-0000-00000000000a', 'Ana', '52998224725', 'x');
create function pg_temp.save() returns bigint language sql as $$
  select public.save_order('20000000-0000-0000-0000-000000000001', 1::smallint,
    (select jsonb_build_array(jsonb_build_object('part_id', id, 'quantity', 1)) from public.parts where code = '00102'),
    '30000000-0000-0000-0000-00000000000a') $$;
grant execute on function pg_temp.save() to authenticated;

select pg_temp.login('f');
select throws_ok('select pg_temp.save()', '42501', null, 'cashier builds no order');
select lives_ok('select public.open_cash(1::smallint, 0)', 'cashier opens the cash');
reset role;

select pg_temp.login('e');
select lives_ok('select pg_temp.save()', 'seller builds an order');
select throws_ok($$ select public.pay_order('20000000-0000-0000-0000-000000000001', 22.50, '[{"method":"cash","amount":22.50}]') $$, '42501', null, 'seller receives nothing');
select throws_ok('select public.open_cash(1::smallint, 0)', '42501', null, 'seller does not open the cash');
select throws_ok('select public.close_cash(1::smallint, 0)', '42501', null, 'nor closes it');
select throws_ok($$ select public.add_cash_entry(1::smallint, 'expense', 'cash', 5, 'x') $$, '42501', null, 'nor writes in the book');
select throws_ok($$ select public.set_duty('00000000-0000-0000-0000-00000000000e', 'both') $$, '42501', null, 'nor changes the own duty');
select is((select count(*)::int from public.cash_sessions), 0, 'seller does not see the cash');
reset role;

select pg_temp.login('f');
select is((select status::text from public.orders), 'open', 'cashier sees the order waiting');
select lives_ok($$ select public.pay_order('20000000-0000-0000-0000-000000000001', 22.50, '[{"method":"cash","amount":22.50}]') $$, 'cashier receives');
reset role;

select pg_temp.login('e');
select is((select status::text from public.orders), 'paid', 'seller sees that it was paid');
select is((select count(*)::int from public.cash_entries), 0, 'but not the cash book');
select throws_ok($$ select public.cancel_order('20000000-0000-0000-0000-000000000001', 'x') $$, '42501', null, 'seller does not cancel a paid sale');
reset role;

select pg_temp.login('a');
select lives_ok($$ select public.set_duty('00000000-0000-0000-0000-00000000000e', 'both') $$, 'owner changes a duty');
reset role;
select pg_temp.login('e');
select isnt_empty('select * from public.cash_entries', 'who does both sees the book');
reset role;

select * from finish();
rollback;
