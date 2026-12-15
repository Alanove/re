"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { formatMoney, type PayslipPrompt } from "../home.js";
import type { BooksActionResult } from "../connectors.js";

const fieldClass = "h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink";

function stripAmount(value: string): string {
  return value.replace(/,/g, "").trim();
}

function majorFromMinor(amount: number): string {
  const major = amount / 100;
  return Number.isInteger(major) ? String(major) : major.toFixed(2);
}

function minorFromMajor(value: string): number {
  const number = Number(stripAmount(value));
  if (!Number.isFinite(number)) return 0;
  return Math.round(number * 100);
}

function inRange(month: string, startMonth?: string | null, endMonth?: string | null): boolean {
  if (startMonth && month < startMonth) return false;
  if (endMonth && month > endMonth) return false;
  return true;
}

export function MarkPayslipSheet({
  open,
  prompt,
  settleId,
  onClose,
  onSubmit,
}: {
  open: boolean;
  prompt: PayslipPrompt | null;
  settleId: string;
  onClose: () => void;
  onSubmit: (payload: string) => Promise<BooksActionResult>;
}) {
  const [month, setMonth] = useState(prompt?.month ?? "");
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries((prompt?.lines ?? []).map((line) => [line.code, majorFromMinor(line.amount)]))
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const net = useMemo(() => {
    if (!prompt) return 0;
    return prompt.lines.reduce((sum, line) => {
      if (line.active === false || !inRange(month, line.startMonth, line.endMonth)) return sum;
      const amount = minorFromMajor(values[line.code] ?? "0");
      if (line.section === "DEDUCTION") return sum - amount;
      if (line.section === "GROSS" || line.section === "ADDITION") return sum + amount;
      return sum;
    }, 0);
  }, [prompt, values, month]);

  if (!open || !prompt) return null;

  const sections = [
    { id: "GROSS", title: "Gross" },
    { id: "DEDUCTION", title: "Deductions" },
    { id: "ADDITION", title: "Additions" },
  ] as const;

  const draft = prompt;

  async function confirm() {
    setPending(true);
    setError(null);
    const fields: Record<string, string> = {
      id: settleId,
      templateId: draft.templateId,
      month,
    };
    for (const line of draft.lines) fields[`line_${line.code}`] = stripAmount(values[line.code] ?? "");
    try {
      const result = await onSubmit(JSON.stringify(fields));
      if (!result.ok) setError(result.error);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70]">
      <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ff-payslip-title"
        className="absolute inset-x-0 bottom-0 mx-auto max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-3xl"
      >
        <button
          type="button"
          className="absolute right-4 top-4 rounded-full p-1 text-muted hover:bg-card"
          onClick={onClose}
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>
        <div className="mb-4 pr-8">
          <h2 id="ff-payslip-title" className="text-lg font-semibold text-ink">
            Mark payslip received
          </h2>
          <p className="text-sm text-muted">Amounts are in {prompt.salaryCurrency}. Change the month if this salary covers a different one.</p>
        </div>
        <div className="space-y-4">
          <label className="block space-y-1" htmlFor="ff-payslip-month">
            <span className="text-sm font-medium text-ink">Salary covers</span>
            <input id="ff-payslip-month" type="month" required value={month} onChange={(event) => setMonth(event.target.value)} className={fieldClass} />
          </label>
          {sections.map((section) => (
            <div key={section.id} className="space-y-2">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">{section.title}</h3>
              {prompt.lines
                .filter((line) => line.section === section.id)
                .map((line) => (
                  <label key={line.code} className="block space-y-1" htmlFor={`ff-line-${line.code}`}>
                    <span className="text-sm font-medium text-ink">
                      {line.label} ({prompt.salaryCurrency})
                    </span>
                    <input
                      id={`ff-line-${line.code}`}
                      inputMode="decimal"
                      value={values[line.code] ?? ""}
                      onChange={(event) => setValues((prev) => ({ ...prev, [line.code]: event.target.value }))}
                      className={fieldClass}
                    />
                  </label>
                ))}
            </div>
          ))}
          <p className="rounded-2xl border border-line bg-card p-3 text-sm text-ink">
            Net: <span className="font-semibold">{formatMoney(net, prompt.salaryCurrency)}</span>
          </p>
          {error ? <p className="text-sm text-short-text">{error}</p> : null}
          <button
            type="button"
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-ink text-sm font-medium text-on-ink disabled:opacity-60"
            disabled={pending || !/^\d{4}-\d{2}$/.test(month)}
            onClick={() => void confirm()}
          >
            {pending ? "Saving…" : "Confirm received"}
          </button>
        </div>
      </div>
    </div>
  );
}
