import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useRoute } from "wouter";
import { ArrowLeft, BookOpen, Check, Eye, Feather, Heart, ImagePlus, MessageCircle, PenLine, Plus, Sparkles, Trash2, Users } from "lucide-react";
import { db, isDemo, type StudioBook } from "@/data";
import { useData } from "@/data/store";
import { Shell } from "@/components/Shell";
import { useSession } from "@/components/session";
import { Cover, fmt, PRESETS, timeAgo, useToast } from "@/components/ui";

export const GENRES = ["Christian Fiction", "Romance", "Mystery & Thriller", "Fantasy & Folklore", "Young Adult", "Short Stories", "Devotional", "Poetry", "Memoir & Essays", "Historical", "Non-fiction"];
const wc = (t: string) => (t.trim().match(/\S+/g) ?? []).length;

export default function Studio() {
  const { me, openAuth } = useSession();
  const books = useData(me ? "mybooks" : null, () => db.myBooks());
  if (!me) return (
    <Shell>
      <div className="wrap">
        <div className="studio-hero" style={{ minHeight: 340 }}>
          <img src="/art/studio-1280.webp" alt="" />
          <div><p className="eyebrow">Writer Studio</p><h1 className="h1" style={{ marginTop: 12 }}>Write it. Publish it. <em>Be read.</em></h1><p className="lead" style={{ marginTop: 12 }}>Publish your story chapter by chapter, straight from your phone. Readers follow you, like every chapter and tell you what they felt.</p><button className="btn btn-primary" style={{ marginTop: 20 }} onClick={() => openAuth("Start writing on Blossom")}><Feather size={16} /> Start writing</button></div>
        </div>
        <div className="kpis" style={{ marginTop: 22 }}>
          {[["Chapter by chapter", "Publish as you write; readers get each new chapter in their feed."], ["Real readers", "Likes and comments on every chapter, so you know what lands."], ["Your followers", "Build an audience that hears the moment you publish."], ["Free, always", "No gatekeepers, no fees to publish."]].map(([t, d]) => <div key={t} className="kpi"><b style={{ fontSize: 20 }}>{t}</b><small style={{ display: "block", lineHeight: 1.5 }}>{d}</small></div>)}
        </div>
      </div>
    </Shell>
  );
  const list = books.data ?? [];
  const totals = list.reduce((a, b) => ({ reads: a.reads + b.reads, likes: a.likes + b.likes, chapters: a.chapters + b.chapters.filter((c) => !c.draft).length, comments: a.comments + b.chapters.reduce((s, c) => s + c.comments, 0) }), { reads: 0, likes: 0, chapters: 0, comments: 0 });
  return (
    <Shell>
      <div className="wrap">
        <div className="studio-hero">
          <img src="/art/studio-1280.webp" alt="" />
          <div><p className="eyebrow">Writer Studio</p><h1 className="h1" style={{ marginTop: 10 }}>Welcome back, <em>{me.name.split(" ")[0]}.</em></h1><Link href="/studio/new" className="btn btn-primary" style={{ marginTop: 18 }}><Plus size={16} /> New story</Link></div>
        </div>
        <div className="kpis">
          <div className="kpi"><b>{fmt(totals.reads)}</b><small><Eye size={13} /> Reads</small></div>
          <div className="kpi"><b>{fmt(totals.likes)}</b><small><Heart size={13} /> Likes</small></div>
          <div className="kpi"><b>{totals.comments}</b><small><MessageCircle size={13} /> Comments</small></div>
          <div className="kpi"><b>{totals.chapters}</b><small><BookOpen size={13} /> Chapters live</small></div>
        </div>
        <section className="section" style={{ marginTop: 36 }}>
          <div className="section-head"><h2 className="h2">Your <em>stories</em></h2></div>
          {list.length ? <div className="stack">{list.map((b) => <StudioRow key={b.id} b={b} />)}</div> : (
            <div className="empty"><Feather size={26} style={{ color: "var(--rose)" }} /><h3 className="h2" style={{ marginTop: 10 }}>Your first story starts here</h3><p>Give it a title and a cover, write chapter one, and publish when you're ready.</p><Link href="/studio/new" className="btn btn-primary"><Plus size={16} /> Create a story</Link></div>
          )}
        </section>
        {isDemo ? <div className="demo-note" style={{ marginTop: 26 }}><Sparkles size={15} /><span>Preview mode: what you publish here appears in Discover and the feed on this device. On the live service it goes to all readers (after a quick moderation check).</span></div> : null}
      </div>
    </Shell>
  );
}

