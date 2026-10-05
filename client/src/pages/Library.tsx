import { useState } from "react";
import { Link } from "wouter";
import { BookOpen, Play } from "lucide-react";
import { db } from "@/data";
import { useData } from "@/data/store";
import { Shell } from "@/components/Shell";
import { useSession } from "@/components/session";
import { BookCard, Cover } from "@/components/ui";

export default function Library() {
  const { me, openAuth } = useSession();
  const { data } = useData(me ? "library" : null, () => db.library());
  const [tab, setTab] = useState<"reading" | "saved" | "finished">("reading");
  const reading = data?.reading ?? []; const saved = data?.saved ?? []; const finished = data?.finished ?? [];
  return (
    <Shell>
      <div className="wrap" style={{ paddingTop: 28 }}>
        <p className="eyebrow">Your reading room</p>
        <h1 className="h1" style={{ marginTop: 12 }}>My <em>library</em></h1>
        {!me ? (
          <div className="empty" style={{ marginTop: 26 }}>
            <BookOpen size={28} style={{ color: "var(--rose)" }} />
            <h2 className="h2" style={{ marginTop: 10 }}>Keep the stories you love</h2>
            <p>Save books, pick up exactly where you stopped and see everything you've finished.</p>
            <button className="btn btn-primary" onClick={() => openAuth("Start your library")}>Create your library</button>
          </div>
        ) : (
          <>
            <div className="lib-stats">
              <div><b>{reading.length}</b><small>Reading</small></div>
              <div><b>{saved.length}</b><small>Saved</small></div>
              <div><b>{finished.length}</b><small>Finished</small></div>
            </div>
            <div className="tabs" style={{ marginTop: 24 }} role="tablist">
              {(["reading", "saved", "finished"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t === "reading" ? "Reading" : t === "saved" ? "Saved" : "Finished"}</button>)}
            </div>
            <div style={{ marginTop: 22 }}>
              {tab === "reading" && (reading.length ? (
                <div className="stack">{reading.map(({ story, progress }) => (
                  <Link key={story.id} href={`/read/${story.slug}/${progress.chapter}`} className="cont">
                    <div style={{ width: 64 }}><Cover story={story} showText={false} sizes="64px" /></div>
                    <div><div className="t">{story.title}</div><div className="c">{story.authorName} · Chapter {progress.chapter} of {story.chapterCount}</div><div className="bar"><i style={{ width: `${Math.round(((progress.chapter - 1 + progress.percent / 100) / Math.max(1, story.chapterCount)) * 100)}%` }} /></div></div>
                    <span className="play"><Play size={16} fill="currentColor" /></span>
                  </Link>
                ))}</div>
              ) : <Empty text="Books you start reading show up here, with your place saved." />)}
              {tab === "saved" && (saved.length ? <div className="grid-books">{saved.map((s) => <BookCard key={s.id} story={s} />)}</div> : <Empty text="Tap Save on any book to keep it here for later." />)}
              {tab === "finished" && (finished.length ? <div className="grid-books">{finished.map(({ story }) => <BookCard key={story.id} story={story} />)}</div> : <Empty text="Finish a book and it lands here. Short reads like Letters to Zion are a good start." />)}
            </div>
          </>
        )}
      </div>
    </Shell>
  );
}
function Empty({ text }: { text: string }) { return <div className="empty"><p>{text}</p><Link href="/discover" className="btn btn-ghost">Discover stories</Link></div>; }
