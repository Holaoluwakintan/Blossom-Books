import { describe, expect, it } from "vitest";
import {
  bookSubmissionProblems,
  databaseMode,
  isOwner,
  isTombstoned,
  moderationDecisionAllowed,
  sessionVersionMatches,
  shouldUpdateLastSignedIn,
  toPublicStory,
  toPublicUser,
} from "./safety";
import { analyticsConfig } from "../client/src/lib/analytics";

const completeBook = {
  title: "A Book",
  description: "Synopsis",
  authorName: "Writer",
  coverUrl: "https://example.com/cover.png",
  chapters: [{ title: "One", body: "Text" }],
};

describe("publish / moderation loop logic", () => {
  it("a complete book is submittable", () => {
    expect(bookSubmissionProblems(completeBook)).toEqual([]);
  });
  it("missing cover/chapters/blank chapter block submission", () => {
    expect(
      bookSubmissionProblems({ ...completeBook, coverUrl: null })
    ).toContain("cover");
    expect(bookSubmissionProblems({ ...completeBook, chapters: [] })).toContain(
      "chapters"
    );
    expect(
      bookSubmissionProblems({
        ...completeBook,
        chapters: [{ title: "One", body: "  " }],
      })
    ).toContain("complete chapters");
  });
  it("only pending books can be approved or rejected", () => {
    expect(moderationDecisionAllowed("pending", "published")).toBe(true);
    expect(moderationDecisionAllowed("pending", "rejected")).toBe(true);
    expect(moderationDecisionAllowed("published", "rejected")).toBe(false);
    expect(moderationDecisionAllowed("draft", "published")).toBe(false);
    expect(moderationDecisionAllowed("rejected", "published")).toBe(false);
  });
});

describe("ownership + deletion/tombstone", () => {
  it("ownership requires a matching non-null owner", () => {
    expect(isOwner(3, 3)).toBe(true);
    expect(isOwner(3, 4)).toBe(false);
    expect(isOwner(null, 3)).toBe(false);
    expect(isOwner(3, undefined)).toBe(false);
  });
  it("tombstoned identities stay deleted and old sessions stay revoked", () => {
    const tombstones = new Set(["deleted-open-id"]);
    expect(isTombstoned("deleted-open-id", tombstones)).toBe(true);
    expect(isTombstoned("someone-else", tombstones)).toBe(false);
    // Deletion/logout bump sessionVersion: pre-bump tokens no longer match.
    expect(sessionVersionMatches(0, 1)).toBe(false);
    expect(sessionVersionMatches(1, 1)).toBe(true);
  });
});

describe("PII projection", () => {
  it("public user/story projections strip private fields", () => {
    expect(
      toPublicUser({ id: 1, name: "Ada" } as { id: number; name: string })
    ).toEqual({ id: 1, name: "Ada" });
    const story = toPublicStory({
      id: 1,
      title: "T",
      adminNote: "internal",
    });
    expect(story).toEqual({ id: 1, title: "T" });
    expect("adminNote" in story).toBe(false);
  });
});

describe("DB-down vs empty (demo mode)", () => {
  it("no DATABASE_URL is demo mode; a set URL is configured", () => {
    expect(databaseMode(undefined)).toBe("demo");
    expect(databaseMode("")).toBe("demo");
    expect(databaseMode("  ")).toBe("demo");
    expect(databaseMode("mysql://user:pass@host/db")).toBe("configured");
  });
});

describe("lastSignedIn throttling", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  it("updates when missing or at least an hour old", () => {
    expect(shouldUpdateLastSignedIn(null, now)).toBe(true);
    expect(shouldUpdateLastSignedIn(new Date(now - 3_600_000), now)).toBe(true);
    expect(shouldUpdateLastSignedIn(new Date(now - 7_200_000), now)).toBe(true);
  });
  it("skips the write inside the hour", () => {
    expect(shouldUpdateLastSignedIn(new Date(now - 60_000), now)).toBe(false);
    expect(shouldUpdateLastSignedIn(new Date(now), now)).toBe(false);
  });
});

describe("analytics env-gating", () => {
  it("off unless both vars are set to an https endpoint + id", () => {
    expect(analyticsConfig({})).toBeNull();
    expect(
      analyticsConfig({ VITE_ANALYTICS_ENDPOINT: "https://a.example/s.js" })
    ).toBeNull();
    expect(
      analyticsConfig({
        VITE_ANALYTICS_ENDPOINT: "http://a.example/s.js",
        VITE_ANALYTICS_WEBSITE_ID: "id",
      })
    ).toBeNull();
    expect(
      analyticsConfig({
        VITE_ANALYTICS_ENDPOINT: "https://a.example/s.js",
        VITE_ANALYTICS_WEBSITE_ID: "id",
      })
    ).toEqual({ endpoint: "https://a.example/s.js", websiteId: "id" });
  });
});
