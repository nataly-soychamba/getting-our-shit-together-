"use client";

import { CATEGORIES, CURRENCIES, KINDS } from "@/lib/constants";
import type { Person } from "@/lib/ledger";
import { PersonPicker, SplitPicker } from "./split-picker";

export interface ExpenseDraft {
  key: string;
  date: string;
  description: string;
  category: string;
  kind: "variable" | "fixed" | "other";
  currency: string;
  amount: string;
  paidBy: Person;
  philipShare: number;
  tripId: number | null;
}

export function ExpenseEditor({
  draft,
  onChange,
  defaultShare,
  trips,
}: {
  draft: ExpenseDraft;
  onChange: (d: ExpenseDraft) => void;
  defaultShare: number;
  trips: { id: number; name: string }[];
}) {
  const set = <K extends keyof ExpenseDraft>(k: K, v: ExpenseDraft[K]) => onChange({ ...draft, [k]: v });
  const currencies = CURRENCIES.includes(draft.currency as (typeof CURRENCIES)[number])
    ? CURRENCIES
    : [...CURRENCIES, draft.currency];
  return (
    <div className="space-y-3">
      <div>
        <label className="label">Description</label>
        <input className="field" value={draft.description} onChange={(e) => set("description", e.target.value)} placeholder="Pão de Açúcar" />
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div>
          <label className="label">Amount</label>
          <input
            className="field tabular-nums"
            inputMode="decimal"
            value={draft.amount}
            onChange={(e) => set("amount", e.target.value)}
            placeholder="0.00"
          />
        </div>
        <div>
          <label className="label">Currency</label>
          <select className="field" value={draft.currency} onChange={(e) => set("currency", e.target.value)}>
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label">Paid by</label>
        <PersonPicker value={draft.paidBy} onChange={(v) => set("paidBy", v)} />
      </div>
      <div>
        <label className="label">Split (Philip / Nataly)</label>
        <SplitPicker value={draft.philipShare} onChange={(v) => set("philipShare", v)} defaultShare={defaultShare} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Date</label>
          <input type="date" className="field" value={draft.date} onChange={(e) => set("date", e.target.value)} />
        </div>
        <div>
          <label className="label">Type</label>
          <select className="field" value={draft.kind} onChange={(e) => set("kind", e.target.value as ExpenseDraft["kind"])}>
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className={trips.length ? "grid grid-cols-2 gap-2" : ""}>
        <div>
          <label className="label">Category</label>
          <select className="field" value={draft.category} onChange={(e) => set("category", e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        {trips.length > 0 && (
          <div>
            <label className="label">Trip</label>
            <select
              className="field"
              value={draft.tripId ?? ""}
              onChange={(e) => set("tripId", e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">— Not a trip —</option>
              {trips.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    </div>
  );
}

/** Accepts "1.234,56", "1234.56", "1,234.56", "R$ 45,90". */
export function parseAmount(text: string): number | null {
  let s = text.replace(/[^\d.,-]/g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

export function draftToInput(d: ExpenseDraft, source: "manual" | "scan" | "fixed") {
  const amount = parseAmount(d.amount);
  return {
    date: d.date,
    description: d.description,
    category: d.category,
    kind: d.kind,
    currency: d.currency,
    amount: amount ?? NaN,
    paidBy: d.paidBy,
    philipShare: d.philipShare,
    tripId: d.tripId,
    source,
  };
}
