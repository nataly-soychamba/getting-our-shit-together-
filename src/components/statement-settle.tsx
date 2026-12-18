"use client";

import { useState, useTransition } from "react";
import { addAdjustment, closeStatement } from "@/app/actions";
import { CURRENCIES, formatMoney } from "@/lib/constants";
import { round2 } from "@/lib/ledger";
import { parseAmount } from "./expense-editor";
import { Chip } from "./split-picker";

export function StatementSettle({
  month,
  byCurrency,
  fxRates,
}: {
  month: string;
  byCurrency: Record<string, number>;
  fxRates: Record<string, number>;
}) {
  const foreign = Object.keys(byCurrency).filter((c) => c !== "USD");
  const [rates, setRates] = useState<Record<string, string>>(
    Object.fromEntries(foreign.map((c) => [c, fxRates[c] ? String(fxRates[c]) : ""])),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const parsed = Object.fromEntries(foreign.map((c) => [c, parseAmount(rates[c] ?? "") ?? 0]));
  const ready = foreign.every((c) => parsed[c] > 0);
  const total = round2(
    Object.entries(byCurrency).reduce((s, [c, v]) => s + v * (c === "USD" ? 1 : parsed[c] || 0), 0),
  );

  return (
    <div className="card space-y-4">
      {foreign.map((c) => (
        <div key={c}>
          <label className="label">Wise rate: 1 {c} = ? USD</label>
          <div className="flex gap-2">
            <input
              className="field tabular-nums"
              inputMode="decimal"
              placeholder="0.1753"
              value={rates[c]}
              onChange={(e) => setRates({ ...rates, [c]: e.target.value })}
            />
            <a
              className="btn-secondary shrink-0"
              href={`https://wise.com/us/currency-converter/${c.toLowerCase()}-to-usd-rate`}
              target="_blank"
              rel="noreferrer"
            >
              Check Wise ↗
            </a>
          </div>
          {parsed[c] > 0 && (
            <p className="mt-1 text-xs text-stone-500">
              {formatMoney(byCurrency[c], c)} → {formatMoney(byCurrency[c] * parsed[c], "USD")}
            </p>
          )}
        </div>
      ))}
      <div className="flex items-center justify-between rounded-xl bg-stone-50 px-3 py-3">
        <span className="text-sm text-stone-600">{total >= 0 ? "Nataly pays Philip" : "Philip pays Nataly"}</span>
        <span className="text-xl font-bold tabular-nums">{ready ? formatMoney(Math.abs(total), "USD") : "—"}</span>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        className="btn-primary w-full"
        disabled={!ready || pending}
        onClick={() =>
          start(async () => {
            const r = await closeStatement(month, parsed);
            if (!r.ok) setError(r.error);
          })
        }
      >
        {pending ? "Settling…" : "Settle this statement"}
      </button>
      <p className="text-xs text-stone-500">
        Settling locks the total and adds it to the running balance. You can reopen it later if something changes.
      </p>
    </div>
  );
}

export function AddAdjustment({ month }: { month: string }) {
  const [open, setOpen] = useState(false);
  const [description, setDescription] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [amount, setAmount] = useState("");
  const [direction, setDirection] = useState<"nataly" | "philip">("nataly");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!open)
    return (
      <button className="btn-secondary w-full" onClick={() => setOpen(true)}>
        + Add a one-off amount
      </button>
    );
  return (
    <div className="card space-y-3">
      <div>
        <label className="label">What is it?</label>
        <input className="field" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Concert tickets" />
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div>
          <label className="label">Amount owed</label>
          <input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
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
      <div className="flex gap-1.5">
        <Chip active={direction === "nataly"} onClick={() => setDirection("nataly")}>Nataly owes Philip</Chip>
        <Chip active={direction === "philip"} onClick={() => setDirection("philip")}>Philip owes Nataly</Chip>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button
          className="btn-primary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const n = parseAmount(amount) ?? 0;
              const r = await addAdjustment({
                statementMonth: month,
                description,
                currency,
                natalyOwes: direction === "nataly" ? n : -n,
              });
              if (r.ok) {
                setOpen(false);
                setDescription("");
                setAmount("");
              } else setError(r.error);
            })
          }
        >
          Add
        </button>
        <button className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}
