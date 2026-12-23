import {
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  bio: text("bio"),
  location: varchar("location", { length: 160 }),
  website: varchar("website", { length: 240 }),
  profileVisibility: mysqlEnum("profileVisibility", ["public", "private"])
    .default("public")
    .notNull(),
  emailNotifications: int("emailNotifications").default(1).notNull(),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  // Bumped on logout and account deletion so previously issued session
  // tokens (which carry this value as the `sv` claim) stop working.
  sessionVersion: int("sessionVersion").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const stories = mysqlTable(
  "stories",
  {
    id: int("id").autoincrement().primaryKey(),
    slug: varchar("slug", { length: 160 }).notNull().unique(),
    title: varchar("title", { length: 180 }).notNull(),
    subtitle: varchar("subtitle", { length: 220 }),
    description: text("description").notNull(),
    type: mysqlEnum("type", ["story", "article", "journal"])
      .default("story")
      .notNull(),
    category: varchar("category", { length: 120 }).notNull(),
    coverUrl: text("coverUrl"),
    authorId: int("authorId").references(() => users.id, {
      onDelete: "set null",
    }),
    authorName: varchar("authorName", { length: 180 }).notNull(),
    authorBio: text("authorBio"),
    status: mysqlEnum("status", ["draft", "pending", "published", "rejected"])
      .default("draft")
      .notNull(),
    adminNote: text("adminNote"),
    // Commerce: 0 = free book. Price is stored in kobo (100 kobo = ₦1) and
    // is only ever read server-side at checkout; clients never set amounts.
    priceKobo: int("priceKobo").default(0).notNull(),
    // Chapters readable by everyone on a paid book before purchase.
    freePreviewChapters: int("freePreviewChapters").default(1).notNull(),
    rating: varchar("rating", { length: 8 }).default("0"),
    reviewCount: int("reviewCount").default(0).notNull(),
    estimatedMinutes: int("estimatedMinutes").default(5).notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    publishedCategoryDate: index("stories_status_category_date_idx").on(
      table.status,
      table.category,
      table.createdAt
    ),
    authorStatus: index("stories_author_status_idx").on(
      table.authorId,
      table.status
    ),
  })
);

export const storyChapters = mysqlTable(
  "storyChapters",
  {
    id: int("id").autoincrement().primaryKey(),
    storyId: int("storyId")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    chapterNumber: int("chapterNumber").notNull(),
    title: varchar("title", { length: 180 }).notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    storyChapterOrder: uniqueIndex("story_chapters_story_order_idx").on(
      table.storyId,
      table.chapterNumber
    ),
  })
);
export const savedStories = mysqlTable(
  "savedStories",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    storyId: int("storyId")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    userStory: uniqueIndex("saved_stories_user_story_idx").on(
      table.userId,
      table.storyId
    ),
    userCreated: index("saved_stories_user_created_idx").on(
      table.userId,
      table.createdAt
    ),
  })
);
export const reviews = mysqlTable(
  "reviews",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    storyId: int("storyId")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    rating: int("rating").notNull(),
    body: text("body").notNull(),
    status: mysqlEnum("status", ["pending", "visible", "hidden", "flagged"])
      .default("pending")
      .notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    userStory: uniqueIndex("reviews_user_story_idx").on(
      table.userId,
      table.storyId
    ),
    storyStatusDate: index("reviews_story_status_date_idx").on(
      table.storyId,
      table.status,
      table.createdAt
    ),
  })
);
export const comments = mysqlTable(
  "comments",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    storyId: int("storyId")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    status: mysqlEnum("status", ["pending", "visible", "hidden"])
      .default("pending")
      .notNull(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    storyStatus: index("comments_story_status_idx").on(
      table.storyId,
      table.status,
      table.createdAt
    ),
  })
);
export const readingProgress = mysqlTable(
  "readingProgress",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    storyId: int("storyId")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    chapterNumber: int("chapterNumber").default(1).notNull(),
    progressPercent: int("progressPercent").default(0).notNull(),
    lastReadAt: timestamp("lastReadAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    userStory: uniqueIndex("reading_progress_user_story_idx").on(
      table.userId,
      table.storyId
    ),
    userLastRead: index("reading_progress_user_last_read_idx").on(
      table.userId,
      table.lastReadAt
    ),
  })
);

