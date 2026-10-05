import { useEffect, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import { Search, X } from "lucide-react";
import { db, type Sort } from "@/data";
import { useData } from "@/data/store";
import { Shell } from "@/components/Shell";
import { Avatar, BookCard, fmt } from "@/components/ui";

export default function Discover() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const [q, setQ] = useState(params.get("q") ?? "");
  const [genre, setGenre] = useState(params.get("genre") ?? "");
  const [sort, setSort] = useState<Sort>((params.get("sort") as Sort) || "trending");
  const [debounced, setDebounced] = useState(q);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { const p = new URLSearchParams(search); setQ(p.get("q") ?? ""); setDebounced(p.get("q") ?? ""); if (p.get("genre")) setGenre(p.get("genre")!); if (p.get("sort")) setSort(p.get("sort") as Sort); if (p.get("focus")) inputRef.current?.focus(); }, [search]);
  useEffect(() => { const t = setTimeout(() => setDebounced(q), 220); return () => clearTimeout(t); }, [q]);
  useEffect(() => { const p = new URLSearchParams(); if (debounced) p.set("q", debounced); if (genre) p.set("genre", genre); if (sort !== "trending") p.set("sort", sort); const qs = p.toString(); window.history.replaceState(null, "", `/discover${qs ? `?${qs}` : ""}`); }, [debounced, genre, sort]);
  const genres = useData("genres", () => db.genres());
  const results = useData(`list:${debounced}:${genre}:${sort}`, () => db.listStories({ query: debounced || undefined, category: genre || undefined, sort }));
  const writers = useData("writers", () => db.writers());
  const matchedWriters = debounced ? (writers.data ?? []).filter((w) => `${w.name} ${w.handle} ${w.location}`.toLowerCase().includes(debounced.toLowerCase())) : [];
  const list = results.data ?? [];
  return (
    <Shell>
      <div className="wrap" style={{ paddingTop: 28 }}>
        <p className="eyebrow">Discover</p>
        <h1 className="h1" style={{ marginTop: 12 }}>Find your next <em>favourite.</em></h1>
        <form onSubmit={(e) => { e.preventDefault(); inputRef.current?.blur(); }} role="search" style={{ position: "relative", marginTop: 22 }}>
          <Search size={18} style={{ position: "absolute", left: 16, top: 15, color: "var(--muted)" }} />
          <input ref={inputRef} className="input" style={{ paddingLeft: 46, height: 50, borderRadius: 999 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Title, writer, genre or place" aria-label="Search stories" enterKeyHint="search" />
          {q ? <button type="button" aria-label="Clear search" onClick={() => setQ("")} style={{ position: "absolute", right: 14, top: 13, color: "var(--muted)" }}><X size={20} /></button> : null}
        </form>
        <div className="chips" style={{ marginTop: 18 }}>
          <button className={`chip ${!genre ? "on" : ""}`} onClick={() => setGenre("")}>All</button>
          {(genres.data ?? []).map((g) => <button key={g.name} className={`chip ${genre === g.name ? "on" : ""}`} onClick={() => setGenre(genre === g.name ? "" : g.name)}>{g.name} <small>{g.count}</small></button>)}
        </div>
        <div className="row" style={{ marginTop: 20, justifyContent: "space-between", flexWrap: "wrap" }}>
          <div className="tabs" role="tablist" aria-label="Sort">
            {(["trending", "new", "top"] as const).map((s) => <button key={s} role="tab" aria-selected={sort === s} className={sort === s ? "on" : ""} onClick={() => setSort(s)}>{s === "trending" ? "Trending" : s === "new" ? "New" : "Top rated"}</button>)}
          </div>
          <span className="muted" style={{ fontSize: 13 }}>{results.loading ? "Searching…" : `${list.length} ${list.length === 1 ? "story" : "stories"}`}</span>
        </div>

        {matchedWriters.length ? (
          <div style={{ marginTop: 26 }}>
            <h2 className="h3" style={{ marginBottom: 12 }}>Writers</h2>
            <div className="stack">{matchedWriters.map((w) => <Link key={w.id} href={`/writers/${w.handle}`} className="cont" style={{ gridTemplateColumns: "44px 1fr" }}><Avatar name={w.name} hue={w.hue} /><div><div className="t">{w.name}</div><div className="c">{w.location} · {fmt(w.followers)} followers</div></div></Link>)}</div>
          </div>
        ) : null}

        <div style={{ marginTop: 28 }}>
          {list.length ? <div className="grid-books">{list.map((s, i) => <BookCard key={s.id} story={s} eager={i < 4} />)}</div>
            : !results.loading ? <div className="empty"><h2 className="h2">Nothing <em>yet</em></h2><p>No stories match "{debounced}". Try a genre, a city like Lagos or Kano, or a writer's name.</p><button className="btn btn-ghost" onClick={() => { setQ(""); setGenre(""); }}>Clear filters</button></div> : null}
        </div>
      </div>
    </Shell>
  );
}
