"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { moveMoneyAction } from "@/app/actions/moves";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatMoney } from "@/lib/money";
import { todayIsoDate } from "@/lib/utils";

export type MoveEndpoint = {
  id: string;
  label: string;
  group: "account" | "savings";
};

function optionLabel(name: string, balance: number, currency: string): string {
  return `${name} · ${formatMoney(balance, currency)}`;
}

export function MoveMoneyForm({
  places,
  pots,
  currency,
}: {
  places: { id: string; name: string; balance: number }[];
  pots: { id: string; name: string; balance: number; currency: string }[];
  currency: string;
}) {
  const endpoints = useMemo<MoveEndpoint[]>(
    () => [
      ...places.map((place) => ({
        id: `place:${place.id}`,
        label: optionLabel(place.name, place.balance, currency),
        group: "account" as const,
      })),
      ...pots.map((pot) => ({
        id: `pot:${pot.id}`,
        label: optionLabel(pot.name, pot.balance, pot.currency),
        group: "savings" as const,
      })),
    ],
    [places, pots, currency]
  );
  const [from, setFrom] = useState(endpoints[0]?.id ?? "");
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setDate(todayIsoDate());
  }, []);

  const fromIsPot = from.startsWith("pot:");
  const destinations = endpoints.filter((row) => {
    if (row.id === from) return false;
    if (fromIsPot && row.group === "savings") return false;
    return true;
  });

  if (places.length < 1 || places.length + pots.length < 2) return null;

  return (
    <form
      className="grid gap-3 rounded-2xl border border-line bg-card p-4 shadow-card sm:grid-cols-2"
      action={(formData) => {
        setError(null);
        startTransition(async () => {
          const result = await moveMoneyAction(formData);
          if (!result.ok) setError(result.error);
        });
      }}
    >
      <div className="sm:col-span-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">Move</h2>
        <p className="mt-1 text-sm text-muted">
          Amount is in {currency}. Savings can move to and from an account, not to another pot.
        </p>
      </div>
      <div className="space-y-1">
        <Label htmlFor="move-from">From</Label>
        <select
          id="move-from"
          name="from"
          value={from}
          onChange={(event) => setFrom(event.target.value)}
          className="h-11 w-full rounded-xl border border-line bg-card px-3"
        >
          <optgroup label="Accounts">
            {endpoints
              .filter((row) => row.group === "account")
              .map((row) => (
                <option key={row.id} value={row.id}>
                  {row.label}
                </option>
              ))}
          </optgroup>
          {pots.length > 0 ? (
            <optgroup label="Savings">
              {endpoints
                .filter((row) => row.group === "savings")
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.label}
                  </option>
                ))}
            </optgroup>
          ) : null}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="move-to">To</Label>
        <select
          id="move-to"
          name="to"
          key={from}
          defaultValue={destinations[0]?.id}
          className="h-11 w-full rounded-xl border border-line bg-card px-3"
        >
          {destinations.some((row) => row.group === "account") ? (
            <optgroup label="Accounts">
              {destinations
                .filter((row) => row.group === "account")
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.label}
                  </option>
                ))}
            </optgroup>
          ) : null}
          {destinations.some((row) => row.group === "savings") ? (
            <optgroup label="Savings">
              {destinations
                .filter((row) => row.group === "savings")
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.label}
                  </option>
                ))}
            </optgroup>
          ) : null}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor="move-amount">Amount ({currency})</Label>
        <Input id="move-amount" name="amount" inputMode="decimal" required />
      </div>
      <div className="space-y-1">
        <Label htmlFor="move-date">Date</Label>
        <Input
          id="move-date"
          name="date"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          required
        />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending || destinations.length === 0}>
          {pending ? "Moving…" : "Move"}
        </Button>
        {error ? <p className="mt-2 text-sm text-short-text">{error}</p> : null}
      </div>
    </form>
  );
}
