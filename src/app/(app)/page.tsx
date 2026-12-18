import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Loading, Money, Owes, Section } from "@/components/ui";
import { getBalance, getMonthSummary, getStatement, getStatementList } from "@/lib/data";
import { addMonths, currentMonth, formatMonth } from "@/lib/months";

export default function HomePage() {
  return (
    <>
      <header className="mb-5">
        <p className="text-sm font-medium text-brand-700">Philip & Nataly</p>
        <h1 className="text-2xl font-bold tracking-tight">Getting our sh*t together</h1>
      </header>
      <Suspense fallback={<Loading />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

async function Dashboard() {
  await connection();
  const month = currentMonth();
  const [{ balance, settings }, statements, thisMonth] = await Promise.all([
    getBalance(),
    getStatementList(),
    getMonthSummary(month),
  ]);
  const due = statements.filter((s) => s.status === "open" && s.month <= month);
  const nextMonth = addMonths(month, 1);
  const [dueDetails, upcoming] = await Promise.all([
    Promise.all(due.map((s) => getStatement(s.month))),
    getStatement(nextMonth),
  ]);

  return (
    <>
      <div className="mb-6 rounded-3xl bg-brand-700 p-5 text-white shadow-lg">
        <p className="text-sm text-brand-100">Running balance</p>
        <p className="mt-1 text-3xl font-bold tabular-nums">
          {Math.abs(balance) < 0.005 ? "All even 🎉" : <Money amount={Math.abs(balance)} currency="USD" />}
        </p>
        {Math.abs(balance) >= 0.005 && (
          <p className="text-brand-100">{balance > 0 ? "Nataly owes Philip" : "Philip owes Nataly"}</p>
        )}
        <p className="mt-3 text-xs text-brand-100">
          Settled statements since {formatMonth(settings.ledgerStartMonth)} minus payments
          {settings.openingBalanceUsd !== 0 && <>, plus the opening balance from the spreadsheet</>}.
        </p>
        <Link href="/payments" className="mt-4 inline-flex rounded-xl bg-white/15 px-3 py-2 text-sm font-semibold">
          Record a payment →
        </Link>
      </div>

      <Section title="To settle">
        {dueDetails.length === 0 ? (
          <Link href={`/statements/${nextMonth}`} className="card flex items-center justify-between gap-3">
            <span>
              <span className="block font-medium">{formatMonth(nextMonth)} statement</span>
              <span className="text-xs text-stone-500">
                Not settled yet · ready to settle once {formatMonth(month)} is over
              </span>
            </span>
            <span className="text-right text-sm">
              {Object.entries(upcoming.byCurrency).map(([c, v]) => (
                <span key={c} className="block"><Owes natalyOwes={v} currency={c} /></span>
              ))}
            </span>
          </Link>
        ) : (
          <ul className="space-y-2">
            {dueDetails.map((s) => (
              <li key={s.month}>
                <Link href={`/statements/${s.month}`} className="card flex items-center justify-between">
                  <span>
                    <span className="block font-medium">{formatMonth(s.month)} statement</span>
                    <span className="text-xs text-stone-500">Ready to settle · needs today&apos;s Wise rate</span>
                  </span>
                  <span className="text-right text-sm">
                    {Object.entries(s.byCurrency).map(([c, v]) => (
                      <span key={c} className="block"><Owes natalyOwes={v} currency={c} /></span>
                    ))}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title={`${formatMonth(month)} so far`} action={<Link href={`/months/${month}`} className="text-sm font-medium text-brand-700">Open →</Link>}>
        {thisMonth.settlement.length === 0 ? (
          <Link href="/add" className="card block text-sm text-stone-500">No expenses yet. Tap here to add the first one.</Link>
        ) : (
          <div className="card space-y-2">
            {thisMonth.settlement.map((s) => (
              <div key={s.currency} className="flex items-center justify-between text-sm">
                <span className="text-stone-600">
                  <Money amount={s.total} currency={s.currency} /> spent
                </span>
                <Owes natalyOwes={s.natalyOwes} currency={s.currency} />
              </div>
            ))}
            <p className="text-xs text-stone-500">{thisMonth.expenses.length} expenses · gets settled in the {formatMonth(nextMonth)} statement</p>
          </div>
        )}
      </Section>

      <Link href="/add" className="btn-primary w-full py-4 text-base">+ Add an expense</Link>
    </>
  );
}
