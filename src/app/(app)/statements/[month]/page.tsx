import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { deleteAdjustment, reopenStatement } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { AddAdjustment, StatementSettle } from "@/components/statement-settle";
import { Loading, Money, Owes, PageHeader, Section } from "@/components/ui";
import { getBalance, getMonthExpenses, getSettings, getStatement } from "@/lib/data";
import { addMonths, currentMonth, formatMonth, isMonth } from "@/lib/months";

export default function StatementPage(props: PageProps<"/statements/[month]">) {
  return (
    <Suspense fallback={<Loading />}>
      <StatementContent {...props} />
    </Suspense>
  );
}

async function StatementContent({ params }: PageProps<"/statements/[month]">) {
  const { month } = await params;
  if (!isMonth(month)) notFound();
  await connection();
  const prevMonth = addMonths(month, -1);
  const [s, settings, prevExpenses, { balance }] = await Promise.all([
    getStatement(month),
    getSettings(),
    getMonthExpenses(prevMonth),
    getBalance(),
  ]);
  const currencies = Object.keys(s.byCurrency);
  const beforeLedger = month < settings.ledgerStartMonth;

  return (
    <>
      <PageHeader
        title={`${formatMonth(month)} statement`}
        subtitle={
          <>
            Installments due this month + <Link className="underline" href={`/months/${addMonths(month, -1)}`}>{formatMonth(addMonths(month, -1))} expenses</Link>
          </>
        }
        back="/statements"
      />
      <p
        className={`mb-4 inline-block rounded-full px-3 py-1 text-xs font-semibold ${
          s.status === "closed" ? "bg-brand-50 text-brand-700" : "bg-stone-100 text-stone-600"
        }`}
      >
        {s.status === "closed" ? "✓ Settled" : "Not settled yet"}
      </p>
      <div className="mb-5 flex items-center justify-between">
        <Link className="btn-secondary" href={`/statements/${addMonths(month, -1)}`}>← {formatMonth(addMonths(month, -1), { short: true })}</Link>
        <Link className="btn-secondary" href={`/statements/${addMonths(month, 1)}`}>{formatMonth(addMonths(month, 1), { short: true })} →</Link>
      </div>

      {beforeLedger && (
        <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          This month is before {formatMonth(settings.ledgerStartMonth)}, so it&apos;s already counted in the opening balance
          from the spreadsheet. It&apos;s shown for reference only.
        </p>
      )}

      {s.lines.length === 0 ? (
        <p className="card text-sm text-stone-500">Nothing due this month.</p>
      ) : (
        currencies.map((c) => (
          <Section key={c} title={c}>
            <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
              {s.lines
                .filter((l) => l.currency === c)
                .map((l, i) => {
                  const adj = l.kind === "adjustment" ? s.adjustments.find((a) => a.id === l.adjustmentId) : undefined;
                  return (
                    <li key={i} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                      <span className="min-w-0">
                        <span className="block truncate">{l.label}</span>
                        <span className="text-xs text-stone-500">{l.kind === "installment" ? "Installment" : l.kind === "settlement" ? "Monthly settlement" : "One-off"}</span>
                        {adj && s.status === "open" && !adj.tripId && (
                          <ActionButton className="btn-danger px-0 py-0 text-xs" confirm="Remove this amount?" action={deleteAdjustment.bind(null, adj.id)}>
                            Remove
                          </ActionButton>
                        )}
                      </span>
                      <Owes natalyOwes={l.natalyOwes} currency={c} className="shrink-0 text-right" />
                    </li>
                  );
                })}
              <li className="flex items-center justify-between bg-stone-50 px-4 py-3 text-sm font-semibold">
                <span>Subtotal</span>
                <Owes natalyOwes={s.byCurrency[c]} currency={c} />
              </li>
            </ul>
          </Section>
        ))
      )}

      {s.status === "closed" ? (
        <div className="card space-y-3">
          <p className="text-sm text-stone-500">
            Settled{s.closedAt ? ` on ${s.closedAt.toLocaleDateString("en-US", { timeZone: "America/Sao_Paulo" })}` : ""}
            {Object.keys(s.fxRates).length > 0 && (
              <> · rates {Object.entries(s.fxRates).map(([c, r]) => `1 ${c} = ${r} USD`).join(", ")}</>
            )}
          </p>
          <p className="text-2xl font-bold">
            <Owes natalyOwes={s.closedTotalUsd ?? 0} currency="USD" />
          </p>
          {s.totalUsd !== null && s.closedTotalUsd !== null && Math.abs(s.totalUsd - s.closedTotalUsd) > 0.004 && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              Something changed after settling: the lines above now add up to <Money amount={s.totalUsd} currency="USD" />.
              Reopen and settle again to update the balance.
            </p>
          )}
          <ActionButton action={reopenStatement.bind(null, month)} confirm="Reopen this statement? It will be removed from the balance until you settle it again.">
            Reopen
          </ActionButton>
        </div>
      ) : (
        <>
          <Section title="Settle & convert to USD">
            {s.lines.length > 0 ? (
              <StatementSettle
                month={month}
                monthLabel={formatMonth(month)}
                expensesMonth={prevMonth}
                expensesMonthLabel={formatMonth(prevMonth)}
                expenseCount={prevExpenses.length}
                byCurrency={s.byCurrency}
                fxRates={s.fxRates}
                balanceBefore={balance}
                early={currentMonth() < month}
              />
            ) : (
              <p className="text-sm text-stone-500">Nothing to settle.</p>
            )}
          </Section>
          <AddAdjustment month={month} />
        </>
      )}
    </>
  );
}
