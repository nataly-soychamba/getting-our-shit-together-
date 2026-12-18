import type { CurrencySettlement } from "@/lib/ledger";
import { Money, Owes } from "./ui";

/** Same numbers as the "Settlement" box at the top of each monthly tab. */
export function SettlementCard({ s }: { s: CurrencySettlement }) {
  return (
    <div className="card">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-semibold">{s.currency}</span>
        <span className="text-sm text-stone-500">
          Total <Money amount={s.total} currency={s.currency} />
        </span>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-stone-500">
            <th className="font-medium" />
            <th className="text-right font-medium">Philip</th>
            <th className="text-right font-medium">Nataly</th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          <tr>
            <td className="py-1 text-stone-600">Share owed</td>
            <td className="text-right"><Money amount={s.philip.share} currency={s.currency} /></td>
            <td className="text-right"><Money amount={s.nataly.share} currency={s.currency} /></td>
          </tr>
          <tr>
            <td className="py-1 text-stone-600">Paid</td>
            <td className="text-right"><Money amount={s.philip.paid} currency={s.currency} /></td>
            <td className="text-right"><Money amount={s.nataly.paid} currency={s.currency} /></td>
          </tr>
          <tr className="border-t border-stone-100 font-semibold">
            <td className="py-1">Net</td>
            <td className={`text-right ${s.philip.net >= 0 ? "text-brand-700" : "text-red-600"}`}><Money amount={s.philip.net} currency={s.currency} /></td>
            <td className={`text-right ${s.nataly.net >= 0 ? "text-brand-700" : "text-red-600"}`}><Money amount={s.nataly.net} currency={s.currency} /></td>
          </tr>
        </tbody>
      </table>
      <p className="mt-3 rounded-xl bg-stone-50 px-3 py-2 text-sm">
        <Owes natalyOwes={s.natalyOwes} currency={s.currency} />
      </p>
    </div>
  );
}
