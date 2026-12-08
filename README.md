<div align="center">

<img src="public/icon.svg" alt="PaLista logo" width="88" />

# Pa-Lista Muna

**A credit card expense tracker that reads your bank statements for you, right in the browser.**

_"Swipe ngayon, bayad mamaya."_ (Swipe now, pay later.)

[Live demo](#) · [Features](#features) · [Tech stack](#tech-stack) · [Architecture](#architecture) · [Run it locally](#run-it-locally)

![Next.js](https://img.shields.io/badge/Next.js_16-000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/Neon_Postgres-4169E1?logo=postgresql&logoColor=white)
![Drizzle](https://img.shields.io/badge/Drizzle_ORM-C5F74F?logo=drizzle&logoColor=black)
![Vercel](https://img.shields.io/badge/Vercel-000?logo=vercel&logoColor=white)

</div>

---

## Overview

If you carry more than one credit card, keeping track of what you owe is tedious. Every bank sends its statement (SOA) in a different PDF layout, often password-protected, and the numbers that matter (unpaid balance, how close you are to the limit, when the next payment is due) are spread across separate apps.

**Pa-Lista Muna** brings all of your cards onto one dashboard. You can upload a statement PDF, a CSV, or screenshots from a banking app, and the app pulls out the transactions so you can review and save them. Everything can also be added and edited by hand.

The name comes from the Filipino sari-sari store: _"pa-lista muna"_ is what you tell the shopkeeper when you want to buy now and pay later, and she writes it in her notebook. A credit card works the same way, and this app is the notebook.

> **Design constraint I set for myself:** it runs entirely on free tiers with **no paid APIs**. Statement parsing and OCR happen in the browser, so financial documents never leave the user's device.

## Screenshots

| Dashboard                                    | SOA upload and review                          |
| -------------------------------------------- | ---------------------------------------------- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![SOA review](docs/screenshots/soa-review.png) |

| Card summary                                 | Screenshot paste (OCR)                         |
| -------------------------------------------- | ---------------------------------------------- |
| ![Card tile](docs/screenshots/card-tile.png) | ![Paste tray](docs/screenshots/paste-tray.png) |

## Features

### Card dashboard

- One tile per card showing the **unpaid balance**, **% of credit limit used**, **spend this billing cycle** and the **next due date**, all computed from the card's statement and due days.
- A **"BAWAL UTANG"** ("no credit") stamp appears on any card that goes over its limit.
- An overview row with totals across all cards and a **spending-by-category** breakdown per month.

### Statement import (no server, no API cost)

- **PDF statements**, including **password-protected** ones. They are opened in the browser with pdf.js and the password never leaves the device.
- **CSV exports** from banks.
- **Screenshots** of a transaction list from a bank or e-wallet app. You can pick several files or **paste them with Ctrl/Cmd+V**. [Tesseract.js](https://github.com/naptha/tesseract.js) runs OCR in the browser.
- A rule-based parser (`lib/soa-parser.ts`) finds the transaction lines and reads the statement date, due date, amount due, last 4 digits and bank from the header. It is tuned for Philippine bank statements.
- **Review before saving:** every line is editable, likely **duplicates are flagged** ("Nasa lista na"), and payments/refunds start unticked so they aren't saved by accident.
- If the statement belongs to a card that doesn't exist yet, the card is **created from the statement details** in the same save.

### Expense management

- Add, edit and delete expenses by hand, with filters by card, month, category and status.
- Expenses are **auto-categorized** from the merchant name (Food & Dining, Transport, Subscriptions and so on).
- **"Bayad na lahat"** ("all paid") marks every unpaid line on a card as paid in one click.
- Deleting a card keeps its expenses, which are re-labelled "Walang card" (no card) instead of being lost.

### Accounts and privacy

- **Google sign-in** through Neon Auth.
- **Per-user data isolation:** every row carries a `user_id` and every query is scoped to it.
- An optional **email allowlist** (`ALLOWED_EMAILS`) to keep a deployment private.

## Tech stack

| Layer     | Choice                                    | Why                                                                                      |
| --------- | ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| Framework | **Next.js 16** (App Router), **React 19** | Server components for the session check, route handlers for the API, one deployable unit |
| Language  | **TypeScript** (strict)                   | Shared types between the parser, API and UI                                              |
| Styling   | **Tailwind CSS v4**                       | Fast iteration on a custom visual identity                                               |
| Database  | **Neon Postgres** + **Drizzle ORM**       | Serverless Postgres with a free tier; type-safe queries                                  |
| Auth      | **Neon Auth** (Managed Better Auth)       | Google OAuth with users stored in the same Neon project                                  |
| PDF       | **pdf.js** (`pdfjs-dist`)                 | Client-side text extraction, including encrypted PDFs                                    |
| OCR       | **Tesseract.js**                          | Free, open-source OCR that runs in the browser                                           |
| Hosting   | **Vercel**                                | Git-push deploys and Neon integration                                                    |

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[React UI<br/>Dashboard, dialogs]
        P[pdf.js]
        O[Tesseract.js OCR]
        SP[soa-parser.ts<br/>rule-based extraction]
        P --> SP
        O --> SP
        SP -->|reviewed lines| UI
    end
    subgraph "Next.js on Vercel"
        PX[proxy.ts<br/>redirects signed-out users]
        API[API route handlers<br/>/api/cards, /api/expenses]
        V[validate.ts]
        R[repo.ts<br/>all queries scoped by user_id]
        API --> V --> R
    end
    UI -->|fetch JSON| API
    R --> DB[(Neon Postgres)]
    PX -.-> NA[Neon Auth<br/>Google OAuth]
    API -.session check.-> NA
```

The app is a **deliberate monolith**: one Next.js deployable with clear internal layers (**UI components → API routes → validation → repository → database**). For a product this size, microservices would add operational cost without a real benefit.

### Data model

```text
cards                              expenses
──────────────────────             ─────────────────────────────
id            text PK              id         text PK
user_id       text (indexed)       user_id    text (indexed with date)
name, bank, last4                  date       date
credit_limit  numeric(14,2)        card_id    → cards.id (ON DELETE SET NULL)
statement_day int                  merchant, category, notes
due_day       int                  amount     numeric(14,2)  (+ charge / − payment)
notes, created_at                  status     Unpaid | Paid
                                   source     "Manual", or the SOA / screenshot file it came from
```

Money is stored as `numeric(14,2)`, never as floats. Tables are created with `CREATE TABLE IF NOT EXISTS` on first request, so a fresh database works without a migration step. Drizzle Kit is available for schema pushes and browsing.

## Engineering highlights

- **Privacy by design.** Moving statement parsing from a hosted LLM API to the browser removed a per-upload cost _and_ meant sensitive financial PDFs, and their passwords, are never uploaded.
- **Parsing messy real-world documents.** Bank statements vary widely. The parser handles several date formats (`2026-10-15`, `10/15/26`, `Oct 15`, `15-Oct-26`), a DD/MM fallback, sale-plus-posting date pairs, `CR` and `+` credits, and statements that span a year boundary.
- **OCR post-processing.** Screenshot text arrives noisy, so `parseScreenshotText` deals with relative date headers ("Today", "Dec 7"), dates printed under the merchant name, ₱/PHP amounts, and **overlapping screenshots** without creating duplicates.
- **Billing-cycle math.** Statement and due dates are clamped to the length of the month (a card that closes on the 31st closes on Feb 28), which drives "spend this cycle" and the due-date countdowns.
- **Defense in depth on auth.** `proxy.ts` (Next.js 16's replacement for middleware) redirects signed-out visitors, and every API route checks the session and the allowlist again. The repository layer requires a `userId` for every query.
- **Builds without secrets.** Auth starts lazily, so the app builds and shows a setup notice before environment variables are configured.

## Design

The visual identity is based on a Filipino _tindahan_ (corner store): hand-painted yellow-and-red signage, and an expense list drawn as a lined notebook (_kuwaderno_). The copy is warm Taglish and never shames the user about debt.

| Token           | Hex       | Use                                        |
| --------------- | --------- | ------------------------------------------ |
| Tindahan Yellow | `#F5C518` | Primary, chips, highlights                 |
| Sign Red        | `#C8331F` | Warnings only: due dates, over-limit stamp |
| Tinta Ink       | `#1A1714` | Text, dark surfaces                        |
| Papel           | `#FBF6EA` | Background                                 |
| Ruled Blue      | `#DCE6F7` | Notebook lines, info tiles                 |

Typography: **Bricolage Grotesque** for headings and amounts, **Inter** for body text, **Caveat** for handwritten notes. All UI primitives (dialog, dropdown, toast, meter, stamp) are custom components in `components/ui/`.

## Project structure

```text
proxy.ts                 auth redirect (Next.js 16 proxy)
app/
  page.tsx               dashboard (server component, checks session)
  login/page.tsx         sign-in page
  api/auth/[...path]     Neon Auth endpoints
  api/data               GET all cards + expenses for the user
  api/cards[/id]         POST / PUT / DELETE card
  api/expenses[/id]      POST (single or batch) / PUT / DELETE expense
  api/expenses/mark-paid mark all of a card's lines as paid
components/
  ui/                    design-system primitives
  soa/                   upload dialog, dropzone, password prompt, review table
  auth/                  sign-in / sign-out
  Dashboard, CardGrid, CreditCardTile, Kuwaderno, CategoryTally, ...
hooks/usePaLista.ts      client data loading and mutations
lib/
  soa-parser.ts          statement + screenshot parser and categorizer
  ocr.ts                 in-browser OCR wrapper
  pdf.ts                 pdf.js text extraction
  repo.ts                all database queries, scoped by user
  validate.ts            input sanitizing for API routes
  money.ts               card stats, billing-cycle math, filters
  db/                    Drizzle schema and Neon client
  auth/                  Neon Auth server/client helpers and allowlist
```

## Run it locally

**Requirements:** Node.js 20.9+, a free [Neon](https://neon.tech) project.

```bash
git clone https://github.com/nglbstmnt/pa-lista-muna.git
cd pa-lista-muna
npm install            # also copies the pdf.js worker into public/
cp .env.example .env.local
```

Fill in `.env.local`:

| Variable                  | Where to get it                                                                                                |
| ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`            | Neon pooled connection string (Vercel adds this automatically when you connect Neon under Storage)             |
| `NEON_AUTH_BASE_URL`      | Neon Console → your project → **Auth** → enable, then copy the Auth URL                                        |
| `NEON_AUTH_COOKIE_SECRET` | Any random 32+ character string: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `ALLOWED_EMAILS`          | Optional comma-separated list of Google accounts allowed to sign in                                            |

```bash
npm run dev            # http://localhost:3000
```

In development, Neon provides shared Google OAuth credentials, so no Google Cloud setup is needed. On Safari, use `npm run dev -- --experimental-https`, because Safari blocks the sign-in cookie on plain http.

<details>
<summary><b>Deploying to production</b></summary>

1. Push to GitHub and import the repo in Vercel. Add a Neon database under **Storage** (Free plan).
2. Create a Google OAuth client (_Web application_) with the redirect URI `{NEON_AUTH_BASE_URL}/callback/google`.
3. In the Neon Console, go to **Settings → Auth → OAuth providers → Google** and paste the client ID and secret.
4. Add your production URL to Neon Auth's **trusted domains**.
5. Set `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` and `ALLOWED_EMAILS` in Vercel's environment variables.

</details>

### Scripts

| Command             | Description                             |
| ------------------- | --------------------------------------- |
| `npm run dev`       | Start the dev server                    |
| `npm run build`     | Production build                        |
| `npm run typecheck` | Type-check with `tsc --noEmit`          |
| `npm run db:push`   | Sync the Drizzle schema to the database |
| `npm run db:studio` | Open Drizzle Studio to browse data      |

## Roadmap

- [ ] More bank-specific parsing rules, with fixture-based unit tests for each layout
- [ ] Monthly spending trends chart
- [ ] Payment reminders before due dates
- [ ] Installable PWA with offline entry
- [ ] Export to CSV

## What I learned

- Writing a tolerant, rule-based parser for semi-structured documents, and designing a review step so users can catch what it misses.
- Weighing cost, privacy and accuracy when choosing between a hosted AI API and client-side processing.
- Moving a project to Next.js 16 (`middleware.ts` → `proxy.ts`) and integrating a managed auth provider.
- Building a small design system from a brand concept, from moodboard through tokens to components.

## Author

**[Angelo C. Bustamante]** · [LinkedIn](https://www.linkedin.com/in/bustamanteangelo13/) · [Portfolio](#) · [Email](mailto:bustamantegelo@gmail.com)

---

<sub>Built as a personal project. Not affiliated with any bank. Statement data is processed on your device and is only stored in your own database.</sub>
