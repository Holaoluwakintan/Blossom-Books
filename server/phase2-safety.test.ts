import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import {
  capFanout,
  filterBlockedAuthors,
  isPrivateAuthorHidden,
  MAX_NOTIFICATION_FANOUT,
  withinCooldown,
} from "./safety";

function callerFor(user: TrpcContext["user"]) {
  return appRouter.createCaller({
    user,
    req: { headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  });
}

const reader = {
  id: 2,
  openId: "reader-open-id",
  name: "Reader",
  email: "reader@example.com",
  loginMethod: "google",
  bio: null,
  location: null,
  website: null,
  profileVisibility: "public" as const,
  emailNotifications: 1,
  role: "user" as const,
  sessionVersion: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

describe("block filtering", () => {
  const rows = [
    { id: 1, authorId: 10, title: "kept" },
    { id: 2, authorId: 11, title: "blocked author" },
    { id: 3, authorId: 2, title: "own post" },
  ];
  it("hides blocked authors' content from the blocker", () => {
    const visible = filterBlockedAuthors(
      rows,
      row => row.authorId,
      new Set([11]),
      2
    );
    expect(visible.map(row => row.id)).toEqual([1, 3]);
  });
  it("never hides the viewer's own content", () => {
    const visible = filterBlockedAuthors(
      rows,
      row => row.authorId,
      new Set([2, 11]),
      2
    );
    expect(visible.map(row => row.id)).toEqual([1, 3]);
  });
  it("no blocks = everything visible", () => {
    expect(
      filterBlockedAuthors(rows, row => row.authorId, new Set(), 2)
    ).toHaveLength(3);
  });
});

describe("private profiles", () => {
  it("private author hidden from others, visible to self", () => {
    expect(isPrivateAuthorHidden("private", 10, 2)).toBe(true);
    expect(isPrivateAuthorHidden("private", 10, undefined)).toBe(true);
    expect(isPrivateAuthorHidden("private", 10, 10)).toBe(false);
    expect(isPrivateAuthorHidden("public", 10, 2)).toBe(false);
  });
});

describe("notification fan-out + cooldowns", () => {
  it("caps fan-out at the maximum", () => {
    const followers = Array.from({ length: 5000 }, (_, i) => i);
    expect(capFanout(followers)).toHaveLength(MAX_NOTIFICATION_FANOUT);
    expect(capFanout([1, 2, 3])).toEqual([1, 2, 3]);
  });
  it("cooldown window logic", () => {
    const now = 1_000_000;
    expect(withinCooldown(new Date(now - 30_000), 60_000, now)).toBe(true);
    expect(withinCooldown(new Date(now - 61_000), 60_000, now)).toBe(false);
    expect(withinCooldown(null, 60_000, now)).toBe(false);
    expect(withinCooldown(undefined, 60_000, now)).toBe(false);
  });
});

describe("report + moderation validation (no DB)", () => {
  it("rejects unknown report target types at the router", async () => {
    const caller = callerFor(reader);
    await expect(
      caller.community.report({
        // @ts-expect-error deliberately invalid target type
        targetType: "spaceship",
        targetId: 1,
        reason: "spam",
      })
    ).rejects.toThrow();
  });

  it("accepts every documented target kind in the schema", async () => {
    const caller = callerFor(reader);
    // Without a DB, createReport returns success:false rather than
    // throwing — the point is the input validates for each kind.
    for (const targetType of [
      "book",
      "journal",
      "announcement",
      "comment",
      "review",
      "user",
    ] as const) {
      const result = await caller.community.report({
        targetType,
        targetId: 99,
        reason: "other",
      });
      expect(result.success).toBe(false);
    }
  });

  it("admin reports queue requires admin", async () => {
    await expect(callerFor(reader).admin.reports()).rejects.toThrow();
    await expect(callerFor(null).admin.reports()).rejects.toThrow();
    await expect(
      callerFor(reader).admin.actionReport({ id: 1, action: "hide" })
    ).rejects.toThrow();
    await expect(
      callerFor(reader).admin.takedown({ type: "journal", id: 1 })
    ).rejects.toThrow();
  });

  it("moderation queue returns empty queues without a DB (join fix shape)", async () => {
    const admin = { ...reader, id: 1, role: "admin" as const };
    const result = await callerFor(admin).admin.moderation();
    expect(result).toEqual({ comments: [], reviews: [] });
    const reports = await callerFor(admin).admin.reports({ status: "open" });
    expect(reports).toEqual([]);
  });

  it("block endpoints require auth and validate input", async () => {
    await expect(callerFor(null).community.listBlocked()).rejects.toThrow();
    await expect(
      callerFor(reader).community.block({ userId: -1 })
    ).rejects.toThrow();
    const blocked = await callerFor(reader).community.listBlocked();
    expect(blocked).toEqual([]);
  });

  it("writer.book is ownership-scoped and requires auth", async () => {
    await expect(callerFor(null).writer.book({ id: 1 })).rejects.toThrow();
    const book = await callerFor(reader).writer.book({ id: 1 });
    expect(book).toBeUndefined();
  });
});
