import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Bell, BookOpen, ChevronRight, Feather, Heart, LogOut, MessageCircle, PenLine, Shield, Trash2, UserPlus, Sparkles } from "lucide-react";
import { db, isDemo } from "@/data";
import { useData } from "@/data/store";
import { Shell } from "@/components/Shell";
import { useSession } from "@/components/session";
import { Avatar, Sheet, timeAgo, useToast } from "@/components/ui";

export default function Profile() {
  const { me, openAuth } = useSession();
  const [, nav] = useLocation();
  const toast = useToast();
  const lib = useData(me ? "library" : null, () => db.library());
  const books = useData(me ? "mybooks" : null, () => db.myBooks());
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(""); const [bio, setBio] = useState(""); const [loc, setLoc] = useState("");
  if (!me) return (
    <Shell>
      <div className="wrap" style={{ paddingTop: 40 }}>
        <div className="empty"><Sparkles size={26} style={{ color: "var(--rose)" }} /><h1 className="h2" style={{ marginTop: 10 }}>Your corner of <em>Blossom</em></h1><p>Your library, your stories, the writers you follow, all in one place.</p><button className="btn btn-primary" onClick={() => openAuth("Join Blossom Books")}>Sign in</button></div>
        <div style={{ marginTop: 24 }}><Link href="/guidelines" className="list-link"><Shield size={18} /> Community guidelines<ChevronRight size={16} /></Link><Link href="/privacy" className="list-link"><Shield size={18} /> Privacy<ChevronRight size={16} /></Link></div>
      </div>
    </Shell>
  );
  const published = (books.data ?? []).filter((b) => b.status === "published").length;
  return (
    <Shell>
      <div className="wrap" style={{ maxWidth: 760 }}>
        <section className="prof">
          <Avatar name={me.name} hue={me.hue} size="lg" />
          <div><h1 className="h1">{me.name}</h1><p className="muted" style={{ margin: "6px 0 0", fontSize: 14 }}>@{me.handle}{me.location ? ` · ${me.location}` : ""}</p></div>
          {me.bio ? <p className="bio">{me.bio}</p> : null}
          <div className="nums"><div><b>{(lib.data?.reading.length ?? 0) + (lib.data?.finished.length ?? 0)}</b>reading</div><div><b>{lib.data?.saved.length ?? 0}</b>saved</div><div><b>{published}</b>published</div></div>
          <button className="btn btn-ghost btn-sm" onClick={() => { setName(me.name); setBio(me.bio); setLoc(me.location); setEdit(true); }}>Edit profile</button>
        </section>
        <div style={{ marginTop: 20 }}>
          <Link href="/notifications" className="list-link"><Bell size={18} /> Notifications<ChevronRight size={16} /></Link>
          <Link href="/library" className="list-link"><BookOpen size={18} /> My library<ChevronRight size={16} /></Link>
          <Link href="/studio" className="list-link"><PenLine size={18} /> Writer Studio<ChevronRight size={16} /></Link>
          <Link href={`/writers/${me.handle}`} className="list-link"><Feather size={18} /> View my public page<ChevronRight size={16} /></Link>
          <Link href="/guidelines" className="list-link"><Shield size={18} /> Community guidelines<ChevronRight size={16} /></Link>
          <button className="list-link" style={{ width: "100%" }} onClick={async () => { await db.signOut(); toast("Signed out"); nav("/"); }}><LogOut size={18} /> Sign out<ChevronRight size={16} /></button>
          <Link href="/delete-account" className="list-link" style={{ color: "#f0a0a0" }}><Trash2 size={18} /> Delete account<ChevronRight size={16} /></Link>
        </div>
        {isDemo ? <div className="demo-note" style={{ marginTop: 22 }}><Sparkles size={15} /><span>Preview mode: your account lives on this device. When Blossom Books connects its live database, accounts sync across devices with Google sign-in.</span></div> : null}
      </div>
      <Sheet open={edit} onClose={() => setEdit(false)} label="Edit profile">
        <h2 className="h2">Edit <em>profile</em></h2>
        <div className="stack" style={{ marginTop: 16 }}>
          <label className="field"><span>Name</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></label>
          <label className="field"><span>Location</span><input className="input" value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="e.g. Ibadan, Oyo" maxLength={80} /></label>
          <label className="field"><span>Bio</span><textarea className="textarea" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A line about you and what you love to read or write" maxLength={300} /></label>
          <button className="btn btn-primary btn-block" disabled={!name.trim()} onClick={async () => { await db.updateMe({ name: name.trim(), bio, location: loc }); setEdit(false); toast("Profile updated"); }}>Save</button>
        </div>
      </Sheet>
    </Shell>
  );
}

const icons = { like: Heart, comment: MessageCircle, follow: UserPlus, chapter: PenLine, system: Sparkles };
export function Notifications() {
  const { me, openAuth } = useSession();
  const { data } = useData(me ? "notifications" : null, () => db.notifications());
  const list = data ?? [];
  return (
    <Shell>
      <div className="wrap" style={{ maxWidth: 720, paddingTop: 28 }}>
        <div className="row"><h1 className="h1" style={{ flex: 1 }}>Notifications</h1>{list.some((n) => !n.read) ? <button className="btn btn-ghost btn-sm" onClick={() => db.markNotificationsRead()}>Mark all read</button> : null}</div>
        {!me ? <div className="empty" style={{ marginTop: 20 }}><p>Sign in to hear when writers you follow publish.</p><button className="btn btn-primary" onClick={() => openAuth()}>Sign in</button></div> : (
          <div style={{ marginTop: 16 }}>
            {list.map((n) => { const I = icons[n.kind]; return <Link key={n.id} href={n.href} className={`notif ${n.read ? "" : "unread"}`}><span className="ic"><I size={16} /></span><div><p>{n.message}</p><small>{timeAgo(n.at)}</small></div></Link>; })}
            {!list.length ? <div className="empty"><p>Nothing yet. Follow writers and like chapters to get started.</p></div> : null}
          </div>
        )}
      </div>
    </Shell>
  );
}
