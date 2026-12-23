import { useEffect, useState } from "react";
import { Link, useLocation, useRoute, useSearch } from "wouter";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Check,
  Clock3,
  Compass,
  Feather,
  Home as HomeIcon,
  Library as LibraryIcon,
  Lock,
  Menu,
  MoreHorizontal,
  PenLine,
  Play,
  Search,
  Share2,
  Sparkles,
  Star,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import { AccountMenu, HeaderSearch, SiteFooter } from "@/components/AppChrome";
import { shareLink } from "@/lib/share";
import {
  estimateReadMinutes,
  filledStars,
  initialsOf,
  normalizeStorySort,
  readingStats,
  splitParagraphs,
  type StorySort,
} from "@shared/product";
import { formatNaira, isPaidBook } from "@shared/commerce";

const fallbackCover =
  "https://images.unsplash.com/photo-1500534623283-312aade485b7?auto=format&fit=crop&w=900&q=85";

type Book = {
  id: string;
  title: string;
  author: string;
  eyebrow: string;
  description: string;
  category: string;
  rating: string;
  reviews: number;
  minutes: number;
  chapters: number;
  image: string;
  accent: string;
  progress?: number;
  featured?: boolean;
  priceKobo?: number;
};

function mapStoryToBook(story: {
  id: number;
  slug: string;
  title: string;
  authorName: string;
  subtitle?: string | null;
  description: string;
  category: string;
  rating?: string | null;
  reviewCount: number;
  estimatedMinutes: number;
  coverUrl?: string | null;
  chapters?: Array<unknown>;
  priceKobo?: number;
}): Book {
  return {
    id: story.slug,
    title: story.title,
    author: story.authorName,
    eyebrow: story.subtitle ?? story.category,
    description: story.description,
    category: story.category,
    rating: story.rating ?? "0",
    reviews: story.reviewCount,
    minutes: story.estimatedMinutes,
    chapters: story.chapters?.length ?? 1,
    image: story.coverUrl ?? fallbackCover,
    priceKobo: story.priceKobo ?? 0,
    accent: "#d87558",
  };
}

const categoryStyles = [
  "#e4d9d0",
  "#d9e3dd",
  "#ded9ed",
  "#f1dfbf",
  "#efd6dc",
  "#d5e4ea",
];

function Logo() {
  return (
    <Link href="/" className="brand-lockup" aria-label="Blossom Books home">
      <span className="brand-mark">
        <span />
      </span>
      <span className="brand-name">
        Blossom <em>Books</em>
      </span>
    </Link>
  );
}

function AppHeader({
  searchValue,
  setSearchValue,
}: {
  searchValue?: string;
  setSearchValue?: (value: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  return (
    <header className="app-header">
      <div className="header-inner">
        <Logo />
        <nav className="desktop-nav" aria-label="Primary navigation">
          <Link href="/" className="nav-link">
            Home
          </Link>
          <Link href="/discover" className="nav-link">
            Discover
          </Link>
          <Link href="/library" className="nav-link">
            My library
          </Link>
          <Link href="/create" className="nav-link nav-create">
            <PenLine size={15} /> Write
          </Link>
        </nav>
        <div className="header-actions">
          <HeaderSearch value={searchValue} onChange={setSearchValue} />
          <AccountMenu />
          <button
            className="mobile-menu-button"
            onClick={() => setMenuOpen(value => !value)}
            aria-label="Toggle menu"
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
      {menuOpen && (
        <div className="mobile-menu">
          <Link href="/" onClick={() => setMenuOpen(false)}>
            Home
          </Link>
          <Link href="/discover" onClick={() => setMenuOpen(false)}>
            Discover
          </Link>
          <Link href="/library" onClick={() => setMenuOpen(false)}>
            My library
          </Link>
          <Link href="/create" onClick={() => setMenuOpen(false)}>
            Write a story
          </Link>
        </div>
      )}
    </header>
  );
}

function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Mobile navigation">
      <Link href="/" className="bottom-nav-item">
        <HomeIcon size={19} />
        <span>Home</span>
      </Link>
      <Link href="/discover" className="bottom-nav-item">
        <Compass size={19} />
        <span>Discover</span>
      </Link>
      <Link href="/create" className="bottom-nav-item bottom-create">
        <span>
          <PenLine size={20} />
        </span>
        <small>Write</small>
      </Link>
      <Link href="/library" className="bottom-nav-item">
        <LibraryIcon size={19} />
        <span>Library</span>
      </Link>
      <Link href="/profile" className="bottom-nav-item">
        <UserRound size={19} />
        <span>Profile</span>
      </Link>
    </nav>
  );
}

function Rating({ book }: { book: Book }) {
  return (
    <span className="rating">
      <Star size={13} fill="currentColor" />
      <strong>{book.rating}</strong>
      <span>({book.reviews})</span>
    </span>
  );
}

function Cover({
  book,
  size = "regular",
}: {
  book: Book;
  size?: "small" | "regular" | "large";
}) {
  return (
    <div
      className={`cover cover-${size}`}
      style={{ "--cover-accent": book.accent } as React.CSSProperties}
    >
      <img src={book.image} alt={`${book.title} cover`} />
      <div className="cover-wash" />
      <div className="cover-text">
        <small>{book.eyebrow}</small>
        <strong>{book.title}</strong>
        <span>{book.author}</span>
      </div>
    </div>
  );
}

