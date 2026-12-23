begin;
select plan(56);

create function pg_temp.login(n text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true) $$;
-- b: 22.50; z: no price in the register
create temp table t as select
  (select id from public.parts where code = '00102') b,
  (select id from public.parts where code = '00112') z,
  null::uuid r, null::uuid r2;
grant select, update on t to authenticated, anon;
update public.stock set quantity = 10 where part_id in (select b from t union select z from t);
create function pg_temp.qty() returns numeric language sql as $$ select quantity from public.stock where part_id = (select b from t) and store_id = 1 $$;
create function pg_temp.status() returns text language sql as $$ select status::text from public.repairs where id = (select r from t) $$;
create function pg_temp.open(s int, id uuid default null) returns uuid language sql as $$
  select public.save_repair(s::smallint, 'service_appliance', ' Ana ', '65999990000', 'Liquidificador', '', 'Não liga', '', id) $$;
create function pg_temp.quote(labor numeric, b_qty numeric, z_price numeric default null) returns void language sql as $$
  select public.save_repair_quote(r, '', labor, (select coalesce(jsonb_agg(x), '[]') from (
    select b as part_id, b_qty as quantity, 1 as unit_price where b_qty > 0
    union all select z, 1, z_price where z_price is not null) x)) from t $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

set local role anon;
select throws_ok('select * from public.repairs', '42501', null, 'anon cannot read repairs');
select throws_ok('select pg_temp.open(1)', '42501', null, 'anon cannot open one');
reset role;

-- Arrival and quote
select pg_temp.login('e');
select throws_ok('select pg_temp.open(2)', '42501', null, 'employee cannot open a repair in the other store');
select throws_ok($$ select public.save_repair(1::smallint, 'expense', 'Ana', '', 'X', '', 'Y', '') $$, '22023', null, 'only service categories');
select throws_ok($$ select public.save_repair(1::smallint, 'service_appliance', 'Ana', '123', 'X', '', 'Y', '') $$, '22023', null, 'phone needs the area code');
select lives_ok('update t set r = pg_temp.open(1)', 'seller opens a repair');
select is((select customer_name from public.repairs), 'Ana', 'customer name is trimmed');
select throws_ok('update public.repairs set total = 1', '42501', null, 'no direct write');
select throws_ok('select public.approve_repair(r, 0) from t', '22023', null, 'nothing to approve before the quote');
select throws_ok('select pg_temp.quote(50, 1, 0)', '22023', null, 'a part without price needs one');
select throws_ok('select pg_temp.quote(-1, 1)', '22023', null, 'negative labor refused');
select lives_ok('select pg_temp.quote(50, 2, 30)', 'quote with labor and parts');
select is((select total from public.repairs), 125.00, 'register price wins over the device, typed price fills the gap');
select is(pg_temp.status(), 'quoted', 'waits for the customer');
select is(pg_temp.qty(), 10::numeric, 'a quote does not touch stock');
select throws_ok('select public.use_repair_part(r, b, true) from t', '22023', null, 'no part is used before approval');
select throws_ok('select public.approve_repair(r, 100) from t', '22023', null, 'approves only the value on screen');
select lives_ok('select public.approve_repair(r, 125) from t', 'customer approves');

-- Parts
select lives_ok('select public.use_repair_part(r, b, true) from t', 'part is used');
select lives_ok('select public.use_repair_part(r, b, true) from t', 'tapping twice is harmless');
select is(pg_temp.qty(), 8::numeric, 'stock goes down once');
select is((select kind::text || note from public.stock_movements where part_id = (select b from t) order by id desc limit 1),
  'repair_useConserto ' || (select number from public.repairs), 'history says which repair');
