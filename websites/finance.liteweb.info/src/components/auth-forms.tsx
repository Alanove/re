"use client";

import { useActionState } from "react";
import { signInAction, signUpAction, type ActionResult } from "@/app/actions/auth";

function ErrorLine({ state }: { state: ActionResult | null }) {
  if (!state || state.ok) return null;
  return <p className="ff-error">{state.error}</p>;
}

export function SignInForm() {
  const [state, action, pending] = useActionState(signInAction, null);
  return (
    <form className="ff-card" action={action}>
      <h1>Sign in</h1>
      <p className="lead">The family books on finance.liteweb.info.</p>
      <ErrorLine state={state} />
      <label className="ff-field">
        <span>Email</span>
        <input name="email" type="email" required autoComplete="username" />
      </label>
      <label className="ff-field">
        <span>Password</span>
        <input name="password" type="password" required autoComplete="current-password" />
      </label>
      <div className="ff-actions">
        <button className="ff-btn" type="submit" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </div>
    </form>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUpAction, null);
  return (
    <form className="ff-card" action={action}>
      <h1>Create a family</h1>
      <p className="lead">This starts a new tenant and leaves every other family alone.</p>
      <ErrorLine state={state} />
      <label className="ff-field">
        <span>Family name</span>
        <input name="householdName" required maxLength={80} defaultValue="Our household" />
      </label>
      <label className="ff-field">
        <span>Your name</span>
        <input name="name" required maxLength={80} autoComplete="name" />
      </label>
      <label className="ff-field">
        <span>Email</span>
        <input name="email" type="email" required autoComplete="username" />
      </label>
      <label className="ff-field">
        <span>Password</span>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" />
      </label>
      <div className="ff-actions">
        <button className="ff-btn" type="submit" disabled={pending}>
          {pending ? "Creating…" : "Create family"}
        </button>
      </div>
    </form>
  );
}
