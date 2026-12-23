import { Ionicons } from "@expo/vector-icons";
import { Link, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Pressable,
  RefreshControl,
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
  ratingLabel,
  webUrl,
  type StoryDetail,
} from "@/lib/api";
import {
  getProgress,
  isBookSaved,
  toggleSavedBook,
  type ReadingProgress,
} from "@/lib/local-library";

export default function StoryScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const [story, setStory] = useState<StoryDetail>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [progress, setProgress] = useState<ReadingProgress>();

  const load = useCallback(async () => {
    if (!slug) return;
    try {
      const detail = await getStory(slug);
      setStory(detail);
      setError(detail ? undefined : "This story is not available.");
      if (detail) {
        setSaved(await isBookSaved(detail.slug));
        setProgress(await getProgress(detail.slug));
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load this story."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [slug]);

  // Reload on focus so returning from the reader refreshes "continue".
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  if (loading && !story) {
    return (
      <ScreenContainer edges={["bottom", "left", "right"]}>
        <View style={styles.center}>
          <ActivityIndicator
            color={colors.primary}
            accessibilityLabel="Loading story"
          />
        </View>
      </ScreenContainer>
    );
  }

  if (!story) {
    return (
      <ScreenContainer edges={["bottom", "left", "right"]}>
        <View style={styles.center}>
          <Text style={styles.title}>Story unavailable</Text>
          <Text style={styles.body}>
            {error ?? "Return to Discover and try another story."}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Try loading this story again"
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

  const paid = story.access.paid;
  const lockedCount = story.chapters.filter(chapter => chapter.locked).length;
  const firstReadable = story.chapters.findIndex(chapter => !chapter.locked);
  const continueIndex =
    progress && progress.chapterIndex < story.chapters.length
      ? progress.chapterIndex
      : firstReadable;

  return (
    <>
      <Stack.Screen options={{ title: story.title }} />
      <ScreenContainer edges={["bottom", "left", "right"]}>
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load();
              }}
              tintColor={colors.primary}
            />
          }
        >
          {story.coverUrl ? (
            <Image
              source={{ uri: story.coverUrl }}
              style={styles.cover}
              accessibilityLabel={`Cover of ${story.title}`}
            />
          ) : (
            <View style={[styles.cover, styles.coverFallback]}>
              <Text style={styles.coverInitial}>
                {story.title.trim().charAt(0).toUpperCase() || "B"}
              </Text>
            </View>
          )}
          <Text style={styles.category}>{story.category}</Text>
          <Text style={styles.title}>{story.title}</Text>
          {story.subtitle ? (
            <Text style={styles.subtitle}>{story.subtitle}</Text>
          ) : null}
          <Text style={styles.author}>
            By {story.author.name || story.authorName}
            {story.author.followers !== null
              ? ` · ${story.author.followers} follower${story.author.followers === 1 ? "" : "s"}`
              : ""}
          </Text>
          <Text style={styles.meta}>
            {ratingLabel(story)} · {story.estimatedMinutes} min read ·{" "}
            {story.chapters.length} chapter
            {story.chapters.length === 1 ? "" : "s"}
          </Text>
          <Text style={styles.price}>{formatNaira(story.priceKobo)}</Text>
          {paid && !story.access.canReadFull ? (
            <Text style={styles.lockNote}>
              {story.freePreviewChapters > 0
                ? `The first ${story.freePreviewChapters} chapter${story.freePreviewChapters === 1 ? " is" : "s are"} free to preview. `
                : ""}
              {lockedCount} chapter{lockedCount === 1 ? " is" : "s are"}{" "}
              locked. Buying happens on the Blossom Books website for now —
              in-app purchase is not built yet, and mobile sign-in is still
              coming, so a web purchase cannot unlock chapters in this app
              yet.
            </Text>
          ) : null}
          {paid && story.access.canReadFull ? (
            <Text style={styles.lockNote}>You can read this book in full.</Text>
          ) : null}

          <View style={styles.actions}>
            {continueIndex >= 0 ? (
              <Link
                href={{
                  pathname: "/read/[slug]",
                  params: { slug: story.slug, chapter: String(continueIndex) },
                }}
                asChild
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={
                    progress
                      ? `Continue reading at chapter ${progress.chapterNumber}`
                      : "Start reading"
                  }
                  style={styles.primaryButton}
                >
                  <Text style={styles.primaryButtonText}>
                    {progress
                      ? `Continue · Chapter ${progress.chapterNumber}`
                      : paid && !story.access.canReadFull
                        ? "Read free preview"
                        : "Start reading"}
                  </Text>
                </Pressable>
              </Link>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                saved
                  ? "Remove from your library on this device"
                  : "Save to your library on this device"
              }
              accessibilityState={{ selected: saved }}
              onPress={async () => setSaved(await toggleSavedBook(story))}
              style={styles.secondaryButton}
            >
              <Ionicons
                name={saved ? "bookmark" : "bookmark-outline"}
                size={18}
                color={colors.foreground}
              />
              <Text style={styles.secondaryButtonText}>
                {saved ? "Saved on this device" : "Save on this device"}
              </Text>
            </Pressable>
          </View>
          {paid && !story.access.canReadFull ? (
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Open this book on the Blossom Books website to buy it"
              onPress={() =>
                void Linking.openURL(webUrl(`/book/${story.slug}`))
              }
              style={styles.webLink}
            >
              <Text style={styles.webLinkText}>
                Buy on the website ({formatNaira(story.priceKobo)})
              </Text>
            </Pressable>
          ) : null}

          <Text style={styles.body}>{story.description}</Text>
          {story.author.bio ? (
            <>
              <Text style={styles.section}>About the author</Text>
              <Text style={styles.body}>{story.author.bio}</Text>
            </>
          ) : null}

          <View style={styles.divider} />
          <Text style={styles.section}>Chapters</Text>
          {story.chapters.length ? (
            story.chapters.map((chapter, index) => (
              <Link
                key={chapter.id}
                href={{
                  pathname: "/read/[slug]",
                  params: { slug: story.slug, chapter: String(index) },
                }}
                asChild
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Chapter ${chapter.chapterNumber}: ${chapter.title}${chapter.locked ? ", locked" : ""}`}
                  accessibilityHint={
                    chapter.locked
                      ? "Opens the locked chapter notice"
                      : "Opens this chapter"
                  }
                  style={({ pressed }) => [
                    styles.chapter,
                    pressed && { opacity: 0.75 },
                  ]}
                >
                  <View style={styles.chapterText}>
                    <Text style={styles.chapterNumber}>
                      CHAPTER {chapter.chapterNumber}
                      {chapter.locked
                        ? " · LOCKED"
                        : paid && !story.access.canReadFull
                          ? " · FREE PREVIEW"
                          : ""}
                    </Text>
                    <Text style={styles.chapterTitle}>{chapter.title}</Text>
                  </View>
                  <Ionicons
                    name={chapter.locked ? "lock-closed" : "chevron-forward"}
                    size={20}
                    color={colors.muted}
                  />
                </Pressable>
              </Link>
            ))
          ) : (
            <Text style={styles.body}>
              Chapters will appear here once this story is published.
            </Text>
          )}
        </ScrollView>
      </ScreenContainer>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, paddingBottom: 40 },
  center: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    padding: spacing.lg,
  },
  cover: {
    alignSelf: "center",
    backgroundColor: colors.peach,
    borderRadius: 12,
    height: 300,
    marginBottom: 24,
    width: 210,
  },
  coverFallback: { alignItems: "center", justifyContent: "center" },
  coverInitial: { color: colors.primary, fontSize: 84, fontWeight: "700" },
  category: {
    color: colors.primaryText,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
    textTransform: "uppercase",
  },
  title: {
    color: colors.foreground,
    fontSize: 30,
    fontWeight: "700",
    lineHeight: 35,
    marginTop: 8,
  },
  subtitle: { color: colors.muted, fontSize: 17, lineHeight: 24, marginTop: 6 },
  author: { color: colors.muted, fontSize: 14, marginTop: 8 },
  meta: { color: colors.muted, fontSize: 13, marginTop: 6 },
  price: {
    color: colors.foreground,
    fontSize: 22,
    fontWeight: "700",
    marginTop: 14,
  },
  lockNote: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 8 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 20 },
  primaryButton: {
    backgroundColor: colors.primaryDark,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 13,
  },
  primaryButtonText: { color: "#ffffff", fontWeight: "700" },
  secondaryButton: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  secondaryButtonText: { color: colors.foreground, fontWeight: "600" },
  webLink: { marginTop: 14 },
  webLinkText: {
    color: colors.primaryText,
    fontSize: 15,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  body: { color: colors.muted, fontSize: 16, lineHeight: 24, marginTop: 18 },
  divider: { backgroundColor: colors.border, height: 1, marginVertical: 28 },
  section: {
    color: colors.foreground,
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 12,
    marginTop: 24,
  },
  chapter: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
    padding: 16,
  },
  chapterText: { flex: 1 },
  chapterNumber: {
    color: colors.primaryText,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  chapterTitle: {
    color: colors.foreground,
    fontSize: 17,
    fontWeight: "700",
    marginTop: 6,
  },
});
