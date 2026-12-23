import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  isNull,
  like,
  or,
  sql,
} from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { drizzle } from "drizzle-orm/mysql2";
import {
  announcements,
  blocks,
  comments,
  coverUploads,
  deletedIdentities,
  entitlements,
  follows,
  InsertUser,
  journals,
  moderationAuditLog,
  notifications,
  orders,
  readingProgress,
  reports,
  reviews,
  savedStories,
  stories,
  storyChapters,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";
import {
  bookSubmissionProblems,
  capFanout,
  databaseMode,
  moderationDecisionAllowed,
  coverStorageKey,
  filterBlockedAuthors,
  isPrivateAuthorHidden,
  isReportTargetType,
  likeContains,
  sniffImage,
  validateCoverUrl,
  withinCooldown,
  type ReportTargetType,
} from "./safety";
import { storageDelete, storagePut } from "./storage";
import { normalizeStorySort, type StorySort } from "../shared/product";
import {
  canReadFullBook,
  evaluateVerifiedPayment,
  gateChapters,
  isPaidBook,
  summarizeEarnings,
  MAX_FREE_PREVIEW_CHAPTERS,
  MAX_PRICE_KOBO,
  type OrderStatus,
} from "../shared/commerce";
import {
  generateReference,
  initializeTransaction,
  paystackConfig,
  paymentsConfigured,
  platformFeePercent,
  verifyTransaction,
  type VerifiedTransaction,
} from "./paystack";

/** User-facing failure: message is safe to show (see error masking). */
export function fail(
  code:
    | "BAD_REQUEST"
    | "NOT_FOUND"
    | "FORBIDDEN"
    | "CONFLICT"
    | "TOO_MANY_REQUESTS",
  message: string
): never {
  throw new TRPCError({ code, message });
}

/** Public user projection: id + name only. Never email/openId/role/etc. */
export const publicUserCols = { id: users.id, name: users.name };

/** Public story projection: everything except the internal adminNote. */
export const publicStoryCols = {
  id: stories.id,
  slug: stories.slug,
  title: stories.title,
  subtitle: stories.subtitle,
  description: stories.description,
  type: stories.type,
  category: stories.category,
  coverUrl: stories.coverUrl,
  authorId: stories.authorId,
  authorName: stories.authorName,
  authorBio: stories.authorBio,
  status: stories.status,
  priceKobo: stories.priceKobo,
  freePreviewChapters: stories.freePreviewChapters,
  rating: stories.rating,
  reviewCount: stories.reviewCount,
  estimatedMinutes: stories.estimatedMinutes,
  createdAt: stories.createdAt,
  updatedAt: stories.updatedAt,
};

/** Writer/admin story projection: public fields plus the editorial note. */
export const writerStoryCols = {
  ...publicStoryCols,
  adminNote: stories.adminNote,
};

export const chapterCols = {
  id: storyChapters.id,
  storyId: storyChapters.storyId,
  chapterNumber: storyChapters.chapterNumber,
  title: storyChapters.title,
  body: storyChapters.body,
  createdAt: storyChapters.createdAt,
};

export const commentCols = {
  id: comments.id,
  userId: comments.userId,
  storyId: comments.storyId,
  body: comments.body,
  status: comments.status,
  createdAt: comments.createdAt,
  updatedAt: comments.updatedAt,
};

export const reviewCols = {
  id: reviews.id,
  userId: reviews.userId,
  storyId: reviews.storyId,
  rating: reviews.rating,
  body: reviews.body,
  status: reviews.status,
  createdAt: reviews.createdAt,
};

/** Caller's own safe profile fields (no openId/loginMethod/sessionVersion). */
export const selfUserCols = {
  id: users.id,
  name: users.name,
  email: users.email,
  bio: users.bio,
  location: users.location,
  website: users.website,
  profileVisibility: users.profileVisibility,
  emailNotifications: users.emailNotifications,
  role: users.role,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
  lastSignedIn: users.lastSignedIn,
};
let _db: ReturnType<typeof drizzle> | null = null;
/**
 * Returns null ONLY in documented dev demo mode (no DATABASE_URL): reads
 * then return empty and production boot refuses to start that way. When a
 * DATABASE_URL is configured but unusable, this throws a masked INTERNAL
 * error: a configured-but-down database must never look like an empty
 * catalogue. Query-time connection failures likewise propagate and are
 * masked by the tRPC error formatter.
 */
export async function getDb() {
  if (!_db && databaseMode(process.env.DATABASE_URL) === "configured") {
    try {
      _db = drizzle(process.env.DATABASE_URL!);
    } catch (error) {
      console.error("[Database] Configured DATABASE_URL is unusable:", error);
      throw new TRPCError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Database is unavailable",
      });
    }
  }
  return _db;
}
export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;
  if (await isDeletedIdentity(user.openId))
    fail("FORBIDDEN", "This account was deleted and cannot be restored");
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  for (const field of ["name", "email", "loginMethod"] as const) {
    if (user[field] !== undefined) {
      values[field] = user[field] ?? null;
      updateSet[field] = values[field];
    }
  }
  if (user.lastSignedIn !== undefined) {
    values.lastSignedIn = user.lastSignedIn;
    updateSet.lastSignedIn = user.lastSignedIn;
  }
  if (user.role !== undefined) {
    values.role = user.role;
    updateSet.role = user.role;
  } else if (user.openId === ENV.ownerOpenId) {
    values.role = "admin";
    updateSet.role = "admin";
  }
  if (!values.lastSignedIn) values.lastSignedIn = new Date();
  if (!Object.keys(updateSet).length) updateSet.lastSignedIn = new Date();
  await db
    .insert(users)
    .values(values)
    .onDuplicateKeyUpdate({ set: updateSet });
}
export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(users)
    .where(eq(users.openId, openId))
    .limit(1);
  return result[0];
}
export async function isDeletedIdentity(openId: string): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const result = await db
    .select({ id: deletedIdentities.id })
    .from(deletedIdentities)
    .where(eq(deletedIdentities.openId, openId))
    .limit(1);
  return result.length > 0;
}

/** Revoke every outstanding session token for a user (logout/deletion). */
export async function bumpSessionVersion(userId: number) {
  const db = await getDb();
  if (!db) return { success: false as const };
  await db
    .update(users)
    .set({ sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, userId));
  return { success: true as const };
}

export async function getBlockedIds(
  userId: number | undefined
): Promise<Set<number>> {
  if (!userId) return new Set();
  const db = await getDb();
  if (!db) return new Set();
  const rows = await db
    .select({ blockedId: blocks.blockedId })
    .from(blocks)
    .where(eq(blocks.blockerId, userId));
  return new Set(rows.map(row => row.blockedId));
}

export async function isBlockedEitherWay(a: number, b: number) {
  const db = await getDb();
  if (!db) return false;
  const rows = await db
    .select({ id: blocks.id })
    .from(blocks)
    .where(
      or(
        and(eq(blocks.blockerId, a), eq(blocks.blockedId, b)),
        and(eq(blocks.blockerId, b), eq(blocks.blockedId, a))
      )
    )
    .limit(1);
  return rows.length > 0;
}

export async function blockUser(blockerId: number, blockedId: number) {
  const db = await getDb();
  if (!db) return { success: false as const };
  if (blockerId === blockedId) fail("BAD_REQUEST", "You cannot block yourself");
  const target = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, blockedId))
    .limit(1);
  if (!target[0]) fail("NOT_FOUND", "Writer not found");
  await db
    .insert(blocks)
    .values({ blockerId, blockedId })
    .onDuplicateKeyUpdate({ set: { blockedId } });
  // Blocking also severs follows in both directions.
  await db
    .delete(follows)
    .where(
      or(
        and(
          eq(follows.followerId, blockerId),
          eq(follows.followingId, blockedId)
        ),
        and(
          eq(follows.followerId, blockedId),
          eq(follows.followingId, blockerId)
        )
      )
    );
  return { success: true as const, blocked: true as const };
}

export async function unblockUser(blockerId: number, blockedId: number) {
  const db = await getDb();
  if (!db) return { success: false as const };
  await db
    .delete(blocks)
    .where(
      and(eq(blocks.blockerId, blockerId), eq(blocks.blockedId, blockedId))
    );
  return { success: true as const, blocked: false as const };
}

export async function listBlockedUsers(blockerId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      id: users.id,
      name: users.name,
      blockedAt: blocks.createdAt,
    })
    .from(blocks)
    .innerJoin(users, eq(blocks.blockedId, users.id))
    .where(eq(blocks.blockerId, blockerId))
    .orderBy(desc(blocks.createdAt));
}

export async function writeAuditLog(
  adminId: number,
  action: string,
  targetType: string,
  targetId: number,
  note?: string
) {
  const db = await getDb();
  if (!db) return;
  try {
    await db.insert(moderationAuditLog).values({
      adminId,
      action,
      targetType,
      targetId,
      note: note || null,
    });
  } catch (error) {
    console.error("[Moderation] Failed to write audit log:", error);
  }
}

export const PUBLISH_COOLDOWN_MS = 60_000;

/** Per-user publish cooldown across journals + announcements. */
export async function assertPublishCooldown(authorId: number) {
  const db = await getDb();
  if (!db) return;
  const [latestJournal, latestAnnouncement] = await Promise.all([
    db
      .select({ publishedAt: journals.publishedAt })
      .from(journals)
      .where(
        and(eq(journals.authorId, authorId), eq(journals.status, "published"))
      )
      .orderBy(desc(journals.publishedAt))
      .limit(1),
    db
      .select({ publishedAt: announcements.publishedAt })
      .from(announcements)
      .where(
        and(
          eq(announcements.authorId, authorId),
          eq(announcements.status, "published")
        )
      )
      .orderBy(desc(announcements.publishedAt))
      .limit(1),
  ]);
  const latest = [
    latestJournal[0]?.publishedAt,
    latestAnnouncement[0]?.publishedAt,
  ]
    .filter((value): value is Date => Boolean(value))
    .sort((a, b) => b.getTime() - a.getTime())[0];
  if (withinCooldown(latest, PUBLISH_COOLDOWN_MS))
    fail("TOO_MANY_REQUESTS", "Please wait a minute between publishing posts.");
}

