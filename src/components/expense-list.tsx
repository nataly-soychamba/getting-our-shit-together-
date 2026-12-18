"use client";

import { useState, useTransition } from "react";
import { deleteExpense, updateExpense } from "@/app/actions";
import { formatMoney } from "@/lib/constants";
import type { Person } from "@/lib/ledger";
import { draftToInput, ExpenseEditor, type ExpenseDraft } from "./expense-editor";

export interface ExpenseItem {
  id: number;
  date: string;
  description: string;
  category: string;
  kind: string;
  currency: string;
  amount: number;
  paidBy: Person;
  philipShare: number;
  tripId: number | null;
  source: string;
}

export function ExpenseList({
  expenses,
  defaultShare,
  trips,
}: {
  expenses: ExpenseItem[];
  defaultShare: number;
  trips: { id: number; name: string }[];
}) {
  const [editing, setEditing] = useState<number | null>(null);
  return (
    <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white">
      {expenses.map((e) =>
        editing === e.id ? (
          <li key={e.id} className="p-4">
            <EditExpense expense={e} defaultShare={defaultShare} trips={trips} onClose={() => setEditing(null)} />
          </li>
        ) : (
          <li key={e.id}>
            <button className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left" onClick={() => setEditing(e.id)}>
              <span className="min-w-0">
                <span className="block truncate font-medium">{e.description}</span>
                <span className="text-xs text-stone-500">
                  {e.date.slice(8)}/{e.date.slice(5, 7)} · {e.category} · {e.paidBy}
                  {e.philipShare !== defaultShare && <> · split {Math.round(e.philipShare * 100)}/{100 - Math.round(e.philipShare * 100)}</>}
                </span>
              </span>
              <span className="shrink-0 tabular-nums font-semibold">{formatMoney(e.amount, e.currency)}</span>
            </button>
          </li>
        ),
      )}
    </ul>
  );
}

function EditExpense({
  expense,
  defaultShare,
  trips,
  onClose,
}: {
  expense: ExpenseItem;
  defaultShare: number;
  trips: { id: number; name: string }[];
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<ExpenseDraft>({
    key: String(expense.id),
    date: expense.date,
    description: expense.description,
    category: expense.category,
    kind: expense.kind as ExpenseDraft["kind"],
    currency: expense.currency,
    amount: expense.amount.toFixed(2),
    paidBy: expense.paidBy,
    philipShare: expense.philipShare,
    tripId: expense.tripId,
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const source = expense.source as "manual" | "scan" | "fixed";
  return (
    <div>
      <ExpenseEditor draft={draft} onChange={setDraft} defaultShare={defaultShare} trips={trips} />
      {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
      <div className="mt-4 flex items-center gap-2">
        <button
          className="btn-primary"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await updateExpense(expense.id, draftToInput(draft, source));
              if (r.ok) onClose();
              else setError(r.error);
            })
          }
        >
          Save
        </button>
        <button className="btn-secondary" onClick={onClose}>
          Cancel
        </button>
        <button
          className="btn-danger ml-auto"
          disabled={pending}
          onClick={() => {
            if (!confirm(`Delete “${expense.description}”?`)) return;
            start(async () => {
              const r = await deleteExpense(expense.id);
              if (!r.ok) setError(r.error);
            });
          }}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
