-- Base: stores, users, parts and per-store stock.
-- Every write goes through a function that checks the role; tables are read-only for the app.

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
-- The built-in EXECUTE grant to PUBLIC can only be removed globally, not per schema.
alter default privileges revoke execute on functions from public;

create type public.user_role as enum ('employee', 'owner', 'accountant');
create type public.movement_kind as enum ('import', 'count', 'adjustment', 'transfer_out', 'transfer_in');
create type public.tax_status as enum ('unreviewed', 'doubtful', 'reviewed');

-- Tables ---------------------------------------------------------------

create table public.stores (
  id smallint primary key,
  name text not null unique,
  is_main boolean not null default false,
  cnpj text,
  state_registration text
);
insert into public.stores (id, name, is_main) values (1, 'Matriz', true), (2, 'Filial', false);

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  role public.user_role not null,
  store_id smallint references public.stores (id),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint employee_has_store check (role <> 'employee' or store_id is not null)
);

create function private.normalize(value text) returns text
language sql immutable parallel safe set search_path = ''
as $$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(value, ''))) $$;

create table public.parts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (length(trim(code)) > 0),
  name text not null check (length(trim(name)) > 0),
  group_name text,
  manufacturer_code text,
  barcode text,
  unit text not null default 'UN',
  price numeric(12, 2) check (price >= 0),
  notes text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  -- Set when someone edits the part here, so a new import never overwrites it.
  edited_at timestamptz,
  search_text text not null generated always as (
    private.normalize(
      code || ' ' || name || ' ' || coalesce(manufacturer_code, '') || ' ' ||
      regexp_replace(coalesce(manufacturer_code, ''), '[^A-Za-z0-9]', '', 'g') || ' ' ||
      coalesce(barcode, '') || ' ' || coalesce(notes, '') || ' ' || coalesce(group_name, '')
    )
  ) stored
);
create index parts_search_idx on public.parts using gin (search_text extensions.gin_trgm_ops);
create index parts_name_idx on public.parts (name);

-- Kept apart from parts so employees cannot read it through any route.
create table public.part_costs (
  part_id uuid primary key references public.parts (id) on delete cascade,
  cost numeric(12, 4) not null check (cost >= 0)
);

-- Values copied from the previous system. Accounting decides what is right.
create table public.part_taxes (
  part_id uuid primary key references public.parts (id) on delete cascade,
  ncm text check (ncm ~ '^[0-9]{8}$'),
  icms_treatment text,
  icms_code text,
  status public.tax_status not null default 'unreviewed'
);

create table public.stock (
  part_id uuid not null references public.parts (id) on delete cascade,
  store_id smallint not null references public.stores (id),
  quantity numeric(12, 3) not null default 0,
  minimum numeric(12, 3) not null default 0 check (minimum >= 0),
  counted_at timestamptz,
  primary key (part_id, store_id)
);
create index stock_store_idx on public.stock (store_id);

create table public.stock_movements (
  id bigint generated always as identity primary key,
  part_id uuid not null references public.parts (id),
  store_id smallint not null references public.stores (id),
  kind public.movement_kind not null,
  delta numeric(12, 3) not null,
  balance numeric(12, 3) not null,
  note text,
  transfer_id uuid,
  actor_id uuid references auth.users (id) on delete set null,
  actor_name text not null,
  created_at timestamptz not null default now()
);
create index stock_movements_part_idx on public.stock_movements (part_id, created_at desc);
create index stock_movements_store_idx on public.stock_movements (store_id, created_at desc);
create index stock_movements_actor_idx on public.stock_movements (actor_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  record_id text not null,
  changes jsonb not null,
  actor_id uuid,
  created_at timestamptz not null default now()
);
create index audit_log_record_idx on public.audit_log (table_name, record_id, created_at desc);

-- Who is asking ---------------------------------------------------------

create function private.my_role() returns public.user_role
language sql stable security definer set search_path = ''
as $$ select role from public.profiles where user_id = (select auth.uid()) and active $$;

