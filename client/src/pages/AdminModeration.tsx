import { useState } from "react";
import { Check, Loader2, Shield, X } from "lucide-react";
import { formatNaira } from "@shared/commerce";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

export default function AdminModeration() {
  const query = trpc.admin.moderation.useQuery();
  const data = query.data as { comments: any[]; reviews: any[] } | undefined;
  const utils = trpc.useUtils();
  const comment = trpc.admin.moderateComment.useMutation({
    onSuccess: () => {
      void utils.admin.moderation.invalidate();
      toast.success("Comment decision saved");
    },
  });
  const review = trpc.admin.moderateReview.useMutation({
    onSuccess: () => {
      void utils.admin.moderation.invalidate();
      toast.success("Review decision saved");
    },
  });
  const reportsQuery = trpc.admin.reports.useQuery({ status: "open" });
  const ordersQuery = trpc.admin.orders.useQuery({ limit: 50 });
  const [grantUserId, setGrantUserId] = useState("");
  const [grantStoryId, setGrantStoryId] = useState("");
  const setEntitlement = trpc.admin.setEntitlement.useMutation({
    onSuccess: result => {
      toast.success(
        result.granted ? "Book access granted" : "Book access revoked"
      );
      void ordersQuery.refetch();
    },
    onError: error => toast.error(error.message),
  });
  const actionReport = trpc.admin.actionReport.useMutation({
    onSuccess: (_, input) => {
      void utils.admin.reports.invalidate();
      void utils.admin.moderation.invalidate();
      toast.success(
        input.action === "hide"
          ? "Content hidden and report closed"
          : input.action === "dismiss"
            ? "Report dismissed"
            : "Report resolved"
      );
    },
    onError: error => toast.error(error.message),
  });
  if (query.isLoading)
    return (
      <div className="min-h-screen grid place-items-center">
        <Loader2 className="animate-spin" /> Loading moderation queue…
      </div>
    );
  if (query.error)
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center">
        <Shield size={30} />
        <p className="mt-3">Administrator access is required.</p>
      </div>
    );
  return (
    <main className="min-h-screen bg-background px-4 py-8 md:px-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <header>
          <p className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
            <Shield size={14} /> Community safety
          </p>
          <h1 className="mt-3 text-4xl font-serif">Review moderation</h1>
          <p className="mt-2 text-muted-foreground">
            Approve thoughtful reader responses and keep unsafe content out of
            the public reading room.
          </p>
        </header>
        <section className="space-y-4">
          <h2 className="text-2xl font-serif">Open reports</h2>
          {reportsQuery.isLoading && (
            <p className="rounded-xl border p-6 text-muted-foreground">
              Loading reports…
            </p>
          )}
          {!reportsQuery.isLoading && !reportsQuery.data?.length && (
            <p className="rounded-xl border p-6 text-muted-foreground">
              No open reports. The community is at peace.
            </p>
          )}
          {reportsQuery.data?.map(report => (
            <article className="rounded-xl border bg-card p-5" key={report.id}>
              <p className="text-sm text-muted-foreground">
                {report.targetType} #{report.targetId} · {report.reason} ·
                reported by {report.reporter.name ?? "Reader"}
                {report.reporter.email
                  ? ` (${report.reporter.email})`
                  : ""} · {new Date(report.createdAt).toLocaleDateString()}
              </p>
              {report.targetSummary && (
                <blockquote className="mt-3 border-l-4 pl-4 leading-7">
                  {report.targetSummary}
                </blockquote>
              )}
              {report.note && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Reporter note: {report.note}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  className="button button-primary"
                  disabled={actionReport.isPending}
                  onClick={() =>
                    actionReport.mutate({ id: report.id, action: "hide" })
                  }
                >
                  <X size={15} /> Hide content
                </button>
                <button
                  className="button button-outline"
                  disabled={actionReport.isPending}
                  onClick={() =>
                    actionReport.mutate({ id: report.id, action: "resolve" })
                  }
                >
                  <Check size={15} /> Resolve (keep content)
                </button>
                <button
                  className="button button-outline"
                  disabled={actionReport.isPending}
                  onClick={() =>
                    actionReport.mutate({ id: report.id, action: "dismiss" })
                  }
                >
                  Dismiss
                </button>
              </div>
            </article>
          ))}
        </section>
        <section className="space-y-4">
          <h2 className="text-2xl font-serif">Pending comments</h2>
          {!data?.comments.length && (
            <p className="rounded-xl border p-6 text-muted-foreground">
              No pending comments.
            </p>
          )}
          {data?.comments.map(row => (
            <article
              className="rounded-xl border bg-card p-5"
              key={row.comment.id}
            >
              <p className="text-sm text-muted-foreground">
                {row.user.name ?? "Reader"} ·{" "}
                {new Date(row.comment.createdAt).toLocaleDateString()}
              </p>
              <p className="mt-3 leading-7">{row.comment.body}</p>
              <div className="mt-4 flex gap-2">
                <button
                  className="button button-primary"
                  onClick={() =>
                    comment.mutate({ id: row.comment.id, status: "visible" })
                  }
                >
                  <Check size={15} /> Approve
                </button>
                <button
                  className="button button-outline"
                  onClick={() =>
                    comment.mutate({ id: row.comment.id, status: "hidden" })
                  }
                >
                  <X size={15} /> Hide
                </button>
              </div>
            </article>
          ))}
        </section>
        <section className="space-y-4">
          <h2 className="text-2xl font-serif">Pending reviews</h2>
          {!data?.reviews.length && (
            <p className="rounded-xl border p-6 text-muted-foreground">
              No pending reviews.
            </p>
          )}
          {data?.reviews.map(row => (
            <article
              className="rounded-xl border bg-card p-5"
              key={row.review.id}
            >
              <p className="text-sm text-muted-foreground">
                {row.user.name ?? "Reader"} · {row.review.rating}/5 ·{" "}
                {new Date(row.review.createdAt).toLocaleDateString()}
              </p>
              <p className="mt-3 leading-7">{row.review.body}</p>
              <div className="mt-4 flex gap-2">
                <button
                  className="button button-primary"
                  onClick={() =>
                    review.mutate({ id: row.review.id, status: "visible" })
                  }
                >
                  <Check size={15} /> Approve
                </button>
                <button
                  className="button button-outline"
                  onClick={() =>
                    review.mutate({ id: row.review.id, status: "hidden" })
                  }
                >
                  <X size={15} /> Hide
                </button>
                <button
                  className="button button-outline"
                  onClick={() =>
                    review.mutate({ id: row.review.id, status: "flagged" })
                  }
                >
                  Flag
                </button>
              </div>
            </article>
          ))}
        </section>

        <section className="space-y-4">
          <h2 className="text-2xl font-serif">Orders</h2>
          {!ordersQuery.data?.length && (
            <p className="rounded-xl border p-6 text-muted-foreground">
              No orders yet. Orders appear here once payments are enabled
              and a reader starts checkout.
            </p>
          )}
          {ordersQuery.data?.map(row => (
            <article
              className="rounded-xl border bg-card p-5"
              key={row.order.id}
            >
              <p className="text-sm">
                <strong>{row.story.title}</strong> ·{" "}
                {formatNaira(row.order.amountKobo)} ·{" "}
                <span className="capitalize">{row.order.status}</span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Buyer: {row.buyer.name ?? "Reader"} ({row.buyer.email ?? "no email"})
                · {new Date(row.order.createdAt).toLocaleString()} ·
                Reference: {row.order.paystackReference}
              </p>
            </article>
          ))}
          <div className="rounded-xl border bg-card p-5 space-y-3">
            <h3 className="font-serif text-lg">Grant or revoke book access</h3>
            <p className="text-sm text-muted-foreground">
              For support and complimentary copies. Every change is written
              to the moderation audit log.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                className="rounded-lg border bg-background p-2"
                value={grantUserId}
                onChange={e => setGrantUserId(e.target.value)}
                inputMode="numeric"
                aria-label="User ID"
                placeholder="User ID"
              />
              <input
                className="rounded-lg border bg-background p-2"
                value={grantStoryId}
                onChange={e => setGrantStoryId(e.target.value)}
                inputMode="numeric"
                aria-label="Book ID"
                placeholder="Book ID"
              />
              <button
                className="button button-primary"
                disabled={setEntitlement.isPending}
                onClick={() =>
                  setEntitlement.mutate({
                    userId: Number(grantUserId),
                    storyId: Number(grantStoryId),
                    grant: true,
                  })
                }
              >
                Grant access
              </button>
              <button
                className="button button-outline"
                disabled={setEntitlement.isPending}
                onClick={() =>
                  setEntitlement.mutate({
                    userId: Number(grantUserId),
                    storyId: Number(grantStoryId),
                    grant: false,
                  })
                }
              >
                Revoke access
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
