"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function NameCombobox({
  id,
  name,
  label,
  names,
  placeholder = "Type or pick",
  newLabel = "New person",
}: {
  id: string;
  name: string;
  label: string;
  names: string[];
  placeholder?: string;
  newLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const [query, setQuery] = useState("");
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return names;
    return names.filter((row) => row.toLowerCase().includes(q));
  }, [names, query]);

  function selectName(next: string) {
    setQuery(next);
    setOpen(false);
    setHighlight(-1);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setHighlight((index) => {
        if (filtered.length === 0) return -1;
        const next = index < 0 ? 0 : Math.min(index + 1, filtered.length - 1);
        queueMicrotask(() => {
          listRef.current
            ?.querySelectorAll<HTMLElement>("[data-option]")
            [next]?.scrollIntoView({ block: "nearest" });
        });
        return next;
      });
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setHighlight((index) => {
        if (filtered.length === 0) return -1;
        const next = index <= 0 ? 0 : index - 1;
        queueMicrotask(() => {
          listRef.current
            ?.querySelectorAll<HTMLElement>("[data-option]")
            [next]?.scrollIntoView({ block: "nearest" });
        });
        return next;
      });
      return;
    }
    if (event.key === "Enter" && open && highlight >= 0 && filtered[highlight]) {
      event.preventDefault();
      selectName(filtered[highlight]);
      return;
    }
    if (event.key === "Escape") {
      setOpen(false);
      setHighlight(-1);
    }
  }

  return (
    <div className="relative space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-1">
        <Input
          id={id}
          name={name}
          value={query}
          autoComplete="off"
          placeholder={placeholder}
          required
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setHighlight(-1);
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setOpen(true)}
          onBlur={() => {
            window.setTimeout(() => {
              setOpen(false);
              setHighlight(-1);
            }, 150);
          }}
        />
        <button
          type="button"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-card"
          aria-label={`Show ${label.toLowerCase()}`}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            setOpen((value) => !value);
            setHighlight(-1);
          }}
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>
      {open && (
        <div
          ref={listRef}
          className="absolute z-50 mt-1 max-h-48 w-full overflow-auto rounded-xl border border-line bg-card shadow-card"
        >
          {filtered.length === 0 ? (
            <p className="px-3 py-2 text-sm text-muted">
              {newLabel} “{query.trim() || "…"}”
            </p>
          ) : (
            filtered.map((row, index) => (
              <button
                key={row}
                type="button"
                data-option
                className={cn(
                  "block w-full px-3 py-2 text-left text-sm hover:bg-surface",
                  highlight === index && "bg-surface",
                  row.toLowerCase() === query.trim().toLowerCase() &&
                    highlight !== index &&
                    "bg-ink text-on-ink hover:bg-ink"
                )}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectName(row)}
              >
                {row}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