function StudioRow({ b }: { b: StudioBook }) {
  const live = b.chapters.filter((c) => !c.draft);
  const drafts = b.chapters.filter((c) => c.draft);
  return (
    <div className="sbook">
      <Link href={`/studio/book/${b.id}`}><Cover story={b} sizes="76px" /></Link>
      <div style={{ minWidth: 0 }}>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}><span className={`status ${b.status === "published" ? "live" : ""}`}>{b.status === "published" ? "Live" : "Draft"}</span><span className="muted" style={{ fontSize: 12 }}>Updated {timeAgo(b.updatedAt)}</span></div>
        <Link href={`/studio/book/${b.id}`}><div style={{ font: "400 22px/1.1 var(--serif)", marginTop: 8 }}>{b.title}</div></Link>
        <div className="muted" style={{ fontSize: 12.5, marginTop: 6, display: "flex", gap: 12, flexWrap: "wrap" }}><span>{live.length} live{drafts.length ? ` · ${drafts.length} draft` : ""}</span><span><Eye size={12} style={{ verticalAlign: -2 }} /> {fmt(b.reads)}</span><span><Heart size={12} style={{ verticalAlign: -2 }} /> {fmt(b.likes)}</span></div>
        <div className="row" style={{ marginTop: 12, flexWrap: "wrap", gap: 8 }}>
          <Link href={`/studio/book/${b.id}/write/new`} className="btn btn-primary btn-sm"><PenLine size={14} /> Write chapter {b.chapters.length + 1}</Link>
          {b.status === "published" ? <Link href={`/book/${b.slug}`} className="btn btn-line btn-sm"><Eye size={14} /> View</Link> : null}
        </div>
      </div>
    </div>
  );
}

async function fileToCover(file: File): Promise<string> {
  const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
  const W = 480, H = 720; const c = document.createElement("canvas"); c.width = W; c.height = H;
  const ctx = c.getContext("2d")!; const scale = Math.max(W / img.width, H / img.height);
  ctx.drawImage(img, (W - img.width * scale) / 2, (H - img.height * scale) / 2, img.width * scale, img.height * scale);
  return c.toDataURL("image/jpeg", 0.8);
}

