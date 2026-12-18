"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireSession } from "@/lib/auth";
import { getStatement, getTrip } from "@/lib/data";
import { round2 } from "@/lib/ledger";
import { isMonth, monthOf } from "@/lib/months";
import { createSessionToken, passwordMatches, SESSION_COOKIE } from "@/lib/session";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const person = z.enum(["Philip", "Nataly"]);
const month = z.string().refine(isMonth, "Invalid month");
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date");
const currency = z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code");
const share = z.number().min(0).max(1);
const money = z.number().finite();

function refreshAll() {
  revalidatePath("/", "layout");
}

function fail(err: unknown): ActionResult {
  if (err instanceof z.ZodError) return { ok: false, error: err.issues.map((i) => i.message).join(", ") };
  if (err instanceof Error) return { ok: false, error: err.message };
  return { ok: false, error: "Something went wrong" };
}

// ---------- Auth ----------

export async function login(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const password = String(formData.get("password") ?? "");
  if (!(await passwordMatches(password))) return { ok: false, error: "Wrong password" };
  const { token, expires } = await createSessionToken();
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

// ---------- Expenses ----------

const expenseInput = z.object({
  date: isoDate,
  description: z.string().trim().min(1, "Description is required").max(200),
  category: z.string().trim().min(1).max(60),
  kind: z.enum(["variable", "fixed", "other"]),
  currency,
  amount: money.positive("Amount must be more than 0"),
  paidBy: person,
  philipShare: share,
  tripId: z.number().int().positive().nullable(),
  notes: z.string().max(500).nullable().optional(),
  source: z.enum(["manual", "scan", "fixed"]).default("manual"),
});
export type ExpenseInput = z.input<typeof expenseInput>;

function expenseValues(e: z.output<typeof expenseInput>) {
  return {
    ...e,
    month: monthOf(e.date),
    amount: e.amount.toFixed(2),
    philipShare: e.philipShare.toFixed(4),
    notes: e.notes ?? null,
  };
}

export async function addExpenses(inputs: ExpenseInput[]): Promise<ActionResult> {
  try {
    await requireSession();
    const parsed = z.array(expenseInput).min(1, "Nothing to save").parse(inputs);
    await getDb().insert(schema.expenses).values(parsed.map(expenseValues));
    refreshAll();
    return { ok: true, message: `Saved ${parsed.length} expense${parsed.length === 1 ? "" : "s"}` };
  } catch (err) {
    return fail(err);
  }
}

export async function updateExpense(id: number, input: ExpenseInput): Promise<ActionResult> {
  try {
    await requireSession();
    const parsed = expenseInput.parse(input);
    await getDb().update(schema.expenses).set(expenseValues(parsed)).where(eq(schema.expenses.id, id));
    refreshAll();
    return { ok: true, message: "Expense updated" };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteExpense(id: number): Promise<ActionResult> {
  try {
    await requireSession();
    await getDb().delete(schema.expenses).where(eq(schema.expenses.id, id));
    refreshAll();
    return { ok: true, message: "Expense deleted" };
  } catch (err) {
    return fail(err);
  }
}

// ---------- Fixed expenses ----------

const fixedInput = z.object({
  description: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(60),
  currency,
  amount: money.positive(),
  paidBy: person,
  philipShare: share,
  active: z.boolean().default(true),
});
export type FixedInput = z.input<typeof fixedInput>;

export async function saveFixedTemplate(id: number | null, input: FixedInput): Promise<ActionResult> {
  try {
    await requireSession();
    const p = fixedInput.parse(input);
    const values = { ...p, amount: p.amount.toFixed(2), philipShare: p.philipShare.toFixed(4) };
    const db = getDb();
    if (id) await db.update(schema.fixedTemplates).set(values).where(eq(schema.fixedTemplates.id, id));
    else await db.insert(schema.fixedTemplates).values(values);
    refreshAll();
    return { ok: true, message: "Fixed expense saved" };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteFixedTemplate(id: number): Promise<ActionResult> {
  try {
    await requireSession();
    await getDb().delete(schema.fixedTemplates).where(eq(schema.fixedTemplates.id, id));
    refreshAll();
    return { ok: true, message: "Fixed expense removed" };
  } catch (err) {
    return fail(err);
  }
}

/** Copy the active fixed expenses into a month, skipping ones already added. */
export async function addFixedExpensesToMonth(m: string): Promise<ActionResult> {
  try {
    await requireSession();
    month.parse(m);
    const db = getDb();
    const templates = await db.select().from(schema.fixedTemplates).where(eq(schema.fixedTemplates.active, true));
    const existing = await db
      .select({ description: schema.expenses.description })
      .from(schema.expenses)
      .where(and(eq(schema.expenses.month, m), eq(schema.expenses.source, "fixed")));
    const have = new Set(existing.map((e) => e.description));
    const toAdd = templates.filter((t) => !have.has(t.description));
    if (toAdd.length === 0) return { ok: true, message: "Fixed expenses were already added" };
    await db.insert(schema.expenses).values(
      toAdd.map((t) => ({
        date: `${m}-01`,
        month: m,
        description: t.description,
        category: t.category,
        kind: "fixed",
        currency: t.currency,
        amount: t.amount,
        paidBy: t.paidBy,
        philipShare: t.philipShare,
        source: "fixed",
      })),
    );
    refreshAll();
    return { ok: true, message: `Added ${toAdd.length} fixed expense${toAdd.length === 1 ? "" : "s"}` };
  } catch (err) {
    return fail(err);
  }
}

// ---------- Installment plans ----------

const planInput = z.object({
  name: z.string().trim().min(1).max(200),
  currency,
  total: money.positive(),
  installments: z.number().int().min(1).max(120),
  monthlyAmount: money.positive().optional(),
  startMonth: month,
  paidBy: person,
  philipShare: share,
  notes: z.string().max(500).nullable().optional(),
});
export type PlanInput = z.input<typeof planInput>;

export async function savePlan(id: number | null, input: PlanInput): Promise<ActionResult> {
  try {
    await requireSession();
    const p = planInput.parse(input);
    const monthly = p.monthlyAmount ?? round2(p.total / p.installments);
    const values = {
      ...p,
      total: p.total.toFixed(2),
      monthlyAmount: monthly.toFixed(2),
      philipShare: p.philipShare.toFixed(4),
      notes: p.notes ?? null,
    };
    const db = getDb();
    if (id) await db.update(schema.installmentPlans).set(values).where(eq(schema.installmentPlans.id, id));
    else await db.insert(schema.installmentPlans).values(values);
    refreshAll();
    return { ok: true, message: "Installment plan saved" };
  } catch (err) {
    return fail(err);
  }
}

export async function deletePlan(id: number): Promise<ActionResult> {
  try {
    await requireSession();
    await getDb().delete(schema.installmentPlans).where(eq(schema.installmentPlans.id, id));
    refreshAll();
    return { ok: true, message: "Plan deleted" };
  } catch (err) {
    return fail(err);
  }
}

// ---------- Statements ----------

export async function closeStatement(m: string, rates: Record<string, number>): Promise<ActionResult> {
  try {
    await requireSession();
    month.parse(m);
    const fxRates = z.record(currency, z.number().positive("Rates must be more than 0")).parse(rates);
    const db = getDb();
    await db
      .insert(schema.statements)
      .values({ month: m, fxRates })
      .onConflictDoUpdate({ target: schema.statements.month, set: { fxRates } });
    const statement = await getStatement(m);
    if (statement.totalUsd === null) {
      return { ok: false, error: `Missing exchange rate for ${statement.missingRates.join(", ")}` };
    }
    await db
      .update(schema.statements)
      .set({ status: "closed", totalUsd: statement.totalUsd.toFixed(2), closedAt: new Date() })
      .where(eq(schema.statements.month, m));
    refreshAll();
    return { ok: true, message: "Statement settled" };
  } catch (err) {
    return fail(err);
  }
}

export async function reopenStatement(m: string): Promise<ActionResult> {
  try {
    await requireSession();
    month.parse(m);
    await getDb()
      .update(schema.statements)
      .set({ status: "open", totalUsd: null, closedAt: null })
      .where(eq(schema.statements.month, m));
    refreshAll();
    return { ok: true, message: "Statement reopened" };
  } catch (err) {
    return fail(err);
  }
}

const adjustmentInput = z.object({
  statementMonth: month,
  description: z.string().trim().min(1).max(200),
  currency,
  natalyOwes: money.refine((n) => n !== 0, "Amount can't be 0"),
});
export type AdjustmentInput = z.input<typeof adjustmentInput>;

export async function addAdjustment(input: AdjustmentInput): Promise<ActionResult> {
  try {
    await requireSession();
    const a = adjustmentInput.parse(input);
    await getDb().insert(schema.adjustments).values({ ...a, natalyOwes: a.natalyOwes.toFixed(2) });
    refreshAll();
    return { ok: true, message: "Added to statement" };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteAdjustment(id: number): Promise<ActionResult> {
  try {
    await requireSession();
    await getDb().delete(schema.adjustments).where(eq(schema.adjustments.id, id));
    refreshAll();
    return { ok: true, message: "Removed" };
  } catch (err) {
    return fail(err);
  }
}

// ---------- Payments ----------

const paymentInput = z.object({
  date: isoDate,
  fromPerson: person,
  amountUsd: money.positive(),
  note: z.string().max(300).nullable().optional(),
});
export type PaymentInput = z.input<typeof paymentInput>;

export async function addPayment(input: PaymentInput): Promise<ActionResult> {
  try {
    await requireSession();
    const p = paymentInput.parse(input);
    await getDb().insert(schema.payments).values({ ...p, amountUsd: p.amountUsd.toFixed(2), note: p.note ?? null });
    refreshAll();
    return { ok: true, message: "Payment recorded" };
  } catch (err) {
    return fail(err);
  }
}

export async function deletePayment(id: number): Promise<ActionResult> {
  try {
    await requireSession();
    await getDb().delete(schema.payments).where(eq(schema.payments.id, id));
    refreshAll();
    return { ok: true, message: "Payment deleted" };
  } catch (err) {
    return fail(err);
  }
}

// ---------- Trips ----------

const tripInput = z.object({
  name: z.string().trim().min(1).max(120),
  startDate: isoDate.nullable(),
  endDate: isoDate.nullable(),
});

export async function createTrip(input: z.input<typeof tripInput>): Promise<ActionResult & { id?: number }> {
  try {
    await requireSession();
    const t = tripInput.parse(input);
    const [row] = await getDb().insert(schema.trips).values(t).returning({ id: schema.trips.id });
    refreshAll();
    return { ok: true, message: "Trip created", id: row.id };
  } catch (err) {
    return fail(err);
  }
}

const settleTripInput = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("statement"), statementMonth: month }),
  z.object({ mode: z.literal("installments"), startMonth: month, installments: z.number().int().min(2).max(60) }),
]);
export type SettleTripInput = z.input<typeof settleTripInput>;

/**
 * Settle a trip either into one statement (as adjustments) or as installment plans,
 * one per currency, where the person who owes pays the balance back monthly.
 */
export async function settleTrip(tripId: number, input: SettleTripInput): Promise<ActionResult> {
  try {
    await requireSession();
    const s = settleTripInput.parse(input);
    const data = await getTrip(tripId);
    if (!data) return { ok: false, error: "Trip not found" };
    if (data.trip.status === "settled") return { ok: false, error: "Trip is already settled" };
    const owed = data.settlement.filter((c) => c.natalyOwes !== 0);
    const db = getDb();
    await db.transaction(async (tx) => {
      for (const c of owed) {
        if (s.mode === "statement") {
          await tx.insert(schema.adjustments).values({
            statementMonth: s.statementMonth,
            description: `Trip: ${data.trip.name} (${c.currency})`,
            currency: c.currency,
            natalyOwes: c.natalyOwes.toFixed(2),
            tripId,
          });
        } else {
          const total = Math.abs(c.natalyOwes);
          await tx.insert(schema.installmentPlans).values({
            name: `Trip: ${data.trip.name}`,
            currency: c.currency,
            total: total.toFixed(2),
            installments: s.installments,
            monthlyAmount: round2(total / s.installments).toFixed(2),
            startMonth: s.startMonth,
            // The creditor "paid"; the debtor owes 100% of each installment.
            paidBy: c.natalyOwes > 0 ? "Philip" : "Nataly",
            philipShare: c.natalyOwes > 0 ? "0" : "1",
            tripId,
          });
        }
      }
      await tx
        .update(schema.trips)
        .set({
          status: "settled",
          settlementMode: s.mode,
          settledInto: s.mode === "statement" ? s.statementMonth : s.startMonth,
        })
        .where(eq(schema.trips.id, tripId));
    });
    refreshAll();
    return { ok: true, message: "Trip settled" };
  } catch (err) {
    return fail(err);
  }
}

/** Undo a trip settlement (removes the adjustments / plans it created). */
export async function reopenTrip(tripId: number): Promise<ActionResult> {
  try {
    await requireSession();
    const db = getDb();
    await db.transaction(async (tx) => {
      await tx.delete(schema.adjustments).where(eq(schema.adjustments.tripId, tripId));
      await tx.delete(schema.installmentPlans).where(eq(schema.installmentPlans.tripId, tripId));
      await tx
        .update(schema.trips)
        .set({ status: "open", settlementMode: null, settledInto: null })
        .where(eq(schema.trips.id, tripId));
    });
    refreshAll();
    return { ok: true, message: "Trip reopened" };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteTrip(tripId: number): Promise<ActionResult> {
  try {
    await requireSession();
    const db = getDb();
    await db.transaction(async (tx) => {
      await tx.delete(schema.installmentPlans).where(eq(schema.installmentPlans.tripId, tripId));
      await tx.update(schema.expenses).set({ tripId: null }).where(eq(schema.expenses.tripId, tripId));
      await tx.delete(schema.trips).where(eq(schema.trips.id, tripId));
    });
  } catch (err) {
    return fail(err);
  }
  refreshAll();
  redirect("/trips");
}

// ---------- Settings ----------

const settingsInput = z.object({
  philipShare: share,
  ledgerStartMonth: month,
  openingBalanceUsd: money,
});

export async function saveSettings(input: z.input<typeof settingsInput>): Promise<ActionResult> {
  try {
    await requireSession();
    const s = settingsInput.parse(input);
    const db = getDb();
    for (const [key, value] of Object.entries(s)) {
      await db
        .insert(schema.settings)
        .values({ key, value })
        .onConflictDoUpdate({ target: schema.settings.key, set: { value } });
    }
    refreshAll();
    return { ok: true, message: "Settings saved" };
  } catch (err) {
    return fail(err);
  }
}

export async function bulkDeleteExpenses(ids: number[]): Promise<ActionResult> {
  try {
    await requireSession();
    await getDb().delete(schema.expenses).where(inArray(schema.expenses.id, ids));
    refreshAll();
    return { ok: true };
  } catch (err) {
    return fail(err);
  }
}
