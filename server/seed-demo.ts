/**
 * Seed the real MySQL database with the Blossom Books demo library
 * (9 writers, 10 books / 30 chapters, journals and announcements), so a fresh
 * deployment opens with the same content as the preview.
 *
 *   DATABASE_URL=mysql://... npx tsx server/seed-demo.ts
 *
 * Safe to re-run: writers are matched by openId "seed:<handle>" and books by slug.
 */
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { announcements, journals, stories, storyChapters, users } from "../drizzle/schema";

const root = path.resolve(import.meta.dirname, "..");
const catalog = JSON.parse(fs.readFileSync(path.join(root, "client/src/data/catalog.json"), "utf8"));
const daysAgo = (d: number) => new Date(Date.now() - d * 86400000);

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL first");
  const db = drizzle(process.env.DATABASE_URL);
  const userIds = new Map<number, number>();
  for (const a of catalog.authors) {
    const openId = `seed:${a.handle}`;
    const found = await db.select({ id: users.id }).from(users).where(eq(users.openId, openId)).limit(1);
    if (found[0]) { userIds.set(a.id, found[0].id); continue; }
    const res = await db.insert(users).values({ openId, name: a.name, bio: a.bio, location: a.location, loginMethod: "seed" });
    userIds.set(a.id, Number(res[0].insertId));
  }
  for (const b of catalog.books) {
    const exists = await db.select({ id: stories.id }).from(stories).where(eq(stories.slug, b.slug)).limit(1);
    if (exists[0]) continue;
    const content = JSON.parse(fs.readFileSync(path.join(root, "client/public/content", `${b.slug}.json`), "utf8"));
    const words = content.chapters.reduce((s: number, c: { body: string }) => s + c.body.split(/\s+/).length, 0);
    const res = await db.insert(stories).values({
      slug: b.slug, title: b.title, subtitle: b.subtitle || null, description: b.description, type: "story", category: b.category,
      coverUrl: `${b.cover}-720.webp`, authorId: userIds.get(b.authorId), authorName: b.authorName, status: "published",
      rating: String(b.rating), reviewCount: b.ratingCount, estimatedMinutes: Math.max(1, Math.round(words / 230)), createdAt: daysAgo(b.createdDaysAgo), updatedAt: daysAgo(b.daysAgo),
    });
    const storyId = Number(res[0].insertId);
    await db.insert(storyChapters).values(content.chapters.map((c: { title: string; body: string }, i: number) => ({ storyId, chapterNumber: i + 1, title: c.title, body: c.body })));
    console.log("seeded", b.slug);
  }
  for (const j of catalog.journals) {
    const exists = await db.select({ id: journals.id }).from(journals).where(eq(journals.slug, j.slug)).limit(1);
    if (exists[0]) continue;
    await db.insert(journals).values({ authorId: userIds.get(j.authorId)!, slug: j.slug, title: j.title, excerpt: j.excerpt, body: j.body, category: j.category, status: "published", publishedAt: daysAgo(j.daysAgo) });
  }
  for (const a of catalog.announcements) await db.insert(announcements).values({ authorId: userIds.get(a.authorId)!, body: a.body, status: "published", publishedAt: daysAgo(a.daysAgo) });
  console.log("done");
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
