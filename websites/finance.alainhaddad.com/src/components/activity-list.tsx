"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Camera } from "lucide-react";
import {
  EditActivityDialog,
  type EditableActivity,
} from "@/components/edit-activity-dialog";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export type ActivityListRow =
  | (EditableActivity & {
      label: string;
      meta: string;
      positive: boolean;
      balanceAfter?: number | null;
      balanceLabel?: string;
      sortTime: number;
    })
  | {
      type: "move";
      id: string;
      date: string;
      label: string;
      meta: string;
      amount: number;
      positive: boolean;
      balanceAfter?: number | null;
      balanceLabel?: string;
      sortTime: number;
    };

export function ActivityList({
  rows,
  currency,
  categories,
  businesses,
  customers,
  moneyPlaces,
  emptyHint = "Use Add to record the first amount, or widen the date range.",
}: {
  rows: ActivityListRow[];
  currency: string;
  categories: { id: string; name: string; requiresBusiness: boolean }[];
  businesses: { id: string; name: string }[];
  customers: { id: string; name: string }[];
  moneyPlaces: { id: string; name: string; balance: number; memberId: string | null }[];
  emptyHint?: string;
}) {
  const [selected, setSelected] = useState<EditableActivity | null>(null);
  const [open, setOpen] = useState(false);

  function openRow(row: ActivityListRow) {
    if (row.type === "move") return;
    if (row.type === "income") {
      setSelected({
        type: "income",
        id: row.id,
        amount: row.amount,
        date: row.date,
        description: row.description,
        kind: row.kind,
        customerId: row.customerId,
        customerName: row.customerName,
        moneyPlaceId: row.moneyPlaceId,
        locked: row.locked,
        lockReason: row.lockReason,
        canDelete: row.canDelete,
        paymentId: row.paymentId,
      });
    } else {
      setSelected({
        type: "expense",
        id: row.id,
        amount: row.amount,
        date: row.date,
        description: row.description,
        categoryId: row.categoryId,
        categoryName: row.categoryName,
        businessId: row.businessId,
        funding: row.funding,
        moneyPlaceId: row.moneyPlaceId,
        amountEditable: row.amountEditable,
        hasReceipt: row.hasReceipt,
        locked: row.locked,
        lockReason: row.lockReason,
        canDelete: row.canDelete,
      });
    }
    setOpen(true);
  }

  if (rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-card/60 p-8 text-center">
        <p className="font-medium">No activity matches these filters</p>
        <p className="mt-1 text-sm text-muted">{emptyHint}</p>
      </div>
    );
  }

  const grouped: { date: string; items: ActivityListRow[] }[] = [];
  for (const row of rows) {
    const last = grouped[grouped.length - 1];
    if (last && last.date === row.date) {
      last.items.push(row);
    } else {
      grouped.push({ date: row.date, items: [row] });
    }
  }

  return (
    <>
      <div className="space-y-4">
        {grouped.map((group) => (
          <section key={group.date} className="space-y-2">
            <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-muted">
              {group.date}
            </h2>
            <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card shadow-card">
              {group.items.map((row) => {
                const Icon =
                  row.type === "move"
                    ? ArrowLeftRight
                    : row.positive
                      ? ArrowDownLeft
                      : ArrowUpRight;

                const body = (
                  <>
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line",
                          row.type === "move"
                            ? "bg-surface text-muted"
                            : row.positive
                              ? "bg-ok/10 text-ok-text border-ok/20"
                              : "bg-surface text-ink"
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-ink">
                          {row.label}
                          {row.type === "expense" && row.hasReceipt ? (
                            <Camera
                              className="ml-1.5 inline h-3.5 w-3.5 text-muted"
                              aria-label="Has receipt"
                            />
                          ) : null}
                        </p>
                        {row.meta ? (
                          <p className="truncate text-xs text-muted">{row.meta}</p>
                        ) : null}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={cn(
                          "tabular text-sm font-semibold sm:text-base",
                          row.positive ? "text-ok-text" : "text-ink"
                        )}
                      >
                        {row.positive ? "+" : "−"}
                        {formatMoney(row.amount, currency)}
                      </p>
                      {row.balanceAfter != null ? (
                        <p className="tabular text-xs text-muted">
                          {row.balanceLabel ?? "bal"} {formatMoney(row.balanceAfter, currency)}
                        </p>
                      ) : null}
                    </div>
                  </>
                );

                if (row.type === "move") {
                  return (
                    <div
                      key={`${row.type}-${row.id}`}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                    >
                      {body}
                    </div>
                  );
                }
                return (
                  <button
                    key={`${row.type}-${row.id}`}
                    type="button"
                    onClick={() => openRow(row)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-surface/80"
                  >
                    {body}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
      <EditActivityDialog
        row={selected}
        open={open}
        onOpenChange={setOpen}
        categories={categories}
        businesses={businesses}
        customers={customers}
        moneyPlaces={moneyPlaces}
        currency={currency}
      />
    </>
  );
}
