"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { moveMoneyAction } from "@/app/actions/moves";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { booksPerOneUnit, type FxQuote } from "@/lib/fx";
import { formatMoney, fromMinorUnits } from "@/lib/money";
import { todayIsoDate } from "@/lib/utils";

export type MoveEndpoint = {
  id: string;
  label: string;
  group: "person" | "account" | "savings";
};

function optionLabel(name: string, balance: number, currency: string, memberName?: string | null): string {
  const amount = formatMoney(balance, currency);
  if (memberName && memberName !== name) return `${memberName} · ${name} · ${amount}`;
  return `${memberName || name} · ${amount}`;
}

type MovePlace = {
  id: string;
  name: string;
  balance: number;
  memberId?: string | null;
  memberName?: string | null;
};

type MovePot = {
  id: string;
  name: string;
  balance: number;
  currency: string;
  kind: string;
  unitPricePerGram: number;
};

function destinationRows(fromId: string, endpoints: MoveEndpoint[]): MoveEndpoint[] {
  const fromIsPot = fromId.startsWith("pot:");
  return endpoints.filter((row) => {
    if (row.id === fromId) return false;
    if (fromIsPot && row.group === "savings") return false;
    return true;
  });
}

function firstDestination(rows: MoveEndpoint[]): string {
  return rows.find((row) => row.group === "person")?.id ?? rows[0]?.id ?? "";
}

export function MoveMoneyForm({
  places,
  pots,
  rates,
  currency,
  currentMemberId,
}: {
  places: MovePlace[];
  pots: MovePot[];
  rates: FxQuote[];
  currency: string;
  currentMemberId?: string | null;
}) {
  const endpoints = useMemo<MoveEndpoint[]>(
    () => [
      ...places.map((place) => ({
        id: `place:${place.id}`,
        label: optionLabel(place.name, place.balance, currency, place.memberName),
        group: (place.memberId ? "person" : "account") as "person" | "account",
      })),
      ...pots.map((pot) => ({
        id: `pot:${pot.id}`,
        label: optionLabel(pot.name, pot.balance, pot.currency),
        group: "savings" as const,
      })),
    ],
    [places, pots, currency]
  );
  const preferredFrom =
    places.find((place) => place.memberId && place.memberId === currentMemberId)?.id ?? places[0]?.id;
  const initialFrom = preferredFrom ? `place:${preferredFrom}` : endpoints[0]?.id ?? "";
  const [from, setFrom] = useState(initialFrom);
  const [to, setTo] = useState(() => firstDestination(destinationRows(initialFrom, endpoints)));
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setDate(todayIsoDate());
  }, []);

  const destinations = destinationRows(from, endpoints);
  const potId = from.startsWith("pot:") ? from.slice(4) : to.startsWith("pot:") ? to.slice(4) : "";
  const pot = pots.find((row) => row.id === potId) ?? null;
  const needsFx = pot != null && pot.currency.toUpperCase() !== currency.toUpperCase();
  const needsPrice = pot != null && (pot.kind === "GOLD" || pot.kind === "SILVER");
  const savedRate = pot && needsFx ? booksPerOneUnit(currency, pot.currency, rates) : null;
  const savedPrice =
    pot && needsPrice && pot.unitPricePerGram > 0 ? String(fromMinorUnits(pot.unitPricePerGram)) : "";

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
          Amount is in {currency}. To lists every other person’s account in this household. Savings
          can move to and from an account, not to another pot.
        </p>
      </div>
      <div className="space-y-1">
        <Label htmlFor="move-from">From</Label>
        <select
          id="move-from"
          name="from"
          value={from}
          onChange={(event) => {
            const next = event.target.value;
            setFrom(next);
            setTo((current) => {
              const rows = destinationRows(next, endpoints);
              return rows.some((row) => row.id === current) ? current : firstDestination(rows);
            });
          }}
          className="h-11 w-full rounded-xl border border-line bg-card px-3"
        >
          {endpoints.some((row) => row.group === "person") ? (
            <optgroup label="People">
              {endpoints
                .filter((row) => row.group === "person")
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.label}
                  </option>
                ))}
            </optgroup>
          ) : null}
          {endpoints.some((row) => row.group === "account") ? (
            <optgroup label="Accounts">
              {endpoints
                .filter((row) => row.group === "account")
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.label}
                  </option>
                ))}
            </optgroup>
          ) : null}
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
          value={to}
          onChange={(event) => setTo(event.target.value)}
          className="h-11 w-full rounded-xl border border-line bg-card px-3"
        >
          {destinations.some((row) => row.group === "person") ? (
            <optgroup label="People">
              {destinations
                .filter((row) => row.group === "person")
                .map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.label}
                  </option>
                ))}
            </optgroup>
          ) : null}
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
      {pot && (needsFx || needsPrice) ? (
        <div className="space-y-3 sm:col-span-2">
          {needsFx ? (
            <div className="space-y-1">
              <Label htmlFor="move-fx">
                1 {pot.currency} in {currency}
              </Label>
              <Input
                id="move-fx"
                name="fxRate"
                inputMode="decimal"
                required
                key={`${pot.id}-fx`}
                defaultValue={savedRate ?? ""}
                placeholder={`How many ${currency} equal 1 ${pot.currency}`}
              />
              <p className="text-xs text-muted">Saved and used for this move.</p>
            </div>
          ) : null}
          {needsPrice ? (
            <div className="space-y-1">
              <Label htmlFor="move-gram">Price per gram ({pot.currency})</Label>
              <Input
                id="move-gram"
                name="gramPrice"
                inputMode="decimal"
                required
                key={`${pot.id}-gram`}
                defaultValue={savedPrice}
              />
              <p className="text-xs text-muted">
                Weight moved is the amount divided by this price. Saved on the pot.
              </p>
            </div>
          ) : null}
        </div>
      ) : null}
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
