/**
 * Pure, DB-free safety helpers shared by the data layer, routers and the
 * Express edge. Kept dependency-light so they can be unit-tested without a
 * live database.
 */

export const REPORT_TARGET_TYPES = [
  "book",
  "journal",
  "announcement",
  "comment",
  "review",
  "user",
] as const;
export type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

export function isReportTargetType(value: string): value is ReportTargetType {
  return (REPORT_TARGET_TYPES as readonly string[]).includes(value);
}

/** Escape MySQL LIKE wildcards so user search text is matched literally. */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, char => `\\${char}`);
}

export function likeContains(value: string): string {
  return `%${escapeLikePattern(value)}%`;
}

/** Only book covers are public objects; everything else is denied. */
export const PUBLIC_STORAGE_PREFIX = "blossom-covers/";

export function isPublicStorageKey(key: string): boolean {
  if (!key || key.includes("..") || key.includes("\\")) return false;
  const normalized = key.replace(/^\/+/, "");
  if (!normalized.startsWith(PUBLIC_STORAGE_PREFIX)) return false;
  const rest = normalized.slice(PUBLIC_STORAGE_PREFIX.length);
  // Require blossom-covers/<userId>/<file> with no traversal segments.
  const parts = rest.split("/");
  return (
    parts.length >= 2 &&
    /^\d+$/.test(parts[0]) &&
    parts.every(part => part.length > 0 && part !== "." && part !== "..")
  );
}

export type SniffedImage = {
  contentType: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
};

/** Identify an image by magic bytes; never trust the declared type. */
export function sniffImage(data: Buffer | Uint8Array): SniffedImage | null {
  if (
    data.length >= 3 &&
    data[0] === 0xff &&
    data[1] === 0xd8 &&
    data[2] === 0xff
  )
    return { contentType: "image/jpeg", extension: "jpg" };
  if (
    data.length >= 8 &&
    data[0] === 0x89 &&
    data[1] === 0x50 &&
    data[2] === 0x4e &&
    data[3] === 0x47 &&
    data[4] === 0x0d &&
    data[5] === 0x0a &&
    data[6] === 0x1a &&
    data[7] === 0x0a
  )
    return { contentType: "image/png", extension: "png" };
  if (
    data.length >= 12 &&
    data[0] === 0x52 && // R
    data[1] === 0x49 && // I
    data[2] === 0x46 && // F
    data[3] === 0x46 && // F
    data[8] === 0x57 && // W
    data[9] === 0x45 && // E
    data[10] === 0x42 && // B
    data[11] === 0x50 // P
  )
    return { contentType: "image/webp", extension: "webp" };
  return null;
}

/**
 * A cover URL must be either this user's own uploaded cover object
 * (/manus-storage/blossom-covers/<userId>/...) or an https URL.
 * javascript:/data:/http: and other users' storage keys are rejected.
 */
export function validateCoverUrl(
  coverUrl: string | undefined | null,
  userId: number
): string | null {
  if (!coverUrl) return null;
  const value = coverUrl.trim();
  if (!value) return null;
  if (value.startsWith("/manus-storage/")) {
    const key = value.slice("/manus-storage/".length);
    if (!isPublicStorageKey(key)) throw new Error("Invalid cover image");
    const ownerId = Number(key.split("/")[1]);
    if (ownerId !== userId)
      throw new Error("Cover image belongs to another account");
    return value;
  }
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("Cover must be an uploaded image or an https URL");
  }
  if (parsed.protocol !== "https:") throw new Error("Cover URL must use https");
  return value;
}

/** Extract the storage key from an own-cover URL, if it is one. */
export function coverStorageKey(
  coverUrl: string | null | undefined
): string | null {
  if (!coverUrl?.startsWith("/manus-storage/")) return null;
  const key = coverUrl.slice("/manus-storage/".length);
  return isPublicStorageKey(key) ? key : null;
}

/**
 * Session-version check. Legacy tokens issued before versioning carry no
 * `sv` claim and are treated as version 0, so they keep working until the
 * user logs out or deletes (which bumps the version) or the token expires.
 */
export function sessionVersionMatches(
  tokenVersion: number | undefined,
  currentVersion: number
): boolean {
  return (tokenVersion ?? 0) === currentVersion;
}

export function isTombstoned(
  openId: string,
  tombstonedOpenIds: ReadonlySet<string>
): boolean {
  return tombstonedOpenIds.has(openId);
}

/** Project a user row down to what the public may see: id + name only. */
export function toPublicUser(user: { id: number; name: string | null }): {
  id: number;
  name: string | null;
} {
  return { id: user.id, name: user.name };
}