/**
 * Notify followers of a new post: capped fan-out, batched inserts, and
 * never across a block in either direction.
 */
export async function notifyFollowers(
  authorId: number,
  type: "new_journal" | "announcement" | "new_book",
  referenceType: string,
  referenceId: number,
  message: string
) {
  const db = await getDb();
  if (!db) return;
  const followerRows = await db
    .select({ followerId: follows.followerId })
    .from(follows)
    .where(eq(follows.followingId, authorId))
    .limit(1000);
  const [blockedByAuthor, blockersOfAuthor] = await Promise.all([
    getBlockedIds(authorId),
    db
      .select({ blockerId: blocks.blockerId })
      .from(blocks)
      .where(eq(blocks.blockedId, authorId)),
  ]);
  const excluded = new Set<number>([
    ...Array.from(blockedByAuthor),
    ...blockersOfAuthor.map(row => row.blockerId),
  ]);
  const recipients = capFanout(
    followerRows.map(row => row.followerId).filter(id => !excluded.has(id))
  );
  for (let i = 0; i < recipients.length; i += 100) {
    const batch = recipients.slice(i, i + 100);
    await db.insert(notifications).values(
      batch.map(recipientId => ({
        recipientId,
        actorId: authorId,
        type,
        referenceType,
        referenceId,
        message: message.slice(0, 300),
      }))
    );
  }
}

export async function listPublishedStories(
  category?: string,
  limit = 50,
  offset = 0
) {
  const db = await getDb();
  if (!db) return [];
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const safeOffset = Math.max(0, Math.floor(offset));
  const where =
    category && category !== "All stories"
      ? and(eq(stories.status, "published"), eq(stories.category, category))
      : eq(stories.status, "published");
  return db
    .select(publicStoryCols)
    .from(stories)
    .where(where)
    .orderBy(desc(stories.createdAt))
    .limit(safeLimit)
    .offset(safeOffset);
}
export async function getPublishedStoryBySlug(
  slug: string,
  viewerId?: number,
  viewerRole?: string
) {
  const db = await getDb();
  if (!db) return undefined;
  const story = await db
    .select(publicStoryCols)
    .from(stories)
    .where(and(eq(stories.slug, slug), eq(stories.status, "published")))
    .limit(1);
  if (!story[0]) return undefined;
  const chapters = await db
    .select(chapterCols)
    .from(storyChapters)
    .where(eq(storyChapters.storyId, story[0].id))
    .orderBy(storyChapters.chapterNumber);
  const approvedReviews = await db
    .select({
      review: reviewCols,
      user: {
        id: users.id,
        name: users.name,
        profileVisibility: users.profileVisibility,
      },
    })
    .from(reviews)
    .leftJoin(users, eq(reviews.userId, users.id))
    .where(and(eq(reviews.storyId, story[0].id), eq(reviews.status, "visible")))
    .orderBy(desc(reviews.createdAt));
  const blockedIds = await getBlockedIds(viewerId);
  const visibleReviews = filterBlockedAuthors(
    approvedReviews.filter(
      row =>
        !row.user ||
        !isPrivateAuthorHidden(
          row.user.profileVisibility,
          row.user.id,
          viewerId
        )
    ),
    row => row.review.userId,
    blockedIds,
    viewerId
  ).map(row => ({
    review: row.review,
    user: row.user ? { id: row.user.id, name: row.user.name } : null,
  }));
  const rating = visibleReviews.length
    ? (
        visibleReviews.reduce((sum, row) => sum + row.review.rating, 0) /
        visibleReviews.length
      ).toFixed(1)
    : (story[0].rating ?? "0");
  // Real author card: profile bio (falling back to the book's authorBio),
  // real follower count and follow state. Private/blocked authors expose
  // no count and cannot be followed from here (Phase 2 rules).
  let author: {
    id: number | null;
    name: string;
    bio: string | null;
    followers: number | null;
    following: boolean;
    canFollow: boolean;
  } = {
    id: story[0].authorId,
    name: story[0].authorName,
    bio: story[0].authorBio,
    followers: null,
    following: false,
    canFollow: false,
  };
  if (story[0].authorId) {
    const authorRow = (
      await db
        .select({
          id: users.id,
          name: users.name,
          bio: users.bio,
          profileVisibility: users.profileVisibility,
        })
        .from(users)
        .where(eq(users.id, story[0].authorId))
        .limit(1)
    )[0];
    if (authorRow) {
      const isSelf = viewerId === authorRow.id;
      const hidden =
        !isSelf &&
        (isPrivateAuthorHidden(
          authorRow.profileVisibility,
          authorRow.id,
          viewerId
        ) ||
          blockedIds.has(authorRow.id));
      if (!hidden) {
        const [followerRows, followingRows] = await Promise.all([
          db
            .select({ id: follows.id })
            .from(follows)
            .where(eq(follows.followingId, authorRow.id)),
          viewerId && !isSelf
            ? db
                .select({ id: follows.id })
                .from(follows)
                .where(
                  and(
                    eq(follows.followerId, viewerId),
                    eq(follows.followingId, authorRow.id)
                  )
                )
            : Promise.resolve([]),
        ]);
        author = {
          id: authorRow.id,
          name: story[0].authorName || authorRow.name || "Blossom writer",
          bio: authorRow.bio || story[0].authorBio,
          followers: followerRows.length,
          following: followingRows.length > 0,
          canFollow: !isSelf,
        };
      }
    }
  }
  // Chapter gating (server-side): paid books return full text only for the
  // author, an admin, or an entitled reader; everyone else gets the free
  // preview chapters in full and locked metadata (no body) for the rest.
  // The mobile client uses this same endpoint, so it inherits the gating.
  const entitled = viewerId
    ? await hasEntitlement(viewerId, story[0].id)
    : false;
  const access = {
    priceKobo: story[0].priceKobo,
    freePreviewChapters: story[0].freePreviewChapters,
    isAuthor: viewerId !== undefined && story[0].authorId === viewerId,
    isAdmin: viewerRole === "admin",
    entitled,
  };
  const gatedChapters = gateChapters(chapters, access);
  const moreLikeThis = await db
    .select(publicStoryCols)
    .from(stories)
    .where(
      and(
        eq(stories.status, "published"),
        eq(stories.category, story[0].category),
        sql`${stories.id} <> ${story[0].id}`
      )
    )
    .orderBy(desc(stories.createdAt))
    .limit(4);
  return {
    ...story[0],
    chapters: gatedChapters,
    access: {
      paid: isPaidBook(story[0].priceKobo),
      entitled,
      canReadFull: canReadFullBook(access),
      paymentsConfigured: paymentsConfigured(),
    },
    reviews: visibleReviews,
    rating,
    reviewCount: visibleReviews.length || story[0].reviewCount,
    author,
    moreLikeThis,
  };
}
export async function searchPublishedStories(
  query?: string,
  category?: string,
  limit = 50,
  offset = 0,
  sort: StorySort = "recent"
) {
  const db = await getDb();
  if (!db) return [];
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit)));
  const safeOffset = Math.max(0, Math.floor(offset));
  const base =
    category && category !== "All stories"
      ? and(eq(stories.status, "published"), eq(stories.category, category))
      : eq(stories.status, "published");
  const cleanQuery = query?.trim().slice(0, 120);
  const where = cleanQuery
    ? and(
        base,
        or(
          like(stories.title, likeContains(cleanQuery)),
          like(stories.authorName, likeContains(cleanQuery)),
          like(stories.description, likeContains(cleanQuery)),
          like(stories.category, likeContains(cleanQuery))
        )
      )
    : base;
  const order =
    normalizeStorySort(sort) === "title"
      ? [asc(stories.title), desc(stories.createdAt)]
      : normalizeStorySort(sort) === "rating"
        ? [
            desc(sql`CAST(${stories.rating} AS DECIMAL(3,2))`),
            desc(stories.reviewCount),
            desc(stories.createdAt),
          ]
        : [desc(stories.createdAt)];
  return db
    .select(publicStoryCols)
    .from(stories)
    .where(where)
    .orderBy(...order)
    .limit(safeLimit)
    .offset(safeOffset);
}

/** Full published category list with counts (unfiltered, for Discover pills). */
export async function listStoryCategories() {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({ category: stories.category, count: count() })
    .from(stories)
    .where(eq(stories.status, "published"))
    .groupBy(stories.category)
    .orderBy(asc(stories.category));
  return rows.map(row => ({
    category: row.category,
    count: Number(row.count),
  }));
}