create function private.my_store() returns smallint
language sql stable security definer set search_path = ''
as $$ select store_id from public.profiles where user_id = (select auth.uid()) and active $$;

create function private.require_role(variadic allowed public.user_role[]) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if private.my_role() is null or not (private.my_role() = any (allowed)) then
    raise exception 'Você não tem permissão para fazer isso.' using errcode = '42501';
  end if;
end $$;

-- Employees only change the stock of the store where they work.
create function private.require_store(p_store smallint) returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_role('owner', 'employee');
  if private.my_role() = 'employee' and private.my_store() is distinct from p_store then
    raise exception 'Você só pode mexer no estoque da sua loja.' using errcode = '42501';
  end if;
end $$;

-- Audit -----------------------------------------------------------------

create function private.audit_update() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_old jsonb := to_jsonb(old) - 'search_text' - 'edited_at';
  v_new jsonb := to_jsonb(new) - 'search_text' - 'edited_at';
  v_changes jsonb;
begin
  select jsonb_object_agg(n.key, jsonb_build_object('old', v_old -> n.key, 'new', n.value))
    into v_changes
    from jsonb_each(v_new) n
   where v_old -> n.key is distinct from n.value;
  if v_changes is not null then
    insert into public.audit_log (table_name, record_id, changes, actor_id)
    values (tg_table_name, coalesce(v_new ->> 'id', v_new ->> 'part_id', v_new ->> 'user_id'), v_changes, auth.uid());
  end if;
  return null;
end $$;

create trigger audit_parts after update on public.parts for each row execute function private.audit_update();
create trigger audit_part_costs after update on public.part_costs for each row execute function private.audit_update();
create trigger audit_part_taxes after update on public.part_taxes for each row execute function private.audit_update();
create trigger audit_profiles after update on public.profiles for each row execute function private.audit_update();

-- Row level security ----------------------------------------------------

alter table public.stores enable row level security;
alter table public.profiles enable row level security;
alter table public.parts enable row level security;
alter table public.part_costs enable row level security;
alter table public.part_taxes enable row level security;
alter table public.stock enable row level security;
alter table public.stock_movements enable row level security;
alter table public.audit_log enable row level security;

create policy "staff read stores" on public.stores for select to authenticated
  using ((select private.my_role()) is not null);
create policy "read own profile, owner reads all" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select private.my_role()) = 'owner');
create policy "staff read parts" on public.parts for select to authenticated
  using ((select private.my_role()) is not null);
create policy "owner reads costs" on public.part_costs for select to authenticated
  using ((select private.my_role()) = 'owner');
create policy "staff read taxes" on public.part_taxes for select to authenticated
  using ((select private.my_role()) is not null);
create policy "staff read stock" on public.stock for select to authenticated
  using ((select private.my_role()) is not null);
create policy "employee reads own store movements" on public.stock_movements for select to authenticated
  using ((select private.my_role()) in ('owner', 'accountant') or store_id = (select private.my_store()));
create policy "owner reads audit" on public.audit_log for select to authenticated
  using ((select private.my_role()) = 'owner');

revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;

-- Stock -----------------------------------------------------------------

create function private.apply_movement(
  p_part uuid, p_store smallint, p_delta numeric, p_kind public.movement_kind,
  p_note text default null, p_transfer uuid default null
) returns numeric
language plpgsql security definer set search_path = ''
as $$
declare
  v_balance numeric;
begin
  insert into public.stock as s (part_id, store_id, quantity)
  values (p_part, p_store, p_delta)
  on conflict (part_id, store_id) do update set quantity = s.quantity + excluded.quantity
  returning quantity into v_balance;

  insert into public.stock_movements (part_id, store_id, kind, delta, balance, note, transfer_id, actor_id, actor_name)
  values (
    p_part, p_store, p_kind, p_delta, v_balance, nullif(trim(p_note), ''), p_transfer, auth.uid(),
    coalesce((select full_name from public.profiles where user_id = auth.uid()), 'Sistema')
  );
  return v_balance;
