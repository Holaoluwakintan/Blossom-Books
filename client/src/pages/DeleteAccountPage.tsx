import { ArrowLeft, CheckCircle2, ShieldAlert } from "lucide-react";
import { Link } from "wouter";
import { AppShell } from "./Home";

export default function DeleteAccountPage() {
  return (
    <AppShell>
      <main className="container page-main profile-gate">
        <Link href="/profile" className="back-link">
          <ArrowLeft size={16} /> Back to profile
        </Link>
        <div
          className="profile-panel"
          style={{ maxWidth: 720, margin: "28px auto 0", padding: 32 }}
        >
          <ShieldAlert size={32} />
          <p className="eyebrow eyebrow-coral" style={{ marginTop: 18 }}>
            Account and data deletion
          </p>
          <h1>Delete your Blossom Books account</h1>
          <p>
            Blossom Books lets you permanently delete your account and the
            personal data associated with it. This page is also available to
            people who need to understand the deletion process before signing
            in.
          </p>
          <h2>How to request deletion</h2>
          <p>
            Sign in to Blossom Books, open <strong>Profile → Settings</strong>,
            and select <strong>Delete my account</strong>. Confirm the warning
            to permanently delete the account.
          </p>
          <div
            className="profile-panel"
            style={{ margin: "22px 0", padding: 20 }}
          >
            <p>
              <CheckCircle2
                size={16}
                style={{ verticalAlign: "-3px", marginRight: 8 }}
              />
              <strong>Data deleted:</strong> profile details, saved stories,
              reading progress, follows, blocks, notifications, comments,
              reviews, journals, announcements, authored stories and chapters,
              and uploaded cover images.
            </p>
            <p style={{ marginBottom: 0 }}>
              <strong>After deletion:</strong> your session is ended immediately
              and the account cannot be restored through the app. A one-way
              tombstone of the sign-in identifier is kept solely so the deleted
              account cannot be silently re-created by an old session; it holds
              no profile or content data (see the{" "}
              <Link href="/privacy">Privacy Policy</Link>).
            </p>
          </div>
          <h2>Need help signing in?</h2>
          <p>
            If you cannot access your account, contact the Blossom Books team
            using the support contact in the app listing and include the account
            email or login identifier. Do not send passwords or authentication
            tokens.
          </p>
          <p>
            Related: <Link href="/privacy">Privacy Policy</Link> ·{" "}
            <Link href="/terms">Terms of Use</Link> ·{" "}
            <Link href="/copyright">Copyright &amp; Takedown</Link> ·{" "}
            <Link href="/community-guidelines">Community Guidelines</Link>
          </p>
          <Link href="/profile" className="button button-primary">
            Open account settings
          </Link>
        </div>
      </main>
    </AppShell>
  );
}