/** Real catalogue counts for the homepage (no invented social proof). */
export async function getCatalogueStats() {
  const db = await getDb();
  if (!db) return { publishedBooks: 0, authors: 0, categories: 0 };
  const [books, authors, categories] = await Promise.all([
    db
      .select({ value: count() })
      .from(stories)
      .where(eq(stories.status, "published")),
    db
      .select({ value: sql<number>`COUNT(DISTINCT ${stories.authorId})` })
      .from(stories)
      .where(eq(stories.status, "published")),
    db
      .select({ value: sql<number>`COUNT(DISTINCT ${stories.category})` })
      .from(stories)
      .where(eq(stories.status, "published")),
  ]);
  return {
    publishedBooks: Number(books[0]?.value ?? 0),
    authors: Number(authors[0]?.value ?? 0),
    categories: Number(categories[0]?.value ?? 0),
  };
}
export async function getReadingProgress(userId: number, storyId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(readingProgress)
    .where(
      and(
        eq(readingProgress.userId, userId),
        eq(readingProgress.storyId, storyId)
      )
    )
    .limit(1);
  return result[0];
}
export async function saveReadingProgress(
  userId: number,
  storyId: number,
  chapterNumber: number,
  progressPercent: number
) {
  const db = await getDb();
  if (!db) return { success: false as const };
  const story = await db
    .select({ id: stories.id })
    .from(stories)
    .where(and(eq(stories.id, storyId), eq(stories.status, "published")))
    .limit(1);
  if (!story[0]) fail("BAD_REQUEST", "Story is not available for reading");
  const safeChapter = Math.max(1, Math.floor(chapterNumber));
  const safePercent = Math.min(100, Math.max(0, Math.floor(progressPercent)));
  await db
    .insert(readingProgress)
    .values({
      userId,
      storyId,
      chapterNumber: safeChapter,
      progressPercent: safePercent,
    })
    .onDuplicateKeyUpdate({
      set: {
        chapterNumber: safeChapter,
        progressPercent: safePercent,
        lastReadAt: new Date(),
      },
    });
  return { success: true as const };
}

export async function listVisibleComments(storyId: number, viewerId?: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      comment: commentCols,
      user: {
        id: users.id,
        name: users.name,
        profileVisibility: users.profileVisibility,
      },
    })
    .from(comments)
    .innerJoin(users, eq(comments.userId, users.id))
    .where(and(eq(comments.storyId, storyId), eq(comments.status, "visible")))
    .orderBy(desc(comments.createdAt));
  const blockedIds = await getBlockedIds(viewerId);
  return filterBlockedAuthors(
    rows.filter(
      row =>
        !isPrivateAuthorHidden(
          row.user.profileVisibility,
          row.user.id,
          viewerId
        )
    ),
    row => row.user.id,
    blockedIds,
    viewerId
  ).map(row => ({
    comment: row.comment,
    user: { id: row.user.id, name: row.user.name },
  }));
}
export async function createComment(
  userId: number,
  storyId: number,
  body: string
) {
  const db = await getDb();
  if (!db) return { success: false as const };
  const story = await db
    .select({ id: stories.id })
    .from(stories)
    .where(and(eq(stories.id, storyId), eq(stories.status, "published")))
    .limit(1);
  if (!story[0]) fail("BAD_REQUEST", "Story is not available for comments");
  const cleanBody = body.trim();
  if (cleanBody.length < 2) fail("BAD_REQUEST", "Comment is too short");
  const result = await db
    .insert(comments)
    .values({ userId, storyId, body: cleanBody, status: "pending" });
  return { success: true as const, id: Number(result[0].insertId) };
}
export async function listModerationItems() {
  const db = await getDb();
  if (!db) return { comments: [], reviews: [] };
  const [commentRows, reviewRows] = await Promise.all([
    db
      .select({ comment: commentCols, user: publicUserCols })
      .from(comments)
      .innerJoin(users, eq(comments.userId, users.id))
      .where(eq(comments.status, "pending"))
      .orderBy(desc(comments.createdAt)),
    db
      .select({ review: reviewCols, user: publicUserCols })
      .from(reviews)
      .innerJoin(users, eq(reviews.userId, users.id))
      .where(eq(reviews.status, "pending"))
      .orderBy(desc(reviews.createdAt)),
  ]);
  return { comments: commentRows, reviews: reviewRows };
}
export async function moderateComment(
  id: number,
  status: "visible" | "hidden",
  adminId?: number
) {
  const db = await getDb();
  if (!db) return { success: false as const };
  await db.update(comments).set({ status }).where(eq(comments.id, id));
  if (adminId) await writeAuditLog(adminId, `comment.${status}`, "comment", id);
  return { success: true as const };
}
export async function moderateReview(
  id: number,
  status: "visible" | "hidden" | "flagged",
  adminId?: number
) {
  const db = await getDb();
  if (!db) return { success: false as const };
  await db.update(reviews).set({ status }).where(eq(reviews.id, id));
  if (adminId) await writeAuditLog(adminId, `review.${status}`, "review", id);
  return { success: true as const };
}
export const MAX_COVER_UPLOADS_PER_USER = 100;

export async function uploadBookCover(
  userId: number,
  filename: string,
  _declaredContentType: string,
  base64: string
) {
  const cleanBase64 = base64.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, "");
  if (
    !/^[A-Za-z0-9+/]+={0,2}$/.test(cleanBase64) ||
    cleanBase64.length % 4 === 1
  )
    fail("BAD_REQUEST", "Cover data is not valid base64");
  const data = Buffer.from(cleanBase64, "base64");
  if (!data.length || data.length > 5 * 1024 * 1024)
    fail("BAD_REQUEST", "Cover must be smaller than 5MB and cannot be empty");
  // Sniff magic bytes; the client-declared type/extension are not trusted,
  // so an HTML/SVG payload cannot be stored as a "png".
  const sniffed = sniffImage(data);
  if (!sniffed)
    fail("BAD_REQUEST", "Only JPG, PNG, and WebP covers are supported");
  const db = await getDb();
  if (db) {
    const existing = await db
      .select({ total: count() })
      .from(coverUploads)
      .where(eq(coverUploads.userId, userId));
    if ((existing[0]?.total ?? 0) >= MAX_COVER_UPLOADS_PER_USER)
      fail(
        "TOO_MANY_REQUESTS",
        "Cover upload limit reached for this account. Please contact support."
      );
  }
  const safeBase =
    filename
      .replace(/\.[a-z0-9]+$/i, "")
      .replace(/[^a-z0-9._-]/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "cover";
  const result = await storagePut(
    `blossom-covers/${userId}/${safeBase}.${sniffed.extension}`,
    data,
    sniffed.contentType
  );
  if (db) {
    await db
      .insert(coverUploads)
      .values({ userId, storageKey: result.key })
      .onDuplicateKeyUpdate({ set: { userId } });
  }
  return result;
}
export async function listWriterBooks(authorId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select(writerStoryCols)
    .from(stories)
    .where(eq(stories.authorId, authorId))
    .orderBy(desc(stories.updatedAt));
}
export async function getWriterBook(authorId: number, id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select(writerStoryCols)
    .from(stories)
    .where(and(eq(stories.id, id), eq(stories.authorId, authorId)))
    .limit(1);
  if (!result[0]) return undefined;
  const chapters = await db
    .select(chapterCols)
    .from(storyChapters)
    .where(eq(storyChapters.storyId, id))
    .orderBy(storyChapters.chapterNumber);
  return { ...result[0], chapters };
}
export async function saveWriterBook(
  authorId: number,
  input: {
    id?: number;
    title: string;
    subtitle?: string;
    description: string;
    category: string;
    authorName: string;
    authorBio?: string;
    coverUrl?: string;
    priceKobo?: number;
    freePreviewChapters?: number;
    chapters: Array<{ title: string; body: string }>;
  }
) {
  const db = await getDb();
  if (!db) return { success: false as const };
  let coverUrl: string | null;
  try {
    coverUrl = validateCoverUrl(input.coverUrl, authorId);
  } catch (error) {
    fail(
      "BAD_REQUEST",
      error instanceof Error ? error.message : "Invalid cover image"
    );
  }
  const priceKobo = Math.min(
    MAX_PRICE_KOBO,
    Math.max(0, Math.floor(input.priceKobo ?? 0))
  );
  const freePreviewChapters = Math.min(
    MAX_FREE_PREVIEW_CHAPTERS,
    Math.max(0, Math.floor(input.freePreviewChapters ?? 1))
  );
  const slugBase =
    input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "untitled-story";
  return db.transaction(async tx => {
    if (input.id) {
      const existing = await tx
        .select()
        .from(stories)
        .where(and(eq(stories.id, input.id), eq(stories.authorId, authorId)))
        .limit(1);
      if (!existing[0]) fail("NOT_FOUND", "Book not found");
      await tx
        .update(stories)
        .set({
          title: input.title,
          subtitle: input.subtitle || null,
          description: input.description,
          category: input.category,
          authorName: input.authorName,
          authorBio: input.authorBio || null,
          coverUrl,
          priceKobo,
          freePreviewChapters,
          status: "draft",
          adminNote: null,
        })
        .where(and(eq(stories.id, input.id), eq(stories.authorId, authorId)));
      await tx.delete(storyChapters).where(eq(storyChapters.storyId, input.id));
      if (input.chapters.length)
        await tx.insert(storyChapters).values(
          input.chapters.map((chapter, index) => ({
            storyId: input.id!,
            chapterNumber: index + 1,
            title: chapter.title,
            body: chapter.body,
          }))
        );
      return { success: true as const, id: input.id };
    }
    const result = await tx.insert(stories).values({
      slug: `${slugBase}-${Date.now()}`,
      title: input.title,
      subtitle: input.subtitle || null,
      description: input.description,
      type: "story",
      category: input.category,
      authorId,
      coverUrl,
      authorName: input.authorName,
      authorBio: input.authorBio || null,
      priceKobo,
      freePreviewChapters,
      status: "draft",
    });
    const id = Number(result[0].insertId);
    if (input.chapters.length)
      await tx.insert(storyChapters).values(
        input.chapters.map((chapter, index) => ({
          storyId: id,
          chapterNumber: index + 1,
          title: chapter.title,
          body: chapter.body,
        }))
      );
    return { success: true as const, id };
  });
}

