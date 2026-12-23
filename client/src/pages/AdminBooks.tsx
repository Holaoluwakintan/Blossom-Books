import { useState } from "react";
import { Check, Eye, Loader2, Shield, X } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

export default function AdminBooks() {
  const query = trpc.admin.pendingBooks.useQuery();
  const utils = trpc.useUtils();
  const [rejectNotes, setRejectNotes] = useState<Record<number, string>>({});
  const moderate = trpc.admin.moderateBook.useMutation({
    onSuccess: (_, input) => {
      void utils.admin.pendingBooks.invalidate();
      toast.success(
        input.status === "published"
          ? "Book approved and published"
          : "Book rejected with your note for the writer"
      );
    },
    onError: error => toast.error(error.message),
  });
  if (query.isLoading)
    return (
      <div className="min-h-screen grid place-items-center">
        <Loader2 className="animate-spin" /> Loading submissions…
      </div>
    );
  if (query.error)
    return (
      <div className="min-h-screen grid place-items-center p-6 text-center">
        <Shield size={30} />
        <p className="mt-3">
          You need administrator access to review submissions.
        </p>
      </div>
    );
  return (
    <main className="min-h-screen bg-background px-4 py-8 md:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header>
          <p className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
            <Shield size={14} /> Editorial operations
          </p>
          <h1 className="mt-3 text-4xl font-serif">Book submissions</h1>
          <p className="mt-2 text-muted-foreground">
            Read the full manuscript — cover, synopsis and every chapter —
            before you approve or reject. Rejection notes are shown to the
            writer in Book Studio.
          </p>
        </header>
        {!query.data?.length ? (
          <section className="rounded-2xl border bg-card p-10 text-center">
            <Check className="mx-auto" size={30} />
            <h2 className="mt-4 text-2xl font-serif">No pending submissions</h2>
            <p className="mt-2 text-muted-foreground">
              New writer books will appear here after they are submitted.
            </p>
          </section>
        ) : (
          <div className="space-y-5">
            {query.data.map(book => (
              <article
                className="rounded-2xl border bg-card p-5 md:p-7"
                key={book.id}
              >
                <div className="flex flex-wrap items-start justify-between gap-5">
                  <div className="flex items-start gap-4">
                    {book.coverUrl ? (
                      <img
                        src={book.coverUrl}
                        alt={`Cover of ${book.title}`}
                        className="h-36 w-24 rounded-lg object-cover border"
                      />
                    ) : (
                      <div className="grid h-36 w-24 place-items-center rounded-lg border bg-muted text-xs text-muted-foreground">
                        No cover
                      </div>
                    )}
                    <div>
                      <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                        Pending review · {book.category}
                      </p>
                      <h2 className="mt-2 text-3xl font-serif">{book.title}</h2>
                      {book.subtitle && (
                        <p className="text-muted-foreground">{book.subtitle}</p>
                      )}
                      <p className="mt-1 text-sm text-muted-foreground">
                        By {book.authorName}
                        {book.writer?.name &&
                        book.writer.name !== book.authorName
                          ? ` (${book.writer.name})`
                          : ""}
                        {book.writer?.email ? ` · ${book.writer.email}` : ""}
                      </p>
                      {book.authorBio && (
                        <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                          {book.authorBio}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      className="button button-outline"
                      disabled={moderate.isPending}
                      onClick={() =>
                        moderate.mutate({
                          id: book.id,
                          status: "rejected",
                          note:
                            rejectNotes[book.id]?.trim() ||
                            "Please revise and resubmit this manuscript.",
                        })
                      }
                    >
                      <X size={15} /> Reject
                    </button>
                    <button
                      className="button button-primary"
                      disabled={moderate.isPending}
                      onClick={() =>
                        moderate.mutate({ id: book.id, status: "published" })
                      }
                    >
                      <Check size={15} /> Approve
                    </button>
                  </div>
                </div>
                <p className="mt-5 max-w-3xl leading-7 text-muted-foreground">
                  {book.description}
                </p>
                <label className="mt-5 block max-w-3xl text-sm">
                  <span className="text-muted-foreground">
                    Rejection note for the writer (only used if you reject)
                  </span>
                  <textarea
                    className="mt-2 w-full rounded-lg border bg-background p-3"
                    rows={3}
                    value={rejectNotes[book.id] ?? ""}
                    onChange={event =>
                      setRejectNotes({
                        ...rejectNotes,
                        [book.id]: event.target.value,
                      })
                    }
                    placeholder="Tell the writer exactly what to revise…"
                  />
                </label>
                <div className="mt-6 space-y-3">
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                    Manuscript · {book.chapters.length} chapter
                    {book.chapters.length === 1 ? "" : "s"}
                  </p>
                  {book.chapters.map(chapter => (
                    <details className="rounded-xl border p-4" key={chapter.id}>
                      <summary className="flex cursor-pointer items-center gap-2 font-medium">
                        <Eye size={14} className="text-muted-foreground" />
                        {chapter.chapterNumber}. {chapter.title}
                        <span className="text-xs font-normal text-muted-foreground">
                          {chapter.body.split(/\s+/).filter(Boolean).length}{" "}
                          words
                        </span>
                      </summary>
                      <div className="mt-4 space-y-3 leading-7 text-muted-foreground">
                        {chapter.body.split(/\n+/).map((paragraph, index) => (
                          <p key={index}>{paragraph}</p>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
