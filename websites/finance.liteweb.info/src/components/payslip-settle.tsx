"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markPayslipFromSite } from "@/app/actions/payslip";
import type { PayslipPromptView } from "@/lib/payslip-home";

function major(amount: number): string {
  const value = amount / 100;
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export function PayslipSettle({ prompts }: { prompts: PayslipPromptView[] }) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(prompts[0] ? `${prompts[0].templateId}-${prompts[0].month}` : null);
  const [month, setMonth] = useState(prompts[0]?.month ?? "");
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries((prompts[0]?.lines ?? []).map((line) => [line.code, major(line.amount)]))
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (prompts.length === 0) return null;
  const active = prompts.find((prompt) => `${prompt.templateId}-${prompt.month}` === openId) ?? null;

  function choose(prompt: PayslipPromptView) {
    setOpenId(`${prompt.templateId}-${prompt.month}`);
    setMonth(prompt.month);
    setValues(Object.fromEntries(prompt.lines.map((line) => [line.code, major(line.amount)])));
    setError(null);
  }

  return (
    <section className="ff-card" style={{ marginTop: "1rem" }}>
      <h2 style={{ margin: "0 0 0.35rem", fontSize: "1.05rem" }}>Salary to record</h2>
      <p className="ff-muted">Mark the month received and adjust the amounts if this payslip differs.</p>
      <ul className="ff-list">
        {prompts.map((prompt) => {
          const id = `${prompt.templateId}-${prompt.month}`;
          return (
            <li key={id} style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem", alignItems: "center" }}>
              <span>
                {prompt.name} · {prompt.month}
                <span className="ff-muted"> {prompt.salaryCurrency}</span>
              </span>
              <button type="button" className="ff-btn" style={{ minHeight: 40 }} onClick={() => choose(prompt)}>
                {openId === id ? "Editing" : "Mark received"}
              </button>
            </li>
          );
        })}
      </ul>
      {active ? (
        <form
          className="ff-actions"
          style={{ marginTop: "1rem" }}
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            const lines = Object.fromEntries(active.lines.map((line) => [line.code, values[line.code] ?? ""]));
            startTransition(async () => {
              const result = await markPayslipFromSite({ templateId: active.templateId, month, lines });
              if (!result.ok) {
                setError(result.error);
                return;
              }
              setOpenId(null);
              router.refresh();
            });
          }}
        >
          <label className="ff-field">
            <span>Salary covers</span>
            <input type="month" required value={month} onChange={(event) => setMonth(event.target.value)} />
          </label>
          {active.lines.map((line) => (
            <label key={line.code} className="ff-field">
              <span>
                {line.section} · {line.label} ({active.salaryCurrency})
              </span>
              <input
                inputMode="decimal"
                value={values[line.code] ?? ""}
                onChange={(event) => setValues((prev) => ({ ...prev, [line.code]: event.target.value }))}
              />
            </label>
          ))}
          {error ? <p className="ff-error">{error}</p> : null}
          <button className="ff-btn" type="submit" disabled={pending}>
            {pending ? "Saving…" : "Confirm received"}
          </button>
        </form>
      ) : null}
    </section>
  );
}
