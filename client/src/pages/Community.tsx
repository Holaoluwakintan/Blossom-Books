import { useState } from "react";
import { Link, useRoute } from "wouter";
import { Feather, Megaphone, PenLine, Share2 } from "lucide-react";
import { db } from "@/data";
import { useData } from "@/data/store";
import { Shell } from "@/components/Shell";
import { useSession } from "@/components/session";
import { Avatar, Cover, fmt, Ornament, Sheet, timeAgo, useToast } from "@/components/ui";
import { FollowButton } from "./Writer";
import { share } from "./Book";
import { NotFound } from "./Static";

export default function Community() {
  const { me, requireAuth } = useSession();
  const [mode, setMode] = useState<"discover" | "following">("discover");
  const feed = useData(`feed:${mode}`, () => db.feed(mode));
  const writers = useData("writers", () => db.writers());
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(""); const [body, setBody] = useState(""); const [cat, setCat] = useState("Reflection");
  const toast = useToast();
  const items = feed.data ?? [];
  return (
    <Shell>
      <div className="wrap" style={{ paddingTop: 28 }}>
        <div className="row" style={{ alignItems: "flex-end", flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 240 }}><p className="eyebrow">Community</p><h1 className="h1" style={{ marginTop: 12 }}>A place to <em>belong.</em></h1><p className="lead" style={{ marginTop: 10 }}>New chapters, journals and notes from the writers you follow.</p></div>
          <button className="btn btn-primary" onClick={() => { if (requireAuth("Share with the community")) setOpen(true); }}><PenLine size={16} /> Write a journal</button>
        </div>
        <div className="tabs" style={{ marginTop: 24 }} role="tablist">
          <button role="tab" aria-selected={mode === "discover"} className={mode === "discover" ? "on" : ""} onClick={() => setMode("discover")}>Everyone</button>
          <button role="tab" aria-selected={mode === "following"} className={mode === "following" ? "on" : ""} onClick={() => setMode("following")}>Following</button>
        </div>
        <div className="bk-body" style={{ marginTop: 20 }}>
          <div className="feed">
            {items.map((f) => (
              <article key={f.id} className="post">
                <div className="post-head">
                  <Link href={`/writers/${f.author.handle}`}><Avatar name={f.author.name} hue={f.author.hue} size="sm" /></Link>
                  <div style={{ flex: 1 }}><Link href={`/writers/${f.author.handle}`} className="who">{f.author.name}</Link><div className="when">{timeAgo(f.at)}</div></div>
                </div>
                {f.kind === "journal" ? (<>
                  <div className="kind"><Feather size={13} /> Journal · {f.journal.category}</div>
                  <Link href={`/journal/${f.journal.slug}`}><h3>{f.journal.title}</h3><p>{f.journal.excerpt}</p></Link>
                </>) : f.kind === "chapter" ? (<>
                  <div className="kind"><PenLine size={13} /> New chapter</div>
                  <Link href={`/read/${f.story.slug}/${f.chapter.number}`} className="post-chapter">
                    <Cover story={f.story} showText={false} sizes="56px" />
                    <div><div style={{ fontWeight: 600 }}>{f.chapter.title}</div><div className="muted" style={{ fontSize: 13 }}>{f.story.title} · Chapter {f.chapter.number}</div><div className="muted" style={{ fontSize: 12, marginTop: 6 }}>{Math.max(1, Math.round(f.chapter.words / 230))} min read · {fmt(f.chapter.likes)} likes</div></div>
                  </Link>
                </>) : (<>
                  <div className="kind"><Megaphone size={13} /> Note</div>
                  <p style={{ marginTop: 10, fontSize: 15.5, color: "var(--ink)" }}>{f.body}</p>
                </>)}
              </article>
            ))}
            {!feed.loading && !items.length ? <div className="empty"><h2 className="h2">Your feed is <em>quiet</em></h2><p>{me ? "Follow a few writers and their new chapters and journals will appear here." : "Sign in and follow writers to build your feed."}</p><button className="btn btn-ghost" onClick={() => setMode("discover")}>See everyone</button></div> : null}
          </div>
          <aside className="hide-mob"><div className="side-card"><span className="eyebrow">Writers to follow</span><div className="stack" style={{ marginTop: 14 }}>{(writers.data ?? []).slice(0, 6).map((w) => <div key={w.id} className="row"><Link href={`/writers/${w.handle}`} className="row" style={{ flex: 1, minWidth: 0 }}><Avatar name={w.name} hue={w.hue} size="sm" /><div style={{ minWidth: 0 }}><div style={{ fontWeight: 600, fontSize: 13.5 }}>{w.name}</div><div className="muted" style={{ fontSize: 12 }}>{fmt(w.followers)} followers</div></div></Link><FollowButton writer={w} small /></div>)}</div></div></aside>
        </div>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} label="Write a journal">
        <h2 className="h2">Write a <em>journal</em></h2>
        <p className="muted" style={{ fontSize: 14 }}>A reflection, a prayer, a note on your writing life.</p>
        <div className="stack" style={{ marginTop: 14 }}>
          <input className="input" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={220} />
          <select className="select" value={cat} onChange={(e) => setCat(e.target.value)}>{["Reflection", "Faith", "Writing life", "Reading", "Poetry"].map((c) => <option key={c}>{c}</option>)}</select>
          <textarea className="textarea" style={{ minHeight: 160 }} placeholder="Write freely…" value={body} onChange={(e) => setBody(e.target.value)} maxLength={10000} />
          <button className="btn btn-primary btn-block" disabled={!title.trim() || body.trim().length < 20} onClick={async () => { await db.createJournal({ title, excerpt: body.slice(0, 180), body, category: cat }); setOpen(false); setTitle(""); setBody(""); toast("Journal published"); }}>Publish</button>
        </div>
      </Sheet>
    </Shell>
  );
}

