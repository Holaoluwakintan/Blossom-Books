export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

/**
 * Share a link honestly: Web Share API when available, otherwise copy to
 * the clipboard (with a textarea fallback for non-secure contexts).
 * Callers must only toast success for "shared"/"copied".
 */
export async function shareLink(options: {
  title: string;
  text?: string;
  url: string;
}): Promise<ShareOutcome> {
  const { title, text, url } = options;
  if (typeof navigator !== "undefined" && "share" in navigator) {
    try {
      await navigator.share({ title, text, url });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError")
        return "cancelled";
      // Fall through to clipboard on other share failures.
    }
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return "copied";
    }
    throw new Error("Clipboard API unavailable");
  } catch {
    try {
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand("copy");
      textarea.remove();
      return ok ? "copied" : "failed";
    } catch {
      return "failed";
    }
  }
}
