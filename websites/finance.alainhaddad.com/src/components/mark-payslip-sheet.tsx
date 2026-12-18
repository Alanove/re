"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { markPayslipReceivedAction } from "@/app/actions/savings";
import { MoneyPlaceSelect, type MoneyPlaceOption } from "@/components/money-place-select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { convertMinor, roundMinorToWholeMajor } from "@/lib/fx";
import { formatMoney } from "@/lib/money";
import {
  companyMatchFromSrsp,
  lineAmount,
  netPaid,
  type AmountLine,
} from "@/lib/payslip";
import { formatMonthName } from "@/lib/utils";

type Line = {
  code: string;
  label: string;
  section: string;
  amount: string;
  startMonth: string | null;
  endMonth: string | null;
  active: boolean;
};

function stripAmount(value: string): string {
  return String(value).replace(/,/g, "").trim();
}

function formatAmountInput(value: string): string {
  const raw = stripAmount(value);
  if (!raw) return "";
  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [intPart, fracPart] = unsigned.split(".");
  if (!/^\d*$/.test(intPart ?? "") || (fracPart !== undefined && !/^\d*$/.test(fracPart))) {
    return value;
  }
  const intFormatted = (intPart || "0").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const withFrac = fracPart !== undefined ? `${intFormatted}.${fracPart}` : intFormatted;
  return negative ? `-${withFrac}` : withFrac;
}

export function MarkPayslipSheet({
  templateId,
  month,
  salaryCurrency,
  booksCurrency,
  fxRate,
  srspBps,
  companyBps,
  lines,
  places = [],
  defaultPlaceId,
  defaultOpen = false,
  hideTrigger = false,
  onOpenChange,
}: {
  templateId: string;
  month: string;
  salaryCurrency: string;
  booksCurrency: string;
  fxRate: string | null;
  srspBps: number;
  companyBps: number;
  lines: Line[];
  places?: MoneyPlaceOption[];
  defaultPlaceId?: string;
  defaultOpen?: boolean;
  hideTrigger?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  function changeOpen(next: boolean) {
    setOpen(next);
    onOpenChange?.(next);
  }
  const [coveredMonth, setCoveredMonth] = useState(month);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(lines.map((line) => [line.code, formatAmountInput(line.amount)]))
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const preview = useMemo(() => {
    const amountLines: AmountLine[] = lines.map((line) => ({
      section: line.section,
      code: line.code,
      amount: BigInt(Math.round(Number(stripAmount(values[line.code] ?? "0")) * 100) || 0),
      startMonth: line.startMonth,
      endMonth: line.endMonth,
      active: line.active,
    }));
    const net = netPaid(amountLines, coveredMonth);
    const srsp = lineAmount(amountLines, "SRSP", coveredMonth);
    const company = companyMatchFromSrsp(srsp, companyBps, srspBps);
    const toBooks = (salaryMinor: bigint) => {
      if (salaryCurrency.toUpperCase() === booksCurrency.toUpperCase()) {
        return Number(salaryMinor);
      }
      if (!fxRate) return 0;
      try {
        return roundMinorToWholeMajor(
          convertMinor(salaryMinor, salaryCurrency, booksCurrency, [
            { fromCurrency: salaryCurrency, toCurrency: booksCurrency, rate: fxRate },
          ])
        );
      } catch {
        return 0;
      }
    };
    return {
      net,
      books: toBooks(net),
      srspBooks: toBooks(srsp),
      companyBooks: toBooks(company),
    };
  }, [values, lines, coveredMonth, salaryCurrency, booksCurrency, fxRate, srspBps, companyBps]);

  const sections = [
    { id: "GROSS", title: "Gross" },
    { id: "DEDUCTION", title: "Deductions" },
    { id: "ADDITION", title: "Additions" },
  ] as const;

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      {hideTrigger ? null : (
        <DialogTrigger asChild>
          <Button>Mark salary received</Button>
        </DialogTrigger>
      )}
      <DialogContent className="flex max-h-[92vh] flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle>Mark payslip received</DialogTitle>
          <DialogDescription>
            Amounts are in {salaryCurrency}. This salary covers {formatMonthName(coveredMonth)}.
            Change the month if it is for a different one.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex min-h-0 flex-1 flex-col gap-4"
          action={(formData) => {
            for (const [code, value] of Object.entries(values)) {
              formData.set(`line_${code}`, stripAmount(value));
            }
            setError(null);
            startTransition(async () => {
              const result = await markPayslipReceivedAction(formData);
              if (!result.ok) {
                setError(result.error);
                return;
              }
              setOpen(false);
              onOpenChange?.(false);
              router.refresh();
            });
          }}
        >
          <input type="hidden" name="templateId" value={templateId} />
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          <div className="space-y-1">
            <Label htmlFor="payslip-month">Salary covers</Label>
            <Input
              id="payslip-month"
              name="month"
              type="month"
              value={coveredMonth}
              onChange={(event) => setCoveredMonth(event.target.value)}
              required
            />
          </div>
          {places.length > 0 ? (
            <MoneyPlaceSelect
              places={places}
              defaultPlaceId={defaultPlaceId}
              currency={booksCurrency}
              label="Deposit into"
            />
          ) : null}
          {sections.map((section) => {
            const sectionLines = lines.filter((line) => line.section === section.id);
            if (sectionLines.length === 0) return null;
            return (
            <div key={section.id} className="space-y-2 rounded-2xl border border-line bg-card p-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">
                {section.title}
              </h3>
              {sectionLines.map((line) => (
                  <div key={line.code} className="space-y-1">
                    <Label htmlFor={`line_${line.code}`}>
                      {line.label} ({salaryCurrency})
                    </Label>
                    <Input
                      id={`line_${line.code}`}
                      name={`line_${line.code}`}
                      inputMode="decimal"
                      value={values[line.code] ?? ""}
                      onChange={(event) =>
                        setValues((prev) => ({ ...prev, [line.code]: event.target.value }))
                      }
                      onBlur={() =>
                        setValues((prev) => ({
                          ...prev,
                          [line.code]: formatAmountInput(prev[line.code] ?? ""),
                        }))
                      }
                    />
                  </div>
                ))}
            </div>
            );
          })}
          <div className="rounded-2xl border border-line bg-card p-3 text-sm space-y-1">
            <p>
              Net:{" "}
              <span className="tabular font-semibold">
                {formatMoney(Number(preview.net), salaryCurrency)}
              </span>
            </p>
            <p className="text-muted">
              ≈ {formatMoney(preview.books, booksCurrency)} ({booksCurrency}
              {fxRate ? ` @ ${Number(fxRate).toLocaleString("en-US")}` : ""})
            </p>
            <p className="text-muted">
              SRSP ≈ {formatMoney(preview.srspBooks, booksCurrency)} · company match ≈{" "}
              {formatMoney(preview.companyBooks, booksCurrency)}
            </p>
          </div>
          </div>
          {error && <p className="text-sm text-short-text">{error}</p>}
          <Button type="submit" className="w-full shrink-0" disabled={pending}>
            {pending ? "Saving…" : "Confirm received"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
