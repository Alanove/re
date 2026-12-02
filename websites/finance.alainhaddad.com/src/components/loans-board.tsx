"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  RotateCcw,
} from "lucide-react";
import {
  archiveLoanResultAction,
  createLoanResultAction,
  markLoanPaidResultAction,
  undoLoanPaymentAction,
  updateLoanResultAction,
} from "@/app/actions/plan";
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
import { formatMoney, fromMinorUnits, monthsUntil, toMinorUnits } from "@/lib/money";
import { addMonths, cn, formatMonthName, todayIsoDate } from "@/lib/utils";

export type LoanView = {
  id: string;
  name: string;
  monthlyAmount: number;
  startMonth: string;
  endMonth: string;
  payments: {
    id: string;
    month: string;
    paidAt: string;
  }[];
};

function allScheduleMonths(startMonth: string, endMonth: string): string[] {
  const result: string[] = [];
  let cursor = startMonth;
  let guard = 0;
  while (cursor <= endMonth && guard < 600) {
    result.push(cursor);
    cursor = addMonths(cursor, 1);
    guard += 1;
  }
  return result;
}

export function LoansBoard({
  loans,
  moneyPlaces,
  defaultPlaceId,
  currency,
  currentMonth,
}: {
  loans: LoanView[];
  moneyPlaces: MoneyPlaceOption[];
  defaultPlaceId?: string;
  currency: string;
  currentMonth: string;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);
  const [payingLoan, setPayingLoan] = useState<{
    loan: LoanView;
    unpaidMonths: string[];
    defaultMonth: string;
  } | null>(null);
  const [editingLoan, setEditingLoan] = useState<LoanView | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmUndoId, setConfirmUndoId] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Create modal preview state
  const [newMonthly, setNewMonthly] = useState("");
  const [newStart, setNewStart] = useState(currentMonth);
  const [newEnd, setNewEnd] = useState(addMonths(currentMonth, 11));

  const createPreview = useMemo(() => {
    if (!newStart || !newEnd || newEnd < newStart) return null;
    try {
      const monthly = newMonthly ? toMinorUnits(newMonthly) : 0;
      const totalMonths = monthsUntil(newStart, newEnd) + 1;
      return {
        totalMonths,
        totalAmount: monthly > 0 ? monthly * totalMonths : null,
      };
    } catch {
      return null;
    }
  }, [newMonthly, newStart, newEnd]);

  const enriched = useMemo(() => {
    return loans.map((loan) => {
      const schedule = allScheduleMonths(loan.startMonth, loan.endMonth);
      const paidSet = new Set(loan.payments.map((p) => p.month));
      const unpaidMonths = schedule.filter((m) => !paidSet.has(m));
      const overdueMonths = unpaidMonths.filter((m) => m < currentMonth);
      const dueThisMonth = unpaidMonths.includes(currentMonth);
      const totalMonths = schedule.length;
      const paidCount = loan.payments.length;
      const remainingAmount = unpaidMonths.length * loan.monthlyAmount;
      const progress = totalMonths > 0 ? Math.min(100, Math.round((paidCount / totalMonths) * 100)) : 100;
      const defaultPayMonth = dueThisMonth
        ? currentMonth
        : (overdueMonths[0] ?? unpaidMonths[0] ?? currentMonth);
      return {
        loan,
        totalMonths,
        paidCount,
        unpaidMonths,
        overdueMonths,
        dueThisMonth,
        remainingAmount,
        progress,
        defaultPayMonth,
      };
    });
  }, [loans, currentMonth]);

  const totalMonthly = enriched
    .filter((row) => row.unpaidMonths.length > 0)
    .reduce((sum, row) => sum + row.loan.monthlyAmount, 0);
  const totalRemaining = enriched.reduce((sum, row) => sum + row.remainingAmount, 0);

  function handleUndoPayment(paymentId: string) {
    setError(null);
    const fd = new FormData();
    fd.set("paymentId", paymentId);
    startTransition(async () => {
      const result = await undoLoanPaymentAction(fd);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setConfirmUndoId(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Monthly loans</h1>
          <p className="text-sm text-muted">
            Fixed installment loans (apartment, car, bank). For money borrowed from people, see{" "}
            <Link href="/plan/debts" className="font-medium text-ink underline">
              People you owe
            </Link>
            .
          </p>
        </div>
        <Button
          type="button"
          onClick={() => {
            setError(null);
            setNewMonthly("");
            setNewStart(currentMonth);
            setNewEnd(addMonths(currentMonth, 11));
            setCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add loan
        </Button>
      </header>

      <section className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Monthly</p>
          <p className="tabular mt-1 text-xl font-semibold text-ink">
            {formatMoney(totalMonthly, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Remaining</p>
          <p className="tabular mt-1 text-xl font-semibold text-ink">
            {formatMoney(totalRemaining, currency)}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-card p-3.5 shadow-card">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Active loans</p>
          <p className="tabular mt-1 text-xl font-semibold text-ink">{loans.length}</p>
        </div>
      </section>

      {error && (
        <p className="rounded-2xl border border-short/30 bg-card p-3 text-sm text-short-text">
          {error}
        </p>
      )}

      {enriched.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-card/60 p-8 text-center">
          <p className="font-medium">No monthly loans yet</p>
          <p className="mt-1 text-sm text-muted">
            Add an apartment, car, or bank loan to track installments and payoff progress.
          </p>
          <Button type="button" size="sm" className="mt-4" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Add your first loan
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {enriched.map(
            ({
              loan,
              totalMonths,
              paidCount,
              unpaidMonths,
              overdueMonths,
              dueThisMonth,
              remainingAmount,
              progress,
              defaultPayMonth,
            }) => {
              const isExpanded = expandedId === loan.id;
              return (
                <article
                  key={loan.id}
                  className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-ink">{loan.name}</p>
                        {unpaidMonths.length === 0 ? (
                          <span className="rounded-full bg-ok/10 px-2 py-0.5 text-[11px] font-semibold text-ok-text">
                            Paid off
                          </span>
                        ) : overdueMonths.length > 0 ? (
                          <span className="rounded-full bg-short/10 px-2 py-0.5 text-[11px] font-semibold text-short-text">
                            {overdueMonths.length} overdue
                          </span>
                        ) : dueThisMonth ? (
                          <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink">
                            Due this month
                          </span>
                        ) : (
                          <span className="rounded-full bg-ok/10 px-2 py-0.5 text-[11px] font-medium text-ok-text">
                            Up to date
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {formatMoney(loan.monthlyAmount, currency)} / month · {loan.startMonth} →{" "}
                        {loan.endMonth}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="tabular text-lg font-semibold text-ink">
                        {formatMoney(remainingAmount, currency)}
                      </p>
                      <p className="text-[11px] text-muted">
                        {unpaidMonths.length} mo left
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                      <div
                        className="h-full rounded-full bg-ok transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-muted">
                      {paidCount} of {totalMonths} installments paid ({progress}%)
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {unpaidMonths.length > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setError(null);
                          setPayingLoan({
                            loan,
                            unpaidMonths,
                            defaultMonth: defaultPayMonth,
                          });
                        }}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Pay installment
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setError(null);
                        setConfirmArchive(false);
                        setEditingLoan(loan);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    {loan.payments.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : loan.id)}
                        className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
                      >
                        Paid ({loan.payments.length})
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    )}
                  </div>

                  {isExpanded && loan.payments.length > 0 && (
                    <ul className="space-y-1.5 border-t border-line pt-3">
                      {[...loan.payments]
                        .sort((a, b) => b.month.localeCompare(a.month))
                        .map((payment) => {
                          const confirming = confirmUndoId === payment.id;
                          return (
                            <li
                              key={payment.id}
                              className="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2 text-xs"
                            >
                              <span className="font-medium text-ink">
                                {formatMonthName(payment.month)} ({payment.month}) ·{" "}
                                <span className="tabular">
                                  {formatMoney(loan.monthlyAmount, currency)}
                                </span>
                              </span>
                              {confirming ? (
                                <div className="flex items-center gap-1">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="danger"
                                    className="h-7 px-2 text-xs"
                                    disabled={pending}
                                    onClick={() => handleUndoPayment(payment.id)}
                                  >
                                    Confirm undo
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-xs"
                                    onClick={() => setConfirmUndoId(null)}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmUndoId(payment.id)}
                                  className="inline-flex items-center gap-1 text-muted hover:text-ink"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  Undo
                                </button>
                              )}
                            </li>
                          );
                        })}
                    </ul>
                  )}
                </article>
              );
            }
          )}
        </div>
      )}

      {/* Create Loan Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add monthly loan</DialogTitle>
            <DialogDescription>
              Set the monthly installment and schedule. You can mark any month paid anytime.
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3.5"
            action={(formData) => {
              setError(null);
              startTransition(async () => {
                const result = await createLoanResultAction(formData);
                if (!result.ok) {
                  setError(result.error);
                  return;
                }
                setCreateOpen(false);
                router.refresh();
              });
            }}
          >
            <div className="space-y-1">
              <Label htmlFor="loan-name">Loan name</Label>
              <Input
                id="loan-name"
                name="name"
                placeholder="e.g. Apartment loan"
                required
                autoFocus
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="loan-monthly">Monthly payment</Label>
              <Input
                id="loan-monthly"
                name="monthlyAmount"
                inputMode="decimal"
                placeholder="0.00"
                value={newMonthly}
                onChange={(e) => setNewMonthly(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="loan-start">Start month</Label>
                <Input
                  id="loan-start"
                  name="startMonth"
                  type="month"
                  value={newStart}
                  onChange={(e) => setNewStart(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="loan-end">End month</Label>
                <Input
                  id="loan-end"
                  name="endMonth"
                  type="month"
                  value={newEnd}
                  onChange={(e) => setNewEnd(e.target.value)}
                  required
                />
              </div>
            </div>
            {createPreview && (
              <p className="rounded-xl border border-line bg-card px-3 py-2 text-xs text-muted">
                {createPreview.totalMonths} monthly installment
                {createPreview.totalMonths === 1 ? "" : "s"}
                {createPreview.totalAmount != null
                  ? ` · Total ${formatMoney(createPreview.totalAmount, currency)}`
                  : ""}
              </p>
            )}
            {error && <p className="text-sm text-short-text">{error}</p>}
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Adding…" : "Add loan"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Pay Installment Modal */}
      <Dialog
        open={Boolean(payingLoan)}
        onOpenChange={(next) => {
          if (!next) setPayingLoan(null);
        }}
      >
        <DialogContent>
          {payingLoan && (
            <>
              <DialogHeader>
                <DialogTitle>Pay {payingLoan.loan.name}</DialogTitle>
                <DialogDescription>
                  Installment:{" "}
                  <span className="font-semibold text-ink">
                    {formatMoney(payingLoan.loan.monthlyAmount, currency)}
                  </span>
                </DialogDescription>
              </DialogHeader>
              <form
                className="space-y-3.5"
                action={(formData) => {
                  setError(null);
                  startTransition(async () => {
                    const result = await markLoanPaidResultAction(formData);
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    setPayingLoan(null);
                    router.refresh();
                  });
                }}
              >
                <input type="hidden" name="loanId" value={payingLoan.loan.id} />
                <div className="space-y-1">
                  <Label htmlFor="pay-loan-month">Installment month</Label>
                  <select
                    id="pay-loan-month"
                    name="month"
                    defaultValue={payingLoan.defaultMonth}
                    className="h-11 w-full rounded-xl border border-line bg-card px-3 text-ink"
                  >
                    {payingLoan.unpaidMonths.map((m) => (
                      <option key={m} value={m}>
                        {formatMonthName(m)} ({m})
                        {m < currentMonth
                          ? " — overdue"
                          : m === currentMonth
                            ? " — this month"
                            : " — upcoming"}
                      </option>
                    ))}
                  </select>
                </div>
                {moneyPlaces.length > 0 && (
                  <MoneyPlaceSelect
                    places={moneyPlaces}
                    defaultPlaceId={defaultPlaceId}
                    currency={currency}
                    label="Pay from account"
                  />
                )}
                <div className="space-y-1">
                  <Label htmlFor="pay-loan-date">Payment date</Label>
                  <Input
                    id="pay-loan-date"
                    name="date"
                    type="date"
                    defaultValue={todayIsoDate()}
                    required
                  />
                </div>
                {error && <p className="text-sm text-short-text">{error}</p>}
                <Button type="submit" className="w-full" disabled={pending}>
                  {pending
                    ? "Recording…"
                    : `Mark paid (${formatMoney(payingLoan.loan.monthlyAmount, currency)})`}
                </Button>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Loan Modal */}
      <Dialog
        open={Boolean(editingLoan)}
        onOpenChange={(next) => {
          if (!next) setEditingLoan(null);
        }}
      >
        <DialogContent>
          {editingLoan && (
            <>
              <DialogHeader>
                <DialogTitle>Edit {editingLoan.name}</DialogTitle>
                <DialogDescription>Update the loan details or archive it.</DialogDescription>
              </DialogHeader>
              <form
                key={editingLoan.id}
                className="space-y-3.5"
                action={(formData) => {
                  setError(null);
                  startTransition(async () => {
                    const result = await updateLoanResultAction(formData);
                    if (!result.ok) {
                      setError(result.error);
                      return;
                    }
                    setEditingLoan(null);
                    router.refresh();
                  });
                }}
              >
                <input type="hidden" name="loanId" value={editingLoan.id} />
                <div className="space-y-1">
                  <Label htmlFor="edit-loan-name">Loan name</Label>
                  <Input
                    id="edit-loan-name"
                    name="name"
                    defaultValue={editingLoan.name}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="edit-loan-monthly">Monthly payment</Label>
                  <Input
                    id="edit-loan-monthly"
                    name="monthlyAmount"
                    inputMode="decimal"
                    defaultValue={String(fromMinorUnits(editingLoan.monthlyAmount))}
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="edit-loan-start">Start month</Label>
                    <Input
                      id="edit-loan-start"
                      name="startMonth"
                      type="month"
                      defaultValue={editingLoan.startMonth}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="edit-loan-end">End month</Label>
                    <Input
                      id="edit-loan-end"
                      name="endMonth"
                      type="month"
                      defaultValue={editingLoan.endMonth}
                      required
                    />
                  </div>
                </div>
                {error && <p className="text-sm text-short-text">{error}</p>}
                <Button type="submit" className="w-full" disabled={pending}>
                  {pending ? "Saving…" : "Save changes"}
                </Button>
              </form>

              <div className="mt-2 border-t border-line pt-3">
                {confirmArchive ? (
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-muted">Archive this loan?</p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        disabled={pending}
                        onClick={() => {
                          const fd = new FormData();
                          fd.set("loanId", editingLoan.id);
                          startTransition(async () => {
                            const result = await archiveLoanResultAction(fd);
                            if (!result.ok) {
                              setError(result.error);
                              return;
                            }
                            setEditingLoan(null);
                            router.refresh();
                          });
                        }}
                      >
                        Confirm archive
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setConfirmArchive(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className={cn("text-short-text")}
                    onClick={() => setConfirmArchive(true)}
                  >
                    Archive loan
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
