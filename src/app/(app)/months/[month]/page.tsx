import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { addFixedExpensesToMonth } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { ExpenseList } from "@/components/expense-list";
import { SettlementCard } from "@/components/settlement-card";
import { Empty, Loading, PageHeader, Section } from "@/components/ui";
import { getMonthSummary, getOpenTrips, getSettings, getStatementStatus } from "@/lib/data";
import { addMonths, formatMonth, isMonth } from "@/lib/months";

export default function MonthPage(props: PageProps<"/months/[month]">) {
  return (
    <Suspense fallback={<Loading />}>
      <MonthContent {...props} />
    </Suspense>
  );
}

const KIND_TITLES: Record<string, string> = { variable: "Variable expenses", fixed: "Fixed expenses", other: "Other expenses" };

async function MonthContent({ params, searchParams }: PageProps<"/months/[month]">) {
  const { month } = await params;
  const { saved } = await searchParams;
  if (!isMonth(month)) notFound();
  const [summary, settings, trips, statementStatus] = await Promise.all([
    getMonthSummary(month),
    getSettings(),
    getOpenTrips(),
    getStatementStatus(addMonths(month, 1)),
  ]);
  const groups = ["variable", "fixed", "other"]
    .map((kind) => ({ kind, items: summary.expenses.filter((e) => e.kind === kind) }))
    .filter((g) => g.items.length > 0);
  const hasFixed = summary.expenses.some((e) => e.source === "fixed");

  return (
    <>
      <PageHeader
        title={formatMonth(month)}
        subtitle={
          statementStatus === "closed" ? (
            <>✓ Settled in the <Link className="underline" href={`/statements/${addMonths(month, 1)}`}>{formatMonth(addMonths(month, 1))} statement</Link></>
          ) : (
            <>Not settled yet · gets settled in the <Link className="underline" href={`/statements/${addMonths(month, 1)}`}>{formatMonth(addMonths(month, 1))} statement</Link></>
          )
        }
      />
      <div className="mb-5 flex items-center justify-between">
        <Link className="btn-secondary" href={`/months/${addMonths(month, -1)}`}>← {formatMonth(addMonths(month, -1), { short: true })}</Link>
        <Link className="btn-secondary" href={`/months/${addMonths(month, 1)}`}>{formatMonth(addMonths(month, 1), { short: true })} →</Link>
      </div>

      {typeof saved === "string" && <p className="mb-4 rounded-xl bg-brand-50 p-3 text-sm text-brand-700">✓ {saved}</p>}

      <Section title="Settlement">
        {summary.settlement.length === 0 ? (
          <Empty>No expenses yet this month.</Empty>
        ) : (
          <div className="space-y-3">
            {summary.settlement.map((s) => (
              <SettlementCard key={s.currency} s={s} />
            ))}
          </div>
        )}
      </Section>

      {!hasFixed && (
        <div className="mb-6 flex items-center justify-between gap-3 rounded-2xl bg-brand-50 p-4">
          <p className="text-sm text-brand-700">Add rent, internet and the other fixed expenses for this month?</p>
          <ActionButton className="btn-primary shrink-0" action={addFixedExpensesToMonth.bind(null, month)}>
            Add fixed
          </ActionButton>
        </div>
      )}

      {groups.map((g) => (
        <Section key={g.kind} title={`${KIND_TITLES[g.kind]} (${g.items.length})`}>
          <ExpenseList expenses={g.items} defaultShare={settings.philipShare} trips={trips} />
        </Section>
      ))}

      <Link href="/add" className="btn-primary w-full">+ Add expenses</Link>
    </>
  );
}
