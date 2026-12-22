begin;
select plan(32);

create function pg_temp.login(n text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true) $$;
create temp table t as select id from public.parts where code = '00101';
grant select on t to authenticated, anon;

-- Not signed in
set local role anon;
select throws_ok('select * from public.parts', '42501', null, 'anon cannot read parts');
select throws_ok('select * from public.search_parts()', '42501', null, 'anon cannot search');
reset role;

-- Signed in without a profile
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ff","role":"authenticated"}', true);
set local role authenticated;
select is_empty('select * from public.parts', 'no profile, no parts');
select throws_ok('select public.count_stock((select id from t), 1::smallint, 5)', '42501', null, 'no profile, no count');
reset role;

-- Employee of the main store
select pg_temp.login('b');
select isnt_empty('select * from public.parts', 'employee reads parts');
select is_empty('select * from public.part_costs', 'employee never sees cost');
select is_empty('select * from public.audit_log', 'employee never sees audit');
select is((select count(*)::int from public.profiles), 1, 'employee sees only own profile');
select is((select count(distinct store_id)::int from public.stock), 2, 'employee sees stock of both stores');
select throws_ok('update public.stock set quantity = 1', '42501', null, 'no direct stock write');
select throws_ok('update public.parts set price = 1', '42501', null, 'no direct price write');
select throws_ok('update public.profiles set role = ''owner''', '42501', null, 'no self promotion');
select throws_ok($$ insert into public.stock_movements (part_id, store_id, kind, delta, balance, actor_name) select id, 1, 'count', 1, 1, 'x' from t $$, '42501', null, 'no forged movement');
select lives_ok('select public.count_stock((select id from t), 1::smallint, 7)', 'employee counts own store');
select is((select quantity from public.stock where part_id = (select id from t) and store_id = 1), 7::numeric, 'count sets the balance');
select throws_ok('select public.count_stock((select id from t), 2::smallint, 7)', '42501', null, 'employee cannot count other store');
select throws_ok('select public.count_stock((select id from t), 1::smallint, -1)', '22023', null, 'negative count refused');
select throws_ok('select public.adjust_stock((select id from t), 1::smallint, 1, ''x'')', '42501', null, 'employee cannot adjust');
select throws_ok('select public.import_parts(''[]'')', '42501', null, 'employee cannot import');
select lives_ok('select public.transfer_stock((select id from t), 2::smallint, 1::smallint, 2)', 'employee takes from the other store');
select is((select quantity from public.stock where part_id = (select id from t) and store_id = 1), 9::numeric, 'transfer adds to destination');
select throws_ok('select public.transfer_stock((select id from t), 1::smallint, 2::smallint, 1)', '42501', null, 'employee cannot send stock away');
select is((select count(*)::int from public.stock_movements where store_id = 2), 0, 'employee does not see other store history');
reset role;

-- Accountant
select pg_temp.login('d');
select isnt_empty('select * from public.stock_movements', 'accountant reads history');
select throws_ok('select public.count_stock((select id from t), 1::smallint, 1)', '42501', null, 'accountant changes nothing');
reset role;

-- Owner
select pg_temp.login('a');
select isnt_empty('select * from public.part_costs', 'owner sees cost');
select is((select code from public.search_parts('101') limit 1), '00101', 'search by code without zeros');
select is((select code from public.search_parts('lamina') limit 1), '00102', 'search ignores accents');
select is((select code from public.search_parts('ex20010') limit 1), '00101', 'search ignores punctuation in maker code');
select is(public.import_parts('[{"code":"00101","name":"N","unit":"UN","price":1,"quantity":99,"active":true},{"code":"90001","name":"NEW","unit":"UN","price":5,"quantity":4,"active":true}]'),
  '{"kept": 0, "created": 1, "updated": 1}'::jsonb, 'import creates and updates');
select is((select quantity from public.stock where part_id = (select id from t) and store_id = 1), 9::numeric, 'import keeps a counted balance');
select throws_ok($$ select public.update_user('00000000-0000-0000-0000-00000000000a', 'x', 'employee', 1::smallint, true) $$, '22023', null, 'owner cannot lock themselves out');
reset role;

select * from finish();
rollback;
