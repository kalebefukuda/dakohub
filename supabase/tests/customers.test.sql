begin;
select plan(26);

create function pg_temp.login(n text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true) $$;
create function pg_temp.save(p_customer uuid, p_name text default null) returns bigint language sql as $$
  select public.save_order('30000000-0000-0000-0000-000000000001', 1::smallint,
    (select jsonb_build_array(jsonb_build_object('part_id', id, 'quantity', 1)) from public.parts where code = '00102'),
    0, p_name, null, false, p_customer) $$;
create function pg_temp.found(q text) returns text language sql as $$
  select string_agg(name, ', ' order by name) from public.search_customers(q) $$;
create temp table c (ana uuid);
create temp table o (n bigint);
grant all on c, o to authenticated;
grant execute on function pg_temp.save(uuid, text), pg_temp.found(text) to authenticated;

set local role anon;
select throws_ok('select * from public.customers', '42501', null, 'anon does not read customers');
select throws_ok($$ select public.save_customer('Ana') $$, '42501', null, 'nor registers one');
reset role;

-- A seller of the main store
select pg_temp.login('e');
select lives_ok($$ insert into c select public.save_customer(' Ana Exemplo ', '65999990000', '52998224725') $$, 'seller registers a customer');
select is((select name from public.customers), 'Ana Exemplo', 'the name is trimmed');
select throws_ok($$ insert into public.customers (name, created_by) values ('x', 'x') $$, '42501', null, 'but does not write in the table');
select throws_ok($$ select public.save_customer('  ') $$, '22023', null, 'a customer needs a name');
select throws_ok($$ select public.save_customer('Bia', '9999') $$, '22023', null, 'a phone needs all digits');
select throws_ok($$ select public.save_customer('Bia', null, '123') $$, '22023', null, 'and so does a document');
select throws_ok($$ select public.save_customer('Bia', null, '52998224725') $$, '23505', 'Este CPF ou CNPJ já é de Ana Exemplo.', 'a document is of one customer');
select throws_ok($$ select public.save_customer('ANA EXEMPLO', '65999990000') $$, '23505', null, 'same name and phone is the same person');
select lives_ok($$ select public.save_customer('José da Oficina', '6533330000') $$, 'the other fields are optional');

select is(pg_temp.found('jose ofi'), 'José da Oficina', 'finds by parts of the name, without accents');
select is(pg_temp.found('(65) 99999-0000'), 'Ana Exemplo', 'by phone, as people write it');
select is(pg_temp.found('529.982.247-25'), 'Ana Exemplo', 'and by document');
select is(pg_temp.found('%'), null, 'a wildcard is just a letter');
select is(pg_temp.found(''), 'Ana Exemplo, José da Oficina', 'without a search, everyone');

select lives_ok('insert into o select pg_temp.save((select ana from c), $$Outro$$)', 'an order takes a customer');
select results_eq('select customer_id, customer_name, customer_document from public.orders where number = (select n from o)',
  $$ select ana, 'Ana Exemplo', '52998224725' from c $$, 'name and document come from the register');
select lives_ok($$ select public.save_customer('Ana Nova', '65999990000', '52998224725', (select ana from c)) $$, 'a register can be corrected');
select is((select customer_name from public.orders where number = (select n from o)), 'Ana Exemplo', 'and the order stays as it was');
select lives_ok($$ select pg_temp.save(null, 'Bia') $$, 'a name without a register is still fine');
select results_eq('select customer_id, customer_name, customer_document from public.orders where number = (select n from o)', $$ values (null::uuid, 'Bia', null::text) $$, 'and leaves nothing of the other');
select throws_ok('select public.delete_customer(ana) from c', '42501', null, 'employee erases nobody');
reset role;

select pg_temp.login('d');
select is((select count(*)::int from public.customers), 0, 'the accountant sees no customer');
reset role;

select pg_temp.login('a');
select lives_ok('select pg_temp.save(ana), public.delete_customer(ana) from c', 'owner erases a customer');
select results_eq('select customer_id, customer_name from public.orders where number = (select n from o)', $$ values (null::uuid, 'Ana Nova') $$, 'the order keeps the name');
reset role;

select * from finish();
rollback;
