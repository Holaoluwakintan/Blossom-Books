// Real-data source: talks to the Express + tRPC server in /server (drizzle + MySQL).
// Enable with VITE_DATA_MODE=trpc. Procedures map 1:1 to server/routers.ts.
// Notes: the server moderates reviews/comments (status "pending" until an admin approves),
// and books go draft -> pending -> published through admin.moderateBook.
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import type { Chapter, ChapterMeta, Comment, DataSource, FeedItem, Journal, Me, Story, StoryDetail, StudioBook, Writer } from "./types";
import { bump } from "./store";
import { startLogin } from "@/lib/auth";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const api: any = createTRPCClient<any>({ links: [httpBatchLink({ url: "/api/trpc", transformer: superjson, fetch: (input, init) => fetch(input, { ...(init ?? {}), credentials: "include" }) })] });

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v ?? new Date().toISOString()));
const hueOf = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
const wordsOf = (t: string) => (t.trim().match(/\S+/g) ?? []).length;
const handleOf = (name: string, id: number) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 14) || "writer"}${id}`;

function toStory(s: Row): Story {
  return {
    id: s.id, slug: s.slug, title: s.title, subtitle: s.subtitle ?? "", description: s.description ?? "", category: s.category,
    coverUrl: s.coverUrl ?? null, authorId: s.authorId ?? 0, authorName: s.authorName, status: s.status ?? "published",
    createdAt: iso(s.createdAt), updatedAt: iso(s.updatedAt ?? s.createdAt), reads: s.reads ?? 0, likes: s.likes ?? 0,
    rating: Number(s.rating ?? 0), ratingCount: s.reviewCount ?? 0, chapterCount: s.chapterCount ?? s.chapters?.length ?? 0,
    minutes: s.estimatedMinutes ?? 5, complete: false,
  };
}
function toWriter(u: Row, extra: Partial<Writer> = {}): Writer {
  const name = u.name ?? "Blossom writer";
  return { id: u.id, name, handle: String(u.id), bio: u.bio ?? "", location: u.location ?? "", hue: hueOf(name), followers: 0, ...extra };
}
async function guard<T>(p: Promise<T>): Promise<T> {
  try { return await p; } catch (e: any) { if (e?.data?.code === "UNAUTHORIZED") throw new Error("SIGN_IN"); throw e; } // eslint-disable-line @typescript-eslint/no-explicit-any
}

export const trpc: DataSource = {
  mode: "trpc",
  async listStories(input = {}) {
    const rows: Row[] = await api.stories.list.query({ query: input.query, category: input.category, limit: input.limit ?? 50 });
    let list = rows.map(toStory);
    if (input.authorId) list = list.filter((s) => s.authorId === input.authorId);
    if (input.sort === "top") list.sort((a, b) => b.rating - a.rating);
    if (input.sort === "trending") list.sort((a, b) => (b.likes + b.reads) - (a.likes + a.reads));
    return list;
  },
  async getStory(slug) {
    const s: Row | undefined = await api.stories.bySlug.query({ slug });
    if (!s) return undefined;
    const author: Row | undefined = s.authorId ? await api.community.author.query({ id: s.authorId }).catch(() => undefined) : undefined;
    let saved = false; let progress;
    try { const lib: Row[] = await api.reader.library.query(); saved = lib.some((r) => r.story.id === s.id); const p: Row | undefined = await api.reader.progress.query({ storyId: s.id }); if (p) progress = { storyId: s.id, chapter: p.chapterNumber, percent: p.progressPercent, updatedAt: iso(p.lastReadAt) }; } catch { /* signed out */ }
    const eng: Row = await api.stories.engagement.query({ storyId: s.id }).catch(() => ({ likes: {}, liked: [] }));
    const chapters: ChapterMeta[] = (s.chapters ?? []).map((c: Row) => ({ number: c.chapterNumber, title: c.title, words: wordsOf(c.body ?? ""), likes: eng.likes?.[c.chapterNumber] ?? 0, comments: 0, createdAt: iso(c.createdAt) }));
    const detail: StoryDetail = {
      ...toStory({ ...s, chapterCount: chapters.length, likes: chapters.reduce((a, c) => a + c.likes, 0) }), chapters,
      reviews: (s.reviews ?? []).map((r: Row) => ({ id: r.review.id, userName: r.user?.name ?? "Reader", hue: hueOf(r.user?.name ?? "R"), rating: r.review.rating, body: r.review.body, createdAt: iso(r.review.createdAt) })),
      author: author ? toWriter(author.user, { followers: author.followers, following: author.following }) : toWriter({ id: s.authorId ?? 0, name: s.authorName, bio: s.authorBio }),
      saved, progress,
    };
    return detail;
  },
  async getChapter(slug, n) {
    const s: Row | undefined = await api.stories.bySlug.query({ slug });
    const c: Row | undefined = s?.chapters?.find((x: Row) => x.chapterNumber === n);
    if (!s || !c) return undefined;
    const eng: Row = await api.stories.engagement.query({ storyId: s.id }).catch(() => ({ likes: {}, liked: [] }));
    const ch: Chapter = { number: n, title: c.title, words: wordsOf(c.body), likes: eng.likes?.[n] ?? 0, comments: 0, createdAt: iso(c.createdAt), body: c.body, liked: (eng.liked ?? []).includes(n) };
    return ch;
  },
  async genres() {
    const rows = await trpc.listStories({ limit: 100 });
    const m = new Map<string, number>(); rows.forEach((s) => m.set(s.category, (m.get(s.category) ?? 0) + 1));
    return [...m.entries()].map(([name, count]) => ({ name, count }));
  },
  async writers() { const rows: Row[] = await api.community.profiles.query(); return rows.map((p) => toWriter(p, { followers: p.followers, following: p.following })); },
  async writer(idOrHandle) {
    const r: Row | undefined = await api.community.author.query({ id: Number(idOrHandle) }).catch(() => undefined);
    if (!r) return undefined;
    return { ...toWriter(r.user, { followers: r.followers, following: r.following }), stories: r.stories.map(toStory), journals: r.journals.map(toJournal) };
  },
  async feed(mode) {
    const rows: Row[] = await api.community.feed.query({ mode });
    return rows.map((i): FeedItem => {
      const author = toWriter({ id: i.author.id, name: i.author.name });
      if (i.kind === "journal") return { kind: "journal", id: `j${i.id}`, at: iso(i.publishedAt), author, journal: { id: i.id, slug: i.slug, title: i.title, excerpt: i.excerpt, body: "", category: i.category, authorId: i.author.id, publishedAt: iso(i.publishedAt), likes: 0 } };
      if (i.kind === "book") return { kind: "chapter", id: `b${i.id}`, at: iso(i.publishedAt), author, story: toStory({ id: i.id, slug: i.slug, title: i.title, description: i.excerpt, category: i.category, authorName: i.author.name, authorId: i.author.id }), chapter: { number: 1, title: i.title, words: 0, likes: 0, comments: 0, createdAt: iso(i.publishedAt) } };
      return { kind: "announcement", id: `a${i.id}`, at: iso(i.publishedAt), author, body: i.excerpt };
    });
  },
  async journal(slug) { const j: Row | undefined = await api.community.journalBySlug.query({ slug }); return j ? { ...toJournal(j.journal ?? j), author: toWriter(j.author ?? { id: j.authorId, name: "Writer" }) } : undefined; },
  async createJournal(input) { await guard(api.community.createJournal.mutate({ ...input, publish: true })); bump(); return { id: 0, slug: "", likes: 0, authorId: 0, publishedAt: new Date().toISOString(), ...input }; },
  async toggleFollow(writerId) { const r: Row = await guard(api.community.toggleFollow.mutate({ writerId })); bump(); return Boolean(r?.following); },
  async me() { const u: Row | null = await api.auth.me.query(); return u ? { id: u.id, name: u.name ?? "Reader", handle: handleOf(u.name ?? "reader", u.id), bio: u.bio ?? "", location: u.location ?? "", hue: hueOf(u.name ?? "R"), joinedAt: iso(u.createdAt) } : null; },
  async signIn() { startLogin(); return null; },
  async signOut() { await api.auth.logout.mutate(); bump(); },
  async updateMe(input) { const me = (await trpc.me())!; await guard(api.profile.update.mutate({ name: input.name ?? me.name, bio: input.bio ?? me.bio, location: input.location ?? me.location, website: "", profileVisibility: "public", emailNotifications: true })); bump(); return { ...me, ...input }; },
  async deleteAccount() { await guard(api.profile.deleteAccount.mutate()); bump(); },
  async library() {
    const [saved, progress]: [Row[], Row[]] = await guard(Promise.all([api.reader.library.query(), api.reader.progressList.query()]));
    const entries = progress.map((p) => ({ story: toStory(p.story), progress: { storyId: p.story.id, chapter: p.progress?.chapterNumber ?? p.chapterNumber ?? 1, percent: p.progress?.progressPercent ?? p.progressPercent ?? 0, updatedAt: iso(p.progress?.lastReadAt ?? p.lastReadAt) } }));
    return { reading: entries.filter((e) => e.progress.percent < 95), finished: entries.filter((e) => e.progress.percent >= 95), saved: saved.map((r) => toStory(r.story)) };
  },
  async toggleSave(storyId) { const r: Row = await guard(api.reader.toggleSave.mutate({ storyId })); bump(); return Boolean(r?.saved); },
  async saveProgress(storyId, chapter, percent) { await api.reader.saveProgress.mutate({ storyId, chapterNumber: chapter, progressPercent: Math.round(percent) }).catch(() => undefined); },
  async toggleLike(storyId, chapter) { const r: Row = await guard(api.reader.toggleLike.mutate({ storyId, chapterNumber: chapter })); bump(); return { liked: Boolean(r.liked), likes: r.likes ?? 0 }; },
  async comments(storyId, chapter) { const rows: Row[] = await api.stories.comments.query({ storyId, chapterNumber: chapter }); return rows.map((r): Comment => ({ id: r.comment?.id ?? r.id, userId: r.user?.id ?? 0, userName: r.user?.name ?? "Reader", hue: hueOf(r.user?.name ?? "R"), body: r.comment?.body ?? r.body, createdAt: iso(r.comment?.createdAt ?? r.createdAt) })); },
  async addComment(storyId, chapter, body) { await guard(api.reader.comment.mutate({ storyId, chapterNumber: chapter, body })); bump(); return { id: Date.now(), userId: 0, userName: "You", hue: 330, body, createdAt: new Date().toISOString(), mine: true }; },
  async addReview(storyId, rating, body) { await guard(api.reader.review.mutate({ storyId, rating, body })); bump(); },
  async notifications() { const rows: Row[] = await guard(api.community.notifications.query()); return rows.map((n) => ({ id: n.id, message: n.message, href: "/notifications", at: iso(n.createdAt), read: Boolean(n.readAt), kind: n.type === "follow" ? "follow" : n.type === "comment" ? "comment" : "system" })); },
  async markNotificationsRead() { await guard(api.community.markNotificationsRead.mutate()); bump(); },
  async myBooks() { const rows: Row[] = await guard(api.writer.books.query()); return rows.map(toStudio); },
  async myBook(id) { const rows: Row[] = await guard(api.writer.books.query()); const r = rows.find((b) => b.id === id); return r ? toStudio(r) : undefined; },
  async saveBook(input) {
    const existing = input.id ? await trpc.myBook(input.id) : undefined;
    const me = await trpc.me();
    const r: Row = await guard(api.writer.saveBook.mutate({ id: input.id, title: input.title, subtitle: input.subtitle, description: input.description, category: input.category, authorName: me?.name ?? "Writer", coverUrl: input.coverUrl ?? undefined, chapters: (existing?.chapters ?? []).map((c) => ({ title: c.title, body: c.body })) }));
    bump(); return (await trpc.myBook(r.id))!;
  },
  async saveChapter(bookId, input) {
    const r: Row = await guard(api.writer.publishChapter.mutate({ storyId: bookId, chapterNumber: input.number, title: input.title, body: input.body, publish: input.publish }));
    bump(); void r; return (await trpc.myBook(bookId))!;
  },
  async deleteBook() { throw new Error("Deleting books needs an admin on the live server."); },
};

function toJournal(j: Row): Journal { return { id: j.id, slug: j.slug, title: j.title, excerpt: j.excerpt, body: j.body ?? "", category: j.category ?? "Reflection", authorId: j.authorId, publishedAt: iso(j.publishedAt ?? j.createdAt), likes: 0 }; }
function toStudio(b: Row): StudioBook { return { ...toStory(b), chapters: (b.chapters ?? []).map((c: Row) => ({ number: c.chapterNumber, title: c.title, body: c.body, words: wordsOf(c.body), likes: c.likes ?? 0, comments: 0, createdAt: iso(c.createdAt), draft: Boolean(c.isDraft) })), followers: 0 }; }
