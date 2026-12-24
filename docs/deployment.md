# Deploying a site

Sites are deployed from a laptop with `scripts/deploy/deploy.ps1`, one site per run. To deploy every site in one go, use `scripts/deploy/deploy-all.ps1` (see "Deploy all sites" below). The server is Ubuntu with aaPanel, and every site runs as an aaPanel Node Project under the `www` user.

```powershell
.\scripts\deploy\deploy.ps1 -Site thronetrading.com
```

If PowerShell blocks the script, run it as
`powershell -ExecutionPolicy Bypass -File scripts\deploy\deploy.ps1 -Site thronetrading.com`.

## What a deploy does

1. On the laptop:
   - checks that the site folder and `packages/` have no uncommitted changes (a `deploy.json` whose only local change is `lastDeploy` is allowed) and that local `HEAD` equals `origin/main`
   - refuses to deploy if `websites/<domain>/.env.production` is still tracked in git
   - reads only `PORT` and `NODE_ENV` from the live server `.env` (must be `production`, and `PORT` must match `deploy.json`)
   - reads the last successful deploy from `/www/deploy/state/<domain>/current.sha` (server wins if it disagrees with `deploy.json` `lastDeploy`)
   - prints the `git diff --name-status` for `websites/<domain>` since that snapshot
   - runs `npm run typecheck` and `npm run lint` (no local `npm run build` or `npm install`; those run on the server). If `lint` is the same command as `typecheck`, lint is skipped
   - warns when the nightly site backup (`/www/backup-sites.sh`, cron 02:15 UTC) is still running; the deploy continues, but disk-heavy steps take longer
   - asks you to confirm with `y` or `n` (any other answer asks again)
   - with `-UpdateEnv`, uploads the local gitignored `.env.production` first (same as `push-env.ps1`)
2. Connects over SSH and runs [scripts/deploy/deploy-site.sh](../scripts/deploy/deploy-site.sh) on the server as `www`. The script is sent each time, so nothing has to be updated on the server.
3. On the server:
   - fetches `main` from GitHub into `/www/deploy/repo` with `gc.auto=0`, so a fetch cannot start a long `git gc` that holds the deploy lock
   - requires a live `$serverPath/.env` (production secrets live only on the server; use `push-env.ps1` before the first deploy)
   - compares the commit to the last successful deploy (`/www/deploy/state/<domain>/current.sha`). If they are the same, exits without rebuilding (use `-Full` to force a rebuild anyway)
   - when a previous build exists: hardlinks it into `/www/deploy/builds/<domain>/<time>-<sha>/`, then applies only the git file delta for `websites/<domain>` (unlink before extract so previous-build inodes stay intact). Otherwise extracts the whole site tree
   - copies the live `.env` into the staging build as `.env` and `.env.production` for migrations and apps that load that filename
   - installs and builds only what changed since the last deploy (see "Incremental server build" below)
   - for sites with `migrations` in `deploy.json`: backs up the database and runs pending migrations when needed (see "Database migrations" below)
   - keeps staging `node_modules` (including devDependencies) for the next hardlink; the live site is not touched until all of this succeeds
4. Copies the build into the site folder (`serverPath`):
   - **Incremental deploys** copy only the changed code paths (and `dist/` / compiled CSS when a build ran). Deleted code paths are removed. **Full** deploys mirror the whole code tree and delete stale code files.
   - **`node_modules` is not copied** from the build folder; the server runs `npm ci --omit=dev` in `serverPath` using the shared npm cache when the lockfile changed or modules are missing.
   - **`data/`, `content/`, `public/uploads/`, `public/images/`, `public/pages/`**: new files from git are added, but files that already exist on the server are never overwritten or deleted. Admin uploads and live media under these trees are kept. To overwrite `data/`/`content/` on purpose, see "Intentionally overwriting live data" below.
   - **`.env`** is never replaced by a code deploy. Change it with `pull-env.ps1` / `push-env.ps1` or `deploy.ps1 -UpdateEnv`.
   - **Never touched**: `deploy.json`, `logs/`, `.user.ini`, `.htaccess`, `.well-known/` and anything listed in `protect`.
