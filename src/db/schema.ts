import {
  pgTable,
  serial,
  text,
  date,
  numeric,
  integer,
  boolean,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";

// Money is stored as numeric and read back as string by the pg driver;
// convert with Number() at the edges (amounts here are small and 2-decimal).

/** Key/value app settings (Philip's share, ledger start month, opening balance). */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
});

export const trips = pgTable("trips", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  startDate: date("start_date"),
  endDate: date("end_date"),
  // open | settled
  status: text("status").notNull().default("open"),
  // statement | installments (how the trip balance was settled)
  settlementMode: text("settlement_mode"),
  settledInto: text("settled_into"), // statement month YYYY-MM when mode = statement
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const expenses = pgTable("expenses", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(),
  // Expense month (YYYY-MM). It is settled in the statement of the following month.
  month: text("month").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull().default("Other"),
  // variable | fixed | other
  kind: text("kind").notNull().default("variable"),
  currency: text("currency").notNull().default("BRL"),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  // Philip | Nataly
  paidBy: text("paid_by").notNull(),
  // Fraction of this expense that is Philip's (0.66 by default, 0.5 half, 0 / 1 = all the other person's).
  philipShare: numeric("philip_share", { precision: 6, scale: 4 }).notNull(),
  tripId: integer("trip_id").references(() => trips.id, { onDelete: "set null" }),
  source: text("source").notNull().default("manual"), // manual | scan | fixed
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Fixed monthly expenses (rent, internet, subscriptions) copied into each month. */
export const fixedTemplates = pgTable("fixed_templates", {
  id: serial("id").primaryKey(),
  description: text("description").notNull(),
  category: text("category").notNull().default("Utilities"),
  currency: text("currency").notNull().default("BRL"),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  paidBy: text("paid_by").notNull(),
  philipShare: numeric("philip_share", { precision: 6, scale: 4 }).notNull(),
  active: boolean("active").notNull().default(true),
});

export const installmentPlans = pgTable("installment_plans", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  currency: text("currency").notNull().default("USD"),
  total: numeric("total", { precision: 12, scale: 2 }).notNull(),
  installments: integer("installments").notNull(),
  monthlyAmount: numeric("monthly_amount", { precision: 12, scale: 2 }).notNull(),
  // First statement month (YYYY-MM) the installment is charged in.
  startMonth: text("start_month").notNull(),
  // Who pays the card/loan. The other person owes their share each month.
  paidBy: text("paid_by").notNull(),
  philipShare: numeric("philip_share", { precision: 6, scale: 4 }).notNull(),
  tripId: integer("trip_id").references(() => trips.id, { onDelete: "set null" }),
  notes: text("notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** One statement per payment month: installments due + last month's settlement + adjustments. */
export const statements = pgTable("statements", {
  month: text("month").primaryKey(), // YYYY-MM
  // USD value of 1 unit of each currency, e.g. { "BRL": 0.1753 } — from Wise when settling.
  fxRates: jsonb("fx_rates").$type<Record<string, number>>().notNull().default({}),
  status: text("status").notNull().default("open"), // open | closed
  // Snapshot of what Nataly owes Philip (USD, negative = Philip owes Nataly) when closed.
  totalUsd: numeric("total_usd", { precision: 12, scale: 2 }),
  closedAt: timestamp("closed_at"),
});

/** One-off amounts added to a statement (e.g. a trip settled in one go). */
export const adjustments = pgTable("adjustments", {
  id: serial("id").primaryKey(),
  statementMonth: text("statement_month").notNull(),
  description: text("description").notNull(),
  currency: text("currency").notNull().default("USD"),
  // Positive = Nataly owes Philip, negative = Philip owes Nataly.
  natalyOwes: numeric("nataly_owes", { precision: 12, scale: 2 }).notNull(),
  tripId: integer("trip_id").references(() => trips.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Money actually transferred between the two of you (USD). */
export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  date: date("date").notNull(),
  // Nataly | Philip — who sent the money
  fromPerson: text("from_person").notNull(),
  amountUsd: numeric("amount_usd", { precision: 12, scale: 2 }).notNull(),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
