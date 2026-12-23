import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Story } from "./api";

/**
 * On-device library + reading progress (AsyncStorage, already a project
 * dependency). This is deliberately LOCAL ONLY: there is no mobile
 * sign-in yet, so nothing here syncs to a Blossom account. The UI says
 * so plainly. When mobile auth lands, these records are the seed for a
 * one-time merge into the account library/progress — they are keyed by
 * story slug, which is stable across web and mobile.
 */

const SAVED_KEY = "blossom.savedBooks.v1";
const PROGRESS_KEY = "blossom.readingProgress.v1";
const FONT_SIZE_KEY = "blossom.readerFontSize.v1";

export type SavedBook = {
  slug: string;
  title: string;
  authorName: string;
  category: string;
  coverUrl: string | null;
  priceKobo: number;
  savedAt: number;
};

export type ReadingProgress = {
  slug: string;
  title: string;
  /** 0-based index into the story's chapter list. */
  chapterIndex: number;
  chapterNumber: number;
  chapterTitle: string;
  totalChapters: number;
  updatedAt: number;
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Local persistence is best-effort; a failed write must not crash
    // reading. The next save/progress update retries naturally.
  }
}

export async function listSavedBooks(): Promise<SavedBook[]> {
  const books = await readJson<SavedBook[]>(SAVED_KEY, []);
  return Array.isArray(books)
    ? [...books].sort((a, b) => b.savedAt - a.savedAt)
    : [];
}

export async function isBookSaved(slug: string): Promise<boolean> {
  const books = await listSavedBooks();
  return books.some(book => book.slug === slug);
}

/** Toggle a book in the local library. Returns the new saved state. */
export async function toggleSavedBook(story: Story): Promise<boolean> {
  const books = await listSavedBooks();
  const existing = books.find(book => book.slug === story.slug);
  if (existing) {
    await writeJson(
      SAVED_KEY,
      books.filter(book => book.slug !== story.slug)
    );
    return false;
  }
  const saved: SavedBook = {
    slug: story.slug,
    title: story.title,
    authorName: story.authorName,
    category: story.category,
    coverUrl: story.coverUrl,
    priceKobo: story.priceKobo ?? 0,
    savedAt: Date.now(),
  };
  await writeJson(SAVED_KEY, [saved, ...books]);
  return true;
}

export async function removeSavedBook(slug: string): Promise<void> {
  const books = await listSavedBooks();
  await writeJson(
    SAVED_KEY,
    books.filter(book => book.slug !== slug)
  );
}

export async function listProgress(): Promise<ReadingProgress[]> {
  const rows = await readJson<ReadingProgress[]>(PROGRESS_KEY, []);
  return Array.isArray(rows)
    ? [...rows].sort((a, b) => b.updatedAt - a.updatedAt)
    : [];
}

export async function getProgress(
  slug: string
): Promise<ReadingProgress | undefined> {
  const rows = await listProgress();
  return rows.find(row => row.slug === slug);
}

export async function saveProgress(
  progress: Omit<ReadingProgress, "updatedAt">
): Promise<void> {
  const rows = await listProgress();
  const next = [
    { ...progress, updatedAt: Date.now() },
    ...rows.filter(row => row.slug !== progress.slug),
  ];
  await writeJson(PROGRESS_KEY, next);
}

export const READER_FONT_SIZES = [16, 18, 20, 22] as const;
export const DEFAULT_READER_FONT_SIZE = 18;

export async function getReaderFontSize(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(FONT_SIZE_KEY);
    const value = raw ? Number.parseInt(raw, 10) : NaN;
    return (READER_FONT_SIZES as readonly number[]).includes(value)
      ? value
      : DEFAULT_READER_FONT_SIZE;
  } catch {
    return DEFAULT_READER_FONT_SIZE;
  }
}

export async function setReaderFontSize(size: number): Promise<void> {
  try {
    await AsyncStorage.setItem(FONT_SIZE_KEY, String(size));
  } catch {
    // Best-effort, as above.
  }
}
