begin;
select plan(28);

create function pg_temp.login(n text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true) $$;
create function pg_temp.save(p_customer uuid) returns bigint language sql as $$
  select public.save_order('30000000-0000-0000-0000-000000000001', 1::smallint,
    (select jsonb_build_array(jsonb_build_object('part_id', id, 'quantity', 1)) from public.parts where code = '00102'), p_customer) $$;
create function pg_temp.found(q text) returns text language sql as $$
  select string_agg(name, ', ' order by name) from public.search_customers(q) $$;
create temp table c (ana uuid);
grant all on c to authenticated;
grant execute on function pg_temp.save(uuid), pg_temp.found(text) to authenticated;

set local role anon;
select throws_ok('select * from public.customers', '42501', null, 'anon does not read customers');
select throws_ok($$ select public.save_customer('Ana', '52998224725') $$, '42501', null, 'nor registers one');
reset role;

-- A seller of the main store
select pg_temp.login('e');
select lives_ok($$ insert into c select public.save_customer(' Ana Exemplo ', '52998224725', '65999990000') $$, 'seller registers a customer');
select is((select name from public.customers), 'Ana Exemplo', 'the name is trimmed');
select throws_ok($$ insert into public.customers (name, document, created_by) values ('x', '11144477735', 'x') $$, '42501', null, 'but does not write in the table');
select throws_ok($$ select public.save_customer('  ', '11144477735') $$, '22023', null, 'a customer needs a name');
select throws_ok($$ select public.save_customer('Bia', '') $$, '22023', 'Escreva o CPF ou CNPJ do cliente.', 'and a document');
select throws_ok($$ select public.save_customer('Bia', '123') $$, '22023', null, 'with all digits');
select throws_ok($$ select public.save_customer('Bia', '11144477735', '9999') $$, '22023', null, 'and so must the phone be');
select throws_ok($$ select public.save_customer('Bia', '52998224725') $$, '23505', 'Este CPF ou CNPJ já é de Ana Exemplo.', 'a document is of one customer');
select lives_ok($$ select public.save_customer('José da Oficina', '11222333000181') $$, 'a company, without a phone');
select lives_ok($$ select public.save_customer('José da Oficina', '11144477735') $$, 'two people may have the same name');

select is(pg_temp.found('jose ofi'), 'José da Oficina, José da Oficina', 'finds by parts of the name, without accents');
select is(pg_temp.found('(65) 99999-0000'), 'Ana Exemplo', 'by phone, as people write it');
select is(pg_temp.found('529.982.247-25'), 'Ana Exemplo', 'and by document');
select is(pg_temp.found('%'), null, 'a wildcard is just a letter');
select is((select count(*)::int from public.search_customers('')), 3, 'without a search, everyone');

select throws_ok('select pg_temp.save(null)', '22023', 'Escolha o cliente do pedido.', 'an order needs a customer');
select throws_ok('select pg_temp.save(gen_random_uuid())', '22023', null, 'from the register');
select lives_ok('select pg_temp.save(ana) from c', 'with one it goes');
select results_eq('select customer_id, customer_name, customer_document from public.orders',
  $$ select ana, 'Ana Exemplo', '52998224725' from c $$, 'and keeps the name and the document');
select lives_ok($$ select public.save_customer('Ana Nova', '52998224725', '65999990000', ana) from c $$, 'a register can be corrected');
select is((select customer_name from public.orders), 'Ana Exemplo', 'and the order stays as it was');
select throws_ok('select public.delete_customer(ana) from c', '42501', null, 'employee erases nobody');
reset role;

select pg_temp.login('d');
select is((select count(*)::int from public.customers), 0, 'the accountant sees no customer');
reset role;

select pg_temp.login('a');
select lives_ok('select public.delete_customer(ana) from c', 'owner erases a customer');
select results_eq('select customer_id, customer_name from public.orders', $$ values (null::uuid, 'Ana Exemplo') $$, 'the order keeps the name');
reset role;
select is((select count(*)::int from public.audit_log where table_name = 'customers'), 0, 'and nothing is left in the history');

select * from finish();
rollback;
