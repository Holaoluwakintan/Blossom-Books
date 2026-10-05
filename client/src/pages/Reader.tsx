import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useRoute } from "wouter";
import { ArrowLeft, ArrowRight, Heart, List, MessageCircle, Send, Share2, Type } from "lucide-react";
import { db, type Comment } from "@/data";
import { useData } from "@/data/store";
import { useSession } from "@/components/session";
import { Avatar, fmt, Ornament, Sheet, Skeleton, timeAgo, useToast } from "@/components/ui";
import { FollowButton } from "./Writer";
import { share } from "./Book";
import { NotFound } from "./Static";

type Prefs = { theme: "night" | "sepia" | "paper"; size: number; font: "serif" | "sans"; lh: number };
const PREF_KEY = "blossom-books:reader";
const defaults: Prefs = { theme: "night", size: 19, font: "serif", lh: 1.75 };
function loadPrefs(): Prefs { try { return { ...defaults, ...JSON.parse(localStorage.getItem(PREF_KEY) ?? "{}") }; } catch { return defaults; } }
const themeBg = { night: "#0f0e10", sepia: "#f3eadb", paper: "#fbfaf7" } as const;

export default function Reader() {
  const [, params] = useRoute("/read/:slug/:n");
  const [, nav] = useLocation();
  const slug = params?.slug ?? "";
  const n = Number(params?.n ?? 1) || 1;
  const story = useData(`story:${slug}`, () => db.getStory(slug));
  const chapter = useData(`chapter:${slug}:${n}`, () => db.getChapter(slug, n));
  const { me, requireAuth } = useSession();
  const toast = useToast();
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [hideBar, setHideBar] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [setOpen, setSetOpen] = useState(false);
  const barRef = useRef<HTMLElement | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);
  const pct = useRef(0);
  const s = story.data;
  const c = chapter.data;

  useEffect(() => { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch { /* ignore */ } }, [prefs]);
  useEffect(() => {
    const prev = document.body.style.background; document.body.style.background = themeBg[prefs.theme];
    const meta = document.querySelector('meta[name="theme-color"]'); const prevMeta = meta?.getAttribute("content");
    meta?.setAttribute("content", themeBg[prefs.theme]);
    return () => { document.body.style.background = prev; if (prevMeta) meta?.setAttribute("content", prevMeta); };
  }, [prefs.theme]);
  useEffect(() => { if (s && c) document.title = `${c.title} · ${s.title} · Blossom Books`; return () => { document.title = "Blossom Books · Stories that bloom"; }; }, [s, c]);

  // restore position, then track progress
  useEffect(() => {
    if (!s || !c) return;
    const saved = s.progress;
    const el = articleRef.current;
    if (saved && saved.chapter === n && saved.percent > 3 && saved.percent < 95 && el) {
      requestAnimationFrame(() => { const top = el.offsetTop + (el.offsetHeight - window.innerHeight * 0.6) * (saved.percent / 100); window.scrollTo({ top, behavior: "auto" }); });
    } else window.scrollTo(0, 0);
    let lastY = window.scrollY; let lastSave = 0; let raf = 0;
    const tick = () => {
      raf = 0;
      const art = articleRef.current; if (!art) return;
      const y = window.scrollY;
      const total = art.offsetTop + art.offsetHeight - window.innerHeight * 0.6;
      const p = Math.min(100, Math.max(0, ((y - art.offsetTop + window.innerHeight * 0.4) / Math.max(1, art.offsetHeight)) * 100));
      pct.current = y >= total ? 100 : p;
      if (barRef.current) barRef.current.style.transform = `scaleX(${pct.current / 100})`;
      if (Math.abs(y - lastY) > 6) { setHideBar(y > lastY && y > 120); lastY = y; }
      const now = Date.now();
      if (now - lastSave > 2500) { lastSave = now; void db.saveProgress(s.id, n, pct.current); }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener("scroll", onScroll, { passive: true });
    tick();
    return () => { window.removeEventListener("scroll", onScroll); if (raf) cancelAnimationFrame(raf); void db.saveProgress(s.id, n, pct.current); };
  }, [s?.id, c?.number, n]); // eslint-disable-line react-hooks/exhaustive-deps

  const paragraphs = useMemo(() => (c?.body ?? "").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean), [c?.body]);
  if ((!story.loading && !s) || (!chapter.loading && !c && !chapter.error)) return <NotFound />;
  const isPoem = s?.category === "Poetry";
  const isDevotional = s?.category === "Devotional";
  const next = s?.chapters.find((x) => x.number === n + 1);
  const prev = s?.chapters.find((x) => x.number === n - 1);

  return (
    <div className="reader" data-theme={prefs.theme}>
      <div className="r-progress" aria-hidden="true"><i ref={barRef} style={{ transform: "scaleX(0)" }} /></div>
      <header className={`r-top ${hideBar ? "hide" : ""}`}>
        <Link href={`/book/${slug}`} className="icon-btn" aria-label="Back to book"><ArrowLeft size={20} /></Link>
        <div className="ttl"><b>{s?.title ?? " "}</b><span>{s ? `Chapter ${n} of ${s.chapters.length}` : " "}</span></div>
        <button className="icon-btn" aria-label="Chapters" onClick={() => setTocOpen(true)}><List size={20} /></button>
        <button className="icon-btn" aria-label="Reading settings" onClick={() => setSetOpen(true)}><Type size={20} /></button>
      </header>

      <article ref={articleRef} className="r-body" onClick={(e) => { if ((e.target as HTMLElement).closest("a,button")) return; setHideBar((h) => !h); }}>
        <div className="r-head">
          <div className="num">Chapter {n}</div>
          <h1>{c?.title ?? s?.chapters.find((x) => x.number === n)?.title ?? ""}</h1>
          <Ornament />
          {s ? <div className="by">{s.title} · {s.authorName}</div> : null}
        </div>
        {c ? (
          <div className={`prose ${prefs.font === "sans" ? "sans" : ""} ${isPoem ? "poem" : ""}`} style={{ ["--fs" as string]: `${prefs.size}px`, ["--lh" as string]: String(prefs.lh) }}>
            {paragraphs.map((t, i) => <p key={i} className={isDevotional && i === 0 ? "verse" : undefined}>{t}</p>)}
          </div>
        ) : chapter.error ? (
          <div className="empty" style={{ borderColor: "var(--rline)" }}><p>{chapter.error}</p><button className="btn btn-primary" onClick={chapter.reload}>Try again</button></div>
        ) : <div className="stack">{Array.from({ length: 9 }, (_, i) => <Skeleton key={i} h={18} w={i % 4 === 3 ? "62%" : "100%"} />)}</div>}
      </article>

      {c && s ? (
        <section className="r-end">
          <Ornament />
          <div className="like-row">
            <button className={`like-btn ${c.liked ? "on" : ""}`} onClick={async () => { if (!requireAuth("Like this chapter")) return; const r = await db.toggleLike(s.id, n); if (r.liked) toast("Liked. The writer will see it."); }}>
              <Heart size={20} fill={c.liked ? "currentColor" : "none"} /> {c.liked ? "Liked" : "Like this chapter"} · {fmt(c.likes)}
            </button>
            <button className="like-btn" aria-label="Share" onClick={() => share(`${s.title}: ${c.title}`, `Reading "${s.title}" on Blossom Books`, toast)}><Share2 size={18} /></button>
          </div>

          {next ? (
            <Link href={`/read/${slug}/${next.number}`} className="next-card"><small>Next · Chapter {next.number}</small><b>{next.title}</b><span>Continue reading <ArrowRight size={14} /></span></Link>
          ) : (
            <div className="next-card" style={{ textAlign: "center" }}>
              <small>{s.complete ? "The end" : "You're all caught up"}</small>
              <b>{s.complete ? `You finished ${s.title}` : "New chapters are on the way"}</b>
              <span style={{ justifyContent: "center" }}>{s.complete ? "Leave a review so other readers find it." : `Follow ${s.author.name.split(" ")[0]} to hear the moment the next one lands.`}</span>
              <div className="row" style={{ justifyContent: "center", marginTop: 16, flexWrap: "wrap" }}><FollowButton writer={s.author} small /><Link href={`/book/${slug}`} className="btn btn-sm btn-line">Rate & review</Link></div>
            </div>
          )}
          {prev ? <div style={{ textAlign: "center", marginTop: 16 }}><Link href={`/read/${slug}/${prev.number}`} style={{ color: "var(--rmuted)", fontSize: 13 }}>← Chapter {prev.number}: {prev.title}</Link></div> : null}

          <Comments storyId={s.id} n={n} count={c.comments} />
          <div className="row" style={{ marginTop: 40, padding: 16, borderRadius: 16, border: "1px solid var(--rline)" }}>
            <Avatar name={s.author.name} hue={s.author.hue} />
            <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 600, fontSize: 14 }}>{s.author.name}</div><div style={{ color: "var(--rmuted)", fontSize: 12.5 }}>{fmt(s.author.followers)} followers</div></div>
            {me?.id === s.author.id ? null : <FollowButton writer={s.author} small />}
          </div>
        </section>
      ) : null}

      <Sheet open={tocOpen} onClose={() => setTocOpen(false)} label="Chapters">
        <h2 className="h2" style={{ marginBottom: 6 }}>{s?.title}</h2>
        <div className="toc">
          {s?.chapters.map((x) => <Link key={x.number} href={`/read/${slug}/${x.number}`} className={x.number === n ? "cur" : ""} onClick={() => setTocOpen(false)}><span className="n">{String(x.number).padStart(2, "0")}</span><span className="tt">{x.title}</span><span className="muted" style={{ fontSize: 12 }}>{Math.max(1, Math.round(x.words / 230))} min</span></Link>)}
        </div>
        <button className="btn btn-ghost btn-block" style={{ marginTop: 18 }} onClick={() => { setTocOpen(false); nav(`/book/${slug}`); }}>About this book</button>
      </Sheet>

      <Sheet open={setOpen} onClose={() => setSetOpen(false)} label="Reading settings">
        <div className="r-settings">
          <div className="set" style={{ paddingTop: 0 }}><span>Theme</span>
            <div className="seg">
              {(["night", "sepia", "paper"] as const).map((t) => <button key={t} className={prefs.theme === t ? "on" : ""} style={{ background: themeBg[t], color: t === "night" ? "#e7dfd8" : "#2e2520" }} onClick={() => setPrefs({ ...prefs, theme: t })}>{t === "night" ? "Night" : t === "sepia" ? "Sepia" : "Paper"}</button>)}
            </div>
          </div>
          <div className="set"><span>Text size</span>
            <div className="size"><span style={{ fontSize: 14 }}>A</span><input type="range" min={15} max={26} step={1} value={prefs.size} onChange={(e) => setPrefs({ ...prefs, size: Number(e.target.value) })} aria-label="Text size" /><span style={{ fontSize: 24 }}>A</span></div>
          </div>
          <div className="set"><span>Typeface</span>
            <div className="seg" style={{ gridTemplateColumns: "1fr 1fr" }}>
              <button className={prefs.font === "serif" ? "on" : ""} style={{ fontFamily: "var(--read)", fontWeight: 400, fontSize: 16 }} onClick={() => setPrefs({ ...prefs, font: "serif" })}>Literata</button>
              <button className={prefs.font === "sans" ? "on" : ""} style={{ fontFamily: "var(--sans)", fontSize: 15 }} onClick={() => setPrefs({ ...prefs, font: "sans" })}>Inter</button>
            </div>
          </div>
          <div className="set" style={{ borderBottom: 0 }}><span>Line spacing</span>
            <div className="seg">
              {[1.55, 1.75, 2].map((v) => <button key={v} className={prefs.lh === v ? "on" : ""} onClick={() => setPrefs({ ...prefs, lh: v })}>{v === 1.55 ? "Compact" : v === 1.75 ? "Comfy" : "Airy"}</button>)}
            </div>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

