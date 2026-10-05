// Demo data source: a seeded library (catalog.json + /content/<slug>.json) plus the
// visitor's own activity kept on this device (localStorage). It implements the same
// DataSource interface as the tRPC adapter, so switching to the real server is one env var.
import catalogJson from "./catalog.json";
import type { Chapter, ChapterMeta, Comment, DataSource, FeedItem, Journal, ListInput, Me, Notification, Progress, Review, SaveBookInput, Story, StoryDetail, StudioBook, Writer } from "./types";
import { bump } from "./store";

type SeedChapter = { title: string; words: number; likes: number };
type SeedBook = Omit<Story, "chapterCount" | "minutes" | "likes" | "status" | "updatedAt" | "createdAt" | "coverUrl"> & { cover: string; createdDaysAgo: number; daysAgo: number; chapters: SeedChapter[] };
type SeedComment = { userName: string; hue: number; body: string; daysAgo: number };
type Catalog = {
  authors: Array<Omit<Writer, "following" | "works">>;
  books: SeedBook[];
  reviews: Record<string, Array<Omit<Review, "id" | "createdAt"> & { daysAgo: number }>>;
  comments: Record<string, SeedComment[]>;
  journals: Array<Omit<Journal, "id" | "publishedAt"> & { daysAgo: number }>;
  announcements: Array<{ authorId: number; body: string; daysAgo: number }>;
};
const catalog = catalogJson as unknown as Catalog;

const KEY = "blossom-books:v1";
const ME_ID = 1000;
const NOW = Date.now();
const ago = (days: number) => new Date(NOW - days * 86400000 - 3600000 * 3).toISOString();
const wpm = 230;

type StoredChapter = ChapterMeta & { body: string; draft?: boolean };
type MyBook = Omit<StudioBook, "chapters" | "followers"> & { chapters: StoredChapter[] };
type State = {
  me: Me | null;
  saved: number[];
  progress: Record<number, Progress>;
  likes: Record<string, boolean>;
  comments: Record<string, Comment[]>;
  reviews: Record<number, Review[]>;
  follows: number[];
  books: MyBook[];
  journals: Journal[];
  notifications: Notification[];
  reads: Record<number, number>;
  seq: number;
};
const empty = (): State => ({ me: null, saved: [], progress: {}, likes: {}, comments: {}, reviews: {}, follows: [], books: [], journals: [], notifications: [], reads: {}, seq: 5000 });

function load(): State {
  try { const raw = localStorage.getItem(KEY); if (raw) return { ...empty(), ...JSON.parse(raw) }; } catch { /* private mode */ }
  return empty();
}
let state = load();
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota: keep in memory */ }
  bump();
}
const nextId = () => ++state.seq;
const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 60));

// ---------- seeded stories ----------
const seedStories: Story[] = catalog.books.map((b) => ({
  id: b.id, slug: b.slug, title: b.title, subtitle: b.subtitle, description: b.description, category: b.category,
  coverUrl: b.cover, authorId: b.authorId, authorName: b.authorName, status: "published", createdAt: ago(b.createdDaysAgo), updatedAt: ago(b.daysAgo),
  reads: b.reads, likes: b.chapters.reduce((s, c) => s + c.likes, 0), rating: b.rating, ratingCount: b.ratingCount,
  chapterCount: b.chapters.length, minutes: Math.max(1, Math.round(b.chapters.reduce((s, c) => s + c.words, 0) / wpm)), complete: b.complete, tags: b.tags,
}));
const seedBySlug = new Map(catalog.books.map((b) => [b.slug, b]));

