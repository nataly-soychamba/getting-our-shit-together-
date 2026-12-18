import Link from "next/link";
import type { ReactNode } from "react";
import { formatMoney } from "@/lib/constants";

export function PageHeader({ title, subtitle, back, action }: { title: string; subtitle?: ReactNode; back?: string; action?: ReactNode }) {
  return (
    <header className="mb-5 flex items-start justify-between gap-3">
      <div>
        {back && (
          <Link href={back} className="mb-1 inline-block text-sm text-stone-500">
            ← Back
          </Link>
        )}
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-stone-500">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Money({ amount, currency, className = "" }: { amount: number; currency: string; className?: string }) {
  return <span className={`tabular-nums ${className}`}>{formatMoney(amount, currency)}</span>;
}

/** Signed "who owes whom" amount. */
export function Owes({ natalyOwes, currency, className = "" }: { natalyOwes: number; currency: string; className?: string }) {
  if (Math.abs(natalyOwes) < 0.005) return <span className={`text-stone-500 ${className}`}>Even</span>;
  return (
    <span className={className}>
      <span className="text-stone-500">{natalyOwes > 0 ? "Nataly → Philip " : "Philip → Nataly "}</span>
      <Money amount={Math.abs(natalyOwes)} currency={currency} className="font-semibold" />
    </span>
  );
}

export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="mb-6">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-stone-300 p-5 text-center text-sm text-stone-500">{children}</p>;
}

export function Loading() {
  return (
    <div className="space-y-3">
      <div className="h-8 w-40 animate-pulse rounded-lg bg-stone-200" />
      <div className="h-28 animate-pulse rounded-2xl bg-stone-200" />
      <div className="h-40 animate-pulse rounded-2xl bg-stone-200" />
    </div>
  );
}

export function SplitLabel({ philipShare }: { philipShare: number }) {
  if (philipShare === 1) return <>All Philip&apos;s</>;
  if (philipShare === 0) return <>All Nataly&apos;s</>;
  const p = Math.round(philipShare * 100);
  return <>{p}/{100 - p}</>;
}
