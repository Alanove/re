"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
} from "lucide-react";
import {
  addBorrowedAction,
  deleteDebtEntryAction,
  repayDebtAction,
} from "@/app/actions/money";
import { MoneyPlaceSelect, type MoneyPlaceOption } from "@/components/money-place-select";
import { NameCombobox } from "@/components/name-combobox";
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
import { netReceived } from "@/lib/debt";
import { formatMoney, fromMinorUnits, toMinorUnits } from "@/lib/money";
import type { OpenDebtView } from "@/lib/money-service";
import { todayIsoDate } from "@/lib/utils";

const kindLabel: Record<string, string> = {
  BORROW: "Borrowed",
  REPAY: "Paid back",
  INTEREST: "Interest",
};

export function NewBorrowButton({
  people,
  places,
  defaultPlaceId,
  currency,
  label = "Borrow from person",
}: {
  people: string[];
  places: MoneyPlaceOption[];
  defaultPlaceId?: string;
  currency: string;
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [fee, setFee] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const preview = useMemo(() => {
    try {
      const principal = amount ? toMinorUnits(amount) : 0;
      const feeMinor = fee ? toMinorUnits(fee) : 0;
      if (principal <= 0) return null;
      return { receive: netReceived(principal, feeMinor), owe: principal };
    } catch {
      return null;
    }
  }, [amount, fee]);

  function reset() {
    setAmount("");
    setFee("");
    setShowAdvanced(false);
    setError(null);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button type="button">
          <Plus className="h-4 w-4" />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record borrowed money</DialogTitle>
          <DialogDescription>
            Tracks what you owe per person and adds the cash into the account you choose.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3.5"
          action={(formData) => {
            setError(null);
            startTransition(async () => {
              const result = await addBorrowedAction(formData);
              if (!result.ok) {
                setError(result.error);
                return;
              }
              setOpen(false);
              reset();
              router.refresh();
            });
          }}
        >
          <NameCombobox id="new-borrow-person" name="person" label="From whom" names={people} />
          <div className="space-y-1">
            <Label htmlFor="new-borrow-amount">Amount</Label>
            <Input
              id="new-borrow-amount"
              name="amount"
              inputMode="decimal"
              placeholder="0.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          {places.length > 0 && (
            <MoneyPlaceSelect
              places={places}
              defaultPlaceId={defaultPlaceId}
              currency={currency}
              label="Deposit into account"
            />
          )}
          <div className="space-y-1">
            <Label htmlFor="new-borrow-note">Note (optional)</Label>
            <Input id="new-borrow-note" name="description" placeholder="e.g. Car repair" />
          </div>

          <button
            type="button"
            className="text-xs font-medium text-muted underline hover:text-ink"
            onClick={() => setShowAdvanced((v) => !v)}
          >
            {showAdvanced ? "Hide fee, interest & date" : "+ Fee, monthly interest, or date"}
          </button>

          {showAdvanced && (
            <div className="space-y-3 rounded-2xl border border-line bg-card p-3">
              <div className="space-y-1">
                <Label htmlFor="new-borrow-date">Date</Label>
                <Input id="new-borrow-date" name="date" type="date" defaultValue={todayIsoDate()} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="new-borrow-fee">One-time fee</Label>
                  <Input
                    id="new-borrow-fee"
                    name="feeFixed"
                    inputMode="decimal"
                    placeholder="0"
                    value={fee}
                    onChange={(e) => setFee(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="new-borrow-interest">Monthly interest %</Label>
                  <Input
                    id="new-borrow-interest"
                    name="monthlyInterestPercent"
                    inputMode="decimal"
                    placeholder="0"
                    defaultValue="0"
                  />
                </div>
              </div>
            </div>
          )}

          {preview && fee && Number(fee) > 0 && (
            <p className="rounded-xl border border-line bg-card p-2.5 text-xs text-muted">
              You receive{" "}
              <span className="font-semibold text-ink">
                {formatMoney(preview.receive, currency)}
              </span>{" "}
              · You owe{" "}
              <span className="font-semibold text-ink">{formatMoney(preview.owe, currency)}</span>
            </p>
          )}

          {error && <p className="text-sm text-short-text">{error}</p>}
          <Button type="submit" className="w-full" disabled={pending}>
            {pending ? "Saving…" : "Save borrow"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PersonDebtCard({
  debt,
  currency,
  places,
  defaultPlaceId,
  detailed = false,
}: {
  debt: OpenDebtView;
  currency: string;
  next?: string;
  places: MoneyPlaceOption[];
  defaultPlaceId?: string;
  detailed?: boolean;
}) {
  const router = useRouter();
  const [settleOpen, setSettleOpen] = useState(false);
  const [borrowOpen, setBorrowOpen] = useState(false);
  const [showHistory, setShowHistory] = useState(detailed && debt.entries.length <= 4);
  const [settleAmount, setSettleAmount] = useState(fromMinorUnits(debt.left).toFixed(2));
  const [settleDate, setSettleDate] = useState(todayIsoDate());
  const [borrowAmount, setBorrowAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const totalBase = Math.max(1, debt.borrowed + debt.interest);
  const settledPercent = Math.min(100, Math.round((debt.settled / totalBase) * 100));

  const parsedSettleMinor = useMemo(() => {
    try {
      return settleAmount ? toMinorUnits(settleAmount) : 0;
    } catch {
      return 0;
    }
  }, [settleAmount]);
  const remainingAfter = Math.max(0, debt.left - parsedSettleMinor);

  function openSettle() {
    setSettleAmount(fromMinorUnits(debt.left).toFixed(2));
    setSettleDate(todayIsoDate());
    setError(null);
    setSettleOpen(true);
  }

  function openBorrow() {
    setBorrowAmount("");
    setError(null);
    setBorrowOpen(true);
  }

  function handleDeleteEntry(entryId: string) {
    setHistoryError(null);
    const fd = new FormData();
    fd.set("entryId", entryId);
    startTransition(async () => {
      const result = await deleteDebtEntryAction(fd);
      if (!result.ok) {
        setHistoryError(result.error);
        return;
      }
      setConfirmDeleteId(null);
      router.refresh();
    });
  }

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-card p-4 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-base font-semibold text-ink">{debt.person}</p>
          <p className="mt-0.5 text-xs text-muted">
            Borrowed {formatMoney(debt.borrowed, currency)}
            {debt.interest > 0 ? ` · Interest ${formatMoney(debt.interest, currency)}` : ""}
            {debt.settled > 0 ? ` · Paid ${formatMoney(debt.settled, currency)}` : ""}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="tabular text-lg font-semibold text-ink">
            {formatMoney(debt.left, currency)}
          </p>
          <p className="text-[11px] text-muted">still owed</p>
        </div>
      </div>

      {debt.settled > 0 && (
        <div className="space-y-1">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
            <div
              className="h-full rounded-full bg-ok transition-all"
              style={{ width: `${settledPercent}%` }}
            />
          </div>
          <p className="text-[11px] text-muted">{settledPercent}% paid back</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Button type="button" size="sm" onClick={openSettle}>
          <CheckCircle2 className="h-4 w-4" />
          Settle
        </Button>
        <Button type="button" size="sm" variant="secondary" onClick={openBorrow}>
          <Plus className="h-4 w-4" />
          Borrow more
        </Button>
        {detailed && debt.entries.length > 0 && (
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
          >
            History ({debt.entries.length})
            {showHistory ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {detailed && showHistory && (
        <div className="space-y-2 border-t border-line pt-3">
          {historyError ? <p className="text-xs text-short-text">{historyError}</p> : null}
          <ul className="space-y-2">
            {[...debt.entries].reverse().map((entry) => {
              const canUndo = entry.kind === "BORROW" || entry.kind === "REPAY";
              const confirming = confirmDeleteId === entry.id;
              return (
                <li
                  key={entry.id}
                  className="flex items-start justify-between gap-2 rounded-xl bg-surface px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-ink">
                      {entry.date} · {kindLabel[entry.kind] ?? entry.kind} ·{" "}
                      <span className="tabular">{formatMoney(entry.amount, currency)}</span>
                    </p>
                    <p className="text-muted">
                      Balance after {formatMoney(entry.balanceAfter, currency)}
                      {entry.note ? ` · ${entry.note}` : ""}
                    </p>
                  </div>
                  {canUndo &&
                    (confirming ? (
                      <div className="flex shrink-0 items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          className="h-7 px-2 text-xs"
                          disabled={pending}
                          onClick={() => handleDeleteEntry(entry.id)}
                        >
                          Undo
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-xs"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(entry.id)}
                        className="rounded-lg p-1 text-muted hover:bg-card hover:text-ink"
                        aria-label={`Undo ${entry.kind.toLowerCase()} entry`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ))}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <Dialog open={settleOpen} onOpenChange={setSettleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pay back {debt.person}</DialogTitle>
            <DialogDescription>
              Currently owed:{" "}
              <span className="font-semibold text-ink">{formatMoney(debt.left, currency)}</span>
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            action={(formData) => {
              setError(null);
              startTransition(async () => {
                const result = await repayDebtAction(formData);
                if (!result.ok) {
                  setError(result.error);
                  return;
                }
                setSettleOpen(false);
                router.refresh();
              });
            }}
          >
            <input type="hidden" name="debtId" value={debt.id} />
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor={`settle-amt-${debt.id}`}>Amount to pay</Label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    className="rounded-full border border-line bg-card px-2.5 py-0.5 text-xs font-medium text-ink hover:bg-surface"
                    onClick={() => setSettleAmount(fromMinorUnits(debt.left).toFixed(2))}
                  >
                    Full
                  </button>
                  <button
                    type="button"
                    className="rounded-full border border-line bg-card px-2.5 py-0.5 text-xs font-medium text-muted hover:text-ink"
                    onClick={() =>
                      setSettleAmount(fromMinorUnits(Math.round(debt.left / 2)).toFixed(2))
                    }
                  >
                    Half
                  </button>
                </div>
              </div>
              <Input
                id={`settle-amt-${debt.id}`}
                name="amount"
                inputMode="decimal"
                value={settleAmount}
                onChange={(e) => setSettleAmount(e.target.value)}
                required
                autoFocus
              />
              {parsedSettleMinor > 0 && parsedSettleMinor <= debt.left ? (
                <p className="text-xs text-muted">
                  {remainingAfter === 0
                    ? `This settles your full balance with ${debt.person}.`
                    : `Remaining owed after payment: ${formatMoney(remainingAfter, currency)}`}
                </p>
              ) : null}
            </div>
            {places.length > 0 && (
              <MoneyPlaceSelect
                places={places}
                defaultPlaceId={defaultPlaceId}
                currency={currency}
                label="Pay from account"
              />
            )}
            <div className="space-y-1">
              <Label htmlFor={`settle-date-${debt.id}`}>Date</Label>
              <Input
                id={`settle-date-${debt.id}`}
                name="date"
                type="date"
                value={settleDate}
                onChange={(e) => setSettleDate(e.target.value)}
                required
              />
            </div>
            {error && <p className="text-sm text-short-text">{error}</p>}
            <Button type="submit" className="w-full" disabled={pending}>
              {pending
                ? "Saving…"
                : remainingAfter === 0 && parsedSettleMinor > 0
                  ? `Settle in full (${formatMoney(parsedSettleMinor, currency)})`
                  : "Record payment"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={borrowOpen} onOpenChange={setBorrowOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Borrow more from {debt.person}</DialogTitle>
            <DialogDescription>
              Adds to your existing balance ({formatMoney(debt.left, currency)} currently owed).
            </DialogDescription>
          </DialogHeader>
          <form
            className="space-y-3.5"
            action={(formData) => {
              setError(null);
              startTransition(async () => {
                const result = await addBorrowedAction(formData);
                if (!result.ok) {
                  setError(result.error);
                  return;
                }
                setBorrowOpen(false);
                router.refresh();
              });
            }}
          >
            <input type="hidden" name="person" value={debt.person} />
            <div className="space-y-1">
              <Label htmlFor={`borrow-amt-${debt.id}`}>Amount</Label>
              <Input
                id={`borrow-amt-${debt.id}`}
                name="amount"
                inputMode="decimal"
                placeholder="0.00"
                value={borrowAmount}
                onChange={(e) => setBorrowAmount(e.target.value)}
                required
                autoFocus
              />
            </div>
            {places.length > 0 && (
              <MoneyPlaceSelect
                places={places}
                defaultPlaceId={defaultPlaceId}
                currency={currency}
                label="Deposit into account"
              />
            )}
            <div className="space-y-1">
              <Label htmlFor={`borrow-note-${debt.id}`}>Note (optional)</Label>
              <Input id={`borrow-note-${debt.id}`} name="description" placeholder="One line" />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`borrow-date-${debt.id}`}>Date</Label>
              <Input
                id={`borrow-date-${debt.id}`}
                name="date"
                type="date"
                defaultValue={todayIsoDate()}
              />
            </div>
            {error && <p className="text-sm text-short-text">{error}</p>}
            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Saving…" : "Add to balance"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
