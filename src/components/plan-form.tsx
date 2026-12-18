"use client";

import { useState, useTransition } from "react";
import { savePlan } from "@/app/actions";
import { CURRENCIES, formatMoney } from "@/lib/constants";
import type { Person } from "@/lib/ledger";
import { parseAmount } from "./expense-editor";
import { PersonPicker, SplitPicker } from "./split-picker";

export function PlanForm({ defaultShare, startMonth }: { defaultShare: number; startMonth: string }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [total, setTotal] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [installments, setInstallments] = useState("6");
  const [start, setStart] = useState(startMonth);
  const [paidBy, setPaidBy] = useState<Person>("Philip");
  const [share, setShare] = useState(defaultShare);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const t = parseAmount(total) ?? 0;
  const n = Number(installments) || 0;
  const monthly = n > 0 ? Math.round((t / n) * 100) / 100 : 0;
  const owedShare = paidBy === "Philip" ? 1 - share : share;
  const other = paidBy === "Philip" ? "Nataly" : "Philip";

  if (!open)
    return (
      <button className="btn-primary w-full" onClick={() => setOpen(true)}>
        + New installment plan
      </button>
    );

  return (
    <div className="card space-y-3">
      <div>
        <label className="label">Name</label>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Flights to Lima" />
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div>
          <label className="label">Total</label>
          <input className="field" inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} />
        </div>
        <div>
          <label className="label">Currency</label>
          <select className="field" value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Parcelas</label>
          <input className="field" inputMode="numeric" value={installments} onChange={(e) => setInstallments(e.target.value)} />
        </div>
        <div>
          <label className="label">First month</label>
          <input type="month" className="field" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
      </div>
      <div>
        <label className="label">Whose card / loan?</label>
        <PersonPicker value={paidBy} onChange={setPaidBy} />
      </div>
      <div>
        <label className="label">Split (Philip / Nataly)</label>
        <SplitPicker value={share} onChange={setShare} defaultShare={defaultShare} />
      </div>
      {monthly > 0 && (
        <p className="rounded-xl bg-stone-50 p-3 text-sm">
          {formatMoney(monthly, currency)} / month for {n} months · {other} owes{" "}
          <strong>{formatMoney(monthly * owedShare, currency)}</strong> each month
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button
          className="btn-primary"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const r = await savePlan(null, {
                name,
                currency,
                total: t,
                installments: n,
                startMonth: start,
                paidBy,
                philipShare: share,
              });
              if (r.ok) {
                setOpen(false);
                setName("");
                setTotal("");
              } else setError(r.error);
            })
          }
        >
          Save plan
        </button>
        <button className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}