export function StudioBookPage() {
  const [, pNew] = useRoute("/studio/new");
  const [, pEdit] = useRoute("/studio/book/:id");
  const id = pEdit ? Number(pEdit.id) : undefined;
  const { me, openAuth } = useSession();
  const [, nav] = useLocation();
  const toast = useToast();
  const book = useData(me && id ? `mybook:${id}` : null, () => db.myBook(id!));
  const [f, setF] = useState({ title: "", subtitle: "", description: "", category: GENRES[0], coverUrl: null as string | null, coverPreset: Math.floor(Math.random() * PRESETS.length), complete: false });
  const loaded = useRef(false);
  useEffect(() => { const b = book.data; if (b && !loaded.current) { loaded.current = true; setF({ title: b.title, subtitle: b.subtitle, description: b.description, category: b.category, coverUrl: b.coverUrl, coverPreset: b.coverPreset ?? 0, complete: b.complete }); } }, [book.data]);
  if (!me) return <Shell><div className="wrap" style={{ paddingTop: 40 }}><div className="empty"><p>Sign in to create a story.</p><button className="btn btn-primary" onClick={() => openAuth("Start writing on Blossom")}>Sign in</button></div></div></Shell>;
  const b = book.data;
  const valid = f.title.trim().length > 0 && f.description.trim().length >= 20;
  const saveIt = async () => { const saved = await db.saveBook({ id, ...f, title: f.title.trim() }); toast(id ? "Story details saved" : "Story created"); if (!id) nav(`/studio/book/${saved.id}/write/new`); };
  return (
    <Shell>
      <div className="wrap" style={{ paddingTop: 22, maxWidth: 980 }}>
        <Link href="/studio" className="link-more"><ArrowLeft size={15} /> Studio</Link>
        <h1 className="h1" style={{ marginTop: 14 }}>{pNew ? <>A new <em>story</em></> : f.title || "Your story"}</h1>
        <div className="bk-body" style={{ gridTemplateColumns: undefined }}>
          <div className="stack" style={{ gap: 14 }}>
            <label className="field"><span>Title</span><input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. The Girl Who Sang at Dawn" maxLength={120} /></label>
            <label className="field"><span>Subtitle (optional)</span><input className="input" value={f.subtitle} onChange={(e) => setF({ ...f, subtitle: e.target.value })} placeholder="e.g. A novel" maxLength={80} /></label>
            <label className="field"><span>Genre</span><select className="select" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{GENRES.map((g) => <option key={g}>{g}</option>)}</select></label>
            <label className="field"><span>Synopsis</span><textarea className="textarea" style={{ minHeight: 140 }} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="Hook readers in two or three sentences: who, where, and what's at stake." maxLength={1200} /><div className="hint">{f.description.trim().length < 20 ? "At least 20 characters" : `${wc(f.description)} words`}</div></label>
            {id ? <label className="row" style={{ gap: 10, fontSize: 14 }}><input type="checkbox" checked={f.complete} onChange={(e) => setF({ ...f, complete: e.target.checked })} style={{ accentColor: "var(--rose)", width: 18, height: 18 }} /> This story is complete</label> : null}
            <div className="row" style={{ gap: 10, marginTop: 6 }}>
              <button className="btn btn-primary" disabled={!valid} onClick={saveIt}>{id ? <><Check size={16} /> Save details</> : <>Create & write chapter 1</>}</button>
              {id ? <button className="btn btn-line" onClick={async () => { if (!confirm("Delete this story and all its chapters?")) return; await db.deleteBook(id); toast("Story deleted"); nav("/studio"); }}><Trash2 size={15} /></button> : null}
            </div>

            {b ? (
              <div style={{ marginTop: 26 }}>
                <div className="section-head"><h2 className="h2">Chapters</h2><Link href={`/studio/book/${b.id}/write/new`} className="btn btn-primary btn-sm"><Plus size={14} /> New chapter</Link></div>
                {b.chapters.length ? <div className="toc">{b.chapters.map((c) => (
                  <Link key={c.number} href={`/studio/book/${b.id}/write/${c.number}`}>
                    <span className="n">{String(c.number).padStart(2, "0")}</span>
                    <span><span className="tt">{c.title}</span><span className="m" style={{ marginTop: 4 }}><span>{c.draft ? "Draft" : "Live"}</span><span>{c.words} words</span>{c.draft ? null : <><span><Heart size={11} /> {c.likes}</span><span><MessageCircle size={11} /> {c.comments}</span></>}</span></span>
                    <PenLine size={15} className="muted" />
                  </Link>
                ))}</div> : <div className="empty"><p>No chapters yet.</p></div>}
              </div>
            ) : null}
          </div>
          <aside>
            <div className="side-card">
              <span className="eyebrow">Cover</span>
              <div style={{ width: 180, margin: "16px auto 18px" }}><Cover story={{ title: f.title || "Your title", subtitle: f.subtitle, authorName: me.name, coverUrl: f.coverUrl, coverPreset: f.coverPreset }} sizes="180px" /></div>
              <div className="preset-grid">
                {PRESETS.map((bg, i) => <button key={i} aria-label={`Cover style ${i + 1}`} className={!f.coverUrl && f.coverPreset === i ? "on" : ""} style={{ aspectRatio: "2/3", background: bg }} onClick={() => setF({ ...f, coverUrl: null, coverPreset: i })} />)}
              </div>
              <label className="btn btn-ghost btn-block" style={{ marginTop: 14 }}><ImagePlus size={16} /> Upload your own art<input type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; if (file.size > 8 * 1024 * 1024) { toast("Image is too large (max 8 MB)"); return; } setF({ ...f, coverUrl: await fileToCover(file) }); }} /></label>
              <p className="hint" style={{ textAlign: "center" }}>Your title and name are set on the cover automatically.</p>
            </div>
          </aside>
        </div>
      </div>
    </Shell>
  );
}

