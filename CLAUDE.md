# DakoHub

Management system for two small repair-parts stores: parts, stock, sales, repairs, purchases and invoices.
The people using it are not technical. The interface is in simple Brazilian Portuguese; code, commits and PRs are in English.

@AGENTS.md

Current state, decisions and next steps: `docs/STATUS.md`.

## Behavioral guidelines

1. **Think before coding.** State assumptions. If a request has more than one reading, say so instead of picking silently.
2. **Simplicity first.** Minimum code that solves the problem. No speculative features or one-use abstractions.
3. **Surgical changes.** Touch only what the request needs and match the existing style.
4. **Goal-driven.** Turn the task into something verifiable, then loop until it passes.

## Stack

TypeScript · Next.js (App Router) · Tailwind CSS · Supabase (Postgres, Auth) · npm

## Commands

- Install: `npm install`
- Dev: `npm run db:start` (needs Docker), then `npm run dev`
- Lint: `npm run lint`
- Typecheck: `npm run typecheck`
- Test: `npm test` (code) and `npm run test:db` (database rules)
- Build: `npm run build`
- After changing the database: `npm run db:reset && npm run db:types`

## Rules that are easy to break

- **The database decides who can do what.** Tables are read-only for the app; every write is a `security definer` function that starts with `private.require_role` or `private.require_store`. Hiding a button is not a permission. New rules need a test in `supabase/tests`.
- **Stock only changes through `private.apply_movement`**, so the history always adds up. Never update `stock.quantity` directly.
- **Employees never see cost.** It lives in `part_costs`, readable only by the owner. Do not copy it into another table or response.
- **Stock may go below zero.** Not everything has been counted, and that must not stop a sale.
- **Never join the two old systems by part code.** They number parts differently. Use the match file.
- **Never invent tax data.** Accounting defines it; imported values stay `unreviewed` or `doubtful` until then.
  `doubtful` means the match between the two old systems may be wrong: such a part must never go on an invoice.
- **No store data in the repository**: no customer, price, cost, tax ID or exported file. `supabase/seed.sql` is made up.
- `src/lib/supabase/admin.ts` skips every database rule. Call `requireOwner()` first.
- Migrations already applied online are never edited. Add a new one.
