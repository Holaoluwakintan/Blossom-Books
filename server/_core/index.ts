import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { registerStorageProxy } from "./storageProxy";
import { registerCommerceRoutes } from "../commerceRoutes";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { ENV, validateRuntimeConfig } from "./env";
import { apiRateLimit, securityHeaders } from "./security";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

async function startServer() {
  validateRuntimeConfig();
  const app = express();
  const server = createServer(app);
  app.disable("x-powered-by");
  // Only trust X-Forwarded-* from the configured number of proxy hops
  // (TRUST_PROXY env, default 0 = trust nothing).
  app.set("trust proxy", ENV.trustProxyHops);
  app.use(securityHeaders);
  // Paystack webhook (raw body for signature check) + book download must be
  // registered before the JSON body parsers below.
  registerCommerceRoutes(app);
  // Per-route body limits: 1mb JSON by default. Only the cover upload
  // (<=5MB image, ~6.7MB base64) gets 7mb, and book saving (up to
  // 100 chapters x 30k chars) gets 4mb.
  const jsonDefault = express.json({ limit: "1mb" });
  const jsonCover = express.json({ limit: "7mb" });
  const jsonBook = express.json({ limit: "4mb" });
  app.use((req, res, next) => {
    if (req.path.includes("uploads.cover")) return jsonCover(req, res, next);
    if (req.path.includes("writer.saveBook")) return jsonBook(req, res, next);
    return jsonDefault(req, res, next);
  });
  app.use(express.urlencoded({ limit: "100kb", extended: true }));
  registerStorageProxy(app);
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    apiRateLimit,
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}

startServer().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
