"use client";

import { useRouter } from "next/navigation";
import type { HomeView } from "@/vendor/family-finance/index.js";
import { HomeScreen } from "@/vendor/family-finance/react/index.js";

export function SharedHome({ home }: { home: HomeView }) {
  const router = useRouter();

  function onAction(action: string, id?: string) {
    if (action === "record-payslip" || action === "mark-payslip") {
      const month = id?.match(/(\d{4}-\d{2})$/)?.[1];
      router.push(month ? `/settings/payslip?month=${month}` : "/settings/payslip");
      return;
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
    if (id) router.push(`/activity`);
    else router.refresh();
  }

  return (
    <HomeScreen
      home={home}
      onNavigate={(route) => {
        router.push(route);
      }}
      onAction={onAction}
    />
  );
}