export function JournalPage() {
  const [, params] = useRoute("/journal/:slug");
  const slug = params?.slug ?? "";
  const { data: j, loading } = useData(`journal:${slug}`, () => db.journal(slug));
  const toast = useToast();
  if (!loading && !j) return <NotFound />;
  return (
    <Shell>
      {j ? (
        <article className="wrap" style={{ maxWidth: 720, paddingTop: 36 }}>
          <p className="eyebrow">{j.category}</p>
          <h1 className="h1" style={{ marginTop: 14 }}>{j.title}</h1>
          <div className="row" style={{ marginTop: 20 }}><Link href={`/writers/${j.author.handle}`} className="row" style={{ flex: 1 }}><Avatar name={j.author.name} hue={j.author.hue} size="sm" /><div><div style={{ fontWeight: 600, fontSize: 14 }}>{j.author.name}</div><div className="muted" style={{ fontSize: 12.5 }}>{timeAgo(j.publishedAt)} · {Math.max(1, Math.round(j.body.split(/\s+/).length / 230))} min read</div></div></Link><button className="icon-btn" aria-label="Share" onClick={() => share(j.title, j.excerpt, toast)}><Share2 size={18} /></button></div>
          <div className="prose" style={{ marginTop: 32, color: "var(--ink-2)" }}>{j.body.split(/\n\s*\n/).map((p, i) => <p key={i}>{p}</p>)}</div>
          <Ornament className="orn" />
          <div className="side-card row" style={{ marginTop: 30 }}><Avatar name={j.author.name} hue={j.author.hue} /><div style={{ flex: 1 }}><div style={{ fontWeight: 600 }}>{j.author.name}</div><div className="muted" style={{ fontSize: 13 }}>{j.author.bio}</div></div><FollowButton writer={j.author} small /></div>
        </article>
      ) : <div style={{ height: "60vh" }} />}
    </Shell>
  );
}
