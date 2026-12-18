import { Suspense } from "react";
import { deletePlan } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { PlanForm } from "@/components/plan-form";
import { Empty, Loading, Money, Owes, PageHeader, Section, SplitLabel } from "@/components/ui";
import { getPlans, getSettings, planStatus, type Plan } from "@/lib/data";
import { installmentFor, planEndMonth } from "@/lib/ledger";
import { currentMonth, formatMonth, monthDiff } from "@/lib/months";

export default function InstallmentsPage() {
  return (
    <>
      <PageHeader title="Parcelas" subtitle="Things we're paying off month by month" />
      <Suspense fallback={<Loading />}>
        <Plans />
      </Suspense>
    </>
  );
}

async function Plans() {
  const [plans, settings] = await Promise.all([getPlans(), getSettings()]);
  const month = currentMonth();
  const active = plans.filter((p) => planStatus(p, month) === "active");
  const upcoming = plans.filter((p) => planStatus(p, month) === "upcoming");
  const finished = plans.filter((p) => planStatus(p, month) === "finished");

  const thisMonth: Record<string, number> = {};
  for (const p of active) {
    const c = installmentFor(p, month);
    if (c) thisMonth[p.currency] = (thisMonth[p.currency] ?? 0) + c.natalyOwes;
  }

  return (
    <>
      {Object.keys(thisMonth).length > 0 && (
        <div className="card mb-6">
          <p className="text-sm text-stone-500">{formatMonth(month)} installments</p>
          {Object.entries(thisMonth).map(([c, v]) => (
            <p key={c} className="text-lg"><Owes natalyOwes={v} currency={c} /></p>
          ))}
        </div>
      )}
      <Section title={`Being paid (${active.length})`}>
        {active.length === 0 ? <Empty>No active installments.</Empty> : <PlanList plans={active} month={month} />}
      </Section>
      {upcoming.length > 0 && (
        <Section title="Starting later">
          <PlanList plans={upcoming} month={month} />
        </Section>
      )}
      <div className="mb-6">
        <PlanForm defaultShare={settings.philipShare} startMonth={month} />
      </div>
      {finished.length > 0 && (
        <Section title={`Paid off (${finished.length})`}>
          <div className="opacity-60">
            <PlanList plans={finished} month={month} />
          </div>
        </Section>
      )}
    </>
  );
}

function PlanList({ plans, month }: { plans: Plan[]; month: string }) {
  return (
    <ul className="space-y-2">
      {plans.map((p) => {
        const paid = Math.max(0, Math.min(p.installments, monthDiff(p.startMonth, month) + 1));
        const charge = installmentFor(p, month);
        const perMonthOwed = installmentFor(p, p.startMonth)!.natalyOwes;
        return (
          <li key={p.id} className="card">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium">{p.name}</p>
                <p className="text-xs text-stone-500">
                  <Money amount={p.total} currency={p.currency} /> · <Money amount={p.monthlyAmount} currency={p.currency} />/mo · {p.paidBy}&apos;s card ·{" "}
                  <SplitLabel philipShare={p.philipShare} />
                </p>
              </div>
              <Owes natalyOwes={perMonthOwed} currency={p.currency} className="shrink-0 text-right text-sm" />
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100">
              <div className="h-full rounded-full bg-brand-500" style={{ width: `${(paid / p.installments) * 100}%` }} />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs text-stone-500">
              <span>
                {charge ? `Parcela ${charge.index} of ${p.installments} this month` : `${paid} of ${p.installments}`} · ends{" "}
                {formatMonth(planEndMonth(p), { short: true })}
              </span>
              <ActionButton className="btn-danger px-1 py-0 text-xs" confirm={`Delete “${p.name}”? Its installments will disappear from all open statements.`} action={deletePlan.bind(null, p.id)}>
                Delete
              </ActionButton>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
