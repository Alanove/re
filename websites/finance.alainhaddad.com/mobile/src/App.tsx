import { Capacitor } from "@capacitor/core";
import { useEffect, useState } from "react";
import {
  BooksError,
  restoreSession,
  setupHousehold,
  unlockHousehold,
  type HomeView,
  type HouseholdSnapshot,
  type HouseholdStore,
} from "@local/family-finance";
import {
  AppFrame,
  FinanceApp,
  HouseholdHome,
  OpenChoice,
  ScanForm,
  setNativeSafeArea,
  SetupForm,
  UnlockForm,
} from "@local/family-finance/react";
import { openBooks } from "./db";
import { clearRemote, connectWithCode, loadRemoteHome, loadRemoteHousehold } from "./remote";

type Mode =
  | { kind: "loading" }
  | { kind: "choice" }
  | { kind: "setup" }
  | { kind: "unlock" }
  | { kind: "scan" }
  | { kind: "home"; snapshot: HouseholdSnapshot; source: string; local: boolean }
  | { kind: "books"; home: HomeView };

const LOCAL_TOKEN = "family-finance.local-token";

export function App() {
  const [books, setBooks] = useState<{ store: HouseholdStore; save: () => Promise<void> } | null>(null);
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
      setBooks(opened);
      const remote = await loadRemoteHousehold();
      if (remote) {
        const home = await loadRemoteHome();
        if (!cancelled && home) {
          setMode({ kind: "books", home });
          return;
        }
        if (!cancelled) setMode({ kind: "home", snapshot: remote.snapshot, source: remote.origin, local: false });
        return;
      }
      const token = localStorage.getItem(LOCAL_TOKEN);
      if (token) {
        const snapshot = await restoreSession(opened.store, token);
        if (snapshot) {
          setMode({ kind: "home", snapshot, source: "On this phone", local: true });
          return;
        }
        localStorage.removeItem(LOCAL_TOKEN);
      }
      setMode((await opened.store.hasHousehold()) ? { kind: "unlock" } : { kind: "choice" });
    })().catch((reason: unknown) => {
      setError(reason instanceof Error ? reason.message : "Could not open the books.");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSetup(form: FormData) {
    if (!books) return;
    setPending(true);
    setError(null);
    try {
      const snapshot = await setupHousehold(books.store, {
        householdName: String(form.get("householdName") ?? ""),
        name: String(form.get("name") ?? ""),
        email: String(form.get("email") ?? ""),
        password: String(form.get("password") ?? ""),
        booksCurrency: String(form.get("booksCurrency") ?? ""),
        displayCurrency: String(form.get("displayCurrency") ?? ""),
        entryCurrency: String(form.get("entryCurrency") ?? ""),
        invoiceBrandName: String(form.get("invoiceBrandName") ?? ""),
      });
      const opened = await unlockHousehold(books.store, String(form.get("email") ?? ""), String(form.get("password") ?? ""));
      localStorage.setItem(LOCAL_TOKEN, opened.token);
      await books.save();
      setMode({ kind: "home", snapshot, source: "On this phone", local: true });
    } catch (reason) {
      setError(reason instanceof BooksError ? reason.message : "Could not create the household.");
    } finally {
      setPending(false);
    }
  }

  async function onUnlock(form: FormData) {
    if (!books) return;
    setPending(true);
    setError(null);
    try {
      const opened = await unlockHousehold(books.store, String(form.get("email") ?? ""), String(form.get("password") ?? ""));
      localStorage.setItem(LOCAL_TOKEN, opened.token);
      await books.save();
      setMode({ kind: "home", snapshot: opened.snapshot, source: "On this phone", local: true });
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
      const home = await loadRemoteHome();
      if (home) {
        setMode({ kind: "books", home });
      } else {
        const snapshot = await loadRemoteHousehold();
        if (!snapshot) throw new Error("Could not connect to the site.");
        setMode({ kind: "home", snapshot: snapshot.snapshot, source: snapshot.origin, local: false });
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not connect.");
    } finally {
      setPending(false);
    }
  }

  async function scanCamera() {
    setError(null);
    const Detector = (window as Window & { BarcodeDetector?: new (options: { formats: string[] }) => { detect: (source: CanvasImageSource) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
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

  async function lock() {
    localStorage.removeItem(LOCAL_TOKEN);
    clearRemote();
    if (books && (await books.store.hasHousehold())) setMode({ kind: "unlock" });
    else setMode({ kind: "choice" });
  }

  return (
    <AppFrame>
      {mode.kind === "loading" ? <div className="ff-screen"><div className="ff-card"><h1>Opening…</h1></div></div> : null}
      {mode.kind === "choice" ? <OpenChoice onLocal={() => setMode({ kind: "setup" })} onScan={() => { setError(null); setMode({ kind: "scan" }); }} /> : null}
      {mode.kind === "setup" ? <SetupForm pending={pending} error={error} onSubmit={(form) => void onSetup(form)} /> : null}
      {mode.kind === "unlock" ? <UnlockForm pending={pending} error={error} onSubmit={(form) => void onUnlock(form)} /> : null}
      {mode.kind === "scan" ? <ScanForm pending={pending} error={error} onSubmit={(raw) => void onConnect(raw)} onScan={() => void scanCamera()} /> : null}
      {mode.kind === "home" ? <HouseholdHome snapshot={mode.snapshot} sourceLabel={mode.source} onLock={() => void lock()} /> : null}
      {mode.kind === "books" ? <FinanceApp home={mode.home} onLock={() => void lock()} /> : null}
      {error && mode.kind === "loading" ? <p className="ff-error">{error}</p> : null}
    </AppFrame>
  );
}
