"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { CURRENCIES, DEFAULT_CURRENCY, DEFAULT_HOUSEHOLD_NAME, DEFAULT_INVOICE_BRAND } from "../catalog.js";
import type { HouseholdSnapshot } from "../types.js";

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="ff-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function AccountGate({
  pending,
  error,
  onSignUp,
  onLogin,
  onLocal,
  onScan,
}: {
  pending: boolean;
  error: string | null;
  onSignUp: (form: FormData) => void;
  onLogin: (form: FormData) => void;
  onLocal: () => void;
  onScan: () => void;
}) {
  const [panel, setPanel] = useState<"signup" | "login">("signup");
  return (
    <div className="ff-screen">
      <div className="ff-card">
        <h1>Family Finance</h1>
        <p className="lead">Create an account or sign in. The books are kept online for that account.</p>
        <div className="ff-actions" style={{ flexDirection: "row" }}>
          <button type="button" className={panel === "signup" ? "ff-btn" : "ff-btn secondary"} onClick={() => setPanel("signup")}>
            Sign up
          </button>
          <button type="button" className={panel === "login" ? "ff-btn" : "ff-btn secondary"} onClick={() => setPanel("login")}>
            Log in
          </button>
        </div>
        {error ? <p className="ff-error">{error}</p> : null}
        {panel === "signup" ? (
          <form
            key="signup"
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              onSignUp(new FormData(event.currentTarget));
            }}
          >
            <Field label="Household name">
              <input name="householdName" defaultValue={DEFAULT_HOUSEHOLD_NAME} required maxLength={80} />
            </Field>
            <Field label="Your name">
              <input name="name" required maxLength={80} autoComplete="name" />
            </Field>
            <Field label="Email">
              <input name="email" type="email" required autoComplete="username" />
            </Field>
            <Field label="Password">
              <input name="password" type="password" required minLength={8} autoComplete="new-password" />
            </Field>
            <div className="ff-actions">
              <button className="ff-btn" type="submit" disabled={pending}>
                {pending ? "Creating…" : "Create account"}
              </button>
            </div>
          </form>
        ) : (
          <form
            key="login"
            onSubmit={(event: FormEvent<HTMLFormElement>) => {
              event.preventDefault();
              onLogin(new FormData(event.currentTarget));
            }}
          >
            <Field label="Email">
              <input name="email" type="email" required autoComplete="username" />
            </Field>
            <Field label="Password">
              <input name="password" type="password" required autoComplete="current-password" />
            </Field>
            <div className="ff-actions">
              <button className="ff-btn" type="submit" disabled={pending}>
                {pending ? "Checking…" : "Log in"}
              </button>
            </div>
          </form>
        )}
        <div className="ff-actions">
          <button type="button" className="ff-btn secondary" onClick={onLocal}>
            Use this phone
          </button>
          <button type="button" className="ff-btn secondary" onClick={onScan}>
            Scan a code
          </button>
        </div>
      </div>
    </div>
  );
}

export function OpenChoice({
  onLocal,
  onScan,
}: {
  onLocal: () => void;
  onScan: () => void;
}) {
  return (
    <div className="ff-screen">
      <div className="ff-card">
        <h1>Family Finance</h1>
        <p className="lead">Keep the books on this phone, or connect to a site you already use.</p>
        <div className="ff-actions">
          <button type="button" className="ff-btn" onClick={onLocal}>
            Use this phone
          </button>
          <button type="button" className="ff-btn secondary" onClick={onScan}>
            Scan a code
          </button>
        </div>
      </div>
    </div>
  );
}

