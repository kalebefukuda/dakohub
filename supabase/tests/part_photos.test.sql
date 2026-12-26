begin;
select plan(23);

create function pg_temp.login(n text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true),
    set_config('role', 'authenticated', true) $$;
create temp table t as select id, '11111111-1111-4111-8111-111111111111'::uuid as photo from public.parts where code = '00101';
grant select on t to authenticated, anon;
-- Storage only lets its own service delete. Here the service is the test.
select set_config('storage.allow_delete_query', 'true', true);

set local role anon;
select throws_ok('select public.set_part_photo(id, photo) from t', '42501', null, 'anon sets no photo');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('part-photos', '11111111-1111-4111-8111-111111111111.jpg') $$, '42501', null, 'anon sends no file');
reset role;

select pg_temp.login('d');
select throws_ok('select public.set_part_photo(id, photo) from t', '42501', null, 'accountant sets no photo');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('part-photos', '11111111-1111-4111-8111-111111111111.jpg') $$, '42501', null, 'accountant sends no file');
reset role;

select pg_temp.login('e');
select lives_ok($$ insert into storage.objects (bucket_id, name) values
  ('part-photos', '11111111-1111-4111-8111-111111111111.jpg'), ('part-photos', '11111111-1111-4111-8111-111111111111.small.jpg'),
  ('part-photos', '22222222-2222-4222-8222-222222222222.jpg') $$, 'seller sends a photo');
select throws_ok($$ insert into storage.objects (bucket_id, name) values ('part-photos', 'anything.jpg') $$, '42501', null, 'only names made by the app');
select lives_ok('select public.set_part_photo(id, photo) from t', 'seller sets the photo');
select throws_ok('select public.set_part_photo(gen_random_uuid(), null)', 'P0002', null, 'unknown part');
select throws_ok('update public.parts set photo = null', '42501', null, 'no direct photo write');
select is((select photo from public.search_parts('00101') limit 1), (select photo from t), 'search brings the photo');
delete from storage.objects where bucket_id = 'part-photos';
select results_eq($$ select name from storage.objects where bucket_id = 'part-photos' order by name $$,
  $$ values ('11111111-1111-4111-8111-111111111111.jpg'), ('11111111-1111-4111-8111-111111111111.small.jpg') $$, 'only the photo in use stays');

-- Search: group, order and stock
select is((select count(*)::int from public.search_parts(p_groups => array['PANELAS'])), 2, 'group alone');
select is((select code from public.search_parts('valvula', p_groups => array['PANELAS'])), '00104', 'group with words');
select is_empty($$ select * from public.search_parts('correia', p_groups => array['PANELAS']) $$, 'part of another group stays out');
select is((select count(*)::int from public.search_parts(p_groups => array['PANELAS', 'nothing here'])), 2, 'more than one group adds up');
select is((select code from public.search_parts(p_sort => 'cheap') limit 1), '00104', 'cheapest first');
select is((select code from public.search_parts(p_sort => 'expensive') limit 1), '00109', 'most expensive first');
select is((select code from public.search_parts(p_sort => 'cheap') offset 11), '00112', 'no price comes last');
reset role;

insert into public.orders (id, store_id, status, subtotal, total, seller_name, paid_at)
  values ('33333333-3333-4333-8333-333333333333', 1, 'paid', 12, 12, 'x', now());
insert into public.order_items (order_id, line, part_id, source_store_id, code, name, unit, quantity, unit_price, total)
  select '33333333-3333-4333-8333-333333333333', 1, id, 1, code, name, unit, 1, 12, 12 from public.parts where code = '00103';
select pg_temp.login('e');
select is((select code from public.search_parts(p_sort => 'sold') limit 1), '00103', 'most sold first');
reset role;
select pg_temp.login('c');
select isnt((select code from public.search_parts(p_sort => 'sold', p_store => 2::smallint) limit 1), '00103', 'each store has its own list');
reset role;

-- Three parts are left with stock: one only in store 1, one only in store 2, one in both.
update public.stock set quantity = 0;
insert into public.stock (part_id, store_id, quantity)
  select id, store, 5 from public.parts, unnest(array[1, 2]::smallint[]) store
   where (code, store) in (('00101', 1), ('00102', 2), ('00103', 1), ('00103', 2))
  on conflict (part_id, store_id) do update set quantity = 5;
select pg_temp.login('e');
select results_eq($$ select code from public.search_parts(p_filter => 'in_stock') order by code $$, $$ values ('00101'), ('00103') $$, 'in the store in use');
select results_eq($$ select code from public.search_parts(p_filter => 'elsewhere') order by code $$, $$ values ('00102'), ('00103') $$, 'in the other store');
select results_eq($$ select code from public.search_parts(p_filter => 'anywhere') order by code $$, $$ values ('00101'), ('00102'), ('00103') $$, 'in any store');
reset role;

select * from finish();
rollback;
