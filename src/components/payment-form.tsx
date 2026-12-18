"use client";

import { useState, useTransition } from "react";
import { addPayment } from "@/app/actions";
import type { Person } from "@/lib/ledger";
import { parseAmount } from "./expense-editor";
import { PersonPicker } from "./split-picker";

export function PaymentForm({ today, suggested }: { today: string; suggested: { from: Person; amount: number } | null }) {
  const [from, setFrom] = useState<Person>(suggested?.from ?? "Nataly");
  const [amount, setAmount] = useState(suggested ? suggested.amount.toFixed(2) : "");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="card space-y-3">
      <div>
        <label className="label">Who sent the money?</label>
        <PersonPicker value={from} onChange={setFrom} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Amount (USD)</label>
          <input className="field tabular-nums" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div>
          <label className="label">Date</label>
          <input type="date" className="field" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>
      <div>
        <label className="label">Note</label>
        <input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Wise transfer, part of December" />
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-brand-700" : "text-red-600"}`}>{msg.text}</p>}
      <button
        className="btn-primary w-full"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await addPayment({ date, fromPerson: from, amountUsd: parseAmount(amount) ?? 0, note: note || null });
            setMsg(r.ok ? { ok: true, text: r.message ?? "Saved" } : { ok: false, text: r.error });
            if (r.ok) {
              setAmount("");
              setNote("");
            }
          })
        }
      >
        Record payment
      </button>
    </div>
  );
}
