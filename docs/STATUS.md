# Where the project stands

For whoever picks the work up next, person or AI. It assumes you know nothing about earlier conversations.
Update it in the same PR that changes the facts below.
Rules for writing code are in [CLAUDE.md](../CLAUDE.md); how to run it is in the [README](../README.md).

Last updated: 2026-12-28.

## What this is

Two small stores (the main one, `Matriz`, and `Filial`) sell home appliance parts and do repairs in Mato Grosso, Brazil.
Each has its own tax ID, stock, cash and invoice numbering. Parts and users are shared.
DakoHub replaces two desktop systems: **AC**, used for parts and stock, and **Infopoint**, used for invoices.
Both stay in use until the switch. Never change anything inside them.

Kalebe runs the project for the owner, who is family. Talk to Kalebe in simple Brazilian Portuguese, and explain invoice terms.

## Live now

https://dakohub.vercel.app runs steps 1 to 4 below, except the automatic arrival of invoices: parts, stock, count, import, orders, cashier, cash book,
separate seller and cashier sign-ins, selling offline, repairs, purchases, accounts payable and the tax review. The main store's parts are imported.
Receipts are simulated and have no fiscal value. The store does not use the system for real yet.

## Look

White page, thin lines and one accent (the brand blue). The sign-in screen is the model. Tokens are in `src/app/globals.css`; the pieces are in `src/components/ui.tsx`.

- Space on the screen comes first. On a computer the side menu (`src/lib/nav.ts`) is always narrow: icon with a small name, and over it only the logo.
- The top bar says where the person is (`Screens`), the cash state and the store, and has room for what comes later. Both stores are in sight and
  one click changes it (`StoreSwitch`); the choice applies to every screen. Kalebe turned down the store in the side menu, under the logo.
- An item with more than one screen (Estoque, Financeiro) opens the first, and the others are beside it in the top bar.
- Every screen is a `PageHeader` with its main button, then `Panel` blocks. `Table` and `Empty` go inside a `Panel`; search and filters go in its `ListTop`.
- Every list is the same table: 36 px header with an icon per column (`Column.icon`), column lines and compact rows. The first cell is `Lead`
  (`Code`, picture, name); stock is `StockCount`, and a person or supplier gets `Initials`. `Filters` is one row of joined buttons, and a search
  or filter button has the `control` size.
- A part without a photo shows a tinted icon of its appliance (`PartPhoto`), guessed from the name and then the group. It is only a picture.
- The old system wrote names all in capitals. `partName` makes them easier to read **on the screen only**; the database keeps the original.
- `brand-panel` is the blue block of the sign-in screen. It holds the total to send or receive, and nothing else.
- A short form, a payment or anything that cancels opens in a `Dialog`. Only long forms get their own page.
- Work with an order to it (purchase, repair) shows `Steps`, and always one clear next button.
- A choice with few options is `Choices`, not a list to open. A finished action says so with `toast`; `ActionForm` already does it.
- The owner's home lists what is waiting for a person, each line with a link. What is at zero does not show up.
- Selling (`/vender`) is the exception: it goes from edge to edge (`data-counter`), opens full of parts, and only the lists scroll.
  On a phone the list and the order take turns.
- A line of the order only says where the part leaves from when it is **not** the store in use, or when the store has too few. Otherwise
  "Pegar na Filial" shows up with the mouse over the line. With one left, the minus of `Quantity` is the bin.
- The customer is picked in `CustomerSheet`, which slides over the order: search or register. Sending an order without one opens it.
- Filters over that list are `FilterMenu`: one button each, which shows what is chosen, as in LíderHub. Kalebe turned down
  a column of groups, loose checkboxes and a view of cards with photos. Both stores' stock stays in sight.
- On a phone a table keeps at most the name and one or two numbers; mark the other columns `wide` and repeat what matters in `Sub phone`.
  A column that does not fit a small computer either is `wide="xl"`.

## Plan

| Step | What | State |
|---|---|---|
| 1 | Sign-in, parts, stock per store, count, import from the old system | Done |
| 2 | Order, cashier, cash book, simulated receipt, offline sale | Done |
| 3 | Repairs | Done |
| 4 | Purchases and accounts payable | Done, except the automatic arrival of invoices |
| 5 | Real invoices | Waits for accounting |
| 6 | Card and PIX | Waits for accounting and the banks |
| 7 | Real use | Not started |