end $$;

create function public.count_stock(p_part uuid, p_store smallint, p_quantity numeric, p_note text default null)
returns numeric
language plpgsql security definer set search_path = ''
as $$
declare
  v_current numeric;
begin
  perform private.require_store(p_store);
  if p_quantity is null or p_quantity < 0 then
    raise exception 'A quantidade contada não pode ser negativa.' using errcode = '22023';
  end if;
  insert into public.stock (part_id, store_id) values (p_part, p_store) on conflict do nothing;
  select quantity into v_current from public.stock where part_id = p_part and store_id = p_store for update;
  update public.stock set counted_at = now() where part_id = p_part and store_id = p_store;
  return private.apply_movement(p_part, p_store, p_quantity - v_current, 'count', p_note);
end $$;

create function public.adjust_stock(p_part uuid, p_store smallint, p_delta numeric, p_note text)
returns numeric
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_role('owner');
  if p_delta is null or p_delta = 0 then
    raise exception 'Informe a quantidade que entrou ou saiu.' using errcode = '22023';
  end if;
  if nullif(trim(p_note), '') is null then
    raise exception 'Escreva o motivo do ajuste.' using errcode = '22023';
  end if;
  return private.apply_movement(p_part, p_store, p_delta, 'adjustment', p_note);
end $$;

