/**
 * Idempotent SAMPLE seed for local/preview only.
 *
 * Usage:
 *   pnpm seed:sample -- --dry-run          # validate + print summary, no DB
 *   SEED_SAMPLE=1 DATABASE_URL=... pnpm seed:sample
 *   DATABASE_URL=... pnpm seed:sample -- --confirm-sample
 *
 * Refuses NODE_ENV=production. Re-runs update rows by fixed slug/openId
 * instead of duplicating. Sample content is clearly labelled and must be
 * removed/replaced before any public launch.
 */
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { journals, stories, storyChapters, users } from "../drizzle/schema";
import { estimateReadMinutes } from "../shared/product";
import {
  SAMPLE_AUTHORS,
  SAMPLE_BOOKS,
  SAMPLE_JOURNALS,
  assertSeedAllowed,
  validateSampleData,
} from "./seed-data";

async function main() {
  const { dryRun } = assertSeedAllowed(
    {
      NODE_ENV: process.env.NODE_ENV,
      SEED_SAMPLE: process.env.SEED_SAMPLE,
      DATABASE_URL: process.env.DATABASE_URL,
    },
    process.argv.slice(2)
  );
  const problems = validateSampleData();
  if (problems.length) {
    throw new Error(`Sample data invalid:\n- ${problems.join("\n- ")}`);
  }
  const chapterCount = SAMPLE_BOOKS.reduce(
    (sum, book) => sum + book.chapters.length,
    0
  );
  console.log(
    `Sample catalogue: ${SAMPLE_AUTHORS.length} sample authors, ${SAMPLE_BOOKS.length} sample books (${chapterCount} chapters), ${SAMPLE_JOURNALS.length} sample journals.`
  );
  if (dryRun) {
    console.log("Dry run: data validated, no database touched.");
    return;
  }

  const db = drizzle(process.env.DATABASE_URL!);
  const authorIdByOpenId = new Map<string, number>();
  for (const author of SAMPLE_AUTHORS) {
    await db
      .insert(users)
      .values({
        openId: author.openId,
        name: author.name,
        bio: author.bio,
        profileVisibility: "public",
        role: "user",
      })
      .onDuplicateKeyUpdate({
        set: {
          name: author.name,
          bio: author.bio,
          profileVisibility: "public",
        },
      });
    const row = (
      await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.openId, author.openId))
        .limit(1)
    )[0];
    if (!row)
      throw new Error(`Failed to upsert sample author ${author.openId}`);
    authorIdByOpenId.set(author.openId, row.id);
  }

  for (const book of SAMPLE_BOOKS) {
    const author = SAMPLE_AUTHORS.find(a => a.openId === book.authorOpenId)!;
    const estimatedMinutes = estimateReadMinutes(
      book.chapters.map(chapter => chapter.body).join("\n")
    );
    const values = {
      slug: book.slug,
      title: book.title,
      subtitle: book.subtitle,
      description: book.description,
      category: book.category,
      authorId: authorIdByOpenId.get(book.authorOpenId)!,
      authorName: author.name,
      authorBio: author.bio,
      status: "published" as const,
      estimatedMinutes,
    };
    await db
      .insert(stories)
      .values(values)
      .onDuplicateKeyUpdate({ set: values });
    const story = (
      await db
        .select({ id: stories.id })
        .from(stories)
        .where(eq(stories.slug, book.slug))
        .limit(1)
    )[0];
    if (!story) throw new Error(`Failed to upsert sample book ${book.slug}`);
    for (let index = 0; index < book.chapters.length; index++) {
      const chapter = book.chapters[index];
      await db
        .insert(storyChapters)
        .values({
          storyId: story.id,
          chapterNumber: index + 1,
          title: chapter.title,
          body: chapter.body,
        })
        .onDuplicateKeyUpdate({
          set: { title: chapter.title, body: chapter.body },
        });
    }
    console.log(
      `Seeded sample book ${book.slug} (${book.chapters.length} chapters)`
    );
  }

  for (const journal of SAMPLE_JOURNALS) {
    const values = {
      slug: journal.slug,
      title: journal.title,
      excerpt: journal.excerpt,
      body: journal.body,
      category: journal.category,
      authorId: authorIdByOpenId.get(journal.authorOpenId)!,
      status: "published" as const,
      publishedAt: new Date(),
    };
    await db
      .insert(journals)
      .values(values)
      .onDuplicateKeyUpdate({ set: values });
    console.log(`Seeded sample journal ${journal.slug}`);
  }
  console.log("Sample seed complete (idempotent; safe to re-run).");
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
