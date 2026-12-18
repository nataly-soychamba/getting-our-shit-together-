import { Suspense } from "react";
import { deletePayment } from "@/app/actions";
import { ActionButton } from "@/components/action-button";
import { PaymentForm } from "@/components/payment-form";
import { Empty, Loading, Money, Owes, PageHeader, Section } from "@/components/ui";
import { getBalance } from "@/lib/data";
import { todayIso } from "@/lib/months";

export default function PaymentsPage() {
  return (
    <>
      <PageHeader title="Payments" subtitle="Money sent between you. Partial payments are fine: the rest carries over." back="/more" />
      <Suspense fallback={<Loading />}>
        <Payments />
      </Suspense>
    </>
  );
}

async function Payments() {
  const { balance, payments } = await getBalance();
  const suggested =
    Math.abs(balance) >= 0.005 ? { from: balance > 0 ? ("Nataly" as const) : ("Philip" as const), amount: Math.abs(balance) } : null;
  return (
    <>
      <div className="card mb-6">
        <p className="text-sm text-stone-500">Current balance</p>
        <p className="text-xl"><Owes natalyOwes={balance} currency="USD" /></p>
      </div>
      <Section title="New payment">
        <PaymentForm today={todayIso()} suggested={suggested} />
      </Section>
      <Section title="History">
        {payments.length === 0 ? (
          <Empty>No payments recorded yet.</Empty>
        ) : (
          <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
            {payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium">
                    {p.fromPerson} → {p.fromPerson === "Nataly" ? "Philip" : "Nataly"}
                  </span>
                  <span className="text-xs text-stone-500">
                    {p.date}
                    {p.note && <> · {p.note}</>}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end">
                  <Money amount={p.amountUsd} currency="USD" className="font-semibold" />
                  <ActionButton className="btn-danger px-0 py-0 text-xs" confirm="Delete this payment?" action={deletePayment.bind(null, p.id)}>
                    Delete
                  </ActionButton>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
