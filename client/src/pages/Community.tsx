import { useEffect, useState } from "react";
import { Link, useRoute } from "wouter";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Bookmark,
  Check,
  Compass,
  Feather,
  MoreHorizontal,
  PenLine,
  Send,
  Share2,
  Sparkles,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { AccountMenu, HeaderSearch, SiteFooter } from "@/components/AppChrome";
import { shareLink } from "@/lib/share";
import { estimateReadMinutes, splitParagraphs } from "@shared/product";
type Profile = {
  id: number;
  name: string;
  role: string;
  followers: number;
  following: boolean;
  latestJournal?: string;
};
type FeedItem = {
  id: number;
  kind: "journal" | "announcement" | "book";
  slug?: string;
  title: string;
  excerpt: string;
  category: string;
  publishedAt: string | Date;
  author: { id: number; name: string; role: string; initials: string };
};
const fallbackCover =
  "https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=900&q=85";

function formatTime(value: string | Date) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
function setSocialMeta(title: string, description: string) {
  const url = window.location.href;
  document.title = `${title} · Blossom Books`;
  const values: Array<[string, string, string]> = [
    ["name", "description", description],
    ["property", "og:title", title],
    ["property", "og:description", description],
    ["property", "og:url", url],
    ["property", "og:site_name", "Blossom Books"],
    ["name", "twitter:card", "summary"],
    ["name", "twitter:title", title],
    ["name", "twitter:description", description],
  ];
  values.forEach(([attribute, key, content]) => {
    let node = document.head.querySelector(
      `meta[${attribute}="${key}"]`
    ) as HTMLMetaElement | null;
    if (!node) {
      node = document.createElement("meta");
      node.setAttribute(attribute, key);
      document.head.appendChild(node);
    }
    node.content = content;
  });
  return () => {
    document.title = "Blossom Books — Find your next favorite";
  };
}
async function sharePublicPage(title: string, text: string, url?: string) {
  const outcome = await shareLink({
    title,
    text,
    url: url ?? window.location.href,
  });
  if (outcome === "copied")
    toast("Share link copied", { icon: <Share2 size={14} /> });
  else if (outcome === "failed")
    toast("Could not copy the link — copy it from the address bar");
}
function initials(name: string) {
  return name
    .split(" ")
    .map(part => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
function CommunityHeader() {
  return (
    <header className="app-header">
      <div className="header-inner">
        <Link href="/" className="brand-lockup">
          <span className="brand-mark">
            <span />
          </span>
          <span className="brand-name">
            Blossom <em>Books</em>
          </span>
        </Link>
        <nav className="desktop-nav">
          <Link href="/">Home</Link>
          <Link href="/discover">Discover</Link>
          <Link href="/community" className="community-nav-active">
            Community
          </Link>
          <Link href="/create" className="nav-create">
            <PenLine size={15} /> Write
          </Link>
        </nav>
        <div className="header-actions">
          <Link
            href="/notifications"
            className="notification-button"
            aria-label="Notifications"
          >
            <Bell size={17} />
            <span />
          </Link>
          <HeaderSearch placeholder="Search Blossom" />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}
function BottomNav() {
  return (
    <nav className="bottom-nav">
      <Link href="/">
        ⌂<span>Home</span>
      </Link>
      <Link href="/discover">
        ⌕<span>Discover</span>
      </Link>
      <Link href="/create" className="bottom-create">
        <span>
          <PenLine size={20} />
        </span>
        <small>Write</small>
      </Link>
      <Link href="/community" className="community-nav-active">
        ◌<span>Community</span>
      </Link>
      <Link href="/profile">
        ♙<span>Profile</span>
      </Link>
    </nav>
  );
}
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell community-shell">
      <CommunityHeader />
      {children}
      <SiteFooter />
      <BottomNav />
    </div>
  );
}
function Avatar({ name, large = false }: { name: string; large?: boolean }) {
  return (
    <span
      className={`community-avatar ${large ? "community-avatar-large" : ""}`}
      style={{ background: "#dce6df", color: "#557461" }}
    >
      {initials(name)}
    </span>
  );
}
function FollowButton({
  profile,
  onChanged,
}: {
  profile: Profile;
  onChanged: () => void;
}) {
  const { isAuthenticated } = useAuth();
  const follow = trpc.community.toggleFollow.useMutation({
    onSuccess: () => {
      onChanged();
      toast(
        profile.following
          ? `Unfollowed ${profile.name}`
          : `You are now following ${profile.name}`,
        {
          icon: profile.following ? (
            <UserPlus size={14} />
          ) : (
            <Check size={14} />
          ),
        }
      );
    },
    onError: error => toast(error.message || "Sign in to follow writers"),
  });
  return (
    <button
      className={`follow-button ${profile.following ? "following" : ""}`}
      disabled={follow.isPending}
      onClick={() => {
        if (!isAuthenticated) return startLogin();
        follow.mutate({ writerId: profile.id });
      }}
    >
      {profile.following ? (
        <>
          <Check size={14} /> Following
        </>
      ) : (
        <>
          <UserPlus size={14} /> Follow
        </>
      )}
    </button>
  );
}
function FeedCard({
  item,
  onReport,
  saved,
  onToggleSave,
}: {
  item: FeedItem;
  onReport: (target: { id: number; kind: FeedItem["kind"] }) => void;
  saved: boolean;
  onToggleSave: (storyId: number) => void;
}) {
  const href =
    item.kind === "journal"
      ? `/journal/${item.slug}`
      : item.kind === "book"
        ? `/book/${item.slug}`
        : "/community";
  const label =
    item.kind === "journal"
      ? "New journal"
      : item.kind === "book"
        ? "New story"
        : "Writer announcement";
  return (
    <article className="feed-card">
      <div className="feed-card-header">
        <Avatar name={item.author.name} />
        <div>
          <Link href={`/authors/${item.author.id}`} className="feed-author">
            {item.author.name}
          </Link>
          <p>
            {item.author.role} · {formatTime(item.publishedAt)}
          </p>
        </div>
        <button
          className="feed-more"
          aria-label="Report this content"
          onClick={() => onReport({ id: item.id, kind: item.kind })}
        >
          <MoreHorizontal size={17} />
        </button>
      </div>
      <div className="feed-type">
        <Feather size={14} /> {label}
      </div>
      <Link href={href}>
        <h2>{item.title}</h2>
        <p className="feed-excerpt">{item.excerpt}</p>
      </Link>
      <div className="feed-card-footer">
        <span>{item.category}</span>
        <span className="feed-actions">
          {item.kind === "book" && (
            <button aria-pressed={saved} onClick={() => onToggleSave(item.id)}>
              <Bookmark size={15} fill={saved ? "currentColor" : "none"} />{" "}
              {saved ? "Saved" : "Save"}
            </button>
          )}
          <button
            onClick={() =>
              void sharePublicPage(
                item.title,
                item.excerpt,
                `${window.location.origin}${href}`
              )
            }
          >
            <Share2 size={15} /> Share
          </button>
        </span>
      </div>
    </article>
  );
}

export default function Community() {
  const { isAuthenticated } = useAuth();
  const [tab, setTab] = useState<"following" | "discover">("discover");
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerType, setComposerType] = useState<"journal" | "announcement">(
    "journal"
  );
  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [draft, setDraft] = useState("");
  const [reportTarget, setReportTarget] = useState<{
    id: number;
    kind: FeedItem["kind"];
  } | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const feedQuery = trpc.community.feed.useQuery({ mode: tab });
  const profilesQuery = trpc.community.profiles.useQuery();
  const utils = trpc.useUtils();
  const journalMutation = trpc.community.createJournal.useMutation({
    onSuccess: () => {
      void utils.community.feed.invalidate();
      setTitle("");
      setExcerpt("");
      setDraft("");
      setComposerOpen(false);
      toast("Journal published to your community", {
        icon: <Check size={14} />,
      });
    },
    onError: error => toast(error.message || "Could not publish journal"),
  });
  const savedQuery = trpc.reader.library.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const toggleSave = trpc.reader.toggleSave.useMutation({
    onSuccess: result => {
      void savedQuery.refetch();
      toast(
        result.saved ? "Saved to your library" : "Removed from your library",
        {
          icon: <Bookmark size={14} />,
        }
      );
    },
    onError: error => toast(error.message),
  });
  const announcementMutation = trpc.community.createAnnouncement.useMutation({
    onSuccess: () => {
      void utils.community.feed.invalidate();
      setDraft("");
      setComposerOpen(false);
      toast("Announcement shared with your followers", {
        icon: <Check size={14} />,
      });
    },
    onError: error => toast(error.message || "Could not publish announcement"),
  });
  const reportMutation = trpc.community.report.useMutation({
    onSuccess: () => {
      setReportOpen(false);
      toast("Report submitted for review");
    },
    onError: error => toast(error.message || "Could not submit report"),
  });
  const feed = (feedQuery.data ?? []) as FeedItem[];
  const profiles = (profilesQuery.data ?? []) as Profile[];
  const loading = feedQuery.isLoading || profilesQuery.isLoading;
  const followingCount = profiles.filter(profile => profile.following).length;
  const emptyCopy =
    tab === "following"
      ? isAuthenticated
        ? "Follow a writer and their new reflections will find you here."
        : "Sign in to build a feed from writers you follow."
      : "Published journals from the Blossom community will appear here.";
  return (
    <Shell>
      <main className="container community-page">
        <section className="community-intro">
          <div>
            <p className="eyebrow eyebrow-coral">
              <Users size={14} /> The Blossom community
            </p>
            <h1>
              A place to <em>belong.</em>
            </h1>
            <p>Stories are better when there are people to share them with.</p>
          </div>
          <button
            className="button button-primary"
            onClick={() => {
              if (!isAuthenticated) return startLogin();
              setComposerOpen(true);
            }}
          >
            <PenLine size={16} /> Share something
          </button>
        </section>
        <div className="community-layout">
          <div className="community-main">
            <div className="feed-tabs">
              <button
                className={tab === "following" ? "active" : ""}
                onClick={() => setTab("following")}
              >
                Following{" "}
                {followingCount > 0 && <small>{followingCount}</small>}
              </button>
              <button
                className={tab === "discover" ? "active" : ""}
                onClick={() => setTab("discover")}
              >
                Discover
              </button>
              <span className="feed-tab-note">
                Literary, not noisy <Sparkles size={13} />
              </span>
            </div>
            {composerOpen && (
              <div className="composer-card">
                <div className="composer-top">
                  <span className="mini-label">Create something</span>
                  <button
                    onClick={() => setComposerOpen(false)}
                    aria-label="Close composer"
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="composer-types">
                  <button
                    className={composerType === "journal" ? "selected" : ""}
                    onClick={() => setComposerType("journal")}
                  >
                    <Feather size={15} /> Journal
                  </button>
                  <button
                    className={
                      composerType === "announcement" ? "selected" : ""
                    }
                    onClick={() => setComposerType("announcement")}
                  >
                    <Send size={15} /> Announcement
                  </button>
                </div>
                {composerType === "journal" && (
                  <>
                    <input
                      value={title}
                      onChange={event => setTitle(event.target.value)}
                      aria-label="Give your reflection a title"
                      placeholder="Give your reflection a title"
                    />
                    <input
                      value={excerpt}
                      onChange={event => setExcerpt(event.target.value)}
                      aria-label="A short introduction for your readers"
                      placeholder="A short introduction for your readers"
                    />
                  </>
                )}
                <textarea
                  aria-label={
                    composerType === "journal"
                      ? "Journal body"
                      : "Announcement text"
                  }
                  value={draft}
                  onChange={event => setDraft(event.target.value)}
                  rows={4}
                  placeholder={
                    composerType === "journal"
                      ? "Write from where you are..."
                      : "Keep it light and useful for your readers..."
                  }
                />
                <div className="composer-footer">
                  <span>
                    <span className="status-dot" /> Protected publishing flow
                  </span>
                  <button
                    className="button button-primary"
                    disabled={
                      journalMutation.isPending ||
                      announcementMutation.isPending
                    }
                    onClick={() => {
                      if (composerType === "journal") {
                        if (!title.trim() || !excerpt.trim() || !draft.trim())
                          return toast("Add a title, introduction, and body");
                        journalMutation.mutate({
                          title,
                          excerpt,
                          body: draft,
                          publish: true,
                        });
                      } else {
                        if (!draft.trim())
                          return toast("Add a message before publishing");
                        announcementMutation.mutate({
                          body: draft,
                          publish: true,
                        });
                      }
                    }}
                  >
                    Publish <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            )}
            {loading && (
              <div className="community-empty">
                <Sparkles size={24} />
                <h3>Finding the latest words</h3>
                <p>Loading the community feed...</p>
              </div>
            )}
            {!loading && feed.length === 0 && (
              <div className="community-empty">
                <Users size={24} />
                <h3>
                  {tab === "following"
                    ? "Your circle is still growing"
                    : "The community is just beginning"}
                </h3>
                <p>{emptyCopy}</p>
                <button
                  className="button button-outline"
                  onClick={() =>
                    tab === "following"
                      ? setTab("discover")
                      : setComposerOpen(true)
                  }
                >
                  {tab === "following"
                    ? "Discover writers"
                    : isAuthenticated
                      ? "Share a journal"
                      : "Sign in to write"}
                </button>
              </div>
            )}
            {feed.map(item => (
              <FeedCard
                key={`${item.kind}-${item.id}`}
                item={item}
                saved={Boolean(
                  savedQuery.data?.some(row => row.story.id === item.id)
                )}
                onToggleSave={storyId => {
                  if (!isAuthenticated) return startLogin();
                  toggleSave.mutate({ storyId });
                }}
                onReport={target => {
                  setReportTarget(target);
                  setReportOpen(true);
                }}
              />
            ))}
            {tab === "discover" && feed.length > 0 && (
              <div className="recommendation-strip">
                <Sparkles size={18} />
                <div>
                  <span className="mini-label">Blossom recommends</span>
                  <p>
                    Stories and reflections selected for your quiet moments.
                  </p>
                </div>
                <Link href="/discover">
                  <ArrowRight size={16} />
                </Link>
              </div>
            )}
          </div>
          <aside className="community-aside">
            <div className="aside-card people-card">
              <div className="aside-heading">
                <div>
                  <span className="mini-label">People to discover</span>
                  <h3>Writers with something to say</h3>
                </div>
                <Compass size={17} />
              </div>
              {profiles.length === 0 && (
                <p className="aside-empty">
                  Writer profiles will appear as people publish on Blossom.
                </p>
              )}
              {profiles.map(profile => (
                <div className="person-row" key={profile.id}>
                  <Link href={`/authors/${profile.id}`}>
                    <Avatar name={profile.name} />
                  </Link>
                  <div>
                    <Link href={`/authors/${profile.id}`}>
                      <strong>{profile.name}</strong>
                    </Link>
                    <span>{profile.followers} followers</span>
                  </div>
                  <FollowButton
                    profile={profile}
                    onChanged={() => {
                      void profilesQuery.refetch();
                      void feedQuery.refetch();
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="aside-card guideline-card">
              <Sparkles size={17} />
              <span className="mini-label">Our community</span>
              <h3>Keep it kind. Keep it meaningful.</h3>
              <p>
                Blossom is a place for honest, respectful, literary
                conversation.
              </p>
              <Link href="/community-guidelines" className="arrow-link">
                Read the guidelines <ArrowRight size={14} />
              </Link>
            </div>
          </aside>
        </div>
      </main>
      {reportOpen && (
        <ReportModal
          targetId={reportTarget?.id ?? 0}
          onClose={() => setReportOpen(false)}
          onSubmit={reason =>
            reportMutation.mutate({
              targetType: reportTarget?.kind ?? "journal",
              targetId: reportTarget?.id ?? 0,
              reason,
            })
          }
          pending={reportMutation.isPending}
        />
      )}
    </Shell>
  );
}
function ReportModal({
  targetId: _targetId,
  onClose,
  onSubmit,
  pending,
}: {
  targetId: number;
  onClose: () => void;
  onSubmit: (
    reason:
      | "harassment"
      | "spam"
      | "inappropriate"
      | "hate"
      | "copyright"
      | "other"
  ) => void;
  pending: boolean;
}) {
  const reasons = [
    "harassment",
    "spam",
    "inappropriate",
    "hate",
    "copyright",
    "other",
  ] as const;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  return (
    <div className="community-modal-backdrop" onClick={onClose}>
      <div
        className="report-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
        onClick={event => event.stopPropagation()}
      >
        <button
          className="modal-close"
          onClick={onClose}
          aria-label="Close report dialog"
          autoFocus
        >
          <X size={17} />
        </button>
        <span className="report-icon" aria-hidden>
          !
        </span>
        <h2 id="report-modal-title">Report this content</h2>
        <p>Help us keep Blossom safe and constructive.</p>
        {reasons.map(reason => (
          <button
            className="report-option"
            disabled={pending}
            onClick={() => onSubmit(reason)}
            key={reason}
          >
            {reason[0].toUpperCase() + reason.slice(1)}
            <ArrowRight size={14} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function AuthorPage() {
  const [tab, setTab] = useState<"work" | "journal" | "about">("work");
  const [, params] = useRoute("/authors/:slug");
  const profileId = Number(params?.slug);
  const { user, isAuthenticated } = useAuth();
  const utils = trpc.useUtils();
  const blockedQuery = trpc.community.listBlocked.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const isBlocked = Boolean(
    blockedQuery.data?.some(entry => entry.id === profileId)
  );
  const blockMutation = trpc.community.block.useMutation({
    onSuccess: () => {
      void utils.community.listBlocked.invalidate();
      void utils.community.feed.invalidate();
      toast("Writer blocked. You will no longer see their posts.");
    },
    onError: error => toast(error.message || "Could not block this writer"),
  });
  const unblockMutation = trpc.community.unblock.useMutation({
    onSuccess: () => {
      void utils.community.listBlocked.invalidate();
      toast("Writer unblocked.");
    },
    onError: error => toast(error.message || "Could not unblock this writer"),
  });
  const profileQuery = trpc.community.author.useQuery(
    { id: profileId },
    { enabled: Number.isFinite(profileId) }
  );
  const profile = profileQuery.data;
  const profilesQuery = trpc.community.profiles.useQuery();
  if (profileQuery.isLoading)
    return (
      <Shell>
        <main className="container page-main">
          <div className="community-empty">
            <Sparkles size={24} />
            <h3>Loading writer profile</h3>
          </div>
        </main>
      </Shell>
    );
  if (!profile)
    return (
      <Shell>
        <main className="container page-main">
          <div className="community-empty">
            <Users size={24} />
            <h3>Writer not found</h3>
            <Link href="/community" className="button button-outline">
              Back to community
            </Link>
          </div>
        </main>
      </Shell>
    );
  if (profile.isPrivate)
    return (
      <Shell>
        <main className="container page-main">
          <div className="community-empty">
            <Users size={24} />
            <h3>
              {profile.user.name ?? "This writer"} keeps their profile private
            </h3>
            <p>Their journals, books and details are only visible to them.</p>
            <Link href="/community" className="button button-outline">
              Back to community
            </Link>
          </div>
        </main>
      </Shell>
    );
  const publicProfile: Profile = {
    id: profile.user.id,
    name: profile.user.name ?? "Blossom writer",
    role:
      profile.user.role === "admin"
        ? "Blossom creator"
        : "Reader · Story lover",
    followers: profile.followers,
    following: profile.following,
    latestJournal: profile.journals[0]?.title,
  };
  return (
    <Shell>
      <main className="container author-page">
        <Link href="/community" className="back-link">
          <ArrowLeft size={16} /> Back to community
        </Link>
        <section className="author-hero-community">
          <Avatar name={publicProfile.name} large />
          <div>
            <p className="eyebrow eyebrow-coral">{publicProfile.role}</p>
            <h1>{publicProfile.name}</h1>
            <p>{profile.user.bio || "Writer on Blossom Books"}</p>
            <div className="author-count">
              <strong>{profile.followers}</strong> followers <span>·</span>{" "}
              <strong>{profile.journals.length}</strong> published journals
            </div>
          </div>
          <div>
            <FollowButton
              profile={publicProfile}
              onChanged={() => {
                void profilesQuery.refetch();
                void profileQuery.refetch();
              }}
            />
            {isAuthenticated && user?.id !== profileId && (
              <button
                className="button button-outline"
                disabled={blockMutation.isPending || unblockMutation.isPending}
                onClick={() =>
                  isBlocked
                    ? unblockMutation.mutate({ userId: profileId })
                    : blockMutation.mutate({ userId: profileId })
                }
              >
                {isBlocked ? "Unblock writer" : "Block writer"}
              </button>
            )}
          </div>
        </section>
        <div
          className="author-tabs"
          role="tablist"
          aria-label="Author sections"
        >
          <button
            role="tab"
            aria-selected={tab === "work"}
            className={tab === "work" ? "active" : ""}
            onClick={() => setTab("work")}
          >
            Published work <small>{profile.stories.length}</small>
          </button>
          <button
            role="tab"
            aria-selected={tab === "journal"}
            className={tab === "journal" ? "active" : ""}
            onClick={() => setTab("journal")}
          >
            Journal <small>{profile.journals.length}</small>
          </button>
          <button
            role="tab"
            aria-selected={tab === "about"}
            className={tab === "about" ? "active" : ""}
            onClick={() => setTab("about")}
          >
            About
          </button>
        </div>
        <section className="author-content-grid">
          <div>
            {tab === "about" && (
              <div className="author-bio-block">
                <span className="mini-label">
                  About {publicProfile.name.split(" ")[0]}
                </span>
                <p>
                  {profile.user.bio ||
                    `${publicProfile.name} has not added a bio yet.`}
                </p>
                {profile.user.location && <p>{profile.user.location}</p>}
                {profile.user.website && (
                  <p>
                    <a
                      href={
                        profile.user.website.startsWith("http")
                          ? profile.user.website
                          : `https://${profile.user.website}`
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      {profile.user.website.replace(/^https?:\/\//, "")}
                    </a>
                  </p>
                )}
                <p>
                  {profile.followers}{" "}
                  {profile.followers === 1 ? "follower" : "followers"} ·{" "}
                  {profile.stories.length} published{" "}
                  {profile.stories.length === 1 ? "book" : "books"} ·{" "}
                  {profile.journals.length} published{" "}
                  {profile.journals.length === 1 ? "journal" : "journals"}
                </p>
              </div>
            )}
            {tab === "work" && profile.stories.length === 0 && (
              <p>No published books yet.</p>
            )}
            {tab === "work" && profile.stories.length > 0 && (
              <>
                <h2>Published stories</h2>
                <div className="author-book-list">
                  {profile.stories.map(story => (
                    <Link
                      href={`/book/${story.slug}`}
                      className="author-book-row"
                      key={story.id}
                    >
                      <div
                        className="author-book-cover"
                        style={{
                          backgroundImage: `url(${story.coverUrl || fallbackCover})`,
                        }}
                      />
                      <div>
                        <span className="mini-label">{story.category}</span>
                        <h3>{story.title}</h3>
                        <p>{story.description}</p>
                        <span className="arrow-link">
                          Read story <ArrowRight size={14} />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            )}
            {tab === "journal" && profile.journals.length === 0 && (
              <p>No published journals yet.</p>
            )}
            {tab === "journal" && profile.journals.length > 0 && (
              <>
                <h2>Published journals</h2>
                <div className="author-book-list">
                  {profile.journals.map(journal => (
                    <Link
                      href={`/journal/${journal.slug}`}
                      className="author-book-row"
                      key={journal.id}
                    >
                      <div className="author-book-cover journal-cover">
                        <Feather size={22} />
                      </div>
                      <div>
                        <span className="mini-label">
                          {journal.category || "Journal"}
                        </span>
                        <h3>{journal.title}</h3>
                        <p>{journal.excerpt}</p>
                        <span className="arrow-link">
                          Read journal <ArrowRight size={14} />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      </main>
    </Shell>
  );
}

export function JournalPage() {
  const [, params] = useRoute("/journal/:slug");
  const journalQuery = trpc.community.journalBySlug.useQuery(
    { slug: params?.slug ?? "" },
    { enabled: Boolean(params?.slug) }
  );
  const journal = journalQuery.data;
  useEffect(() => {
    if (!journal)
      return setSocialMeta(
        "Blossom Journal",
        "A reflection from the Blossom Books community."
      );
    return setSocialMeta(journal.title, journal.excerpt);
  }, [journal]);
  if (journalQuery.isLoading)
    return (
      <Shell>
        <main className="journal-page">
          <div className="journal-reading">
            <p>Loading journal...</p>
          </div>
        </main>
      </Shell>
    );
  if (!journal)
    return (
      <Shell>
        <main className="container page-main">
          <div className="community-empty">
            <Feather size={24} />
            <h3>Journal not found</h3>
            <Link href="/community" className="button button-outline">
              Back to community
            </Link>
          </div>
        </main>
      </Shell>
    );
  return (
    <Shell>
      <main className="journal-page">
        <div className="journal-reading">
          <Link href="/community" className="back-link">
            <ArrowLeft size={16} /> Back to community
          </Link>
          <div className="journal-kicker">
            <Feather size={15} /> Journal
          </div>
          <h1>{journal.title}</h1>
          <div className="journal-byline">
            <Avatar name={journal.author.name} />
            <span>
              By <strong>{journal.author.name}</strong>
              <small>
                Published {formatTime(journal.publishedAt ?? journal.createdAt)}{" "}
                · {estimateReadMinutes(journal.body)} min read
              </small>
            </span>
          </div>
          <div className="journal-divider">
            <span>✦</span>
          </div>
          <p className="journal-lead">{journal.excerpt}</p>
          {splitParagraphs(journal.body).map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
          <div className="journal-actions">
            <button
              onClick={() =>
                void sharePublicPage(journal.title, journal.excerpt)
              }
            >
              <Share2 size={16} /> Share
            </button>
            <Link href={`/authors/${journal.author.id}`}>
              More from {journal.author.name}
            </Link>
          </div>
        </div>
      </main>
    </Shell>
  );
}
function notificationLabel(type: string) {
  return (
    (
      {
        follow: "New follower",
        comment: "Comment",
        review: "Review",
        new_book: "New story",
        new_journal: "New journal",
        announcement: "Announcement",
        admin: "Blossom update",
      } as Record<string, string>
    )[type] ?? "Community update"
  );
}
function notificationDay(value: string | Date) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
export function Notifications() {
  const { isAuthenticated } = useAuth();
  const query = trpc.community.notifications.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const utils = trpc.useUtils();
  const markRead = trpc.community.markNotificationsRead.useMutation({
    onSuccess: () => {
      void utils.community.notifications.invalidate();
      toast("Notifications marked as read", { icon: <Check size={14} /> });
    },
  });
  const notifications = query.data ?? [];
  const unread = notifications.filter(item => !item.readAt).length;
  const grouped = notifications.reduce<Record<string, typeof notifications>>(
    (groups, item) => {
      const key = notificationDay(item.createdAt);
      (groups[key] ??= []).push(item);
      return groups;
    },
    {}
  );
  return (
    <Shell>
      <main className="container page-main notifications-page">
        <div className="page-intro">
          <div>
            <p className="eyebrow eyebrow-coral">
              <Bell size={14} /> Stay connected
            </p>
            <h1>
              Your <em>notifications.</em>
            </h1>
            <p>Small signs that your stories are finding their people.</p>
          </div>
          {isAuthenticated && notifications.length > 0 && (
            <button
              className="button button-outline"
              disabled={!unread || markRead.isPending}
              onClick={() => markRead.mutate()}
            >
              {unread ? `Mark ${unread} as read` : "All caught up"}{" "}
              <Check size={15} />
            </button>
          )}
        </div>
        {!isAuthenticated ? (
          <div className="community-empty">
            <Bell size={24} />
            <h3>Sign in to see notifications</h3>
            <p>
              Follow writers and publish journals to start building your
              community.
            </p>
            <button
              className="button button-primary"
              onClick={() => startLogin()}
            >
              Sign in <ArrowRight size={15} />
            </button>
          </div>
        ) : query.isLoading ? (
          <div className="community-empty">
            <Sparkles size={24} />
            <h3>Checking your notifications</h3>
            <p>Looking for new activity from the Blossom community.</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="community-empty">
            <Bell size={24} />
            <h3>Nothing new yet</h3>
            <p>
              Your next follower, review, or journal update will appear here.
            </p>
            <Link href="/community" className="button button-outline">
              Discover the community <ArrowRight size={15} />
            </Link>
          </div>
        ) : (
          <div className="notification-list">
            {Object.entries(grouped).map(([day, items]) => (
              <section key={day} className="notification-group">
                <span className="notification-day">{day}</span>
                {items.map(item => (
                  <article
                    className={`notification-row ${item.readAt ? "is-read" : "is-unread"}`}
                    key={item.id}
                  >
                    <span className="notification-icon peach">
                      <Bell size={15} />
                    </span>
                    <div>
                      <span className="notification-type">
                        {notificationLabel(item.type)}
                      </span>
                      <p>{item.message}</p>
                      <span className="notification-time">
                        {formatTime(item.createdAt)}
                      </span>
                    </div>
                    {!item.readAt && (
                      <span
                        className="notification-unread-dot"
                        aria-label="Unread"
                      />
                    )}
                  </article>
                ))}
              </section>
            ))}
          </div>
        )}
      </main>
    </Shell>
  );
}
export function CommunityGuidelines() {
  return (
    <Shell>
      <main className="container page-main">
        <div className="page-intro">
          <div>
            <p className="eyebrow eyebrow-coral">
              <Sparkles size={14} /> Our community
            </p>
            <h1>
              Keep it kind. Keep it <em>meaningful.</em>
            </h1>
            <p>
              Blossom is a quiet place for honest stories, thoughtful questions,
              and respectful conversation.
            </p>
          </div>
        </div>
        <section className="detail-section">
          <h2>What belongs here</h2>
          <p>
            Share original reflections, useful recommendations, and responses
            that help other readers feel seen. Disagree with ideas without
            diminishing the people who hold them.
          </p>
          <h2>What does not</h2>
          <p>
            We do not allow harassment, hate, threats, spam, plagiarism,
            explicit abuse, or content that targets people because of who they
            are. Repeated violations may result in content removal or account
            restrictions.
          </p>
          <h2>How moderation works</h2>
          <p>
            Reader comments and reviews may enter a pending review state before
            they appear publicly. You can report content from the community
            feed, and our moderators will review reports with care.
          </p>
          <p>
            See also our <Link href="/privacy">Privacy Policy</Link>,{" "}
            <Link href="/terms">Terms of Use</Link> and{" "}
            <Link href="/copyright">Copyright &amp; Takedown Policy</Link>.
          </p>
          <Link href="/community" className="button button-primary">
            Return to community <ArrowRight size={16} />
          </Link>
        </section>
      </main>
    </Shell>
  );
}
