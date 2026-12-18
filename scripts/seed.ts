/**
 * One-time import of the data from the "Philip-Nataly finances 3.0" spreadsheet:
 * settings, fixed monthly expenses, installment plans still being paid, and the
 * November 2026 expenses (for reference — they are part of the opening balance).
 *
 * The data lives in scripts/seed-data.json, which is git-ignored because it is our real
 * financial data.
 *
 *   npm run db:seed            # only fills an empty database
 *   npm run db:seed -- --force # wipes app data first
 */
import { existsSync, readFileSync } from "node:fs";
import { sql } from "drizzle-orm";
import { getDb, schema } from "../src/db";

interface SeedData {
  settings: Record<string, unknown>;
  fixedTemplates: { description: string; category: string; currency: string; amount: number; paidBy: string; philipShare: number }[];
  plans: {
    name: string; currency: string; total: number; installments: number; monthlyAmount: number;
    startMonth: string; paidBy: string; philipShare: number; notes?: string;
  }[];
  expenses: {
    date: string; category: string; description: string; paidBy: string; amount: number;
    kind: string; currency: string; philipShare: number; note?: string;
  }[];
}

async function main() {
  const force = process.argv.includes("--force");
  const db = getDb();
  const file = new URL("./seed-data.json", import.meta.url);
  if (!existsSync(file)) {
    console.error("scripts/seed-data.json not found. It holds our real data and is not in git; export it from the spreadsheet first.");
    process.exit(1);
  }
  const data: SeedData = JSON.parse(readFileSync(file, "utf8"));

  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.expenses);
  if (count > 0 && !force) {
    console.log("Database already has data; nothing imported. Use --force to wipe and re-import.");
    return;
  }

  await db.transaction(async (tx) => {
    if (force) {
      await tx.execute(
        sql`truncate adjustments, payments, statements, expenses, installment_plans, fixed_templates, trips, settings restart identity cascade`,
      );
    }
    for (const [key, value] of Object.entries(data.settings)) {
      await tx.insert(schema.settings).values({ key, value }).onConflictDoUpdate({ target: schema.settings.key, set: { value } });
    }
    await tx.insert(schema.fixedTemplates).values(
      data.fixedTemplates.map((t) => ({ ...t, amount: t.amount.toFixed(2), philipShare: t.philipShare.toFixed(4) })),
    );
    await tx.insert(schema.installmentPlans).values(
      data.plans.map((p) => ({
        ...p,
        total: p.total.toFixed(2),
        monthlyAmount: p.monthlyAmount.toFixed(2),
        philipShare: p.philipShare.toFixed(4),
        notes: p.notes ?? null,
      })),
    );
    await tx.insert(schema.expenses).values(
      data.expenses.map((e) => ({
        date: e.date,
        month: e.date.slice(0, 7),
        description: e.description,
        category: e.category,
        kind: e.kind,
        currency: e.currency,
        amount: e.amount.toFixed(2),
        paidBy: e.paidBy,
        philipShare: e.philipShare.toFixed(4),
        source: e.kind === "fixed" ? "fixed" : "manual",
        notes: e.note ?? null,
      })),
    );
  });
  console.log(
    `Imported ${data.fixedTemplates.length} fixed expenses, ${data.plans.length} installment plans, ${data.expenses.length} November expenses.`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
