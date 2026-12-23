begin;
select plan(57);

create function pg_temp.login(n text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true) $$;
create temp table t as select
  (select id from public.parts where code = '00102') b,
  (select id from public.parts where code = '00110') m,
  null::uuid p;
grant select, update on t to authenticated, anon;
update public.stock set quantity = 10 where part_id in (select b from t union select m from t);
create function pg_temp.qty(part uuid) returns numeric language sql as $$ select quantity from public.stock where part_id = part and store_id = 1 $$;
create function pg_temp.status() returns text language sql as $$ select status::text from public.purchases where id = (select p from t) $$;
-- Two boxes of 12 for 48.00, a roll of 50 m for 100.00, and soap that is not for sale. Freight makes 148 + 12 into 176.
create function pg_temp.items(part uuid default null, box numeric default 12) returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('supplier_code', 'L-1', 'description', 'LAMINA CX12', 'unit', 'cx', 'quantity', 2, 'total', 48, 'part_id', part, 'pack', box),
    jsonb_build_object('supplier_code', 'T-9', 'description', 'TUBO ROLO', 'unit', 'RL', 'quantity', 1, 'total', 100, 'part_id', m, 'pack', 50),
    jsonb_build_object('description', 'SABAO', 'unit', 'UN', 'quantity', 1, 'total', 12, 'part_id', null, 'pack', 1, 'stocked', false)) from t $$;
create function pg_temp.save(items jsonb, id uuid default null, plan jsonb default '[{"due_on":"2030-01-10","amount":88},{"due_on":"2030-02-10","amount":88}]',
  key text default repeat('1', 44), name text default 'Fornecedor Exemplo', doc text default '11222333000181', total numeric default 176) returns uuid language sql as $$
  select public.save_purchase(1::smallint, name, doc, total, items, plan, key, '77', '2026-12-01', id) $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

set local role anon;
select throws_ok('select * from public.purchases', '42501', null, 'anon cannot read purchases');
select throws_ok('select pg_temp.save(pg_temp.items())', '42501', null, 'anon cannot buy');
reset role;
select pg_temp.login('b');
select throws_ok('select pg_temp.save(pg_temp.items())', '42501', null, 'employee cannot buy');
select throws_ok($$ select public.save_bill(1::smallint, 'Luz', '2030-01-01', 10) $$, '42501', null, 'nor create a bill');
reset role;
select pg_temp.login('d');
select throws_ok('select pg_temp.save(pg_temp.items())', '42501', null, 'nor does the accountant');
reset role;

-- Draft
select pg_temp.login('a');
select throws_ok($$ select pg_temp.save('[]') $$, '22023', null, 'a purchase needs items');
select throws_ok('select pg_temp.save(pg_temp.items(null, 0))', '22023', null, 'a pack of zero is refused');
select throws_ok($$ select pg_temp.save(pg_temp.items(), name => ' ') $$, '22023', null, 'the supplier has a name');
select throws_ok($$ select pg_temp.save(pg_temp.items(), plan => '[{"due_on":null,"amount":176}]') $$, '22023', null, 'an installment needs a date');
select lives_ok('update t set p = pg_temp.save(pg_temp.items())', 'an unmatched draft is saved');
select is(pg_temp.status(), 'draft', 'waits for the owner');
select is(pg_temp.qty((select b from t)), 10::numeric, 'a draft does not touch stock');
select is((select count(*)::int from public.bills), 0, 'nor creates bills');
select is((select unit from public.purchase_items where line = 1), 'CX', 'units are kept in capitals');
select throws_like('select public.receive_purchase(p) from t', '%LAMINA CX12%', 'says which item has no part');
select throws_like('select pg_temp.save(pg_temp.items())', '%já está na compra%', 'the same invoice does not enter twice');
select lives_ok('select pg_temp.save(pg_temp.items(b), p) from t', 'the draft is replaced');
select is((select count(*)::int from public.purchases), 1, 'and not repeated');
select is((select count(*)::int from public.suppliers), 1, 'the supplier is not repeated either');
select lives_ok($$ select pg_temp.save(pg_temp.items(b), p, '[{"due_on":"2030-01-10","amount":175.99}]') from t $$, 'a draft may not add up yet');
select throws_ok('select public.receive_purchase(p) from t', '22023', null, 'receiving wants installments that add up');
select is(pg_temp.qty((select b from t)), 10::numeric, 'a refused receipt changes nothing');

