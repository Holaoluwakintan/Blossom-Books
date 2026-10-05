import { useMemo } from "react";
import { Link } from "wouter";
import { ArrowRight, BookOpen, ChevronRight, Feather, Heart, Play, Star } from "lucide-react";
import { db, type Story } from "@/data";
import { useData } from "@/data/store";
import { Shell } from "@/components/Shell";
import { useSession } from "@/components/session";
import { Avatar, BookCard, Cover, fmt, ShelfSkeleton, Stars, timeAgo, useReveal } from "@/components/ui";
import { FollowButton } from "./Writer";

function Petals() {
  const petals = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ left: `${8 + ((i * 37) % 86)}%`, delay: `${(i * 1.7) % 12}s`, dur: `${12 + (i % 4) * 3}s`, scale: 0.6 + (i % 3) * 0.3 })), []);
  return <div className="petals" aria-hidden="true">{petals.map((p, i) => <i key={i} style={{ left: p.left, animationDelay: p.delay, animationDuration: p.dur, transform: `scale(${p.scale})` }} />)}</div>;
}

export const genreArt: Record<string, string> = {
  "Christian Fiction": "where-the-harmattan-goes", "Short Stories": "salt-and-palm-oil", Devotional: "still-waters-at-dawn", "Mystery & Thriller": "the-ninth-bridge",
  "Fantasy & Folklore": "the-weaver-of-kano", Poetry: "letters-to-zion", Romance: "second-service", "Young Adult": "the-scholarship", "Memoir & Essays": "my-fathers-farm", Historical: "the-lighthouse-keepers-daughter",
};

