# finance.liteweb.info is not ready to deploy

The public site has its own folder, port 3101, and a tenant database schema. Deploy stays blocked until the server database exists.

- [ ] Create a MySQL database named `finance_liteweb` and grant the site user access to it. The app user cannot create databases. This database must not be the private `finance.alainhaddad.com` database. Do this locally and on the server.
- [ ] Point `.env.production` `DATABASE_URL` and `DB_*` at that database, and grant the user access to it.
- [ ] Point DNS for `finance.liteweb.info` at the server.
- [ ] Run `scripts/deploy/provision.ps1 -Site finance.liteweb.info` once.
- [ ] Run `scripts/deploy/deploy.ps1 -Site finance.liteweb.info`.
- [ ] Delete this file after that deploy is healthy.

Private deploy stays `scripts/deploy/deploy.ps1 -Site finance.alainhaddad.com`.
