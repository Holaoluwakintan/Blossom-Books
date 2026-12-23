import express, { type Express } from "express";
import { TRPCError } from "@trpc/server";
import { sdk } from "./_core/sdk";
import { RateLimiter, getRequestKey } from "./_core/security";
import { paystackConfig, verifyWebhookSignature } from "./paystack";
import { applyVerifiedPayment, getBookDownload } from "./db";

const downloadLimiter = new RateLimiter({ windowMs: 3_600_000, max: 30 });
const webhookLimiter = new RateLimiter({ windowMs: 60_000, max: 120 });

/**
 * Non-tRPC commerce endpoints. Registered BEFORE the JSON body parsers:
 * the Paystack webhook signature is computed over the raw body, so this
 * route must receive it unparsed.
 */
export function registerCommerceRoutes(app: Express) {
  app.post(
    "/api/paystack/webhook",
    express.raw({ type: "*/*", limit: "256kb" }),
    async (req, res) => {
      if (!webhookLimiter.check(getRequestKey(req)).allowed) {
        res.status(429).json({ error: "Too many requests" });
        return;
      }
      const config = paystackConfig();
      if (!config) {
        // Payments disabled: never pretend to process a payment event.
        res.status(503).json({ error: "Payments are not enabled yet" });
        return;
      }
      const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
      const signature = req.headers["x-paystack-signature"];
      if (
        !verifyWebhookSignature(
          rawBody,
          Array.isArray(signature) ? signature[0] : signature,
          config.secretKey
        )
      ) {
        res.status(401).json({ error: "Invalid signature" });
        return;
      }
      let event: {
        event?: string;
        data?: {
          status?: string;
          amount?: number;
          currency?: string;
          reference?: string;
        };
      };
      try {
        event = JSON.parse(rawBody.toString("utf8"));
      } catch {
        res.status(400).json({ error: "Invalid JSON" });
        return;
      }
      if (event.event === "charge.success" && event.data?.reference) {
        try {
          const result = await applyVerifiedPayment({
            status: event.data.status ?? "success",
            amountKobo: Number(event.data.amount ?? 0),
            currency: event.data.currency ?? "",
            reference: event.data.reference,
          });
          console.log(
            `[Commerce] Webhook ${event.data.reference}: ${result.outcome}`
          );
        } catch (error) {
          // Acknowledge anyway to stop Paystack retries; the return-page
          // verify path and admin orders view are the reconciliation net.
          console.error("[Commerce] Webhook handling failed:", error);
        }
      }
      res.status(200).json({ received: true });
    }
  );

  app.get("/api/download/:slug", async (req, res) => {
    let user;
    try {
      user = await sdk.authenticateRequest(req);
    } catch {
      res.status(401).json({ error: "Sign in to download this book" });
      return;
    }
    if (!downloadLimiter.check(`${getRequestKey(req)}:${user.id}`).allowed) {
      res
        .status(429)
        .json({ error: "Download limit reached. Please try again later." });
      return;
    }
    try {
      const slug = String(req.params.slug ?? "").slice(0, 180);
      const download = await getBookDownload(slug, user);
      if (!download) {
        res.status(404).json({ error: "Book not found" });
        return;
      }
      const filename = `${download.story.slug}.txt`;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`
      );
      res.setHeader("Cache-Control", "private, no-store");
      res.send(download.text);
    } catch (error) {
      if (error instanceof TRPCError && error.code === "FORBIDDEN") {
        res.status(403).json({ error: error.message });
        return;
      }
      console.error("[Commerce] Download failed:", error);
      res.status(500).json({ error: "Could not prepare the download" });
    }
  });
}
