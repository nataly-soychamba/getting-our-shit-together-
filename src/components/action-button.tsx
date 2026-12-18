"use client";

import { useState, useTransition, type ReactNode } from "react";
import type { ActionResult } from "@/app/actions";

/** Runs a server action on click, with optional confirmation and inline error. */
export function ActionButton({
  action,
  confirm,
  className = "btn-secondary",
  children,
  onDone,
}: {
  action: () => Promise<ActionResult>;
  confirm?: string;
  className?: string;
  children: ReactNode;
  onDone?: (r: ActionResult) => void;
}) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        className={className}
        disabled={pending}
        onClick={() => {
          if (confirm && !window.confirm(confirm)) return;
          start(async () => {
            const r = await action();
            setMessage(r.ok ? (r.message ? { ok: true, text: r.message } : null) : { ok: false, text: r.error });
            onDone?.(r);
          });
        }}
      >
        {pending ? "Working…" : children}
      </button>
      {message && <span className={`text-xs ${message.ok ? "text-brand-700" : "text-red-600"}`}>{message.text}</span>}
    </span>
  );
}
