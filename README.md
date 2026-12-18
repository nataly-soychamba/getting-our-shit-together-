# Getting our sh*t together

Philip & Nataly's shared expenses: BRL and USD (and any trip currency), split by our salary ratio,
installment plans (parcelas), and one running balance in USD. It replaces the monthly tabs and the
"Getting our shit together" tab of the *Philip-Nataly finances 3.0* spreadsheet.

## How it works

| Spreadsheet | App |
|---|---|
| A new tab every month (BR / US) | **Months**: one page per month, any currency. Snap a receipt or screenshot, Claude reads it, you confirm who paid. |
| Fixed expenses block | **Settings → Fixed monthly expenses**, added to a month with one tap. |
| Settlement box at the top of each tab | Calculated live per currency (same formula: paid − share). |
| "Getting our shit together" tab | **Parcelas** (installment plans, USD or BRL) + **Statements**. |
| Converting the BRL total with Wise | Each month's **statement** = that month's installments + last month's expenses. Enter the Wise rate, tap *Settle*. |
| Notes like "partially paid, carries to next month" | **Payments**: record what was sent; the running balance carries the rest automatically. |
| Trip tabs (Japan, Peru, New York) | **Trips**: tag expenses with a trip, then settle in one go or turn the balance into parcelas. |

Sign convention in the code: `natalyOwes > 0` means Nataly owes Philip; negative means Philip owes Nataly.

The money logic is in `src/lib/ledger.ts` and is unit tested against the real November 2026 numbers
(`npm test`).

## Running locally

Requires Node 22+ and Postgres.

```bash
cp .env.example .env.local   # fill in the values
npm install
npm run db:migrate
npm run db:seed              # imports scripts/seed-data.json (git-ignored: our real data from the spreadsheet)
npm run dev
```

## Environment variables

| Name | What |
|---|---|
| `DATABASE_URL` | Postgres connection string (Neon pooled URL in production) |
| `APP_PASSWORD` | The shared password you both sign in with |
| `SESSION_SECRET` | Random string, 32+ chars (`openssl rand -hex 32`) |
| `ANTHROPIC_API_KEY` | For reading receipt photos |

## Deploying (Vercel + Neon)

1. Create a Neon Postgres database and copy its pooled connection string.
2. Import this repo in Vercel and set the four environment variables above.
3. Run the migrations and the seed once against the Neon database:
   `DATABASE_URL=... npm run db:migrate && DATABASE_URL=... npm run db:seed`
4. On your phones, open the site and use "Add to Home Screen".

## Scripts

`npm run dev` · `npm run build` · `npm test` · `npm run lint` · `npm run typecheck` ·
`npm run db:generate` (after changing `src/db/schema.ts`) · `npm run db:migrate` · `npm run db:seed`
