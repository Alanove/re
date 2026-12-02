"use client";

import { useEffect, useState, useTransition } from "react";
import { Zap } from "lucide-react";
import { devSignInAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { isLocalHostname } from "@/lib/dev-auth";

export type DevUserOption = {
  userId: string;
  displayName: string;
  email: string;
  role: string;
};

export function DevLoginPanel({ users }: { users: DevUserOption[] }) {
  const [isLocalClient, setIsLocalClient] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    setIsLocalClient(isLocalHostname(window.location.hostname));
  }, []);

  // Strict client-side guard: dead-code eliminated in production builds
  // and hidden if accessed via any non-localhost hostname.
  if (process.env.NODE_ENV !== "development" || !isLocalClient || users.length === 0) {
    return null;
  }

  function loginAs(userId: string) {
    if (process.env.NODE_ENV !== "development" || !isLocalHostname(window.location.hostname)) {
      return;
    }
    setError(null);
    const fd = new FormData();
    fd.set("userId", userId);
    startTransition(async () => {
      const result = await devSignInAction(fd);
      if (result && !result.ok) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="mt-5 rounded-2xl border border-dashed border-line bg-surface p-3.5">
      <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
        <Zap className="h-3.5 w-3.5" />
        Dev quick login (localhost only)
      </div>
      <div className="space-y-2">
        {users.map((user) => (
          <Button
            key={user.userId}
            type="button"
            variant="secondary"
            className="h-auto w-full justify-between px-3 py-2 text-left"
            disabled={pending}
            onClick={() => loginAs(user.userId)}
          >
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium text-ink">
                {user.displayName}
              </span>
              <span className="block truncate text-xs text-muted">{user.email}</span>
            </span>
            <span className="shrink-0 rounded-full border border-line bg-card px-2 py-0.5 text-[11px] font-medium text-muted">
              {user.role.toLowerCase()}
            </span>
          </Button>
        ))}
      </div>
      {error && <p className="mt-2 text-xs text-short-text">{error}</p>}
    </div>
  );
}
