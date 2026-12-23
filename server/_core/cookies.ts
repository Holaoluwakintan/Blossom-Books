import type { CookieOptions, Request } from "express";
import { ENV } from "./env";

function isSecureRequest(req: Request) {
  if (req.protocol === "https") return true;
  // Only trust X-Forwarded-Proto when a trusted proxy is configured;
  // otherwise a direct client could spoof it.
  if (ENV.trustProxyHops === 0) return false;
  const forwardedProto = req.headers["x-forwarded-proto"];
  if (!forwardedProto) return false;
  const protoList = Array.isArray(forwardedProto)
    ? forwardedProto
    : forwardedProto.split(",");
  return protoList.some(proto => proto.trim().toLowerCase() === "https");
}

export function getSessionCookieOptions(
  req: Request
): Pick<CookieOptions, "domain" | "httpOnly" | "path" | "sameSite" | "secure"> {
  return {
    httpOnly: true,
    path: "/",
    // Lax (not None): the app is same-origin, so cross-site cookie sending
    // is not needed and Lax keeps CSRF defence-in-depth.
    sameSite: "lax",
    // Secure is forced in production regardless of proxy headers.
    secure: ENV.isProduction || isSecureRequest(req),
  };
}
