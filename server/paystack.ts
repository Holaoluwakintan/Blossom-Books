import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Paystack integration, env-gated. With no keys configured every entry
 * point reports "not configured" and nothing is ever faked as paid.
 * Keys are read per-call (not cached at import) so tests and key rotation
 * behave predictably. The secret key never leaves the server; the public
 * key is client-safe and surfaced via commerce.status.
 */

export type PaystackConfig = {
  secretKey: string;
  publicKey: string;
  appBaseUrl: string;
  platformFeePercent: number;
};

export function paystackConfig(
  env: NodeJS.ProcessEnv = process.env
): PaystackConfig | null {
  const secretKey = env.PAYSTACK_SECRET_KEY?.trim();
  const publicKey = env.PAYSTACK_PUBLIC_KEY?.trim();
  if (!secretKey || !publicKey) return null;
  const fee = Number.parseFloat(env.PLATFORM_FEE_PERCENT ?? "0");
  return {
    secretKey,
    publicKey,
    appBaseUrl: (env.APP_BASE_URL ?? "http://localhost:3000").replace(
      /\/+$/,
      ""
    ),
    platformFeePercent: Number.isFinite(fee)
      ? Math.min(100, Math.max(0, fee))
      : 0,
  };
}

export function paymentsConfigured(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return paystackConfig(env) !== null;
}

export function platformFeePercent(
  env: NodeJS.ProcessEnv = process.env
): number {
  const fee = Number.parseFloat(env.PLATFORM_FEE_PERCENT ?? "0");
  return Number.isFinite(fee) ? Math.min(100, Math.max(0, fee)) : 0;
}

/** Server-generated, unguessable transaction reference. */
export function generateReference(): string {
  return `bb_${Date.now().toString(36)}_${randomBytes(12).toString("hex")}`;
}

/**
 * Paystack webhook signature: hex HMAC-SHA512 of the raw request body,
 * keyed with the secret key, sent as `x-paystack-signature`. There is no
 * separate webhook secret. Constant-time comparison.
 */
export function verifyWebhookSignature(
  rawBody: Buffer | string,
  signature: string | undefined | null,
  secretKey: string
): boolean {
  if (!signature || !secretKey) return false;
  const expected = createHmac("sha512", secretKey)
    .update(rawBody)
    .digest("hex");
  const provided = signature.trim().toLowerCase();
  if (provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}

const PAYSTACK_API = "https://api.paystack.co";

export type InitializeResult = {
  authorizationUrl: string;
  reference: string;
};

/**
 * Initialize a transaction. Amount/currency/reference are decided by the
 * server (amount copied from the DB price); the client only receives the
 * hosted-checkout URL to redirect to.
 */
export async function initializeTransaction(input: {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}): Promise<InitializeResult> {
  const config = paystackConfig();
  if (!config) throw new Error("Payments are not enabled yet");
  const response = await fetch(`${PAYSTACK_API}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountKobo,
      currency: "NGN",
      reference: input.reference,
      callback_url: input.callbackUrl,
      metadata: input.metadata ?? {},
    }),
  });
  const payload = (await response.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: { authorization_url?: string; reference?: string };
  } | null;
  if (!response.ok || !payload?.status || !payload.data?.authorization_url) {
    throw new Error(
      `Paystack initialize failed: ${payload?.message ?? response.status}`
    );
  }
  return {
    authorizationUrl: payload.data.authorization_url,
    reference: payload.data.reference ?? input.reference,
  };
}

export type VerifiedTransaction = {
  status: string;
  amountKobo: number;
  currency: string;
  reference: string;
};

/** Verify a transaction server-to-server; never trust the redirect alone. */
export async function verifyTransaction(
  reference: string
): Promise<VerifiedTransaction> {
  const config = paystackConfig();
  if (!config) throw new Error("Payments are not enabled yet");
  const response = await fetch(
    `${PAYSTACK_API}/transaction/verify/${encodeURIComponent(reference)}`,
    { headers: { Authorization: `Bearer ${config.secretKey}` } }
  );
  const payload = (await response.json().catch(() => null)) as {
    status?: boolean;
    message?: string;
    data?: {
      status?: string;
      amount?: number;
      currency?: string;
      reference?: string;
    };
  } | null;
  if (!response.ok || !payload?.status || !payload.data) {
    throw new Error(
      `Paystack verify failed: ${payload?.message ?? response.status}`
    );
  }
  return {
    status: payload.data.status ?? "unknown",
    amountKobo: Number(payload.data.amount ?? 0),
    currency: payload.data.currency ?? "",
    reference: payload.data.reference ?? reference,
  };
}
