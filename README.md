# Blossom Books

Blossom Books is a community where Christian writers publish — books and
reflections by many authors, hosted by Blossom. Readers discover and read
published books and journals, follow writers, save stories to a library,
and join moderated comments and reviews. Writers publish journals and
announcements, and submit books through Book Studio for admin review
(writer → moderation → publish). Paid books are supported through an
env-gated Paystack foundation: with no payment keys configured, payments
are disabled with honest copy and every book behaves as free (see
"Commerce" below).

> **Live-site warning:** the live `blossombooks-ng.vercel.app` site is a
> *different product* from this repo. Do not deploy this repo over it.
> Reconciling the two is a deliberate product decision, not a deploy step.

## Stack

- **Web client:** React 19 + wouter + TanStack Query + tRPC client, Vite 7,
  Tailwind CSS 4. Route-level code splitting (`React.lazy` per page).
- **Server:** Express 4 + tRPC 11 (`server/_core/index.ts` entry), JWT
  session cookies (jose), rate limiting + security headers in
  `server/_core/security.ts`.
- **Data:** MySQL via Drizzle ORM (`drizzle/schema.ts`, migrations in
  `drizzle/`).
- **Mobile:** Expo / React Native in `mobile/` (separate package; talks to
  the same tRPC API, so server-side rules such as chapter gating apply).
- **Tests:** Vitest (`server/*.test.ts`, pure-logic + router-contract tests;
  no live DB or payment API is called).

## Local setup

Requires Node 22+ and pnpm **10.4.1** (pinned via `packageManager`;
`npx -y pnpm@10.4.1 ...` works without a global install).

```bash
pnpm install --frozen-lockfile
cp .env.example .env   # then fill it in — see below
pnpm dev               # Express + Vite dev server
pnpm run check         # tsc --noEmit (includes tests)
pnpm run lint          # ESLint flat config
pnpm test              # Vitest
pnpm run build         # vite build + esbuild server bundle into dist/
pnpm start             # production server (NODE_ENV=production)
```

Environment (full list with comments in `.env.example`):

- `JWT_SECRET` — **required in every environment, minimum 32 characters.**
- `DATABASE_URL` — MySQL connection string. Omit it only for local UI demo
  mode: catalogue reads return empty, writes report unavailable, and
  production boot refuses to start. If a URL *is* set but the database is
  down, requests fail with a masked internal error (the client shows a
  "could not load" state) rather than pretending the catalogue is empty.
- `OAUTH_SERVER_URL`, `VITE_APP_ID`, `VITE_OAUTH_PORTAL_URL` — Manus OAuth
  (see lock-in below). `OWNER_OPEN_ID` promotes that account to admin.
- `BUILT_IN_FORGE_API_URL` / `BUILT_IN_FORGE_API_KEY` — Manus Forge storage.
- `PORT`, `NODE_ENV`, `TRUST_PROXY` (trusted proxy hops; default 0),
  `APP_BASE_URL` (public URL, payment callbacks).

Database + sample data:

```bash
pnpm db:push           # drizzle-kit generate + migrate
pnpm seed:sample:dry   # validate the labelled sample catalogue, no DB
SEED_SAMPLE=1 DATABASE_URL=... pnpm seed:sample   # local/preview only
```

The seed is idempotent, clearly labelled "[Sample book]", and refuses
`NODE_ENV=production`.

## Manus lock-in (read before self-hosting)

Generated on Manus; still depends on two Manus services. Everything else
(Express, MySQL, Vite build) is portable.

1. **Auth — Manus OAuth portal.** Sign-in redirects to
   `VITE_OAUTH_PORTAL_URL/app-auth`; the server exchanges the code with
   `OAUTH_SERVER_URL` (`server/_core/sdk.ts`, `server/_core/oauth.ts`) and
   mints its own JWT session cookie. Users are keyed by Manus `openId`.
   *What breaks without it:* nobody can sign in (existing session cookies
   keep working until expiry/revocation); new users cannot be provisioned.
   *Migration path:* add an own-auth provider (email magic-link/password
   or Google OAuth) that, on verified sign-in, upserts the same `users`
   row — provider subject namespaced in `openId` (e.g. `google:<sub>`) or
   an `authIdentities` mapping table — then issues the identical session
   JWT (`sdk.createSessionToken`). Existing Manus users need an
   account-linking step (match on verified email) to keep their library,
   books and entitlements.
   *Delight must provide:* provider credentials (e.g. Google OAuth client
   id/secret + authorized redirect URI for the production domain), a
   transactional email sender if using magic links, and the domain.
