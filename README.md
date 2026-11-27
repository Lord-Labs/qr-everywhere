# QR Everywhere

[QR Everywhere](https://qr.lordlabs.tech/) is a design-led QR studio by [Lord Labs](https://lordlabs.tech/).

- Make a QR for a website, shared file or contact card.
- Customize the pattern and ink color, add a logo or blend an image into the code.
- Test the QR in the browser and export a PNG.
- Publish a permanent scan link, change its destination later and see total opens and the latest seven days.
- Use the editor at `/studio/` as a guest, or sign in with Google or a passkey to keep your codes across devices. The first sign-in moves guest codes from that browser into your account. Guests can also back up a workspace key under **My codes → Workspace access**.

Artwork stays in the browser. The destination, public file or contact, and aggregate opens are stored in Cloudflare D1. Files and contact cards are public to anyone with the scan link. A direct-link PNG has a fixed destination. A published PNG contains the permanent link. Scan counts represent opens of that link and may include repeated opens.

## Develop

Use Node.js 22.13 or newer.

```sh
npm ci
npm run dev
npm run check
```

The local studio runs at `http://localhost:4173/studio/`. The development server uses SQLite in `.data/` and the same Worker request handler as production. Passkeys for the local hostname are separate from live accounts.

## Google sign-in

Register a Google OAuth web client with `https://qr.lordlabs.tech/api/auth/google/callback` as the authorized redirect URI. Save the OAuth credentials as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` Worker secrets. Google entry points appear only when both are set. Existing passkey users can link Google from **My codes**. The OAuth flow requests `openid profile`.

For local OAuth testing, use a development Web application client. Add `http://127.0.0.1:4173/api/auth/google/callback` as an authorized redirect URI, or the same path on `http://localhost:4173` if that is the address you open. Put `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the ignored `.env.local` file or supply them as process variables, then restart the dev server. The credentials are read by the local Worker adapter.

## Project layout

| Path | Purpose |
| --- | --- |
| `src/` | Landing page, QR renderer, editor and workspace |
| `worker/` | Uploads, owner-only operations, scan redirects and scan counts |
| `migrations/` | Database schema |
| `scripts/` | Local adapter and Cloudflare deployment |
| `test/` | Model and Worker lifecycle tests |
| `docs/` | Implementation plan and operational decisions |

## Deploy

Build with `npm run build`. Run `npm run deploy` with `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` and `QR_DATABASE_ID` supplied in the environment. The deployment applies the idempotent D1 schema and updates the Worker and its assets. The API token needs Workers Scripts Write and D1 Write for the target account. The `qr.lordlabs.tech` custom domain is configured on that Worker in Cloudflare. See [implementation plan](docs/implementation-plan.md).
