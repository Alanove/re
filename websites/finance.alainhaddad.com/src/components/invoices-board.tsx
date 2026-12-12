"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BadgePercent,
  CheckCircle2,
  FileText,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  discountInvoiceRemainderAction,
  voidInvoiceAction,
} from "@/app/actions/work";
import { InvoiceBuilder } from "@/components/invoice-builder";
import type { MoneyPlaceOption } from "@/components/money-place-select";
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
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export type OpenInvoiceItem = {
  id: string;
  number: string;
  status: string;
  issueDate: string;
  dueDate: string;
  notes: string;
  recurrence: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  totalMinor: number;
  remainderMinor: number;
  overdue: boolean;
  whatsappUrl: string;
  lines: {
    id: string;
    description: string;
    categoryId: string | null;
    categoryName: string | null;
    quantity: number;
    unitAmount: number;
    discountAmount: number;
    totalMinor: number;
  }[];
  payments: {
    id: string;
    date: string;
    amount: number;
    isPartial: boolean;
    receiptWhatsappUrl: string | null;
  }[];
};

type StatusTab = "all" | "overdue" | "partial";

export function InvoicesBoard({
  openInvoices,
  customers,
  categories,
  moneyPlaces,
  defaultPlaceId,
  currency,
  initialCustomerId,
  initialDueDate,
  initialNotes,
  initialRecurrence,
  renewalId,
  initialLines,
  autoOpenCreate = false,
}: {
  openInvoices: OpenInvoiceItem[];
  customers: { id: string; name: string }[];
  categories: { id: string; name: string; defaultPrice: number }[];
  moneyPlaces: MoneyPlaceOption[];
  defaultPlaceId?: string;
  currency: string;
  initialCustomerId?: string;
  initialDueDate?: string;
  initialNotes?: string;
  initialRecurrence?: string;
  /** Pending renewal being re-issued from the Renewals page. */
  renewalId?: string;
  initialLines?: {
    description: string;
    categoryId: string | null;
    quantity: number;
    unitAmount: number;
    discountAmount: number;
  }[];
  autoOpenCreate?: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [createOpen, setCreateOpen] = useState(autoOpenCreate);
  const [editing, setEditing] = useState<OpenInvoiceItem | null>(null);
  const [settling, setSettling] = useState<SettleableInvoice | null>(null);
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);
  const [voidPending, startVoidTransition] = useTransition();
  const [confirmDiscountId, setConfirmDiscountId] = useState<string | null>(null);
  const [discountError, setDiscountError] = useState<string | null>(null);
  const [discountPending, startDiscountTransition] = useTransition();

  const totalOutstanding = useMemo(
    () => openInvoices.reduce((sum, inv) => sum + inv.remainderMinor, 0),
    [openInvoices]
  );
  const overdueCount = useMemo(
    () => openInvoices.filter((inv) => inv.overdue).length,
    [openInvoices]
  );
  const partialCount = useMemo(
    () => openInvoices.filter((inv) => inv.status === "PARTIAL").length,
    [openInvoices]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return openInvoices.filter((inv) => {
      if (statusTab === "overdue" && !inv.overdue) return false;
      if (statusTab === "partial" && inv.status !== "PARTIAL") return false;
      if (!q) return true;
      return (
        inv.number.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        inv.lines.some((line) => line.description.toLowerCase().includes(q))
      );
    });
  }, [openInvoices, query, statusTab]);

  function handleVoid(invoiceId: string) {
    const fd = new FormData();
    fd.set("invoiceId", invoiceId);
    startVoidTransition(async () => {
      await voidInvoiceAction(fd);
      setConfirmVoidId(null);
      router.refresh();
    });
  }

  function handleDiscountRemainder(invoiceId: string) {
    const fd = new FormData();
    fd.set("invoiceId", invoiceId);
    setDiscountError(null);
    startDiscountTransition(async () => {
      const result = await discountInvoiceRemainderAction(fd);
      if (!result.ok) {
        setDiscountError(result.error);
        return;
      }
      setConfirmDiscountId(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Invoices</h1>
          <p className="text-sm text-muted">
            Collect open balances in one click or issue a new invoice.
          </p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          New invoice
        </Button>
      </header>

      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">
            Outstanding
          </p>
          <p className="tabular mt-1 text-xl font-semibold text-ink">
            {formatMoney(totalOutstanding, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Open</p>
          <p className="tabular mt-1 text-xl font-semibold text-ink">
            {openInvoices.length}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Overdue</p>
          <p
            className={cn(
              "tabular mt-1 text-xl font-semibold",
              overdueCount > 0 ? "text-short-text" : "text-ink"
            )}
          >
            {overdueCount}
          </p>
        </div>
      </section>

      {openInvoices.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "all", label: `All open (${openInvoices.length})` },
                { id: "overdue", label: `Overdue (${overdueCount})` },
                { id: "partial", label: `Partial (${partialCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusTab(tab.id)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-medium transition",
                  statusTab === tab.id
                    ? "bg-ink text-on-ink"
                    : "border border-line bg-card text-muted hover:text-ink"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search customer or INV-#"
              className="h-9 pl-9 text-sm"
            />
          </div>
        </div>
      )}

      {openInvoices.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/60 p-8 text-center">
          <p className="font-medium">All caught up — no open invoices</p>
          <p className="mt-1 text-sm text-muted">
            Create an invoice from scratch or from a customer renewal.
          </p>
          <Button type="button" size="sm" className="mt-4" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Create invoice
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/60 p-6 text-center text-sm text-muted">
          No open invoices match that filter.
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {filtered.map((invoice) => {
            const canEdit = invoice.payments.length === 0;
            const isConfirmingVoid = confirmVoidId === invoice.id;
            return (
              <article
                key={invoice.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-line bg-card p-4 shadow-card"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink">{invoice.customerName}</p>
                        <span className="text-xs font-medium text-muted">{invoice.number}</span>
                        {invoice.overdue ? (
                          <span className="rounded-full bg-short/10 px-2 py-0.5 text-[11px] font-semibold text-short-text">
                            Overdue
                          </span>
                        ) : invoice.status === "PARTIAL" ? (
                          <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink">
                            Partial
                          </span>
                        ) : (
                          <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                            Unpaid
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        Issued {invoice.issueDate} · Due {invoice.dueDate}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular text-lg font-semibold text-ink">
                        {formatMoney(invoice.remainderMinor, currency)}
                      </p>
                      {invoice.remainderMinor !== invoice.totalMinor ? (
                        <p className="tabular text-xs text-muted">
                          of {formatMoney(invoice.totalMinor, currency)}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <ul className="space-y-1 border-t border-line/70 pt-2.5 text-sm text-muted">
                    {invoice.lines.map((line) => (
                      <li key={line.id} className="flex items-baseline justify-between gap-2">
                        <span className="truncate">
                          {line.description}
                          {line.quantity > 1 ? ` ×${line.quantity}` : ""}
                        </span>
                        <span className="tabular shrink-0 text-ink">
                          {formatMoney(line.totalMinor, currency)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {invoice.payments.length > 0 && (
                    <div className="space-y-1.5 border-t border-line/70 pt-2.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                        Previous payments
                      </p>
                      {invoice.payments.map((payment) => (
                        <div
                          key={payment.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface px-3 py-1.5 text-xs"
                        >
                          <span className="tabular text-ink">
                            {payment.date} · {formatMoney(payment.amount, currency)}
                          </span>
                          <div className="flex gap-1.5">
                            {payment.receiptWhatsappUrl ? (
                              <a
                                href={payment.receiptWhatsappUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="font-medium text-ink underline underline-offset-2"
                              >
                                Send receipt
                              </a>
                            ) : null}
                            <Link
                              href={`/work/payments/${payment.id}/receipt`}
                              target="_blank"
                              className="font-medium text-muted underline underline-offset-2 hover:text-ink"
                            >
                              PDF
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() =>
                        setSettling({
                          id: invoice.id,
                          number: invoice.number,
                          customerName: invoice.customerName,
                          customerPhone: invoice.customerPhone,
                          totalMinor: invoice.totalMinor,
                          remainderMinor: invoice.remainderMinor,
                        })
                      }
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Settle
                    </Button>
                    {invoice.remainderMinor > 0 &&
                      invoice.payments.length > 0 &&
                      (confirmDiscountId === invoice.id ? (
                        <div className="flex max-w-xs flex-col gap-1">
                          <p className="text-[11px] text-muted">
                            Waive {formatMoney(invoice.remainderMinor, currency)}? Marks paid.
                            No income recorded.
                          </p>
                          {discountError ? (
                            <p className="text-[11px] text-short-text">{discountError}</p>
                          ) : null}
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={discountPending}
                              onClick={() => handleDiscountRemainder(invoice.id)}
                            >
                              {discountPending ? "Saving…" : "Confirm discount"}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => {
                                setConfirmDiscountId(null);
                                setDiscountError(null);
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setConfirmDiscountId(invoice.id);
                            setConfirmVoidId(null);
                            setDiscountError(null);
                          }}
                        >
                          <BadgePercent className="h-4 w-4" />
                          Discount the rest
                        </Button>
                      ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button asChild size="sm" variant="secondary">
                      <a href={invoice.whatsappUrl} target="_blank" rel="noreferrer">
                        <MessageCircle className="h-3.5 w-3.5" />
                        Send
                      </a>
                    </Button>
                    <Button asChild size="sm" variant="secondary">
                      <Link href={`/work/invoices/${invoice.id}/pdf`} target="_blank">
                        <FileText className="h-3.5 w-3.5" />
                        PDF
                      </Link>
                    </Button>
                    {canEdit && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditing(invoice)}
                        aria-label={`Edit ${invoice.number}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {canEdit &&
                      (isConfirmingVoid ? (
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant="danger"
                            disabled={voidPending}
                            onClick={() => handleVoid(invoice.id)}
                          >
                            Confirm void
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setConfirmVoidId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setConfirmVoidId(invoice.id);
                            setConfirmDiscountId(null);
                            setDiscountError(null);
                          }}
                          aria-label={`Void ${invoice.number}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-muted" />
                        </Button>
                      ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <SettleInvoiceDialog
        invoice={settling}
        open={Boolean(settling)}
        onOpenChange={(next) => {
          if (!next) setSettling(null);
        }}
        moneyPlaces={moneyPlaces}
        defaultPlaceId={defaultPlaceId}
        currency={currency}
      />

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>New invoice</DialogTitle>
            <DialogDescription>Pick a customer and add billable lines.</DialogDescription>
          </DialogHeader>
          <InvoiceBuilder
            customers={customers}
            categories={categories}
            currency={currency}
            initialCustomerId={initialCustomerId}
            initialDueDate={initialDueDate}
            initialNotes={initialNotes}
            initialRecurrence={initialRecurrence}
            renewalId={renewalId}
            initialLines={initialLines}
            onSuccess={() => setCreateOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(next) => {
          if (!next) setEditing(null);
        }}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit {editing?.number}</DialogTitle>
            <DialogDescription>
              {editing?.customerName} · Lines can be edited until the first payment.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <InvoiceBuilder
              key={editing.id}
              mode="edit"
              invoiceId={editing.id}
              customers={[{ id: editing.customerId, name: editing.customerName }]}
              categories={categories}
              currency={currency}
              initialCustomerId={editing.customerId}
              initialIssueDate={editing.issueDate}
              initialDueDate={editing.dueDate}
              initialNotes={editing.notes}
              initialRecurrence={editing.recurrence}
              initialLines={editing.lines.map((line) => ({
                description: line.description,
                categoryId: line.categoryId,
                quantity: line.quantity,
                unitAmount: line.unitAmount,
                discountAmount: line.discountAmount,
              }))}
              onSuccess={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
