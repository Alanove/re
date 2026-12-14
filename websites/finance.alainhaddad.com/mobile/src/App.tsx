import { Capacitor } from "@capacitor/core";
import { useEffect, useMemo, useState } from "react";
import {
  BooksError,
  DEFAULT_TENANT_ORIGIN,
  createApiBooks,
  createSqliteBooks,
  restoreSession,
  setupHousehold,
  unlockHousehold,
  type BooksWithActions,
  type HouseholdStore,
  type Role,
} from "@local/family-finance";
import {
  AccountGate,
  AppFrame,
  FinanceWorkspace,
  ScanForm,
  setNativeSafeArea,
  SetupForm,
  UnlockForm,
} from "@local/family-finance/react";
import { openBooks } from "./db";
import { clearRemote, connectWithCode, loadRemoteHome, readRemote, signInOnline, signUpOnline } from "./remote";

type Mode =
  | { kind: "loading" }
  | { kind: "welcome" }
  | { kind: "setup" }
  | { kind: "unlock" }
  | { kind: "scan" }
  | { kind: "workspace"; connector: BooksWithActions; displayName: string; role: Role };

const LOCAL_TOKEN = "family-finance.local-token";

export function App() {
  const [storeBooks, setStoreBooks] = useState<{ store: HouseholdStore; save: () => Promise<void> } | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: "loading" });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const plugin = await import("capacitor-plugin-safe-area");
        const insets = await plugin.SafeArea.getSafeAreaInsets();
        setNativeSafeArea(insets.insets, Capacitor.getPlatform());
      } catch {
        if (Capacitor.getPlatform() === "android") {
          setNativeSafeArea({ top: 0, right: 0, bottom: 0, left: 0 }, "android");
        }
      }
      const opened = await openBooks();
      if (cancelled) return;
      setStoreBooks(opened);
      const remote = readRemote();
      if (remote) {
        const home = await loadRemoteHome();
        if (!cancelled && home) {
          setMode({
            kind: "workspace",
            connector: createApiBooks(remote),
            displayName: home.householdName,
            role: "OWNER",
          });
          return;
        }
        clearRemote();
      }
      const token = localStorage.getItem(LOCAL_TOKEN);
      if (token) {
        const snapshot = await restoreSession(opened.store, token);
        if (snapshot) {
          setMode({
            kind: "workspace",
            connector: createSqliteBooks(opened.store, opened.save),
            displayName: snapshot.owner.name,
            role: (snapshot.owner.role as Role) || "OWNER",
          });
          return;
        }
        localStorage.removeItem(LOCAL_TOKEN);
      }
      setMode({ kind: "welcome" });
    })().catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : "Could not open the books.");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function openRemoteWorkspace() {
    const remote = readRemote();
    if (!remote) throw new Error("Could not open the books.");
    const home = await loadRemoteHome();
    if (!home) throw new Error("Could not open the books.");
    setMode({
      kind: "workspace",
      connector: createApiBooks(remote),
      displayName: home.householdName,
      role: "OWNER",
    });
  }

  async function onSignUp(form: FormData) {
    setPending(true);
    setError(null);
    try {
      await signUpOnline(DEFAULT_TENANT_ORIGIN, {
        householdName: String(form.get("householdName") ?? ""),
        name: String(form.get("name") ?? ""),
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
      });
      await openRemoteWorkspace();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create the account.");
    } finally {
      setPending(false);
    }
  }

  async function onLogin(form: FormData) {
    setPending(true);
    setError(null);
    try {
      await signInOnline(DEFAULT_TENANT_ORIGIN, {
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
      });
      await openRemoteWorkspace();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not log in.");
    } finally {
      setPending(false);
    }
  }

  async function useThisPhone() {
    if (!storeBooks) return;
    setError(null);
    setMode((await storeBooks.store.hasHousehold()) ? { kind: "unlock" } : { kind: "setup" });
  }

  async function onSetup(form: FormData) {
    if (!storeBooks) return;
    setPending(true);
    setError(null);
    try {
      await setupHousehold(storeBooks.store, {
        householdName: String(form.get("householdName") ?? ""),
        name: String(form.get("name") ?? ""),
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
        booksCurrency: String(form.get("booksCurrency") ?? ""),
        displayCurrency: String(form.get("displayCurrency") ?? ""),
        entryCurrency: String(form.get("entryCurrency") ?? ""),
        invoiceBrandName: String(form.get("invoiceBrandName") ?? ""),
      });
      const opened = await unlockHousehold(
        storeBooks.store,
        String(form.get("email") ?? ""),
        String(form.get("password") ?? "")
      );
      localStorage.setItem(LOCAL_TOKEN, opened.token);
      await storeBooks.save();
      setMode({
        kind: "workspace",
        connector: createSqliteBooks(storeBooks.store, storeBooks.save),
        displayName: opened.snapshot.owner.name,
        role: (opened.snapshot.owner.role as Role) || "OWNER",
      });
    } catch (reason) {
      setError(reason instanceof BooksError ? reason.message : "Could not create the household.");
    } finally {
      setPending(false);
    }
  }

  async function onUnlock(form: FormData) {
    if (!storeBooks) return;
    setPending(true);
    setError(null);
    try {
      const opened = await unlockHousehold(
        storeBooks.store,
        String(form.get("email") ?? ""),
        String(form.get("password") ?? "")
      );
      localStorage.setItem(LOCAL_TOKEN, opened.token);
      await storeBooks.save();
      setMode({
        kind: "workspace",
        connector: createSqliteBooks(storeBooks.store, storeBooks.save),
        displayName: opened.snapshot.owner.name,
        role: (opened.snapshot.owner.role as Role) || "OWNER",
      });
    } catch (reason) {
      setError(reason instanceof BooksError ? reason.message : "Could not open the books.");
    } finally {
      setPending(false);
    }
  }

  async function onConnect(raw: string) {
    setPending(true);
    setError(null);
    try {
      await connectWithCode(raw);
      await openRemoteWorkspace();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not connect.");
    } finally {
      setPending(false);
    }
  }

  async function scanCamera() {
    setError(null);
    const Detector = (
      window as Window & {
        BarcodeDetector?: new (options: { formats: string[] }) => {
          detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>>;
        };
      }
    ).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      setError("Paste the code from the site. This view has no camera scanner.");
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    const video = document.createElement("video");
    video.srcObject = stream;
    await video.play();
    const detector = new Detector({ formats: ["qr_code"] });
    const started = Date.now();
    let found = "";
    while (!found && Date.now() - started < 15000) {
      const codes = await detector.detect(video);
      found = codes[0]?.rawValue ?? "";
      if (!found) await new Promise((resolve) => setTimeout(resolve, 250));
    }
    stream.getTracks().forEach((track) => track.stop());
    if (!found) {
      setError("No code was found. Paste it instead.");
      return;
    }
    await onConnect(found);
  }

  function lock() {
    localStorage.removeItem(LOCAL_TOKEN);
    clearRemote();
    setMode({ kind: "welcome" });
  }

  const workspace = useMemo(() => (mode.kind === "workspace" ? mode : null), [mode]);

  return (
    <AppFrame>
      {mode.kind === "loading" ? (
        <div className="ff-screen">
          <div className="ff-card">
            <h1>Opening…</h1>
          </div>
        </div>
      ) : null}
      {mode.kind === "welcome" ? (
        <AccountGate
          pending={pending}
          error={error}
          onSignUp={(form) => void onSignUp(form)}
          onLogin={(form) => void onLogin(form)}
          onLocal={() => void useThisPhone()}
          onScan={() => {
            setError(null);
            setMode({ kind: "scan" });
          }}
        />
      ) : null}
      {mode.kind === "setup" ? <SetupForm pending={pending} error={error} onSubmit={(form) => void onSetup(form)} /> : null}
      {mode.kind === "unlock" ? <UnlockForm pending={pending} error={error} onSubmit={(form) => void onUnlock(form)} /> : null}
      {mode.kind === "scan" ? (
        <ScanForm pending={pending} error={error} onSubmit={(raw) => void onConnect(raw)} onScan={() => void scanCamera()} />
      ) : null}
      {workspace ? (
        <FinanceWorkspace
          books={workspace.connector}
          displayName={workspace.displayName}
          role={workspace.role}
          onLock={lock}
        />
      ) : null}
      {error && mode.kind === "loading" ? <p className="ff-error">{error}</p> : null}
    </AppFrame>
  );
}
