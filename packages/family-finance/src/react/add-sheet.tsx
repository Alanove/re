"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import { cn } from "./cn.js";

type Kind = "expense" | "income" | "transfer" | "borrowed" | "repay";
type IncomeKind = "SALARY" | "FREELANCE" | "OTHER";

const fieldClass = "h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink";
const RECEIPT_MAX_BYTES = 8 * 1024 * 1024;

export type AddSheetProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (action: string, fields: string) => void | Promise<void | { ok: boolean; error?: string }>;
  currency: string;
  places: Array<{ id: string; name: string }>;
  categories: Array<{ id: string; name: string }>;
  debts: Array<{ id: string; person: string }>;
  canIncome: boolean;
  canDebt: boolean;
};

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function minorAmount(value: string): number | null {
  const number = Number(value.replace(/,/g, "").trim());
  if (!Number.isFinite(number) || number <= 0) return null;
  const minor = Math.round(number * 100);
  return minor > 0 ? minor : null;
}

function receiptMime(file: File): string | null {
  const type = file.type.toLowerCase();
  if (type === "image/jpeg" || type === "image/jpg") return "image/jpeg";
  if (type === "image/png" || type === "image/webp") return type;
  const name = file.name.toLowerCase();
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
  return null;
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read that receipt."));
    };
    reader.onerror = () => reject(new Error("Could not read that receipt."));
    reader.readAsDataURL(file);
  });
}

function chosen(id: string, rows: Array<{ id: string }>, fallback = ""): string {
  return rows.some((row) => row.id === id) ? id : (rows[0]?.id ?? fallback);
}

