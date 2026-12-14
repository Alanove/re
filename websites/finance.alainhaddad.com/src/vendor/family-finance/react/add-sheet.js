"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { cn } from "./cn.js";
const fieldClass = "h-11 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink";
const RECEIPT_MAX_BYTES = 8 * 1024 * 1024;
function todayIso() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
}
function minorAmount(value) {
    const number = Number(value.replace(/,/g, "").trim());
    if (!Number.isFinite(number) || number <= 0)
        return null;
    const minor = Math.round(number * 100);
    return minor > 0 ? minor : null;
}
function receiptMime(file) {
    const type = file.type.toLowerCase();
    if (type === "image/jpeg" || type === "image/jpg")
        return "image/jpeg";
    if (type === "image/png" || type === "image/webp")
        return type;
    const name = file.name.toLowerCase();
    if (name.endsWith(".png"))
        return "image/png";
    if (name.endsWith(".webp"))
        return "image/webp";
    if (name.endsWith(".jpg") || name.endsWith(".jpeg"))
        return "image/jpeg";
    return null;
}
function readFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === "string")
                resolve(reader.result);
            else
                reject(new Error("Could not read that receipt."));
        };
        reader.onerror = () => reject(new Error("Could not read that receipt."));
        reader.readAsDataURL(file);
    });
}
function chosen(id, rows, fallback = "") {
    return rows.some((row) => row.id === id) ? id : (rows[0]?.id ?? fallback);
}
export function AddSheet({ open, onClose, onSubmit, currency, places, categories, debts, canIncome, canDebt, }) {
    const [kind, setKind] = useState("expense");
    const [incomeKind, setIncomeKind] = useState("SALARY");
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
    const [error, setError] = useState(null);
    const [pending, setPending] = useState(false);
    const [readingReceipt, setReadingReceipt] = useState(false);
    const [receiptDataUrl, setReceiptDataUrl] = useState("");
    const [receiptName, setReceiptName] = useState("");
    const choices = useMemo(() => [
        { id: "expense", label: "Expense", show: true },
        { id: "income", label: "Income", show: canIncome },
        { id: "transfer", label: "Transfer", show: places.length > 1 },
        { id: "borrowed", label: "Borrow", show: canDebt },
        { id: "repay", label: "Pay back", show: canDebt && debts.length > 0 },
    ].filter((choice) => choice.show), [canDebt, canIncome, debts.length, places.length]);
    useEffect(() => {
        if (!open)
            return;
        function onKey(event) {
            if (event.key === "Escape")
                onClose();
        }
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [open, onClose]);
    useEffect(() => {
        if (!choices.some((choice) => choice.id === kind))
            setKind("expense");
    }, [choices, kind]);
    const categoryValue = chosen(categoryId, categories);
    const placeValue = chosen(placeId, places);
    const fromValue = chosen(fromId, places);
    const toChoices = places.filter((place) => place.id !== fromValue);
    const toValue = chosen(toId, toChoices);
    const debtValue = chosen(debtId, debts);
    const title = kind === "expense"
        ? "Add expense"
        : kind === "income"
            ? "Add income"
            : kind === "transfer"
                ? "Transfer money"
                : kind === "borrowed"
                    ? "Borrow from someone"
                    : "Pay back someone";
    function switchKind(next) {
        setKind(next);
        setError(null);
        setShowMore(false);
    }
    function clearReceipt() {
        setReceiptDataUrl("");
        setReceiptName("");
    }
    async function onReceipt(file) {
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
            if (!payload)
                throw new Error("Could not read that receipt.");
            setReceiptDataUrl(`data:${mime};base64,${payload}`);
            setReceiptName(file.name);
        }
        catch (err) {
            clearReceipt();
            setError(err instanceof Error ? err.message : "Could not read that receipt.");
        }
        finally {
            setReadingReceipt(false);
        }
    }
    async function submit(event) {
        event.preventDefault();
        if (pending)
            return;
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
        const fields = { amount: amount.trim(), date: dateValue };
        const text = description.trim();
        if (text && kind !== "transfer")
            fields.description = text;
        let action = "add-expense";
        if (kind === "expense") {
            action = "add-expense";
            fields.funding = "OWN";
            fields.categoryId = categoryValue;
            if (placeValue)
                fields.moneyPlaceId = placeValue;
            if (receiptDataUrl)
                fields.receiptDataUrl = receiptDataUrl;
        }
        else if (kind === "income") {
            action = "add-income";
            fields.kind = incomeKind;
            if (placeValue)
                fields.moneyPlaceId = placeValue;
        }
        else if (kind === "transfer") {
            action = "add-transfer";
            fields.fromPlaceId = fromValue;
            fields.toPlaceId = toValue;
            if (note.trim())
                fields.note = note.trim();
        }
        else if (kind === "borrowed") {
            action = "add-borrow";
            fields.person = person.trim();
            if (placeValue)
                fields.moneyPlaceId = placeValue;
        }
        else {
            action = "add-repay";
            fields.debtId = debtValue;
            if (placeValue)
                fields.moneyPlaceId = placeValue;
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
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Could not save.");
        }
        finally {
            setPending(false);
        }
    }
    if (!open)
        return null;
    return (_jsxs("div", { className: "fixed inset-0 z-[70]", children: [_jsx("button", { type: "button", className: "absolute inset-0 bg-ink/40", "aria-label": "Close", onClick: onClose }), _jsxs("div", { role: "dialog", "aria-modal": "true", "aria-labelledby": "ff-add-title", className: "absolute inset-x-0 bottom-0 mx-auto max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-3xl", children: [_jsx("button", { type: "button", className: "absolute right-4 top-4 rounded-full p-1 text-muted hover:bg-card", onClick: onClose, "aria-label": "Close", children: _jsx(X, { className: "h-5 w-5" }) }), _jsxs("div", { className: "mb-4 pr-8", children: [_jsx("h2", { id: "ff-add-title", className: "text-lg font-semibold text-ink", children: title }), _jsx("p", { className: "text-sm text-muted", children: "Pick what you're recording below. Extra fields sit under More." })] }), choices.length > 1 ? (_jsx("div", { role: "tablist", "aria-label": "Record type", className: "mb-4 flex gap-1 overflow-x-auto rounded-2xl border border-line bg-card p-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", children: choices.map((choice) => (_jsx("button", { type: "button", role: "tab", "aria-selected": kind === choice.id, onClick: () => switchKind(choice.id), className: cn("flex-1 shrink-0 rounded-xl px-2.5 py-2 text-xs font-medium whitespace-nowrap transition", kind === choice.id ? "bg-ink text-on-ink shadow-sm" : "text-muted hover:text-ink"), children: choice.label }, choice.id))) })) : null, _jsxs("form", { onSubmit: (event) => void submit(event), className: "space-y-3", children: [_jsxs("label", { className: "block space-y-1", htmlFor: "ff-add-amount", children: [_jsxs("span", { className: "text-sm font-medium text-ink", children: [kind === "borrowed" ? "Amount borrowed" : "Amount", " ", _jsx("span", { className: "font-normal text-muted", children: currency })] }), _jsx("input", { id: "ff-add-amount", inputMode: "decimal", placeholder: "0.00", required: true, autoFocus: true, value: amount, onChange: (event) => setAmount(event.target.value), className: fieldClass }, kind)] }), kind === "transfer" ? (_jsxs("label", { className: "block space-y-1", htmlFor: "ff-add-note", children: [_jsx("span", { className: "text-sm font-medium text-ink", children: "Note (optional)" }), _jsx("input", { id: "ff-add-note", value: note, placeholder: "e.g. ATM withdrawal", onChange: (event) => setNote(event.target.value), className: fieldClass })] })) : (_jsxs("label", { className: "block space-y-1", htmlFor: "ff-add-description", children: [_jsx("span", { className: "text-sm font-medium text-ink", children: "Description" }), _jsx("input", { id: "ff-add-description", value: description, maxLength: 200, placeholder: "One line (optional)", onChange: (event) => setDescription(event.target.value), className: fieldClass }, `desc-${kind}`)] })), kind === "transfer" && places.length > 1 ? (_jsxs("div", { className: "grid gap-3 sm:grid-cols-2", children: [_jsxs("label", { className: "block space-y-1", htmlFor: "ff-add-from", children: [_jsx("span", { className: "text-sm font-medium text-ink", children: "From" }), _jsx("select", { id: "ff-add-from", value: fromValue, required: true, onChange: (event) => {
                                                    const nextFrom = event.target.value;
                                                    setFromId(nextFrom);
                                                    if (toValue === nextFrom) {
                                                        setToId(places.find((place) => place.id !== nextFrom)?.id ?? "");
                                                    }
                                                }, className: fieldClass, children: places.map((place) => (_jsx("option", { value: place.id, children: place.name }, place.id))) })] }), _jsxs("label", { className: "block space-y-1", htmlFor: "ff-add-to", children: [_jsx("span", { className: "text-sm font-medium text-ink", children: "To" }), _jsx("select", { id: "ff-add-to", value: toValue, required: true, onChange: (event) => setToId(event.target.value), className: fieldClass, children: toChoices.map((place) => (_jsx("option", { value: place.id, children: place.name }, place.id))) })] })] })) : null, kind !== "transfer" && places.length > 0 ? (_jsxs("label", { className: "block space-y-1", htmlFor: "ff-add-place", children: [_jsx("span", { className: "text-sm font-medium text-ink", children: kind === "income" || kind === "borrowed" ? "Into account" : "From account" }), _jsx("select", { id: "ff-add-place", value: placeValue, onChange: (event) => setPlaceId(event.target.value), className: fieldClass, children: places.map((place) => (_jsx("option", { value: place.id, children: place.name }, place.id))) })] })) : null, kind === "income" ? (_jsxs("label", { className: "block space-y-1", htmlFor: "ff-add-kind", children: [_jsx("span", { className: "text-sm font-medium text-ink", children: "Kind" }), _jsxs("select", { id: "ff-add-kind", value: incomeKind, onChange: (event) => setIncomeKind(event.target.value), className: fieldClass, children: [_jsx("option", { value: "SALARY", children: "Salary" }), _jsx("option", { value: "FREELANCE", children: "Freelance" }), _jsx("option", { value: "OTHER", children: "Other" })] })] })) : null, kind === "expense" ? (_jsxs(_Fragment, { children: [categories.length === 0 ? (_jsx("p", { className: "text-sm text-muted", children: "Add a category before recording an expense." })) : (_jsxs("label", { className: "block space-y-1", htmlFor: "ff-add-category", children: [_jsx("span", { className: "text-sm font-medium text-ink", children: "Category" }), _jsx("select", { id: "ff-add-category", value: categoryValue, required: true, onChange: (event) => setCategoryId(event.target.value), className: fieldClass, children: categories.map((category) => (_jsx("option", { value: category.id, children: category.name }, category.id))) })] })), _jsxs("div", { className: "space-y-2", children: [_jsx("span", { className: "text-sm font-medium text-ink", children: "Receipt" }), receiptDataUrl ? (_jsxs("div", { className: "relative overflow-hidden rounded-2xl border border-line bg-card", children: [_jsx("img", { src: receiptDataUrl, alt: "Receipt preview", className: "max-h-48 w-full bg-surface object-contain" }), _jsx("button", { type: "button", className: "absolute right-2 top-2 rounded-full bg-card/90 p-1.5 text-muted shadow-card hover:text-ink", "aria-label": "Remove receipt", onClick: clearReceipt, children: _jsx(X, { className: "h-4 w-4" }) })] })) : null, _jsx("input", { type: "file", accept: "image/jpeg,image/png,image/webp", capture: "environment", "aria-label": "Receipt photo", className: "block w-full text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-card file:px-3 file:py-2 file:text-sm file:font-medium file:text-ink", onChange: (event) => {
                                                    const file = event.target.files?.[0];
                                                    if (file)
                                                        void onReceipt(file);
                                                } }), receiptName ? _jsx("p", { className: "text-xs text-muted", children: readingReceipt ? "Reading photo…" : receiptName }) : null] })] })) : null, kind === "borrowed" ? (_jsxs("label", { className: "block space-y-1", htmlFor: "ff-add-person", children: [_jsx("span", { className: "text-sm font-medium text-ink", children: "From whom" }), _jsx("input", { id: "ff-add-person", value: person, required: true, maxLength: 80, placeholder: "Name", onChange: (event) => setPerson(event.target.value), className: fieldClass })] })) : null, kind === "repay" ? (_jsxs("label", { className: "block space-y-1", htmlFor: "ff-add-debt", children: [_jsx("span", { className: "text-sm font-medium text-ink", children: "To whom" }), _jsx("select", { id: "ff-add-debt", value: debtValue, required: true, onChange: (event) => setDebtId(event.target.value), className: fieldClass, children: debts.map((debt) => (_jsx("option", { value: debt.id, children: debt.person }, debt.id))) })] })) : null, _jsx("button", { type: "button", className: "text-sm font-medium text-muted underline", onClick: () => setShowMore((value) => !value), children: showMore ? "Hide more" : "More options" }), showMore ? (_jsx("div", { className: "space-y-3 rounded-2xl border border-line bg-card p-3", children: _jsxs("label", { className: "block space-y-1", htmlFor: "ff-add-date", children: [_jsx("span", { className: "text-sm font-medium text-ink", children: "Date" }), _jsx("input", { id: "ff-add-date", type: "date", value: date, onChange: (event) => setDate(event.target.value), className: fieldClass })] }) })) : null, error ? _jsx("p", { className: "text-sm text-short-text", children: error }) : null, _jsx("button", { type: "submit", className: "inline-flex h-11 w-full items-center justify-center rounded-xl bg-ink px-4 text-sm font-medium text-on-ink hover:opacity-90 disabled:opacity-60", disabled: pending || readingReceipt, children: pending ? "Saving…" : "Save" })] })] })] }));
}
