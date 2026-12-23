/**
 * Pure commerce logic shared by client, server and tests. No DB, no
 * network, no secrets — every rule here is unit-testable offline.
 */

export const MAX_PRICE_KOBO = 100_000_000; // ₦1,000,000 ceiling for a book
export const MAX_FREE_PREVIEW_CHAPTERS = 20;

/** Format kobo as naira: 0 -> "Free", 150000 -> "₦1,500", 150050 -> "₦1,500.50". */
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

/**
 * Parse a writer-entered naira amount ("1500", "1,500", "1500.50", 1500)
 * into kobo. Returns null for anything invalid (negative, non-numeric,
 * more than 2 decimal places, above the ceiling). 0 = free book.
 */
export function nairaToKobo(input: string | number): number | null {
  const text = String(input).trim().replace(/,/g, "").replace(/^₦/, "");
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const kobo = Math.round(Number.parseFloat(text) * 100);
  if (!Number.isFinite(kobo) || kobo < 0 || kobo > MAX_PRICE_KOBO) return null;
  return kobo;
}

export function koboToNairaInput(kobo: number | null | undefined): string {
  const value = Math.max(0, Math.floor(kobo ?? 0));
  return value === 0 ? "0" : String(value / 100);
}

export function isPaidBook(priceKobo: number | null | undefined): boolean {
  return (priceKobo ?? 0) > 0;
}

export type ChapterAccessInput = {
  priceKobo: number | null | undefined;
  freePreviewChapters: number | null | undefined;
  /** 0-based position in the chapter list. */
  chapterIndex: number;
  isAuthor: boolean;
  isAdmin: boolean;
  entitled: boolean;
};

/**
 * A chapter's full text is readable when the book is free, the reader is
 * the author / an admin / entitled, or the chapter is within the free
 * preview. Everything else is locked (metadata only, never the body).
 */
export function chapterIsReadable(input: ChapterAccessInput): boolean {
  if (!isPaidBook(input.priceKobo)) return true;
  if (input.isAuthor || input.isAdmin || input.entitled) return true;
  const preview = Math.min(
    MAX_FREE_PREVIEW_CHAPTERS,
    Math.max(0, Math.floor(input.freePreviewChapters ?? 1))
  );
  return input.chapterIndex < preview;
}

export type GatedChapter<T extends { body: string }> = Omit<T, "body"> & {
  body: string | null;
  locked: boolean;
};

/** Strip bodies from locked chapters; keep title/order metadata. */
export function gateChapters<T extends { body: string }>(
  chapters: readonly T[],
  access: Omit<ChapterAccessInput, "chapterIndex">
): Array<GatedChapter<T>> {
  return chapters.map((chapter, index) => {
    const readable = chapterIsReadable({ ...access, chapterIndex: index });
    return {
      ...chapter,
      body: readable ? chapter.body : null,
      locked: !readable,
    };
  });
}

export function canReadFullBook(
  access: Omit<ChapterAccessInput, "chapterIndex">
): boolean {
  return (
    !isPaidBook(access.priceKobo) ||
    access.isAuthor ||
    access.isAdmin ||
    access.entitled
  );
}

export type OrderStatus = "pending" | "paid" | "failed" | "refunded";

export type PaymentEvaluation =
  | { action: "grant" }
  | { action: "already-granted" }
  | { action: "mismatch"; reason: string }
  | { action: "failed" }
  | { action: "pending" };

/**
 * Decide what a verified Paystack transaction means for an order. This is
 * the single gate before an entitlement is granted:
 * - already-paid orders are idempotent no-ops (webhook + verify retries);
 * - amount or currency mismatch NEVER grants;
 * - only a verified "success" for the exact order amount grants.
 */
export function evaluateVerifiedPayment(input: {
  orderStatus: OrderStatus;
  orderAmountKobo: number;
  orderCurrency: string;
  verifiedStatus: string;
  verifiedAmountKobo: number;
  verifiedCurrency: string;
}): PaymentEvaluation {
  if (input.orderStatus === "paid") return { action: "already-granted" };
  if (input.orderStatus === "refunded")
    return { action: "mismatch", reason: "order was refunded" };
  if (input.verifiedStatus !== "success") {
    return input.verifiedStatus === "failed" ||
      input.verifiedStatus === "abandoned"
      ? { action: "failed" }
      : { action: "pending" };
  }
  if (input.verifiedCurrency !== input.orderCurrency)
    return {
      action: "mismatch",
      reason: `currency ${input.verifiedCurrency} != ${input.orderCurrency}`,
    };
  if (input.verifiedAmountKobo !== input.orderAmountKobo)
    return {
      action: "mismatch",
      reason: `amount ${input.verifiedAmountKobo} != ${input.orderAmountKobo}`,
    };
  return { action: "grant" };
}

export type EarningsSummary = {
  paidOrders: number;
  grossKobo: number;
  platformFeeKobo: number;
  writerShareKobo: number;
  feePercent: number;
};

/**
 * Writer earnings from paid orders. Payout itself is manual/future — this
 * is display math only, with the fee percent shown honestly to the writer.
 */
export function summarizeEarnings(
  paidOrders: readonly { amountKobo: number }[],
  feePercent: number
): EarningsSummary {
  const fee = Math.min(100, Math.max(0, feePercent));
  const grossKobo = paidOrders.reduce(
    (sum, order) => sum + Math.max(0, order.amountKobo),
    0
  );
  const platformFeeKobo = Math.round((grossKobo * fee) / 100);
  return {
    paidOrders: paidOrders.length,
    grossKobo,
    platformFeeKobo,
    writerShareKobo: grossKobo - platformFeeKobo,
    feePercent: fee,
  };
}