function BookCard({
  book,
  saved,
  onSave,
  variant = "standard",
}: {
  book: Book;
  saved: boolean;
  onSave: (id: string) => void;
  variant?: "standard" | "compact";
}) {
  return (
    <article
      className={`book-card ${variant === "compact" ? "book-card-compact" : ""}`}
    >
      <Link href={`/book/${book.id}`} className="book-cover-link">
        <Cover book={book} size={variant === "compact" ? "small" : "regular"} />
        {book.progress && (
          <div className="progress-track">
            <span style={{ width: `${book.progress}%` }} />
          </div>
        )}
      </Link>
      <div className="book-card-info">
        <div className="book-card-title-row">
          <Link href={`/book/${book.id}`} className="book-card-title">
            {book.title}
          </Link>
          <button
            onClick={() => onSave(book.id)}
            className={`save-icon ${saved ? "saved" : ""}`}
            aria-label={
              saved ? `Remove ${book.title} from library` : `Save ${book.title}`
            }
          >
            {saved ? (
              <BookmarkCheck size={17} fill="currentColor" />
            ) : (
              <Bookmark size={17} />
            )}
          </button>
        </div>
        <p>{book.author}</p>
        <div className="book-card-meta">
          <Rating book={book} />
          <span className="dot">·</span>
          <span>{book.minutes} min</span>
          <span className="dot">·</span>
          <span>{formatNaira(book.priceKobo)}</span>
        </div>
      </div>
    </article>
  );
}

function SectionHeading({
  eyebrow,
  title,
  link,
  href = "/discover",
}: {
  eyebrow?: string;
  title: string;
  link?: string;
  href?: string;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
      </div>
      {link && (
        <Link href={href} className="arrow-link">
          {link}
          <ArrowRight size={16} />
        </Link>
      )}
    </div>
  );
}

function SaveToast({ book }: { book: Book }) {
  return (
    <span>
      Saved <strong>{book.title}</strong> to your library
    </span>
  );
}

export default function Home() {
  const { isAuthenticated } = useAuth();
  const storiesQuery = trpc.stories.list.useQuery(undefined, {
    staleTime: 30_000,
  });
  const savedQuery = trpc.reader.library.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const progressQuery = trpc.reader.progressList.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const saveStory = trpc.reader.toggleSave.useMutation({
    onSuccess: () => void savedQuery.refetch(),
    onError: error => toast(error.message),
  });
  const [savedIds, setSavedIds] = useState<string[]>([]);
  useEffect(() => {
    if (savedQuery.data)
      setSavedIds(savedQuery.data.map(row => row.story.slug));
  }, [savedQuery.data]);
  const statsQuery = trpc.stories.stats.useQuery(undefined, {
    staleTime: 30_000,
  });
  const categoriesQuery = trpc.stories.categories.useQuery(undefined, {
    staleTime: 30_000,
  });
  const [search, setSearch] = useState("");
  const handleSave = (id: string) => {
    const story = storiesQuery.data?.find(item => item.slug === id);
    const isSaved = savedIds.includes(id);
    if (!isAuthenticated || !story) {
      startLogin();
      return;
    }
    saveStory.mutate({ storyId: story.id });
    if (story)
      toast(
        isSaved ? (
          `Removed ${story.title} from your library`
        ) : (
          <SaveToast book={mapStoryToBook(story)} />
        ),
        { icon: isSaved ? <Bookmark size={15} /> : <BookmarkCheck size={15} /> }
      );
  };
  const books = (storiesQuery.data ?? []).map(mapStoryToBook);
  const featured = books[0];
  const progress = progressQuery.data?.[0];
  const progressBook = progress ? mapStoryToBook(progress.story) : undefined;
  const categories = (categoriesQuery.data ?? [])
    .slice(0, 6)
    .map((row, index) => ({
      label: row.category,
      count: String(row.count),
      color: categoryStyles[index % categoryStyles.length],
    }));
  return (
    <AppShell searchValue={search} setSearchValue={setSearch}>
      <main>
        <section className="home-hero container">
          <div className="hero-copy">
            <p className="eyebrow eyebrow-coral">
              <Sparkles size={14} /> A home for Christian stories
            </p>
            <h1>
              Stories that <em>stay</em> with you.
            </h1>
            <p className="hero-description">
              A community where Christian writers publish — books and
              reflections by many authors, hosted by Blossom. Discover
              thoughtful fiction and honest writing that makes faith feel close
              to home.
            </p>
            <div className="hero-actions">
              <Link href="/discover" className="button button-primary">
                Explore stories <ArrowRight size={17} />
              </Link>
              <Link href="/create" className="button button-quiet">
                <Feather size={16} /> I want to write
              </Link>
            </div>
            <div className="reader-proof">
              <p>
                <strong>
                  {statsQuery.data?.publishedBooks ?? 0} published{" "}
                  {(statsQuery.data?.publishedBooks ?? 0) === 1
                    ? "book"
                    : "books"}
                </strong>{" "}
                by {statsQuery.data?.authors ?? 0}{" "}
                {(statsQuery.data?.authors ?? 0) === 1 ? "author" : "authors"}
                <br />
                across {statsQuery.data?.categories ?? 0}{" "}
                {(statsQuery.data?.categories ?? 0) === 1
                  ? "category"
                  : "categories"}
              </p>
            </div>
          </div>
          <div className="hero-art" aria-label="Featured book artwork">
            <div className="hero-orb orb-one" />
            <div className="hero-orb orb-two" />
            <div className="hero-leaf leaf-one">✦</div>
            <div className="hero-leaf leaf-two">❋</div>
            {featured ? (
              <div className="hero-feature-card">
                <div className="hero-feature-image">
                  <img
                    src={featured.image}
                    alt={`${featured.title} cover art`}
                  />
                  <div className="hero-feature-overlay" />
                  <div className="hero-feature-label">Recently published</div>
                  <div className="hero-feature-title">{featured.title}</div>
                  <div className="hero-feature-author">{featured.author}</div>
                </div>
                <div className="hero-feature-footer">
                  <Rating book={featured} />
                  <Link href={`/read/${featured.id}`} className="play-pill">
                    <Play size={13} fill="currentColor" /> Read now
                  </Link>
                </div>
              </div>
            ) : (
              <div className="hero-feature-card">
                <div className="hero-feature-image">
                  <div className="hero-feature-overlay" />
                  <div className="hero-feature-title">
                    Your next story is coming
                  </div>
                </div>
              </div>
            )}
            {featured && (
              <div className="hero-note">
                <BookOpen size={17} />
                <span>
                  {featured.category}
                  <br />
                  about {featured.minutes} min read
                </span>
              </div>
            )}
          </div>
        </section>

        {progressBook ? (
          <section className="container section-block continue-section">
            <SectionHeading
              eyebrow="Pick up where you left off"
              title="Continue reading"
              link="View library"
              href="/library"
            />
            <div className="continue-row">
              <div className="continue-book">
                <Cover book={progressBook} size="small" />
                <div className="continue-book-copy">
                  <span className="mini-label">
                    Chapter {progress!.progress.chapterNumber}
                  </span>
                  <h3>{progressBook.title}</h3>
                  <p>{progressBook.author}</p>
                  <div className="progress-line">
                    <span
                      style={{
                        width: `${progress!.progress.progressPercent}%`,
                      }}
                    />
                  </div>
                  <small>{progress!.progress.progressPercent}% complete</small>
                </div>
                <Link href={`/read/${progressBook.id}`} className="round-play">
                  <Play size={16} fill="currentColor" />
                </Link>
              </div>
              <div className="continue-stat">
                <span className="stat-icon">
                  <Clock3 size={18} />
                </span>
                <div>
                  <strong>{progress!.progress.progressPercent}%</strong>
                  <p>
                    of this story
                    <br />
                    completed
                  </p>
                </div>
              </div>
              <div className="continue-quote">
                <span>“</span>
                <p>Keep making space for the next page.</p>
                <small>— Your reading room</small>
              </div>
            </div>
          </section>
        ) : null}

        <section className="container section-block">
          <SectionHeading
            eyebrow="Recently published"
            title="Find your next read"
            link="See all"
          />
          {storiesQuery.isError ? (
            <div className="empty-state" role="alert">
              <Search size={28} />
              <h3>We could not load the catalogue</h3>
              <p>
                This is a connection problem on our side, not an empty
                shelf. Please try again.
              </p>
              <button
                className="button button-primary"
                onClick={() => void storiesQuery.refetch()}
              >
                Try again
              </button>
            </div>
          ) : null}
          <div className="book-grid">
            {books.slice(0, 4).map(book => (
              <BookCard
                key={book.id}
                book={book}
                saved={savedIds.includes(book.id)}
                onSave={handleSave}
              />
            ))}
          </div>
        </section>
        <section className="container section-block category-section">
          <SectionHeading
            eyebrow="Explore the shelf"
            title="Browse by category"
          />
          <div className="category-grid">
            {categories.map(category => (
              <Link
                href={`/discover?category=${encodeURIComponent(category.label)}`}
                className="category-card"
                style={{ background: category.color }}
                key={category.label}
              >
                <span>{category.label}</span>
                <small>{category.count} stories</small>
                <ArrowUpRight />
              </Link>
            ))}
          </div>
        </section>
      </main>
    </AppShell>
  );
}