5. Stops the running process from aaPanel's PID file and starts it again with aaPanel's own start script, so the panel still shows the right status.
6. Checks `http://127.0.0.1:<port><healthPath>` with curl for up to 120 seconds, then runs `npm run media:check:prod` if the site has that script. A failed health check prints the last 40 lines of the aaPanel project log.
7. If any step after the copy fails, the script restores the previous build with a full sync, restarts it and exits with an error. Rollback skips live `npm ci` when the restored `package-lock.json` still matches the live lockfile. The last 3 builds are kept.
8. On success, the laptop writes `lastDeploy` `{ sha, at }` into `websites/<domain>/deploy.json` (left uncommitted on purpose so the next deploy can show the diff).

## Intentionally overwriting live data

By default the server's `data/` and `content/` win. To push the committed versions over the live ones:

```powershell
# Only the listed files (names without a folder are taken from data/)
.\scripts\deploy\deploy.ps1 -Site thronetrading.com -DataFiles settings.json,menus.json

# Every committed file in data/ and content/
.\scripts\deploy\deploy.ps1 -Site thronetrading.com -OverwriteData
```

- **Confirmation:** the summary shows the files in yellow, and you get a second `y`/`n` question after the deploy confirmation. `-Yes` skips both prompts.
- **What's never overwritten:** `data/users.json` and `data/submissions.json` are not in git, so they are never touched. `public/uploads/`, `public/images/` and `public/pages/` are never overwritten or cleaned either. Server data files that are not in git are kept.
- **Backup:** the server's `data/` and `content/` are saved to `/www/deploy/state/<domain>/data-backups/data-<time>.tar.gz` before anything changes. The last 10 backups are kept.
- **Logging:** each file that actually changed is listed in the deploy output.
- **On failure:** if the deploy fails (build, health check or media check), the backup is restored before the previous build goes back online.
- **Both flags given:** if you pass both, `-DataFiles` is used.
- **Restoring a backup by hand:** `sudo -u www tar -xzf /www/deploy/state/<domain>/data-backups/<file> -C <serverPath>`, then restart the project in aaPanel.

## Rollback or redeploy an older commit

```powershell
.\scripts\deploy\deploy.ps1 -Site thronetrading.com -Ref 1a2b3c4d
```

The commit must already be on `origin/main`. Local typecheck and lint are skipped for `-Ref`, because that commit is not checked out on the laptop. The server still uses the incremental install/build rules against that commit. Deploy history is in `/www/deploy/state/<domain>/history.log`.

Other options: `-SkipChecks` skips the local typecheck and lint. `-Yes` skips the confirmation prompt. `-ForceMigrations` runs the site's migrations even when its migrations folder did not change. `-Full` forces a cold extract, `npm ci` and `npm run build` on the server (and rebuilds even when the site is already at that commit). `-UpdateEnv` uploads the local gitignored `websites/<domain>/.env.production` to the server `.env` (with backup and restart) before the code deploy.

## Incremental server build

The live record of the last deploy is `/www/deploy/state/<domain>/current.sha`. The laptop mirrors it into `deploy.json` `lastDeploy` after each success so the next run can print the diff. When both exist and disagree, the server commit wins.

The server hardlinks the previous build under `/www/deploy/builds/<domain>/` and overlays only the git delta, so most deploys avoid a full extract and a full tree sync:

| Change since last deploy | Server action |
| --- | --- |
| Same commit as `current.sha` | No-op (unless `-Full`) |
| `package.json`, `package-lock.json` or `.npmrc` | Replace staging `node_modules` with `npm ci --include=dev`, then `npm run build` |
| `src/`, `admin/`, `scripts/`, `public/scss/`, any `.scss`, or `tsconfig*.json` (deps unchanged) | Reuse hardlinked `node_modules` when `tsc`/`tsx` is present (otherwise `npm install --include=dev`), then `npm run build` |
| Views, static assets, committed bundles, `data/`, `content/`, etc. | Hardlink previous build, overlay changed files only; skip npm install and build |
| No previous build, hardlink failure, or `-Full` | Full extract, `npm ci` and `npm run build` |

Linux sharp binaries still come from the lockfile when `npm ci` runs. Staging keeps devDependencies so the next incremental build does not reinstall them. The live site gets its own production `npm ci` on the server when the lockfile changed; template-only and source-only deploys skip that live install when `package-lock.json` is unchanged.

