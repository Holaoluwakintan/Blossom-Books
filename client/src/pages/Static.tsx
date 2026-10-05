import { useState } from "react";
import { Link, useLocation } from "wouter";
import { db } from "@/data";
import { Shell } from "@/components/Shell";
import { useSession } from "@/components/session";
import { useToast } from "@/components/ui";

export function NotFound() {
  return <Shell><div className="wrap" style={{ padding: "80px var(--pad)", textAlign: "center" }}><p className="eyebrow">404</p><h1 className="h1" style={{ marginTop: 14 }}>This page <em>wandered off.</em></h1><p className="lead" style={{ margin: "14px auto 24px" }}>The story you're looking for isn't here. Maybe it's still being written.</p><Link href="/" className="btn btn-primary">Back home</Link></div></Shell>;
}

export function Guidelines() {
  return (
    <Shell><div className="wrap static-page" style={{ paddingTop: 30 }}>
      <p className="eyebrow">Community</p><h1 className="h1" style={{ marginTop: 12 }}>Community <em>guidelines</em></h1>
      <p>Blossom Books is a home for readers and writers who want stories that build people up. Faith is welcome here, and so is honest doubt. These guidelines keep it a good place to be.</p>
      <h2>Be kind</h2><p>Critique the writing, never the writer. No harassment, hate, or pile-ons.</p>
      <h2>Keep it clean</h2><p>No sexual content, graphic violence or profanity-heavy writing. Mature themes are fine when handled with care.</p>
      <h2>Only post your own work</h2><p>Publish what you wrote, or what you have the right to share. Plagiarism and copyright breaches are removed.</p>
      <h2>Report, don't retaliate</h2><p>If something is wrong, report it and our moderators will review it. Books and comments may be reviewed before they go live.</p>
    </div></Shell>
  );
}

export function Privacy() {
  return (
    <Shell><div className="wrap static-page" style={{ paddingTop: 30 }}>
      <p className="eyebrow">Privacy</p><h1 className="h1" style={{ marginTop: 12 }}>Your data, <em>plainly</em></h1>
      <p>In this preview, everything you do (your account, library, progress, likes, comments and stories) is stored only in your browser on this device. Nothing is sent to a server, and clearing your browser data removes it.</p>
      <p>When Blossom Books moves to its live service, we will store your account, reading activity and published work to run the service, never sell it, and let you delete everything from Settings.</p>
    </div></Shell>
  );
}

export function DeleteAccount() {
  const { me } = useSession();
  const [, nav] = useLocation();
  const toast = useToast();
  const [confirm, setConfirm] = useState("");
  return (
    <Shell><div className="wrap static-page" style={{ paddingTop: 30 }}>
      <p className="eyebrow">Account</p><h1 className="h1" style={{ marginTop: 12 }}>Delete your <em>account</em></h1>
      <p>Deleting your account removes your profile, library, reading progress, likes, comments, follows and any stories you published. This cannot be undone.</p>
      {me ? (<div className="stack" style={{ marginTop: 20, maxWidth: 420 }}>
        <label className="field"><span>Type DELETE to confirm</span><input className="input" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>
        <button className="btn btn-block" style={{ background: "#b9384f", color: "#fff" }} disabled={confirm !== "DELETE"} onClick={async () => { await db.deleteAccount(); toast("Your account was deleted"); nav("/"); }}>Delete my account</button>
      </div>) : <p>Sign in first to delete your account, or email the Blossom team and we'll handle it within 30 days.</p>}
    </div></Shell>
  );
}
