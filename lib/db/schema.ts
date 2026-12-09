import { date, index, integer, numeric, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** Every row belongs to one Google account (user_id = Google account id). */
export const cards = pgTable(
  "cards",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    name: text("name").notNull(),
    bank: text("bank").notNull().default(""),
    last4: text("last4").notNull().default(""),
    creditLimit: numeric("credit_limit", { precision: 14, scale: 2 }).notNull().default("0"),
    statementDay: integer("statement_day").notNull().default(0),
    dueDay: integer("due_day").notNull().default(0),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("cards_user_idx").on(table.userId)],
);

export const expenses = pgTable(
  "expenses",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    date: date("date", { mode: "string" }).notNull(),
    cardId: text("card_id").references(() => cards.id, { onDelete: "set null" }),
    merchant: text("merchant").notNull(),
    category: text("category").notNull().default("Others"),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    status: text("status").notNull().default("Unpaid"),
    source: text("source").notNull().default("Manual"),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("expenses_user_date_idx").on(table.userId, table.date),
    index("expenses_card_idx").on(table.cardId),
  ],
);

/**
 * Same tables as plain SQL, run once per server start so a fresh Neon database works with no
 * migration step. Keep in sync with the Drizzle schema above (or run `npm run db:push`).
 */
export const CREATE_SQL = [
  `CREATE TABLE IF NOT EXISTS cards (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    name text NOT NULL,
    bank text NOT NULL DEFAULT '',
    last4 text NOT NULL DEFAULT '',
    credit_limit numeric(14,2) NOT NULL DEFAULT 0,
    statement_day integer NOT NULL DEFAULT 0,
    due_day integer NOT NULL DEFAULT 0,
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS cards_user_idx ON cards (user_id)`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id text PRIMARY KEY,
    user_id text NOT NULL,
    date date NOT NULL,
    card_id text REFERENCES cards(id) ON DELETE SET NULL,
    merchant text NOT NULL,
    category text NOT NULL DEFAULT 'Others',
    amount numeric(14,2) NOT NULL,
    status text NOT NULL DEFAULT 'Unpaid',
    source text NOT NULL DEFAULT 'Manual',
    notes text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS expenses_user_date_idx ON expenses (user_id, date)`,
  `CREATE INDEX IF NOT EXISTS expenses_card_idx ON expenses (card_id)`,
];