A typical source-only deploy finishes in a few minutes when the nightly backup is not running. Avoid deploying from 02:15 UTC until `/www/backup-sites.sh` finishes; the deploy warns if that backup is still going.

## Deploy git repo maintenance

`/www/deploy/repo` is a bare clone of the whole monorepo. Fetch during deploy never runs `git gc`. If the repo grows many packs or loose objects, pack it off-peak as `www`, after backups and with no deploy running:

```bash
sudo -u www git -C /www/deploy/repo config gc.auto 0
sudo -u www git -C /www/deploy/repo gc --prune=now
```

Leave `gc.auto=0` so the next deploy fetch cannot start a pack that holds `deploy.lock`. Run the `gc` about once a week, or when a deploy warns that the repo has many packs or loose objects.

## Database migrations

Sites with a MySQL database set `migrations` in `deploy.json`:

```json
"migrations": { "dir": "data-migration", "script": "migrate:production" }
```

- **When they run:** on the first deploy of the site, when `-ForceMigrations` is given, or when anything in `dir` changed between the last successful deploy (`/www/deploy/state/<site>/current.sha`) and the commit being deployed. Otherwise the step is skipped and logged. A failed deploy does not update `current.sha`, so the next deploy checks the same migrations again.
- **How they run:** in the new build folder, after `npm run build` when a build ran (the runners use `ts-node` / `tsx`). Staging keeps its `node_modules` so migration tooling is available. The deploy stages the live server `.env` as `.env.production` in that folder so migration scripts that load that filename still work. The site's script skips migrations already recorded in its tracking table, so running it again is safe.
- **Backup first:** before migrating, the database named by `DB_NAME` in the live env (with `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`) is dumped with `mysqldump --single-transaction` to `/www/deploy/state/<site>/db-backups/db-<time>.sql.gz` (mode 600). The last 5 backups are kept. If the backup fails, nothing else happens.
- **On failure:** if a migration fails, the deploy stops before the copy, so the live code is unchanged; the output names the backup. If a later step fails and the code is rolled back, the database is **not** rolled back; the output names the backup to restore if the old code cannot run on the new schema.
- **Restoring a backup by hand:** `gunzip -c /www/deploy/state/<site>/db-backups/<file> | mysql -h <DB_HOST> -P <DB_PORT> -u <DB_USER> -p <DB_NAME>`, then restart the project in aaPanel.
- **Server requirement:** `mysqldump` must be on the `www` user's `PATH` (`apt install -y mysql-client`, or the aaPanel MySQL `bin` folder).

## Deploy all sites

```powershell
.\scripts\deploy\deploy-all.ps1
```

- **Which sites:** every folder in `websites/` that has both `deploy.json` and `package.json` and no `NOT_READY.md`. Folders without `deploy.json` or with `NOT_READY.md` are listed and skipped.
- **Migrations:** each site's own migration settings apply as in a single-site deploy. `-ForceMigrations` is not available here.
- **Before anything is deployed:** the script checks that local `HEAD` equals `origin/main` and that the sites and `packages/` have no uncommitted changes. It then shows the commit and each site's port and server folder.
- **Confirmation:** type `DEPLOY ALL` exactly, in capitals. Any other answer cancels and nothing is deployed. There is no option to skip this prompt.
- **How each site runs:** sites are deployed one after another. Each one runs `deploy.ps1 -Site <domain> -Yes` in its own PowerShell process, with the same checks, incremental server install/build, health check, media check and automatic rollback as a single-site deploy. Server `data/` and `content/` are kept on every site.
- **Failures:** a failed site does not stop the run. The remaining sites are still deployed, then a summary lists every site as `OK` or `FAILED` with its duration. The script exits with code 1 if any site failed and prints the `deploy.ps1 -Site <domain>` command to retry each failed site on its own once the cause is fixed.

Options:

```powershell
# Leave sites out (comma-separated)
.\scripts\deploy\deploy-all.ps1 -Exclude re-petroleum.com,bypec-lb.com

# Skip the local typecheck and lint for every site
.\scripts\deploy\deploy-all.ps1 -SkipChecks
```

