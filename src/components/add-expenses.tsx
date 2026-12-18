"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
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

/** Shrink photos before upload: phones produce 4–12 MB images. */
async function resizeImage(file: File, maxSide = 1800): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process image"))), "image/jpeg", 0.85),
  );
}

export function AddExpenses({ today, defaultShare, trips }: Props) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [me, setMe] = useState<Person>("Nataly");
  const [drafts, setDrafts] = useState<ExpenseDraft[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [hint, setHint] = useState("");
  const [scanning, setScanning] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  useEffect(() => {
    const saved = localStorage.getItem("gost:me");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read device preference once on mount
    if (saved === "Philip" || saved === "Nataly") setMe(saved);
  }, []);

  function chooseMe(p: Person) {
    setMe(p);
    localStorage.setItem("gost:me", p);
    setDrafts((ds) => ds.map((d) => ({ ...d, paidBy: p })));
  }

  const blank = (): ExpenseDraft => ({
    key: newKey(),
    date: today,
    description: "",
    category: "Groceries",
    kind: "variable",
    currency: "BRL",
    amount: "",
    paidBy: me,
    philipShare: defaultShare,
    tripId: null,
  });

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setNote(null);
    setScanning(true);
    try {
      const form = new FormData();
      for (const f of Array.from(files).slice(0, 5)) form.append("images", await resizeImage(f), "receipt.jpg");
      if (hint.trim()) form.append("hint", hint.trim());
      const res = await fetch("/api/scan", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Scan failed");
      const scanned: ExpenseDraft[] = data.expenses.map(
        (x: { date: string; description: string; amount: number; currency: string; category: string; kind: ExpenseDraft["kind"] }) => ({
          ...blank(),
          key: newKey(),
          date: /^\d{4}-\d{2}-\d{2}$/.test(x.date) ? x.date : today,
          description: x.description,
          amount: x.amount.toFixed(2),
          currency: x.currency.toUpperCase(),
          category: x.category,
          kind: x.kind,
        }),
      );
      if (scanned.length === 0) setError("I couldn't find any expense in that image. You can add it by hand.");
      setDrafts((ds) => [...ds, ...scanned]);
      if (scanned.length === 1) setOpen(scanned[0].key);
      if (data.note) setNote(data.note);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Scan failed");
    } finally {
      setScanning(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function save() {
    setError(null);
    const bad = drafts.findIndex((d) => !d.description.trim() || !(parseAmount(d.amount)! > 0));
    if (bad >= 0) {
      setOpen(drafts[bad].key);
      setError(`Expense ${bad + 1} needs a description and an amount.`);
      return;
    }
    startSaving(async () => {
      const r = await addExpenses(drafts.map((d) => draftToInput(d, "scan")));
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

      <div className="card space-y-3">
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => onFiles(e.target.files)}
        />
        <button className="btn-primary w-full py-4 text-base" disabled={scanning} onClick={() => fileInput.current?.click()}>
          {scanning ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              Reading receipt…
            </>
          ) : (
            <>📷 Photo or screenshot of a receipt</>
          )}
        </button>
        <input
          className="field text-sm"
          value={hint}
          onChange={(e) => setHint(e.target.value)}
          placeholder="Optional note for the reader, e.g. “only the iFood ones”"
        />
        <p className="text-xs text-stone-500">
          Receipts, Nubank/card screenshots or iFood orders. Up to 5 images at once. Nothing is saved until you
          check and tap Save.
        </p>
      </div>

      {note && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">⚠️ {note}</p>}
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
        + Add by hand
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
