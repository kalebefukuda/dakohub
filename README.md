# DakoHub

Web system for two small repair-parts stores. Works on computer, tablet and phone.

## Ready so far

- Sign-in with separate access for owner, seller, cashier (or both) and accountant
- Parts register with search by name, store code or manufacturer code
- Separate stock per store, transfers between stores and full history
- Gradual stock count from the phone
- Import of parts from the previous system
- Sales: the seller builds the order, the cashier receives and stock follows
- Daily cash opening and closing, and a cash book per store
- Simulated receipt, with no fiscal value
- Repairs from arrival to delivery: quote, customer answer, parts used, payment and printed slips
- Purchases from the supplier's invoice file or typed, with stock entry, cost and accounts payable
- Tax review: the accountant fills in the NCM of many parts at a time, on the screen or in a spreadsheet
- Selling when the internet drops, sent by itself when it returns

## Run locally

Needs Node 22 and Docker.

```bash
npm install
npm run db:start            # prints the URL and keys
cp .env.example .env.local  # fill in with those values
npm run db:reset            # creates the tables and made-up data
npm run dev
```

Sign in at http://localhost:3000 as Administrador, or as Vendedor or Caixa of Matriz. By e-mail there are also `dono@`, `vendedor@`, `caixa@`, `matriz@` (sells and receives), `filial@` or
`contador@exemplo.test`. The password is `dakohub-local`. These users exist only on your computer.

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run test:db && npm run build
```

## Put online

1. Create a Supabase project, apply `supabase/migrations` and turn off "Allow new users to sign up".
2. Set the three variables from `.env.example` in the hosting service.
3. Create the first user in Supabase (Authentication → Users), then give it access:

   ```sql
   insert into public.profiles (user_id, full_name, role)
   select id, 'Your name', 'owner' from auth.users where email = 'you@example.com';
   ```

Everyone else is created inside the system, under Ajustes → Usuários.
