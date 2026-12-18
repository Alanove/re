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
  const [openId, setOpenId] = useState<string | null>(null);
  const [month, setMonth] = useState(prompts[0]?.month ?? "");
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries((prompts[0]?.lines ?? []).map((line) => [line.code, major(line.amount)]))
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (prompts.length === 0) return null;
  const active = prompts.find((prompt) => `${prompt.templateId}-${prompt.month}` === openId) ?? null;

  function choose(prompt: PayslipPromptView) {
    const id = `${prompt.templateId}-${prompt.month}`;
    if (openId === id) {
      setOpenId(null);
      setError(null);
      return;
    }
    setOpenId(id);
    setMonth(prompt.month);
    setValues(Object.fromEntries(prompt.lines.map((line) => [line.code, major(line.amount)])));
    setError(null);
  }

  return (
    <section className="salary-card">
      <style>{`
        .salary-card {
          width: min(100% - 2rem, 28rem);
          margin: 0 auto 1.25rem;
          background: #fff;
          border: 1px solid #e2e5eb;
          border-radius: 1.25rem;
          padding: 1.1rem 1.15rem 1.2rem;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
        }
        .salary-card h2 {
          margin: 0;
          font-size: 1.05rem;
        }
        .salary-card .salary-lead {
          margin: 0.35rem 0 0;
          color: #525866;
          font-size: 0.9rem;
        }
        .salary-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          margin-top: 0.85rem;
          padding-top: 0.85rem;
          border-top: 1px solid #e2e5eb;
        }
        .salary-row p {
          margin: 0;
          font-weight: 650;
        }
        .salary-row span {
          display: block;
          margin-top: 0.15rem;
          color: #525866;
          font-size: 0.85rem;
          font-weight: 450;
        }
        .salary-go {
          appearance: none;
          flex: 0 0 auto;
          border: 0;
          border-radius: 0.65rem;
          min-height: 36px;
          padding: 0.35rem 0.8rem;
          font: inherit;
          font-size: 0.875rem;
          font-weight: 650;
          background: #0f6b4c;
          color: #fff;
        }
        .salary-go[aria-pressed="true"] {
          background: #fff;
          color: #0f172a;
          box-shadow: inset 0 0 0 1px #e2e5eb;
        }
        .salary-form {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          margin-top: 0.9rem;
        }
        .salary-form .ff-field {
          margin-bottom: 0;
        }
      `}</style>
      <h2>Salary to record</h2>
      <p className="salary-lead">Mark the month received and adjust the amounts if this payslip differs.</p>
      {prompts.map((prompt) => {
        const id = `${prompt.templateId}-${prompt.month}`;
        const selected = openId === id;
        return (
          <div key={id} className="salary-row">
            <p>
              {prompt.name}
              <span>
                {prompt.month} · {prompt.salaryCurrency}
              </span>
            </p>
            <button
              type="button"
              className="salary-go"
              aria-pressed={selected}
              onClick={() => choose(prompt)}
            >
              {selected ? "Close" : "Mark received"}
            </button>
          </div>
        );
      })}
      {active ? (
        <form
          className="salary-form"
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
