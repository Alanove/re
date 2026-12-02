"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileText, MessageCircle } from "lucide-react";
import { recordInvoicePaymentAction } from "@/app/actions/work";
import { MoneyPlaceSelect, type MoneyPlaceOption } from "@/components/money-place-select";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney, fromMinorUnits, toMinorUnits } from "@/lib/money";
import { todayIsoDate } from "@/lib/utils";
import { whatsappReceiptUrl } from "@/lib/whatsapp";

export type SettleableInvoice = {
  id: string;
  number: string;
  customerName: string;
  customerPhone: string;
  totalMinor: number;
  remainderMinor: number;
};

export function SettleInvoiceDialog({
  invoice,
  open,
  onOpenChange,
  moneyPlaces,
  defaultPlaceId,
  currency,
}: {
  invoice: SettleableInvoice | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  moneyPlaces: MoneyPlaceOption[];
  defaultPlaceId?: string;
  currency: string;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayIsoDate());
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [savedReceipt, setSavedReceipt] = useState<{
    paymentId: string;
    paidMinor: number;
    stillToPayMinor: number;
    invoiceNumber: string;
    customerName: string;
    customerPhone: string;
    totalMinor: number;
  } | null>(null);

  useEffect(() => {
    if (open && invoice) {
      setAmount(fromMinorUnits(invoice.remainderMinor).toFixed(2));
      setDate(todayIsoDate());
      setError(null);
      setSavedReceipt(null);
    }
  }, [open, invoice]);

  const parsedMinor = useMemo(() => {
    try {
      return amount ? toMinorUnits(amount) : 0;
    } catch {
      return 0;
    }
  }, [amount]);

  const afterMinor = invoice ? Math.max(0, invoice.remainderMinor - parsedMinor) : 0;

  if (!invoice && !savedReceipt) return null;

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!invoice) return;
    setError(null);
    const formData = new FormData(event.currentTarget);
    const paidMinor = parsedMinor;
    const snap = { ...invoice };

    startTransition(async () => {
      const result = await recordInvoicePaymentAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
      if (result.id) {
        setSavedReceipt({
          paymentId: result.id,
          paidMinor,
          stillToPayMinor: Math.max(0, snap.remainderMinor - paidMinor),
          invoiceNumber: snap.number,
          customerName: snap.customerName,
          customerPhone: snap.customerPhone,
          totalMinor: snap.totalMinor,
        });
      } else {
        onOpenChange(false);
      }
    });
  }

  const receiptWa = savedReceipt
    ? whatsappReceiptUrl({
        phone: savedReceipt.customerPhone,
        customerName: savedReceipt.customerName,
        invoiceNumber: savedReceipt.invoiceNumber,
        paidMinor: savedReceipt.paidMinor,
        totalMinor: savedReceipt.totalMinor,
        stillToPayMinor: savedReceipt.stillToPayMinor,
        currency,
        summary:
          savedReceipt.stillToPayMinor > 0
            ? `Paid ${formatMoney(savedReceipt.paidMinor, currency)} · still to pay ${formatMoney(savedReceipt.stillToPayMinor, currency)}`
            : `Settled in full (${formatMoney(savedReceipt.totalMinor, currency)})`,
      })
    : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {savedReceipt ? (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-ok-text" />
                Payment recorded
              </DialogTitle>
              <DialogDescription>
                {savedReceipt.invoiceNumber} · {savedReceipt.customerName} —{" "}
                {formatMoney(savedReceipt.paidMinor, currency)} received
                {savedReceipt.stillToPayMinor > 0
                  ? ` (${formatMoney(savedReceipt.stillToPayMinor, currency)} left)`
                  : " · Settled in full"}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2.5">
              {receiptWa ? (
                <Button asChild className="w-full">
                  <a href={receiptWa} target="_blank" rel="noreferrer">
                    <MessageCircle className="h-4 w-4" />
                    Send receipt on WhatsApp
                  </a>
                </Button>
              ) : null}
              <Button asChild variant="secondary" className="w-full">
                <a
                  href={`/work/payments/${savedReceipt.paymentId}/receipt`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <FileText className="h-4 w-4" />
                  Open Receipt PDF
                </a>
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => onOpenChange(false)}
              >
                Done
              </Button>
            </div>
          </>
        ) : invoice ? (
          <>
            <DialogHeader>
              <DialogTitle>Settle {invoice.number}</DialogTitle>
              <DialogDescription>
                {invoice.customerName} · Still owed{" "}
                <span className="font-semibold text-ink">
                  {formatMoney(invoice.remainderMinor, currency)}
                </span>
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={onSubmit} className="space-y-4">
              <input type="hidden" name="invoiceId" value={invoice.id} />
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="settle-amount">Amount received</Label>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      className="rounded-full border border-line bg-card px-2.5 py-0.5 text-xs font-medium text-ink hover:bg-surface"
                      onClick={() =>
                        setAmount(fromMinorUnits(invoice.remainderMinor).toFixed(2))
                      }
                    >
                      Full
                    </button>
                    <button
                      type="button"
                      className="rounded-full border border-line bg-card px-2.5 py-0.5 text-xs font-medium text-muted hover:text-ink"
                      onClick={() =>
                        setAmount(
                          fromMinorUnits(Math.round(invoice.remainderMinor / 2)).toFixed(2)
                        )
                      }
                    >
                      50%
                    </button>
                  </div>
                </div>
                <Input
                  id="settle-amount"
                  name="amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                  autoFocus
                />
                {parsedMinor > 0 && parsedMinor <= invoice.remainderMinor ? (
                  <p className="text-xs text-muted">
                    {afterMinor === 0
                      ? "This settles the invoice in full."
                      : `Remaining after this payment: ${formatMoney(afterMinor, currency)}`}
                  </p>
                ) : null}
              </div>

              {moneyPlaces.length > 0 && (
                <MoneyPlaceSelect
                  places={moneyPlaces}
                  defaultPlaceId={defaultPlaceId}
                  currency={currency}
                  label="Deposit into account"
                />
              )}

              <div className="space-y-1">
                <Label htmlFor="settle-date">Payment date</Label>
                <Input
                  id="settle-date"
                  name="date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                />
              </div>

              {error ? <p className="text-sm text-short-text">{error}</p> : null}

              <Button type="submit" className="w-full" disabled={pending}>
                {pending
                  ? "Recording…"
                  : afterMinor === 0 && parsedMinor > 0
                    ? `Mark paid (${formatMoney(parsedMinor, currency)})`
                    : "Record payment"}
              </Button>
            </form>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