export function AddSheet({
  open,
  onClose,
  onSubmit,
  currency,
  places,
  categories,
  debts,
  canIncome,
  canDebt,
}: AddSheetProps) {
  const [kind, setKind] = useState<Kind>("expense");
  const [incomeKind, setIncomeKind] = useState<IncomeKind>("SALARY");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [note, setNote] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [placeId, setPlaceId] = useState(places[0]?.id ?? "");
  const [fromId, setFromId] = useState(places[0]?.id ?? "");
  const [toId, setToId] = useState(places.find((place) => place.id !== places[0]?.id)?.id ?? "");
  const [person, setPerson] = useState("");
  const [debtId, setDebtId] = useState(debts[0]?.id ?? "");
  const [date, setDate] = useState(todayIso);
  const [showMore, setShowMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [readingReceipt, setReadingReceipt] = useState(false);
  const [receiptDataUrl, setReceiptDataUrl] = useState("");
  const [receiptName, setReceiptName] = useState("");

  const choices = useMemo(
    () =>
      (
        [
          { id: "expense", label: "Expense", show: true },
          { id: "income", label: "Income", show: canIncome },
          { id: "transfer", label: "Transfer", show: places.length > 1 },
          { id: "borrowed", label: "Borrow", show: canDebt },
          { id: "repay", label: "Pay back", show: canDebt && debts.length > 0 },
        ] as const
      ).filter((choice) => choice.show),
    [canDebt, canIncome, debts.length, places.length],
  );

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!choices.some((choice) => choice.id === kind)) setKind("expense");
  }, [choices, kind]);

  const categoryValue = chosen(categoryId, categories);
  const placeValue = chosen(placeId, places);
  const fromValue = chosen(fromId, places);
  const toChoices = places.filter((place) => place.id !== fromValue);
  const toValue = chosen(toId, toChoices);
  const debtValue = chosen(debtId, debts);

  const title =
    kind === "expense"
      ? "Add expense"
      : kind === "income"
        ? "Add income"
        : kind === "transfer"
          ? "Transfer money"
          : kind === "borrowed"
            ? "Borrow from someone"
            : "Pay back someone";

  function switchKind(next: Kind) {
    setKind(next);
    setError(null);
    setShowMore(false);
  }

  function clearReceipt() {
    setReceiptDataUrl("");
    setReceiptName("");
  }

  async function onReceipt(file: File) {
    const mime = receiptMime(file);
    if (!mime) {
      clearReceipt();
      setError("Use a JPEG, PNG, or WebP photo.");
      return;
    }
    if (file.size > RECEIPT_MAX_BYTES) {
      clearReceipt();
      setError("Receipt image is too large (max 8MB).");
      return;
    }
    setReadingReceipt(true);
    setError(null);
    try {
      const dataUrl = await readFile(file);
      const payload = dataUrl.slice(dataUrl.indexOf(",") + 1);
      if (!payload) throw new Error("Could not read that receipt.");
      setReceiptDataUrl(`data:${mime};base64,${payload}`);
      setReceiptName(file.name);
    } catch (err: unknown) {
      clearReceipt();
      setError(err instanceof Error ? err.message : "Could not read that receipt.");
    } finally {
      setReadingReceipt(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (readingReceipt) {
      setError("Wait for the receipt photo to finish.");
      return;
    }
    if (minorAmount(amount) == null) {
      setError("Enter an amount greater than zero.");
      return;
    }
    if (kind === "expense" && !categoryValue) {
      setError("Pick a category.");
      return;
    }
    if (kind === "transfer" && (!fromValue || !toValue || fromValue === toValue)) {
      setError("Pick two different accounts.");
      return;
    }
    if (kind === "borrowed" && !person.trim()) {
      setError("Name who you borrowed from.");
      return;
    }
    if (kind === "repay" && !debtValue) {
      setError("Pick who you are paying back.");
      return;
    }

    const dateValue = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : todayIso();
    const fields: Record<string, string> = { amount: amount.trim(), date: dateValue };
    const text = description.trim();
    if (text && kind !== "transfer") fields.description = text;

    let action = "add-expense";
    if (kind === "expense") {
      action = "add-expense";
      fields.funding = "OWN";
      fields.categoryId = categoryValue;
      if (placeValue) fields.moneyPlaceId = placeValue;
      if (receiptDataUrl) fields.receiptDataUrl = receiptDataUrl;
    } else if (kind === "income") {
      action = "add-income";
      fields.kind = incomeKind;
      if (placeValue) fields.moneyPlaceId = placeValue;
    } else if (kind === "transfer") {
      action = "add-transfer";
      fields.fromPlaceId = fromValue;
      fields.toPlaceId = toValue;
      if (note.trim()) fields.note = note.trim();
    } else if (kind === "borrowed") {
      action = "add-borrow";
      fields.person = person.trim();
      if (placeValue) fields.moneyPlaceId = placeValue;
    } else {
      action = "add-repay";
      fields.debtId = debtValue;
      if (placeValue) fields.moneyPlaceId = placeValue;
    }

    setPending(true);
    setError(null);
    try {
      const result = await onSubmit(action, JSON.stringify(fields));
      if (result && result.ok === false) {
        setError(result.error ?? "Could not save.");
        return;
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setPending(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70]">
      <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ff-add-title"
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
          <h2 id="ff-add-title" className="text-lg font-semibold text-ink">
            {title}
          </h2>
          <p className="text-sm text-muted">Pick what you&apos;re recording below. Extra fields sit under More.</p>
        </div>

        {choices.length > 1 ? (
          <div
            role="tablist"
            aria-label="Record type"
            className="mb-4 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-card p-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                role="tab"
                aria-selected={kind === choice.id}
                onClick={() => switchKind(choice.id)}
                className={cn(
                  "flex-1 shrink-0 rounded-xl px-2.5 py-2 text-xs font-medium whitespace-nowrap transition",
                  kind === choice.id ? "bg-ink text-on-ink shadow-sm" : "text-muted hover:text-ink",
                )}
              >
                {choice.label}
              </button>
            ))}
          </div>
        ) : null}

        <form onSubmit={(event) => void submit(event)} className="space-y-3">
          <label className="block space-y-1" htmlFor="ff-add-amount">
            <span className="text-sm font-medium text-ink">
              {kind === "borrowed" ? "Amount borrowed" : "Amount"}{" "}
              <span className="font-normal text-muted">{currency}</span>
            </span>
            <input
              key={kind}
              id="ff-add-amount"
              inputMode="decimal"
              placeholder="0.00"
              required
              autoFocus
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className={fieldClass}
            />
          </label>

          {kind === "transfer" ? (
            <label className="block space-y-1" htmlFor="ff-add-note">
              <span className="text-sm font-medium text-ink">Note (optional)</span>
              <input
                id="ff-add-note"
                value={note}
                placeholder="e.g. ATM withdrawal"
                onChange={(event) => setNote(event.target.value)}
                className={fieldClass}
              />
            </label>
          ) : (
            <label className="block space-y-1" htmlFor="ff-add-description">
              <span className="text-sm font-medium text-ink">Description</span>
              <input
                key={`desc-${kind}`}
                id="ff-add-description"
                value={description}
                maxLength={200}
                placeholder="One line (optional)"
                onChange={(event) => setDescription(event.target.value)}
                className={fieldClass}
              />
            </label>
          )}

          {kind === "transfer" && places.length > 1 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1" htmlFor="ff-add-from">
                <span className="text-sm font-medium text-ink">From</span>
                <select
                  id="ff-add-from"
                  value={fromValue}
                  required
                  onChange={(event) => {
                    const nextFrom = event.target.value;
                    setFromId(nextFrom);
                    if (toValue === nextFrom) {
                      setToId(places.find((place) => place.id !== nextFrom)?.id ?? "");
                    }
                  }}
                  className={fieldClass}
                >
                  {places.map((place) => (
                    <option key={place.id} value={place.id}>
                      {place.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1" htmlFor="ff-add-to">
                <span className="text-sm font-medium text-ink">To</span>
                <select
                  id="ff-add-to"
                  value={toValue}
                  required
                  onChange={(event) => setToId(event.target.value)}
                  className={fieldClass}
                >
                  {toChoices.map((place) => (
                    <option key={place.id} value={place.id}>
                      {place.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : null}

          {kind !== "transfer" && places.length > 0 ? (
            <label className="block space-y-1" htmlFor="ff-add-place">
              <span className="text-sm font-medium text-ink">
                {kind === "income" || kind === "borrowed" ? "Into account" : "From account"}
              </span>
              <select id="ff-add-place" value={placeValue} onChange={(event) => setPlaceId(event.target.value)} className={fieldClass}>
                {places.map((place) => (
                  <option key={place.id} value={place.id}>
                    {place.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {kind === "income" ? (
            <label className="block space-y-1" htmlFor="ff-add-kind">
              <span className="text-sm font-medium text-ink">Kind</span>
              <select
                id="ff-add-kind"
                value={incomeKind}
                onChange={(event) => setIncomeKind(event.target.value as IncomeKind)}
                className={fieldClass}
              >
                <option value="SALARY">Salary</option>
                <option value="FREELANCE">Freelance</option>
                <option value="OTHER">Other</option>
              </select>
            </label>
          ) : null}

          {kind === "expense" ? (
            <>
              {categories.length === 0 ? (
                <p className="text-sm text-muted">Add a category before recording an expense.</p>
              ) : (
                <label className="block space-y-1" htmlFor="ff-add-category">
                  <span className="text-sm font-medium text-ink">Category</span>
                  <select
                    id="ff-add-category"
                    value={categoryValue}
                    required
                    onChange={(event) => setCategoryId(event.target.value)}
                    className={fieldClass}
                  >
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <div className="space-y-2">
                <span className="text-sm font-medium text-ink">Receipt</span>
                {receiptDataUrl ? (
                  <div className="relative overflow-hidden rounded-2xl border border-line bg-card">
                    <img src={receiptDataUrl} alt="Receipt preview" className="max-h-48 w-full bg-surface object-contain" />
                    <button
                      type="button"
                      className="absolute right-2 top-2 rounded-full bg-card/90 p-1.5 text-muted shadow-card hover:text-ink"
                      aria-label="Remove receipt"
                      onClick={clearReceipt}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  aria-label="Receipt photo"
                  className="block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-card file:px-3 file:py-2 file:text-sm file:font-medium file:text-ink"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void onReceipt(file);
                  }}
                />
                {receiptName ? <p className="text-xs text-muted">{readingReceipt ? "Reading photo…" : receiptName}</p> : null}
              </div>
            </>
          ) : null}

          {kind === "borrowed" ? (
            <label className="block space-y-1" htmlFor="ff-add-person">
              <span className="text-sm font-medium text-ink">From whom</span>
              <input
                id="ff-add-person"
                value={person}
                required
                maxLength={80}
                placeholder="Name"
                onChange={(event) => setPerson(event.target.value)}
                className={fieldClass}
              />
            </label>
          ) : null}

          {kind === "repay" ? (
            <label className="block space-y-1" htmlFor="ff-add-debt">
              <span className="text-sm font-medium text-ink">To whom</span>
              <select
                id="ff-add-debt"
                value={debtValue}
                required
                onChange={(event) => setDebtId(event.target.value)}
                className={fieldClass}
              >
                {debts.map((debt) => (
                  <option key={debt.id} value={debt.id}>
                    {debt.person}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <button type="button" className="text-sm font-medium text-muted underline" onClick={() => setShowMore((value) => !value)}>
            {showMore ? "Hide more" : "More options"}
          </button>
          {showMore ? (
            <div className="space-y-3 rounded-2xl border border-line bg-card p-3">
              <label className="block space-y-1" htmlFor="ff-add-date">
                <span className="text-sm font-medium text-ink">Date</span>
                <input id="ff-add-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className={fieldClass} />
              </label>
            </div>
          ) : null}

          {error ? <p className="text-sm text-short-text">{error}</p> : null}
          <button
            type="submit"
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-ink px-4 text-sm font-medium text-on-ink hover:opacity-90 disabled:opacity-60"
            disabled={pending || readingReceipt}
          >
            {pending ? "Saving…" : "Save"}
          </button>
        </form>
      </div>
    </div>
  );
}