export const follows = mysqlTable(
  "follows",
  {
    id: int("id").autoincrement().primaryKey(),
    followerId: int("followerId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followingId: int("followingId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    followerFollowing: uniqueIndex("follows_follower_following_idx").on(
      table.followerId,
      table.followingId
    ),
    followingCreated: index("follows_following_created_idx").on(
      table.followingId,
      table.createdAt
    ),
  })
);
export const journals = mysqlTable(
  "journals",
  {
    id: int("id").autoincrement().primaryKey(),
    authorId: int("authorId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    slug: varchar("slug", { length: 180 }).notNull().unique(),
    title: varchar("title", { length: 220 }).notNull(),
    excerpt: text("excerpt").notNull(),
    body: text("body").notNull(),
    category: varchar("category", { length: 100 }),
    status: mysqlEnum("status", ["draft", "published", "hidden"])
      .default("draft")
      .notNull(),
    publishedAt: timestamp("publishedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    authorStatusDate: index("journals_author_status_date_idx").on(
      table.authorId,
      table.status,
      table.publishedAt
    ),
  })
);
export const announcements = mysqlTable(
  "announcements",
  {
    id: int("id").autoincrement().primaryKey(),
    authorId: int("authorId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    status: mysqlEnum("status", ["draft", "published", "hidden"])
      .default("draft")
      .notNull(),
    publishedAt: timestamp("publishedAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    authorStatusDate: index("announcements_author_status_date_idx").on(
      table.authorId,
      table.status,
      table.publishedAt
    ),
  })
);
export const notifications = mysqlTable(
  "notifications",
  {
    id: int("id").autoincrement().primaryKey(),
    recipientId: int("recipientId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    actorId: int("actorId").references(() => users.id, {
      onDelete: "set null",
    }),
    type: mysqlEnum("type", [
      "follow",
      "comment",
      "review",
      "new_book",
      "new_journal",
      "announcement",
      "admin",
    ]).notNull(),
    referenceType: varchar("referenceType", { length: 60 }),
    referenceId: int("referenceId"),
    message: varchar("message", { length: 300 }).notNull(),
    readAt: timestamp("readAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    recipientRead: index("notifications_recipient_read_idx").on(
      table.recipientId,
      table.readAt,
      table.createdAt
    ),
  })
);
export const reports = mysqlTable(
  "reports",
  {
    id: int("id").autoincrement().primaryKey(),
    reporterId: int("reporterId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetType: varchar("targetType", { length: 60 }).notNull(),
    targetId: int("targetId").notNull(),
    reason: mysqlEnum("reason", [
      "harassment",
      "spam",
      "inappropriate",
      "hate",
      "copyright",
      "other",
    ]).notNull(),
    note: text("note"),
    status: mysqlEnum("status", ["open", "dismissed", "actioned"])
      .default("open")
      .notNull(),
    resolvedById: int("resolvedById").references(() => users.id, {
      onDelete: "set null",
    }),
    resolvedAt: timestamp("resolvedAt"),
    resolutionNote: text("resolutionNote"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    statusCreated: index("reports_status_created_idx").on(
      table.status,
      table.createdAt
    ),
    target: index("reports_target_idx").on(table.targetType, table.targetId),
  })
);

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Story = typeof stories.$inferSelect;
export type InsertStory = typeof stories.$inferInsert;
export type StoryChapter = typeof storyChapters.$inferSelect;
export type Review = typeof reviews.$inferSelect;
export type Journal = typeof journals.$inferSelect;

/**
 * Tombstones for deleted accounts. A deleted openId must never be
 * auto-re-provisioned by a still-valid old session token or a fresh OAuth
 * login with the same identity.
 */
export const deletedIdentities = mysqlTable("deletedIdentities", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  deletedAt: timestamp("deletedAt").defaultNow().notNull(),
});

/** Registry of uploaded book covers: enables per-user quotas and deleting
 * the stored objects when an account is deleted. */
export const coverUploads = mysqlTable(
  "coverUploads",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    storageKey: varchar("storageKey", { length: 512 }).notNull().unique(),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    userCreated: index("cover_uploads_user_created_idx").on(
      table.userId,
      table.createdAt
    ),
  })
);

/** Block/mute: blocker no longer sees blocked author's content, and
 * follows are prevented in both directions. */
export const blocks = mysqlTable(
  "blocks",
  {
    id: int("id").autoincrement().primaryKey(),
    blockerId: int("blockerId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedId: int("blockedId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    blockerBlocked: uniqueIndex("blocks_blocker_blocked_idx").on(
      table.blockerId,
      table.blockedId
    ),
    blockedBlocker: index("blocks_blocked_blocker_idx").on(
      table.blockedId,
      table.blockerId
    ),
  })
);

/** Audit trail for admin moderation actions (who did what to which target). */
export const moderationAuditLog = mysqlTable(
  "moderationAuditLog",
  {
    id: int("id").autoincrement().primaryKey(),
    adminId: int("adminId").references(() => users.id, {
      onDelete: "set null",
    }),
    action: varchar("action", { length: 80 }).notNull(),
    targetType: varchar("targetType", { length: 60 }).notNull(),
    targetId: int("targetId").notNull(),
    note: text("note"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    created: index("moderation_audit_created_idx").on(table.createdAt),
    target: index("moderation_audit_target_idx").on(
      table.targetType,
      table.targetId
    ),
  })
);

/**
 * A purchase attempt. Created server-side with the amount copied from the
 * story's priceKobo at checkout time. paystackReference is unique, which is
 * what makes webhook/verify handling idempotent: the same reference can
 * only ever transition one order to paid and grant one entitlement.
 */
export const orders = mysqlTable(
  "orders",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    storyId: int("storyId")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    amountKobo: int("amountKobo").notNull(),
    currency: varchar("currency", { length: 3 }).default("NGN").notNull(),
    paystackReference: varchar("paystackReference", { length: 100 })
      .notNull()
      .unique(),
    status: mysqlEnum("status", ["pending", "paid", "failed", "refunded"])
      .default("pending")
      .notNull(),
    paidAt: timestamp("paidAt"),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
    updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  },
  table => ({
    userCreated: index("orders_user_created_idx").on(
      table.userId,
      table.createdAt
    ),
    storyStatus: index("orders_story_status_idx").on(
      table.storyId,
      table.status
    ),
    statusCreated: index("orders_status_created_idx").on(
      table.status,
      table.createdAt
    ),
  })
);

/** Right to read a paid book in full. Unique per user+story. */
export const entitlements = mysqlTable(
  "entitlements",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: int("userId")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    storyId: int("storyId")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    source: mysqlEnum("source", ["purchase", "admin", "seed"])
      .default("purchase")
      .notNull(),
    orderId: int("orderId").references(() => orders.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("createdAt").defaultNow().notNull(),
  },
  table => ({
    userStory: uniqueIndex("entitlements_user_story_idx").on(
      table.userId,
      table.storyId
    ),
    story: index("entitlements_story_idx").on(table.storyId),
  })
);

export type Order = typeof orders.$inferSelect;
export type Entitlement = typeof entitlements.$inferSelect;