export function SetupForm({
  pending,
  error,
  onSubmit,
}: {
  pending: boolean;
  error: string | null;
  onSubmit: (form: FormData) => void;
}) {
  return (
    <div className="ff-screen">
      <form
        className="ff-card"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          onSubmit(new FormData(event.currentTarget));
        }}
      >
        <h1>Set up this phone</h1>
        <p className="lead">This creates an empty household on this device.</p>
        {error ? <p className="ff-error">{error}</p> : null}
        <Field label="Household name">
          <input name="householdName" defaultValue={DEFAULT_HOUSEHOLD_NAME} required maxLength={80} />
        </Field>
        <Field label="Your name">
          <input name="name" required maxLength={80} autoComplete="name" />
        </Field>
        <Field label="Email">
          <input name="email" type="email" required autoComplete="username" />
        </Field>
        <Field label="Password">
          <input name="password" type="password" required minLength={8} autoComplete="new-password" />
        </Field>
        <Field label="Books currency">
          <select name="booksCurrency" defaultValue={DEFAULT_CURRENCY}>
            {CURRENCIES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </Field>
        <Field label="Display currency">
          <select name="displayCurrency" defaultValue={DEFAULT_CURRENCY}>
            {CURRENCIES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </Field>
        <Field label="Entry currency">
          <select name="entryCurrency" defaultValue={DEFAULT_CURRENCY}>
            {CURRENCIES.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </Field>
        <Field label="Invoice brand name">
          <input name="invoiceBrandName" defaultValue={DEFAULT_INVOICE_BRAND} required maxLength={80} />
        </Field>
        <div className="ff-actions">
          <button className="ff-btn" type="submit" disabled={pending}>
            {pending ? "Creating…" : "Create household"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function UnlockForm({
  pending,
  error,
  onSubmit,
}: {
  pending: boolean;
  error: string | null;
  onSubmit: (form: FormData) => void;
}) {
  return (
    <div className="ff-screen">
      <form
        className="ff-card"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          onSubmit(new FormData(event.currentTarget));
        }}
      >
        <h1>Open this phone</h1>
        <p className="lead">The books on this device stay here.</p>
        {error ? <p className="ff-error">{error}</p> : null}
        <Field label="Email">
          <input name="email" type="email" required autoComplete="username" />
        </Field>
        <Field label="Password">
          <input name="password" type="password" required autoComplete="current-password" />
        </Field>
        <div className="ff-actions">
          <button className="ff-btn" type="submit" disabled={pending}>
            {pending ? "Checking…" : "Continue"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function HouseholdHome({
  snapshot,
  sourceLabel,
  onLock,
}: {
  snapshot: HouseholdSnapshot;
  sourceLabel: string;
  onLock?: () => void;
}) {
  return (
    <div className="ff-screen">
      <div className="ff-card">
        <p className="ff-muted">{sourceLabel}</p>
        <h1>{snapshot.household.name}</h1>
        <p className="lead">
          {snapshot.owner.name} · books {snapshot.household.booksCurrency} · display {snapshot.household.displayCurrency}
        </p>
        <p className="ff-muted">Invoice brand: {snapshot.household.invoiceBrandName}</p>
        {snapshot.ownPlace ? <p className="ff-muted">Own account: {snapshot.ownPlace.name}</p> : null}
        <h2 style={{ fontSize: "1rem", margin: "1rem 0 0" }}>Categories</h2>
        <ul className="ff-list">
          {snapshot.categories.map((category) => (
            <li key={category.id}>
              {category.name} <span className="ff-muted">{category.kind}</span>
            </li>
          ))}
        </ul>
        {onLock ? (
          <div className="ff-actions">
            <button type="button" className="ff-btn secondary" onClick={onLock}>
              Lock
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ScanForm({
  pending,
  error,
  onSubmit,
  onScan,
}: {
  pending: boolean;
  error: string | null;
  onSubmit: (raw: string) => void;
  onScan?: () => void;
}) {
  const [raw, setRaw] = useState("");
  return (
    <div className="ff-screen">
      <form
        className="ff-card"
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          onSubmit(raw);
        }}
      >
        <h1>Scan a code</h1>
        <p className="lead">Use the code shown under Connect an app on your site. The books stay on that site.</p>
        {error ? <p className="ff-error">{error}</p> : null}
        <Field label="Code">
          <textarea name="code" rows={4} value={raw} onChange={(event) => setRaw(event.target.value)} required />
        </Field>
        <div className="ff-actions">
          {onScan ? (
            <button type="button" className="ff-btn secondary" onClick={onScan}>
              Open the camera
            </button>
          ) : null}
          <button className="ff-btn" type="submit" disabled={pending}>
            {pending ? "Connecting…" : "Connect"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ConnectAppPanel({
  payload,
  qrSvg,
  expiresLabel,
  devices,
  revokeAction,
}: {
  payload: string;
  qrSvg: string;
  expiresLabel: string;
  devices: Array<{ id: string; label: string; createdAt: string }>;
  revokeAction?: (formData: FormData) => void;
}) {
  return (
    <section className="ff-card">
      <h1>Connect an app</h1>
      <p className="lead">Open Family Finance on a phone and scan this code. The phone then uses this site.</p>
      <div className="ff-qr" dangerouslySetInnerHTML={{ __html: qrSvg }} />
      <p className="ff-muted">Expires {expiresLabel}</p>
      <Field label="Or paste this into the phone">
        <textarea readOnly rows={3} value={payload} onFocus={(event) => event.currentTarget.select()} />
      </Field>
      <h2 style={{ fontSize: "1rem" }}>Phones</h2>
      {devices.length === 0 ? <p className="ff-muted">No phone is connected yet.</p> : null}
      <ul className="ff-list">
        {devices.map((device) => (
          <li key={device.id}>
            {device.label}
            <span className="ff-muted"> · {device.createdAt}</span>
            {revokeAction ? (
              <form action={revokeAction} style={{ display: "inline" }}>
                <input type="hidden" name="deviceId" value={device.id} />
                <button type="submit" className="ff-btn secondary" style={{ marginLeft: "0.5rem" }}>
                  Revoke
                </button>
              </form>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
