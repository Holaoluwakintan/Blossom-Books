import Constants from "expo-constants";

/**
 * Blossom Books mobile API client.
 *
 * Talks to the same Express/tRPC server as the web app, so server-side
 * rules apply unchanged — in particular chapter gating: for a paid book
 * the server returns full text only for free-preview chapters (or for an
 * entitled/author/admin reader) and `body: null, locked: true` for the
 * rest. The app never receives locked text, so it cannot leak it.
 *
 * There is no mobile sign-in yet (Manus OAuth has no mobile callback
 * flow wired), so every request here is anonymous/public. Anything that
 * needs an account — buying, account library sync, server reading
 * progress, writing — is honestly labelled in the UI as web-only for
 * now instead of being faked.
 *
 * API base URL resolution order:
 *   1. EXPO_PUBLIC_API_URL (mobile/.env locally, EAS env in builds)
 *   2. app.json `expo.extra.apiUrl`
 *   3. http://localhost:3000 (local dev default)
 * Production builds MUST set an https:// URL (see eas.json + README);
 * a plain-http non-localhost URL triggers a dev warning below and will
 * be blocked by Android/iOS cleartext rules on real devices anyway.
 */

const extraApiUrl = Constants.expoConfig?.extra?.apiUrl as
  | string
  | undefined;

export const apiBaseUrl = (
  process.env.EXPO_PUBLIC_API_URL ??
  extraApiUrl ??
  "http://localhost:3000"
).replace(/\/+$/, "");

function isLocalHost(url: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?(\/|$)/.test(
    url
  );
}

if (__DEV__) {
  if (apiBaseUrl.startsWith("http://") && !isLocalHost(apiBaseUrl)) {
    console.warn(
      `[Blossom Books] EXPO_PUBLIC_API_URL is plain http for a non-local host (${apiBaseUrl}). ` +
        "Production must use https:// — see mobile/README.md."
    );
  }
  if (apiBaseUrl.includes(".example")) {
    console.warn(
      `[Blossom Books] API URL is still the placeholder (${apiBaseUrl}). ` +
        "Set EXPO_PUBLIC_API_URL to a real server before building."
    );
  }
}

/** Absolute URL on the web app (same origin as the API), e.g. webUrl("/privacy"). */
export function webUrl(path: string): string {
  return `${apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

export type Story = {
  id: number;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  category: string;
  coverUrl: string | null;
  authorName: string;
  authorBio: string | null;
  /** 0 = free book. Paid books gate chapters server-side. */
  priceKobo: number;
  freePreviewChapters: number;
  estimatedMinutes: number;
  reviewCount: number;
  rating: string | null;
};

export type Chapter = {
  id: number;
  chapterNumber: number;
  title: string;
  /** Full text, or null when the server locked this chapter. */
  body: string | null;
  locked: boolean;
};

export type StoryDetail = Story & {
  chapters: Chapter[];
  access: {
    paid: boolean;
    entitled: boolean;
    canReadFull: boolean;
    paymentsConfigured: boolean;
  };
  author: {
    id: number | null;
    name: string;
    bio: string | null;
    followers: number | null;
    following: boolean;
    canFollow: boolean;
  };
  moreLikeThis: Story[];
};

export type StoryCategory = { category: string; count: number };

export type CommerceStatus = {
  configured: boolean;
  publicKey: string | null;
  currency: string;
  platformFeePercent: number;
};

/** Format kobo as naira: 0 -> "Free", 150000 -> "₦1,500" (mirrors shared/commerce.ts). */
export function formatNaira(kobo: number | null | undefined): string {
  const value = Math.max(0, Math.floor(kobo ?? 0));
  if (value === 0) return "Free";
  const naira = Math.floor(value / 100);
  const remainder = value % 100;
  const grouped = naira.toLocaleString("en-NG");
  return remainder
    ? `₦${grouped}.${String(remainder).padStart(2, "0")}`
    : `₦${grouped}`;
}

export function ratingLabel(story: Pick<Story, "rating" | "reviewCount">) {
  const rating = Number.parseFloat(story.rating ?? "0");
  if (!story.reviewCount || !Number.isFinite(rating) || rating <= 0) {
    return "No reviews yet";
  }
  return `★ ${rating.toFixed(1)} (${story.reviewCount} review${story.reviewCount === 1 ? "" : "s"})`;
}

type TrpcPayload<T> = {
  result?: { data?: { json?: T } };
  error?: { json?: { message?: string }; message?: string };
};

async function trpcQuery<T>(
  procedure: string,
  input?: unknown
): Promise<T | undefined> {
  const query =
    input === undefined
      ? ""
      : `?input=${encodeURIComponent(JSON.stringify({ json: input }))}`;
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}/api/trpc/${procedure}${query}`, {
      headers: { Accept: "application/json" },
    });
  } catch {
    throw new Error(
      "Could not reach the Blossom Books server. Check your connection and try again."
    );
  }
  const payload = (await response
    .json()
    .catch(() => null)) as TrpcPayload<T> | null;
  if (!response.ok || payload?.error) {
    const message = payload?.error?.json?.message ?? payload?.error?.message;
    throw new Error(
      message && !/internal|sql|database/i.test(message)
        ? message
        : `Could not load from the server (${response.status}). Please try again.`
    );
  }
  return payload?.result?.data?.json;
}

export async function listStories(
  input: {
    query?: string;
    category?: string;
    limit?: number;
    offset?: number;
    sort?: "recent" | "rating" | "title";
  } = {}
): Promise<Story[]> {
  return (await trpcQuery<Story[]>("stories.list", input)) ?? [];
}

export async function listCategories(): Promise<StoryCategory[]> {
  return (await trpcQuery<StoryCategory[]>("stories.categories")) ?? [];
}

export async function getStory(
  slug: string
): Promise<StoryDetail | undefined> {
  return trpcQuery<StoryDetail>("stories.bySlug", { slug });
}

export async function getCommerceStatus(): Promise<
  CommerceStatus | undefined
> {
  return trpcQuery<CommerceStatus>("commerce.status");
}
