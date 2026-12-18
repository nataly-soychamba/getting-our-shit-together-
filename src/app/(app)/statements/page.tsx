import Link from "next/link";
import { Suspense } from "react";
import { Loading, Owes, PageHeader } from "@/components/ui";
import { getStatementList } from "@/lib/data";
import { formatMonth } from "@/lib/months";

export default function StatementsPage() {
  return (
    <>
      <PageHeader title="Statements" subtitle="What gets paid each month, in USD" back="/more" />
      <Suspense fallback={<Loading />}>
        <StatementList />
      </Suspense>
    </>
  );
}

async function StatementList() {
  const list = await getStatementList();
  return (
    <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
      {list.map((s) => (
        <li key={s.month}>
          <Link href={`/statements/${s.month}`} className="flex items-center justify-between px-4 py-3">
            <span>
              <span className="block font-medium">{formatMonth(s.month)}</span>
              <span className={`text-xs ${s.status === "closed" ? "text-brand-700" : "text-amber-700"}`}>
                {s.status === "closed" ? "Settled" : "Open"}
              </span>
            </span>
            {s.totalUsd !== null && <Owes natalyOwes={s.totalUsd} currency="USD" className="text-sm" />}
          </Link>
        </li>
      ))}
    </ul>
  );
}
