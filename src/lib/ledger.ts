/**
 * Pure money logic — no database, no framework. Everything here is unit tested.
 *
 * Sign convention used everywhere: `natalyOwes` > 0 means Nataly owes Philip,
 * `natalyOwes` < 0 means Philip owes Nataly.
 */
import { addMonths, monthDiff } from "./months";

export const PEOPLE = ["Philip", "Nataly"] as const;
export type Person = (typeof PEOPLE)[number];

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export interface ExpenseLike {
  currency: string;
  amount: number;
  paidBy: Person;
  /** Fraction of the expense that is Philip's (0..1). Nataly's is 1 - philipShare. */
  philipShare: number;
}

/** How much Nataly owes Philip because of a single expense. */
export function expenseNatalyOwes(e: ExpenseLike): number {
  return e.paidBy === "Philip" ? e.amount * (1 - e.philipShare) : -e.amount * e.philipShare;
}

export interface PersonTotals {
  paid: number;
  share: number;
  /** paid - share. Positive: paid more than their share. */
  net: number;
}

export interface CurrencySettlement {
  currency: string;
  total: number;
  philip: PersonTotals;
  nataly: PersonTotals;
  natalyOwes: number;
}

/** Settle a list of expenses, one result per currency (BRL, USD, PEN...). */
export function settleExpenses(expenses: ExpenseLike[]): CurrencySettlement[] {
  const byCurrency = new Map<string, ExpenseLike[]>();
  for (const e of expenses) {
    const list = byCurrency.get(e.currency) ?? [];
    list.push(e);
    byCurrency.set(e.currency, list);
  }
  const result: CurrencySettlement[] = [];
  for (const [currency, list] of byCurrency) {
    let total = 0;
    const philip = { paid: 0, share: 0, net: 0 };
    const nataly = { paid: 0, share: 0, net: 0 };
    for (const e of list) {
      total += e.amount;
      philip.share += e.amount * e.philipShare;
      nataly.share += e.amount * (1 - e.philipShare);
      if (e.paidBy === "Philip") philip.paid += e.amount;
      else nataly.paid += e.amount;
    }
    philip.net = philip.paid - philip.share;
    nataly.net = nataly.paid - nataly.share;
    const r = (t: PersonTotals) => ({ paid: round2(t.paid), share: round2(t.share), net: round2(t.net) });
    result.push({
      currency,
      total: round2(total),
      philip: r(philip),
      nataly: r(nataly),
      natalyOwes: round2(philip.net),
    });
  }
  return result.sort((a, b) => currencyOrder(a.currency) - currencyOrder(b.currency));
}

function currencyOrder(c: string) {
  return c === "BRL" ? 0 : c === "USD" ? 1 : 2;
}

export interface PlanLike {
  id?: number;
  name: string;
  currency: string;
  monthlyAmount: number;
  installments: number;
  /** First statement month (YYYY-MM). */
  startMonth: string;
  paidBy: Person;
  philipShare: number;
}

export function planEndMonth(plan: PlanLike): string {
  return addMonths(plan.startMonth, plan.installments - 1);
}

export interface InstallmentCharge {
  index: number; // 1-based installment number
  amount: number;
  natalyOwes: number;
}

/** The installment a plan charges in a given statement month, or null if none. */
export function installmentFor(plan: PlanLike, month: string): InstallmentCharge | null {
  const k = monthDiff(plan.startMonth, month);
  if (k < 0 || k >= plan.installments) return null;
  const amount = plan.monthlyAmount;
  return {
    index: k + 1,
    amount,
    natalyOwes: round2(
      expenseNatalyOwes({
        currency: plan.currency,
        amount,
        paidBy: plan.paidBy,
        philipShare: plan.philipShare,
      }),
    ),
  };
}

export interface StatementLine {
  kind: "installment" | "settlement" | "adjustment";
  label: string;
  currency: string;
  natalyOwes: number;
  planId?: number;
  adjustmentId?: number;
}

export interface AdjustmentLike {
  id?: number;
  description: string;
  currency: string;
  natalyOwes: number;
}

export interface StatementInput {
  month: string;
  plans: PlanLike[];
  /** Non-trip expenses of the previous month (month - 1). */
  previousMonthExpenses: ExpenseLike[];
  adjustments: AdjustmentLike[];
  /** USD value of one unit of each currency. USD is always 1. */
  fxRates: Record<string, number>;
  previousMonthLabel?: string;
}

export interface Statement {
  month: string;
  lines: StatementLine[];
  /** Sum of natalyOwes per currency. */
  byCurrency: Record<string, number>;
  /** Currencies that need a rate before the statement can be totalled. */
  missingRates: string[];
  /** Total in USD, or null while a rate is missing. */
  totalUsd: number | null;
}

export function buildStatement(input: StatementInput): Statement {
  const lines: StatementLine[] = [];

  for (const s of settleExpenses(input.previousMonthExpenses)) {
    if (s.natalyOwes === 0) continue;
    lines.push({
      kind: "settlement",
      label: `${input.previousMonthLabel ?? addMonths(input.month, -1)} expenses (${s.currency})`,
      currency: s.currency,
      natalyOwes: s.natalyOwes,
    });
  }

  for (const plan of input.plans) {
    const charge = installmentFor(plan, input.month);
    if (!charge) continue;
    lines.push({
      kind: "installment",
      label: `${plan.name} (${charge.index}/${plan.installments})`,
      currency: plan.currency,
      natalyOwes: charge.natalyOwes,
      planId: plan.id,
    });
  }

  for (const a of input.adjustments) {
    lines.push({
      kind: "adjustment",
      label: a.description,
      currency: a.currency,
      natalyOwes: round2(a.natalyOwes),
      adjustmentId: a.id,
    });
  }

  const byCurrency: Record<string, number> = {};
  for (const l of lines) byCurrency[l.currency] = round2((byCurrency[l.currency] ?? 0) + l.natalyOwes);

  const missingRates = Object.keys(byCurrency).filter(
    (c) => c !== "USD" && !(input.fxRates[c] > 0),
  );
  let totalUsd: number | null = null;
  if (missingRates.length === 0) {
    totalUsd = round2(
      Object.entries(byCurrency).reduce(
        (sum, [c, v]) => sum + v * (c === "USD" ? 1 : input.fxRates[c]),
        0,
      ),
    );
  }
  return { month: input.month, lines, byCurrency, missingRates, totalUsd };
}

export interface PaymentLike {
  fromPerson: Person;
  amountUsd: number;
}

/** A payment from Nataly reduces what she owes; a payment from Philip increases it. */
export function paymentEffect(p: PaymentLike): number {
  return p.fromPerson === "Nataly" ? -p.amountUsd : p.amountUsd;
}

/**
 * Running balance in USD: opening balance + every closed statement - payments.
 * Positive: Nataly owes Philip. Negative: Philip owes Nataly.
 */
export function runningBalance(
  openingBalanceUsd: number,
  closedStatementTotals: number[],
  payments: PaymentLike[],
): number {
  let b = openingBalanceUsd;
  for (const t of closedStatementTotals) b += t;
  for (const p of payments) b += paymentEffect(p);
  return round2(b);
}

/** Human sentence for a signed balance. */
export function describeBalance(natalyOwes: number, format: (n: number) => string): string {
  if (Math.abs(natalyOwes) < 0.005) return "You're even";
  return natalyOwes > 0
    ? `Nataly owes Philip ${format(natalyOwes)}`
    : `Philip owes Nataly ${format(-natalyOwes)}`;
}
