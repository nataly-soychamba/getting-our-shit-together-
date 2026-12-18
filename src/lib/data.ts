import "server-only";
import { and, asc, desc, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { requireSession } from "./auth";
import {
  buildStatement,
  planEndMonth,
  runningBalance,
  settleExpenses,
  type ExpenseLike,
  type Person,
  type PlanLike,
} from "./ledger";
import { addMonths, currentMonth, formatMonth } from "./months";

export interface AppSettings {
  philipShare: number;
  /** First statement month tracked in the app. Earlier history lives in the opening balance. */
  ledgerStartMonth: string;
  /** What Nataly owed Philip (USD) before ledgerStartMonth. Negative = Philip owed Nataly. */
  openingBalanceUsd: number;
}

function defaultSettings(): AppSettings {
  return { philipShare: 0.66, ledgerStartMonth: addMonths(currentMonth(), 1), openingBalanceUsd: 0 };
}

export async function getSettings(): Promise<AppSettings> {
  await requireSession();
  const rows = await getDb().select().from(schema.settings);
  const out: Record<string, unknown> = { ...defaultSettings() };
  for (const r of rows) out[r.key] = r.value;
  return out as unknown as AppSettings;
}

type ExpenseRow = typeof schema.expenses.$inferSelect;
export type Expense = Omit<ExpenseRow, "amount" | "philipShare" | "paidBy"> & {
  amount: number;
  philipShare: number;
  paidBy: Person;
};

function toExpense(r: ExpenseRow): Expense {
  return { ...r, amount: Number(r.amount), philipShare: Number(r.philipShare), paidBy: r.paidBy as Person };
}

type PlanRow = typeof schema.installmentPlans.$inferSelect;
export type Plan = Omit<PlanRow, "total" | "monthlyAmount" | "philipShare" | "paidBy"> &
  PlanLike & { id: number; total: number };

function toPlan(r: PlanRow): Plan {
  return {
    ...r,
    total: Number(r.total),
    monthlyAmount: Number(r.monthlyAmount),
    philipShare: Number(r.philipShare),
    paidBy: r.paidBy as Person,
  };
}

/** Day-to-day expenses of a month (trip expenses are settled with their trip). */
export async function getMonthExpenses(month: string): Promise<Expense[]> {
  await requireSession();
  const rows = await getDb()
    .select()
    .from(schema.expenses)
    .where(and(eq(schema.expenses.month, month), isNull(schema.expenses.tripId)))
    .orderBy(asc(schema.expenses.date), asc(schema.expenses.id));
  return rows.map(toExpense);
}

export async function getMonthSummary(month: string) {
  const expenses = await getMonthExpenses(month);
  return { month, expenses, settlement: settleExpenses(expenses) };
}

export async function getPlans(): Promise<Plan[]> {
  await requireSession();
  const rows = await getDb().select().from(schema.installmentPlans).orderBy(asc(schema.installmentPlans.startMonth));
  return rows.map(toPlan);
}

export async function getStatement(month: string) {
  await requireSession();
  const db = getDb();
  const [row] = await db.select().from(schema.statements).where(eq(schema.statements.month, month));
  const [plans, prevExpenses, adjustments] = await Promise.all([
    getPlans(),
    getMonthExpenses(addMonths(month, -1)),
    db.select().from(schema.adjustments).where(eq(schema.adjustments.statementMonth, month)),
  ]);
  const fxRates = (row?.fxRates ?? {}) as Record<string, number>;
  const statement = buildStatement({
    month,
    plans,
    previousMonthExpenses: prevExpenses,
    adjustments: adjustments.map((a) => ({ ...a, natalyOwes: Number(a.natalyOwes) })),
    fxRates,
    previousMonthLabel: formatMonth(addMonths(month, -1)),
  });
  return {
    ...statement,
    fxRates,
    status: (row?.status ?? "open") as "open" | "closed",
    closedTotalUsd: row?.totalUsd != null ? Number(row.totalUsd) : null,
    closedAt: row?.closedAt ?? null,
    adjustments,
  };
}

/** Whether a month's statement has been settled (closed) yet. */
export async function getStatementStatus(month: string): Promise<"open" | "closed"> {
  await requireSession();
  const [row] = await getDb()
    .select({ status: schema.statements.status })
    .from(schema.statements)
    .where(eq(schema.statements.month, month));
  return (row?.status ?? "open") as "open" | "closed";
}

export async function getPayments() {
  await requireSession();
  const rows = await getDb().select().from(schema.payments).orderBy(desc(schema.payments.date), desc(schema.payments.id));
  return rows.map((p) => ({ ...p, amountUsd: Number(p.amountUsd), fromPerson: p.fromPerson as Person }));
}

export async function getBalance() {
  const settings = await getSettings();
  const db = getDb();
  const [closed, payments] = await Promise.all([
    db
      .select()
      .from(schema.statements)
      .where(and(eq(schema.statements.status, "closed"), gte(schema.statements.month, settings.ledgerStartMonth))),
    getPayments(),
  ]);
  return {
    settings,
    balance: runningBalance(
      settings.openingBalanceUsd,
      closed.map((s) => Number(s.totalUsd ?? 0)),
      payments,
    ),
    closedCount: closed.length,
    payments,
  };
}

/** Statements from the ledger start up to next month, with their status. */
export async function getStatementList() {
  const settings = await getSettings();
  const last = addMonths(currentMonth(), 1);
  const rows = await getDb()
    .select()
    .from(schema.statements)
    .where(and(gte(schema.statements.month, settings.ledgerStartMonth), lte(schema.statements.month, last)));
  const byMonth = new Map(rows.map((r) => [r.month, r]));
  const months: string[] = [];
  for (let m = last; m >= settings.ledgerStartMonth; m = addMonths(m, -1)) months.push(m);
  return months.map((m) => ({
    month: m,
    status: (byMonth.get(m)?.status ?? "open") as "open" | "closed",
    totalUsd: byMonth.get(m)?.totalUsd != null ? Number(byMonth.get(m)!.totalUsd) : null,
  }));
}

export async function getTrips() {
  await requireSession();
  return getDb().select().from(schema.trips).orderBy(desc(schema.trips.createdAt));
}

export async function getTrip(id: number) {
  await requireSession();
  const db = getDb();
  const [trip] = await db.select().from(schema.trips).where(eq(schema.trips.id, id));
  if (!trip) return null;
  const rows = await db
    .select()
    .from(schema.expenses)
    .where(eq(schema.expenses.tripId, id))
    .orderBy(asc(schema.expenses.date), asc(schema.expenses.id));
  const expenses = rows.map(toExpense);
  const plans = (await getPlans()).filter((p) => p.tripId === id);
  const adjustments = await db.select().from(schema.adjustments).where(eq(schema.adjustments.tripId, id));
  return { trip, expenses, settlement: settleExpenses(expenses), plans, adjustments };
}

export async function getOpenTrips() {
  await requireSession();
  return getDb().select({ id: schema.trips.id, name: schema.trips.name }).from(schema.trips).where(eq(schema.trips.status, "open"));
}

export async function getFixedTemplates() {
  await requireSession();
  const rows = await getDb().select().from(schema.fixedTemplates).orderBy(asc(schema.fixedTemplates.id));
  return rows.map((r) => ({ ...r, amount: Number(r.amount), philipShare: Number(r.philipShare), paidBy: r.paidBy as Person }));
}

export async function getExpense(id: number): Promise<Expense | null> {
  await requireSession();
  const [row] = await getDb().select().from(schema.expenses).where(eq(schema.expenses.id, id));
  return row ? toExpense(row) : null;
}

export async function getExpensesByIds(ids: number[]): Promise<Expense[]> {
  await requireSession();
  if (ids.length === 0) return [];
  const rows = await getDb().select().from(schema.expenses).where(inArray(schema.expenses.id, ids));
  return rows.map(toExpense);
}

export function planStatus(plan: PlanLike, month: string) {
  const end = planEndMonth(plan);
  if (month < plan.startMonth) return "upcoming" as const;
  if (month > end) return "finished" as const;
  return "active" as const;
}

export type { ExpenseLike };
