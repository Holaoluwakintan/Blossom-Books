import { useState } from "react";
import { Link, useRoute } from "wouter";
import { Bookmark, BookmarkCheck, BookOpen, Clock3, Heart, MessageCircle, Play, Share2, Star } from "lucide-react";
import { db } from "@/data";
import { useData } from "@/data/store";
import { Shell } from "@/components/Shell";
import { useSession } from "@/components/session";
import { Avatar, BookCard, Cover, coverSources, fmt, readTime, Sheet, Skeleton, Stars, timeAgo, useToast } from "@/components/ui";
import { FollowButton } from "./Writer";
import { NotFound } from "./Static";

export async function share(title: string, text: string, toast: (t: string) => void) {
  const url = window.location.href;
  if (navigator.share) { try { await navigator.share({ title, text, url }); } catch { /* cancelled */ } return; }
  try { await navigator.clipboard.writeText(url); toast("Link copied"); } catch { toast(url); }
}

export default function BookPage() {
  const [, params] = useRoute("/book/:slug");
  const slug = params?.slug ?? "";
  const { data: s, loading } = useData(`story:${slug}`, () => db.getStory(slug));
  const more = useData(s ? `more:${s.category}:${s.id}` : null, async () => (await db.listStories({ sort: "trending" })).filter((x) => x.id !== s!.id && (x.category === s!.category || x.authorId === s!.authorId)).concat((await db.listStories({ sort: "top" })).filter((x) => x.id !== s!.id)).filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i).slice(0, 6));
  const { requireAuth, me } = useSession();
  const toast = useToast();
  const [reviewOpen, setReviewOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  if (!loading && !s) return <NotFound />;
  if (!s) return <Shell><div className="wrap" style={{ paddingTop: 30 }}><div className="bk-grid"><div className="bk-cover"><div className="skeleton" style={{ aspectRatio: "2/3" }} /></div><div style={{ width: "100%", maxWidth: 420 }} className="stack"><Skeleton h={40} /><Skeleton h={16} w="60%" /><Skeleton h={60} /></div></div></div></Shell>;
  const p = s.progress;
  const startHref = `/read/${s.slug}/${p ? p.chapter : 1}`;
  const bg = coverSources(s.coverUrl);
  return (
    <Shell>
      <section className="bk-hero">
        {bg ? <div className="bk-hero-bg" style={{ backgroundImage: `url(${bg.src.replace("-480", "-240")})` }} /> : null}
        <div className="wrap">
          <div className="bk-grid fade-in">
            <div className="bk-cover"><Cover story={s} sizes="(min-width:900px) 300px, 56vw" eager /></div>
            <div className="bk-info">
              <span className="eyebrow">{s.category}{s.complete ? " · Complete" : " · Ongoing"}</span>
              <h1 className="h1">{s.title}</h1>
              {s.subtitle ? <p className="bk-sub">{s.subtitle}</p> : null}
              <Link href={`/writers/${s.author.handle}`} className="bk-author"><Avatar name={s.author.name} hue={s.author.hue} size="sm" /><span>by <b>{s.author.name}</b></span></Link>
              <div className="bk-stats">
                <div><b>{fmt(s.reads)}</b><small>Reads</small></div>
                <div><b>{fmt(s.likes)}</b><small>Likes</small></div>
                <div><b>{s.ratingCount ? s.rating.toFixed(1) : "—"}</b><small>{s.ratingCount ? `${fmt(s.ratingCount)} ratings` : "No ratings"}</small></div>
                <div><b>{s.chapters.length}</b><small>Chapters</small></div>
              </div>
              <div className="bk-actions">
                <Link href={startHref} className="btn btn-primary" style={{ minWidth: 170 }}><Play size={16} fill="currentColor" /> {p ? `Continue · Ch ${p.chapter}` : "Start reading"}</Link>
                <button className={`btn btn-line ${s.saved ? "on" : ""}`} onClick={async () => { if (!requireAuth("Save to your library")) return; const on = await db.toggleSave(s.id); toast(on ? "Saved to your library" : "Removed from library"); }}>{s.saved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}{s.saved ? "In library" : "Save"}</button>
                <button className="btn btn-line" aria-label="Share" onClick={() => share(s.title, `Read "${s.title}" by ${s.authorName} on Blossom Books`, toast)}><Share2 size={17} /></button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="wrap">
        <div className="bk-body">
          <div>
            <h2 className="h2">About the <em>story</em></h2>
            <p className="synopsis" style={{ marginTop: 14 }}>{s.description}</p>
            <div className="tags">{(s.tags ?? []).map((t) => <Link key={t} href={`/discover?q=${encodeURIComponent(t)}`} className="tag">#{t}</Link>)}<span className="tag"><Clock3 size={11} style={{ verticalAlign: -1 }} /> {readTime(s.minutes)} read</span></div>

            <div className="section-head" style={{ marginTop: 44 }}><h2 className="h2">Chapters</h2><span className="muted" style={{ fontSize: 13 }}>{s.complete ? "Complete" : "New chapters as they're written"}</span></div>
            <div className="toc">
              {s.chapters.map((c) => (
                <Link key={c.number} href={`/read/${s.slug}/${c.number}`} className={p?.chapter === c.number ? "cur" : ""}>
                  <span className="n">{String(c.number).padStart(2, "0")}</span>
                  <span><span className="tt">{c.title}</span><span className="m" style={{ marginTop: 4 }}><span>{Math.max(1, Math.round(c.words / 230))} min</span><span><Heart size={11} /> {fmt(c.likes)}</span><span><MessageCircle size={11} /> {c.comments}</span></span></span>
                  {p?.chapter === c.number ? <span className="eyebrow" style={{ fontSize: 10 }}>Reading</span> : <BookOpen size={16} className="muted" />}
                </Link>
              ))}
            </div>

            <div className="section-head" style={{ marginTop: 44 }}>
              <div><h2 className="h2">Reader <em>reviews</em></h2>{s.ratingCount ? <p className="row" style={{ gap: 8 }}><Stars value={s.rating} /> {s.rating.toFixed(1)} from {fmt(s.ratingCount)} ratings</p> : null}</div>
              <button className="btn btn-ghost btn-sm" onClick={() => { if (requireAuth("Review this story")) setReviewOpen(true); }}><Star size={14} /> Review</button>
            </div>
            {s.reviews.length ? s.reviews.map((r) => (
              <div key={r.id} className="review">
                <div className="row"><Avatar name={r.userName} hue={r.hue} size="sm" /><div><div style={{ fontWeight: 600, fontSize: 14 }}>{r.userName}{me && r.userName === me.name ? <span className="muted" style={{ fontWeight: 400 }}> · you</span> : null}</div><div className="row" style={{ gap: 8, fontSize: 12, color: "var(--muted)" }}><Stars value={r.rating} size={11} />{timeAgo(r.createdAt)}</div></div></div>
                <p>{r.body}</p>
              </div>
            )) : <div className="empty"><p>No reviews yet. Be the first to say what stayed with you.</p></div>}
          </div>

          <aside className="stack">
            <div className="side-card">
              <span className="eyebrow">The writer</span>
              <Link href={`/writers/${s.author.handle}`} className="row" style={{ marginTop: 14 }}><Avatar name={s.author.name} hue={s.author.hue} /><div><div style={{ fontWeight: 600 }}>{s.author.name}</div><div className="muted" style={{ fontSize: 12.5 }}>{s.author.location} · {fmt(s.author.followers)} followers</div></div></Link>
              <p style={{ color: "var(--ink-2)", fontSize: 14, margin: "14px 0 16px" }}>{s.author.bio}</p>
              <FollowButton writer={s.author} small />
            </div>
          </aside>
        </div>

        {more.data?.length ? (
          <section className="section">
            <div className="section-head"><h2 className="h2">You may also <em>love</em></h2></div>
            <div className="shelf">{more.data.map((x) => <BookCard key={x.id} story={x} />)}</div>
          </section>
        ) : null}
      </div>

      <Sheet open={reviewOpen} onClose={() => setReviewOpen(false)} label="Write a review">
        <h2 className="h2">Review <em>{s.title}</em></h2>
        <div className="row" style={{ margin: "18px 0", gap: 6 }} role="radiogroup" aria-label="Rating">
          {[1, 2, 3, 4, 5].map((i) => <button key={i} role="radio" aria-checked={rating === i} aria-label={`${i} stars`} onClick={() => setRating(i)} style={{ color: i <= rating ? "var(--gold)" : "var(--surface-3)" }}><Star size={34} fill="currentColor" strokeWidth={0} /></button>)}
        </div>
        <textarea className="textarea" value={text} onChange={(e) => setText(e.target.value)} placeholder="What stayed with you?" maxLength={2000} />
        <button className="btn btn-primary btn-block" style={{ marginTop: 14 }} disabled={text.trim().length < 2} onClick={async () => { await db.addReview(s.id, rating, text); setReviewOpen(false); setText(""); toast("Thanks for your review"); }}>Post review</button>
      </Sheet>
    </Shell>
  );
}