export async function submitWriterBook(authorId: number, id: number) {
  const db = await getDb();
  if (!db) return { success: false as const };
  const book = await getWriterBook(authorId, id);
  if (!book) fail("NOT_FOUND", "Book not found");
  if (bookSubmissionProblems(book).length)
    fail(
      "BAD_REQUEST",
      "Add a title, synopsis, cover, author, and at least one complete chapter before submitting"
    );
  await db
    .update(stories)
    .set({ status: "pending", adminNote: null })
    .where(and(eq(stories.id, id), eq(stories.authorId, authorId)));
  return { success: true as const, id, status: "pending" as const };
}
export async function listPendingBooks() {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      story: writerStoryCols,
      author: { id: users.id, name: users.name, email: users.email },
    })
    .from(stories)
    .leftJoin(users, eq(stories.authorId, users.id))
    .where(eq(stories.status, "pending"))
    .orderBy(desc(stories.updatedAt));
  return Promise.all(
    rows.map(async row => ({
      ...row.story,
      writer: row.author,
      chapters: await db
        .select(chapterCols)
        .from(storyChapters)
        .where(eq(storyChapters.storyId, row.story.id))
        .orderBy(storyChapters.chapterNumber),
    }))
  );
}
export async function moderateBook(
  id: number,
  status: "published" | "rejected",
  adminNote?: string,
  adminId?: number
) {
  const db = await getDb();
  if (!db) return { success: false as const };
  const book = await db
    .select({
      authorId: stories.authorId,
      title: stories.title,
      status: stories.status,
    })
    .from(stories)
    .where(eq(stories.id, id))
    .limit(1);
  if (!book[0]) fail("NOT_FOUND", "Book not found");
  if (!moderationDecisionAllowed(book[0].status, status))
    fail(
      "CONFLICT",
      "Only a book awaiting review can be approved or rejected here"
    );
  const result = await db
    .update(stories)
    .set({
      status,
      // The note is the writer-facing rejection reason; approvals clear it
      // so no internal note can ever ride along on a published book.
      adminNote: status === "rejected" ? adminNote?.trim() || null : null,
    })
    .where(eq(stories.id, id));
  if (adminId)
    await writeAuditLog(
      adminId,
      `book.${status}`,
      "book",
      id,
      status === "rejected" ? adminNote : undefined
    );
  if (book[0].authorId) {
    await db.insert(notifications).values({
      recipientId: book[0].authorId,
      actorId: adminId ?? null,
      type: "admin",
      referenceType: "book",
      referenceId: id,
      message:
        status === "published"
          ? `Your book "${book[0].title}" was approved and published.`
          : `Your book "${book[0].title}" needs revision before publishing.`,
    });
  }
  return { success: result[0].affectedRows > 0, id, status };
}

/** Admin: read a book with full chapter bodies before deciding. */
export async function getAdminBook(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select({
      story: writerStoryCols,
      author: { id: users.id, name: users.name, email: users.email },
    })
    .from(stories)
    .leftJoin(users, eq(stories.authorId, users.id))
    .where(eq(stories.id, id))
    .limit(1);
  if (!rows[0]) return undefined;
  const chapters = await db
    .select(chapterCols)
    .from(storyChapters)
    .where(eq(storyChapters.storyId, id))
    .orderBy(storyChapters.chapterNumber);
  return { ...rows[0].story, writer: rows[0].author, chapters };
}

/** Admin takedown for instantly-published journals/announcements. */
export async function takedownContent(
  adminId: number,
  type: "journal" | "announcement",
  id: number,
  note?: string
) {
  const db = await getDb();
  if (!db) return { success: false as const };
  const table = type === "journal" ? journals : announcements;
  const result = await db
    .update(table)
    .set({ status: "hidden" })
    .where(eq(table.id, id));
  if (!result[0].affectedRows) fail("NOT_FOUND", "Content not found");
  await writeAuditLog(adminId, `${type}.hidden`, type, id, note);
  return { success: true as const };
}

async function reportTargetSummary(
  targetType: string,
  targetId: number
): Promise<string> {
  const db = await getDb();
  if (!db) return "";
  switch (targetType) {
    case "book": {
      const rows = await db
        .select({ value: stories.title })
        .from(stories)
        .where(eq(stories.id, targetId))
        .limit(1);
      return rows[0]?.value ?? "";
    }
    case "journal": {
      const rows = await db
        .select({ value: journals.title })
        .from(journals)
        .where(eq(journals.id, targetId))
        .limit(1);
      return rows[0]?.value ?? "";
    }
    case "announcement": {
      const rows = await db
        .select({ value: announcements.body })
        .from(announcements)
        .where(eq(announcements.id, targetId))
        .limit(1);
      return rows[0]?.value ?? "";
    }
    case "comment": {
      const rows = await db
        .select({ value: comments.body })
        .from(comments)
        .where(eq(comments.id, targetId))
        .limit(1);
      return rows[0]?.value ?? "";
    }
    case "review": {
      const rows = await db
        .select({ value: reviews.body })
        .from(reviews)
        .where(eq(reviews.id, targetId))
        .limit(1);
      return rows[0]?.value ?? "";
    }
    case "user": {
      const rows = await db
        .select({ value: users.name })
        .from(users)
        .where(eq(users.id, targetId))
        .limit(1);
      return rows[0]?.value ?? "";
    }
    default:
      return "";
  }
}

export async function listReports(
  status: "open" | "dismissed" | "actioned" = "open",
  limit = 100
) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      report: {
        id: reports.id,
        reporterId: reports.reporterId,
        targetType: reports.targetType,
        targetId: reports.targetId,
        reason: reports.reason,
        note: reports.note,
        status: reports.status,
        createdAt: reports.createdAt,
        resolvedAt: reports.resolvedAt,
        resolutionNote: reports.resolutionNote,
      },
      reporter: { id: users.id, name: users.name, email: users.email },
    })
    .from(reports)
    .innerJoin(users, eq(reports.reporterId, users.id))
    .where(eq(reports.status, status))
    .orderBy(desc(reports.createdAt))
    .limit(Math.min(200, Math.max(1, limit)));
  return Promise.all(
    rows.map(async row => ({
      ...row.report,
      reporter: row.reporter,
      targetSummary: (
        await reportTargetSummary(row.report.targetType, row.report.targetId)
      ).slice(0, 300),
    }))
  );
}

export async function actionReport(
  adminId: number,
  reportId: number,
  action: "dismiss" | "hide" | "resolve",
  note?: string
) {
  const db = await getDb();
  if (!db) return { success: false as const };
  const rows = await db
    .select({
      id: reports.id,
      targetType: reports.targetType,
      targetId: reports.targetId,
      status: reports.status,
    })
    .from(reports)
    .where(eq(reports.id, reportId))
    .limit(1);
  const report = rows[0];
  if (!report) fail("NOT_FOUND", "Report not found");
  if (action === "hide") {
    const { targetType, targetId } = report;
    if (targetType === "book") {
      await db
        .update(stories)
        .set({
          status: "rejected",
          adminNote: note?.trim() || "Hidden by moderators after a report.",
        })
        .where(eq(stories.id, targetId));
    } else if (targetType === "journal" || targetType === "announcement") {
      const table = targetType === "journal" ? journals : announcements;
      await db
        .update(table)
        .set({ status: "hidden" })
        .where(eq(table.id, targetId));
    } else if (targetType === "comment") {
      await db
        .update(comments)
        .set({ status: "hidden" })
        .where(eq(comments.id, targetId));
    } else if (targetType === "review") {
      await db
        .update(reviews)
        .set({ status: "hidden" })
        .where(eq(reviews.id, targetId));
    } else {
      fail(
        "BAD_REQUEST",
        "A user account cannot be hidden from a report; dismiss or resolve it, and hide the specific content instead."
      );
    }
  }
  await db
    .update(reports)
    .set({
      status: action === "dismiss" ? "dismissed" : "actioned",
      resolvedById: adminId,
      resolvedAt: new Date(),
      resolutionNote: note?.trim() || null,
    })
    .where(eq(reports.id, reportId));
  await writeAuditLog(
    adminId,
    `report.${action}`,
    report.targetType,
    report.targetId,
    note
  );
  return { success: true as const, action };
}
export async function saveStoryForUser(userId: number, storyId: number) {
  const db = await getDb();
  if (!db) return { success: false as const, saved: false };
  const story = await db
    .select({ id: stories.id })
    .from(stories)
    .where(and(eq(stories.id, storyId), eq(stories.status, "published")))
    .limit(1);
  if (!story[0]) fail("BAD_REQUEST", "Story is not available to save");
  const deleted = await db
    .delete(savedStories)
    .where(
      and(eq(savedStories.userId, userId), eq(savedStories.storyId, storyId))
    );
  if (deleted[0].affectedRows > 0)
    return { success: true as const, saved: false };
  await db
    .insert(savedStories)
    .values({ userId, storyId })
    .onDuplicateKeyUpdate({ set: { storyId } });
  return { success: true as const, saved: true };
}

