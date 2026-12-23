import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from "@shared/const";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import type { TrpcContext } from "./context";
import { RateLimiter } from "./security";

/**
 * Mask internal errors before they reach clients: raw SQL/driver/storage
 * error text must never leak schema or infrastructure detail. Typed
 * TRPCError messages (validation, not-found, user-facing failures raised
 * deliberately by the data layer) pass through unchanged.
 */
export function maskErrorMessage(code: string, message: string): string {
  if (code === "INTERNAL_SERVER_ERROR")
    return "Something went wrong on our side. Please try again shortly.";
  return message;
}

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    return {
      ...shape,
      message: maskErrorMessage(error.code, shape.message),
      data: {
        ...shape.data,
        stack: undefined,
      },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
    },
  });
});

export const protectedProcedure = t.procedure.use(requireUser);

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== "admin") {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    return next({
      ctx: {
        ...ctx,
        user: ctx.user,
      },
    });
  })
);

const actionLimiters = new Map<string, RateLimiter>();

/**
 * Per-user, per-action rate limit (reports, uploads, follows, journals…),
 * layered on top of the per-IP API limiter. Keyed by authenticated user id
 * so rotating IPs does not help, and one user's spam does not block others.
 */
export function rateLimited(action: string, max: number, windowMs: number) {
  let limiter = actionLimiters.get(action);
  if (!limiter) {
    limiter = new RateLimiter({ windowMs, max });
    actionLimiters.set(action, limiter);
  }
  return t.middleware(async opts => {
    const userId = opts.ctx.user?.id;
    if (userId !== undefined) {
      const result = limiter.check(`${action}:${userId}`);
      if (!result.allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message:
            "You are doing that too often. Please wait a little and try again.",
        });
      }
    }
    return opts.next();
  });
}