-- The balance may go below zero on purpose: not everything has been counted yet.
create function public.transfer_stock(p_part uuid, p_from smallint, p_to smallint, p_quantity numeric, p_note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_transfer uuid := gen_random_uuid();
begin
  perform private.require_store(p_to);
  if p_from = p_to then
    raise exception 'Escolha duas lojas diferentes.' using errcode = '22023';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Informe uma quantidade maior que zero.' using errcode = '22023';
  end if;
  -- Lock both rows in a fixed order so two opposite transfers cannot deadlock.
  perform 1 from public.stock where part_id = p_part and store_id in (p_from, p_to) order by store_id for update;
  perform private.apply_movement(p_part, p_from, -p_quantity, 'transfer_out', p_note, v_transfer);
  perform private.apply_movement(p_part, p_to, p_quantity, 'transfer_in', p_note, v_transfer);
end $$;

-- Parts -----------------------------------------------------------------

create function public.save_part(
  p_id uuid, p_code text, p_name text, p_group text, p_manufacturer_code text, p_barcode text,
  p_unit text, p_price numeric, p_cost numeric, p_notes text, p_active boolean
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform private.require_role('owner');
  if p_id is null then
    insert into public.parts (code, name, group_name, manufacturer_code, barcode, unit, price, notes, active, edited_at)
    values (trim(p_code), trim(p_name), nullif(trim(p_group), ''), nullif(trim(p_manufacturer_code), ''),
            nullif(trim(p_barcode), ''), coalesce(nullif(trim(p_unit), ''), 'UN'), p_price,
            nullif(trim(p_notes), ''), p_active, now())
    returning id into v_id;
  else
    update public.parts
       set code = trim(p_code), name = trim(p_name), group_name = nullif(trim(p_group), ''),
           manufacturer_code = nullif(trim(p_manufacturer_code), ''), barcode = nullif(trim(p_barcode), ''),
           unit = coalesce(nullif(trim(p_unit), ''), 'UN'), price = p_price,
           notes = nullif(trim(p_notes), ''), active = p_active, edited_at = now()
     where id = p_id
    returning id into v_id;
    if v_id is null then
      raise exception 'Peça não encontrada.' using errcode = 'P0002';
    end if;
  end if;

  if p_cost is null then
    delete from public.part_costs where part_id = v_id;
  else
    insert into public.part_costs (part_id, cost) values (v_id, p_cost)
    on conflict (part_id) do update set cost = excluded.cost;
  end if;
  return v_id;
exception when unique_violation then
  raise exception 'Já existe uma peça com esse código.' using errcode = '23505';
end $$;

create function public.set_minimum(p_part uuid, p_store smallint, p_minimum numeric)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_role('owner');
  insert into public.stock (part_id, store_id, minimum) values (p_part, p_store, p_minimum)
  on conflict (part_id, store_id) do update set minimum = excluded.minimum;
end $$;

create function public.search_parts(
  p_query text default '', p_filter text default 'active', p_store smallint default 1,
  p_limit int default 50, p_offset int default 0
) returns table (
  id uuid, code text, name text, manufacturer_code text, group_name text, unit text,
  price numeric, active boolean, stock jsonb, total bigint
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
  ), found as (
    select p.*, s.quantity, s.minimum, s.counted_at
      from public.parts p
      left join public.stock s on s.part_id = p.id and s.store_id = p_store
     where not exists (
             select 1 from words
              where not (p.search_text like '%' || word || '%'
                         or (length(compact) >= 5 and p.search_text like '%' || compact || '%'))
           )
       and case p_filter
             when 'inactive' then not p.active
             when 'in_stock' then p.active and s.quantity > 0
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
         count(*) over ()
    from found f, q
   order by (q.text <> '' and ltrim(f.code, '0') = ltrim(q.text, '0')) desc,
            (q.text <> '' and private.normalize(f.manufacturer_code) = q.text) desc,
            (q.text <> '' and private.normalize(f.name) like split_part(q.text, ' ', 1) || '%') desc,
            f.name, f.code
   limit least(p_limit, 100) offset p_offset
$$;

create function public.store_summary() returns table (
  store_id smallint, store_name text, parts_in_stock bigint, low bigint, negative bigint, counted bigint, active_parts bigint
)
language sql stable security invoker set search_path = ''
as $$
  select st.id, st.name,
         count(*) filter (where s.quantity > 0),
         count(*) filter (where s.minimum > 0 and s.quantity <= s.minimum),
         count(*) filter (where s.quantity < 0),
         count(*) filter (where s.counted_at is not null),
         count(p.id)
    from public.stores st
    left join public.parts p on p.active
    left join public.stock s on s.store_id = st.id and s.part_id = p.id
   group by st.id, st.name
   order by st.id
$$;

-- Import from the old system (main store only: the branch may use other codes) ----

create function public.import_parts(p_rows jsonb) returns jsonb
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
       where t.status <> 'reviewed';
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

-- Users -----------------------------------------------------------------

create function public.update_user(p_user uuid, p_name text, p_role public.user_role, p_store smallint, p_active boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.require_role('owner');
  if p_user = auth.uid() and (p_role <> 'owner' or not p_active) then
    raise exception 'Você não pode tirar o seu próprio acesso de dono.' using errcode = '22023';
  end if;
  update public.profiles
     set full_name = trim(p_name), role = p_role, store_id = p_store, active = p_active
   where user_id = p_user;
end $$;

-- Who may call what ------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.my_role(), private.my_store(), private.normalize(text) to authenticated, service_role;
grant execute on function
  public.count_stock(uuid, smallint, numeric, text),
  public.adjust_stock(uuid, smallint, numeric, text),
  public.transfer_stock(uuid, smallint, smallint, numeric, text),
  public.save_part(uuid, text, text, text, text, text, text, numeric, numeric, text, boolean),
  public.set_minimum(uuid, smallint, numeric),
  public.search_parts(text, text, smallint, int, int),
  public.store_summary(),
  public.import_parts(jsonb),
  public.update_user(uuid, text, public.user_role, smallint, boolean)
to authenticated;

create function public.part_groups() returns setof text
language sql stable security invoker set search_path = ''
as $$ select distinct group_name from public.parts where group_name is not null order by 1 $$;
revoke execute on function public.part_groups() from public, anon;
grant execute on function public.part_groups() to authenticated;