export async function listSavedStories(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ saved: savedStories, story: publicStoryCols })
    .from(savedStories)
    .innerJoin(stories, eq(savedStories.storyId, stories.id))
    .where(
      and(eq(savedStories.userId, userId), eq(stories.status, "published"))
    )
    .orderBy(desc(savedStories.createdAt));
}
export async function listReadingProgress(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ progress: readingProgress, story: publicStoryCols })
    .from(readingProgress)
    .innerJoin(stories, eq(readingProgress.storyId, stories.id))
    .where(
      and(eq(readingProgress.userId, userId), eq(stories.status, "published"))
    )
    .orderBy(desc(readingProgress.lastReadAt));
}
export async function createReview(
  userId: number,
  storyId: number,
  rating: number,
  body: string
) {
  const db = await getDb();
  if (!db) return undefined;
  const story = await db
    .select({ id: stories.id })
    .from(stories)
    .where(and(eq(stories.id, storyId), eq(stories.status, "published")))
    .limit(1);
  if (!story[0]) fail("BAD_REQUEST", "Story is not available for reviews");
  const safeRating = Math.floor(rating);
  const cleanBody = body.trim();
  if (safeRating < 1 || safeRating > 5)
    fail("BAD_REQUEST", "Rating must be between 1 and 5");
  if (cleanBody.length < 2) fail("BAD_REQUEST", "Review is too short");
  const existing = await db
    .select()
    .from(reviews)
    .where(and(eq(reviews.userId, userId), eq(reviews.storyId, storyId)))
    .limit(1);
  if (existing[0]) fail("CONFLICT", "You have already reviewed this story");
  const result = await db
    .insert(reviews)
    .values({ userId, storyId, rating: safeRating, body: cleanBody });
  return { id: Number(result[0].insertId), success: true };
}

export async function listCommunityProfiles(currentUserId?: number) {
  const db = await getDb();
  if (!db) return [];
  const rows = await db
    .select({
      user: { id: users.id, name: users.name },
      journal: { title: journals.title },
    })
    .from(journals)
    .innerJoin(users, eq(journals.authorId, users.id))
    .where(
      and(
        eq(journals.status, "published"),
        eq(users.profileVisibility, "public")
      )
    )
    .orderBy(desc(journals.publishedAt))
    .limit(30);
  const ids = Array.from(new Set(rows.map(row => row.user.id)));
  const counts = ids.length
    ? await db
        .select({ followerId: follows.followingId })
        .from(follows)
        .where(inArray(follows.followingId, ids))
    : [];
  const followingIds =
    currentUserId && ids.length
      ? await db
          .select({ followingId: follows.followingId })
          .from(follows)
          .where(
            and(
              eq(follows.followerId, currentUserId),
              inArray(follows.followingId, ids)
            )
          )
      : [];
  return ids.map(id => {
    const row = rows.find(candidate => candidate.user.id === id)!;
    return {
      id,
      name: row.user.name ?? "Blossom writer",
      role: "Writer · Christian storyteller",
      followers: counts.filter(count => count.followerId === id).length,
      following: followingIds.some(following => following.followingId === id),
      latestJournal: row.journal.title,
    };
  });
}
export async function getCommunityFeed(
  currentUserId: number | undefined,
  mode: "following" | "discover"
) {
  const db = await getDb();
  if (!db) return [];
  const followedIds =
    mode === "following" && currentUserId
      ? (
          await db
            .select({ followingId: follows.followingId })
            .from(follows)
            .where(eq(follows.followerId, currentUserId))
        ).map(row => row.followingId)
      : undefined;
  const blockedIds = await getBlockedIds(currentUserId);
  const authorFilter = (author: { id: number; profileVisibility: string }) =>
    (!followedIds || followedIds.includes(author.id)) &&
    !blockedIds.has(author.id) &&
    !isPrivateAuthorHidden(author.profileVisibility, author.id, currentUserId);
  const [journalRows, announcementRows, storyRows] = await Promise.all([
    db
      .select({
        journal: {
          id: journals.id,
          slug: journals.slug,
          title: journals.title,
          excerpt: journals.excerpt,
          category: journals.category,
          publishedAt: journals.publishedAt,
          createdAt: journals.createdAt,
        },
        author: {
          id: users.id,
          name: users.name,
          profileVisibility: users.profileVisibility,
        },
      })
      .from(journals)
      .innerJoin(users, eq(journals.authorId, users.id))
      .where(eq(journals.status, "published"))
      .orderBy(desc(journals.publishedAt))
      .limit(50),
    db
      .select({
        announcement: {
          id: announcements.id,
          body: announcements.body,
          publishedAt: announcements.publishedAt,
          createdAt: announcements.createdAt,
        },
        author: {
          id: users.id,
          name: users.name,
          profileVisibility: users.profileVisibility,
        },
      })
      .from(announcements)
      .innerJoin(users, eq(announcements.authorId, users.id))
      .where(eq(announcements.status, "published"))
      .orderBy(desc(announcements.publishedAt))
      .limit(50),
    db
      .select({
        story: {
          id: stories.id,
          slug: stories.slug,
          title: stories.title,
          description: stories.description,
          createdAt: stories.createdAt,
        },
        author: {
          id: users.id,
          name: users.name,
          profileVisibility: users.profileVisibility,
        },
      })
      .from(stories)
      .innerJoin(users, eq(stories.authorId, users.id))
      .where(eq(stories.status, "published"))
      .orderBy(desc(stories.createdAt))
      .limit(50),
  ]);
  const author = (row: { id: number; name: string | null }) => ({
    id: row.id,
    name: row.name ?? "Blossom writer",
    role: "Writer · Christian storyteller",
    initials: (row.name ?? "BW")
      .split(" ")
      .map(part => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
  });
  return [
    ...journalRows
      .filter(row => authorFilter(row.author))
      .map(row => ({
        id: row.journal.id,
        kind: "journal" as const,
        slug: row.journal.slug,
        title: row.journal.title,
        excerpt: row.journal.excerpt,
        category: row.journal.category ?? "Personal reflection",
        publishedAt: row.journal.publishedAt ?? row.journal.createdAt,
        author: author(row.author),
      })),
    ...announcementRows
      .filter(row => authorFilter(row.author))
      .map(row => ({
        id: row.announcement.id,
        kind: "announcement" as const,
        slug: undefined,
        title: "Announcement",
        excerpt: row.announcement.body,
        category: "Writer update",
        publishedAt: row.announcement.publishedAt ?? row.announcement.createdAt,
        author: author(row.author),
      })),
    ...storyRows
      .filter(row => authorFilter(row.author))
      .map(row => ({
        id: row.story.id,
        kind: "book" as const,
        slug: row.story.slug,
        title: row.story.title,
        excerpt: row.story.description,
        category: "New story",
        publishedAt: row.story.createdAt,
        author: author(row.author),
      })),
  ]
    .sort(
      (a, b) =>
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    )
    .slice(0, 50);
}
export async function getPublicJournal(slug: string, viewerId?: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select({
      journal: {
        id: journals.id,
        authorId: journals.authorId,
        slug: journals.slug,
        title: journals.title,
        excerpt: journals.excerpt,
        body: journals.body,
        category: journals.category,
        status: journals.status,
        publishedAt: journals.publishedAt,
        createdAt: journals.createdAt,
        updatedAt: journals.updatedAt,
      },
      author: {
        id: users.id,
        name: users.name,
        profileVisibility: users.profileVisibility,
      },
    })
    .from(journals)
    .innerJoin(users, eq(journals.authorId, users.id))
    .where(and(eq(journals.slug, slug), eq(journals.status, "published")))
    .limit(1);
  if (!result[0]) return undefined;
  const author = result[0].author;
  if (isPrivateAuthorHidden(author.profileVisibility, author.id, viewerId))
    return undefined;
  if (viewerId && (await getBlockedIds(viewerId)).has(author.id))
    return undefined;
  return {
    ...result[0].journal,
    author: {
      id: result[0].author.id,
      name: result[0].author.name ?? "Blossom writer",
    },
  };
}
export async function toggleFollow(followerId: number, followingId: number) {
  const db = await getDb();
  if (!db || followerId === followingId)
    return { success: false, following: false };
  const target = await db
    .select({ id: users.id, profileVisibility: users.profileVisibility })
    .from(users)
    .where(eq(users.id, followingId))
    .limit(1);
  if (!target[0]) fail("NOT_FOUND", "Writer not found");
  if (await isBlockedEitherWay(followerId, followingId))
    fail("FORBIDDEN", "You cannot follow this writer");
  if (target[0].profileVisibility === "private")
    fail("FORBIDDEN", "This profile is private");
  const deleted = await db
    .delete(follows)
    .where(
      and(
        eq(follows.followerId, followerId),
        eq(follows.followingId, followingId)
      )
    );
  if (deleted[0].affectedRows > 0) return { success: true, following: false };
  await db
    .insert(follows)
    .values({ followerId, followingId })
    .onDuplicateKeyUpdate({ set: { followingId } });
  // Dedupe/cooldown: follow-unfollow looping must not spam notifications.
  const recentFollowNotice = await db
    .select({ createdAt: notifications.createdAt })
    .from(notifications)
    .where(
      and(
        eq(notifications.recipientId, followingId),
        eq(notifications.actorId, followerId),
        eq(notifications.type, "follow")
      )
    )
    .orderBy(desc(notifications.createdAt))
    .limit(1);
  if (!withinCooldown(recentFollowNotice[0]?.createdAt, 24 * 60 * 60 * 1000)) {
    await db.insert(notifications).values({
      recipientId: followingId,
      actorId: followerId,
      type: "follow",
      message: "Someone followed you on Blossom.",
    });
  }
  return { success: true, following: true };
}

export async function createJournal(
  authorId: number,
  title: string,
  excerpt: string,
  body: string,
  publish: boolean
) {
  const db = await getDb();
  if (!db) return { success: false };
  if (publish) await assertPublishCooldown(authorId);
  const slug = `${title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}-${Date.now()}`;
  const result = await db.insert(journals).values({
    authorId,
    slug,
    title,
    excerpt,
    body,
    status: publish ? "published" : "draft",
    publishedAt: publish ? new Date() : null,
  });
  if (publish) {
    await notifyFollowers(
      authorId,
      "new_journal",
      "journal",
      Number(result[0].insertId),
      `${title} was just published.`
    );
  }
  return { success: true, id: Number(result[0].insertId), slug };
}
export async function createAnnouncement(
  authorId: number,
  body: string,
  publish: boolean
) {
  const db = await getDb();
  if (!db) return { success: false };
  if (publish) await assertPublishCooldown(authorId);
  const result = await db.insert(announcements).values({
    authorId,
    body,
    status: publish ? "published" : "draft",
    publishedAt: publish ? new Date() : null,
  });
  if (publish) {
    await notifyFollowers(
      authorId,
      "announcement",
      "announcement",
      Number(result[0].insertId),
      "A writer you follow shared an announcement."
    );
  }
  return { success: true, id: Number(result[0].insertId) };
}
export async function listNotifications(recipientId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(notifications)
    .where(eq(notifications.recipientId, recipientId))
    .orderBy(desc(notifications.createdAt))
    .limit(50);
}
export async function markNotificationsRead(recipientId: number) {
  const db = await getDb();
  if (!db) return { success: false as const };
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(notifications.recipientId, recipientId),
        isNull(notifications.readAt)
      )
    );
  return { success: true as const };
}
export async function reportTargetExists(
  targetType: ReportTargetType,
  targetId: number
): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const table =
    targetType === "book"
      ? stories
      : targetType === "journal"
        ? journals
        : targetType === "announcement"
          ? announcements
          : targetType === "comment"
            ? comments
            : targetType === "review"
              ? reviews
              : users;
  const rows = await db
    .select({ id: table.id })
    .from(table)
    .where(eq(table.id, targetId))
    .limit(1);
  return rows.length > 0;
}

