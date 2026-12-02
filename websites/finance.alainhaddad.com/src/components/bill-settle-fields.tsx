"use client";

import { useState } from "react";
import { MoneyPlaceSelect, type MoneyPlaceOption } from "@/components/money-place-select";
import { Button } from "@/components/ui/button";
import { markBillPaidAction } from "@/app/actions/plan";
import type { BillSettleMode } from "@/lib/bills";
import { formatMoney } from "@/lib/money";

const MODE_COPY: Record<BillSettleMode, { title: string; hint: string }> = {
  charge: {
    title: "Take from an account",
    hint: "Shows in Activity and comes off the account you pick.",
  },
  paid: {
    title: "Mark as paid",
    hint: "Nothing is recorded and no account changes. Use it when it is already accounted for.",
  },
  dismiss: {
    title: "Dismiss this month",
    hint: "Skip it. Nothing is recorded and no account changes.",
  },
};

const MODES: BillSettleMode[] = ["charge", "paid", "dismiss"];

export function billSettleSubmitLabel(
  mode: BillSettleMode,
  amountMinor: number,
  currency: string
): string {
  if (mode === "paid") return "Mark as paid";
  if (mode === "dismiss") return "Dismiss this month";
  return `Confirm payment (${formatMoney(amountMinor, currency)})`;
}

/** Radio choice plus the account picker, shown only when money is taken from an account. */
export function BillSettleFields({
  mode,
  onModeChange,
  places,
  defaultPlaceId,
  currency,
  idPrefix,
}: {
  mode: BillSettleMode;
  onModeChange: (mode: BillSettleMode) => void;
  places: MoneyPlaceOption[];
  defaultPlaceId?: string;
  currency: string;
  idPrefix: string;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="sr-only">What should happen to this bill</legend>
      {MODES.map((value) => (
        <label
          key={value}
          htmlFor={`${idPrefix}-${value}`}
          className="flex cursor-pointer items-start gap-3 rounded-xl border border-line px-3 py-2 has-[:checked]:border-ink"
        >
          <input
            id={`${idPrefix}-${value}`}
            type="radio"
            name="settleMode"
            value={value}
            checked={mode === value}
            onChange={() => onModeChange(value)}
            className="mt-1 h-4 w-4 accent-current"
          />
          <span className="block">
            <span className="block text-sm font-medium text-ink">{MODE_COPY[value].title}</span>
            <span className="block text-xs text-muted">{MODE_COPY[value].hint}</span>
          </span>
        </label>
      ))}
      {mode === "charge" && places.length > 0 && (
        <MoneyPlaceSelect
          places={places}
          defaultPlaceId={defaultPlaceId}
          currency={currency}
          label="Pay from account"
        />
      )}
    </fieldset>
  );
}

/** Self-contained form for the Bills page. */
export function BillSettleForm({
  billId,
  month,
  amountMinor,
  places,
  defaultPlaceId,
  currency,
}: {
  billId: string;
  month: string;
  amountMinor: number;
  places: MoneyPlaceOption[];
  defaultPlaceId?: string;
  currency: string;
}) {
  const [mode, setMode] = useState<BillSettleMode>("charge");

  return (
    <form action={markBillPaidAction} className="space-y-3">
      <input type="hidden" name="billId" value={billId} />
      <input type="hidden" name="month" value={month} />
      <BillSettleFields
        mode={mode}
        onModeChange={setMode}
        places={places}
        defaultPlaceId={defaultPlaceId}
        currency={currency}
        idPrefix={`settle-${billId}`}
      />
      <Button size="sm" type="submit" variant={mode === "dismiss" ? "secondary" : "default"}>
        {billSettleSubmitLabel(mode, amountMinor, currency)}
      </Button>
    </form>
  );
}
