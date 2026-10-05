import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { Bell, Compass, Home, Library, PenLine, Search, UserRound, Users } from "lucide-react";
import { db } from "@/data";
import { useData } from "@/data/store";
import { useSession } from "./session";
import { Avatar, Logo } from "./ui";

function TopBar() {
  const [loc, nav] = useLocation();
  const { me, openAuth } = useSession();
  const [scrolled, setScrolled] = useState(false);
  const [q, setQ] = useState("");
  const { data: notes } = useData(me ? "notifications" : null, () => db.notifications());
  const unread = (notes ?? []).some((n) => !n.read);
  useEffect(() => { const on = () => setScrolled(window.scrollY > 8); on(); window.addEventListener("scroll", on, { passive: true }); return () => window.removeEventListener("scroll", on); }, []);
  const is = (p: string) => (p === "/" ? loc === "/" : loc.startsWith(p));
  return (
    <header className={`topbar ${scrolled ? "scrolled" : ""}`}>
      <div className="wrap">
        <Link href="/" className="brand" aria-label="Blossom Books home"><Logo /><b>Blossom <i>Books</i></b></Link>
        <nav className="topnav" aria-label="Main">
          <Link href="/" className={is("/") ? "on" : ""}>Home</Link>
          <Link href="/discover" className={is("/discover") ? "on" : ""}>Discover</Link>
          <Link href="/community" className={is("/community") ? "on" : ""}>Community</Link>
          <Link href="/library" className={is("/library") ? "on" : ""}>Library</Link>
          <Link href="/studio" className={is("/studio") ? "on" : ""}>Write</Link>
        </nav>
        <div className="top-actions">
          <form className="top-search" onSubmit={(e) => { e.preventDefault(); nav(`/discover?q=${encodeURIComponent(q)}`); }} role="search">
            <Search size={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search stories, writers" aria-label="Search" />
          </form>
          <Link href="/discover?focus=1" className="icon-btn hide-desk" aria-label="Search"><Search size={20} /></Link>
          <Link href="/community" className="icon-btn hide-desk" aria-label="Community"><Users size={20} /></Link>
          {me ? <Link href="/notifications" className="icon-btn" aria-label="Notifications"><Bell size={20} />{unread ? <span className="dot" /> : null}</Link> : null}
          {me ? <Link href="/profile" className="hide-mob" aria-label="Your profile" style={{ marginLeft: 6 }}><Avatar name={me.name} hue={me.hue} size="sm" /></Link>
              : <button className="btn btn-light btn-sm" style={{ marginLeft: 6 }} onClick={() => openAuth("Join Blossom Books")}>Sign in</button>}
        </div>
      </div>
    </header>
  );
}

function BottomNav() {
  const [loc] = useLocation();
  const is = (p: string) => (p === "/" ? loc === "/" : loc.startsWith(p));
  return (
    <nav className="botnav" aria-label="Main">
      <Link href="/" className={is("/") ? "on" : ""}><Home size={21} />Home</Link>
      <Link href="/discover" className={is("/discover") ? "on" : ""}><Compass size={21} />Discover</Link>
      <Link href="/studio" className="write" aria-label="Write"><span><PenLine size={20} /></span></Link>
      <Link href="/library" className={is("/library") ? "on" : ""}><Library size={21} />Library</Link>
      <Link href="/profile" className={is("/profile") || is("/notifications") ? "on" : ""}><UserRound size={21} />You</Link>
    </nav>
  );
}

/** "Get the Android app": shown on the web, hidden inside the installed app (it opens with ?app=android). */
export const APK_PATH = "/download/blossom-books.apk";
function AndroidAppLink() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let inApp = false;
    try {
      inApp = localStorage.getItem("bb-in-app") === "1" || /[?&]app=android/.test(location.search) || (document.referrer || "").indexOf("android-app://") === 0;
      if (inApp) localStorage.setItem("bb-in-app", "1");
    } catch { /* storage blocked: still offer the app */ }
    setShow(!inApp);
  }, []);
  if (!show) return null;
  return <a href={APK_PATH} className="footer-app" download="blossom-books.apk">Get the Android app</a>;
}

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <span className="brand"><Logo size={22} /><b style={{ fontSize: 19 }}>Blossom <i>Books</i></b></span>
        <Link href="/discover">Discover</Link><Link href="/studio">Write</Link><Link href="/community">Community</Link><Link href="/guidelines">Community guidelines</Link><Link href="/privacy">Privacy</Link><Link href="/delete-account">Delete account</Link>
        <span className="spacer" />
        <AndroidAppLink />
        <span>A Blossom studio product · Made in Nigeria</span>
      </div>
    </footer>
  );
}

export function Shell({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  const [loc] = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [loc]);
  return <><TopBar /><main className="page">{children}{bare ? null : <Footer />}</main><BottomNav /></>;
}
