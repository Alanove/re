"use client";

import { useState, type ReactNode } from "react";
import { formatMoney, type HomeView } from "../home.js";

const TABS = ["Home", "Activity", "Plan", "Money", "Work"] as const;
type Tab = (typeof TABS)[number];

export function FinanceApp({ home, onLock }: { home: HomeView; onLock?: () => void }) {
  const [tab, setTab] = useState<Tab>("Home");
  return (
    <div className="ff-app">
      <header className="ff-app-bar">
        <div>
          <p className="ff-kicker">{home.monthLabel}</p>
          <h1>{tab === "Home" ? "Overview" : tab}</h1>
        </div>
        {onLock ? (
          <button type="button" className="ff-btn secondary" onClick={onLock}>
            Lock
          </button>
        ) : null}
      </header>
      <main>
        {tab === "Home" ? <HomeTab home={home} /> : null}
        {tab === "Activity" ? <ActivityTab home={home} /> : null}
        {tab === "Plan" ? <PlanTab home={home} /> : null}
        {tab === "Money" ? <MoneyTab home={home} /> : null}
        {tab === "Work" ? <WorkTab home={home} /> : null}
      </main>
      <nav className="ff-bottom-nav ff-tabs" aria-label="Sections">
        {TABS.map((item) => (
          <button key={item} type="button" className={item === tab ? "on" : ""} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </nav>
    </div>
  );
}

function HomeTab({ home }: { home: HomeView }) {
  const money = (amount: number) => formatMoney(amount, home.currency);
  return (
    <div className="ff-stack">
      <section className="ff-kpi">
        <article>
          <p className="ff-kicker">Cash</p>
          <p className="ff-figure ok">{money(home.cash)}</p>
          <ul className="ff-rows">
            {home.places.map((place) => (
              <li key={place.id}>
                <span className={place.yours ? "strong" : ""}>{place.name}</span>
                <span className="tabular">{money(place.balance)}</span>
              </li>
            ))}
          </ul>
        </article>
        <article>
          <p className="ff-kicker">Safe to spend</p>
          <p className={home.safe < 0 ? "ff-figure bad" : "ff-figure"}>{money(home.safe)}</p>
          <p className="ff-muted">{home.safeNote}</p>
          <ul className="ff-rows">
            {home.safeRows.map((row) => (
              <li key={row.label}>
                <span>{row.label}</span>
                <span className="tabular">{money(row.subtract ? -row.amount : row.amount)}</span>
              </li>
            ))}
          </ul>
        </article>
        <article>
          <p className="ff-kicker">Still owe</p>
          <p className="ff-figure">{money(home.owed)}</p>
        </article>
        <article>
          <p className="ff-kicker">Position</p>
          <p className="ff-figure">{money(home.position)}</p>
          <p className="ff-muted">Cash + savings − cards − debts − loans</p>
        </article>
      </section>
      <Queue title={`To settle (${home.settle.length})`} empty="Nothing to settle.">
        {home.settle.map((item) => (
          <li key={item.id}>
            <div>
              <p className="strong">{item.label}</p>
              <p className="ff-muted">{item.detail}{item.amount != null ? ` · ${money(item.amount)}` : ""}</p>
            </div>
          </li>
        ))}
      </Queue>
      <Queue title={`Invoices awaiting payment (${home.invoices.length})`} empty="No open invoices.">
        {home.invoices.map((invoice) => (
          <li key={invoice.id}>
            <div>
              <p className="strong">
                {invoice.customer}
                {invoice.overdue ? <span className="ff-tag">Overdue</span> : null}
              </p>
              <p className="ff-muted">{invoice.number} · due {invoice.dueDate} · {money(invoice.remainder)}</p>
            </div>
          </li>
        ))}
      </Queue>
      <ActivityTab home={home} />
      <Queue title="Coming up" empty="">
        {home.comingUp.map((item) => (
          <li key={item.id}>
            <span>{item.label}</span>
            <span className="tabular">{item.when} · {money(item.amount)}</span>
          </li>
        ))}
      </Queue>
      {home.forecast ? (
        <article className="ff-panel">
          <p className="ff-kicker">Forecast</p>
          <p className="strong">{home.forecast.name}</p>
          <p className="ff-muted">{home.forecast.sentence}</p>
        </article>
      ) : null}
      <Queue title={`People you owe (${home.debts.length})`} empty="">
        {home.debts.map((debt) => (
          <li key={debt.id}>
            <div>
              <p className="strong">{debt.person}</p>
              <p className="ff-muted">Borrowed {money(debt.borrowed)}</p>
            </div>
            <span className="tabular">{money(debt.left)}</span>
          </li>
        ))}
      </Queue>
    </div>
  );
}

function ActivityTab({ home }: { home: HomeView }) {
  const money = (amount: number) => formatMoney(amount, home.currency);
  return (
    <Queue title="Recent activity" empty="Nothing yet.">
      {home.activity.map((row) => (
        <li key={row.id}>
          <div>
            <p className="strong">{row.label}</p>
            <p className="ff-muted">{row.detail}</p>
          </div>
          <span className={row.positive ? "tabular ok" : "tabular"}>
            {row.positive ? "+" : "−"}
            {money(row.amount)}
          </span>
        </li>
      ))}
    </Queue>
  );
}

function PlanTab({ home }: { home: HomeView }) {
  const money = (amount: number) => formatMoney(amount, home.currency);
  return (
    <div className="ff-stack">
      <Queue title="To settle" empty="Nothing to settle.">
        {home.settle.map((item) => (
          <li key={item.id}>
            <div>
              <p className="strong">{item.label}</p>
              <p className="ff-muted">{item.detail}</p>
            </div>
            {item.amount != null ? <span className="tabular">{money(item.amount)}</span> : null}
          </li>
        ))}
      </Queue>
      <Queue title="Coming up" empty="Nothing coming up.">
        {home.comingUp.map((item) => (
          <li key={item.id}>
            <span>{item.label}</span>
            <span className="tabular">{item.when} · {money(item.amount)}</span>
          </li>
        ))}
      </Queue>
      <Queue title="People you owe" empty="No open debts.">
        {home.debts.map((debt) => (
          <li key={debt.id}>
            <span>{debt.person}</span>
            <span className="tabular">{money(debt.left)}</span>
          </li>
        ))}
      </Queue>
    </div>
  );
}

function MoneyTab({ home }: { home: HomeView }) {
  const money = (amount: number) => formatMoney(amount, home.currency);
  return (
    <div className="ff-stack">
      <article className="ff-panel">
        <p className="ff-kicker">Cash</p>
        <p className="ff-figure ok">{money(home.cash)}</p>
        <p className="ff-muted">Position {money(home.position)}</p>
      </article>
      <Queue title="Accounts" empty="No accounts yet.">
        {home.places.map((place) => (
          <li key={place.id}>
            <span>{place.name}</span>
            <span className="tabular">{money(place.balance)}</span>
          </li>
        ))}
      </Queue>
    </div>
  );
}

function WorkTab({ home }: { home: HomeView }) {
  const money = (amount: number) => formatMoney(amount, home.currency);
  return (
    <Queue title="Invoices awaiting payment" empty="No open invoices.">
      {home.invoices.map((invoice) => (
        <li key={invoice.id}>
          <div>
            <p className="strong">{invoice.customer}</p>
            <p className="ff-muted">{invoice.number} · due {invoice.dueDate}</p>
          </div>
          <span className="tabular">{money(invoice.remainder)}</span>
        </li>
      ))}
    </Queue>
  );
}

function Queue({ title, empty, children }: { title: string; empty: string; children: ReactNode }) {
  const list = Array.isArray(children) ? children : [children];
  const items = list.filter(Boolean);
  return (
    <section>
      <h2>{title}</h2>
      {items.length === 0 ? (empty ? <p className="ff-muted">{empty}</p> : null) : <ul className="ff-panel-list">{items}</ul>}
    </section>
  );
}
