-- A photo for each part, and a parts search that also filters by group, by the stock of the other store, and sorts.

-- Names the two files in the bucket: <photo>.jpg and <photo>.small.jpg.
-- A new photo gets a new name, so a browser never shows the old one.
alter table public.parts add column photo uuid;

-- Anyone with the address of a photo can open it. Only staff can list, add or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('part-photos', 'part-photos', true, 1048576, array['image/jpeg']);

create policy "staff list part photos" on storage.objects for select to authenticated
  using (bucket_id = 'part-photos' and (select private.my_role()) in ('owner', 'employee'));
create policy "staff add part photos" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'part-photos' and (select private.my_role()) in ('owner', 'employee')
    and objects.name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(\.small)?\.jpg$'
  );
-- The photo a part is using stays.
create policy "staff delete unused part photos" on storage.objects for delete to authenticated
  using (
    bucket_id = 'part-photos' and (select private.my_role()) in ('owner', 'employee')
    and not exists (select 1 from public.parts p where p.photo::text = split_part(objects.name, '.', 1))
  );

-- Whoever is at the shelf takes the photo, so employees may do it too. The audit keeps who changed it.
create function public.set_part_photo(p_part uuid, p_photo uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_role('owner', 'employee');
  update public.parts set photo = p_photo where id = p_part;
  if not found then
    raise exception 'Peça não encontrada.' using errcode = 'P0002';
  end if;
end $$;

-- The version of the site already online keeps working: the new arguments are optional and come last.
drop function public.search_parts(text, text, smallint, int, int);
create function public.search_parts(
  p_query text default '', p_filter text default 'active', p_store smallint default 1,
  p_limit int default 50, p_offset int default 0, p_groups text[] default null, p_sort text default 'name'
) returns table (
  id uuid, code text, name text, manufacturer_code text, group_name text, unit text,
  price numeric, active boolean, stock jsonb, total bigint, photo uuid, notes text
)
language sql stable security invoker set search_path = ''
as $$
  with q as (
    select trim(private.normalize(p_query)) as text
  ), words as (
    select replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_') as word,
           regexp_replace(w, '[^a-z0-9]', '', 'g') as compact
      from q, regexp_split_to_table(q.text, '\s+') w
     where w <> ''
  ), sold as (
    select i.part_id, count(*) as times
      from public.orders o join public.order_items i on i.order_id = o.id
     where p_sort = 'sold' and o.store_id = p_store and o.status = 'paid' and o.paid_at > now() - interval '90 days'
     group by i.part_id
  ), found as (
    select p.*, s.quantity, s.minimum, s.counted_at, sold.times,
           case when p.price > 0.10 then p.price end as real_price
      from public.parts p
      left join public.stock s on s.part_id = p.id and s.store_id = p_store
      left join sold on sold.part_id = p.id
     where not exists (
             select 1 from words
              where not (p.search_text like '%' || word || '%'
                         or (length(compact) >= 5 and p.search_text like '%' || compact || '%'))
           )
       and (p_groups is null or p.group_name = any (p_groups))
       and case p_filter
             when 'inactive' then not p.active
             when 'in_stock' then p.active and s.quantity > 0
             when 'elsewhere' then p.active and exists (
               select 1 from public.stock o where o.part_id = p.id and o.store_id <> p_store and o.quantity > 0)
             when 'anywhere' then p.active and exists (select 1 from public.stock o where o.part_id = p.id and o.quantity > 0)
             when 'low' then p.active and s.minimum > 0 and s.quantity <= s.minimum
             when 'negative' then p.active and s.quantity < 0
             when 'uncounted' then p.active and s.counted_at is null
             when 'no_price' then p.active and coalesce(p.price, 0) <= 0.10
             else p.active
           end
  )
  select f.id, f.code, f.name, f.manufacturer_code, f.group_name, f.unit, f.price, f.active,
         (select coalesce(jsonb_object_agg(s.store_id, jsonb_build_object(
                   'quantity', s.quantity, 'minimum', s.minimum, 'counted_at', s.counted_at)), '{}'::jsonb)
            from public.stock s where s.part_id = f.id),
         count(*) over (), f.photo, f.notes
    from found f, q
   order by (q.text <> '' and ltrim(f.code, '0') = ltrim(q.text, '0')) desc,
            (q.text <> '' and private.normalize(f.manufacturer_code) = q.text) desc,
            case when p_sort = 'cheap' then f.real_price end asc nulls last,
            case when p_sort = 'expensive' then f.real_price end desc nulls last,
            (q.text <> '' and private.normalize(f.name) like split_part(q.text, ' ', 1) || '%') desc,
            f.times desc nulls last,
            -- Before there are sales to count, what the store has comes first.
            (p_sort = 'sold' and coalesce(f.quantity, 0) > 0) desc,
            f.name, f.code
   limit least(p_limit, 100) offset p_offset
$$;

revoke execute on function public.set_part_photo(uuid, uuid), public.search_parts(text, text, smallint, int, int, text[], text) from public, anon;
grant execute on function public.set_part_photo(uuid, uuid), public.search_parts(text, text, smallint, int, int, text[], text) to authenticated;