function Comments({ storyId, n, count }: { storyId: number; n: number; count: number }) {
  const { data, reload } = useData<Comment[]>(`comments:${storyId}:${n}`, () => db.comments(storyId, n));
  const { requireAuth } = useSession();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const post = async () => { if (!requireAuth("Join the conversation")) return; setBusy(true); try { await db.addComment(storyId, n, text); setText(""); reload(); toast("Comment posted"); } finally { setBusy(false); } };
  return (
    <div className="r-comments">
      <h3><MessageCircle size={20} style={{ verticalAlign: -2, marginRight: 8, color: "var(--accent)" }} />{Math.max(count, data?.length ?? 0) || ""} {count === 1 ? "Comment" : "Comments"}</h3>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); if (text.trim().length >= 2) void post(); }}>
        <textarea rows={1} value={text} onChange={(e) => { setText(e.target.value); e.target.style.height = "auto"; e.target.style.height = `${e.target.scrollHeight}px`; }} placeholder="What did this chapter make you feel?" maxLength={2000} aria-label="Write a comment" />
        <button type="submit" disabled={busy || text.trim().length < 2} aria-label="Post comment"><Send size={16} /></button>
      </form>
      {(data ?? []).map((cm) => (
        <div key={cm.id} className="cmt">
          <Avatar name={cm.userName} hue={cm.hue} size="sm" />
          <div><div className="who">{cm.userName}<span>{cm.mine ? "you · " : ""}{timeAgo(cm.createdAt)}</span></div><p>{cm.body}</p></div>
        </div>
      ))}
      {data && !data.length ? <p style={{ color: "var(--rmuted)", fontSize: 14, marginTop: 14 }}>No comments yet. Start the conversation.</p> : null}
    </div>
  );
}