function ArrowUpRight() {
  return <ArrowRight size={16} className="category-arrow" />;
}

export function AppShell({
  children,
  searchValue,
  setSearchValue,
  plain = false,
}: {
  children: React.ReactNode;
  searchValue?: string;
  setSearchValue?: (value: string) => void;
  plain?: boolean;
}) {
  return (
    <div className={`app-shell ${plain ? "app-shell-plain" : ""}`}>
      <AppHeader searchValue={searchValue} setSearchValue={setSearchValue} />
      {children}
      <SiteFooter />
      <BottomNav />
    </div>
  );
}

export function Discover() {
  const { isAuthenticated } = useAuth();
  const searchString = useSearch();
  const params = new URLSearchParams(searchString);
  const urlQuery = params.get("q") ?? "";
  const urlCategory = params.get("category") ?? "All stories";
  const urlSort = normalizeStorySort(params.get("sort"));
  const [, navigate] = useLocation();
  const [search, setSearch] = useState(urlQuery);
  const [selectedCategory, setSelectedCategory] = useState(urlCategory);
  const [sort, setSort] = useState<StorySort>(urlSort);
  const [page, setPage] = useState(0);
  const [extraBooks, setExtraBooks] = useState<
    Array<{
      id: number;
      slug: string;
      title: string;
      authorName: string;
      subtitle: string | null;
      description: string;
      category: string;
      rating: string | null;
      reviewCount: number;
      estimatedMinutes: number;
      coverUrl: string | null;
    }>
  >([]);
  // Keep state in sync when arriving via header search / category tiles.
  useEffect(() => {
    setSearch(urlQuery);
    setSelectedCategory(urlCategory);
    setSort(urlSort);
    setPage(0);
    setExtraBooks([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchString]);
  const PAGE_SIZE = 12;
  const databaseStories = trpc.stories.list.useQuery(
    {
      query: search || undefined,
      category:
        selectedCategory === "All stories" ? undefined : selectedCategory,
      sort,
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
    },
    { staleTime: 30_000 }
  );
  const categoriesQuery = trpc.stories.categories.useQuery(undefined, {
    staleTime: 30_000,
  });
  const savedQuery = trpc.reader.library.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const saveStory = trpc.reader.toggleSave.useMutation({
    onSuccess: () => void savedQuery.refetch(),
    onError: error => toast(error.message),
  });
  const [savedIds, setSavedIds] = useState<string[]>([]);
  useEffect(() => {
    if (savedQuery.data)
      setSavedIds(savedQuery.data.map(row => row.story.slug));
  }, [savedQuery.data]);
  // Accumulate pages for "Load more"; reset whenever filters change.
  useEffect(() => {
    if (!databaseStories.data) return;
    if (page === 0) setExtraBooks(databaseStories.data);
    else
      setExtraBooks(current => {
        const seen = new Set(current.map(story => story.id));
        return [
          ...current,
          ...databaseStories.data!.filter(story => !seen.has(story.id)),
        ];
      });
  }, [databaseStories.data, page]);
  const visibleBooks = extraBooks.map(mapStoryToBook);
  const hasMore = (databaseStories.data?.length ?? 0) === PAGE_SIZE;
  const updateUrl = (next: {
    q?: string;
    category?: string;
    sort?: StorySort;
  }) => {
    const merged = new URLSearchParams();
    const q = next.q ?? search;
    const category = next.category ?? selectedCategory;
    const nextSort = next.sort ?? sort;
    if (q) merged.set("q", q);
    if (category !== "All stories") merged.set("category", category);
    if (nextSort !== "recent") merged.set("sort", nextSort);
    const query = merged.toString();
    navigate(query ? `/discover?${query}` : "/discover", { replace: true });
  };
  const resetPaging = () => {
    setPage(0);
    setExtraBooks([]);
  };
  const handleSave = (id: string) => {
    const story = extraBooks.find(item => item.slug === id);
    if (!isAuthenticated || !story) {
      startLogin();
      return;
    }
    saveStory.mutate({ storyId: story.id });
  };
  return (
    <AppShell
      searchValue={search}
      setSearchValue={value => {
        setSearch(value);
        resetPaging();
      }}
    >
      <main className="container page-main discover-page">
        <div className="page-intro">
          <div>
            <p className="eyebrow eyebrow-coral">The story shelf</p>
            <h1>
              Discover your next <em>favorite.</em>
            </h1>
            <p>Thoughtful stories for wherever you are in your own.</p>
          </div>
          <div className="discover-micro">
            <Sparkles size={18} />
            <span>
              Books by many
              <br />
              <strong>Christian writers</strong>
            </span>
          </div>
        </div>
        <div className="category-pills">
          <button
            className={selectedCategory === "All stories" ? "active" : ""}
            onClick={() => {
              setSelectedCategory("All stories");
              resetPaging();
              updateUrl({ category: "All stories" });
            }}
          >
            All stories
          </button>
          {(categoriesQuery.data ?? []).map(row => (
            <button
              className={selectedCategory === row.category ? "active" : ""}
              onClick={() => {
                setSelectedCategory(row.category);
                resetPaging();
                updateUrl({ category: row.category });
              }}
              key={row.category}
            >
              {row.category} <small>{row.count}</small>
            </button>
          ))}
        </div>
        <div className="discover-toolbar">
          <span>
            <strong>{visibleBooks.length}</strong>{" "}
            {visibleBooks.length === 1 ? "story" : "stories"} shown
            {search ? <> for “{search}”</> : null}
          </span>
          <label className="sort-control">
            Sort by{" "}
            <select
              aria-label="Sort stories"
              value={sort}
              onChange={event => {
                const nextSort = normalizeStorySort(event.target.value);
                setSort(nextSort);
                resetPaging();
                updateUrl({ sort: nextSort });
              }}
            >
              <option value="recent">Most recent</option>
              <option value="rating">Highest rated</option>
              <option value="title">Title A–Z</option>
            </select>
          </label>
        </div>
        {databaseStories.isLoading && page === 0 ? (
          <div className="empty-state">
            <Search size={28} />
            <h3>Loading stories…</h3>
          </div>
        ) : databaseStories.isError && page === 0 ? (
          <div className="empty-state" role="alert">
            <Search size={28} />
            <h3>We could not load stories</h3>
            <p>
              This is a connection problem on our side, not an empty shelf.
              Please try again.
            </p>
            <button
              className="button button-primary"
              onClick={() => void databaseStories.refetch()}
            >
              Try again
            </button>
          </div>
        ) : visibleBooks.length ? (
          <>
            <div className="book-grid book-grid-discover">
              {visibleBooks.map(book => (
                <BookCard
                  key={book.id}
                  book={book}
                  saved={savedIds.includes(book.id)}
                  onSave={handleSave}
                />
              ))}
            </div>
            {hasMore && (
              <div className="load-more-row">
                <button
                  className="button button-outline"
                  disabled={databaseStories.isFetching}
                  onClick={() => setPage(value => value + 1)}
                >
                  {databaseStories.isFetching
                    ? "Loading…"
                    : "Load more stories"}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="empty-state">
            <Search size={28} />
            <h3>No stories found</h3>
            <p>Try a different title, author, or category.</p>
          </div>
        )}
      </main>
    </AppShell>
  );
}

export function Library() {
  const { isAuthenticated } = useAuth();
  const savedQuery = trpc.reader.library.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const progressQuery = trpc.reader.progressList.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const ownedQuery = trpc.commerce.myBooks.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const toggleSave = trpc.reader.toggleSave.useMutation({
    onSuccess: result => {
      void savedQuery.refetch();
      toast(
        result.saved ? "Saved to your library" : "Removed from your library"
      );
    },
    onError: error => toast(error.message),
  });
  const savedBooks =
    savedQuery.data?.map(row => mapStoryToBook(row.story)) ?? [];
  const stats = readingStats(
    (progressQuery.data ?? []).map(row => row.progress.progressPercent)
  );
  const progress = progressQuery.data?.[0];
  const currentBook = progress ? mapStoryToBook(progress.story) : savedBooks[0];
  if (!isAuthenticated)
    return (
      <AppShell>
        <main className="container page-main">
          <div className="empty-state">
            <Bookmark size={28} />
            <h3>Sign in to see your library</h3>
            <p>Saved stories and reading progress live with your account.</p>
            <button
              className="button button-primary"
              onClick={() => startLogin()}
            >
              Sign in
            </button>
          </div>
        </main>
      </AppShell>
    );
  return (
    <AppShell>
      <main className="container page-main library-page">
        <div className="page-intro library-intro">
          <div>
            <p className="eyebrow eyebrow-coral">Your reading room</p>
            <h1>
              My <em>library.</em>
            </h1>
            <p>A quiet place for the stories you want to come back to.</p>
          </div>
          <div className="library-stats">
            <div>
              <strong>{String(savedBooks.length).padStart(2, "0")}</strong>
              <span>saved</span>
            </div>
            <div>
              <strong>{String(stats.reading).padStart(2, "0")}</strong>
              <span>reading</span>
            </div>
            <div>
              <strong>{String(stats.finished).padStart(2, "0")}</strong>
              <span>finished</span>
            </div>
          </div>
        </div>
        {currentBook ? (
          <section className="library-feature">
            <div>
              <span className="mini-label">
                {progress ? "Currently reading" : "Start reading"}
              </span>
              <h2>{currentBook.title}</h2>
              <p>{currentBook.description}</p>
              <div className="library-progress">
                <div>
                  <span>
                    {progress
                      ? `Chapter ${progress.progress.chapterNumber}`
                      : "Not started"}
                  </span>
                  <strong>{progress?.progress.progressPercent ?? 0}%</strong>
                </div>
                <div className="progress-line">
                  <span
                    style={{
                      width: `${progress?.progress.progressPercent ?? 0}%`,
                    }}
                  />
                </div>
              </div>
              <Link
                href={`/read/${currentBook.id}`}
                className="button button-primary"
              >
                {progress ? "Continue reading" : "Read now"}{" "}
                <ArrowRight size={17} />
              </Link>
            </div>
            <Cover book={currentBook} size="large" />
          </section>
        ) : (
          <div className="empty-state">
            <Bookmark size={28} />
            <h3>Your shelf is waiting</h3>
            <p>Save a story from Discover and it will appear here.</p>
            <Link href="/discover" className="button button-primary">
              Find a story
            </Link>
          </div>
        )}
        {(ownedQuery.data?.length ?? 0) > 0 && (
          <>
            <SectionHeading eyebrow="Owned" title="Books you own" />
            <div className="book-grid">
              {ownedQuery.data!.map(row => (
                <BookCard
                  key={row.story.id}
                  book={mapStoryToBook(row.story)}
                  saved={savedBooks.some(
                    savedBook => savedBook.id === row.story.slug
                  )}
                  onSave={() => undefined}
                />
              ))}
            </div>
          </>
        )}
        <SectionHeading eyebrow="Saved for later" title="Your saved stories" />
        {savedBooks.length ? (
          <div className="book-grid">
            {savedBooks.map(book => (
              <BookCard
                key={book.id}
                book={book}
                saved
                onSave={id => {
                  const row = savedQuery.data?.find(
                    item => item.story.slug === id
                  );
                  if (row) toggleSave.mutate({ storyId: row.story.id });
                }}
              />
            ))}
          </div>
        ) : null}
      </main>
    </AppShell>
  );
}

export function BookDetail() {
  const [, params] = useRoute("/book/:id");
  const databaseStory = trpc.stories.bySlug.useQuery(
    { slug: params?.id ?? "" },
    { enabled: Boolean(params?.id), staleTime: 30_000 }
  );
  const book = databaseStory.data
    ? mapStoryToBook(databaseStory.data)
    : undefined;
  const serverReviews = databaseStory.data?.reviews ?? [];
  const { isAuthenticated } = useAuth();
  const reviewMutation = trpc.reader.review.useMutation({
    onSuccess: () => {
      void databaseStory.refetch();
      toast("Your review was submitted for moderation");
    },
    onError: error => toast(error.message),
  });
  const savedQuery = trpc.reader.library.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const toggleSave = trpc.reader.toggleSave.useMutation({
    onSuccess: () => void savedQuery.refetch(),
    onError: error => toast(error.message),
  });
  const followMutation = trpc.community.toggleFollow.useMutation({
    onSuccess: result => {
      void databaseStory.refetch();
      toast(
        result.following
          ? `You are now following ${databaseStory.data?.author.name ?? "this author"}`
          : `Unfollowed ${databaseStory.data?.author.name ?? "this author"}`
      );
    },
    onError: error => toast(error.message),
  });
  const commerceQuery = trpc.commerce.status.useQuery(undefined, {
    staleTime: 60_000,
  });
  const buyMutation = trpc.commerce.initialize.useMutation({
    onSuccess: result => {
      if (result.success && result.authorizationUrl) {
        window.location.href = result.authorizationUrl;
      } else {
        toast("Checkout is unavailable right now. Please try again shortly.");
      }
    },
    onError: error => toast(error.message),
  });
  const [saved, setSaved] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [review, setReview] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  useEffect(() => {
    if (databaseStory.data && savedQuery.data)
      setSaved(
        savedQuery.data.some(row => row.story.id === databaseStory.data!.id)
      );
  }, [databaseStory.data, savedQuery.data]);
  if (!book)
    return (
      <AppShell>
        <main className="container page-main empty-state">
          <h1>
            {databaseStory.isLoading
              ? "Loading story…"
              : databaseStory.isError
                ? "We could not load this story"
                : "Story not found"}
          </h1>
          <p>
            {databaseStory.isLoading
              ? "Fetching the published story."
              : databaseStory.isError
                ? "This is a connection problem on our side. Please try again."
                : "This story is no longer available."}
          </p>
          {databaseStory.isError ? (
            <button
              className="button button-primary"
              onClick={() => void databaseStory.refetch()}
            >
              Try again
            </button>
          ) : null}
          <Link href="/discover" className="button button-primary">
            Back to discover
          </Link>
        </main>
      </AppShell>
    );
  return (
    <AppShell>
      <main className="book-detail-page">
        <section className="book-detail-hero">
          <div className="detail-hero-inner container">
            <Link href="/discover" className="back-link">
              <ArrowLeft size={16} /> Back to discover
            </Link>
            <div className="detail-grid">
              <div className="detail-cover-wrap">
                <Cover book={book} size="large" />
                <div className="detail-cover-shadow" />
              </div>
              <div className="detail-copy">
                <p className="eyebrow eyebrow-coral">{book.category}</p>
                <h1>{book.title}</h1>
                <p className="detail-subtitle">{book.eyebrow}</p>
                <div className="detail-author">
                  <span className="author-avatar">
                    {book.author
                      .split(" ")
                      .map(part => part[0])
                      .join("")
                      .slice(0, 2)}
                  </span>
                  <span>
                    Written by <strong>{book.author}</strong>
                  </span>
                </div>
                <div className="detail-rating">
                  <Rating book={book} />
                  {book.reviews > 0 ? (
                    <span
                      className="rating-stars"
                      aria-label={`Rated ${book.rating} out of 5 from ${book.reviews} reviews`}
                    >
                      {"★".repeat(filledStars(book.rating))}
                      {"☆".repeat(5 - filledStars(book.rating))}
                    </span>
                  ) : (
                    <span>No reviews yet</span>
                  )}
                </div>
                <p className="detail-description">{book.description}</p>
                <p className="detail-price">
                  <strong>{formatNaira(book.priceKobo)}</strong>
                  {isPaidBook(book.priceKobo) &&
                  !databaseStory.data?.access.canReadFull
                    ? ` · first ${databaseStory.data?.freePreviewChapters ?? 1} chapter(s) free to preview`
                    : ""}
                  {databaseStory.data?.access.entitled
                    ? " · You own this book"
                    : ""}
                </p>
                <div className="detail-actions">
                  <Link
                    href={`/read/${book.id}`}
                    className="button button-primary"
                  >
                    <BookOpen size={17} />{" "}
                    {isPaidBook(book.priceKobo) &&
                    !databaseStory.data?.access.canReadFull
                      ? "Read free preview"
                      : "Read now"}
                  </Link>
                  {isPaidBook(book.priceKobo) &&
                  !databaseStory.data?.access.canReadFull ? (
                    commerceQuery.data?.configured ? (
                      <button
                        className="button button-outline"
                        disabled={buyMutation.isPending}
                        onClick={() => {
                          if (!isAuthenticated) return startLogin();
                          if (databaseStory.data)
                            buyMutation.mutate({
                              storyId: databaseStory.data.id,
                            });
                        }}
                      >
                        <Lock size={16} />{" "}
                        {buyMutation.isPending
                          ? "Opening checkout…"
                          : `Buy for ${formatNaira(book.priceKobo)}`}
                      </button>
                    ) : (
                      <span className="button button-outline" aria-disabled="true">
                        <Lock size={16} /> Payments are not enabled yet
                      </span>
                    )
                  ) : null}
                  {databaseStory.data?.access.canReadFull &&
                  isAuthenticated ? (
                    <a
                      className="button button-outline"
                      href={`/api/download/${book.id}`}
                    >
                      Download (plain text)
                    </a>
                  ) : null}
                  <button
                    className={`button button-outline ${saved ? "button-saved" : ""}`}
                    disabled={toggleSave.isPending}
                    onClick={() => {
                      if (!isAuthenticated) return startLogin();
                      if (databaseStory.data)
                        toggleSave.mutate({ storyId: databaseStory.data.id });
                    }}
                  >
                    {saved ? (
                      <BookmarkCheck size={17} />
                    ) : (
                      <Bookmark size={17} />
                    )}
                    {saved ? "Saved" : "Save"}
                  </button>
                  <button
                    className="icon-button"
                    aria-label="Share story"
                    onClick={async () => {
                      const outcome = await shareLink({
                        title: book.title,
                        text: book.description,
                        url: window.location.href,
                      });
                      if (outcome === "copied") toast("Share link copied");
                      else if (outcome === "failed")
                        toast(
                          "Could not copy the link — copy it from the address bar"
                        );
                    }}
                  >
                    <Share2 size={17} />
                  </button>
                </div>
                <div className="detail-meta">
                  <span>
                    <Clock3 size={15} /> {Math.floor(book.minutes / 60)}h{" "}
                    {book.minutes % 60}m read
                  </span>
                  <span>
                    <BookOpen size={15} /> {book.chapters} chapters
                  </span>
                  <span>
                    <Check size={15} />{" "}
                    {databaseStory.data?.status === "published"
                      ? "Published"
                      : databaseStory.data?.status}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
        <section className="container detail-body">
          <div className="detail-body-main">
            <div className="detail-section">
              <h2>About this story</h2>
              <p>{book.description}</p>
              {databaseStory.data?.subtitle && (
                <p>{databaseStory.data.subtitle}</p>
              )}
            </div>
            <div className="detail-section">
              <h2>Chapters</h2>
              <ol className="chapter-list">
                {databaseStory.data?.chapters.map((chapter, index) => (
                  <li key={chapter.id}>
                    {chapter.locked ? (
                      <span>
                        <Lock size={14} /> Chapter {index + 1}: {chapter.title}{" "}
                        — locked
                        {commerceQuery.data?.configured
                          ? ", buy the book to read it"
                          : " (payments are not enabled yet)"}
                      </span>
                    ) : (
                      <Link href={`/read/${book.id}`}>
                        Chapter {index + 1}: {chapter.title}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
            </div>
            <div className="detail-section review-section">
              <div className="review-heading">
                <div>
                  <h2>Reader reviews</h2>
                  <p>What the Blossom community is saying</p>
                </div>
                <button
                  className="button button-quiet"
                  onClick={() => setReviewOpen(value => !value)}
                >
                  <PenLine size={15} /> Write a review
                </button>
              </div>
              {reviewOpen && (
                <div className="review-form">
                  {isAuthenticated ? (
                    <>
                      <div className="rating-picker">
                        {[1, 2, 3, 4, 5].map(value => (
                          <button
                            type="button"
                            aria-label={`Rate ${value} out of 5 stars`}
                            aria-pressed={value === reviewRating}
                            className={value <= reviewRating ? "selected" : ""}
                            onClick={() => setReviewRating(value)}
                            key={value}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                      <textarea
                        aria-label="Your review"
                        value={review}
                        onChange={event => setReview(event.target.value)}
                        placeholder="What stayed with you?"
                        rows={3}
                      />
                      <button
                        className="button button-primary"
                        disabled={
                          reviewMutation.isPending || review.trim().length < 2
                        }
                        onClick={() => {
                          if (databaseStory.data)
                            reviewMutation.mutate({
                              storyId: databaseStory.data.id,
                              rating: reviewRating,
                              body: review,
                            });
                        }}
                      >
                        {reviewMutation.isPending
                          ? "Submitting…"
                          : "Post review"}
                      </button>
                    </>
                  ) : (
                    <p>Sign in to write a review.</p>
                  )}
                </div>
              )}
              {serverReviews.length ? (
                serverReviews.map(row => (
                  <div className="review-card" key={row.review.id}>
                    <div className="review-person">
                      <span className="author-avatar lavender">
                        {initialsOf(row.user?.name ?? "Reader")}
                      </span>
                      <div>
                        <strong>{row.user?.name ?? "Reader"}</strong>
                        <span>
                          {new Date(row.review.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <span className="review-stars">
                        {Array.from(
                          { length: row.review.rating },
                          () => "★"
                        ).join("")}
                      </span>
                    </div>
                    <p>{row.review.body}</p>
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground">
                  No approved reviews yet.
                </p>
              )}
            </div>
          </div>
          <CommentPanel storyId={databaseStory.data!.id} />
          <aside className="detail-sidebar">
            <div className="author-card">
              <span className="mini-label">Meet the author</span>
              <div className="author-card-person">
                <span className="large-author-avatar">
                  {initialsOf(databaseStory.data?.author.name ?? book.author)}
                </span>
                <div>
                  <h3>{databaseStory.data?.author.name ?? book.author}</h3>
                  <p>
                    {databaseStory.data?.author.followers !== null &&
                    databaseStory.data?.author.followers !== undefined
                      ? `${databaseStory.data.author.followers} ${
                          databaseStory.data.author.followers === 1
                            ? "follower"
                            : "followers"
                        }`
                      : "Author on Blossom"}
                  </p>
                </div>
              </div>
              {databaseStory.data?.author.bio && (
                <p>{databaseStory.data.author.bio}</p>
              )}
              {databaseStory.data?.author.canFollow &&
              databaseStory.data.author.id ? (
                <button
                  className="button button-outline full-button"
                  disabled={followMutation.isPending}
                  onClick={() => {
                    if (!isAuthenticated) return startLogin();
                    followMutation.mutate({
                      writerId: databaseStory.data!.author.id!,
                    });
                  }}
                >
                  {databaseStory.data.author.following
                    ? "Following — tap to unfollow"
                    : "Follow author"}
                </button>
              ) : null}
              {databaseStory.data?.author.id ? (
                <Link
                  href={`/authors/${databaseStory.data.author.id}`}
                  className="arrow-link"
                >
                  View author page <ArrowRight size={14} />
                </Link>
              ) : null}
            </div>
            {(databaseStory.data?.moreLikeThis.length ?? 0) > 0 && (
              <div className="more-card">
                <span className="mini-label">Keep exploring</span>
                <h3>More like this</h3>
                <div className="more-like-list">
                  {databaseStory.data!.moreLikeThis.map(story => (
                    <Link
                      key={story.id}
                      href={`/book/${story.slug}`}
                      className="more-like-item"
                    >
                      <strong>{story.title}</strong>
                      <span>
                        {story.authorName} · {story.category}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </section>
      </main>
    </AppShell>
  );
}

export function Reader() {
  const [, params] = useRoute("/read/:id");
  const databaseStory = trpc.stories.bySlug.useQuery(
    { slug: params?.id ?? "" },
    { enabled: Boolean(params?.id), staleTime: 30_000 }
  );
  const book = databaseStory.data
    ? mapStoryToBook(databaseStory.data)
    : undefined;
  const { isAuthenticated } = useAuth();
  const storyId = databaseStory.data?.id ?? 0;
  const totalChapters = databaseStory.data?.chapters?.length ?? 0;
  const [chapter, setChapter] = useState(0);
  const [fontSize, setFontSize] = useState<string>(() => {
    try {
      const stored = localStorage.getItem("blossom-reader-font-size");
      return stored === "small" || stored === "large" ? stored : "medium";
    } catch {
      return "medium";
    }
  });
  const [showSettings, setShowSettings] = useState(false);
  const [showToc, setShowToc] = useState(false);
  const changeFontSize = (value: string) => {
    setFontSize(value);
    try {
      localStorage.setItem("blossom-reader-font-size", value);
    } catch {
      // Storage unavailable (private mode): size still applies this session.
    }
  };
  const progressQuery = trpc.reader.progress.useQuery(
    { storyId },
    { enabled: isAuthenticated && storyId > 0 }
  );
  const saveProgress = trpc.reader.saveProgress.useMutation();
  useEffect(() => {
    if (progressQuery.data)
      setChapter(Math.max(0, progressQuery.data.chapterNumber - 1));
  }, [progressQuery.data]);
  useEffect(() => {
    if (
      isAuthenticated &&
      Number.isInteger(storyId) &&
      storyId > 0 &&
      totalChapters > 0 &&
      chapter >= 0 &&
      chapter < totalChapters
    )
      saveProgress.mutate({
        storyId,
        chapterNumber: chapter + 1,
        progressPercent: Math.round(((chapter + 1) / totalChapters) * 100),
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter, storyId, totalChapters, isAuthenticated]);
  const current = databaseStory.data?.chapters?.[chapter];
  if (!book || !current || totalChapters === 0)
    return (
      <AppShell>
        <main className="container page-main empty-state">
          <h1>
            {databaseStory.isLoading
              ? "Loading your story…"
              : databaseStory.isError
                ? "We could not load this story"
                : "Chapter unavailable"}
          </h1>
          <p>
            {databaseStory.isLoading
              ? "Fetching the published chapter."
              : databaseStory.isError
                ? "This is a connection problem on our side. Please try again."
                : "This story does not have a published chapter."}
          </p>
          {databaseStory.isError ? (
            <button
              className="button button-primary"
              onClick={() => void databaseStory.refetch()}
            >
              Try again
            </button>
          ) : null}
          <Link href="/discover" className="button button-primary">
            Back to discover
          </Link>
        </main>
      </AppShell>
    );
  return (
    <div className="reader-page">
      <header className="reader-header">
        <Link href={`/book/${book.id}`} className="reader-back">
          <ArrowLeft size={18} />
          <span>Exit reading</span>
        </Link>
        <div className="reader-title">
          <span>{book.title}</span>
          <small>by {book.author}</small>
        </div>
        <div className="reader-tools">
          <span className="reader-progress-label">
            {Math.round(((chapter + 1) / totalChapters) * 100)}% complete
          </span>
          <button
            onClick={() => setShowToc(value => !value)}
            aria-label="Table of contents"
            aria-expanded={showToc}
          >
            <BookOpen size={19} />
          </button>
          <button
            onClick={() => setShowSettings(value => !value)}
            aria-label="Reading settings"
            aria-expanded={showSettings}
          >
            <MoreHorizontal size={20} />
          </button>
        </div>
        {showSettings && (
          <div className="reader-settings">
            <span>Text size</span>
            <div>
              <button
                aria-label="Small text size"
                aria-pressed={fontSize === "small"}
                className={fontSize === "small" ? "selected" : ""}
                onClick={() => changeFontSize("small")}
              >
                A
              </button>
              <button
                aria-label="Medium text size"
                aria-pressed={fontSize === "medium"}
                className={fontSize === "medium" ? "selected" : ""}
                onClick={() => changeFontSize("medium")}
              >
                A
              </button>
              <button
                aria-label="Large text size"
                aria-pressed={fontSize === "large"}
                className={fontSize === "large" ? "selected" : ""}
                onClick={() => changeFontSize("large")}
              >
                A
              </button>
            </div>
          </div>
        )}
      </header>
      {showToc && (
        <nav className="reader-toc" aria-label="Chapters">
          <ol>
            {databaseStory.data!.chapters.map((entry, index) => (
              <li key={entry.id}>
                <button
                  className={index === chapter ? "active" : ""}
                  aria-current={index === chapter ? "true" : undefined}
                  onClick={() => {
                    setChapter(index);
                    setShowToc(false);
                  }}
                >
                  <span>Chapter {index + 1}</span>
                  <strong>{entry.title}</strong>
                  <small>
                    {entry.locked ? "Locked" : `${estimateReadMinutes(entry.body ?? "")} min`}
                  </small>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="reader-progress">
        <span
          style={{
            width: `${Math.max(6, ((chapter + 1) / totalChapters) * 100)}%`,
          }}
        />
      </div>
      <main className={`reader-content reader-font-${fontSize}`}>
        <div className="reader-chapter-kicker">
          <span>Chapter {chapter + 1}</span>
          <span>•</span>
          <span>
            {current.locked
              ? "Locked chapter"
              : `${estimateReadMinutes(current.body ?? "")} min read`}
          </span>
        </div>
        <h1>{current.title}</h1>
        <div className="chapter-rule">
          <span>✦</span>
        </div>
        {current.locked ? (
          <div className="empty-state" role="note">
            <Lock size={28} />
            <h2>This chapter is locked</h2>
            <p>
              {databaseStory.data?.access.paymentsConfigured
                ? `Buy ${book.title} for ${formatNaira(book.priceKobo)} to read the full book.`
                : "Payments are not enabled yet, so this book cannot be bought right now. The free preview chapters remain open."}
            </p>
            <Link href={`/book/${book.id}`} className="button button-primary">
              {databaseStory.data?.access.paymentsConfigured
                ? "Buy this book"
                : "Back to book page"}
            </Link>
          </div>
        ) : (
          <div className="reader-prose">
            {splitParagraphs(current.body ?? "").map((paragraph, index) => (
            <p key={index} className={index === 0 ? "drop-cap" : undefined}>
                {paragraph}
              </p>
            ))}
          </div>
        )}
        <div className="reader-next">
          <button
            className="reader-nav-button"
            disabled={chapter === 0}
            onClick={() => setChapter(value => Math.max(0, value - 1))}
          >
            <ArrowLeft size={17} /> Previous
          </button>
          <span>
            {chapter + 1} / {totalChapters}
          </span>
          <button
            className="reader-nav-button next"
            onClick={() => {
              if (chapter < totalChapters - 1) setChapter(value => value + 1);
              else
                toast("You finished this story — thank you for reading.", {
                  icon: <Sparkles size={15} />,
                });
            }}
          >
            {chapter < totalChapters - 1 ? "Next chapter" : "Finish"}{" "}
            <ArrowRight size={17} />
          </button>
        </div>
      </main>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <AppShell>
      <main className="container page-main success-page">
        <p className="eyebrow eyebrow-coral">Page not found</p>
        <h1>
          Let’s find you a <em>better story.</em>
        </h1>
        <p>The page you’re looking for has wandered off.</p>
        <Link className="button button-primary" href="/">
          Return home <ArrowRight size={17} />
        </Link>
      </main>
    </AppShell>
  );
}

function CommentPanel({ storyId }: { storyId: number }) {
  const { isAuthenticated } = useAuth();
  const [body, setBody] = useState("");
  const comments = trpc.stories.comments.useQuery(
    { storyId },
    { enabled: Number.isFinite(storyId) }
  );
  const create = trpc.reader.comment.useMutation({
    onSuccess: () => {
      setBody("");
      void comments.refetch();
      toast("Comment submitted for review");
    },
    onError: error => toast(error.message),
  });
  return (
    <div className="detail-section">
      <div className="review-heading">
        <div>
          <h2>Reader conversation</h2>
          <p>Comments appear after a quick moderation check.</p>
        </div>
      </div>
      {isAuthenticated ? (
        <div className="review-form">
          <textarea
            aria-label="Your comment"
            value={body}
            onChange={event => setBody(event.target.value)}
            placeholder="Add a thoughtful response"
            rows={3}
          />
          <button
            className="button button-primary"
            disabled={create.isPending || body.trim().length < 2}
            onClick={() => create.mutate({ storyId, body })}
          >
            Comment
          </button>
        </div>
      ) : (
        <p className="text-muted-foreground">
          Sign in to join the conversation.
        </p>
      )}
      {comments.data?.map(row => (
        <div className="review-card" key={row.comment.id}>
          <div className="review-person">
            <span className="author-avatar lavender">
              {(row.user.name ?? "R").slice(0, 2).toUpperCase()}
            </span>
            <div>
              <strong>{row.user.name ?? "Reader"}</strong>
              <span>
                {new Date(row.comment.createdAt).toLocaleDateString()}
              </span>
            </div>
          </div>
          <p>{row.comment.body}</p>
        </div>
      ))}
    </div>
  );
}
