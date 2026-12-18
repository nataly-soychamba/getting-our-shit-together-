"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { addAdjustment, closeStatement } from "@/app/actions";
import { CURRENCIES, formatMoney } from "@/lib/constants";
import { round2 } from "@/lib/ledger";
import { parseAmount } from "./expense-editor";
import { Chip } from "./split-picker";

export function StatementSettle({
  month,
  monthLabel,
  expensesMonth,
  expensesMonthLabel,
  expenseCount,
  byCurrency,
  fxRates,
  balanceBefore,
  early,
}: {
  month: string;
  monthLabel: string;
  /** The month whose expenses this statement settles (the one before `month`). */
  expensesMonth: string;
  expensesMonthLabel: string;
  expenseCount: number;
  byCurrency: Record<string, number>;
  fxRates: Record<string, number>;
  /** Running balance today, before this statement is added. */
  balanceBefore: number;
  /** True while we are still before `month`, i.e. the expenses month is not over. */
  early: boolean;
}) {
  const foreign = Object.keys(byCurrency).filter((c) => c !== "USD");
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [rates, setRates] = useState<Record<string, string>>(
    Object.fromEntries(foreign.map((c) => [c, fxRates[c] ? String(fxRates[c]) : ""])),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const parsed = Object.fromEntries(foreign.map((c) => [c, parseAmount(rates[c] ?? "") ?? 0]));
  const ratesReady = foreign.every((c) => parsed[c] > 0);
  const total = round2(
    Object.entries(byCurrency).reduce((s, [c, v]) => s + v * (c === "USD" ? 1 : parsed[c] || 0), 0),
  );
  const balanceAfter = round2(balanceBefore + total);
  const ready = ratesReady && checked;
  const whoPays = (n: number) => (n >= 0 ? "Nataly owes Philip" : "Philip owes Nataly");

  if (!open) {
    return (
      <div className="card space-y-3">
        <p className="font-semibold">Ready to settle {monthLabel}?</p>
        <p className="text-sm text-stone-600">
          Settling converts the {foreign.length > 0 ? foreign.join(" and ") + " " : ""}amounts above to USD with today&apos;s Wise
          rate and adds the total to the balance. Do it once all {expensesMonthLabel} expenses are in.
        </p>
        {early && (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            {expensesMonthLabel} isn&apos;t over yet, so its expenses may still change. Usually you settle in {monthLabel}.
          </p>
        )}
        <button className={early ? "btn-secondary w-full" : "btn-primary w-full"} onClick={() => setOpen(true)}>
          {early ? "Settle early anyway…" : "Start settling →"}
        </button>
      </div>
    );
  }

  return (
    <div className="card space-y-5">
      <div className="flex items-center justify-between">
        <p className="font-semibold">Settle {monthLabel}</p>
        <button className="text-sm text-stone-500 underline" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Step 1 · Check the expenses</p>
        <label className="flex items-start gap-3 rounded-xl border border-stone-200 p-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-5 w-5 accent-brand-600" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          <span>
            All {expensesMonthLabel} expenses are in ({expenseCount} so far).{" "}
            <Link className="underline" href={`/months/${expensesMonth}`}>Review {expensesMonthLabel}</Link>
          </span>
        </label>
      </div>

      {foreign.length > 0 && (
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Step 2 · Today&apos;s Wise rate</p>
          {foreign.map((c) => (
            <div key={c}>
              <label className="label">How many USD is 1 {c}? (e.g. 0.18)</label>
              <div className="flex gap-2">
                <input
                  className="field tabular-nums"
                  inputMode="decimal"
                  placeholder="0.18"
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
              {parsed[c] > 1 && (
                <p className="mt-1 text-xs text-amber-700">
                  That looks like USD → {c}. Enter the {c} → USD rate instead (1 {c} = about 0.18 USD).
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
          Step {foreign.length > 0 ? 3 : 2} · What gets added
        </p>
        <ul className="divide-y divide-stone-100 rounded-xl bg-stone-50 text-sm">
          {Object.entries(byCurrency).map(([c, v]) => (
            <li key={c} className="flex items-center justify-between gap-3 px-3 py-2">
              <span className="text-stone-600">
                {c === "USD" ? "USD amounts" : `${formatMoney(Math.abs(v), c)} × ${parsed[c] > 0 ? parsed[c] : "?"}`}
              </span>
              <span className="tabular-nums">
                {c === "USD" || parsed[c] > 0 ? formatMoney(Math.abs(c === "USD" ? v : v * parsed[c]), "USD") : "—"}
                {v < 0 && <span className="text-stone-500"> (Philip owes)</span>}
              </span>
            </li>
          ))}
          <li className="flex items-center justify-between gap-3 px-3 py-2 font-semibold">
            <span>{whoPays(total)} for {monthLabel}</span>
            <span className="tabular-nums">{ratesReady ? formatMoney(Math.abs(total), "USD") : "—"}</span>
          </li>
        </ul>
        {ratesReady && (
          <p className="text-sm text-stone-600">
            Balance: {formatMoney(Math.abs(balanceBefore), "USD")} → <strong>{formatMoney(Math.abs(balanceAfter), "USD")}</strong>{" "}
            · {whoPays(balanceAfter)}
          </p>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        className="btn-primary w-full"
        disabled={!ready || pending}
        onClick={() => {
          if (
            !window.confirm(
              `Convert and add ${formatMoney(Math.abs(total), "USD")} to the balance?\n\nThe balance becomes ${formatMoney(Math.abs(balanceAfter), "USD")}. You can reopen ${monthLabel} later if something changes.`,
            )
          )
            return;
          start(async () => {
            const r = await closeStatement(month, parsed);
            if (!r.ok) setError(r.error);
          });
        }}
      >
        {pending
          ? "Settling…"
          : ready
            ? `Convert & add ${formatMoney(Math.abs(total), "USD")} to balance`
            : !checked
              ? "Check step 1 to continue"
              : "Enter the Wise rate to continue"}
      </button>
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