- **4. Purchases.** Accounts payable by supplier and store, with a warning before the due date. Supplier invoices arrive by
  themselves; the owner checks them, and only then do they add stock and create the bill. Buying by the pack and selling by
  unit, meter or kilo belongs here. Automatic arrival needs an account with a fiscal provider.
- **5. Invoices.** Consumer receipt (NFC-e) and product invoice (NF-e) from the same order, issued by the store that sold, with
  cancellation and second copy, first in the test environment. Read-only area for the accountant. Goes through a fiscal
  provider's API, not straight to the tax office. Focus NFe was only looked at as an example.
- **6. Card and PIX.** Link the card machines (Sicredi and Sicoob) to the sale, as the state rule requires.
- **7. Real use.** One store first, then the other. Infopoint is cancelled only after both issue invoices here and its data is saved.

The main store comes first. The second store's parts are a later import and its files have not arrived.
Out of scope: service invoices (stay on the government site), credit sales, seller commission.

## Waiting on someone

Kalebe:

- Try the site with a seller and a cashier signed in at the same time, and with the internet off.
- On GitHub: make the repository private and change the default branch to `main`. Private repositories on a free Vercel plan
  should keep publishing; check the first deploy after the change.

Accounting (holds steps 5 and 6). On 2026-12-28 Kalebe had sent the ones on card and PIX, certificate, regime and IBS/CBS, transfer and Infopoint exports:

- NCM and taxes (CFOP, CST, tax substitution) of the parts that have none, and a review of the imported ones.
  The NCM part can be done in the Impostos screen or its spreadsheet.
- Is the digital certificate A1 (file) or A3 (card or token)? When does it expire? One is said to serve both tax IDs.
- Is the main activity code (CNAE) of both stores 4757-1/00? If so, the state rule on card and PIX below applies. The card machines are separate from Infopoint today.
- Does taking a part from the other store need a transfer invoice?
- What does accounting take from Infopoint every month, and in which format? Does it depend on the SPED files?
- Confirm the tax regime. The data from Infopoint uses codes 102 and 500, which only exist in Simples Nacional. What changes with IBS/CBS?
- Some receipts today seem to join several paper sales. Is that so, and what should happen? DakoHub makes one per sale.

## Customers

- One register for both stores, seen by the owner and employees. The accountant does not see it. Anyone at the counter registers or corrects; only the owner erases.
- **Every order needs a customer, and every customer needs a CPF or CNPJ** (Kalebe, 2026-12-30). The phone is optional. The database refuses an order without one.
- The order takes the name and the document from the register and keeps its own copy.
- Without internet the register is out of reach, so the name and document are typed. When the sale arrives, the document finds the customer or registers a new one.
  A sale already paid is never refused for not having one.
- Nothing about discount for a customer was decided. Kalebe said it may come later.
- Repairs still have their own name and phone, not linked to the register.

## Real invoices: what is known

Looked up on 2026-12-28. Confirm with accounting before relying on it.

- The shortest way to the right tax data is the XML of receipts Infopoint already issues: they show the regime, CFOP, ICMS, PIS/COFINS and payment
  fields in use today. Ask for one recent month of both stores. They hold store data, so they never enter this repository.
- Card and PIX: Portaria SEFAZ-MT 262/2023 requires the payment to be linked to the NFC-e by the issuing program, and Annex III
  (Portaria 43/2025) lists CNAE 4757-1/00 since 2025-05-01. So steps 5 and 6 go live together; only cash could come first.
- IBS/CBS: secondary sources say Simples Nacional has to fill it from 2027-03-01 (Ato Conjunto RFB/CGIBS 27/2026). Not read in the official text.
- Each store needs its state registration, the NFC-e credential and its security code (CSC), and an A1 certificate. Infopoint already issues, so they
  should exist. DakoHub should use its own series, so the numbers never clash with Infopoint while both are in use.
- Focus NFe, as a price reference: R$ 119.90 a month for up to 3 tax IDs with 100 documents each, R$ 0.11 per extra one, 30 days free. Only accepts A1.
  Nothing was signed up for. A receipt can be cancelled within 30 minutes.