2. **Storage — Manus Forge.** Cover uploads go through Forge
   (`server/storage.ts`); public covers are served via the
   `/manus-storage/blossom-covers/...` proxy, which only allows that
   prefix. *What breaks without it:* cover upload/display (books keep
   working with no cover / external https cover URLs); deletion cleanup
   is best-effort.
   *Migration path:* swap `storagePut`/`storageDelete` and the proxy for
   any S3-compatible bucket (AWS S3, Cloudflare R2, Backblaze B2), keeping
   the `blossom-covers/<userId>/...` key scheme and public-prefix
   allowlist. Existing objects need copying + `coverUrl` rewriting.
   *Delight must provide:* bucket + access keys (or external-https-only
   covers), and the public base URL/CDN if any.

Also Manus-specific but harmless: `MANUS_PREVIEW=true` re-enables the
Manus preview runtime/debug plugins at build time (off by default — the
runtime inlines ~365 kB into `index.html`); the
`*_ALLOW_SESSION_STORAGE_TOKEN_MIRROR` flags are preview-iframe only,
never enable in production.

## Commerce (Paystack, env-gated)

Paid books are a foundation, not a launched store:

- A book is paid when `stories.priceKobo > 0` (writer sets price in Book
  Studio, in naira; stored as kobo). `freePreviewChapters` (default 1)
  chapters stay readable by everyone; the rest are gated server-side in
  `stories.bySlug` — full text only for author, admin, or entitled
  reader. Locked chapters return title/order only, no body.
- Payments run through Paystack **only when `PAYSTACK_SECRET_KEY` and
  `PAYSTACK_PUBLIC_KEY` are set**. Without keys, `commerce.status`
  reports payments disabled, purchase attempts return a typed error, the
  UI says "Payments are not enabled yet", free books are unaffected. No
  payment is ever faked.
- Checkout: server creates the order (price always from DB, never the
  client), initializes a Paystack transaction, reader is redirected to
  Paystack. Entitlement is granted only after server-side verification
  (return-page verify and/or `POST /api/paystack/webhook`, HMAC-SHA512
  signature checked against the secret key, idempotent by unique
  reference, amount/currency mismatch never grants).
- `PLATFORM_FEE_PERCENT` (default 0) is the platform cut shown in writer
  earnings. **Payouts are manual/future**: earnings are computed from
  paid orders for display; no automated writer payout exists. Delight
  must decide the fee and payout process (bank details, schedule,
  Paystack subaccounts/transfers) before taking real money.
- Downloads: entitled readers (author/admin; anyone signed in for free
  books) can download a plain-text edition from `GET /api/download/:slug`,
  labelled plain text — not an EPUB.

To enable test payments, delight provides Paystack **test** keys first,
sets `APP_BASE_URL` to a reachable URL, and registers
`<APP_BASE_URL>/api/paystack/webhook` in the Paystack dashboard.

## Deployment notes

- Needs a Node host (long-running Express, not a static site) plus MySQL.
  Build `pnpm run build`, migrate (`drizzle-kit migrate` on the production
  `DATABASE_URL`), then `pnpm start` with `NODE_ENV=production`.
- Production refuses to boot without `DATABASE_URL`, `OAUTH_SERVER_URL`,
  `VITE_APP_ID`, 32+ char `JWT_SECRET`. Set `TRUST_PROXY` to the real
  proxy hop count.
- Client `VITE_*` vars are baked in at build time. Analytics stays off
  unless `VITE_ANALYTICS_ENDPOINT` + `VITE_ANALYTICS_WEBSITE_ID` (build)
  and `ANALYTICS_ORIGIN` (server CSP) are all set.
- CI (`.github/workflows/ci.yml`): typecheck/lint/test/build + mobile
  typecheck — runs only once this branch is pushed to GitHub.
- Mobile: set `EXPO_PUBLIC_API_URL` to the API origin. Package/bundle IDs
  still use legacy `com.blossomstories.app` (display name Blossom Books);
  renaming is a store-identity decision for delight before Play submission.

## Mobile app (`mobile/`)

Expo SDK 54 / React Native, version 1.1.0. Guest-only for now (no mobile
sign-in yet): Home/Discover with search + category filter, story pages
with price/lock state, a real chapter reader (paragraphs, TOC, prev/next,
persisted font size + on-device progress, server-gated locked chapters
shown as a buy-on-web notice), a local-only saved library, and a Profile
tab with live API status and links to the web privacy/terms/guidelines/
copyright/delete-account pages. In-app purchases are **not** built —
paid books are bought on the website via Paystack, and selling inside
the Android app needs a Google Play Billing decision first. Run it with
`cd mobile && npx -y pnpm@10.4.1 install --frozen-lockfile && cp
.env.example .env && npx -y pnpm@10.4.1 start` against a running server;
full details, API-URL rules and Play pointers in `mobile/README.md`.