export async function createReport(
  reporterId: number,
  targetType: string,
  targetId: number,
  reason:
    | "harassment"
    | "spam"
    | "inappropriate"
    | "hate"
    | "copyright"
    | "other",
  note?: string
) {
  const db = await getDb();
  if (!db) return { success: false };
  if (!isReportTargetType(targetType))
    fail("BAD_REQUEST", "Invalid report target");
  if (targetType === "user" && targetId === reporterId)
    fail("BAD_REQUEST", "You cannot report yourself");
  if (!(await reportTargetExists(targetType, targetId)))
    fail("NOT_FOUND", "The content you reported could not be found");
  // Dedupe: one open report per reporter + target.
  const existing = await db
    .select({ id: reports.id })
    .from(reports)
    .where(
      and(
        eq(reports.reporterId, reporterId),
        eq(reports.targetType, targetType),
        eq(reports.targetId, targetId),
        eq(reports.status, "open")
      )
    )
    .limit(1);
  if (existing[0]) return { success: true as const, duplicate: true as const };
  const result = await db
    .insert(reports)
    .values({ reporterId, targetType, targetId, reason, note });
  return {
    success: true as const,
    duplicate: false as const,
    id: Number(result[0].insertId),
  };
}

export async function listPublicProfiles(currentUserId?: number) {
  const db = await getDb();
  if (!db) return [];
  const userRows = await db
    .select({
      id: users.id,
      name: users.name,
      bio: users.bio,
      location: users.location,
      website: users.website,
      profileVisibility: users.profileVisibility,
      role: users.role,
    })
    .from(users)
    .where(
      currentUserId
        ? or(eq(users.profileVisibility, "public"), eq(users.id, currentUserId))
        : eq(users.profileVisibility, "public")
    )
    .orderBy(desc(users.createdAt))
    .limit(50);
  const ids = userRows.map(row => row.id);
  const followerRows = ids.length
    ? await db
        .select({ followingId: follows.followingId })
        .from(follows)
        .where(inArray(follows.followingId, ids))
    : [];
  const followingRows =
    currentUserId && ids.length
      ? await db
          .select({ followingId: follows.followingId })
          .from(follows)
          .where(
            and(
              eq(follows.followerId, currentUserId),
              inArray(follows.followingId, ids)
            )
          )
      : [];
  const journalRows = ids.length
    ? await db
        .select({ authorId: journals.authorId })
        .from(journals)
        .where(
          and(eq(journals.status, "published"), inArray(journals.authorId, ids))
        )
    : [];
  const blockedIds = await getBlockedIds(currentUserId);
  return userRows
    .filter(row => !blockedIds.has(row.id))
    .map(row => ({
      id: row.id,
      name: row.name ?? "Blossom reader",
      bio: row.bio,
      location: row.location,
      website: row.website,
      role: row.role === "admin" ? "Blossom creator" : "Reader · Story lover",
      followers: followerRows.filter(
        follower => follower.followingId === row.id
      ).length,
      following: followingRows.some(
        following => following.followingId === row.id
      ),
      journals: journalRows.filter(journal => journal.authorId === row.id)
        .length,
    }));
}
export async function getPublicAuthorProfile(
  authorId: number,
  currentUserId?: number
) {
  const db = await getDb();
  if (!db) return undefined;
  const user = (
    await db
      .select({
        id: users.id,
        name: users.name,
        bio: users.bio,
        location: users.location,
        website: users.website,
        profileVisibility: users.profileVisibility,
        role: users.role,
      })
      .from(users)
      .where(eq(users.id, authorId))
      .limit(1)
  )[0];
  if (!user) return undefined;
  const viewerBlockedAuthor = currentUserId
    ? (await getBlockedIds(currentUserId)).has(authorId)
    : false;
  if (
    (user.profileVisibility !== "public" && user.id !== currentUserId) ||
    viewerBlockedAuthor
  ) {
    // Minimal private notice: name only, no bio/location/content/counts.
    return {
      user: {
        id: user.id,
        name: user.name,
        bio: null,
        location: null,
        website: null,
        profileVisibility: "private" as const,
        role: "user" as const,
      },
      journals: [],
      stories: [],
      followers: 0,
      following: false,
      isPrivate: true as const,
    };
  }
  const [journalRows, storyRows, followerRows, followingRows] =
    await Promise.all([
      db
        .select({
          id: journals.id,
          authorId: journals.authorId,
          slug: journals.slug,
          title: journals.title,
          excerpt: journals.excerpt,
          category: journals.category,
          publishedAt: journals.publishedAt,
          createdAt: journals.createdAt,
        })
        .from(journals)
        .where(
          and(eq(journals.authorId, authorId), eq(journals.status, "published"))
        )
        .orderBy(desc(journals.publishedAt)),
      db
        .select(publicStoryCols)
        .from(stories)
        .where(
          and(eq(stories.authorId, authorId), eq(stories.status, "published"))
        )
        .orderBy(desc(stories.createdAt)),
      db
        .select({ id: follows.id })
        .from(follows)
        .where(eq(follows.followingId, authorId)),
      currentUserId
        ? db
            .select({ id: follows.id })
            .from(follows)
            .where(
              and(
                eq(follows.followerId, currentUserId),
                eq(follows.followingId, authorId)
              )
            )
        : Promise.resolve([]),
    ]);
  return {
    user,
    journals: journalRows,
    stories: storyRows,
    followers: followerRows.length,
    following: followingRows.length > 0,
    isPrivate: false as const,
  };
}