`-Ref`, `-OverwriteData`, `-DataFiles` and `-Full` are not available for deploy-all; use `deploy.ps1` for the one site that needs them. Never deploy several sites by looping `deploy.ps1` by hand.

## Per-site settings: `websites/<domain>/deploy.json`

```json
{
  "serverPath": "/www/wwwroot/thronetrading.com",
  "port": 3043,
  "healthPath": "/",
  "nodeBin": null,
  "aapanelProject": null,
  "restartCommand": null,
  "protect": [],
  "lastDeploy": { "sha": "0123456789abcdef0123456789abcdef01234567", "at": "2026-11-27T02:00:00Z" }
}
```

| Field | Meaning |
| --- | --- |
| `serverPath` | Site folder on the server. It can be named differently from the local folder. |
| `port` | Port the site listens on. Must match `PORT` in `.env.production`. |
| `healthPath` | Path that must answer with a 2xx or 3xx status after the restart. |
| `nodeBin` | Node `bin` folder. `null` uses the version from the aaPanel project's start script. |
| `aapanelProject` | aaPanel project name. `null` finds the project whose start script points at `serverPath`. Provision requires a name. |
| `domain` | Hostname to bind and certify. Until go-live this is the test name, for example `reindiaglobal.liteweb.info`. Deploy does not read it. |
| `liveDomain` | Real hostname, recorded only. Provision does not send it to aaPanel. |
| `restartCommand` | Optional shell command, run as `www` in `serverPath`, that replaces the aaPanel restart. |
| `protect` | Extra paths, relative to `serverPath`, that a deploy must never change or delete. |
| `migrations` | Optional. `dir` is the migrations folder inside the site and `script` the npm script that applies pending migrations. See "Database migrations". |
| `lastDeploy` | Written by `deploy.ps1` after a successful deploy. `sha` is the commit that is live; `at` is when the laptop recorded it. Do not hand-edit. The server file `current.sha` remains the source of truth. |

A site without `deploy.json` cannot be deployed. New sites need one, and the deploy stops while its `port` is still `null`. The site name passed to `-Site` is the folder name in `websites/`; it may be lowercase letters, digits, dots, dashes and underscores.

## Sites that are not ready

A site folder that contains `NOT_READY.md` is still being brought up to the shared CMS standards. The deploy script refuses it before doing anything else. The file lists what the site still needs; delete it once every item is done and the site has its `deploy.json`.

## Environment files

Each site may commit a development `.env` so every laptop can run locally. Production secrets do **not** live in git: `websites/*/.env.production` is gitignored. The only production copy is the live server `.env` under `serverPath`.

To change production env from either laptop:

```powershell
.\scripts\deploy\pull-env.ps1 -Site thronetrading.com
# edit websites/thronetrading.com/.env.production
.\scripts\deploy\push-env.ps1 -Site thronetrading.com
```

`push-env.ps1` checks `NODE_ENV=production` and that `PORT` matches `deploy.json`, backs up the previous server file under `/www/deploy/state/<domain>/env-backups/`, installs the new file with mode 600, and restarts the site. A normal `deploy.ps1` leaves that file alone. Use `deploy.ps1 -UpdateEnv` when code and env change together.

First-time cutover (once per machine that still has tracked `.env.production` files):

```powershell
.\scripts\deploy\migrate-env-off-git.ps1
```

That compares each tracked file to the server by hash, untracks and deletes matching local copies, and lists mismatches by site name only. Commit the resulting `git rm --cached` together with the root `.gitignore` change, then pull that commit on the other laptop **before** deploying a commit that no longer contains `.env.production`.

Admin emails and passwords for diagnosis (both laptops) live in the encrypted vault [site-secrets.md](site-secrets.md), not in plaintext git files.

## Laptop setup (once per laptop)

SSH key steps for Mac, Ubuntu, and Windows are in [ssh-laptop-keys.md](ssh-laptop-keys.md). Password login on the server is off, so add the new laptop's public key from a laptop that can already connect.

The commands below are the Windows deploy setup. Replace `<server-ip>` with the server's IP address. `litewebchatlb` is the SSH login user on the server.

