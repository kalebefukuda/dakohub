-- Tax review: accounting fills in the NCM and confirms what came from the old system, many parts at a time.

-- Who confirmed the NCM. A new import never overwrites a confirmed one.
alter table public.part_taxes add column confirmed_by text, add column confirmed_at timestamptz;

-- Every part has its line, so the ones without data can be listed.
insert into public.part_taxes (part_id) select id from public.parts on conflict do nothing;
create function private.add_part_taxes() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.part_taxes (part_id) values (new.id) on conflict do nothing;
  return null;
end $$;
revoke execute on function private.add_part_taxes() from public, anon, authenticated;
create trigger parts_have_taxes after insert on public.parts for each row execute function private.add_part_taxes();

-- Without an NCM, confirms the one each part already has.
-- What the accountant saves is reviewed. The owner says whether accounting confirmed it.
-- A doubtful line that gets another NCM was matched to the wrong part, so its ICMS data goes too.
create function public.set_ncm(p_parts uuid[], p_ncm text default null, p_reviewed boolean default false) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_ncm text := nullif(regexp_replace(p_ncm, '[.\s]', '', 'g'), '');
  v_count integer;
begin
  perform private.require_role('owner', 'accountant');
  if v_ncm !~ '^[0-9]{8}$' then
    raise exception 'O NCM tem 8 números. Confira.' using errcode = '22023';
  end if;
  update public.part_taxes
     set ncm = coalesce(v_ncm, ncm),
         icms_treatment = case when status = 'doubtful' and ncm is distinct from coalesce(v_ncm, ncm) then null else icms_treatment end,
         icms_code = case when status = 'doubtful' and ncm is distinct from coalesce(v_ncm, ncm) then null else icms_code end,
         status = case when p_reviewed or private.my_role() = 'accountant' then 'reviewed' else 'unreviewed' end::public.tax_status,
         confirmed_by = private.my_name(), confirmed_at = now()
   where part_id = any (p_parts) and coalesce(v_ncm, ncm) is not null;
  get diagnostics v_count = row_count;
  if v_count = 0 then
    raise exception 'Escolha as peças e escreva o NCM.' using errcode = '22023';
  end if;
  return v_count;
end $$;

-- The spreadsheet back from accounting: [{code, name, ncm}]. The name must match too, because a
-- spreadsheet may drop the zeros of the code. What does not match comes back and is not saved.
create function public.import_ncm(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  r record;
  v_ids uuid[];
  v_saved int := 0;
  v_refused jsonb := '[]';
begin
  perform private.require_role('owner', 'accountant');
  for r in select trim(x.code) as code, trim(x.name) as name, regexp_replace(x.ncm, '[.\s]', '', 'g') as ncm
             from jsonb_to_recordset(p_rows) as x(code text, name text, ncm text) loop
    select array_agg(id) into v_ids from public.parts
     where ltrim(code, '0') = ltrim(r.code, '0') and private.normalize(name) = private.normalize(r.name);
    if cardinality(v_ids) = 1 and r.ncm ~ '^[0-9]{8}$' then
      v_saved := v_saved + public.set_ncm(v_ids, r.ncm, true);
    else
      v_refused := v_refused || jsonb_build_array(concat_ws(' ', r.code, r.name));
    end if;
  end loop;
  return jsonb_build_object('saved', v_saved, 'refused', v_refused);
end $$;

revoke execute on function public.set_ncm(uuid[], text, boolean), public.import_ncm(jsonb) from public, anon;
grant execute on function public.set_ncm(uuid[], text, boolean), public.import_ncm(jsonb) to authenticated;

-- Same as before, but an NCM confirmed by a person stays.
create or replace function public.import_parts(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_store smallint := (select id from public.stores where is_main);
  r record;
  v_id uuid;
  v_edited timestamptz;
  v_quantity numeric;
  v_created int := 0;
  v_updated int := 0;
  v_kept int := 0;
begin
  perform private.require_role('owner');
  for r in
    select * from jsonb_to_recordset(p_rows) as x(
      code text, name text, group_name text, manufacturer_code text, barcode text, unit text,
      price numeric, cost numeric, quantity numeric, minimum numeric, notes text, active boolean,
      ncm text, icms_treatment text, icms_code text, tax_doubtful boolean)
  loop
    select id, edited_at into v_id, v_edited from public.parts where code = r.code;
    if v_id is null then
      insert into public.parts (code, name, group_name, manufacturer_code, barcode, unit, price, notes, active)
      values (r.code, r.name, r.group_name, r.manufacturer_code, r.barcode, r.unit, r.price, r.notes, r.active)
      returning id into v_id;
      v_created := v_created + 1;
    elsif v_edited is null then
      update public.parts
         set name = r.name, group_name = r.group_name, manufacturer_code = r.manufacturer_code,
             barcode = r.barcode, unit = r.unit, price = r.price, notes = r.notes, active = r.active
       where id = v_id;
      v_updated := v_updated + 1;
    else
      v_kept := v_kept + 1;
    end if;

    if r.cost is not null and v_edited is null then
      insert into public.part_costs (part_id, cost) values (v_id, r.cost)
      on conflict (part_id) do update set cost = excluded.cost;
    end if;

    if r.ncm is not null or r.icms_treatment is not null then
      insert into public.part_taxes as t (part_id, ncm, icms_treatment, icms_code, status)
      values (v_id, r.ncm, r.icms_treatment, r.icms_code,
              case when r.tax_doubtful then 'doubtful' else 'unreviewed' end::public.tax_status)
      on conflict (part_id) do update
         set ncm = excluded.ncm, icms_treatment = excluded.icms_treatment,
             icms_code = excluded.icms_code, status = excluded.status
       where t.confirmed_at is null;
    end if;

    insert into public.stock (part_id, store_id, minimum) values (v_id, v_store, greatest(coalesce(r.minimum, 0), 0))
    on conflict do nothing;
    -- Once a part was counted or moved here, this system knows better than the old one.
    if not exists (select 1 from public.stock_movements
                    where part_id = v_id and store_id = v_store and kind <> 'import') then
      select quantity into v_quantity from public.stock where part_id = v_id and store_id = v_store for update;
      if v_quantity <> coalesce(r.quantity, 0) then
        perform private.apply_movement(v_id, v_store, coalesce(r.quantity, 0) - v_quantity, 'import', 'Sistema antigo');
      end if;
    end if;
  end loop;
  return jsonb_build_object('created', v_created, 'updated', v_updated, 'kept', v_kept);
end $$;
