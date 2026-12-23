/** Pure product helpers shared by client, server and tests. */

export const STORY_SORTS = ["recent", "rating", "title"] as const;
export type StorySort = (typeof STORY_SORTS)[number];

export function normalizeStorySort(value: unknown): StorySort {
  return value === "rating" || value === "title" ? value : "recent";
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/** Reading-time estimate at ~200 words per minute, minimum 1 minute. */
export function estimateReadMinutes(text: string): number {
  return Math.max(1, Math.ceil(countWords(text) / 200));
}

/** Split a chapter/journal body into paragraphs on blank lines. */
export function splitParagraphs(body: string): string[] {
  return body
    .split(/\n\s*\n/)
    .map(paragraph => paragraph.trim())
    .filter(Boolean);
}

export function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "B";
  return parts
    .slice(0, 2)
    .map(part => part[0]!.toUpperCase())
    .join("");
}

/**
 * Library reading stats from stored progress rows.
 * Finished = progressPercent reached 100 (the reader saves 100% on the
 * last chapter). Reading = started (>0%) but not finished.
 */
export function readingStats(progressPercents: readonly number[]): {
  reading: number;
  finished: number;
} {
  let reading = 0;
  let finished = 0;
  for (const percent of progressPercents) {
    if (percent >= 100) finished += 1;
    else if (percent > 0) reading += 1;
  }
  return { reading, finished };
}

/** Star display for a real average rating: filled stars rounded, 0–5. */
export function filledStars(
  rating: string | number | null | undefined
): number {
  const value = typeof rating === "string" ? Number.parseFloat(rating) : rating;
  if (!value || !Number.isFinite(value)) return 0;
  return Math.min(5, Math.max(0, Math.round(value)));
}