export async function listWriterDrafts(authorId: number) {
  const db = await getDb();
  if (!db) return { journals: [], announcements: [] };
  const [journalRows, announcementRows] = await Promise.all([
    db
      .select()
      .from(journals)
      .where(eq(journals.authorId, authorId))
      .orderBy(desc(journals.updatedAt)),
    db
      .select()
      .from(announcements)
      .where(eq(announcements.authorId, authorId))
      .orderBy(desc(announcements.createdAt)),
  ]);
  return { journals: journalRows, announcements: announcementRows };
}
export async function getWriterDraft(
  authorId: number,
  type: "journal" | "announcement",
  id: number
) {
  const db = await getDb();
  if (!db) return undefined;
  if (type === "journal") {
    const result = await db
      .select()
      .from(journals)
      .where(and(eq(journals.id, id), eq(journals.authorId, authorId)))
      .limit(1);
    return result[0];
  }
  const result = await db
    .select()
    .from(announcements)
    .where(and(eq(announcements.id, id), eq(announcements.authorId, authorId)))
    .limit(1);
  return result[0];
}
export async function saveWriterDraft(
  authorId: number,
  input: {
    type: "journal" | "announcement";
    id?: number;
    title?: string;
    excerpt?: string;
    body: string;
    category?: string;
  }
) {
  const db = await getDb();
  if (!db) return { success: false as const };
  if (input.type === "journal") {
    if (input.id) {
      const existing = (await getWriterDraft(authorId, "journal", input.id)) as
        | typeof journals.$inferSelect
        | undefined;
      if (!existing) fail("NOT_FOUND", "Draft not found");
      await db
        .update(journals)
        .set({
          title: input.title ?? existing.title,
          excerpt: input.excerpt ?? existing.excerpt,
          body: input.body,
          category: input.category ?? existing.category,
          status: existing.status === "hidden" ? "hidden" : "draft",
          publishedAt: null,
        })
        .where(and(eq(journals.id, input.id), eq(journals.authorId, authorId)));
      return { success: true as const, id: input.id, type: input.type };
    }
    const title = input.title?.trim() || "Untitled journal";
    const slug = `${title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "untitled")}-${Date.now()}`;
    const result = await db.insert(journals).values({
      authorId,
      slug,
      title,
      excerpt: input.excerpt?.trim() || "",
      body: input.body,
      category: input.category || "Personal reflection",
      status: "draft",
      publishedAt: null,
    });
    return {
      success: true as const,
      id: Number(result[0].insertId),
      type: input.type,
    };
  }
  if (input.id) {
    const existing = await getWriterDraft(authorId, "announcement", input.id);
    if (!existing) fail("NOT_FOUND", "Draft not found");
    await db
      .update(announcements)
      .set({
        body: input.body,
        status: existing.status === "hidden" ? "hidden" : "draft",
        publishedAt: null,
      })
      .where(
        and(
          eq(announcements.id, input.id),
          eq(announcements.authorId, authorId)
        )
      );
    return { success: true as const, id: input.id, type: input.type };
  }
  const result = await db
    .insert(announcements)
    .values({ authorId, body: input.body, status: "draft", publishedAt: null });
  return {
    success: true as const,
    id: Number(result[0].insertId),
    type: input.type,
  };
}
export async function previewWriterDraft(
  authorId: number,
  type: "journal" | "announcement",
  id: number
) {
  return getWriterDraft(authorId, type, id);
}
export async function publishWriterDraft(
  authorId: number,
  type: "journal" | "announcement",
  id: number
) {
  const db = await getDb();
  if (!db) return { success: false as const };
  if (type === "journal") {
    const existing = (await getWriterDraft(authorId, "journal", id)) as
      | typeof journals.$inferSelect
      | undefined;
    if (!existing) fail("NOT_FOUND", "Draft not found");
    if (existing.status === "hidden")
      fail(
        "FORBIDDEN",
        "This journal was removed by moderators and cannot be republished"
      );
    if (existing.status !== "published") await assertPublishCooldown(authorId);
    if (
      !existing.title.trim() ||
      !existing.excerpt.trim() ||
      !existing.body.trim()
    )
      fail("BAD_REQUEST", "A journal needs a title, introduction, and body");
    await db
      .update(journals)
      .set({ status: "published", publishedAt: new Date() })
      .where(and(eq(journals.id, id), eq(journals.authorId, authorId)));
    await notifyFollowers(
      authorId,
      "new_journal",
      "journal",
      id,
      `${existing.title} was just published.`
    );
    return { success: true as const, id, type };
  }
  const existing = await getWriterDraft(authorId, type, id);
  if (!existing) fail("NOT_FOUND", "Draft not found");
  if (existing.status === "hidden")
    fail(
      "FORBIDDEN",
      "This announcement was removed by moderators and cannot be republished"
    );
  if (existing.status !== "published") await assertPublishCooldown(authorId);
  if (!existing.body.trim())
    fail("BAD_REQUEST", "An announcement needs a message");
  await db
    .update(announcements)
    .set({ status: "published", publishedAt: new Date() })
    .where(and(eq(announcements.id, id), eq(announcements.authorId, authorId)));
  await notifyFollowers(
    authorId,
    "announcement",
    "announcement",
    id,
    "A writer you follow shared an announcement."
  );
  return { success: true as const, id, type };
}

export async function getMyProfile(userId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const userResult = await db
    .select(selfUserCols)
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  const user = userResult[0];
  if (!user) return undefined;
  const [followerRows, followingRows, authoredRows] = await Promise.all([
    db
      .select({ id: follows.id })
      .from(follows)
      .where(eq(follows.followingId, userId)),
    db
      .select({ id: follows.id })
      .from(follows)
      .where(eq(follows.followerId, userId)),
    db
      .select({
        id: journals.id,
        authorId: journals.authorId,
        slug: journals.slug,
        title: journals.title,
        excerpt: journals.excerpt,
        category: journals.category,
        publishedAt: journals.publishedAt,
        createdAt: journals.createdAt,
      })
      .from(journals)
      .where(
        and(eq(journals.authorId, userId), eq(journals.status, "published"))
      )
      .orderBy(desc(journals.publishedAt)),
  ]);
  return {
    user,
    counts: {
      followers: followerRows.length,
      following: followingRows.length,
      journals: authoredRows.length,
    },
    journals: authoredRows,
  };
}
export async function updateMyProfile(
  userId: number,
  input: {
    name?: string;
    bio?: string;
    location?: string;
    website?: string;
    profileVisibility?: "public" | "private";
    emailNotifications?: boolean;
  }
) {
  const db = await getDb();
  if (!db) return { success: false as const };
  const values = {
    name: input.name?.trim() || undefined,
    bio: input.bio?.trim() || null,
    location: input.location?.trim() || null,
    website: input.website?.trim() || null,
    profileVisibility: input.profileVisibility,
    emailNotifications:
      input.emailNotifications === undefined
        ? undefined
        : input.emailNotifications
          ? 1
          : 0,
  };
  await db.update(users).set(values).where(eq(users.id, userId));
  return { success: true as const };
}

export async function deleteAccount(userId: number) {
  const db = await getDb();
  if (!db) return { success: false as const };
  const account = await db
    .select({ openId: users.openId })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!account[0]) return { success: false as const };
  const openId = account[0].openId;
  // Collect stored cover objects to delete after the DB transaction.
  const [uploadedCovers, authoredCoverRows] = await Promise.all([
    db
      .select({ storageKey: coverUploads.storageKey })
      .from(coverUploads)
      .where(eq(coverUploads.userId, userId)),
    db
      .select({ coverUrl: stories.coverUrl })
      .from(stories)
      .where(eq(stories.authorId, userId)),
  ]);
  const coverKeys = new Set<string>([
    ...uploadedCovers.map(row => row.storageKey),
    ...authoredCoverRows
      .map(row => coverStorageKey(row.coverUrl))
      .filter((key): key is string => Boolean(key)),
  ]);
  const result = await db.transaction(async tx => {
    // Tombstone first (same transaction): this identity can never be
    // re-provisioned by an old token or a fresh OAuth login.
    await tx
      .insert(deletedIdentities)
      .values({ openId })
      .onDuplicateKeyUpdate({ set: { openId } });
    const authoredStories = await tx
      .select({ id: stories.id })
      .from(stories)
      .where(eq(stories.authorId, userId));
    const storyIds = authoredStories.map(story => story.id);
    await tx.delete(savedStories).where(eq(savedStories.userId, userId));
    await tx.delete(reviews).where(eq(reviews.userId, userId));
    await tx.delete(comments).where(eq(comments.userId, userId));
    await tx.delete(readingProgress).where(eq(readingProgress.userId, userId));
    await tx
      .delete(follows)
      .where(
        or(eq(follows.followerId, userId), eq(follows.followingId, userId))
      );
    await tx
      .delete(notifications)
      .where(
        or(
          eq(notifications.recipientId, userId),
          eq(notifications.actorId, userId)
        )
      );
    await tx.delete(reports).where(eq(reports.reporterId, userId));
    // Reports about this user go too (target content is being deleted).
    await tx
      .delete(reports)
      .where(and(eq(reports.targetType, "user"), eq(reports.targetId, userId)));
    await tx.delete(announcements).where(eq(announcements.authorId, userId));
    await tx.delete(journals).where(eq(journals.authorId, userId));
    if (storyIds.length) {
      await tx
        .delete(storyChapters)
        .where(inArray(storyChapters.storyId, storyIds));
      await tx
        .delete(savedStories)
        .where(inArray(savedStories.storyId, storyIds));
      await tx.delete(reviews).where(inArray(reviews.storyId, storyIds));
      await tx.delete(comments).where(inArray(comments.storyId, storyIds));
      await tx
        .delete(readingProgress)
        .where(inArray(readingProgress.storyId, storyIds));
      await tx.delete(stories).where(inArray(stories.id, storyIds));
    }
    await tx
      .delete(blocks)
      .where(or(eq(blocks.blockerId, userId), eq(blocks.blockedId, userId)));
    await tx.delete(coverUploads).where(eq(coverUploads.userId, userId));
    await tx.delete(users).where(eq(users.id, userId));
    return { success: true as const };
  });
  // Best-effort storage cleanup; never blocks or reverses deletion.
  for (const key of Array.from(coverKeys)) {
    try {
      await storageDelete(key);
    } catch (error) {
      console.error(
        `[AccountDeletion] Failed to delete cover object ${key}:`,
        error
      );
    }
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Commerce (Phase 6): Paystack env-gated purchase + entitlement flow. */
/* ------------------------------------------------------------------ */

export async function hasEntitlement(
  userId: number,
  storyId: number
): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const rows = await db
    .select({ id: entitlements.id })
    .from(entitlements)
    .where(
      and(eq(entitlements.userId, userId), eq(entitlements.storyId, storyId))
    )
    .limit(1);
  return rows.length > 0;
}

export function commerceStatus() {
  const config = paystackConfig();
  return {
    configured: config !== null,
    // Public key is client-safe; secret key is never exposed.
    publicKey: config?.publicKey ?? null,
    currency: "NGN" as const,
    platformFeePercent: platformFeePercent(),
  };
}

/**
 * Start a purchase. Price is read from the DB (never the client), the
 * reference is generated server-side, and the order row is written before
 * redirecting to Paystack so webhook/verify can reconcile by reference.
 */
