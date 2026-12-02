"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, Trash2 } from "lucide-react";
import {
  revokeInviteAction,
  updateHouseholdAction,
  updateMemberAction,
  updateProfileAction,
} from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ProfileForm({
  displayName,
  email,
  ownPlaceName,
}: {
  displayName: string;
  email: string;
  ownPlaceName?: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="max-w-lg space-y-4 rounded-2xl border border-line bg-card p-5 shadow-card"
      action={(formData) => {
        setError(null);
        setSaved(false);
        startTransition(async () => {
          const result = await updateProfileAction(formData);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setSaved(true);
          router.refresh();
        });
      }}
    >
      <div>
        <h2 className="font-semibold text-ink">Personal details</h2>
        <p className="text-sm text-muted">Update how your name and login email appear across the app.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="profile-name">Display name</Label>
        <Input
          id="profile-name"
          name="displayName"
          defaultValue={displayName}
          required
          maxLength={80}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="profile-email">Email address</Label>
        <Input
          id="profile-email"
          name="email"
          type="email"
          defaultValue={email}
          required
          maxLength={320}
        />
      </div>
      {ownPlaceName ? (
        <label className="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            name="syncOwnPlace"
            className="h-4 w-4 rounded border-line"
            defaultChecked={ownPlaceName.toLowerCase() === displayName.toLowerCase()}
          />
          <span>
            Also rename my personal account (<span className="text-ink">{ownPlaceName}</span>) to match
          </span>
        </label>
      ) : null}
      {error && <p className="text-sm text-short-text">{error}</p>}
      {saved && (
        <p className="flex items-center gap-1.5 text-sm text-ok-text">
          <Check className="h-4 w-4" />
          Profile updated.
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}

export function HouseholdSettingsForm({
  name,
  invoiceTaxBps,
}: {
  name: string;
  invoiceTaxBps: number;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="max-w-lg space-y-4 rounded-2xl border border-line bg-card p-5 shadow-card"
      action={(formData) => {
        setError(null);
        setSaved(false);
        startTransition(async () => {
          const result = await updateHouseholdAction(formData);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setSaved(true);
          router.refresh();
        });
      }}
    >
      <div>
        <h2 className="font-semibold text-ink">Household details</h2>
        <p className="text-sm text-muted">Shown in the app header and used as default invoice tax.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="household-name">Household name</Label>
        <Input id="household-name" name="name" defaultValue={name} required maxLength={80} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="household-tax">Default invoice tax (%)</Label>
        <Input
          id="household-tax"
          name="invoiceTaxPercent"
          type="number"
          step="0.01"
          min="0"
          max="50"
          defaultValue={(invoiceTaxBps / 100).toString()}
        />
      </div>
      {error && <p className="text-sm text-short-text">{error}</p>}
      {saved && (
        <p className="flex items-center gap-1.5 text-sm text-ok-text">
          <Check className="h-4 w-4" />
          Household updated.
        </p>
      )}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save household"}
      </Button>
    </form>
  );
}

export function MemberCard({
  member,
  isOwner,
  isSelf,
}: {
  member: { id: string; displayName: string; role: string; email: string };
  isOwner: boolean;
  isSelf: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="rounded-2xl border border-line bg-card p-4 shadow-card">
      {!editing ? (
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate font-medium text-ink">{member.displayName}</p>
              {isSelf ? (
                <span className="rounded-full border border-line bg-surface px-2 py-0.5 text-[11px] text-muted">
                  You
                </span>
              ) : null}
            </div>
            <p className="truncate text-sm text-muted">
              {member.role.toLowerCase()} · {member.email}
            </p>
          </div>
          {isOwner && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setEditing(true)}
              aria-label={`Edit ${member.displayName}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      ) : (
        <form
          className="space-y-2.5"
          action={(formData) => {
            setError(null);
            startTransition(async () => {
              const result = await updateMemberAction(formData);
              if (!result.ok) {
                setError(result.error);
                return;
              }
              setEditing(false);
              router.refresh();
            });
          }}
        >
          <input type="hidden" name="memberId" value={member.id} />
          <div className="space-y-1">
            <Label htmlFor={`member-name-${member.id}`}>Display name</Label>
            <Input
              id={`member-name-${member.id}`}
              name="displayName"
              defaultValue={member.displayName}
              required
            />
          </div>
          {member.role !== "OWNER" && (
            <div className="space-y-1">
              <Label htmlFor={`member-role-${member.id}`}>Role</Label>
              <select
                id={`member-role-${member.id}`}
                name="role"
                defaultValue={member.role}
                className="h-10 w-full rounded-xl border border-line bg-card px-3 text-sm"
              >
                <option value="ADULT">Adult (full access)</option>
                <option value="CHILD">Child (own expenses only)</option>
              </select>
            </div>
          )}
          {error && <p className="text-xs text-short-text">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing(false);
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export function RevokeInviteButton({ inviteId }: { inviteId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      size="sm"
      variant="ghost"
      disabled={pending}
      onClick={() => {
        const fd = new FormData();
        fd.set("inviteId", inviteId);
        startTransition(async () => {
          await revokeInviteAction(fd);
          router.refresh();
        });
      }}
    >
      <Trash2 className="h-3.5 w-3.5 text-muted" />
      Revoke
    </Button>
  );
}
