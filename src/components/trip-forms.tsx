"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createTrip, settleTrip } from "@/app/actions";
import { formatMonth } from "@/lib/months";
import { Chip } from "./split-picker";

export function NewTripForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [startDate, setStart] = useState("");
  const [endDate, setEnd] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="card space-y-3">
      <div>
        <label className="label">Trip name</label>
        <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Peru, January 2027" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">From</label>
          <input type="date" className="field" value={startDate} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <label className="label">To</label>
          <input type="date" className="field" value={endDate} onChange={(e) => setEnd(e.target.value)} />
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        className="btn-primary w-full"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await createTrip({ name, startDate: startDate || null, endDate: endDate || null });
            if (r.ok && r.id) router.push(`/trips/${r.id}`);
            else if (!r.ok) setError(r.error);
          })
        }
      >
        Create trip
      </button>
    </div>
  );
}

export function SettleTripForm({ tripId, nextMonth }: { tripId: number; nextMonth: string }) {
  const [mode, setMode] = useState<"statement" | "installments">("statement");
  const [month, setMonth] = useState(nextMonth);
  const [installments, setInstallments] = useState("6");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap gap-1.5">
        <Chip active={mode === "statement"} onClick={() => setMode("statement")}>Settle in one go</Chip>
        <Chip active={mode === "installments"} onClick={() => setMode("installments")}>Pay back in parcelas</Chip>
      </div>
      <div className={mode === "installments" ? "grid grid-cols-2 gap-2" : ""}>
        <div>
          <label className="label">{mode === "statement" ? "Add to statement" : "First parcela"}</label>
          <input type="month" className="field" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
        {mode === "installments" && (
          <div>
            <label className="label">Parcelas</label>
            <input className="field" inputMode="numeric" value={installments} onChange={(e) => setInstallments(e.target.value)} />
          </div>
        )}
      </div>
      <p className="text-xs text-stone-500">
        {mode === "statement"
          ? `The balance goes into the ${month ? formatMonth(month) : ""} statement and is converted with that month's Wise rate.`
          : "The balance becomes an installment plan; whoever owes pays it back monthly."}
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        className="btn-primary w-full"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await settleTrip(
              tripId,
              mode === "statement"
                ? { mode, statementMonth: month }
                : { mode, startMonth: month, installments: Number(installments) },
            );
            if (!r.ok) setError(r.error);
          })
        }
      >
        Settle trip
      </button>
    </div>
  );
}