export async function initializePurchase(
  user: { id: number; email: string | null },
  storyId: number
) {
  const config = paystackConfig();
  if (!config)
    fail(
      "BAD_REQUEST",
      "Payments are not enabled yet. This book cannot be bought right now."
    );
  const db = await getDb();
  if (!db) return { success: false as const };
  const story = (
    await db
      .select({
        id: stories.id,
        slug: stories.slug,
        title: stories.title,
        authorId: stories.authorId,
        priceKobo: stories.priceKobo,
      })
      .from(stories)
      .where(and(eq(stories.id, storyId), eq(stories.status, "published")))
      .limit(1)
  )[0];
  if (!story) fail("NOT_FOUND", "Book not found");
  if (!isPaidBook(story.priceKobo))
    fail("BAD_REQUEST", "This book is free — no purchase needed");
  if (story.authorId === user.id)
    fail("BAD_REQUEST", "You already have full access to your own book");
  if (await hasEntitlement(user.id, story.id))
    fail("CONFLICT", "You already own this book");
  if (!user.email)
    fail(
      "BAD_REQUEST",
      "Add an email address to your account before buying — Paystack needs it for the receipt"
    );
  const reference = generateReference();
  const inserted = await db.insert(orders).values({
    userId: user.id,
    storyId: story.id,
    amountKobo: story.priceKobo,
    currency: "NGN",
    paystackReference: reference,
    status: "pending",
  });
  const orderId = Number(inserted[0].insertId);
  try {
    const { authorizationUrl } = await initializeTransaction({
      email: user.email,
      amountKobo: story.priceKobo,
      reference,
      callbackUrl: `${config.appBaseUrl}/payment/return?reference=${encodeURIComponent(reference)}`,
      metadata: { orderId, storyId: story.id, userId: user.id },
    });
    return {
      success: true as const,
      authorizationUrl,
      reference,
      orderId,
    };
  } catch (error) {
    await db
      .update(orders)
      .set({ status: "failed" })
      .where(eq(orders.id, orderId));
    console.error("[Commerce] Paystack initialize failed:", error);
    fail(
      "BAD_REQUEST",
      "Could not start checkout with Paystack. Please try again shortly."
    );
  }
}

/**
 * Apply a verified transaction to its order. Idempotent: a paid order is a
 * no-op, entitlement insert is unique per user+story, and amount/currency
 * mismatch never grants (logged for manual reconciliation).
 */
export async function applyVerifiedPayment(verified: VerifiedTransaction) {
  const db = await getDb();
  if (!db) return { outcome: "unavailable" as const };
  const order = (
    await db
      .select()
      .from(orders)
      .where(eq(orders.paystackReference, verified.reference))
      .limit(1)
  )[0];
  if (!order) {
    console.warn(
      `[Commerce] Verified payment for unknown reference ${verified.reference}`
    );
    return { outcome: "unknown-reference" as const };
  }
  const evaluation = evaluateVerifiedPayment({
    orderStatus: order.status as OrderStatus,
    orderAmountKobo: order.amountKobo,
    orderCurrency: order.currency,
    verifiedStatus: verified.status,
    verifiedAmountKobo: verified.amountKobo,
    verifiedCurrency: verified.currency,
  });
  if (evaluation.action === "already-granted")
    return { outcome: "already-paid" as const, orderId: order.id, storyId: order.storyId };
  if (evaluation.action === "mismatch") {
    console.error(
      `[Commerce] Payment mismatch for order ${order.id} (${verified.reference}): ${evaluation.reason}. Not granting.`
    );
    return { outcome: "mismatch" as const, orderId: order.id, storyId: order.storyId };
  }
  if (evaluation.action === "failed") {
    await db
      .update(orders)
      .set({ status: "failed" })
      .where(and(eq(orders.id, order.id), eq(orders.status, "pending")));
    return { outcome: "failed" as const, orderId: order.id, storyId: order.storyId };
  }
  if (evaluation.action === "pending")
    return { outcome: "pending" as const, orderId: order.id, storyId: order.storyId };
  // grant: guarded transition pending -> paid, then unique entitlement.
  await db.transaction(async tx => {
    await tx
      .update(orders)
      .set({ status: "paid", paidAt: new Date() })
      .where(and(eq(orders.id, order.id), eq(orders.status, "pending")));
    await tx
      .insert(entitlements)
      .values({
        userId: order.userId,
        storyId: order.storyId,
        source: "purchase",
        orderId: order.id,
      })
      .onDuplicateKeyUpdate({ set: { orderId: order.id } });
  });
  return { outcome: "paid" as const, orderId: order.id, storyId: order.storyId };
}

/** Return-page verification: ask Paystack, then apply. Caller must own the order. */
export async function verifyPurchase(userId: number, reference: string) {
  if (!paymentsConfigured())
    fail("BAD_REQUEST", "Payments are not enabled yet");
  const db = await getDb();
  if (!db) return { outcome: "unavailable" as const };
  const order = (
    await db
      .select({ id: orders.id, userId: orders.userId, status: orders.status, storyId: orders.storyId })
      .from(orders)
      .where(eq(orders.paystackReference, reference))
      .limit(1)
  )[0];
  if (!order || order.userId !== userId)
    fail("NOT_FOUND", "Order not found");
  if (order.status === "paid")
    return { outcome: "already-paid" as const, orderId: order.id, storyId: order.storyId };
  const verified = await verifyTransaction(reference);
  return applyVerifiedPayment(verified);
}

export async function listOwnedBooks(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ entitlement: entitlements, story: publicStoryCols })
    .from(entitlements)
    .innerJoin(stories, eq(entitlements.storyId, stories.id))
    .where(eq(entitlements.userId, userId))
    .orderBy(desc(entitlements.createdAt));
}

/** Writer sales/earnings: paid orders across the writer's books. */
export async function writerEarnings(authorId: number) {
  const feePercent = platformFeePercent();
  const db = await getDb();
  if (!db)
    return {
      ...summarizeEarnings([], feePercent),
      perBook: [] as Array<{
        storyId: number;
        title: string;
        paidOrders: number;
        grossKobo: number;
      }>,
      payoutNote:
        "Payouts are arranged manually for now — earnings shown are recorded sales, not a bank balance.",
    };
  const rows = await db
    .select({
      storyId: stories.id,
      title: stories.title,
      amountKobo: orders.amountKobo,
    })
    .from(orders)
    .innerJoin(stories, eq(orders.storyId, stories.id))
    .where(and(eq(stories.authorId, authorId), eq(orders.status, "paid")));
  const perBookMap = new Map<
    number,
    { storyId: number; title: string; paidOrders: number; grossKobo: number }
  >();
  for (const row of rows) {
    const entry = perBookMap.get(row.storyId) ?? {
      storyId: row.storyId,
      title: row.title,
      paidOrders: 0,
      grossKobo: 0,
    };
    entry.paidOrders += 1;
    entry.grossKobo += row.amountKobo;
    perBookMap.set(row.storyId, entry);
  }
  return {
    ...summarizeEarnings(rows, feePercent),
    perBook: Array.from(perBookMap.values()).sort(
      (a, b) => b.grossKobo - a.grossKobo
    ),
    payoutNote:
      "Payouts are arranged manually for now — earnings shown are recorded sales, not a bank balance.",
  };
}

export async function listAdminOrders(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      order: orders,
      story: { id: stories.id, title: stories.title, slug: stories.slug },
      buyer: { id: users.id, name: users.name, email: users.email },
    })
    .from(orders)
    .innerJoin(stories, eq(orders.storyId, stories.id))
    .innerJoin(users, eq(orders.userId, users.id))
    .orderBy(desc(orders.createdAt))
    .limit(Math.min(200, Math.max(1, Math.floor(limit))));
}

/** Admin support/comp copy grant or revoke, audit-logged. */
export async function adminSetEntitlement(
  adminId: number,
  userId: number,
  storyId: number,
  grant: boolean
) {
  const db = await getDb();
  if (!db) return { success: false as const };
  const [user, story] = await Promise.all([
    db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1),
    db
      .select({ id: stories.id })
      .from(stories)
      .where(eq(stories.id, storyId))
      .limit(1),
  ]);
  if (!user[0]) fail("NOT_FOUND", "User not found");
  if (!story[0]) fail("NOT_FOUND", "Book not found");
  if (grant) {
    await db
      .insert(entitlements)
      .values({ userId, storyId, source: "admin", orderId: null })
      .onDuplicateKeyUpdate({ set: { source: "admin" } });
  } else {
    await db
      .delete(entitlements)
      .where(
        and(eq(entitlements.userId, userId), eq(entitlements.storyId, storyId))
      );
  }
  await writeAuditLog(
    adminId,
    grant ? "entitlement.grant" : "entitlement.revoke",
    "book",
    storyId,
    `userId=${userId}`
  );
  return { success: true as const, granted: grant };
}

/**
 * Full-book download payload. Caller must be signed in; access is free
 * book / author / admin / entitled. Returns plain text (labelled as such
 * by the route) — not an EPUB.
 */
export async function getBookDownload(
  slug: string,
  viewer: { id: number; role: string }
) {
  const db = await getDb();
  if (!db) return undefined;
  const story = (
    await db
      .select(publicStoryCols)
      .from(stories)
      .where(and(eq(stories.slug, slug), eq(stories.status, "published")))
      .limit(1)
  )[0];
  if (!story) return undefined;
  const entitled = await hasEntitlement(viewer.id, story.id);
  const access = {
    priceKobo: story.priceKobo,
    freePreviewChapters: story.freePreviewChapters,
    isAuthor: story.authorId === viewer.id,
    isAdmin: viewer.role === "admin",
    entitled,
  };
  if (!canReadFullBook(access))
    fail("FORBIDDEN", "Buy this book to download the full text");
  const chapters = await db
    .select(chapterCols)
    .from(storyChapters)
    .where(eq(storyChapters.storyId, story.id))
    .orderBy(storyChapters.chapterNumber);
  const lines = [
    story.title,
    `by ${story.authorName}`,
    "",
    "Downloaded from Blossom Books (plain-text edition).",
    "",
    ...chapters.flatMap(chapter => [
      `Chapter ${chapter.chapterNumber}: ${chapter.title}`,
      "",
      chapter.body,
      "",
      "---",
      "",
    ]),
  ];
  return { story, text: lines.join("\n") };
}
