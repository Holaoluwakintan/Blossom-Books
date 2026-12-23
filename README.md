# Blossom Books

Blossom Books is a community where Christian writers publish — books and
reflections by many authors, hosted by Blossom. Readers discover and read
published books and journals, follow writers, save stories to a library,
and join moderated comments and reviews. Writers publish journals and
announcements, and submit books through Book Studio for admin review.

Reading and publishing are currently free: there are no payments, premium
books or downloads yet. Do not market selling/premium/download features
until they are built.

## Local development

- Install: `pnpm install`
- Typecheck: `pnpm run check` · Tests: `pnpm test` · Build: `pnpm run build`
- Sample catalogue (local/preview only, clearly labelled sample content):
  `pnpm seed:sample:dry` to validate, or
  `SEED_SAMPLE=1 DATABASE_URL=... pnpm seed:sample` to insert. The seed
  refuses `NODE_ENV=production`.

## Notes

- Sign-in is Manus OAuth (`VITE_OAUTH_PORTAL_URL` / `VITE_APP_ID`);
  `JWT_SECRET` (32+ chars) is required in every environment.
- The live blossombooks-ng site is a different product; do not deploy this
  repo over it without a deliberate reconciliation decision.
- Mobile client lives in `mobile/` (Expo). Package/bundle IDs still use
  the legacy `com.blossomstories.app` identifier; display name is
  Blossom Books.
