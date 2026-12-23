import { z } from "zod";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import {
  adminProcedure,
  protectedProcedure,
  publicProcedure,
  rateLimited,
  router,
} from "./_core/trpc";
import { REPORT_TARGET_TYPES, toSelfUser } from "./safety";
import {
  actionReport,
  adminSetEntitlement,
  blockUser,
  bumpSessionVersion,
  commerceStatus,
  createAnnouncement,
  createComment,
  createJournal,
  createReport,
  createReview,
  deleteAccount,
  getAdminBook,
  getCatalogueStats,
  getCommunityFeed,
  getMyProfile,
  getPublicAuthorProfile,
  getPublicJournal,
  getPublishedStoryBySlug,
  getReadingProgress,
  getWriterBook,
  initializePurchase,
  listAdminOrders,
  listBlockedUsers,
  listModerationItems,
  listNotifications,
  listOwnedBooks,
  listStoryCategories,
  listPendingBooks,
  listPublicProfiles,
  listReports,
  listReadingProgress,
  listSavedStories,
  listVisibleComments,
  listWriterBooks,
  listWriterDrafts,
  markNotificationsRead,
  moderateBook,
  moderateComment,
  moderateReview,
  previewWriterDraft,
  publishWriterDraft,
  saveReadingProgress,
  saveStoryForUser,
  saveWriterBook,
  saveWriterDraft,
  searchPublishedStories,
  submitWriterBook,
  takedownContent,
  toggleFollow,
  unblockUser,
  updateMyProfile,
  uploadBookCover,
  verifyPurchase,
  writerEarnings,
} from "./db";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    // Caller's own safe fields only — never openId/loginMethod/sessionVersion.
    me: publicProcedure.query(opts =>
      opts.ctx.user ? toSelfUser(opts.ctx.user) : null
    ),
    logout: publicProcedure.mutation(async ({ ctx }) => {
      // Revoke outstanding tokens server-side, not just clear the cookie.
      // This signs the account out on every device.
      if (ctx.user) await bumpSessionVersion(ctx.user.id);
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),
  stories: router({
    list: publicProcedure
      .input(
        z
          .object({
            category: z.string().trim().max(120).optional(),
            query: z.string().trim().max(120).optional(),
            limit: z.number().int().min(1).max(100).default(50),
            offset: z.number().int().min(0).max(100000).default(0),
            sort: z.enum(["recent", "rating", "title"]).default("recent"),
          })
          .optional()
      )
      .query(({ input }) =>
        searchPublishedStories(
          input?.query,
          input?.category,
          input?.limit ?? 50,
          input?.offset ?? 0,
          input?.sort ?? "recent"
        )
      ),
    categories: publicProcedure.query(() => listStoryCategories()),
    stats: publicProcedure.query(() => getCatalogueStats()),
    bySlug: publicProcedure
      .input(z.object({ slug: z.string().trim().min(1).max(180) }))
      .query(({ ctx, input }) =>
        getPublishedStoryBySlug(input.slug, ctx.user?.id, ctx.user?.role)
      ),
    comments: publicProcedure
      .input(z.object({ storyId: z.number().int().positive() }))
      .query(({ ctx, input }) =>
        listVisibleComments(input.storyId, ctx.user?.id)
      ),
  }),
  reader: router({
    library: protectedProcedure.query(({ ctx }) =>
      listSavedStories(ctx.user.id)
    ),
    progressList: protectedProcedure.query(({ ctx }) =>
      listReadingProgress(ctx.user.id)
    ),
    toggleSave: protectedProcedure
      .input(z.object({ storyId: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        saveStoryForUser(ctx.user.id, input.storyId)
      ),
    review: protectedProcedure
      .use(rateLimited("review", 30, 3_600_000))
      .input(
        z.object({
          storyId: z.number().int().positive(),
          rating: z.number().int().min(1).max(5),
          body: z.string().trim().min(2).max(2000),
        })
      )
      .mutation(({ ctx, input }) =>
        createReview(ctx.user.id, input.storyId, input.rating, input.body)
      ),
    comment: protectedProcedure
      .use(rateLimited("comment", 30, 3_600_000))
      .input(
        z.object({
          storyId: z.number().int().positive(),
          body: z.string().trim().min(2).max(2000),
        })
      )
      .mutation(({ ctx, input }) =>
        createComment(ctx.user.id, input.storyId, input.body)
      ),
    progress: protectedProcedure
      .input(z.object({ storyId: z.number().int().positive() }))
      .query(({ ctx, input }) =>
        getReadingProgress(ctx.user.id, input.storyId)
      ),
    saveProgress: protectedProcedure
      .input(
        z.object({
          storyId: z.number().int().positive(),
          chapterNumber: z.number().int().positive(),
          progressPercent: z.number().int().min(0).max(100),
        })
      )
      .mutation(({ ctx, input }) =>
        saveReadingProgress(
          ctx.user.id,
          input.storyId,
          input.chapterNumber,
          input.progressPercent
        )
      ),
  }),
  community: router({
    profiles: publicProcedure.query(({ ctx }) =>
      listPublicProfiles(ctx.user?.id)
    ),
    author: publicProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .query(({ ctx, input }) =>
        getPublicAuthorProfile(input.id, ctx.user?.id)
      ),
    feed: publicProcedure
      .input(z.object({ mode: z.enum(["following", "discover"]) }))
      .query(({ ctx, input }) => getCommunityFeed(ctx.user?.id, input.mode)),
    journalBySlug: publicProcedure
      .input(z.object({ slug: z.string().trim().min(1).max(180) }))
      .query(({ ctx, input }) => getPublicJournal(input.slug, ctx.user?.id)),
    toggleFollow: protectedProcedure
      .use(rateLimited("follow", 60, 3_600_000))
      .input(z.object({ writerId: z.number().int().positive() }))
      .mutation(({ ctx, input }) => toggleFollow(ctx.user.id, input.writerId)),
    block: protectedProcedure
      .input(z.object({ userId: z.number().int().positive() }))
      .mutation(({ ctx, input }) => blockUser(ctx.user.id, input.userId)),
    unblock: protectedProcedure
      .input(z.object({ userId: z.number().int().positive() }))
      .mutation(({ ctx, input }) => unblockUser(ctx.user.id, input.userId)),
    listBlocked: protectedProcedure.query(({ ctx }) =>
      listBlockedUsers(ctx.user.id)
    ),
    createJournal: protectedProcedure
      .use(rateLimited("journal", 20, 3_600_000))
      .input(
        z.object({
          title: z.string().trim().min(1).max(220),
          excerpt: z.string().trim().min(1).max(500),
          body: z.string().trim().min(1).max(10000),
          publish: z.boolean().default(false),
        })
      )
      .mutation(({ ctx, input }) =>
        createJournal(
          ctx.user.id,
          input.title,
          input.excerpt,
          input.body,
          input.publish
        )
      ),
    createAnnouncement: protectedProcedure
      .use(rateLimited("announcement", 20, 3_600_000))
      .input(
        z.object({
          body: z.string().trim().min(1).max(2000),
          publish: z.boolean().default(false),
        })
      )
      .mutation(({ ctx, input }) =>
        createAnnouncement(ctx.user.id, input.body, input.publish)
      ),
    notifications: protectedProcedure.query(({ ctx }) =>
      listNotifications(ctx.user.id)
    ),
    markNotificationsRead: protectedProcedure.mutation(({ ctx }) =>
      markNotificationsRead(ctx.user.id)
    ),
    report: protectedProcedure
      .use(rateLimited("report", 20, 3_600_000))
      .input(
        z.object({
          targetType: z.enum(REPORT_TARGET_TYPES),
          targetId: z.number().int().positive(),
          reason: z.enum([
            "harassment",
            "spam",
            "inappropriate",
            "hate",
            "copyright",
            "other",
          ]),
          note: z.string().max(1000).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        createReport(
          ctx.user.id,
          input.targetType,
          input.targetId,
          input.reason,
          input.note
        )
      ),
  }),
  writer: router({
    drafts: protectedProcedure.query(({ ctx }) =>
      listWriterDrafts(ctx.user.id)
    ),
    books: protectedProcedure.query(({ ctx }) => listWriterBooks(ctx.user.id)),
    book: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .query(({ ctx, input }) => getWriterBook(ctx.user.id, input.id)),
    saveBook: protectedProcedure
      .input(
        z.object({
          id: z.number().int().positive().optional(),
          title: z.string().trim().min(1).max(180),
          subtitle: z.string().max(220).optional(),
          description: z.string().trim().min(1).max(5000),
          category: z.string().trim().min(1).max(120),
          authorName: z.string().trim().min(1).max(180),
          authorBio: z.string().max(2000).optional(),
          // Own uploaded cover path or an https URL; ownership/protocol
          // are enforced again in the data layer.
          coverUrl: z
            .string()
            .trim()
            .max(2048)
            .refine(
              value =>
                value.startsWith("/manus-storage/blossom-covers/") ||
                value.startsWith("https://"),
              "Cover must be an uploaded image or an https URL"
            )
            .optional(),
          // Price in kobo (0 = free); bounds re-checked in the data layer.
          priceKobo: z.number().int().min(0).max(100_000_000).default(0),
          freePreviewChapters: z.number().int().min(0).max(20).default(1),
          chapters: z
            .array(
              z.object({
                title: z.string().trim().min(1).max(180),
                body: z.string().trim().min(1).max(30000),
              })
            )
            .max(100),
        })
      )
      .mutation(({ ctx, input }) => saveWriterBook(ctx.user.id, input)),
    submitBook: protectedProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(({ ctx, input }) => submitWriterBook(ctx.user.id, input.id)),
    saveDraft: protectedProcedure
      .input(
        z.object({
          type: z.enum(["journal", "announcement"]),
          id: z.number().int().positive().optional(),
          title: z.string().max(220).optional(),
          excerpt: z.string().max(500).optional(),
          body: z.string().max(10000),
          category: z.string().max(100).optional(),
        })
      )
      .mutation(({ ctx, input }) => saveWriterDraft(ctx.user.id, input)),
    preview: protectedProcedure
      .input(
        z.object({
          type: z.enum(["journal", "announcement"]),
          id: z.number().int().positive(),
        })
      )
      .query(({ ctx, input }) =>
        previewWriterDraft(ctx.user.id, input.type, input.id)
      ),
    publish: protectedProcedure
      .use(rateLimited("publish", 20, 3_600_000))
      .input(
        z.object({
          type: z.enum(["journal", "announcement"]),
          id: z.number().int().positive(),
        })
      )
      .mutation(({ ctx, input }) =>
        publishWriterDraft(ctx.user.id, input.type, input.id)
      ),
  }),
  admin: router({
    pendingBooks: adminProcedure.query(() => listPendingBooks()),
    moderateBook: adminProcedure
      .input(
        z.object({
          id: z.number().int().positive(),
          status: z.enum(["published", "rejected"]),
          note: z.string().max(2000).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        moderateBook(input.id, input.status, input.note, ctx.user.id)
      ),
    book: adminProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .query(({ input }) => getAdminBook(input.id)),
    reports: adminProcedure
      .input(
        z
          .object({
            status: z.enum(["open", "dismissed", "actioned"]).default("open"),
          })
          .optional()
      )
      .query(({ input }) => listReports(input?.status ?? "open")),
    actionReport: adminProcedure
      .input(
        z.object({
          id: z.number().int().positive(),
          action: z.enum(["dismiss", "hide", "resolve"]),
          note: z.string().max(2000).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        actionReport(ctx.user.id, input.id, input.action, input.note)
      ),
    takedown: adminProcedure
      .input(
        z.object({
          type: z.enum(["journal", "announcement"]),
          id: z.number().int().positive(),
          note: z.string().max(2000).optional(),
        })
      )
      .mutation(({ ctx, input }) =>
        takedownContent(ctx.user.id, input.type, input.id, input.note)
      ),
    moderation: adminProcedure.query(() => listModerationItems()),
    moderateComment: adminProcedure
      .input(
        z.object({
          id: z.number().int().positive(),
          status: z.enum(["visible", "hidden"]),
        })
      )
      .mutation(({ ctx, input }) =>
        moderateComment(input.id, input.status, ctx.user.id)
      ),
    orders: adminProcedure
      .input(
        z.object({ limit: z.number().int().min(1).max(200).default(50) }).optional()
      )
      .query(({ input }) => listAdminOrders(input?.limit ?? 50)),
    setEntitlement: adminProcedure
      .input(
        z.object({
          userId: z.number().int().positive(),
          storyId: z.number().int().positive(),
          grant: z.boolean(),
        })
      )
      .mutation(({ ctx, input }) =>
        adminSetEntitlement(ctx.user.id, input.userId, input.storyId, input.grant)
      ),
    moderateReview: adminProcedure
      .input(
        z.object({
          id: z.number().int().positive(),
          status: z.enum(["visible", "hidden", "flagged"]),
        })
      )
      .mutation(({ ctx, input }) =>
        moderateReview(input.id, input.status, ctx.user.id)
      ),
  }),
  commerce: router({
    // Env-gated: configured=false (and no public key) when Paystack keys
    // are absent. The UI must show honest "not enabled yet" copy then.
    status: publicProcedure.query(() => commerceStatus()),
    initialize: protectedProcedure
      .use(rateLimited("purchase", 20, 3_600_000))
      .input(z.object({ storyId: z.number().int().positive() }))
      .mutation(({ ctx, input }) =>
        initializePurchase(
          { id: ctx.user.id, email: ctx.user.email },
          input.storyId
        )
      ),
    verify: protectedProcedure
      .use(rateLimited("purchase-verify", 60, 3_600_000))
      .input(
        z.object({ reference: z.string().trim().min(1).max(100) })
      )
      .mutation(({ ctx, input }) =>
        verifyPurchase(ctx.user.id, input.reference)
      ),
    myBooks: protectedProcedure.query(({ ctx }) =>
      listOwnedBooks(ctx.user.id)
    ),
    writerEarnings: protectedProcedure.query(({ ctx }) =>
      writerEarnings(ctx.user.id)
    ),
  }),
  uploads: router({
    cover: protectedProcedure
      .use(rateLimited("cover-upload", 30, 3_600_000))
      .input(
        z.object({
          filename: z.string().min(1).max(180),
          contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
          // 5MB binary is ~6.7MB base64; bound it at the router too.
          base64: z.string().min(1).max(7_200_000),
        })
      )
      .mutation(({ ctx, input }) =>
        uploadBookCover(
          ctx.user.id,
          input.filename,
          input.contentType,
          input.base64
        )
      ),
  }),
  profile: router({
    me: protectedProcedure.query(({ ctx }) => getMyProfile(ctx.user.id)),
    update: protectedProcedure
      .input(
        z.object({
          name: z.string().trim().min(1).max(120),
          bio: z.string().max(1000),
          location: z.string().max(160),
          website: z.string().max(240),
          profileVisibility: z.enum(["public", "private"]),
          emailNotifications: z.boolean(),
        })
      )
      .mutation(({ ctx, input }) => updateMyProfile(ctx.user.id, input)),
    deleteAccount: protectedProcedure.mutation(async ({ ctx }) => {
      const result = await deleteAccount(ctx.user.id);
      if (result.success)
        ctx.res.clearCookie(COOKIE_NAME, {
          ...getSessionCookieOptions(ctx.req),
          maxAge: -1,
        });
      return result;
    }),
  }),
});
export type AppRouter = typeof appRouter;
