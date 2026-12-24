# All-sites health check

A laptop-only monitor that probes every live site over HTTPS, shows a local status page, and can alert by email and Telegram.

Deploy still has its own one-shot check: after a restart, [`scripts/deploy/deploy-site.sh`](../scripts/deploy/deploy-site.sh) requests `http://127.0.0.1:<port><healthPath>`. That only runs during deploy. This monitor is the ongoing check.

`emedicalinstruments.com` is skipped until it has a `deploy.json` and no `NOT_READY.md`.

## What “up” means

Each site in [`scripts/health/sites.json`](../scripts/health/sites.json) is requested at its public HTTPS URL plus `healthPath` (usually `/`). The site is **up** when every listed URL returns a 2xx or 3xx within 10 seconds. That covers the Node process, nginx, DNS, and TLS.

Folder names are not always the live host. Examples: `guerrasports` is checked at `https://guerrasports.com/`, Carmel at `https://www.carmelsaintjoseph.edu.lb/`, Oceanair at `https://oceanair-leb.com/`, EMDC Consult at `https://consultemdc.com/`, and R&E Petroleum at `https://re-petroleum.com/`.

## Status page

From the repo root:

```powershell
cd scripts/health
npm install
cd ../..
node scripts/health/health.mjs ui
```

The page opens at [http://127.0.0.1:8788/](http://127.0.0.1:8788/). It binds loopback only.

- Summary: how many sites are up, which ones are down
- **Check now** re-runs the full set
- The table refreshes while the tab is open
- **Send test email** and **Send test Telegram** confirm alerts

One-shot in the terminal (exit code 1 if any site is down):

```powershell
node scripts/health/health.mjs check
```

## Alerts

Copy the example and fill in secrets. The real file is gitignored.

```powershell
copy scripts\health\health.local.example.json scripts\health\health.local.json
```

| Field | Meaning |
| --- | --- |
| `alertEmail` | Inbox that receives down and recovery mail |
| `smtp.host` / `port` / `secure` / `user` / `pass` / `from` | SMTP used to send that mail |
| `telegram.botToken` | Token from BotFather |
| `telegram.chatId` | Chat that should receive the message |

Rules:

- A site must fail **2 checks in a row** before a down alert, so one blip does not page you
- Recovery sends one alert when a previously alerted site is up again
- The same down alert is not repeated on every poll

## Keep checking when the browser is closed

Alerts only fire while this laptop is on, awake, online, and the checker is running. Sleep, shutdown, or no network means no checks and no alerts.

Install a Scheduled Task that starts the watcher at logon:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\health\install-task.ps1
```

Remove it with `-Remove`. You can also run the loop yourself:

```powershell
node scripts/health/health.mjs watch
```

The last result is stored in gitignored `scripts/health/health-state.json`.
