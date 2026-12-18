"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { HomeView } from "@/vendor/family-finance/index.js";
import { HomeScreen } from "@/vendor/family-finance/react/index.js";
import { HomeQuickPayButton } from "@/components/home-settle-button";
import { MarkPayslipSheet } from "@/components/mark-payslip-sheet";

type PayslipPrompt = NonNullable<HomeView["settle"][number]["payslip"]>;

type PayTarget = {
  kind: "bill" | "loan" | "card";
  id: string;
  month?: string;
  title: string;
  amountMinor: number;
};

function datedId(prefix: string, id: string): { itemId: string; month: string } | null {
  const match = new RegExp(`^${prefix}-(.+)-(\\d{4}-\\d{2})$`).exec(id);
  if (!match?.[1] || !match[2]) return null;
  return { itemId: match[1], month: match[2] };
}

function majorAmount(minor: number): string {
  const major = minor / 100;
  return Number.isInteger(major) ? String(major) : major.toFixed(2);
}

export function SharedHome({ home }: { home: HomeView }) {
  const router = useRouter();
  const [pay, setPay] = useState<PayTarget | null>(null);
  const [payslip, setPayslip] = useState<PayslipPrompt | null>(null);

  const places = home.places.map((place) => ({
    id: place.id,
    name: place.name,
    balance: place.balance,
  }));
  const defaultPlaceId = home.places.find((place) => place.yours)?.id ?? home.places[0]?.id;

  function onAction(action: string, id?: string) {
    const item = id ? home.settle.find((row) => row.id === id) : undefined;

    if (action === "record-payslip" || action === "mark-payslip") {
      if (item?.payslip) {
        setPayslip(item.payslip);
        return;
      }
      const month = id?.match(/(\d{4}-\d{2})$/)?.[1];
      router.push(month ? `/settings/payslip?month=${month}` : "/settings/payslip");
      return;
    }

    if ((action === "settle" || action === "pay-bill" || action === "pay") && id && item?.amount != null) {
      const bill = datedId("bill", id);
      if (bill) {
        setPay({
          kind: "bill",
          id: bill.itemId,
          month: bill.month,
          title: item.label,
          amountMinor: item.amount,
        });
        return;
      }
    }

    if (action === "pay-card" && id?.startsWith("card-") && item?.amount != null) {
      setPay({
        kind: "card",
        id: id.slice("card-".length),
        title: item.label,
        amountMinor: item.amount,
      });
      return;
    }

    if (action === "pay-loan" && id && item?.amount != null) {
      const loan = datedId("loan", id);
      if (loan) {
        setPay({
          kind: "loan",
          id: loan.itemId,
          month: loan.month,
          title: item.label,
          amountMinor: item.amount,
        });
        return;
      }
    }

    if (action === "pay-card") {
      router.push("/plan/cards");
      return;
    }
    if (action === "pay-loan") {
      router.push("/plan/loans");
      return;
    }
    if (action === "settle" || action === "pay-bill" || action === "pay") {
      router.push("/plan/bills");
      return;
    }
    if (action === "settle-invoice") {
      router.push("/work/invoices");
      return;
    }
    if (action === "settle-debt") {
      router.push("/plan/debts");
      return;
    }
    if (id) router.push("/activity");
    else router.refresh();
  }

  return (
    <>
      <HomeScreen
        home={home}
        onNavigate={(route) => {
          router.push(route);
        }}
        onAction={onAction}
      />
      {pay ? (
        <HomeQuickPayButton
          key={`${pay.kind}-${pay.id}-${pay.month ?? ""}`}
          kind={pay.kind}
          id={pay.id}
          month={pay.month}
          title={pay.title}
          amountMinor={pay.amountMinor}
          places={places}
          defaultPlaceId={defaultPlaceId}
          currency={home.currency}
          open
          hideTrigger
          onOpenChange={(next) => {
            if (!next) setPay(null);
          }}
        />
      ) : null}
      {payslip ? (
        <MarkPayslipSheet
          key={`${payslip.templateId}-${payslip.month}`}
          hideTrigger
          defaultOpen
          templateId={payslip.templateId}
          month={payslip.month}
          salaryCurrency={payslip.salaryCurrency}
          booksCurrency={home.currency}
          fxRate={payslip.fxRate ?? null}
          srspBps={payslip.srspBps ?? 0}
          companyBps={payslip.companyBps ?? 0}
          places={places}
          defaultPlaceId={defaultPlaceId}
          lines={payslip.lines.map((line) => ({
            code: line.code,
            label: line.label,
            section: line.section,
            amount: majorAmount(line.amount),
            startMonth: line.startMonth ?? null,
            endMonth: line.endMonth ?? null,
            active: line.active !== false,
          }))}
          onOpenChange={(next) => {
            if (!next) setPayslip(null);
          }}
        />
      ) : null}
    </>
  );
}
