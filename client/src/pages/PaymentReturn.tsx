import { useEffect, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import { CheckCircle2, Clock3, XCircle } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";

type Outcome =
  | "checking"
  | "paid"
  | "already-paid"
  | "pending"
  | "failed"
  | "mismatch"
  | "error";

/**
 * Paystack return page. The redirect alone proves nothing: this page asks
 * the server to verify the transaction with Paystack, and only the
 * server's answer decides what is shown. Pending payments are polled a
 * few times because confirmation can lag the redirect.
 */
export default function PaymentReturnPage() {
  const search = useSearch();
  const reference = new URLSearchParams(search).get("reference") ?? "";
  const { isAuthenticated, loading } = useAuth();
  const [outcome, setOutcome] = useState<Outcome>("checking");
  const [message, setMessage] = useState("");
  const attempts = useRef(0);
  const verify = trpc.commerce.verify.useMutation();
  const utils = trpc.useUtils();

  useEffect(() => {
    if (loading || !isAuthenticated || !reference) return;
    let cancelled = false;
    const run = async () => {
      attempts.current += 1;
      try {
        const result = await verify.mutateAsync({ reference });
        if (cancelled) return;
        if (result.outcome === "paid" || result.outcome === "already-paid") {
          setOutcome(result.outcome);
          void utils.commerce.myBooks.invalidate();
          void utils.stories.bySlug.invalidate();
        } else if (result.outcome === "pending" && attempts.current < 5) {
          setOutcome("pending");
          setTimeout(() => void run(), 3000);
        } else if (result.outcome === "pending") {
          setOutcome("pending");
          setMessage(
            "Paystack has not confirmed this payment yet. If you were charged, it should appear in your library shortly — do not pay again."
          );
        } else {
          setOutcome(
            result.outcome === "mismatch" ? "mismatch" : "failed"
          );
        }
      } catch (error) {
        if (cancelled) return;
        setOutcome("error");
        setMessage(
          error instanceof Error
            ? error.message
            : "We could not verify this payment."
        );
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, isAuthenticated, reference]);

  return (
    <main className="container page-main">
      <div className="empty-state" role="status">
        {outcome === "paid" || outcome === "already-paid" ? (
          <>
            <CheckCircle2 size={32} />
            <h1>Payment confirmed</h1>
            <p>
              Thank you — the full book is now in your library and every
              chapter is unlocked.
            </p>
            <Link href="/library" className="button button-primary">
              Go to my library
            </Link>
          </>
        ) : outcome === "checking" || outcome === "pending" ? (
          <>
            <Clock3 size={32} />
            <h1>
              {outcome === "checking"
                ? "Confirming your payment…"
                : "Payment still confirming…"}
            </h1>
            <p>
              {message ||
                "We are verifying this payment with Paystack. Please keep this page open for a moment."}
            </p>
            <Link href="/library" className="button button-outline">
              Check my library
            </Link>
          </>
        ) : !isAuthenticated && !loading ? (
          <>
            <Clock3 size={32} />
            <h1>Sign in to confirm your payment</h1>
            <p>
              Your payment reference is saved in this link. Sign in with the
              account you bought with and we will verify it.
            </p>
            <button
              className="button button-primary"
              onClick={() => startLogin()}
            >
              Sign in
            </button>
          </>
        ) : (
          <>
            <XCircle size={32} />
            <h1>
              {outcome === "mismatch"
                ? "Payment needs a manual check"
                : "Payment was not completed"}
            </h1>
            <p>
              {message ||
                (outcome === "mismatch"
                  ? "The amount Paystack confirmed does not match this order, so the book was not unlocked automatically. Please contact Blossom support with your payment reference."
                  : "Paystack did not confirm a successful payment, so nothing was unlocked and you should not have been charged. You can try buying the book again.")}
            </p>
            {reference ? <p>Reference: {reference}</p> : null}
            <Link href="/discover" className="button button-primary">
              Back to discover
            </Link>
          </>
        )}
      </div>
    </main>
  );
}