const PRIVATE_STORY_FIELDS = ["adminNote"] as const;

/** Strip internal fields (adminNote) from a story row for public payloads. */
export function toPublicStory<T extends Record<string, unknown>>(
  story: T
): Omit<T, (typeof PRIVATE_STORY_FIELDS)[number]> {
  const copy: Record<string, unknown> = { ...story };
  for (const field of PRIVATE_STORY_FIELDS) delete copy[field];
  return copy as Omit<T, (typeof PRIVATE_STORY_FIELDS)[number]>;
}

/** Safe self-profile: never expose openId/loginMethod/sessionVersion. */
export function toSelfUser<T extends Record<string, unknown>>(user: T) {
  const {
    openId: _openId,
    loginMethod: _loginMethod,
    sessionVersion: _sessionVersion,
    ...safe
  } = user as Record<string, unknown>;
  return safe as Omit<T, "openId" | "loginMethod" | "sessionVersion">;
}

export const MAX_NOTIFICATION_FANOUT = 500;

/** Cap notification fan-out; returns the recipients to actually notify. */
export function capFanout<T>(recipients: readonly T[]): T[] {
  return recipients.slice(0, MAX_NOTIFICATION_FANOUT);
}

/** True when an action happened too recently (cooldown still running). */
export function withinCooldown(
  lastAt: Date | null | undefined,
  cooldownMs: number,
  now = Date.now()
): boolean {
  if (!lastAt) return false;
  return now - new Date(lastAt).getTime() < cooldownMs;
}

/** Hide rows authored by blocked users (and, for feed, private profiles). */
export function filterBlockedAuthors<T>(
  rows: readonly T[],
  authorIdOf: (row: T) => number,
  blockedIds: ReadonlySet<number>,
  currentUserId?: number
): T[] {
  if (!blockedIds.size) return [...rows];
  return rows.filter(row => {
    const authorId = authorIdOf(row);
    if (currentUserId !== undefined && authorId === currentUserId) return true;
    return !blockedIds.has(authorId);
  });
}

export function isPrivateAuthorHidden(
  profileVisibility: string,
  authorId: number,
  currentUserId?: number
): boolean {
  return profileVisibility === "private" && authorId !== currentUserId;
}

/**
 * Database configuration mode. "demo" = no DATABASE_URL (local UI demo:
 * catalogue reads return empty, production boot refuses this). "configured"
 * = a URL is set, so connection/query failures are real errors and must
 * surface (masked) instead of masquerading as an empty catalogue.
 */
export function databaseMode(
  databaseUrl: string | undefined | null
): "demo" | "configured" {
  return databaseUrl?.trim() ? "configured" : "demo";
}

export const LAST_SIGNED_IN_THROTTLE_MS = 60 * 60 * 1000;

/** Only rewrite lastSignedIn when it is missing or older than the throttle. */
export function shouldUpdateLastSignedIn(
  lastSignedIn: Date | string | null | undefined,
  now = Date.now(),
  throttleMs = LAST_SIGNED_IN_THROTTLE_MS
): boolean {
  if (!lastSignedIn) return true;
  const at = new Date(lastSignedIn).getTime();
  if (!Number.isFinite(at)) return true;
  return now - at >= throttleMs;
}

/** Ownership check used before writer-scoped reads/writes. */
export function isOwner(
  ownerId: number | null | undefined,
  userId: number | null | undefined
): boolean {
  return ownerId != null && userId != null && ownerId === userId;
}

export type SubmittableBook = {
  title: string;
  description: string;
  authorName: string;
  coverUrl?: string | null;
  chapters: Array<{ title: string; body: string }>;
};

/** Problems blocking a book from entering moderation ([] = submittable). */
export function bookSubmissionProblems(book: SubmittableBook): string[] {
  const problems: string[] = [];
  if (!book.title.trim()) problems.push("title");
  if (!book.description.trim()) problems.push("synopsis");
  if (!book.authorName.trim()) problems.push("author");
  if (!book.coverUrl) problems.push("cover");
  if (!book.chapters.length) problems.push("chapters");
  else if (
    book.chapters.some(
      chapter => !chapter.title.trim() || !chapter.body.trim()
    )
  )
    problems.push("complete chapters");
  return problems;
}

/**
 * Moderation state machine for books: only a pending book can be published
 * or rejected by an admin decision. Re-deciding a published/rejected/draft
 * book through the moderation endpoint is refused (takedown is separate).
 */
export function moderationDecisionAllowed(
  currentStatus: string,
  _decision: "published" | "rejected"
): boolean {
  return currentStatus === "pending";
}