## Old systems: parts

- **Never join AC and Infopoint by part code alone.** The codes agree only up to about 2880. After that the same number is often
  a different part, which would put the wrong tax data on it. Use the match file `de-para-ac-infopoint-matriz.csv`.
- Name, price and quantity come from AC (`ESTOQUE.DBF`). Tax data comes from Infopoint, through the match file.
- In `ESTOQUE.DBF`, `ATIVO = 'T'` means **inactive**. The reader is in `src/lib/import`.
- Pairs that were not certain are `doubtful`: they never go on an invoice until a person confirms the match.
- Importing again does not overwrite parts already counted, moved or edited.
- Both files hold store data, so they are **not in this repository**. Kalebe has them.

## Online

- Vercel publishes `main`. Every pull request gets a preview, which uses the **same online database**.
- Supabase project `dakohub` holds the database. Vercel project has the same name. Both are in Kalebe's own accounts, on free
  plans. The Supabase free plan has no backups and pauses after a week without use. Do not touch Kalebe's other projects.
- The three variables from `.env.example` are set in Vercel. `SUPABASE_SECRET_KEY` is set for production only,
  so creating users does not work in previews.

### Changing the online database

All migrations in `supabase/migrations` up to `20261226120000` are applied online; `20261230120000` (customers) waits for Kalebe to run it. For a new one:

1. Create `supabase/migrations/<timestamp>_<name>.sql` and its test, then run `npm run db:reset && npm run db:types && npm run test:db`.
2. Give Kalebe the same SQL to paste in the Supabase **SQL Editor** and run, wrapped so it is all or nothing and leaves a record:

   ```sql
   begin;
   -- the whole migration file here
   insert into supabase_migrations.schema_migrations (version, name) values ('<timestamp>', '<name>');
   commit;
   ```

3. Check online: `select version from supabase_migrations.schema_migrations order by version;`
4. Only then merge the pull request. Merging first breaks the live site.

Never edit a migration that is already online. The Supabase connector's `apply_migration` timed out every time it was tried.

## Signing in

- The sign-in screen asks for the job (Vendedor, Caixa or Administrador) and, for the first two, the store. Each has one password, shared by
  whoever does that job. They are ordinary Supabase users with fixed ids and a made-up address: `src/lib/shared-access.ts`.
- The administrator creates and changes those passwords in Ajustes → Usuários. Until then that sign-in does not open.
  A changed password puts out whoever is using it within an hour.
- Signing in with one's own e-mail still works, and is the only way in on a new database. The accountant uses it.
- With a shared password the history says "Vendedor Matriz", not the person's name. For names, create a user per person.

## Selling offline

- `public/sw.js` keeps `/sem-internet` on the device; `src/lib/offline.ts` keeps the parts copy and the unsent sales in `localStorage`.
- `record_offline_sale` uses the id made on the device, so sending twice records once.
- The device must have been signed in online once. Signing out clears the parts copy, not the unsent sales.
- Clearing the browser data loses sales that were not sent yet.
- Do not turn on Next's own offline retry for server actions: it could repeat a sale.
- Service workers need HTTPS or `localhost`. Test with `npm run build && npm start`, then turn the network off in the browser tools.

## Repairs

- Steps: received → quoted → approved → ready → delivered. A refused quote goes to `refused`, with an optional fee, and is then delivered.
- A part leaves the stock when marked as used, not when paid. It comes back when returned, or when the repair is refused or cancelled.
- A part already on the quote keeps its price. If an approved quote goes up, the customer has to approve again.
- In the cash book, parts go under part sale and labor under the service type. A split payment fills the parts first.
- Undoing a delivery takes the money out of the book and keeps the parts as used.
- Any employee of the store handles repairs; only the cashier duty receives. The accountant does not see them, because of the phones.
- Parts come only from the repair's own store: transfer first if the other store has it. Repairs need internet.
- The slips have no fiscal value. Step 5 has to decide how the parts used in a repair get their receipt.

## Part photos

- `parts.photo` names two files in the public bucket `part-photos`: `<photo>.jpg` (1000 px) and `<photo>.small.jpg` (320 px, for lists).
  The device makes both before sending, so the free plan (1 GB) is enough. A new photo gets a new name.
