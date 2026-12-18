"use client";

import { useState, useTransition } from "react";
import { deleteFixedTemplate, saveFixedTemplate, saveSettings } from "@/app/actions";
import { CATEGORIES, CURRENCIES, formatMoney } from "@/lib/constants";
import type { Person } from "@/lib/ledger";
import { parseAmount } from "./expense-editor";
import { Chip, PersonPicker, SplitPicker } from "./split-picker";

export function GeneralSettings(props: { philipShare: number; ledgerStartMonth: string; openingBalanceUsd: number }) {
  const [percent, setPercent] = useState(String(Math.round(props.philipShare * 10000) / 100));
  const [start, setStart] = useState(props.ledgerStartMonth);
  const [direction, setDirection] = useState<"nataly" | "philip">(props.openingBalanceUsd >= 0 ? "nataly" : "philip");
  const [opening, setOpening] = useState(Math.abs(props.openingBalanceUsd).toFixed(2));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, run] = useTransition();
  const p = parseAmount(percent) ?? 0;
  return (
    <div className="card space-y-4">
      <div>
        <label className="label">Philip&apos;s share of shared expenses (%)</label>
        <input className="field" inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value)} />
        <p className="mt-1 text-xs text-stone-500">
          Philip {p}% · Nataly {Math.round((100 - p) * 100) / 100}%. Based on your salaries. Changing it only affects new expenses and plans.
        </p>
      </div>
      <div>
        <label className="label">Opening balance (from the spreadsheet)</label>
        <div className="mb-2 flex flex-wrap gap-1.5">
          <Chip active={direction === "nataly"} onClick={() => setDirection("nataly")}>Nataly owes Philip</Chip>
          <Chip active={direction === "philip"} onClick={() => setDirection("philip")}>Philip owes Nataly</Chip>
        </div>
        <input className="field" inputMode="decimal" value={opening} onChange={(e) => setOpening(e.target.value)} />
      </div>
      <div>
        <label className="label">First statement tracked in the app</label>
        <input type="month" className="field" value={start} onChange={(e) => setStart(e.target.value)} />
        <p className="mt-1 text-xs text-stone-500">Everything before this month is in the opening balance.</p>
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-brand-700" : "text-red-600"}`}>{msg.text}</p>}
      <button
        className="btn-primary"
        disabled={pending}
        onClick={() =>
          run(async () => {
            const amount = parseAmount(opening) ?? 0;
            const r = await saveSettings({
              philipShare: p / 100,
              ledgerStartMonth: start,
              openingBalanceUsd: direction === "nataly" ? amount : -amount,
            });
            setMsg(r.ok ? { ok: true, text: r.message ?? "Saved" } : { ok: false, text: r.error });
          })
        }
      >
        Save settings
      </button>
    </div>
  );
}

interface Template {
  id: number;
  description: string;
  category: string;
  currency: string;
  amount: number;
  paidBy: Person;
  philipShare: number;
  active: boolean;
}

export function FixedTemplates({ templates, defaultShare }: { templates: Template[]; defaultShare: number }) {
  const [editing, setEditing] = useState<number | "new" | null>(null);
  return (
    <div className="space-y-2">
      <ul className="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white">
        {templates.map((t) =>
          editing === t.id ? (
            <li key={t.id} className="p-4">
              <TemplateEditor template={t} defaultShare={defaultShare} onClose={() => setEditing(null)} />
            </li>
          ) : (
            <li key={t.id}>
              <button className={`flex w-full items-center justify-between px-4 py-3 text-left ${t.active ? "" : "opacity-50"}`} onClick={() => setEditing(t.id)}>
                <span>
                  <span className="block font-medium">{t.description}</span>
                  <span className="text-xs text-stone-500">
                    {t.paidBy} · {t.category}
                    {!t.active && " · paused"}
                  </span>
                </span>
                <span className="tabular-nums">{formatMoney(t.amount, t.currency)}</span>
              </button>
            </li>
          ),
        )}
      </ul>
      {editing === "new" ? (
        <div className="card">
          <TemplateEditor defaultShare={defaultShare} onClose={() => setEditing(null)} />
        </div>
      ) : (
        <button className="btn-secondary w-full" onClick={() => setEditing("new")}>+ Add fixed expense</button>
      )}
    </div>
  );
}

function TemplateEditor({ template, defaultShare, onClose }: { template?: Template; defaultShare: number; onClose: () => void }) {
  const [description, setDescription] = useState(template?.description ?? "");
  const [category, setCategory] = useState(template?.category ?? "Utilities");
  const [currency, setCurrency] = useState(template?.currency ?? "BRL");
  const [amount, setAmount] = useState(template ? template.amount.toFixed(2) : "");
  const [paidBy, setPaidBy] = useState<Person>(template?.paidBy ?? "Philip");
  const [share, setShare] = useState(template?.philipShare ?? defaultShare);
  const [active, setActive] = useState(template?.active ?? true);
  const [error, setError] = useState<string | null>(null);
  const [pending, run] = useTransition();
  return (
    <div className="space-y-3">
      <input className="field" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Rent" />
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <input className="field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" />
        <select className="field" value={currency} onChange={(e) => setCurrency(e.target.value)}>
          {CURRENCIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <select className="field" value={category} onChange={(e) => setCategory(e.target.value)}>
        {CATEGORIES.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <PersonPicker value={paidBy} onChange={setPaidBy} />
      <SplitPicker value={share} onChange={setShare} defaultShare={defaultShare} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Add it every month
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button
          className="btn-primary"
          disabled={pending}
          onClick={() =>
            run(async () => {
              const r = await saveFixedTemplate(template?.id ?? null, {
                description,
                category,
                currency,
                amount: parseAmount(amount) ?? 0,
                paidBy,
                philipShare: share,
                active,
              });
              if (r.ok) onClose();
              else setError(r.error);
            })
          }
        >
          Save
        </button>
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        {template && (
          <button
            className="btn-danger ml-auto"
            disabled={pending}
            onClick={() => {
              if (!confirm(`Remove “${template.description}”?`)) return;
              run(async () => {
                const r = await deleteFixedTemplate(template.id);
                if (r.ok) onClose();
                else setError(r.error);
              });
            }}
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}
