"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { addExpenses } from "@/app/actions";
import { formatMoney } from "@/lib/constants";
import type { Person } from "@/lib/ledger";
import { draftToInput, ExpenseEditor, parseAmount, type ExpenseDraft } from "./expense-editor";
import { PersonPicker } from "./split-picker";

interface Props {
  today: string;
  defaultShare: number;
  trips: { id: number; name: string }[];
}

let counter = 0;
const newKey = () => `d${Date.now()}-${counter++}`;

function makeDraft(today: string, defaultShare: number, paidBy: Person): ExpenseDraft {
  return {
    key: newKey(),
    date: today,
    description: "",
    category: "Groceries",
    kind: "variable",
    currency: "BRL",
    amount: "",
    paidBy,
    philipShare: defaultShare,
    tripId: null,
  };
}

export function AddExpenses({ today, defaultShare, trips }: Props) {
  const router = useRouter();
  const [me, setMe] = useState<Person>("Nataly");
  const [drafts, setDrafts] = useState<ExpenseDraft[]>(() => [makeDraft(today, defaultShare, "Nataly")]);
  const [open, setOpen] = useState<string | null>(() => drafts[0]?.key ?? null);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    const saved = localStorage.getItem("gost:me");
    if (saved === "Philip" || saved === "Nataly") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read device preference once on mount
      setMe(saved);
      setDrafts((ds) => ds.map((d) => (d.description || d.amount ? d : { ...d, paidBy: saved })));
    }
  }, []);

  function chooseMe(p: Person) {
    setMe(p);
    localStorage.setItem("gost:me", p);
    setDrafts((ds) => ds.map((d) => ({ ...d, paidBy: p })));
  }

  const blank = () => makeDraft(today, defaultShare, me);

  function save() {
    setError(null);
    const bad = drafts.findIndex((d) => !d.description.trim() || !(parseAmount(d.amount)! > 0));
    if (bad >= 0) {
      setOpen(drafts[bad].key);
      setError(`Expense ${bad + 1} needs a description and an amount.`);
      return;
    }
    startSaving(async () => {
      const r = await addExpenses(drafts.map((d) => draftToInput(d, "manual")));
      if (!r.ok) {
        setError(r.error);
        return;
      }
      const month = drafts[0].date.slice(0, 7);
      setDrafts([]);
      router.push(`/months/${month}?saved=${encodeURIComponent(r.message ?? "Saved")}`);
    });
  }

  return (
    <div className="space-y-4">
      <div className="card flex items-center justify-between gap-3">
        <span className="text-sm text-stone-600">Who&apos;s adding?</span>
        <PersonPicker value={me} onChange={chooseMe} />
      </div>

      <p className="rounded-xl bg-stone-100 p-3 text-xs text-stone-600">
        Have screenshots or receipts? Send them to Claude in the chat and it will add them for you.
      </p>

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {drafts.map((d, i) => {
        const amount = parseAmount(d.amount);
        const isOpen = open === d.key;
        return (
          <div key={d.key} className="card">
            <button type="button" className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setOpen(isOpen ? null : d.key)}>
              <span className="min-w-0">
                <span className="block truncate font-medium">{d.description || `Expense ${i + 1}`}</span>
                <span className="text-xs text-stone-500">
                  {d.date} · {d.category} · paid by {d.paidBy}
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{amount ? formatMoney(amount, d.currency) : "—"}</span>
            </button>
            {isOpen && (
              <div className="mt-4 border-t border-stone-100 pt-4">
                <ExpenseEditor
                  draft={d}
                  onChange={(nd) => setDrafts((ds) => ds.map((x) => (x.key === d.key ? nd : x)))}
                  defaultShare={defaultShare}
                  trips={trips}
                />
                <button className="btn-danger mt-3 px-0" onClick={() => setDrafts((ds) => ds.filter((x) => x.key !== d.key))}>
                  Remove
                </button>
              </div>
            )}
          </div>
        );
      })}

      <button
        className="btn-secondary w-full"
        onClick={() => {
          const d = blank();
          setDrafts((ds) => [...ds, d]);
          setOpen(d.key);
        }}
      >
        + Add another
      </button>

      {drafts.length > 0 && (
        <div>
          <button className="btn-primary w-full py-4 text-base shadow-lg" disabled={saving} onClick={save}>
            {saving ? "Saving…" : `Save ${drafts.length} expense${drafts.length === 1 ? "" : "s"}`}
          </button>
        </div>
      )}
    </div>
  );
}