export function ChapterEditor() {
  const [, params] = useRoute("/studio/book/:id/write/:n");
  const id = Number(params?.id); const isNew = params?.n === "new"; const n = isNew ? undefined : Number(params?.n);
  const { me } = useSession();
  const [, nav] = useLocation();
  const toast = useToast();
  const book = useData(me ? `mybook:${id}` : null, () => db.myBook(id));
  const b = book.data;
  const draftKey = `blossom-books:draft:${id}:${params?.n}`;
  const [title, setTitle] = useState(""); const [body, setBody] = useState(""); const [savedAt, setSavedAt] = useState<string | null>(null);
  const loaded = useRef(false);
  useEffect(() => {
    if (!b || loaded.current) return; loaded.current = true;
    const existing = n ? b.chapters.find((c) => c.number === n) : undefined;
    let local: { title: string; body: string } | null = null; try { local = JSON.parse(localStorage.getItem(draftKey) ?? "null"); } catch { /* ignore */ }
    setTitle(local?.title ?? existing?.title ?? `Chapter ${b.chapters.length + 1}`); setBody(local?.body ?? existing?.body ?? "");
  }, [b]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!loaded.current) return; const t = setTimeout(() => { try { localStorage.setItem(draftKey, JSON.stringify({ title, body })); setSavedAt(new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })); } catch { /* ignore */ } }, 600); return () => clearTimeout(t); }, [title, body, draftKey]);
  if (!me) return null;
  const words = wc(body);
  const existing = n && b ? b.chapters.find((c) => c.number === n) : undefined;
  const save = async (publish: boolean) => {
    const res = await db.saveChapter(id, { number: n, title, body, publish });
    try { localStorage.removeItem(draftKey); } catch { /* ignore */ }
    const num = n ?? res.chapters.length;
    if (publish) { toast(`Chapter ${num} is live`); nav(`/read/${res.slug}/${num}`); }
    else { toast("Draft saved"); nav(`/studio/book/${id}`); }
  };
  return (
    <div className="editor">
      <div className="editor-top">
        <Link href={`/studio/book/${id}`} className="icon-btn" aria-label="Back"><ArrowLeft size={20} /></Link>
        <div style={{ flex: 1, minWidth: 0, fontSize: 13 }}><div style={{ fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{b?.title}</div><div className="muted">{existing ? (existing.draft ? `Chapter ${n} · draft` : `Chapter ${n} · live`) : `New chapter ${b ? b.chapters.length + 1 : ""}`}</div></div>
        <button className="btn btn-ghost btn-sm" disabled={!body.trim()} onClick={() => save(false)}>Save draft</button>
        <button className="btn btn-primary btn-sm" disabled={words < 30 || !title.trim()} onClick={() => save(true)}>{existing && !existing.draft ? "Update" : "Publish"}</button>
      </div>
      <div className="editor-scroll">
        <div className="editor-inner">
          <input className="editor-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Chapter title" maxLength={120} aria-label="Chapter title" />
          <textarea className="editor-body" value={body} onChange={(e) => setBody(e.target.value)} placeholder={"Begin here.\n\nLeave a blank line between paragraphs."} aria-label="Chapter text" />
        </div>
      </div>
      <div className="editor-foot"><Users size={14} /><span>{words.toLocaleString()} words · {Math.max(1, Math.round(words / 230))} min read</span><span className="spacer" />{savedAt ? <span><Check size={13} style={{ verticalAlign: -2 }} /> Autosaved {savedAt}</span> : null}</div>
    </div>
  );
}
