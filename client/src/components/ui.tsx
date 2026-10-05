import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "wouter";
import { BookOpen, Check, Heart, Star } from "lucide-react";
import type { Story, Writer } from "@/data";

export const PRESETS = [
  "radial-gradient(120% 80% at 20% 10%,#f0a3b6 0%,#7b2c48 45%,#1a0d14 100%)",
  "radial-gradient(120% 90% at 80% 0%,#e9c88f 0%,#8a5a2b 40%,#170f0a 100%)",
  "linear-gradient(160deg,#1f3a4d 0%,#0e1a24 55%,#060a0e 100%)",
  "radial-gradient(100% 70% at 50% 100%,#d06d89 0%,#3a1424 50%,#0b0a0c 100%)",
  "linear-gradient(200deg,#4b6b55 0%,#1c2a20 55%,#0a0f0b 100%)",
  "radial-gradient(90% 70% at 30% 30%,#b9a6e8 0%,#3c2d63 45%,#0f0b18 100%)",
  "linear-gradient(170deg,#f3eadb 0%,#d9c4a3 60%,#a3835a 100%)",
  "radial-gradient(120% 80% at 70% 20%,#7fb7c9 0%,#1f4e5f 45%,#08161c 100%)",
];

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <defs><linearGradient id="bbg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f6b3c5" /><stop offset="1" stopColor="#d06d89" /></linearGradient></defs>
      <path fill="url(#bbg)" d="M32 6c8.5 8.5 8.5 17 0 25.5C23.5 23 23.5 14.5 32 6Zm0 52c-8.5-8.5-8.5-17 0-25.5 8.5 8.5 8.5 17 0 25.5ZM6 32c8.5-8.5 17-8.5 25.5 0C23 40.5 14.5 40.5 6 32Zm52 0c-8.5 8.5-17 8.5-25.5 0 8.5-8.5 17-8.5 25.5 0Z" />
      <circle cx="32" cy="32" r="3.2" fill="#0b0a0c" />
    </svg>
  );
}

export function Ornament({ className = "orn" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 60 12" fill="none" aria-hidden="true"><path d="M0 6h22M38 6h22" stroke="currentColor" strokeWidth="1" /><path d="M30 1c2.4 2.4 2.4 4.8 0 7.2-2.4-2.4-2.4-4.8 0-7.2Zm0 10c-2.4-2.4-2.4-4.8 0-7.2 2.4 2.4 2.4 4.8 0 7.2ZM25 6c2.4-2.4 4.8-2.4 7.2 0-2.4 2.4-4.8 2.4-7.2 0Zm10 0c-2.4 2.4-4.8 2.4-7.2 0 2.4-2.4 4.8-2.4 7.2 0Z" fill="currentColor" /></svg>;
}

export function coverSources(url: string | null) {
  if (!url) return null;
  if (url.startsWith("/art/") && !/\.(webp|jpe?g|png)$/.test(url)) return { src: `${url}-480.webp`, srcSet: `${url}-240.webp 240w, ${url}-480.webp 480w, ${url}-720.webp 720w` };
  return { src: url, srcSet: undefined };
}

export function Cover({ story, sizes = "(min-width:900px) 184px, 40vw", eager = false, showText = true }: { story: Pick<Story, "title" | "subtitle" | "authorName" | "coverUrl" | "coverPreset">; sizes?: string; eager?: boolean; showText?: boolean }) {
  const srcs = coverSources(story.coverUrl);
  return (
    <div className="cover">
      {srcs ? <img src={srcs.src} srcSet={srcs.srcSet} sizes={sizes} alt="" loading={eager ? "eager" : "lazy"} decoding="async" fetchPriority={eager ? "high" : "auto"} /> : <div className="cover-preset" style={{ background: PRESETS[(story.coverPreset ?? 0) % PRESETS.length] }} />}
      {showText && (
        <div className="cover-text">
          <div className="cover-title">{story.title}</div>
          {story.subtitle ? <div className="cover-sub">{story.subtitle}</div> : null}
          <div className="cover-author">{story.authorName}</div>
        </div>
      )}
    </div>
  );
}

export const fmt = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K` : String(n));
export function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
export const readTime = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h ${min % 60}m` : `${min} min`);

export function BookCard({ story, eager }: { story: Story; eager?: boolean }) {
  return (
    <Link href={`/book/${story.slug}`} className="bcard">
      <Cover story={story} eager={eager} />
      <div className="meta">
        <div className="t">{story.title}</div>
        <div className="a">{story.authorName}</div>
        <div className="s"><span><BookOpen size={12} /> {fmt(story.reads)}</span><span><Heart size={12} /> {fmt(story.likes)}</span>{story.ratingCount ? <span><Star size={12} /> {story.rating.toFixed(1)}</span> : null}</div>
      </div>
    </Link>
  );
}

export function Avatar({ name, hue, size = "" }: { name: string; hue: number; size?: "" | "sm" | "lg" }) {
  const initials = name.split(/\s+/).filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  return <span className={`avatar ${size}`} style={{ background: `linear-gradient(135deg, hsl(${hue} 62% 78%), hsl(${(hue + 30) % 360} 45% 58%))` }} aria-hidden="true">{initials}</span>;
}

export function Stars({ value, size = 13 }: { value: number; size?: number }) {
  return <span className="stars" aria-label={`${value.toFixed(1)} out of 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={size} className={i <= Math.round(value) ? "" : "off"} fill="currentColor" strokeWidth={0} />)}</span>;
}

export function WriterLink({ w, children }: { w: Pick<Writer, "handle" | "id">; children: ReactNode }) {
  return <Link href={`/writers/${w.handle}`}>{children}</Link>;
}

/* ---------- sheet ---------- */
export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return <><div className="scrim" onClick={onClose} /><div className="sheet" role="dialog" aria-modal="true" aria-label={label}><div className="grab" />{children}</div></>;
}

/* ---------- toasts ---------- */
type ToastItem = { id: number; text: string };
const ToastCtx = createContext<(text: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const seq = useRef(0);
  const push = useCallback((text: string) => {
    const id = ++seq.current;
    setItems((x) => [...x.slice(-2), { id, text }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 2600);
  }, []);
  return <ToastCtx.Provider value={push}>{children}<div className="toasts" role="status" aria-live="polite">{items.map((t) => <div className="toast" key={t.id}><Check size={16} />{t.text}</div>)}</div></ToastCtx.Provider>;
}
export const useToast = () => useContext(ToastCtx);

/* ---------- reveal on scroll ---------- */
export function useReveal() {
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>(".reveal:not(.in)");
    if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
    const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }), { rootMargin: "0px 0px -8% 0px" });
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  });
}

export function Skeleton({ h = 16, w = "100%", r }: { h?: number | string; w?: number | string; r?: number }) {
  return <div className="skeleton" style={{ height: h, width: w, borderRadius: r }} />;
}
export function ShelfSkeleton() {
  return <div className="shelf">{Array.from({ length: 5 }, (_, i) => <div key={i}><div className="skeleton" style={{ aspectRatio: "2/3" }} /><div style={{ marginTop: 12 }}><Skeleton h={12} w="80%" /></div></div>)}</div>;
}