function myStoryToStory(b: MyBook): Story {
  const pub = b.chapters.filter((c) => !c.draft);
  return { ...b, chapterCount: pub.length, minutes: Math.max(1, Math.round(pub.reduce((s, c) => s + c.words, 0) / wpm)), likes: pub.reduce((s, c) => s + c.likes, 0) };
}
function liveStories(): Story[] {
  const mine = state.books.filter((b) => b.status === "published" && b.chapters.some((c) => !c.draft)).map(myStoryToStory);
  return [...mine, ...seedStories].map(withLocal);
}
function withLocal(s: Story): Story {
  const extraLikes = Object.keys(state.likes).filter((k) => k.startsWith(`${s.id}:`) && state.likes[k]).length;
  const myReviews = state.reviews[s.id] ?? [];
  const ratingCount = s.ratingCount + myReviews.length;
  const rating = ratingCount ? (s.rating * s.ratingCount + myReviews.reduce((a, r) => a + r.rating, 0)) / ratingCount : 0;
  return { ...s, likes: s.likes + extraLikes, reads: s.reads + (state.reads[s.id] ?? 0), ratingCount, rating: Math.round(rating * 10) / 10 };
}
const trendScore = (s: Story) => {
  const ageDays = Math.max(1, (NOW - new Date(s.updatedAt).getTime()) / 86400000);
  return (s.reads + s.likes * 6) / Math.pow(ageDays + 2, 0.8);
};

// ---------- writers ----------
function meAsWriter(): Writer | undefined {
  if (!state.me) return undefined;
  return { id: ME_ID, name: state.me.name, handle: state.me.handle, bio: state.me.bio || "New on Blossom Books.", location: state.me.location, hue: state.me.hue, followers: 0, works: state.books.filter((b) => b.status === "published").length };
}
function allWriters(): Writer[] {
  const stories = liveStories();
  const list = catalog.authors.map((a) => ({ ...a, followers: a.followers + (state.follows.includes(a.id) ? 1 : 0), following: state.follows.includes(a.id), works: stories.filter((s) => s.authorId === a.id).length }));
  const me = meAsWriter();
  return me ? [...list, me] : list;
}
const writerById = (id: number) => allWriters().find((w) => w.id === id);

// ---------- chapters ----------
const contentCache = new Map<string, Promise<{ chapters: Array<{ title: string; body: string }> }>>();
function fetchContent(slug: string) {
  let p = contentCache.get(slug);
  if (!p) { p = fetch(`/content/${slug}.json`).then((r) => { if (!r.ok) throw new Error("This chapter could not load. Check your connection and try again."); return r.json(); }); p.catch(() => contentCache.delete(slug)); contentCache.set(slug, p); }
  return p;
}
const ckey = (storyId: number, n: number) => `${storyId}:${n}`;
function chapterMetas(storyId: number, slug: string): ChapterMeta[] {
  const seed = seedBySlug.get(slug);
  if (seed) return seed.chapters.map((c, i) => ({ number: i + 1, title: c.title, words: c.words, likes: c.likes + (state.likes[ckey(storyId, i + 1)] ? 1 : 0), comments: (catalog.comments[`${slug}:${i + 1}`]?.length ?? 0) + (state.comments[ckey(storyId, i + 1)]?.length ?? 0), createdAt: ago(Math.max(0, (seed.chapters.length - i - 1) * 4 + (seed.daysAgo ?? 0))) }));
  const mine = state.books.find((b) => b.id === storyId);
  return (mine?.chapters ?? []).filter((c) => !c.draft).map((c) => ({ number: c.number, title: c.title, words: c.words, likes: c.likes + (state.likes[ckey(storyId, c.number)] ? 1 : 0), comments: state.comments[ckey(storyId, c.number)]?.length ?? 0, createdAt: c.createdAt }));
}
const words = (t: string) => (t.trim().match(/\S+/g) ?? []).length;
const handleOf = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 18) || "reader";
const slugify = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "untitled";

function requireMe(): Me { if (!state.me) throw new Error("SIGN_IN"); return state.me; }
function notify(n: Omit<Notification, "id" | "at" | "read">) { state.notifications.unshift({ ...n, id: nextId(), at: new Date().toISOString(), read: false }); }

