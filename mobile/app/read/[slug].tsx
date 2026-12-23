import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { colors, spacing } from "@/constants/theme";
import {
  formatNaira,
  getStory,
  webUrl,
  type StoryDetail,
} from "@/lib/api";
import {
  DEFAULT_READER_FONT_SIZE,
  READER_FONT_SIZES,
  getProgress,
  getReaderFontSize,
  saveProgress,
  setReaderFontSize,
} from "@/lib/local-library";

/**
 * Chapter reader. Full text comes from stories.bySlug, which gates paid
 * chapters on the server: locked chapters arrive with body=null and are
 * shown as a lock + honest "buy on web" notice — the text is never on
 * the device. Progress and font size persist on this device only
 * (AsyncStorage); there is no mobile sign-in yet, so nothing syncs to
 * an account and the UI says so.
 */
export default function ReaderScreen() {
  const { slug, chapter } = useLocalSearchParams<{
    slug: string;
    chapter?: string;
  }>();
  const router = useRouter();
  const scrollRef = useRef<ScrollView>(null);
  const [story, setStory] = useState<StoryDetail>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [index, setIndex] = useState<number | undefined>(undefined);
  const [fontSize, setFontSize] = useState(DEFAULT_READER_FONT_SIZE);
  const [tocOpen, setTocOpen] = useState(false);

  const load = useCallback(async () => {
    if (!slug) return;
    try {
      const [detail, savedFont, progress] = await Promise.all([
        getStory(slug),
        getReaderFontSize(),
        getProgress(slug),
      ]);
      setFontSize(savedFont);
      if (!detail) {
        setError("This story is not available.");
        return;
      }
      setStory(detail);
      const requested = Number.parseInt(chapter ?? "", 10);
      const initial =
        Number.isInteger(requested) &&
        requested >= 0 &&
        requested < detail.chapters.length
          ? requested
          : progress && progress.chapterIndex < detail.chapters.length
            ? progress.chapterIndex
            : 0;
      setIndex(initial);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load this story."
      );
    } finally {
      setLoading(false);
    }
    // `chapter` is only the entry point; in-reader navigation is state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  useEffect(() => {
    void load();
  }, [load]);

  const current =
    story && index !== undefined ? story.chapters[index] : undefined;

  // Persist local progress whenever the reader lands on a chapter.
  useEffect(() => {
    if (!story || index === undefined || !current) return;
    void saveProgress({
      slug: story.slug,
      title: story.title,
      chapterIndex: index,
      chapterNumber: current.chapterNumber,
      chapterTitle: current.title,
      totalChapters: story.chapters.length,
    });
  }, [story, index, current]);

  const paragraphs = useMemo(() => {
    if (!current?.body) return [];
    return current.body
      .split(/\n\s*\n/)
      .map(paragraph => paragraph.trim())
      .filter(Boolean);
  }, [current]);

  const goTo = useCallback(
    (nextIndex: number) => {
      if (!story) return;
      const clamped = Math.min(
        story.chapters.length - 1,
        Math.max(0, nextIndex)
      );
      setIndex(clamped);
      setTocOpen(false);
      router.setParams({ chapter: String(clamped) });
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    },
    [router, story]
  );

  const changeFontSize = useCallback(
    (direction: 1 | -1) => {
      const sizes = READER_FONT_SIZES as readonly number[];
      const position = sizes.indexOf(fontSize);
      const next =
        sizes[
          Math.min(sizes.length - 1, Math.max(0, position + direction))
        ] ?? DEFAULT_READER_FONT_SIZE;
      setFontSize(next);
      void setReaderFontSize(next);
    },
    [fontSize]
  );

  if (loading) {
    return (
      <ScreenContainer edges={["bottom", "left", "right"]}>
        <View style={styles.center}>
          <ActivityIndicator
            color={colors.primary}
            accessibilityLabel="Loading chapter"
          />
        </View>
      </ScreenContainer>
    );
  }

  if (!story || index === undefined || !current) {
    return (
      <ScreenContainer edges={["bottom", "left", "right"]}>
        <View style={styles.center}>
          <Text style={styles.title}>Chapter unavailable</Text>
          <Text style={styles.body}>
            {error ?? "This story has no chapters to read yet."}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Try loading the chapter again"
            onPress={() => {
              setLoading(true);
              void load();
            }}
            style={styles.primaryButton}
          >
            <Text style={styles.primaryButtonText}>Try again</Text>
          </Pressable>
        </View>
      </ScreenContainer>
    );
  }

  const isFirst = index === 0;
  const isLast = index === story.chapters.length - 1;

  return (
    <>
      <Stack.Screen options={{ title: story.title }} />
      <ScreenContainer edges={["bottom", "left", "right"]}>
        <View style={styles.toolbar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Table of contents"
            accessibilityState={{ expanded: tocOpen }}
            onPress={() => setTocOpen(open => !open)}
            style={styles.toolButton}
          >
            <Ionicons name="list" size={20} color={colors.foreground} />
            <Text style={styles.toolText}>Contents</Text>
          </Pressable>
          <View style={styles.fontControls}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Decrease text size"
              accessibilityState={{
                disabled: fontSize === READER_FONT_SIZES[0],
              }}
              onPress={() => changeFontSize(-1)}
              style={styles.toolButton}
            >
              <Text style={styles.toolText}>A−</Text>
            </Pressable>
            <Text
              style={styles.fontSizeLabel}
              accessibilityLabel={`Text size ${fontSize}`}
            >
              {fontSize}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Increase text size"
              accessibilityState={{
                disabled:
                  fontSize ===
                  READER_FONT_SIZES[READER_FONT_SIZES.length - 1],
              }}
              onPress={() => changeFontSize(1)}
              style={styles.toolButton}
            >
              <Text style={styles.toolText}>A+</Text>
            </Pressable>
          </View>
        </View>

        {tocOpen ? (
          <ScrollView style={styles.toc} accessibilityLabel="Chapters">
            {story.chapters.map((chapterRow, chapterIndex) => (
              <Pressable
                key={chapterRow.id}
                accessibilityRole="button"
                accessibilityLabel={`Chapter ${chapterRow.chapterNumber}: ${chapterRow.title}${chapterRow.locked ? ", locked" : ""}`}
                accessibilityState={{ selected: chapterIndex === index }}
                onPress={() => goTo(chapterIndex)}
                style={[
                  styles.tocRow,
                  chapterIndex === index && styles.tocRowCurrent,
                ]}
              >
                <Text style={styles.tocText}>
                  {chapterRow.chapterNumber}. {chapterRow.title}
                </Text>
                {chapterRow.locked ? (
                  <Ionicons
                    name="lock-closed"
                    size={16}
                    color={colors.muted}
                  />
                ) : null}
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        <ScrollView ref={scrollRef} contentContainerStyle={styles.content}>
          <Text style={styles.chapterNumber}>
            CHAPTER {current.chapterNumber} OF {story.chapters.length}
          </Text>
          <Text style={styles.title}>{current.title}</Text>
          <Text style={styles.byline}>
            {story.title} · {story.authorName}
          </Text>

          {current.locked || current.body === null ? (
            <View style={styles.lockedCard}>
              <Ionicons
                name="lock-closed"
                size={36}
                color={colors.primaryText}
              />
              <Text style={styles.lockedTitle}>This chapter is locked</Text>
              <Text style={styles.body}>
                {story.title} costs {formatNaira(story.priceKobo)}. The free
                preview chapters are open; the rest unlock after purchase.
                Buying happens on the Blossom Books website for now — in-app
                purchase is not built yet, and because mobile sign-in is
                still coming, a web purchase cannot unlock chapters in this
                app yet.
              </Text>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel="Open this book on the Blossom Books website to buy it"
                onPress={() =>
                  void Linking.openURL(webUrl(`/book/${story.slug}`))
                }
                style={styles.primaryButton}
              >
                <Text style={styles.primaryButtonText}>
                  Buy on the website ({formatNaira(story.priceKobo)})
                </Text>
              </Pressable>
            </View>
          ) : paragraphs.length ? (
            paragraphs.map((paragraph, paragraphIndex) => (
              <Text
                key={paragraphIndex}
                style={[
                  styles.paragraph,
                  { fontSize, lineHeight: Math.round(fontSize * 1.65) },
                ]}
              >
                {paragraph}
              </Text>
            ))
          ) : (
            <Text style={styles.body}>This chapter has no text yet.</Text>
          )}

          <Text style={styles.progressNote}>
            Progress is saved on this device only. Account sync needs mobile
            sign-in, which is not built yet.
          </Text>

          <View style={styles.navRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous chapter"
              accessibilityState={{ disabled: isFirst }}
              disabled={isFirst}
              onPress={() => goTo(index - 1)}
              style={[styles.navButton, isFirst && styles.navButtonDisabled]}
            >
              <Ionicons
                name="chevron-back"
                size={18}
                color={isFirst ? colors.muted : colors.foreground}
              />
              <Text style={styles.navText}>Previous</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isLast ? "Finish book" : "Next chapter"}
              accessibilityState={{ disabled: isLast }}
              disabled={isLast}
              onPress={() => goTo(index + 1)}
              style={[styles.navButton, isLast && styles.navButtonDisabled]}
            >
              <Text style={styles.navText}>{isLast ? "Finish" : "Next"}</Text>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={isLast ? colors.muted : colors.foreground}
              />
            </Pressable>
          </View>
        </ScrollView>
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    padding: spacing.lg,
  },
  toolbar: {
    alignItems: "center",
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  fontControls: { alignItems: "center", flexDirection: "row", gap: 4 },
  toolButton: {
    alignItems: "center",
    flexDirection: "row",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  toolText: { color: colors.foreground, fontSize: 15, fontWeight: "700" },
  fontSizeLabel: { color: colors.muted, fontSize: 13, minWidth: 24, textAlign: "center" },
  toc: {
    backgroundColor: colors.surface,
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    maxHeight: 320,
  },
  tocRow: {
    alignItems: "center",
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
  },
  tocRowCurrent: { backgroundColor: colors.peach },
  tocText: { color: colors.foreground, flex: 1, fontSize: 15 },
  content: { padding: spacing.lg, paddingBottom: 48 },
  chapterNumber: {
    color: colors.primaryText,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
  },
  title: {
    color: colors.foreground,
    fontSize: 28,
    fontWeight: "700",
    lineHeight: 34,
    marginTop: 8,
  },
  byline: { color: colors.muted, fontSize: 14, marginTop: 8, marginBottom: 24 },
  paragraph: { color: colors.foreground, marginBottom: 18 },
  body: { color: colors.muted, fontSize: 16, lineHeight: 24, marginTop: 14 },
  lockedCard: {
    alignItems: "flex-start",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
  },
  lockedTitle: {
    color: colors.foreground,
    fontSize: 22,
    fontWeight: "700",
    marginTop: 14,
  },
  primaryButton: {
    backgroundColor: colors.primaryDark,
    borderRadius: 10,
    marginTop: 20,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  primaryButtonText: { color: "#ffffff", fontWeight: "700" },
  progressNote: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 32,
  },
  navRow: {
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    marginTop: 20,
  },
  navButton: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    flex: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    minHeight: 50,
    paddingVertical: 13,
  },
  navButtonDisabled: { opacity: 0.45 },
  navText: { color: colors.foreground, fontSize: 15, fontWeight: "700" },
});
