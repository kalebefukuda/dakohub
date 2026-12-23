# Where the project stands

For whoever picks the work up next, person or AI. Update it in the same PR that changes the facts below.
Rules for writing code are in [CLAUDE.md](../CLAUDE.md); how to run it is in the [README](../README.md).

## Plan

| Step | What | State |
|---|---|---|
| 1 | Sign-in, parts, stock per store, count, import from the old system | Done |
| 2 | Order, cashier, cash book, simulated receipt | Done, offline sale included |
| 3 | Repairs | Not started |
| 4 | Purchases: accounts payable and supplier invoices | Not started |
| 5 | Real invoices through a fiscal provider | Not started, provider not chosen |
| 6 | Card and PIX | Not started |
| 7 | Real use, one store at a time | Not started |

The main store comes first. The second store's parts are a later import.

## Online

- Vercel publishes `main`. Every pull request gets a preview, which uses the same online database.
- Supabase holds the database, on the free plan: no backups, and it pauses after a week without use. Both must change before real use.
- `SUPABASE_SECRET_KEY` has to be set in Vercel before the owner can create employees or reset passwords.
- Apply a migration online **before** merging the code that needs it.

## Selling offline

- `public/sw.js` keeps `/sem-internet` on the device; `src/lib/offline.ts` keeps the parts copy and the unsent sales in `localStorage`.
- `record_offline_sale` uses the id made on the device, so sending twice records once.
- The device must have been signed in online once. Signing out clears the parts copy.
- Do not turn on Next's own offline retry for server actions: it could repeat a sale.

## Decided by the owner's side

- The seller builds the order, the cashier only confirms the payment, and stock follows.
- Seller and cashier sign in separately. One person may also have both duties.
- Name, price and quantity come from the old AC system. Tax data comes from Infopoint, through the match file.
- Technicians get 20% off. The percentages are set in Ajustes.
- The cashier may cancel a paid sale. A reason is required.
- No credit sales. Sales must work when the internet drops.
- Colors and logo follow the store's own logo.
- Nothing with a monthly cost without asking first.

## Assumed, still to confirm

- Other customers get at most 10% off from an employee. The owner has no limit.
- Only the owner undoes a loose cash entry.
- An order touches stock only when paid, and the cash must be open to receive.
- A part taken from the other store counts as a transfer followed by a sale.
- A sale made offline keeps the price the device had. If the price or discount no longer matches, the sale is still accepted and marked to be checked.
- Offline, only whoever has the cashier duty sells. A seller-only sign-in just looks up parts and prices.
- An offline sale is sent when the internet returns and needs the store's cash open.

## Before real use

- Two-step sign-in.
- Database backups and a plan without the pause.
- Accounting reviews the tax data. Parts marked `doubtful` need a person to confirm the match.
