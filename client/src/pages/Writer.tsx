import { Link, useRoute } from "wouter";
import { Check, MapPin, UserPlus } from "lucide-react";
import { db, type Writer } from "@/data";
import { useData } from "@/data/store";
import { Shell } from "@/components/Shell";
import { useSession } from "@/components/session";
import { Avatar, BookCard, fmt, timeAgo, useToast } from "@/components/ui";
import { NotFound } from "./Static";

export function FollowButton({ writer, small }: { writer: Writer; small?: boolean }) {
  const { me, requireAuth } = useSession();
  const toast = useToast();
  if (me && writer.id === me.id) return null;
  const on = Boolean(writer.following);
  return (
    <button className={`btn btn-line ${small ? "btn-sm" : ""} ${on ? "on" : ""}`} onClick={async (e) => { e.preventDefault(); if (!requireAuth(`Follow ${writer.name.split(" ")[0]}`)) return; const now = await db.toggleFollow(writer.id); toast(now ? `Following ${writer.name}` : `Unfollowed ${writer.name}`); }}>
      {on ? <><Check size={15} /> Following</> : <><UserPlus size={15} /> Follow</>}
    </button>
  );
}

export default function WriterPage() {
  const [, params] = useRoute("/writers/:handle");
  const handle = params?.handle ?? "";
  const { data: w, loading } = useData(`writer:${handle}`, () => db.writer(handle));
  if (!loading && !w) return <NotFound />;
  return (
    <Shell>
      <div className="wrap">
        {w ? (
          <>
            <section className="prof fade-in">
              <Avatar name={w.name} hue={w.hue} size="lg" />
              <div><h1 className="h1">{w.name}</h1><p className="muted" style={{ margin: "8px 0 0", fontSize: 14 }}>@{w.handle}{w.location ? <> · <MapPin size={13} style={{ verticalAlign: -2 }} /> {w.location}</> : null}</p></div>
              <p className="bio">{w.bio}</p>
              <div className="nums"><div><b>{w.stories.length}</b>stories</div><div><b>{fmt(w.followers)}</b>followers</div><div><b>{fmt(w.stories.reduce((s, x) => s + x.reads, 0))}</b>reads</div></div>
              <FollowButton writer={w} />
            </section>
            <section className="section">
              <div className="section-head"><h2 className="h2">Stories by <em>{w.name.split(" ")[0]}</em></h2></div>
              {w.stories.length ? <div className="grid-books">{w.stories.map((s) => <BookCard key={s.id} story={s} />)}</div> : <div className="empty"><p>No published stories yet.</p></div>}
            </section>
            {w.journals.length ? (
              <section className="section">
                <div className="section-head"><h2 className="h2">Journal</h2></div>
                <div className="feed">{w.journals.map((j) => <Link key={j.id} href={`/journal/${j.slug}`} className="post"><div className="when muted" style={{ fontSize: 12.5 }}>{j.category} · {timeAgo(j.publishedAt)}</div><h3>{j.title}</h3><p>{j.excerpt}</p></Link>)}</div>
              </section>
            ) : null}
          </>
        ) : <div style={{ height: "60vh" }} />}
      </div>
    </Shell>
  );
}