export default function Home() {
  const { me } = useSession();
  const trending = useData("stories:trending", () => db.listStories({ sort: "trending" }));
  const fresh = useData("stories:new", () => db.listStories({ sort: "new", limit: 10 }));
  const top = useData("stories:top", () => db.listStories({ sort: "top", limit: 10 }));
  const genres = useData("genres", () => db.genres());
  const writers = useData("writers", () => db.writers());
  const lib = useData(me ? "library" : null, () => db.library());
  const feed = useData("feed:discover", () => db.feed("discover"));
  useReveal();
  const t = trending.data ?? [];
  const featured: Story | undefined = t[0];
  const totalReads = t.reduce((s, x) => s + x.reads, 0);
  const journals = (feed.data ?? []).filter((f) => f.kind === "journal").slice(0, 3);
  const reading = lib.data?.reading ?? [];

  return (
    <Shell>
      <section className="hero">
        <div className="hero-bg"><picture><source media="(max-width: 700px)" srcSet="/art/hero-m.webp" /><img src="/art/hero-1280.webp" srcSet="/art/hero-768.webp 768w, /art/hero-1280.webp 1280w, /art/hero-1920.webp 1920w" sizes="100vw" alt="" fetchPriority="high" /></picture></div>
        <Petals />
        <div className="wrap fade-in">
          <p className="eyebrow">Read · Write · Belong</p>
          <h1 className="h-display" style={{ marginTop: 16 }}>Stories that <em>bloom.</em></h1>
          <p className="lead">A home for African readers and writers. Fiction, devotionals and poetry from voices you will want to follow, beautiful to read on any phone.</p>
          <div className="hero-ctas">
            <Link href={featured ? `/read/${featured.slug}/1` : "/discover"} className="btn btn-primary"><BookOpen size={17} /> Start reading</Link>
            <Link href="/studio" className="btn btn-ghost"><Feather size={16} /> Publish your story</Link>
          </div>
          <div className="hero-stats">
            <div><b>{t.length || "—"}</b>stories</div>
            <div><b>{writers.data?.length ?? "—"}</b>writers</div>
            <div><b>{totalReads ? fmt(totalReads) : "—"}</b>reads</div>
          </div>
        </div>
      </section>

      <div className="wrap">
        {reading.length ? (
          <section className="section reveal" style={{ marginTop: 28 }}>
            <div className="section-head"><h2 className="h2">Continue <em>reading</em></h2><Link href="/library" className="link-more">Library <ChevronRight size={15} /></Link></div>
            <div className="stack">
              {reading.slice(0, 2).map(({ story, progress }) => (
                <Link key={story.id} href={`/read/${story.slug}/${progress.chapter}`} className="cont">
                  <div style={{ width: 64 }}><Cover story={story} showText={false} sizes="64px" /></div>
                  <div><div className="t">{story.title}</div><div className="c">Chapter {progress.chapter} of {story.chapterCount} · {progress.percent}%</div><div className="bar"><i style={{ width: `${Math.round(((progress.chapter - 1 + progress.percent / 100) / Math.max(1, story.chapterCount)) * 100)}%` }} /></div></div>
                  <span className="play" aria-hidden="true"><Play size={16} fill="currentColor" /></span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {featured ? (
          <section className="section reveal" style={{ marginTop: reading.length ? 52 : 28 }}>
            <p className="eyebrow" style={{ marginBottom: 14 }}>Editor's pick this week</p>
            <Link href={`/book/${featured.slug}`} className="feature">
              <Cover story={featured} sizes="150px" eager />
              <div>
                <span className="muted" style={{ fontSize: 12.5 }}>{featured.category}</span>
                <h3 className="h3" style={{ marginTop: 6 }}>{featured.title}</h3>
                <p>{featured.description}</p>
                <div className="row" style={{ fontSize: 12.5, color: "var(--muted)", gap: 14 }}><Stars value={featured.rating} /><span>{fmt(featured.reads)} reads</span><span className="hide-mob">{featured.chapterCount} chapters</span></div>
              </div>
            </Link>
          </section>
        ) : null}

        <section className="section reveal">
          <div className="section-head"><div><h2 className="h2">Trending <em>now</em></h2><p>What Blossom is reading this week</p></div><Link href="/discover?sort=trending" className="link-more">See all <ChevronRight size={15} /></Link></div>
          {trending.loading ? <ShelfSkeleton /> : (
            <div className="ranked">
              {t.slice(0, 6).map((s, i) => (
                <Link key={s.id} href={`/book/${s.slug}`} className="rank">
                  <span className="n">{i + 1}</span>
                  <Cover story={s} showText={false} sizes="56px" />
                  <div><div className="t">{s.title}</div><div className="a">{s.authorName} · {s.category}</div><div className="s"><span><BookOpen size={12} /> {fmt(s.reads)}</span><span><Heart size={12} /> {fmt(s.likes)}</span>{s.ratingCount ? <span><Star size={12} /> {s.rating.toFixed(1)}</span> : null}</div></div>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="section reveal">
          <div className="section-head"><div><h2 className="h2">New <em>chapters</em></h2><p>Fresh from the writers' desks</p></div><Link href="/discover?sort=new" className="link-more">See all <ChevronRight size={15} /></Link></div>
          {fresh.loading ? <ShelfSkeleton /> : <div className="shelf">{(fresh.data ?? []).map((s) => <BookCard key={s.id} story={s} />)}</div>}
        </section>

        <section className="section reveal">
          <div className="section-head"><div><h2 className="h2">Browse by <em>genre</em></h2></div><Link href="/discover" className="link-more">All genres <ChevronRight size={15} /></Link></div>
          <div className="genres">
            {(genres.data ?? []).slice(0, 8).map((g) => (
              <Link key={g.name} href={`/discover?genre=${encodeURIComponent(g.name)}`} className="genre">
                {genreArt[g.name] ? <img src={`/art/cover-${genreArt[g.name]}-240.webp`} alt="" loading="lazy" /> : null}
                <b>{g.name}</b><small>{g.count} {g.count === 1 ? "story" : "stories"}</small>
              </Link>
            ))}
          </div>
        </section>

        <section className="section reveal">
          <div className="section-head"><div><h2 className="h2">Highest <em>rated</em></h2><p>Loved by readers, start to finish</p></div></div>
          {top.loading ? <ShelfSkeleton /> : <div className="shelf">{(top.data ?? []).map((s) => <BookCard key={s.id} story={s} />)}</div>}
        </section>

        <section className="section reveal">
          <div className="section-head"><div><h2 className="h2">Writers to <em>follow</em></h2><p>Their new chapters land in your feed</p></div><Link href="/community" className="link-more">Community <ChevronRight size={15} /></Link></div>
          <div className="writers">
            {(writers.data ?? []).slice(0, 6).map((w) => (
              <div key={w.id} className="wcard">
                <Link href={`/writers/${w.handle}`} className="row"><Avatar name={w.name} hue={w.hue} /><div><div className="name">{w.name}</div><div className="loc">{w.location} · {fmt(w.followers)} followers</div></div></Link>
                <p>{w.bio}</p>
                <FollowButton writer={w} small />
              </div>
            ))}
          </div>
        </section>

        {journals.length ? (
          <section className="section reveal">
            <div className="section-head"><div><h2 className="h2">From the <em>journal</em></h2><p>Reflections from the community</p></div><Link href="/community" className="link-more">More <ChevronRight size={15} /></Link></div>
            <div className="feed" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))" }}>
              {journals.map((f) => f.kind === "journal" ? (
                <Link key={f.id} href={`/journal/${f.journal.slug}`} className="post">
                  <div className="post-head"><Avatar name={f.author.name} hue={f.author.hue} size="sm" /><div><div className="who">{f.author.name}</div><div className="when">{f.journal.category} · {timeAgo(f.at)}</div></div></div>
                  <h3>{f.journal.title}</h3><p>{f.journal.excerpt}</p>
                </Link>
              ) : null)}
            </div>
          </section>
        ) : null}

        <section className="section reveal">
          <div className="band">
            <img src="/art/studio-1280.webp" srcSet="/art/studio-768.webp 768w, /art/studio-1280.webp 1280w" sizes="(min-width:1200px) 1120px, 100vw" alt="" loading="lazy" />
            <div>
              <p className="eyebrow">For writers</p>
              <h2 className="h1" style={{ marginTop: 12 }}>Your story deserves <em>readers.</em></h2>
              <p className="lead" style={{ marginTop: 12 }}>Publish chapter by chapter, grow followers, and hear from readers on every page. Free, and built for writing on your phone.</p>
              <Link href="/studio" className="btn btn-primary" style={{ marginTop: 22 }}>Open the Studio <ArrowRight size={16} /></Link>
            </div>
          </div>
        </section>
      </div>
    </Shell>
  );
}
