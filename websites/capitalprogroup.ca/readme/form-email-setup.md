# Contact and careers form email

Public forms submit to the addresses in **Admin → Site Settings**:

- **Contact** → `contactEmail`, plus the concern inbox when that concern has its own address
- **Careers (with CV)** → `careersEmail` if set, otherwise `contactEmail`

Every submission is also stored under **Admin → Inquiries**, including when email delivery fails.

Sending goes through `packages/email-sender`, built into `src/vendor/email-sender/` with `npm run email-sender:build`. The site only maps environment variables. Mail stays off until `SMTP_HOST` and `MAIL_FROM` are both set. The same keys turn mail on for any other site that installs the package.

`MAIL_FROM` must be an address the chosen SMTP server is allowed to send. Leave `capitalprogroup.com` and `capitalpro.ca` on Microsoft 365: do not change their MX, SPF, or DMARC, and do not send as those domains.

## Environment variables

Set these in `.env.production` on the server. For local dev, use `.env.development` (template in `.env.example`). `npm run dev` loads `.env`, then `.env.development`, then `.env.local`. The first file that sets a key wins.

| Variable | Description |
|----------|-------------|
| `SMTP_HOST` | Mail server hostname. Empty turns sending off. |
| `SMTP_PORT` | Usually `587` (TLS) or `465` (SSL) |
| `SMTP_SECURE` | `true` for port 465. Port 465 is treated as secure either way. |
| `SMTP_USER` | SMTP username, when the server requires a login |
| `SMTP_PASS` | SMTP password |
| `MAIL_FROM` | From address. Required when `SMTP_HOST` is set. `SMTP_FROM` is accepted as an alias. |

Two ways to fill them:

- **This website server**, after the site has been given its own login: `SMTP_HOST=127.0.0.1`, `SMTP_PORT=587`, `SMTP_SECURE=false`, `SMTP_USER` set to that login, `MAIL_FROM` set to an address on a domain we control.
- **Any other SMTP host** (the client's mailbox, or a provider account in the client's name): set `SMTP_HOST` to that server and `MAIL_FROM` to an address that server may use.

If `SMTP_HOST` is empty, the form still saves the inquiry and the visitor sees a success message. Admin shows the email as not sent.

## Endpoints

- `POST /api/forms/contact` — JSON: `name` or `fname`/`lname`, `email`, `phone`, `message`
- `POST /api/forms/careers` — `multipart/form-data`: `fname`, `lname`, `email`, `your-file` (PDF/TXT, max 5 MB)

Frontend handling lives in `public/js/forms.js` (bundled into `public/js/script.js` via `npm run js:build`).