- Whoever has the address can open a photo, so nobody should photograph people or papers.
- Offline there are no photos.

## Purchases and bills

- Only the owner sees them, because they show cost. Employees see just the quantity, in the stock history.
- A purchase is a draft until the owner receives it. Receiving moves stock, updates the cost and creates the bills, all or nothing.
- It starts from the supplier's XML, read in the browser by `src/lib/invoice-xml.ts`, or is typed. The file itself and its tax data are not kept.
- An item is matched by what was chosen last time for that supplier, code and unit, or by the same barcode. Never by a similar code.
- `pack` is how many of our units come in each of theirs: a box of 12, a 50 m roll.
- The cost is the last one paid, not an average. What the invoice charges beyond the items is shared by value.
- Undoing puts the purchase back as a draft, takes the stock out and cancels the bills. It is refused while a bill is paid.
- A bill paid from the drawer is an expense in the cash book. One paid by the bank is not in the cash book.
- When invoices start arriving by themselves, they only have to call `save_purchase` and wait as drafts.
- Not done: a screen to rename suppliers, bills that repeat every month.

## Tax review

- The Impostos screen is for the owner and the accountant. It sets or confirms the NCM of many parts at once, never suggests one.
- What the accountant saves is `reviewed`. What the owner saves is `unreviewed`, unless the owner says accounting confirmed it.
- The spreadsheet has every active part still waiting. What comes back filled in counts as confirmed by accounting.
  A line only enters if both code and name match, because Excel drops the zeros of the code.
- A new import never overwrites an NCM a person saved here.
- `reviewed` is about the NCM only. ICMS, CFOP and CST still need accounting before step 5.

## Confirmed decisions

- The seller builds the order, the cashier only confirms the payment, and stock follows. The order appears by itself to the cashier.
- Seller, cashier and administrator sign in by choosing the job, each with one shared password. One person may also have both duties.
- Price and quantity come from AC.
- Technicians get 20% off. The percentages are set in Ajustes.
- The cashier may cancel a paid sale. A reason is required.
- No credit sales. Sales must work when the internet drops.
- Colors and logo follow the store's own logo.
- Repairs: parts leave the stock when used, an optional fee for a refused quote, no deposit, and technicians are only names in a list.
- Nothing with a monthly cost without asking first.
- Each piece goes all the way to the live site, so it can be tried there.

## Assumed, still to confirm

- Other customers get at most 10% off from an employee. The owner has no limit.
- Only the owner undoes a loose cash entry.
- An order touches stock only when paid, and the cash must be open to receive.
- A part taken from the other store counts as a transfer followed by a sale.
- A sale made offline keeps the price the device had. If the price or discount no longer matches, the sale is still accepted and marked to be checked.
- Offline, only whoever has the cashier duty sells. A seller-only sign-in just looks up parts and prices.
- Only the owner enters purchases and pays bills. The cost of a part is the last one paid.
- Bills due within 7 days show as a warning on the owner's first screen.
- An offline sale is sent when the internet returns and needs the store's cash open.

- Any employee may add, change or erase the photo of a part. The accountant only sees it.
- The sales screen starts with what sold most in the last 90 days in that store, then what is in stock.

## Asked, no answer yet

- How many days of warranty a repair has. Until the owner fills it in Ajustes, nothing is printed.

## Security

- Never ask for passwords, keys or the certificate in a chat. They go straight into the service that uses them.
- The certificate stays encrypted on the server or at the fiscal provider, never in the browser or the code.
- Record who issued, cancelled or changed something. Collect only the customer data that is needed (LGPD).

## Before real use

- Two-step sign-in.
- Backups of the database and of the invoice XML files, and plans that allow commercial use and do not pause.
- Move the hosting to the store's own accounts.
- Confirm that "Allow new users to sign up" is off in Supabase.
- Accounting reviews the tax data, and a person confirms the `doubtful` matches.

## How we work

- Start from `main` on a new branch such as `feat/repairs`, open a pull request, and merge it once the database is ready.
- Commits and pull requests are in English, in the Conventional Commits style, with no AI attribution.
- Pull request text: `## Summary`, `## Structure`, `## Notes`.
