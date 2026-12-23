begin;
select plan(26);

create function pg_temp.login(n text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true) $$;
create function pg_temp.part(c text) returns uuid language sql as $$ select id from public.parts where code = c $$;
create function pg_temp.tax(c text) returns text language sql as $$
  select concat_ws(' ', coalesce(ncm, '-'), status) from public.part_taxes where part_id = pg_temp.part(c) $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

select is((select count(*) from public.part_taxes), (select count(*) from public.parts), 'every part has a tax line');

set local role anon;
select throws_ok($$ select public.set_ncm('{}', '11112222') $$, '42501', null, 'anon cannot set an NCM');
reset role;
select pg_temp.login('b');
select throws_ok($$ select public.set_ncm(array[pg_temp.part('00102')], '11112222') $$, '42501', null, 'employee cannot either');
select throws_ok($$ select public.import_ncm('[]') $$, '42501', null, 'nor send a spreadsheet');
reset role;

select pg_temp.login('a');
select throws_ok($$ select public.set_ncm(array[pg_temp.part('00102')], '1234') $$, '22023', null, 'an NCM has 8 digits');
select throws_ok($$ select public.set_ncm(array[pg_temp.part('00102')]) $$, '22023', null, 'nothing to confirm without an NCM');
select is(pg_temp.tax('00101'), '00000000 doubtful', 'starts as doubtful');
select is(public.set_ncm(array[pg_temp.part('00101')]), 1, 'the owner confirms the match');
select is(pg_temp.tax('00101'), '00000000 unreviewed', 'which still waits for accounting');
select is(public.set_ncm(array[pg_temp.part('00102'), pg_temp.part('00103')], '1111.22.22'), 2, 'many parts at once, with dots');
select is(pg_temp.tax('00103'), '11112222 unreviewed', 'saved only with digits');
select public.set_ncm(array[pg_temp.part('00103')], null, true);
select is(pg_temp.tax('00103'), '11112222 reviewed', 'the owner may say accounting confirmed');
reset role;

select pg_temp.login('d');
select is(public.set_ncm(array[pg_temp.part('00102')], '33334444'), 1, 'the accountant sets it');
select is(pg_temp.tax('00102'), '33334444 reviewed', 'and it is reviewed');
select is((select confirmed_by from public.part_taxes where part_id = pg_temp.part('00102')), 'Contador Exemplo', 'with a name on it');
select throws_ok($$ select public.save_part(null, '9', 'X', '', '', '', 'UN', 1, 1, '', true) $$, '42501', null, 'the accountant still does not edit parts');

-- Spreadsheet
select is(public.import_ncm('[{"code":"104","name":"valvula panela de pressao","ncm":"55556666"},
  {"code":"00105","name":"OUTRA PECA","ncm":"55556666"}, {"code":"00106","name":"MANGUEIRA DE GÁS 1,20M","ncm":"555"}]'),
  '{"saved": 1, "refused": ["00105 OUTRA PECA", "00106 MANGUEIRA DE GÁS 1,20M"]}'::jsonb, 'saves what matches and returns the rest');
select is(pg_temp.tax('00104'), '55556666 reviewed', 'lost zeros and accents do not matter');
select is(pg_temp.tax('00105'), '- unreviewed', 'the same code with another name is refused');
reset role;

-- Importing the old system again
select pg_temp.login('a');
select lives_ok($$ select public.import_parts('[
  {"code":"00101","name":"COPO","unit":"UN","quantity":1,"active":true,"ncm":"99999999","tax_doubtful":true},
  {"code":"00107","name":"BOMBA","unit":"UN","quantity":1,"active":true,"ncm":"99999999","icms_treatment":"X","icms_code":"1","tax_doubtful":true},
  {"code":"77777","name":"NOVA","unit":"UN","quantity":1,"active":true}]') $$, 'import again');
select is(pg_temp.tax('00101'), '00000000 unreviewed', 'what a person confirmed stays');
select is(pg_temp.tax('00107'), '99999999 doubtful', 'the others are filled in');
select is(pg_temp.tax('77777'), '- unreviewed', 'a new part gets its line');
select is((select icms_treatment from public.part_taxes where part_id = pg_temp.part('00107')), 'X', 'the import brings the ICMS data');
select public.set_ncm(array[pg_temp.part('00107')], '11112222');
select is((select concat(icms_treatment, icms_code) from public.part_taxes where part_id = pg_temp.part('00107')), '', 'the ICMS data of the wrong part goes away with its NCM');
reset role;
select is((select count(*)::int from public.audit_log where table_name = 'part_taxes' and record_id = pg_temp.part('00102')::text), 2, 'changes are recorded');

select * from finish();
rollback;