select throws_ok('select pg_temp.quote(50, 1, 30)', '22023', null, 'a used part cannot change');
select throws_ok('select public.finish_repair(r) from t', '22023', null, 'cannot finish with a part not used');
reset role;
update public.parts set price = 99 where id = (select b from t);
select pg_temp.login('e');
select lives_ok('select pg_temp.quote(50, 2)', 'takes out the part that was not needed');
select is((select total || pg_temp.status() from public.repairs), '95.00approved', 'agreed price holds and a lower quote stays approved');
select lives_ok('select pg_temp.quote(90, 2)', 'labor goes up');
select is(pg_temp.status(), 'quoted', 'a higher quote needs a new answer');
select lives_ok('select public.approve_repair(r, 135) from t', 'approved again');
select lives_ok('select public.finish_repair(r) from t', 'finished');

-- Payment
select throws_ok($$ select public.deliver_repair(r, 135, '[{"method":"cash","amount":135}]') from t $$, '42501', null, 'seller receives nothing');
reset role;
select pg_temp.login('f');
select throws_ok($$ select public.deliver_repair(r, 135, '[{"method":"cash","amount":135}]') from t $$, '22023', null, 'closed cash takes no payment');
select public.open_cash(1::smallint, 0);
select throws_ok($$ select public.deliver_repair(r, 135, '[{"method":"cash","amount":100}]') from t $$, '22023', null, 'payment must match the total');
select lives_ok($$ select public.deliver_repair(r, 135, '[{"method":"cash","amount":35},{"method":"pix","amount":100}]') from t $$, 'cashier receives');
select is((select sum(amount) from public.cash_entries where category = 'part_sale'), 45.00, 'parts are separate in the book');
select is((select sum(amount) from public.cash_entries where category = 'service_appliance'), 90.00, 'from the service');
select is((select sum(amount) from public.cash_entries where method = 'pix'), 100.00, 'and the payment methods add up');
select throws_ok($$ select public.deliver_repair(r, 135, '[{"method":"cash","amount":135}]') from t $$, '22023', null, 'not twice');
select throws_ok($$ select public.cancel_repair(r, 'x') from t $$, '22023', null, 'a delivered repair is not cancelled');
reset role;

select pg_temp.login('a');
select throws_ok('select public.reverse_cash_entry((select min(id) from public.cash_entries))', '22023', null, 'repair money is not undone in the book');
select lives_ok('select public.set_repair_warranty(90::smallint)', 'owner sets the warranty');
reset role;

-- Undo and pay again
select pg_temp.login('f');
select lives_ok($$ select public.undo_repair_delivery(r, 'Valor errado') from t $$, 'cashier undoes the delivery');
select is((select sum(amount) || pg_temp.status() from public.cash_entries), '0.00ready', 'money leaves and it is ready again');
select lives_ok($$ select public.deliver_repair(r, 135, '[{"method":"debit","amount":135}]') from t $$, 'paid again');
select is((select warranty_days from public.repairs), 90::smallint, 'with the warranty of the day');
select lives_ok($$ select public.undo_repair_delivery(r, 'De novo') from t $$, 'undone again');
select is((select sum(amount) from public.cash_entries), 0.00, 'and each entry is reversed once');
select lives_ok($$ select public.cancel_repair(r, 'Aberto errado') from t $$, 'then cancelled');
select is(pg_temp.qty(), 10::numeric, 'and the parts come back');

-- Refused quote
select throws_ok($$ select public.add_technician('Zé') $$, '42501', null, 'employee adds no technician');
update t set r = pg_temp.open(1);
select pg_temp.quote(50, 1);
select public.approve_repair(r, 149) from t;
select public.use_repair_part(r, b, true) from t;
select lives_ok('select public.refuse_repair(r, 20) from t', 'customer gives up halfway');
select is(pg_temp.qty(), 10::numeric, 'used parts come back');
select lives_ok($$ select public.deliver_repair(r, 20, '[{"method":"cash","amount":20}]') from t $$, 'pays only the fee');
select is((select sum(amount) from public.cash_entries where category = 'part_sale'), 0.00, 'the fee is service, not parts');
reset role;

select pg_temp.login('c');
select is((select count(*)::int from public.repairs) + (select count(*)::int from public.repair_items), 0, 'the other store sees nothing');
reset role;
select pg_temp.login('d');
select is((select count(*)::int from public.repairs), 0, 'nor does the accountant');
reset role;

select * from finish();
rollback;
