import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Sparkles } from "lucide-react";
import { db, isDemo, type Me } from "@/data";
import { useData } from "@/data/store";
import { Logo, Sheet, useToast } from "./ui";

type Session = { me: Me | null | undefined; loading: boolean; requireAuth: (why?: string) => boolean; openAuth: (why?: string) => void };
const Ctx = createContext<Session>({ me: undefined, loading: true, requireAuth: () => false, openAuth: () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const { data: me, loading } = useData("me", () => db.me());
  const [why, setWhy] = useState<string | null>(null);
  const [name, setName] = useState("");
  const toast = useToast();
  const openAuth = useCallback((reason?: string) => { if (!isDemo) { void db.signIn(); return; } setWhy(reason ?? "Join Blossom Books"); }, []);
  const requireAuth = useCallback((reason?: string) => { if (me) return true; openAuth(reason); return false; }, [me, openAuth]);
  const submit = async () => { const m = await db.signIn(name); setWhy(null); if (m) toast(`Welcome, ${m.name.split(" ")[0]}`); };
  return (
    <Ctx.Provider value={{ me, loading, requireAuth, openAuth }}>
      {children}
      <Sheet open={why !== null} onClose={() => setWhy(null)} label="Sign in">
        <div style={{ textAlign: "center" }}>
          <Logo size={40} />
          <h2 className="h2" style={{ marginTop: 14 }}>{why}</h2>
          <p className="muted" style={{ margin: "10px auto 22px", maxWidth: "34ch", fontSize: 14.5 }}>Save books to your library, like and comment on chapters, follow writers and publish your own stories.</p>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="stack">
          <label className="field"><span>Your name</span><input className="input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Michael Olaoluwa" maxLength={60} autoComplete="name" /></label>
          <button className="btn btn-primary btn-block" type="submit" disabled={!name.trim()}>Continue</button>
        </form>
        <div className="demo-note" style={{ marginTop: 16 }}><Sparkles size={15} /><span>Preview mode: your account, library and stories are saved on this device only. Google sign-in arrives when the live database is connected.</span></div>
      </Sheet>
    </Ctx.Provider>
  );
}
export const useSession = () => useContext(Ctx);