1. **Get the repo and tools.** Install Git and Node.js 22.12 or newer. Windows 10 and 11 already include `ssh`; check with `ssh -V`. Then:

   ```powershell
   git clone https://github.com/Alanove/re.git C:\ai\tests\re
   cd C:\ai\tests\re
   ```

2. **Create an SSH key for this laptop** (skip if `$env:USERPROFILE\.ssh\id_ed25519` already exists):

   ```powershell
   ssh-keygen -t ed25519 -C "$env:USERNAME@$env:COMPUTERNAME"
   ```

   Press Enter at every question, including the passphrase. The deploy runs SSH without prompts, so a key with a passphrase only works if Windows' `ssh-agent` service is running and the key was added with `ssh-add`.

3. **Allow this laptop to log in to the server.** This uses your server password one last time:

   ```powershell
   Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub | ssh litewebchatlb@<server-ip> "mkdir -p ~/.ssh && chmod 700 ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
   ```

   If password login is disabled on the server, copy the printed key from `Get-Content $env:USERPROFILE\.ssh\id_ed25519.pub`. On the server, add it as a new line in `~/.ssh/authorized_keys` for `litewebchatlb`.

4. **Test the key and the `www` permission together:**

   ```powershell
   ssh -o BatchMode=yes litewebchatlb@<server-ip> "sudo -n -u www id"
   ```

   It must print `uid=1001(www) ...` without asking for anything.
   - If it asks for a password, step 3 didn't work.
   - If it says `sudo: a password is required`, the sudoers rule from server setup step 2 is missing.

5. **Create the local deploy config.** This file is gitignored, so every laptop needs its own:

   ```powershell
   Copy-Item scripts\deploy\deploy.local.example.json scripts\deploy\deploy.local.json
   notepad scripts\deploy\deploy.local.json
   ```

   The example already has the right values: `host` `ubuntu.liteweb.info`, `user` `litewebchatlb`, `runAs` `www`. Only change `identityFile` if your key has a different file name.

6. **Install each site's dependencies** so the local checks can run:

   ```powershell
   cd websites\thronetrading.com; npm ci; cd ..\..
   ```

7. **Deploy.** Commit and push first, because only pushed commits are deployed:

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\deploy\deploy.ps1 -Site thronetrading.com
   ```

## Create the site in aaPanel

`deploy.ps1` does not create the Node project. Run this once per site, before the first deploy:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\deploy\provision.ps1 -Site reindiaglobal.com
```

- Reads `domain` from `websites/<domain>/deploy.json` and binds only that hostname. `liveDomain` is printed and left unbound.
- Creates the aaPanel Node project (`aapanelProject`, `serverPath`, `port`, run user `www`, start command `npm start`) when it is missing. A second run does not create another project. The project is left stopped until deploy.
- Requests a Let's Encrypt certificate for `domain` with the panel's File Verification option (the same one used for Cloudflare-proxied names). A certificate failure does not delete the project.
- Create the DNS name first. If it is proxied (Cloudflare), the public address will not be the server IP; the script warns and continues. Port 80 on the origin must still reach nginx so the file check can be read.
- At go-live, put the live hostname in `domain` and run the script again. It adds that name and requests a certificate. Remove the test name in the panel when you no longer need it.
- Needs `panel.url` and `panel.apiKey` in `scripts/deploy/deploy.local.json`. The example file leaves both empty. If the panel says `IP validation failed`, add the address from that message to the API whitelist.

## Server setup (once)

Run these as root, or as a user with sudo.

1. **Tools**: `apt install -y git rsync curl python3` (`flock`, `ss` and `pgrep` are already part of Ubuntu). Sites with database migrations also need `mysqldump`: `apt install -y mysql-client`, or put the aaPanel MySQL `bin` folder on `www`'s `PATH`.
2. **SSH user**: create or choose the login user, add your laptop's public key to `~<user>/.ssh/authorized_keys`, and let it run commands as `www` without a password:

   ```bash
   echo 'deploy ALL=(www) NOPASSWD: ALL' > /etc/sudoers.d/deploy-www
   chmod 440 /etc/sudoers.d/deploy-www
   visudo -c
   ```

   If you log in as root, this step is not needed.
