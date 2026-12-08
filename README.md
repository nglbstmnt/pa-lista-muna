# Pa-Lista Muna

*Swipe ngayon, bayad mamaya.*

A credit card and bills tracker with a sari-sari store feel. Sign in with Google, and the site shows a summary for each of your credit cards. Upload a card's SOA (Claude reads the transactions for you to review), or add, edit and update expenses by hand.

Short name: **PaLista** (home screen icon, URL)

Built with **Next.js (App Router) · TypeScript · Tailwind CSS v4 · Neon Postgres (Drizzle ORM) · Neon Auth (Google sign-in)**.

---

## Setup

### 1. Install

```bash
npm install
cp .env.example .env.local
```

`npm install` also copies the pdf.js worker into `public/` (used to open SOA PDFs in the browser).

### 2. Database: Neon on Vercel (free)

1. Push this folder to GitHub and import it in Vercel (**Add New → Project**).
2. In the Vercel project: **Storage → Create Database → Neon → Free plan**. Pick the Singapore region and connect it to Production, Preview and Development.
   Vercel adds `DATABASE_URL` to the project for you.
3. On your computer, pull the variables:
   ```bash
   npm i -g vercel
   vercel link
   vercel env pull .env.local
   ```

The app creates its tables (`cards`, `expenses`) on the first request. To browse the data, open Neon from Vercel's Storage tab, or run `npm run db:studio`.

### 3. Sign-in (Neon Auth)

Google sign-in is handled by Neon Auth, in the same Neon project as your data.

1. Open your project in the [Neon Console](https://console.neon.tech) (from Vercel: Storage → your database → **Open in Neon**).
2. Go to **Auth** and enable it. Copy the **Auth URL** into `.env.local` as `NEON_AUTH_BASE_URL`.
3. Set `NEON_AUTH_COOKIE_SECRET` to a random string of 32+ characters:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
4. Set `ALLOWED_EMAILS` to your Gmail so nobody else can use the app. Leave it empty to let any Google account have its own private lista.

That's enough for local testing: Neon provides shared Google credentials in development, so no Google Cloud setup is needed yet. (Google's consent screen will show Neon's app name until you do the production step below.)

**Before going live**
1. In Google Cloud Console, create an OAuth client (*Web application*). Its **authorized redirect URI** is `{NEON_AUTH_BASE_URL}/callback/google`. Neon shows the exact value when you add the provider.
2. In the Neon Console: **Settings → Auth → OAuth providers → Add OAuth provider → Google**, and paste the Client ID and Secret there (not in this app).
3. Add your production URL (e.g. `https://palista.vercel.app`) to Neon Auth's **trusted domains**, or sign-in fails with "Invalid origin".
4. Set the consent screen's app name and logo to PaLista, and publish it.

Add `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` and `ALLOWED_EMAILS` in **Vercel → Settings → Environment Variables** too.

### 4. SOA reading (Claude API)

Get a key at <https://console.anthropic.com/> and set `ANTHROPIC_API_KEY` (locally and in Vercel). Without it, everything else still works; only SOA upload is off. Only signed-in users can use it.

### 5. Run

```bash
npm run dev
```

Open <http://localhost:3000>. (On Safari, run `npm run dev -- --experimental-https`; Safari blocks the sign-in cookie on plain http.) To ship, push to GitHub and Vercel deploys it.

---

## How it works

| Piece | Details |
| --- | --- |
| Sign-in | Google via Neon Auth (Managed Better Auth); user accounts are stored in your Neon project. Every page except `/login` needs a session, and every API route checks it again (plus `ALLOWED_EMAILS`). |
| Data | Neon Postgres. `cards` and `expenses` both carry `user_id` (your Google account id), and every query filters by it, so each account only sees its own lista. Deleting a card keeps its expenses as "Walang card". |
| Card summary | Unpaid balance, % of limit, spend this cycle (since the last statement day), next due date. Over the limit → **BAWAL UTANG** stamp. |
| SOA upload | PDF (password-protected is fine, opened in your browser), photo, or CSV → text goes to Claude → you review, edit and tick lines → saved. Lines with the same date and amount on that card are flagged "Nasa lista na". Payments/refunds start unticked. If the card is new, it is created from the SOA details in the same save. |
| Amounts | Positive = charge, negative = payment/refund. "Bayad na lahat" marks every unpaid line of a card as Paid. |

### Project layout

```
middleware.ts          redirects signed-out visitors to /login (rename to proxy.ts on Next.js 16)
app/
  page.tsx             dashboard (server: checks session)
  login/page.tsx       sign-in page
  api/auth/[...path]   Neon Auth endpoints
  api/data             GET cards + expenses
  api/cards[/id]       POST / PUT / DELETE card
  api/expenses[/id]    POST (one or many) / PUT / DELETE expense
  api/expenses/mark-paid
  api/soa              POST statement text or images → transactions (Claude)
components/
  auth/      GoogleSignInButton, SignOutButton
  ui/        Button, Dialog, Field, Chip, Meter, Stamp, Spinner, Toast, Confirm, Logo
  soa/       SoaUploadDialog, Dropzone, PasswordPrompt, SoaReviewTable, SoaSummary
  Dashboard, Header, UserMenu, Overview, StatTile, CardGrid, CreditCardTile,
  ExpenseFilters, Kuwaderno, ExpenseRow, CategoryTally, UploadTile,
  ExpenseFormDialog, CardFormDialog, SetupNotice, SectionHeading
hooks/usePaLista.ts    data loading + writes
lib/
  auth/server.ts, client.ts, session.ts   Neon Auth (server + browser) and the allowlist check
  db/schema.ts, db/index.ts   Drizzle schema + Neon client (auto-creates tables)
  repo.ts                     all queries, scoped by user
  types, format, money, validate, api, pdf, soa-prompt, route-utils
```

## Brand

Tindahan Yellow `#F5C518` · Sign Red `#C8331F` (warnings only) · Tinta Ink `#1A1714` · Papel `#FBF6EA` · Ruled Blue `#DCE6F7`. Bricolage Grotesque for headings and amounts, Inter for body, Caveat for handwritten notes.