-- Received
select pg_temp.save(pg_temp.items(b), p) from t;
select lives_ok('select public.receive_purchase(p) from t', 'receive');
select is(pg_temp.qty((select b from t)), 34::numeric, 'two boxes of 12 are 24 units');
select is(pg_temp.qty((select m from t)), 60::numeric, 'a roll is 50 meters');
select is((select cost from public.part_costs where part_id = (select b from t)), 2.2000, 'cost per unit with its share of the freight');
select is((select cost from public.part_costs where part_id = (select m from t)), 2.2000, 'cost per meter too');
select is((select sum(amount) from public.bills), 176.00, 'the bills add up to the invoice');
select is((select string_agg(right(description, 14), '|' order by due_on) from public.bills), 'parcela 1 de 2|parcela 2 de 2', 'each installment says which one it is');
select is((select pack from public.supplier_parts where supplier_code = 'L-1' and unit = 'CX'), 12.000, 'the match is remembered');
select is((select count(*)::int from public.supplier_parts), 2, 'what is not for sale is not');
select throws_ok('select public.receive_purchase(p) from t', '22023', null, 'does not enter twice');
select throws_ok('select pg_temp.save(pg_temp.items(b), p) from t', '22023', null, 'a received purchase does not change');
select throws_ok('select public.cancel_purchase(p) from t', '22023', null, 'nor is discarded');

-- Paying
select throws_ok($$ select public.pay_bill(id, 88, '2099-01-01', false) from public.bills where due_on = '2030-01-10' $$, '22023', null, 'no payment in the future');
select throws_ok($$ select public.pay_bill(id, 88, null, true) from public.bills where due_on = '2030-01-10' $$, '22023', null, 'the drawer must be open');
select lives_ok($$ select public.pay_bill(id, 90.5, '2026-12-20', false) from public.bills where due_on = '2030-01-10' $$, 'paid by the bank, with interest');
select is((select count(*)::int from public.cash_entries), 0, 'the bank does not touch the cash book');
select throws_ok($$ select public.pay_bill(id, 88, '2026-12-20', false) from public.bills where due_on = '2030-01-10' $$, '22023', null, 'not paid twice');
select throws_ok('select public.undo_purchase(p) from t', '22023', null, 'a paid bill holds the purchase');
select lives_ok($$ select public.undo_bill_payment(id) from public.bills where due_on = '2030-01-10' $$, 'undo the bank payment');
select public.open_cash(1::smallint, 200);
select lives_ok($$ select public.pay_bill(id, 88, null, true) from public.bills where due_on = '2030-01-10' $$, 'paid from the drawer');
select is((select amount from public.cash_entries where category = 'expense'), -88.00, 'which goes to the cash book');
select throws_ok('select public.reverse_cash_entry(id) from public.cash_entries', '22023', null, 'undone only on the bill');
select public.undo_bill_payment(id) from public.bills where due_on = '2030-01-10';
select is((select sum(amount) from public.cash_entries), 0.00, 'undoing puts the money back');

-- Undoing the purchase
select lives_ok('select public.undo_purchase(p) from t', 'undo the entry');
select is(pg_temp.qty((select b from t)), 10::numeric, 'the stock goes back');
select is((select count(*)::int from public.bills where cancelled_at is null), 0, 'and the bills are cancelled');
select pg_temp.save(pg_temp.items(b, 6), p) from t;
select public.receive_purchase(p) from t;
select is((select cost from public.part_costs where part_id = (select b from t)), 4.4000, 'receiving again corrects the cost');
select public.undo_purchase(p) from t;
select lives_ok('select public.cancel_purchase(p) from t', 'discard the draft');
select lives_ok('select pg_temp.save(pg_temp.items())', 'the invoice of a discarded purchase can enter again');

-- Loose bills
select lives_ok($$ select public.save_bill(2::smallint, 'Aluguel', '2030-01-05', 900, ' fornecedor exemplo ') $$, 'a bill without a purchase');
select is((select count(*)::int from public.suppliers), 1, 'the same name is the same supplier');
select lives_ok($$ select public.cancel_bill(id) from public.bills where description = 'Aluguel' $$, 'cancel it');
reset role;

select pg_temp.login('b');
select is((select count(*)::int from public.purchases) + (select count(*)::int from public.purchase_items) + (select count(*)::int from public.bills)
  + (select count(*)::int from public.suppliers) + (select count(*)::int from public.supplier_parts), 0, 'employee sees none of it');
select ok(not exists (select 1 from public.stock_movements where kind = 'purchase' and note ~ 'R\$|Fornecedor'), 'the history shows no cost');
select throws_ok('select public.receive_purchase(p) from t', '42501', null, 'employee does not receive');
reset role;

select * from finish();
rollback;
