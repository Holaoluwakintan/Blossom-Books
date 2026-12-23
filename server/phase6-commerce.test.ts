import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  chapterIsReadable,
  evaluateVerifiedPayment,
  formatNaira,
  gateChapters,
  koboToNairaInput,
  nairaToKobo,
  summarizeEarnings,
} from "../shared/commerce";
import {
  paystackConfig,
  paymentsConfigured,
  verifyWebhookSignature,
} from "./paystack";
import { commerceStatus } from "./db";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

const SECRET = "sk_test_dummy_secret_for_unit_tests";

function sign(body: string, secret = SECRET) {
  return createHmac("sha512", secret).update(body).digest("hex");
}

describe("webhook signature verification", () => {
  const body = JSON.stringify({
    event: "charge.success",
    data: { reference: "bb_test", amount: 150000, currency: "NGN" },
  });
  it("accepts a valid HMAC-SHA512 signature", () => {
    expect(verifyWebhookSignature(body, sign(body), SECRET)).toBe(true);
    expect(
      verifyWebhookSignature(Buffer.from(body), sign(body), SECRET)
    ).toBe(true);
  });
  it("rejects tampered body, wrong secret, and missing signature", () => {
    expect(verifyWebhookSignature(body + " ", sign(body), SECRET)).toBe(false);
    expect(verifyWebhookSignature(body, sign(body, "other"), SECRET)).toBe(
      false
    );
    expect(verifyWebhookSignature(body, undefined, SECRET)).toBe(false);
    expect(verifyWebhookSignature(body, "", SECRET)).toBe(false);
    expect(verifyWebhookSignature(body, "deadbeef", SECRET)).toBe(false);
  });
});

describe("payment evaluation: grant gate", () => {
  const base = {
    orderStatus: "pending" as const,
    orderAmountKobo: 150000,
    orderCurrency: "NGN",
    verifiedStatus: "success",
    verifiedAmountKobo: 150000,
    verifiedCurrency: "NGN",
  };
  it("grants only on exact success", () => {
    expect(evaluateVerifiedPayment(base)).toEqual({ action: "grant" });
  });
  it("amount mismatch never grants", () => {
    expect(
      evaluateVerifiedPayment({ ...base, verifiedAmountKobo: 100 })
    ).toMatchObject({ action: "mismatch" });
    expect(
      evaluateVerifiedPayment({ ...base, verifiedAmountKobo: 150001 })
    ).toMatchObject({ action: "mismatch" });
  });
  it("currency mismatch never grants", () => {
    expect(
      evaluateVerifiedPayment({ ...base, verifiedCurrency: "USD" })
    ).toMatchObject({ action: "mismatch" });
  });
  it("is idempotent for already-paid orders (webhook + verify retries)", () => {
    expect(
      evaluateVerifiedPayment({ ...base, orderStatus: "paid" })
    ).toEqual({ action: "already-granted" });
    // Even a mismatched retry against a paid order changes nothing.
    expect(
      evaluateVerifiedPayment({
        ...base,
        orderStatus: "paid",
        verifiedAmountKobo: 1,
      })
    ).toEqual({ action: "already-granted" });
  });
  it("failed/abandoned mark failed; other states stay pending", () => {
    expect(
      evaluateVerifiedPayment({ ...base, verifiedStatus: "failed" })
    ).toEqual({ action: "failed" });
    expect(
      evaluateVerifiedPayment({ ...base, verifiedStatus: "abandoned" })
    ).toEqual({ action: "failed" });
    expect(
      evaluateVerifiedPayment({ ...base, verifiedStatus: "processing" })
    ).toEqual({ action: "pending" });
  });
  it("refunded orders never re-grant", () => {
    expect(
      evaluateVerifiedPayment({ ...base, orderStatus: "refunded" })
    ).toMatchObject({ action: "mismatch" });
  });
});

