import type { Express } from "express";
import { isPublicStorageKey } from "../safety";
import { ENV } from "./env";
import { storageRateLimit } from "./security";

/**
 * Public storage proxy. ONLY book covers (blossom-covers/<userId>/<file>)
 * are readable anonymously; every other key is a plain 404 so the proxy
 * cannot be used to mint signed URLs for private objects or to probe
 * which keys exist. Rate-limited per client IP.
 */
export function registerStorageProxy(app: Express) {
  app.get("/manus-storage/*", storageRateLimit, async (req, res) => {
    const rawKey = (req.params as Record<string, string>)[0];
    let key = rawKey ?? "";
    try {
      key = decodeURIComponent(key);
    } catch {
      res.status(404).send("Not found");
      return;
    }
    if (!isPublicStorageKey(key)) {
      res.status(404).send("Not found");
      return;
    }

    if (!ENV.forgeApiUrl || !ENV.forgeApiKey) {
      res.status(500).send("Storage proxy not configured");
      return;
    }

    try {
      const forgeUrl = new URL(
        "v1/storage/presign/get",
        ENV.forgeApiUrl.replace(/\/+$/, "") + "/"
      );
      forgeUrl.searchParams.set("path", key);

      const forgeResp = await fetch(forgeUrl, {
        headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
      });

      if (!forgeResp.ok) {
        const body = await forgeResp.text().catch(() => "");
        console.error(
          `[StorageProxy] forge error: ${forgeResp.status} ${body}`
        );
        res.status(502).send("Storage backend error");
        return;
      }

      const { url } = (await forgeResp.json()) as { url: string };
      if (!url) {
        res.status(502).send("Empty signed URL from backend");
        return;
      }

      res.set("Cache-Control", "no-store");
      res.set("X-Content-Type-Options", "nosniff");
      res.redirect(307, url);
    } catch (err) {
      console.error("[StorageProxy] failed:", err);
      res.status(502).send("Storage proxy error");
    }
  });
}
