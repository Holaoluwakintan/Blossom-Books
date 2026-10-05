# Blossom Books

**Stories that bloom.** A premium reading-and-writing community for African readers and writers, faith-friendly: Goodreads × Wattpad × Medium, built mobile-first for everyday Android phones.

Live preview: https://blossombooks-ng.vercel.app

## What's inside

- **Read**: trending, new and top-rated shelves, genres, search (titles, writers, places), book pages with chapters, ratings and reviews, and an immersive reader (Night / Sepia / Paper themes, text size, Literata or Inter, line spacing, progress bar, chapter list, resume where you stopped).
- **Engage**: like each chapter, comment per chapter, review books, follow writers, notifications.
- **Library**: continue reading with progress, saved books, finished books.
- **Write**: Writer Studio with stats, story setup (genre, synopsis, cover presets or your own art), a distraction-free chapter editor with autosave, save drafts, publish chapter by chapter.
- **Community**: a feed of new chapters, journals and writer notes (everyone / following), journal pages, writer profiles.
- **Trust**: community guidelines, privacy, delete account.

## Data modes

The client talks to one `DataSource` interface (`client/src/data/types.ts`) with two adapters:

| `VITE_DATA_MODE` | Adapter | What it does |
| --- | --- | --- |
| `demo` (default) | `client/src/data/demo.ts` | Seeded library (10 original books, 30 chapters, 9 writers, journals) from `client/src/data/catalog.json` and `client/public/content/*.json`. The visitor's account, library, progress, likes, comments, follows and their own published stories live in `localStorage` on that device. Static hosting, no server. |
| `trpc` | `client/src/data/trpc.ts` | The Express + tRPC server in `/server` (drizzle + MySQL), same procedures as before plus the additions below. |

```bash
pnpm install
pnpm build:web          # static demo build -> dist/public (what the Vercel preview runs)
pnpm check:web          # type-check the client
```

### Going live with real data

1. A MySQL database (e.g. TiDB Cloud Serverless free tier) -> `DATABASE_URL`, then `pnpm db:push` (applies migrations incl. `0008_blossom_books_engagement`).
2. Auth: the server uses Manus OAuth (`VITE_APP_ID`, `VITE_OAUTH_PORTAL_URL`, `OAUTH_SERVER_URL`, `JWT_SECRET`). Keep it if the app stays on Manus, or swap `server/_core/oauth.ts` for Google sign-in.
3. Cover uploads: Manus forge storage (`BUILT_IN_FORGE_API_URL`, `BUILT_IN_FORGE_API_KEY`) or any S3-compatible bucket in `server/storage.ts`.
4. `pnpm db:seed-demo` to load the sample library into the real database (optional).
5. Build with `VITE_DATA_MODE=trpc pnpm build` and run `pnpm start` on a Node host (Render, Railway, Fly).

## Server additions (Blossom Books)

- `chapterLikes` table, `comments.chapterNumber`, `storyChapters.isDraft` (migration `0008_blossom_books_engagement.sql`).
- `reader.toggleLike`, `stories.engagement`, `stories.comments({ chapterNumber })`, `reader.comment({ chapterNumber })`.
- `writer.publishChapter`: add or edit one chapter, save as draft or publish; followers are notified when a chapter of a live book is published.
- `server/seed-demo.ts`: seeds the demo library.

## Design

Part of the Blossom family: near-black and graphite with a dusty-rose accent and the four-petal mark. Instrument Serif for display, Inter for UI, Literata for reading (all self-hosted, free licences). Cover art is generated and textless; titles are typeset on top so every cover, including writers' own, shares one system. No UI framework: one hand-written stylesheet, small JS (≈95 KB gzipped first load), lazy-loaded screens and images.

`mobile/` (Expo scaffold) and `PLAY_STORE_READINESS.md` are unchanged.