function studioBook(b: MyBook): StudioBook { return { ...myStoryToStory(b), chapters: b.chapters.map((c) => ({ ...c, likes: c.likes + (state.likes[ckey(b.id, c.number)] ? 1 : 0), comments: state.comments[ckey(b.id, c.number)]?.length ?? 0 })), followers: 0 }; }

export const demo: DataSource = {
  mode: "demo",

  async listStories(input: ListInput = {}) {
    let list = liveStories();
    if (input.authorId) list = list.filter((s) => s.authorId === input.authorId);
    if (input.category) list = list.filter((s) => s.category === input.category);
    if (input.query) {
      const q = input.query.toLowerCase();
      list = list.filter((s) => [s.title, s.subtitle, s.authorName, s.category, s.description, ...(s.tags ?? [])].join(" ").toLowerCase().includes(q));
    }
    const sort = input.sort ?? "trending";
    list.sort((a, b) => sort === "new" ? b.updatedAt.localeCompare(a.updatedAt) : sort === "top" ? (b.rating * Math.log(b.ratingCount + 2)) - (a.rating * Math.log(a.ratingCount + 2)) : trendScore(b) - trendScore(a));
    return delay(input.limit ? list.slice(0, input.limit) : list);
  },

  async getStory(slug) {
    const s = liveStories().find((x) => x.slug === slug);
    if (!s) return undefined;
    const reviews: Review[] = [...(state.reviews[s.id] ?? []), ...((catalog.reviews[slug] ?? []).map((r, i) => ({ ...r, id: s.id * 100 + i, createdAt: ago(r.daysAgo) })))];
    const author = writerById(s.authorId)!;
    const detail: StoryDetail = { ...s, chapters: chapterMetas(s.id, slug), reviews, author, saved: state.saved.includes(s.id), progress: state.progress[s.id] };
    return delay(detail);
  },

  async getChapter(slug, n) {
    const s = liveStories().find((x) => x.slug === slug);
    if (!s) return undefined;
    const metas = chapterMetas(s.id, slug);
    const meta = metas.find((m) => m.number === n);
    if (!meta) return undefined;
    let body = "";
    if (seedBySlug.has(slug)) body = (await fetchContent(slug)).chapters[n - 1]?.body ?? "";
    else body = state.books.find((b) => b.id === s.id)?.chapters.find((c) => c.number === n)?.body ?? "";
    if (n === 1 && !sessionStorage.getItem(`read:${s.id}`)) { try { sessionStorage.setItem(`read:${s.id}`, "1"); } catch { /* ignore */ } state.reads[s.id] = (state.reads[s.id] ?? 0) + 1; save(); }
    const chapter: Chapter = { ...meta, body, liked: Boolean(state.likes[ckey(s.id, n)]) };
    return chapter;
  },

  async genres() {
    const counts = new Map<string, number>();
    liveStories().forEach((s) => counts.set(s.category, (counts.get(s.category) ?? 0) + 1));
    return [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  },

  async writers() { return delay(allWriters().filter((w) => w.id !== ME_ID).sort((a, b) => b.followers - a.followers)); },

  async writer(handleOrId) {
    const w = allWriters().find((x) => x.handle === handleOrId || String(x.id) === handleOrId);
    if (!w) return undefined;
    const stories = await demo.listStories({ authorId: w.id, sort: "new" });
    const journals = allJournals().filter((j) => j.authorId === w.id);
    return { ...w, stories, journals };
  },

  async feed(mode) {
    const writers = new Map(allWriters().map((w) => [w.id, w]));
    const items: FeedItem[] = [];
    allJournals().forEach((j) => { const a = writers.get(j.authorId); if (a) items.push({ kind: "journal", id: `j${j.id}`, at: j.publishedAt, author: a, journal: j }); });
    catalog.announcements.forEach((an, i) => { const a = writers.get(an.authorId); if (a) items.push({ kind: "announcement", id: `a${i}`, at: ago(an.daysAgo), author: a, body: an.body }); });
    liveStories().forEach((s) => { const a = writers.get(s.authorId); const metas = chapterMetas(s.id, s.slug); const last = metas[metas.length - 1]; if (a && last) items.push({ kind: "chapter", id: `c${s.id}`, at: last.createdAt, author: a, story: s, chapter: last }); });
    const filtered = mode === "following" ? items.filter((i) => state.follows.includes(i.author.id) || i.author.id === ME_ID) : items;
    return delay(filtered.sort((a, b) => b.at.localeCompare(a.at)));
  },

  async journal(slug) {
    const j = allJournals().find((x) => x.slug === slug);
    if (!j) return undefined;
    return { ...j, author: writerById(j.authorId)! };
  },

  async createJournal(input) {
    requireMe();
    const j: Journal = { id: nextId(), slug: `${slugify(input.title)}-${state.seq}`, title: input.title, excerpt: input.excerpt || input.body.slice(0, 160), body: input.body, category: input.category || "Reflection", authorId: ME_ID, publishedAt: new Date().toISOString(), likes: 0 };
    state.journals.unshift(j); save(); return j;
  },

  async toggleFollow(writerId) {
    requireMe();
    const on = !state.follows.includes(writerId);
    state.follows = on ? [...state.follows, writerId] : state.follows.filter((x) => x !== writerId);
    if (on) { const w = writerById(writerId); if (w) notify({ kind: "follow", message: `You're following ${w.name}. Their new chapters will show up in your feed.`, href: `/writers/${w.handle}` }); }
    save(); return on;
  },

  async me() { return state.me; },
  async signIn(name) {
    const clean = (name ?? "").trim().slice(0, 60) || "Reader";
    state.me = { id: ME_ID, name: clean, handle: handleOf(clean), bio: "", location: "", hue: Math.floor(Math.random() * 360), joinedAt: new Date().toISOString() };
    if (!state.notifications.length) notify({ kind: "system", message: `Welcome to Blossom Books, ${clean.split(" ")[0]}. Start with a trending story or open the Studio to write your own.`, href: "/discover" });
    save(); return state.me;
  },
  async signOut() { state.me = null; save(); },
  async updateMe(input) { const me = requireMe(); state.me = { ...me, ...input, handle: input.name ? handleOf(input.name) : me.handle }; save(); return state.me; },
  async deleteAccount() { state = empty(); try { localStorage.removeItem(KEY); } catch { /* ignore */ } bump(); },

  async library() {
    const stories = new Map(liveStories().map((s) => [s.id, s]));
    const entries = Object.values(state.progress).filter((p) => stories.has(p.storyId)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((p) => ({ story: stories.get(p.storyId)!, progress: p }));
    const isDone = (e: { story: Story; progress: Progress }) => e.progress.chapter >= e.story.chapterCount && e.progress.percent >= 95;
    return { reading: entries.filter((e) => !isDone(e)), finished: entries.filter(isDone), saved: state.saved.map((id) => stories.get(id)).filter(Boolean) as Story[] };
  },
  async toggleSave(storyId) { requireMe(); const on = !state.saved.includes(storyId); state.saved = on ? [storyId, ...state.saved] : state.saved.filter((x) => x !== storyId); save(); return on; },
  async saveProgress(storyId, chapter, percent) {
    const prev = state.progress[storyId];
    if (prev && prev.chapter === chapter && Math.abs(prev.percent - percent) < 3) return;
    state.progress[storyId] = { storyId, chapter, percent: Math.round(percent), updatedAt: new Date().toISOString() };
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  },
  async toggleLike(storyId, chapter) {
    requireMe();
    const k = ckey(storyId, chapter); const on = !state.likes[k];
    if (on) state.likes[k] = true; else delete state.likes[k];
    save();
    const s = liveStories().find((x) => x.id === storyId);
    const meta = s ? chapterMetas(storyId, s.slug).find((m) => m.number === chapter) : undefined;
    return { liked: on, likes: meta?.likes ?? 0 };
  },
  async comments(storyId, chapter) {
    const s = liveStories().find((x) => x.id === storyId);
    const seeded: Comment[] = s ? (catalog.comments[`${s.slug}:${chapter}`] ?? []).map((c, i) => ({ id: storyId * 1000 + chapter * 50 + i, userId: 0, userName: c.userName, hue: c.hue, body: c.body, createdAt: ago(c.daysAgo) })) : [];
    return delay([...(state.comments[ckey(storyId, chapter)] ?? []).map((c) => ({ ...c, mine: true })), ...seeded]);
  },
  async addComment(storyId, chapter, body) {
    const me = requireMe();
    const c: Comment = { id: nextId(), userId: ME_ID, userName: me.name, hue: me.hue, body: body.trim().slice(0, 2000), createdAt: new Date().toISOString() };
    const k = ckey(storyId, chapter); state.comments[k] = [c, ...(state.comments[k] ?? [])]; save(); return c;
  },
  async addReview(storyId, rating, body) {
    const me = requireMe();
    state.reviews[storyId] = [{ id: nextId(), userName: me.name, hue: me.hue, rating, body: body.trim(), createdAt: new Date().toISOString() }, ...(state.reviews[storyId] ?? []).filter((r) => r.userName !== me.name)];
    save();
  },
  async notifications() { return state.notifications; },
  async markNotificationsRead() { state.notifications = state.notifications.map((n) => ({ ...n, read: true })); save(); },

  async myBooks() { requireMe(); return state.books.map(studioBook).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); },
  async myBook(id) { requireMe(); const b = state.books.find((x) => x.id === id); return b ? studioBook(b) : undefined; },
  async saveBook(input: SaveBookInput) {
    const me = requireMe(); const now = new Date().toISOString();
    if (input.id) {
      const b = state.books.find((x) => x.id === input.id); if (!b) throw new Error("Book not found");
      Object.assign(b, { title: input.title, subtitle: input.subtitle, description: input.description, category: input.category, coverUrl: input.coverUrl, coverPreset: input.coverPreset, complete: Boolean(input.complete), updatedAt: now });
      save(); return studioBook(b);
    }
    const id = nextId();
    const b: MyBook = { id, slug: `${slugify(input.title)}-${id}`, title: input.title, subtitle: input.subtitle, description: input.description, category: input.category, coverUrl: input.coverUrl, coverPreset: input.coverPreset, authorId: ME_ID, authorName: me.name, status: "draft", createdAt: now, updatedAt: now, reads: 0, likes: 0, rating: 0, ratingCount: 0, chapterCount: 0, minutes: 0, complete: false, chapters: [] };
    state.books.unshift(b); save(); return studioBook(b);
  },
  async saveChapter(bookId, input) {
    requireMe();
    const b = state.books.find((x) => x.id === bookId); if (!b) throw new Error("Book not found");
    const now = new Date().toISOString();
    let c = input.number ? b.chapters.find((x) => x.number === input.number) : undefined;
    const wasDraft = c ? Boolean(c.draft) : true;
    if (!c) { c = { number: b.chapters.length + 1, title: input.title, body: input.body, words: 0, likes: 0, comments: 0, createdAt: now, draft: true }; b.chapters.push(c); }
    c.title = input.title.trim() || `Chapter ${c.number}`; c.body = input.body; c.words = words(input.body);
    if (input.publish) { c.draft = false; if (wasDraft) c.createdAt = now; b.status = "published"; }
    b.updatedAt = now;
    if (input.publish && wasDraft) notify({ kind: "chapter", message: `"${c.title}" is live. Readers following you will see it in their feed.`, href: `/read/${b.slug}/${c.number}` });
    save(); return studioBook(b);
  },
  async deleteBook(id) { requireMe(); state.books = state.books.filter((b) => b.id !== id); save(); },
};

function allJournals(): Journal[] {
  const seeded: Journal[] = catalog.journals.map((j, i) => ({ ...j, id: 900 + i, publishedAt: ago(j.daysAgo) }));
  return [...state.journals, ...seeded].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export const demoSeedStories = seedStories;
