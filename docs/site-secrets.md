# Site login vault

One encrypted catalog of admin logins for every folder under `websites/`. Use it to diagnose sites from either laptop without keeping plaintext passwords in git.

| File | Role |
| --- | --- |
| [site-secrets.vault](site-secrets.vault) | Encrypted blob (safe to commit) |
| [site-secrets.example.json](site-secrets.example.json) | Shape of the unlocked JSON (no real secrets) |
| `site-secrets.json` | Unlocked plaintext (gitignored; delete after locking) |

Production server env files are separate: they live only on the server. See [deployment.md](deployment.md) (`pull-env.ps1` / `push-env.ps1`). This vault is for looking up admin emails and passwords in one place.

## First time (UI)

```powershell
node scripts/secrets/vault.mjs ui
```

In the browser (opens on `http://127.0.0.1:8787/`):

1. **Collect** — pulls `ADMIN_EMAIL` / `ADMIN_PASSWORD` from each site’s local env files
2. Review the table
3. **Encrypt & lock** — type your passphrase twice

Then commit `docs/site-secrets.vault`. Never commit `docs/site-secrets.json`.

## Later

```powershell
node scripts/secrets/vault.mjs ui
```

Unlock with your passphrase, search, copy passwords, edit rows, then **Save & encrypt**.

## CLI (optional)

```powershell
node scripts/secrets/vault.mjs prepare
node scripts/secrets/vault.mjs show
node scripts/secrets/vault.mjs show thronetrading.com
node scripts/secrets/vault.mjs unlock
node scripts/secrets/vault.mjs lock
node scripts/secrets/vault.mjs set thronetrading.com --email admin@thronetrading.com --password "..."
```

Encryption is AES-256-GCM with a scrypt-derived key. A wrong passphrase fails closed; there is no recovery without the passphrase. The UI listens on loopback only.
