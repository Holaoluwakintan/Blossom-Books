import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { Search } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";

/**
 * Header search that actually searches: typing updates an optional
 * controlled value (Discover live-filter), submitting navigates to
 * /discover?q=... from anywhere. ⌘K / Ctrl-K focuses the input.
 */
export function HeaderSearch({
  value,
  onChange,
  placeholder = "Search stories",
}: {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
}) {
  const [, navigate] = useLocation();
  const [internal, setInternal] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const current = value ?? internal;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <form
      className="header-search"
      role="search"
      onSubmit={event => {
        event.preventDefault();
        const query = current.trim();
        navigate(
          query ? `/discover?q=${encodeURIComponent(query)}` : "/discover"
        );
      }}
    >
      <Search size={16} aria-hidden />
      <input
        ref={inputRef}
        aria-label="Search stories"
        value={current}
        onChange={event => {
          setInternal(event.target.value);
          onChange?.(event.target.value);
        }}
        placeholder={placeholder}
      />
      <kbd aria-hidden>⌘ K</kbd>
    </form>
  );
}

/**
 * Avatar account menu. Clicking the avatar opens a menu — it never
 * signs the user out by itself.
 */
export function AccountMenu() {
  const { user, isAuthenticated, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!isAuthenticated) {
    return (
      <button className="text-button sign-in" onClick={() => startLogin()}>
        Sign in
      </button>
    );
  }

  const isAdmin = (user as { role?: string } | null)?.role === "admin";
  return (
    <div className="account-menu" ref={rootRef}>
      <button
        className="avatar-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${user?.name ?? "your account"}`}
        onClick={() => setOpen(value => !value)}
      >
        {(user?.name ?? "M").slice(0, 1).toUpperCase()}
      </button>
      {open && (
        <div className="account-menu-panel" role="menu">
          <p className="account-menu-name">{user?.name ?? "Your account"}</p>
          <Link href="/profile" role="menuitem" onClick={() => setOpen(false)}>
            Profile
          </Link>
          <Link href="/library" role="menuitem" onClick={() => setOpen(false)}>
            My library
          </Link>
          <Link href="/create" role="menuitem" onClick={() => setOpen(false)}>
            Writer Studio
          </Link>
          <Link
            href="/studio/books"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            Book Studio
          </Link>
          {isAdmin && (
            <Link
              href="/admin/books"
              role="menuitem"
              onClick={() => setOpen(false)}
            >
              Admin
            </Link>
          )}
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void logout();
            }}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

/** Site footer with trust/policy links, shown on every shell. */
export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer-inner">
        <div>
          <strong>Blossom Books</strong>
          <p>
            A community where Christian writers publish — books by many authors,
            hosted by Blossom.
          </p>
        </div>
        <nav aria-label="Footer">
          <Link href="/discover">Discover</Link>
          <Link href="/community">Community</Link>
          <Link href="/community-guidelines">Community Guidelines</Link>
          <Link href="/privacy">Privacy Policy</Link>
          <Link href="/terms">Terms of Use</Link>
          <Link href="/copyright">Copyright &amp; Takedown</Link>
          <Link href="/delete-account">Delete your account</Link>
        </nav>
      </div>
    </footer>
  );
}
