-- Local development only: made-up people and parts. Password for everyone: dakohub-local
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000', id::uuid, 'authenticated', 'authenticated', email,
  extensions.crypt('dakohub-local', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from (values
  ('00000000-0000-0000-0000-00000000000a', 'dono@exemplo.test'),
  ('00000000-0000-0000-0000-00000000000b', 'matriz@exemplo.test'),
  ('00000000-0000-0000-0000-00000000000c', 'filial@exemplo.test'),
  ('00000000-0000-0000-0000-00000000000d', 'contador@exemplo.test'),
  ('00000000-0000-0000-0000-00000000000e', 'vendedor@exemplo.test'),
  ('00000000-0000-0000-0000-00000000000f', 'caixa@exemplo.test'),
  -- The shared sign-ins of src/lib/shared-access.ts
  ('5a1e0000-0000-4000-8000-000000000001', 'administrador@dakohub.invalid'),
  ('5a1e0000-0000-4000-8000-000000000002', 'vendedor-1@dakohub.invalid'),
  ('5a1e0000-0000-4000-8000-000000000003', 'caixa-1@dakohub.invalid')
) as u (id, email);

insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select id::text, id, jsonb_build_object('sub', id::text, 'email', email), 'email', now(), now(), now() from auth.users;

insert into public.profiles (user_id, full_name, role, store_id) values
  ('00000000-0000-0000-0000-00000000000a', 'Dono Exemplo', 'owner', null),
  ('00000000-0000-0000-0000-00000000000b', 'Funcionário Matriz', 'employee', 1),
  ('00000000-0000-0000-0000-00000000000c', 'Funcionário Filial', 'employee', 2),
  ('00000000-0000-0000-0000-00000000000d', 'Contador Exemplo', 'accountant', null);
insert into public.profiles (user_id, full_name, role, store_id, duty) values
  ('00000000-0000-0000-0000-00000000000e', 'Vendedor Matriz', 'employee', 1, 'seller'),
  ('00000000-0000-0000-0000-00000000000f', 'Caixa Matriz', 'employee', 1, 'cashier'),
  ('5a1e0000-0000-4000-8000-000000000001', 'Administrador', 'owner', null, 'both'),
  ('5a1e0000-0000-4000-8000-000000000002', 'Vendedor Matriz', 'employee', 1, 'seller'),
  ('5a1e0000-0000-4000-8000-000000000003', 'Caixa Matriz', 'employee', 1, 'cashier');

insert into public.parts (code, name, group_name, manufacturer_code, unit, price, notes) values
  ('00101', 'COPO LIQUIDIFICADOR EXEMPLO 2L CRISTAL', 'LIQUIDIFICADOR', 'EX-200.10', 'UN', 48.00, 'Modelos EX200 e EX210'),
  ('00102', 'LÂMINA LIQUIDIFICADOR EXEMPLO', 'LIQUIDIFICADOR', 'EX-200.22', 'UN', 22.50, null),
  ('00103', 'BORRACHA PANELA DE PRESSÃO 4,5L', 'PANELAS', 'PP45', 'UN', 12.00, null),
  ('00104', 'VÁLVULA PANELA DE PRESSÃO', 'PANELAS', null, 'UN', 9.90, null),
  ('00105', 'QUEIMADOR FOGÃO EXEMPLO GRANDE', 'FOGÕES', 'QF-88', 'UN', 35.00, null),
  ('00106', 'MANGUEIRA DE GÁS 1,20M', 'FOGÕES', null, 'UN', 29.90, null),
  ('00107', 'BOMBA DE DRENAGEM LAVADORA EXEMPLO 127V', 'MÁQUINA DE LAVAR', 'BD-127', 'UN', 96.00, null),
  ('00108', 'CORREIA LAVADORA EXEMPLO', 'MÁQUINA DE LAVAR', 'CL-1185', 'UN', 27.00, null),
  ('00109', 'GÁS REFRIGERANTE EXEMPLO', 'REFRIGERAÇÃO', null, 'KG', 110.00, null),
  ('00110', 'TUBO DE COBRE 1/4', 'REFRIGERAÇÃO', null, 'M', 18.00, null),
  ('00111', 'CAPACITOR VENTILADOR 3UF', 'VENTILADORES', 'CAP-3', 'UN', 14.00, null),
  ('00112', 'RESISTÊNCIA FORNO ELÉTRICO EXEMPLO', 'FORNOS', 'RF-44', 'UN', null, null);
insert into public.part_costs (part_id, cost) select id, round(price * 0.55, 2) from public.parts where price is not null;
insert into public.stock (part_id, store_id, quantity, minimum)
  select p.id, s.id, (ascii(right(p.code, 1)) * (3 + s.id)) % 14, 3 from public.parts p, public.stores s;
insert into public.part_taxes (part_id, ncm, icms_treatment, status)
  select id, '00000000', 'EXEMPLO', 'doubtful' from public.parts where code = '00101'
  on conflict (part_id) do update set ncm = excluded.ncm, icms_treatment = excluded.icms_treatment, status = excluded.status;
