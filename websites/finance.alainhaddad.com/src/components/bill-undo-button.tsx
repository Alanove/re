"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { undoBillPaymentResultAction } from "@/app/actions/plan";
import { Button } from "@/components/ui/button";

/** Two-step undo for one bill month: removes the settlement and reopens the month. */
export function BillUndoButton({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleUndo() {
    setError(null);
    const fd = new FormData();
    fd.set("paymentId", paymentId);
    startTransition(async () => {
      const result = await undoBillPaymentResultAction(fd);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setConfirming(false);
      router.refresh();
    });
  }

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink"
      >
        <RotateCcw className="h-3 w-3" />
        Undo this month
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-xs text-muted">
        This removes the payment. If it came from an account, the money goes back.
      </p>
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" variant="danger" disabled={pending} onClick={handleUndo}>
          {pending ? "Undoing…" : "Confirm undo"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => setConfirming(false)}
        >
          Cancel
        </Button>
      </div>
      {error && <p className="text-sm text-short-text">{error}</p>}
    </div>
  );
}