describe("chapter gating", () => {
  const paid = {
    priceKobo: 150000,
    freePreviewChapters: 2,
    isAuthor: false,
    isAdmin: false,
    entitled: false,
  };
  it("free books are fully readable by anyone", () => {
    expect(
      chapterIsReadable({ ...paid, priceKobo: 0, chapterIndex: 99 })
    ).toBe(true);
  });
  it("paid books: preview open, rest locked for non-buyers", () => {
    expect(chapterIsReadable({ ...paid, chapterIndex: 0 })).toBe(true);
    expect(chapterIsReadable({ ...paid, chapterIndex: 1 })).toBe(true);
    expect(chapterIsReadable({ ...paid, chapterIndex: 2 })).toBe(false);
  });
  it("author, admin and entitled readers read everything", () => {
    expect(
      chapterIsReadable({ ...paid, chapterIndex: 9, isAuthor: true })
    ).toBe(true);
    expect(
      chapterIsReadable({ ...paid, chapterIndex: 9, isAdmin: true })
    ).toBe(true);
    expect(
      chapterIsReadable({ ...paid, chapterIndex: 9, entitled: true })
    ).toBe(true);
  });
  it("gateChapters strips locked bodies, keeps metadata", () => {
    const chapters = [
      { id: 1, title: "One", body: "secret one" },
      { id: 2, title: "Two", body: "secret two" },
      { id: 3, title: "Three", body: "secret three" },
    ];
    const gated = gateChapters(chapters, paid);
    expect(gated[0]).toMatchObject({ body: "secret one", locked: false });
    expect(gated[2]).toMatchObject({ title: "Three", body: null, locked: true });
    expect(JSON.stringify(gated)).not.toContain("secret three");
  });
});

describe("price formatting / kobo conversion", () => {
  it("formats naira from kobo", () => {
    expect(formatNaira(0)).toBe("Free");
    expect(formatNaira(null)).toBe("Free");
    expect(formatNaira(100)).toBe("₦1");
    expect(formatNaira(150000)).toBe("₦1,500");
    expect(formatNaira(150050)).toBe("₦1,500.50");
    expect(formatNaira(123456789)).toBe("₦1,234,567.89");
  });
  it("parses writer naira input into kobo, rejecting junk", () => {
    expect(nairaToKobo("0")).toBe(0);
    expect(nairaToKobo("1500")).toBe(150000);
    expect(nairaToKobo("1,500.50")).toBe(150050);
    expect(nairaToKobo(2000)).toBe(200000);
    expect(nairaToKobo("-5")).toBeNull();
    expect(nairaToKobo("abc")).toBeNull();
    expect(nairaToKobo("1.234")).toBeNull();
    expect(nairaToKobo("99999999")).toBeNull(); // above ceiling
    expect(koboToNairaInput(150050)).toBe("1500.5");
    expect(koboToNairaInput(0)).toBe("0");
  });
  it("earnings split honours the fee percent", () => {
    expect(
      summarizeEarnings([{ amountKobo: 100000 }, { amountKobo: 50000 }], 10)
    ).toEqual({
      paidOrders: 2,
      grossKobo: 150000,
      platformFeeKobo: 15000,
      writerShareKobo: 135000,
      feePercent: 10,
    });
    expect(summarizeEarnings([], 0).writerShareKobo).toBe(0);
  });
});

describe("disabled when no Paystack keys", () => {
  it("config is null without both keys", () => {
    expect(paystackConfig({})).toBeNull();
    expect(paystackConfig({ PAYSTACK_SECRET_KEY: "sk" })).toBeNull();
    expect(paystackConfig({ PAYSTACK_PUBLIC_KEY: "pk" })).toBeNull();
    expect(paymentsConfigured({})).toBe(false);
    expect(
      paystackConfig({
        PAYSTACK_SECRET_KEY: "sk",
        PAYSTACK_PUBLIC_KEY: "pk",
      })?.publicKey
    ).toBe("pk");
  });
  it("commerce.status reports disabled and never leaks a secret", () => {
    const status = commerceStatus();
    // Test env has no Paystack keys.
    expect(status.configured).toBe(false);
    expect(status.publicKey).toBeNull();
    expect(JSON.stringify(status)).not.toContain("sk_");
  });
  it("initialize is rejected with honest copy when disabled", async () => {
    const caller = appRouter.createCaller({
      user: {
        id: 1,
        email: "reader@example.com",
        role: "user",
      } as TrpcContext["user"],
      req: { headers: {} } as TrpcContext["req"],
      res: {} as TrpcContext["res"],
    });
    await expect(
      caller.commerce.initialize({ storyId: 1 })
    ).rejects.toThrow(/Payments are not enabled yet/);
    await expect(
      caller.commerce.verify({ reference: "bb_nope" })
    ).rejects.toThrow(/Payments are not enabled yet/);
  });
});