3. **Deploy workspace and GitHub deploy key**:

   ```bash
   mkdir -p /www/deploy/.ssh
   ssh-keygen -t ed25519 -N '' -C 'aapanel-deploy' -f /www/deploy/.ssh/id_ed25519
   chown -R www:www /www/deploy
   chmod 700 /www/deploy/.ssh
   cat /www/deploy/.ssh/id_ed25519.pub
   ```

   On GitHub, open the repository, go to Settings > Deploy keys > Add deploy key, paste the public key and leave write access off. The first deploy clones the repo into `/www/deploy/repo` by itself.
4. **aaPanel API, once**: the free panel includes it. Open Settings, then API, enable it, and whitelist the public IP of each laptop that will run the provision script. Copy the API secret into `panel.apiKey` in `scripts/deploy/deploy.local.json` (gitignored). Set `panel.url` to the panel address you open in the browser, using the hostname that has the panel certificate (`https://ubuntu.liteweb.info:12298` on this server). The raw IP stays "Not secure" because a certificate cannot match an IP.
5. **aaPanel Node Project, for each site**: run `scripts/deploy/provision.ps1 -Site <domain>` (see below). To create it by hand instead:
   - **Project folder**: the site's `serverPath`. Make sure `www` owns it: `chown -R www:www /www/wwwroot/<domain>`.
   - **Start command**: `npm start` (typically `node dist/src/server.js`, or `node dist/src/app.js` on older sites). The deploy accepts either build entry.
   - **Port**: the same as `deploy.json`.
   - **Run user**: `www`.
   - **Node version**: 22.12 or newer (the server's v22.20.0 is fine; 24 LTS also works). Older versions fail during `npm run build` because the current `sass` and `eslint` releases need them.
6. **Check the aaPanel paths**:

   ```bash
   ls -l /www/server/nodejs/vhost/scripts /www/server/nodejs/vhost/pids
   ```

   The deploy finds the project script whose contents mention the site's `serverPath`. Both folders must be writable by `www`, or at least the site's `.pid` file and start script must be. If they are owned by root, either `chown www` the files for that project or set `restartCommand` in `deploy.json`.
7. **First deploy**: create the live server `.env` with `push-env.ps1` (from a local gitignored `.env.production` or a pulled copy) before the first code deploy. A code deploy will not create or replace that file. Changing `SESSION_SECRET` only logs admins out once.

## Troubleshooting

| Message | Fix |
| --- | --- |
| `IP validation failed` | The laptop's public IP is not on the aaPanel API whitelist. Add the address shown in the message. |
| `sudo: a password is required` | The sudoers rule from server setup step 2 is missing. |
| `git fetch failed` | The deploy key is not on GitHub, or `/www/deploy/.ssh` is not owned by `www`. |
| `Another deploy of $site is already running` | A previous deploy still holds `/www/deploy/state/<domain>/deploy.lock`. Wait for it to finish. After this change, leftover `git gc` should not keep that lock. |
| Nightly site backup warning | `/www/backup-sites.sh` is still running after the 02:15 UTC cron. Deploys continue, but fetch, hardlink, build and health checks take longer. Wait until the backup finishes for a normal deploy time. |
| Deploy repo pack/loose-object warning | Pack `/www/deploy/repo` off-peak as in "Deploy git repo maintenance". |
| `The aaPanel start script logs to ... which www cannot write` | The project is set to run as root. In aaPanel, edit the project, set the run user to `www` and the start command to `npm start`, and save. aaPanel then rewrites the start script. |
| `No aaPanel Node project found` | Set `aapanelProject` to the project name shown in `/www/server/nodejs/vhost/scripts`. |
| `Port ... held by a process www cannot stop` | The site was started as root. Stop it once in aaPanel, set the run user to `www`, and deploy again. |
| `Health check failed` | The deploy prints the last 40 lines of the aaPanel project log. The path is on the `nohup` line of `/www/server/nodejs/vhost/scripts/<project>.sh`, usually `/www/server/nodejs/vhost/logs/<project>.log` or `/www/wwwlogs/nodejs/<project>.log`. The previous build is already back online. |
| `deploy.json port is not set yet` | Set `port` in the site's `deploy.json` to its aaPanel project port, and the same `PORT` in the live server `.env`. |
| `Server .../.env is missing` | Run `push-env.ps1 -Site <domain>` before deploying. |
| `websites/.../.env.production is still tracked` | Run `migrate-env-off-git.ps1`, commit the untrack, and pull on every laptop before deploying. |
| `mysqldump is not installed on the server` | Install it (`apt install -y mysql-client`) or add the aaPanel MySQL `bin` folder to `www`'s `PATH`. Nothing was changed. |
| `Database backup failed` or `Migrations failed` | Check the `DB_*` values in the live server `.env` and the migration output above. The live site was not changed. |
| `media:check:prod` fails | sharp is on its WebAssembly fallback or uploads are not writable. See `.cursor/rules/cms-media.mdc`. |

`re-petroleum.com` has no `media:check:prod` script yet, so its deploy skips that check and prints a warning.

## Pulling or pushing production env

```powershell
.\scripts\deploy\pull-env.ps1 -Site thronetrading.com
.\scripts\deploy\push-env.ps1 -Site thronetrading.com
```

- Downloads or uploads only the live `.env` (never prints contents). Local path is the gitignored `websites/<domain>/.env.production`.
- `push-env.ps1` backs up the previous server file, installs mode 600, and restarts with a health check.
- Delete the local file after a successful push; pull again when you need to edit.

For admin login lookup across all sites (encrypted, shared via git ciphertext), see [site-secrets.md](site-secrets.md).

## Pulling live data onto a laptop

Deploy leaves the server's `data/`, `content/` and upload trees alone. To copy them onto this laptop (for example after the client edited the site online):

```powershell
.\scripts\deploy\pull-data.ps1 -Site solutec-lb.com
```

- Uses the same `deploy.local.json` SSH settings and the site's `deploy.json` (`serverPath`, `protect`) as deploy. It does not require a clean git tree and does not deploy.
- Downloads, when they exist on the server: `data/`, `content/`, `public/uploads/`, `public/images/`, `public/pages/`, and every path in `protect` except `data-backups`.
- Omits `data/users.json` and `data/submissions.json` (password hashes and form submissions). Pass `-IncludePrivate` to keep them.
- Overwrites matching files under `websites/<domain>/`. Files that exist only on the laptop are left alone. Nothing is committed.
- `-Yes` skips the confirmation prompt.

If PowerShell blocks the script, run it as
`powershell -ExecutionPolicy Bypass -File scripts\deploy\pull-data.ps1 -Site solutec-lb.com`.

## Pushing local data to the server

To upload laptop `data/` / `content/` (for example after a pull and local edits) without a full deploy:

```powershell
# Everything under data/ and content/, except users.json and submissions.json
.\scripts\deploy\push-data.ps1 -Site solutec-lb.com

# Only the listed files (bare names are taken from data/)
.\scripts\deploy\push-data.ps1 -Site solutec-lb.com -DataFiles pages.json,products.json,news.json
```

- Uses the same SSH settings and `deploy.json` as deploy and pull. Does not require a clean git tree and does not deploy code or media.
- Default set matches a non-private pull: local `data/` and `content/` files, skipping `users.json`, `submissions.json` and `*.bak`.
- `-DataFiles` limits the upload to specific paths under `data/` or `content/`. Those private files still need `-IncludePrivate`.
- Backs up the server's current `data/` and `content/` to `/www/deploy/state/<domain>/data-backups/push-data-<time>.tar.gz` before overwriting.
- Does not upload `public/uploads`, images, pages or other media. Does not restart the site; restart the aaPanel Node project if the process caches JSON.
- `-Yes` skips the confirmation prompt.

This is separate from deploy's `-OverwriteData` / `-DataFiles`, which only push **committed** files as part of a deploy. `push-data.ps1` uploads whatever is on disk under `websites/<domain>/` right now.

## Server path backups

Live files under `/www/wwwroot` are backed up **per site** (not one giant wwwroot tar). See [backups.md](backups.md) for the daily script, restore steps, and why the old `path_wwwroot` aaPanel job stays off. Admin JSON saves on sites that use the shared package also keep dated copies under that site's `data-backups/` folder; see [backups.md](backups.md#json-save-copies-data-backups).
