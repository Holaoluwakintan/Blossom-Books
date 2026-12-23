import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";
import { resolveClientIp, RateLimiter } from "./_core/security";
import { maskErrorMessage } from "./_core/trpc";
import { sdk } from "./_core/sdk";
import {
  escapeLikePattern,
  isPublicStorageKey,
  isReportTargetType,
  sessionVersionMatches,
  sniffImage,
  toPublicStory,
  toPublicUser,
  toSelfUser,
  validateCoverUrl,
} from "./safety";
import { publicStoryCols, publicUserCols, selfUserCols } from "./db";

const fullUser = {
  id: 7,
  openId: "secret-open-id",
  name: "Ada Reader",
  email: "ada@example.com",
  loginMethod: "google",
  bio: "hi",
  location: "Lagos",
  website: null,
  profileVisibility: "public" as const,
  emailNotifications: 1,
  role: "admin" as const,
  sessionVersion: 3,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

describe("public projections (PII)", () => {
  it("public user projection contains only id and name", () => {
    expect(Object.keys(publicUserCols).sort()).toEqual(["id", "name"]);
    const projected = toPublicUser(fullUser);
    expect(projected).toEqual({ id: 7, name: "Ada Reader" });
    const json = JSON.stringify(projected);
    expect(json).not.toContain("ada@example.com");
    expect(json).not.toContain("secret-open-id");
  });

  it("public story projection has no adminNote", () => {
    expect(Object.keys(publicStoryCols)).not.toContain("adminNote");
    const story = toPublicStory({
      id: 1,
      title: "T",
      adminNote: "internal editorial note",
    });
    expect(story).toEqual({ id: 1, title: "T" });
  });

  it("self projection drops openId/loginMethod/sessionVersion", () => {
    expect(Object.keys(selfUserCols)).not.toContain("openId");
    const self = toSelfUser(fullUser) as Record<string, unknown>;
    expect(self.openId).toBeUndefined();
    expect(self.loginMethod).toBeUndefined();
    expect(self.sessionVersion).toBeUndefined();
    expect(self.email).toBe("ada@example.com");
  });

  it("auth.me returns no openId for the signed-in caller", async () => {
    const caller = appRouter.createCaller({
      user: fullUser,
      req: { headers: {} } as TrpcContext["req"],
      res: {} as TrpcContext["res"],
    });
    const me = (await caller.auth.me()) as Record<string, unknown> | null;
    expect(me?.name).toBe("Ada Reader");
    expect(me?.openId).toBeUndefined();
    expect(JSON.stringify(me)).not.toContain("secret-open-id");
  });
});

describe("storage proxy allowlist", () => {
  it("allows only blossom-covers/<userId>/<file>", () => {
    expect(isPublicStorageKey("blossom-covers/7/cover_abc.jpg")).toBe(true);
    expect(isPublicStorageKey("blossom-covers/7/sub/cover.jpg")).toBe(true);
  });
  it("denies everything else, including traversal", () => {
    expect(isPublicStorageKey("private/manuscript.pdf")).toBe(false);
    expect(isPublicStorageKey("blossom-covers/../secret")).toBe(false);
    expect(isPublicStorageKey("blossom-covers/abc/cover.jpg")).toBe(false);
    expect(isPublicStorageKey("blossom-covers/7")).toBe(false);
    expect(isPublicStorageKey("")).toBe(false);
    expect(isPublicStorageKey("/etc/passwd")).toBe(false);
  });
});

describe("rate limiter IP resolution", () => {
  it("ignores X-Forwarded-For with 0 trusted hops", () => {
    expect(resolveClientIp("1.2.3.4", "10.0.0.1", 0)).toBe("10.0.0.1");
    expect(resolveClientIp("5.6.7.8, 1.2.3.4", "10.0.0.1", 0)).toBe("10.0.0.1");
  });
  it("uses the entry behind the trusted hops", () => {
    // Client 1.2.3.4 -> proxy 10.0.0.9 -> us (socket 10.0.0.1), 1 hop.
    expect(resolveClientIp("1.2.3.4", "10.0.0.9", 1)).toBe("1.2.3.4");
    // Spoofed extra entries are not trusted beyond the hop count.
    expect(resolveClientIp("9.9.9.9, 1.2.3.4", "10.0.0.9", 1)).toBe("1.2.3.4");
    expect(resolveClientIp(undefined, "10.0.0.1", 1)).toBe("10.0.0.1");
  });
  it("sweeps expired buckets", () => {
    const limiter = new RateLimiter({ windowMs: 1_000, max: 5 });
    limiter.check("a", 0);
    limiter.check("b", 0);
    expect(limiter.size).toBe(2);
    limiter.check("c", 5_000);
    expect(limiter.size).toBe(1);
  });
});

describe("error masking", () => {
  it("masks internal errors, passes typed errors through", () => {
    expect(
      maskErrorMessage(
        "INTERNAL_SERVER_ERROR",
        "Failed query: select * from users where openId = 'x'"
      )
    ).not.toContain("select");
    expect(maskErrorMessage("BAD_REQUEST", "Comment is too short")).toBe(
      "Comment is too short"
    );
    expect(maskErrorMessage("NOT_FOUND", "Book not found")).toBe(
      "Book not found"
    );
  });
});

describe("cover upload hardening", () => {
  it("sniffs magic bytes and rejects spoofed content", () => {
    expect(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))?.contentType).toBe(
      "image/jpeg"
    );
    expect(
      sniffImage(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        ?.extension
    ).toBe("png");
    const webp = Buffer.concat([
      Buffer.from("RIFF"),
      Buffer.from([0, 0, 0, 0]),
      Buffer.from("WEBP"),
    ]);
    expect(sniffImage(webp)?.contentType).toBe("image/webp");
    expect(sniffImage(Buffer.from("<html><script>alert(1)</script>"))).toBe(
      null
    );
    expect(sniffImage(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
  });

  it("coverUrl must be own storage path or https", () => {
    expect(validateCoverUrl("/manus-storage/blossom-covers/7/a.jpg", 7)).toBe(
      "/manus-storage/blossom-covers/7/a.jpg"
    );
    expect(() =>
      validateCoverUrl("/manus-storage/blossom-covers/8/a.jpg", 7)
    ).toThrow();
    expect(validateCoverUrl("https://example.com/a.jpg", 7)).toBe(
      "https://example.com/a.jpg"
    );
    expect(() => validateCoverUrl("http://example.com/a.jpg", 7)).toThrow();
    expect(() => validateCoverUrl("javascript:alert(1)", 7)).toThrow();
    expect(() => validateCoverUrl("data:image/png;base64,AAAA", 7)).toThrow();
    expect(validateCoverUrl(undefined, 7)).toBeNull();
  });
});

describe("search + report validation helpers", () => {
  it("escapes LIKE wildcards", () => {
    expect(escapeLikePattern("100%_\\")).toBe("100\\%\\_\\\\");
    expect(escapeLikePattern("hope")).toBe("hope");
  });
  it("report target types are enum-bound", () => {
    expect(isReportTargetType("journal")).toBe(true);
    expect(isReportTargetType("user")).toBe(true);
    expect(isReportTargetType("anything-else")).toBe(false);
  });
});

describe("session revocation + JWT appId", () => {
  it("session version must match (legacy token = version 0)", () => {
    expect(sessionVersionMatches(undefined, 0)).toBe(true);
    expect(sessionVersionMatches(undefined, 1)).toBe(false);
    expect(sessionVersionMatches(2, 2)).toBe(true);
    expect(sessionVersionMatches(2, 3)).toBe(false);
  });

  it("verifies own tokens and rejects another app's token", async () => {
    const token = await sdk.createSessionToken("user-1", {
      name: "Ada",
      sessionVersion: 2,
    });
    const session = await sdk.verifySession(token);
    expect(session?.openId).toBe("user-1");
    expect(session?.sv).toBe(2);

    const foreign = await sdk.signSession({
      openId: "user-1",
      appId: "some-other-app",
      name: "Ada",
      sv: 2,
    });
    expect(await sdk.verifySession(foreign)).toBeNull();
  });
});
