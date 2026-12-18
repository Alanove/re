"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  markBillPaidResultAction,
  markLoanPaidResultAction,
  payCardCycleResultAction,
} from "@/app/actions/plan";
import {
  BillSettleFields,
  billSettleSubmitLabel,
} from "@/components/bill-settle-fields";
import { MoneyPlaceSelect, type MoneyPlaceOption } from "@/components/money-place-select";
import {
  SettleInvoiceDialog,
  type SettleableInvoice,
} from "@/components/settle-invoice-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { BillSettleMode } from "@/lib/bills";
import { formatMoney } from "@/lib/money";

export function HomeQuickPayButton({
  kind,
  id,
  month,
  title,
  amountMinor,
  places,
  defaultPlaceId,
  currency,
  buttonLabel = "Pay",
  open: openProp,
  onOpenChange,
  hideTrigger = false,
}: {
  kind: "bill" | "loan" | "card";
  id: string;
  month?: string;
  title: string;
  amountMinor: number;
  places: MoneyPlaceOption[];
  defaultPlaceId?: string;
  currency: string;
  buttonLabel?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const router = useRouter();
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const open = openProp ?? uncontrolledOpen;
  function setOpen(next: boolean) {
    onOpenChange?.(next);
    if (openProp === undefined) setUncontrolledOpen(next);
  }
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [billMode, setBillMode] = useState<BillSettleMode>("charge");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setError(null);
          setBillMode("charge");
        }
      }}
    >
      {hideTrigger ? null : (
        <DialogTrigger asChild>
          <Button size="sm" type="button">
            {buttonLabel}
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Pay {title}</DialogTitle>
          <DialogDescription>
            Amount:{" "}
            <span className="font-semibold text-ink">
              {formatMoney(amountMinor, currency)}
            </span>
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          action={(formData) => {
            setError(null);
            startTransition(async () => {
              const result =
                kind === "bill"
                  ? await markBillPaidResultAction(formData)
                  : kind === "loan"
                    ? await markLoanPaidResultAction(formData)
                    : await payCardCycleResultAction(formData);
              if (!result.ok) {
                setError(result.error);
                return;
              }
              setOpen(false);
              router.refresh();
            });
          }}
        >
          {kind === "bill" && (
            <>
              <input type="hidden" name="billId" value={id} />
              <input type="hidden" name="month" value={month ?? ""} />
            </>
          )}
          {kind === "loan" && (
            <>
              <input type="hidden" name="loanId" value={id} />
              <input type="hidden" name="month" value={month ?? ""} />
            </>
          )}
          {kind === "card" && <input type="hidden" name="cycleId" value={id} />}

          {kind === "bill" ? (
            <BillSettleFields
              mode={billMode}
              onModeChange={setBillMode}
              places={places}
              defaultPlaceId={defaultPlaceId}
              currency={currency}
              idPrefix={`home-settle-${id}`}
            />
          ) : (
            places.length > 0 && (
              <MoneyPlaceSelect
                places={places}
                defaultPlaceId={defaultPlaceId}
                currency={currency}
                label="Pay from account"
              />
            )
          )}

          {error && <p className="text-sm text-short-text">{error}</p>}

          <Button
            type="submit"
            className="w-full"
            variant={kind === "bill" && billMode === "dismiss" ? "secondary" : "default"}
            disabled={pending}
          >
            {pending
              ? kind === "bill" && billMode !== "charge"
                ? "Saving…"
                : "Paying…"
              : kind === "bill"
                ? billSettleSubmitLabel(billMode, amountMinor, currency)
                : `Confirm payment (${formatMoney(amountMinor, currency)})`}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function HomeSettleInvoiceButton({
  invoice,
  places,
  defaultPlaceId,
  currency,
}: {
  invoice: SettleableInvoice;
  places: MoneyPlaceOption[];
  defaultPlaceId?: string;
  currency: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button size="sm" type="button" onClick={() => setOpen(true)}>
        Settle
      </Button>
      <SettleInvoiceDialog
        invoice={invoice}
        open={open}
        onOpenChange={setOpen}
        moneyPlaces={places}
        defaultPlaceId={defaultPlaceId}
        currency={currency}
      />
    </>
  );
}
