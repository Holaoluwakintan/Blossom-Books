import { useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Check,
  Loader2,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { Link } from "wouter";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";
import {
  formatNaira,
  koboToNairaInput,
  nairaToKobo,
} from "@shared/commerce";

type Chapter = { title: string; body: string };

export default function BookStudio() {
  const { isAuthenticated, loading, user } = useAuth();
  const booksQuery = trpc.writer.books.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const utils = trpc.useUtils();
  const [bookId, setBookId] = useState<number>();
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Christian Fiction");
  const [authorName, setAuthorName] = useState(user?.name ?? "");
  const [authorBio, setAuthorBio] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [priceNaira, setPriceNaira] = useState("0");
  const [freePreviewChapters, setFreePreviewChapters] = useState(1);
  const earningsQuery = trpc.commerce.writerEarnings.useQuery(undefined, {
    enabled: isAuthenticated,
  });
  const commerceQuery = trpc.commerce.status.useQuery(undefined, {
    staleTime: 60_000,
  });
  const [chapters, setChapters] = useState<Chapter[]>([
    { title: "Chapter One", body: "" },
  ]);

  const save = trpc.writer.saveBook.useMutation({
    onSuccess: result => {
      if (!result.success) {
        toast.error("Database is unavailable; draft was not saved");
        return;
      }
      setBookId(result.id);
      void utils.writer.books.invalidate();
      toast.success("Book draft saved");
    },
    onError: error => toast.error(error.message),
  });
  const submit = trpc.writer.submitBook.useMutation({
    onSuccess: () => {
      void utils.writer.books.invalidate();
      toast.success("Your story has been submitted for review.");
    },
    onError: error => toast.error(error.message),
  });
  const upload = trpc.uploads.cover.useMutation({
    onSuccess: result => {
      setCoverUrl(result.url);
      toast.success("Cover uploaded");
    },
    onError: error => toast.error(error.message),
  });

  const [selectedStatus, setSelectedStatus] = useState<string>();
  const [selectedNote, setSelectedNote] = useState<string | null>();
  const [loadingBook, setLoadingBook] = useState(false);
  const loadBook = async (id: number) => {
    // Load the full manuscript (chapters included) so re-saving can never
    // clobber existing chapters with the default empty chapter.
    setLoadingBook(true);
    try {
      const book = await utils.writer.book.fetch({ id });
      if (!book) {
        toast.error("Book not found");
        return;
      }
      setBookId(book.id);
      setTitle(book.title);
      setSubtitle(book.subtitle ?? "");
      setDescription(book.description);
      setCategory(book.category);
      setAuthorName(book.authorName);
      setAuthorBio(book.authorBio ?? "");
      setCoverUrl(book.coverUrl ?? "");
      setPriceNaira(koboToNairaInput(book.priceKobo));
      setFreePreviewChapters(book.freePreviewChapters ?? 1);
      setSelectedStatus(book.status);
      setSelectedNote(book.adminNote);
      setChapters(
        book.chapters.length
          ? book.chapters.map(chapter => ({
              title: chapter.title,
              body: chapter.body,
            }))
          : [{ title: "Chapter One", body: "" }]
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not load this book"
      );
    } finally {
      setLoadingBook(false);
    }
  };
  const reset = () => {
    setBookId(undefined);
    setTitle("");
    setSubtitle("");
    setDescription("");
    setCategory("Christian Fiction");
    setAuthorBio("");
    setCoverUrl("");
    setPriceNaira("0");
    setFreePreviewChapters(1);
    setSelectedStatus(undefined);
    setSelectedNote(undefined);
    setChapters([{ title: "Chapter One", body: "" }]);
  };
  const saveDraft = () => {
    const priceKobo = nairaToKobo(priceNaira);
    if (priceKobo === null) {
      toast.error(
        "Price must be 0 (free) or a naira amount like 1500 or 1500.50"
      );
      return;
    }
    save.mutate({
      id: bookId,
      title,
      subtitle,
      description,
      category,
      authorName,
      authorBio,
      coverUrl: coverUrl || undefined,
      priceKobo,
      freePreviewChapters,
      chapters,
    });
  };
  const submitForReview = () => {
    if (!bookId) {
      toast.error("Save the draft before submitting it");
      return;
    }
    submit.mutate({ id: bookId });
  };
  const uploadCover = (file?: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024)
      return toast.error("Cover must be smaller than 5MB");
    const reader = new FileReader();
    reader.onload = () => {
      const encoded = String(reader.result).split(",")[1];
      upload.mutate({
        filename: file.name,
        contentType: file.type as "image/jpeg" | "image/png" | "image/webp",
        base64: encoded,
      });
    };
    reader.readAsDataURL(file);
  };

  if (loading)
    return (
      <div className="min-h-screen grid place-items-center">
        Loading your writer studio…
      </div>
    );
  if (!isAuthenticated)
    return (
      <main className="min-h-screen grid place-items-center p-6">
        <section className="max-w-md text-center space-y-5">
          <BookOpen className="mx-auto" size={34} />
          <p className="uppercase tracking-[0.2em] text-xs">
            The writer’s desk
          </p>
          <h1 className="text-4xl font-serif">Bring a story into the light.</h1>
          <p className="text-muted-foreground">
            Sign in to create a book, add chapters, and submit it for editorial
            review.
          </p>
          <button
            className="button button-primary"
            onClick={() => startLogin()}
          >
            Sign in to write
          </button>
        </section>
      </main>
    );

  return (
    <main className="min-h-screen bg-background px-4 py-8 md:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/create"
              className="inline-flex items-center gap-2 text-sm text-muted-foreground"
            >
              <ArrowLeft size={15} /> Writer Studio
            </Link>
            <p className="mt-5 uppercase tracking-[0.2em] text-xs text-muted-foreground">
              Phase One publishing
            </p>
            <h1 className="mt-2 text-4xl font-serif">Create a book</h1>
            <p className="mt-2 max-w-2xl text-muted-foreground">
              Draft privately, then send your story to Blossom’s editors.
              Nothing becomes public until it is approved.
            </p>
          </div>
          <div className="flex gap-3">
            <button className="button button-outline" onClick={reset}>
              New draft
            </button>
            <button
              className="button button-primary"
              disabled={save.isPending}
              onClick={saveDraft}
            >
              {save.isPending ? (
                <Loader2 className="animate-spin" size={15} />
              ) : (
                <Check size={15} />
              )}{" "}
              Save draft
            </button>
            <button
              className="button button-primary"
              disabled={!bookId || submit.isPending}
              onClick={submitForReview}
            >
              <Send size={15} /> Submit for review
            </button>
          </div>
        </header>
        {bookId && selectedStatus && (
          <section className="mb-6 rounded-2xl border bg-card p-5">
            <p className="text-sm">
              Status: <strong className="capitalize">{selectedStatus}</strong>
              {selectedStatus === "pending" &&
                " — with Blossom's editors for review."}
              {selectedStatus === "published" &&
                " — live in the reading room. Saving changes returns it to draft."}
            </p>
            {selectedStatus === "rejected" && selectedNote && (
              <p className="mt-2 text-sm text-muted-foreground">
                Editor's note: {selectedNote}
              </p>
            )}
          </section>
        )}
        <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
          <section className="space-y-5">
            <div className="rounded-2xl border bg-card p-5 space-y-4">
              <h2 className="text-xl font-serif">Book details</h2>
              <input
                className="w-full rounded-lg border bg-background p-3"
                value={title}
                onChange={e => setTitle(e.target.value)}
                aria-label="Book title"
                placeholder="Book title"
              />
              <input
                className="w-full rounded-lg border bg-background p-3"
                value={subtitle}
                onChange={e => setSubtitle(e.target.value)}
                aria-label="Subtitle (optional)"
                placeholder="Subtitle (optional)"
              />
              <textarea
                className="w-full rounded-lg border bg-background p-3"
                value={description}
                onChange={e => setDescription(e.target.value)}
                aria-label="Synopsis"
                placeholder="Synopsis"
                rows={5}
              />
              <div className="grid gap-4 md:grid-cols-2">
                <input
                  className="w-full rounded-lg border bg-background p-3"
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  aria-label="Category"
                  placeholder="Category"
                />
                <label className="rounded-lg border bg-background p-3 text-sm">
                  <span className="block text-muted-foreground">
                    Cover image
                  </span>
                  <input
                    className="mt-2 w-full"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={e => uploadCover(e.target.files?.[0])}
                  />
                  {coverUrl && (
                    <span className="mt-2 block text-xs text-emerald-600">
                      Cover uploaded
                    </span>
                  )}
                </label>
              </div>
            </div>
            <div className="rounded-2xl border bg-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-serif">Author</h2>
                <span className="text-xs text-muted-foreground">
                  Your profile can be expanded later
                </span>
              </div>
              <input
                className="w-full rounded-lg border bg-background p-3"
                value={authorName}
                onChange={e => setAuthorName(e.target.value)}
                aria-label="Author name"
                placeholder="Author name"
              />
              <textarea
                className="w-full rounded-lg border bg-background p-3"
                value={authorBio}
                onChange={e => setAuthorBio(e.target.value)}
                aria-label="Short author biography"
                placeholder="Short author biography"
                rows={3}
              />
            </div>
            <div className="rounded-2xl border bg-card p-5 space-y-4">
              <h2 className="text-xl font-serif">Price</h2>
              <p className="text-sm text-muted-foreground">
                Set 0 to keep the book free for everyone. A paid book keeps
                the first preview chapters open and locks the rest until a
                reader buys it.
                {commerceQuery.data && !commerceQuery.data.configured
                  ? " Payments are not enabled yet, so a priced book cannot be bought until Paystack keys are configured — readers will see the preview and an honest notice."
                  : ""}
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="text-sm">
                  <span className="block text-muted-foreground">
                    Price in naira (₦, 0 = free)
                  </span>
                  <input
                    className="mt-1 w-full rounded-lg border bg-background p-3"
                    value={priceNaira}
                    onChange={e => setPriceNaira(e.target.value)}
                    inputMode="decimal"
                    aria-label="Price in naira, 0 for free"
                    placeholder="0"
                  />
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {nairaToKobo(priceNaira) === null
                      ? "Enter 0 or an amount like 1500"
                      : `Readers will see: ${formatNaira(nairaToKobo(priceNaira) ?? 0)}`}
                  </span>
                </label>
                <label className="text-sm">
                  <span className="block text-muted-foreground">
                    Free preview chapters
                  </span>
                  <input
                    className="mt-1 w-full rounded-lg border bg-background p-3"
                    type="number"
                    min={0}
                    max={20}
                    value={freePreviewChapters}
                    onChange={e =>
                      setFreePreviewChapters(
                        Math.min(
                          20,
                          Math.max(0, Math.floor(Number(e.target.value) || 0))
                        )
                      )
                    }
                    aria-label="Free preview chapters"
                  />
                </label>
              </div>
            </div>
            <div className="rounded-2xl border bg-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-serif">Chapters</h2>
                <button
                  className="button button-outline"
                  onClick={() =>
                    setChapters([
                      ...chapters,
                      { title: `Chapter ${chapters.length + 1}`, body: "" },
                    ])
                  }
                >
                  <Plus size={15} /> Add chapter
                </button>
              </div>
              {chapters.map((chapter, index) => (
                <div
                  className="rounded-xl border bg-background p-4 space-y-3"
                  key={index}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground">
                      {index + 1}
                    </span>
                    <input
                      className="flex-1 rounded-lg border bg-card p-3"
                      value={chapter.title}
                      onChange={e =>
                        setChapters(
                          chapters.map((item, i) =>
                            i === index
                              ? { ...item, title: e.target.value }
                              : item
                          )
                        )
                      }
                      aria-label={`Chapter ${index + 1} title`}
                      placeholder="Chapter title"
                    />
                    {chapters.length > 1 && (
                      <button
                        aria-label={`Delete chapter ${index + 1}`}
                        onClick={() =>
                          setChapters(chapters.filter((_, i) => i !== index))
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                  <textarea
                    className="w-full rounded-lg border bg-card p-3"
                    value={chapter.body}
                    onChange={e =>
                      setChapters(
                        chapters.map((item, i) =>
                          i === index ? { ...item, body: e.target.value } : item
                        )
                      )
                    }
                    aria-label={`Chapter ${index + 1} body`}
                    placeholder="Write this chapter…"
                    rows={9}
                  />
                </div>
              ))}
            </div>
          </section>
          <aside className="space-y-5">
            <div className="rounded-2xl border bg-card p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                Your books
              </p>
              <div className="mt-4 space-y-2">
                {booksQuery.data?.map(book => (
                  <button
                    className="block w-full rounded-lg border p-3 text-left hover:bg-muted"
                    key={book.id}
                    disabled={loadingBook}
                    onClick={() => void loadBook(book.id)}
                  >
                    <strong className="block">{book.title}</strong>
                    <span className="text-xs capitalize text-muted-foreground">
                      {book.status}
                      {book.status === "rejected" && book.adminNote
                        ? " · editor note inside"
                        : ""}
                    </span>
                  </button>
                ))}
                {!booksQuery.data?.length && (
                  <p className="text-sm text-muted-foreground">
                    No drafts yet. Start your first book.
                  </p>
                )}
              </div>
            </div>
            <div className="rounded-2xl border bg-card p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                Sales &amp; earnings
              </p>
              {earningsQuery.data ? (
                <div className="mt-3 space-y-2 text-sm">
                  <p>
                    <strong>{earningsQuery.data.paidOrders}</strong> paid{" "}
                    {earningsQuery.data.paidOrders === 1 ? "order" : "orders"}{" "}
                    · gross {formatNaira(earningsQuery.data.grossKobo)}
                  </p>
                  <p>
                    Platform fee ({earningsQuery.data.feePercent}%):{" "}
                    {formatNaira(earningsQuery.data.platformFeeKobo)}
                  </p>
                  <p>
                    Your share:{" "}
                    <strong>
                      {formatNaira(earningsQuery.data.writerShareKobo)}
                    </strong>
                  </p>
                  {earningsQuery.data.perBook.map(row => (
                    <p key={row.storyId} className="text-muted-foreground">
                      {row.title}: {row.paidOrders} sold ·{" "}
                      {formatNaira(row.grossKobo)}
                    </p>
                  ))}
                  <p className="text-xs text-muted-foreground">
                    {earningsQuery.data.payoutNote}
                  </p>
                </div>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  Loading sales…
                </p>
              )}
            </div>
            <div className="rounded-2xl bg-slate-950 p-5 text-slate-100">
              <p className="text-xs uppercase tracking-[0.18em] text-amber-300">
                Editorial promise
              </p>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                Every writer submission stays private until an administrator
                reviews and approves it.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
