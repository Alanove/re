/**
 * Screenshots of the local family-finance app for the LiteWeb product page.
 * Replaces amounts, account names, and people before any JPEG is written.
 *
 * Requires the app on http://localhost:3100 (npm run dev in websites/finance.alainhaddad.com).
 */
const fs = require("fs");
const path = require("path");

const localBrowsers = path.join(process.env.USERPROFILE || "", "AppData", "Local", "ms-playwright");
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync(localBrowsers)) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = localBrowsers;
}

const { chromium } = require("playwright");

const OUT_DIR = path.join(__dirname, "..", "html", "images");
const BASE = process.env.FINANCE_URL || "http://localhost:3100";
const SHOTS = [
  { path: "/", file: "product-finance-home.jpg" },
  { path: "/plan/bills", file: "product-finance-bills.jpg" },
  { path: "/reports", file: "product-finance-reports.jpg" },
  { path: "/work/invoices", file: "product-finance-invoices.jpg" },
];

const KEEP = new Set(
  [
    "home", "activity", "plan", "money", "work", "reports", "settings", "add",
    "overview", "cash", "manage", "safe to spend", "still owe", "move money →", "move money",
    "how this is calculated", "cash on hand", "unpaid loans this month", "open card balances",
    "unpaid bills this month", "forecast set-aside this month", "includes open card balances.",
    "coming up", "recent", "recent activity", "all activity", "all invoices", "open plan",
    "to settle", "invoices awaiting payment", "mark received", "new bill", "name", "amount",
    "due day of month", "category", "end month (optional)", "add bill", "edit", "undo this month",
    "forecast", "position", "profile & settings", "dark", "light", "system", "night",
    "rent, school, internet, and other monthly bills.",
    "leave blank if the bill has no end date.",
    "collect open balances in one click or issue a new invoice.",
    "search customer or inv-#", "new invoice", "this week", "last week", "this month", "last month",
    "this year", "last year", "more", "family finance", "bills", "monthly loans", "people you owe", "cards",
    "businesses", "categories", "invoices", "renewals", "customers", "settled", "prices",
    "overview", "cashflow", "income", "spending", "savings", "obligations", "sign in",
    "profile", "household", "pay", "pay card", "no bills yet", "nothing due",
  ].map((s) => s.toLowerCase())
);

async function redact(page) {
  await page.evaluate((keepList) => {
    const keep = new Set(keepList);
    const moneySamples = ["$1,240.00", "$86.50", "$430.00", "$2,150.00", "$64.00", "$980.00", "$15.75", "$320.00", "$540.00", "$72.40"];
    const labelSamples = ["Rent", "Groceries", "School fees", "Client invoice", "Savings", "Card payment", "Utilities", "Studio", "Supplies", "Clinic"];
    let moneyN = 0;
    let labelN = 0;
    const nextMoney = () => moneySamples[moneyN++ % moneySamples.length];
    const nextLabel = () => labelSamples[labelN++ % labelSamples.length];

    document.querySelectorAll(".tabular").forEach((el) => {
      el.textContent = nextMoney();
    });

    document.querySelectorAll("input, textarea").forEach((el) => {
      const type = (el.getAttribute("type") || "text").toLowerCase();
      if (["hidden", "checkbox", "radio", "search", "button", "submit"].includes(type)) return;
      const sample = type === "number" ? "24" : "24.00";
      el.value = sample;
      el.setAttribute("value", sample);
    });

    const nameNodes = document.querySelectorAll("header span.truncate, span.max-w-\\[7rem\\]");
    nameNodes.forEach((el) => {
      el.textContent = "Alex Morgan";
    });

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const parent = node.parentElement;
      if (!parent || parent.closest("script, style, noscript, .tabular")) continue;
      const raw = node.nodeValue || "";
      if (!raw.trim()) continue;
      const key = raw.trim().toLowerCase().replace(/\s+/g, " ");
      if (keep.has(key)) continue;
      let next = raw.replace(/\b[A-Z][a-z]+(?:\s+[A-Z][a-z'.-]+)+\b/g, "Alex Morgan");
      next = next.replace(/\b[A-Z]{3,}\b/g, (token) => (token === "INV" ? token : "Studio"));
      next = next
        .replace(/\b(?:USD|EUR|LBP|GBP)\s?-?\d[\d,]*(?:\.\d+)?/gi, nextMoney)
        .replace(/[$€£]\s?-?\d[\d,]*(?:\.\d+)?/g, nextMoney)
        .replace(/\b\d{1,3}(?:,\d{3})+(?:\.\d+)?\b/g, nextMoney)
        .replace(/\b\d+\.\d{2}\b/g, nextMoney)
        .replace(/\b[\w.+-]+@[\w.-]+\.\w+\b/g, "sample@example.com");
      next = next.replace(/\b\d[\d,]*(?:\.\d+)?\b/g, (match) => (/^20[12]\d$/.test(match) || match.length < 2 ? match : "24"));
      const trimmed = next.trim();
      if (
        next === raw &&
        !/^(january|february|march|april|may|june|july|august|september|october|november|december)$/i.test(trimmed) &&
        !parent.closest("nav, header, button, h1, h2, h3, label, summary") &&
        (/^[A-Z][a-zA-Z'.-]{2,}$/.test(trimmed) || /^[A-Z]{2,6}$/.test(trimmed))
      ) {
        next = raw.replace(trimmed, nextLabel());
      }
      if (next !== raw) node.nodeValue = next;
    }
    const dollarWalk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (dollarWalk.nextNode()) {
      const node = dollarWalk.currentNode;
      if (node.nodeValue && node.nodeValue.includes("$$")) {
        node.nodeValue = node.nodeValue.replace(/\$\$/g, "$");
      }
    }
  }, [...KEEP]);
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const chromePath = path.join(localBrowsers, "chromium-1148", "chrome-win", "chrome.exe");
  const launchOptions = { headless: true };
  if (fs.existsSync(chromePath)) launchOptions.executablePath = chromePath;
  const browser = await chromium.launch(launchOptions);
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  page.setDefaultTimeout(20000);

  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded", timeout: 45000 });
  const devPanel = page.getByText("Dev quick login", { exact: false });
  await devPanel.waitFor({ timeout: 20000 });
  const owner = page.getByRole("button", { name: /owner/i });
  if (await owner.count()) await owner.first().click();
  else await page.locator("div", { hasText: "Dev quick login" }).getByRole("button").first().click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 20000 });
  await page.waitForTimeout(800);

  for (const shot of SHOTS) {
    await page.goto(`${BASE}${shot.path}`, { waitUntil: "domcontentloaded", timeout: 45000 });
    try {
      await page.waitForLoadState("networkidle", { timeout: 8000 });
    } catch {
      /* charts may keep the network open */
    }
    await page.waitForTimeout(700);
    await redact(page);
    await page.waitForTimeout(200);
    const out = path.join(OUT_DIR, shot.file);
    await page.screenshot({ path: out, type: "jpeg", quality: 82, clip: { x: 0, y: 0, width: 1440, height: 900 } });
    console.log(`ok   ${shot.file}`);
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
