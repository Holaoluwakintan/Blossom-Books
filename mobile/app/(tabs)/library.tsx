import { Ionicons } from "@expo/vector-icons";
import { Link, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { colors, spacing } from "@/constants/theme";
import { formatNaira } from "@/lib/api";
import {
  listProgress,
  listSavedBooks,
  removeSavedBook,
  type ReadingProgress,
  type SavedBook,
} from "@/lib/local-library";

/**
 * Local library: books saved on this device + on-device reading
 * progress. There is no mobile sign-in yet, so this does NOT sync with
 * a Blossom account library — the screen says so instead of faking it.
 */
export default function LibraryScreen() {
  const [saved, setSaved] = useState<SavedBook[]>([]);
  const [progress, setProgress] = useState<ReadingProgress[]>([]);

  const load = useCallback(async () => {
    const [savedRows, progressRows] = await Promise.all([
      listSavedBooks(),
      listProgress(),
    ]);
    setSaved(savedRows);
    setProgress(progressRows);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const progressBySlug = new Map(progress.map(row => [row.slug, row]));

  return (
    <ScreenContainer
      style={{ paddingHorizontal: 20 }}
      edges={["top", "left", "right"]}
    >
      <FlatList
        data={saved}
        keyExtractor={item => item.slug}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View>
            <Text style={styles.kicker}>YOUR LIBRARY</Text>
            <Text style={styles.title}>Keep stories close.</Text>
            <Text style={styles.note}>
              Saved books and reading progress live on this device only.
              Account library sync needs mobile sign-in, which is not built
              yet — books you save or buy on the website will not appear
              here automatically.
            </Text>
            {progress.length ? (
              <>
                <Text style={styles.sectionTitle}>Continue reading</Text>
                {progress.slice(0, 5).map(row => (
                  <Link
                    key={row.slug}
                    href={{
                      pathname: "/read/[slug]",
                      params: {
                        slug: row.slug,
                        chapter: String(row.chapterIndex),
                      },
                    }}
                    asChild
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Continue ${row.title} at chapter ${row.chapterNumber} of ${row.totalChapters}`}
                      style={({ pressed }) => [
                        styles.progressRow,
                        pressed && { opacity: 0.75 },
                      ]}
                    >
                      <View style={styles.rowText}>
                        <Text style={styles.rowTitle}>{row.title}</Text>
                        <Text style={styles.rowMeta}>
                          Chapter {row.chapterNumber} of {row.totalChapters}
                          {row.chapterTitle ? ` · ${row.chapterTitle}` : ""}
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={20}
                        color={colors.muted}
                      />
                    </Pressable>
                  </Link>
                ))}
              </>
            ) : null}
            <Text style={styles.sectionTitle}>Saved on this device</Text>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Nothing saved yet</Text>
            <Text style={styles.emptyText}>
              Open a story and tap “Save on this device” to keep it here.
            </Text>
            <Link href="/discover" asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Browse stories to save"
                style={styles.button}
              >
                <Text style={styles.buttonText}>Browse stories</Text>
              </Pressable>
            </Link>
          </View>
        }
        renderItem={({ item }) => {
          const row = progressBySlug.get(item.slug);
          return (
            <View style={styles.card}>
              <Link
                href={{ pathname: "/story/[slug]", params: { slug: item.slug } }}
                asChild
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${item.title} by ${item.authorName}, ${formatNaira(item.priceKobo)}${row ? `, last read chapter ${row.chapterNumber} of ${row.totalChapters}` : ""}`}
                  style={({ pressed }) => [
                    styles.cardMain,
                    pressed && { opacity: 0.82 },
                  ]}
                >
                  {item.coverUrl ? (
                    <Image
                      source={{ uri: item.coverUrl }}
                      style={styles.cover}
                    />
                  ) : (
                    <View style={[styles.cover, styles.coverFallback]}>
                      <Text style={styles.coverInitial}>
                        {item.title.trim().charAt(0).toUpperCase() || "B"}
                      </Text>
                    </View>
                  )}
                  <View style={styles.cardBody}>
                    <Text style={styles.category}>{item.category}</Text>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={styles.author}>By {item.authorName}</Text>
                    <Text style={styles.meta}>
                      {formatNaira(item.priceKobo)}
                      {row
                        ? ` · Chapter ${row.chapterNumber} of ${row.totalChapters}`
                        : ""}
                    </Text>
                  </View>
                </Pressable>
              </Link>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.title} from this device library`}
                onPress={async () => {
                  await removeSavedBook(item.slug);
                  await load();
                }}
                style={styles.removeButton}
              >
                <Ionicons name="trash-outline" size={20} color={colors.muted} />
              </Pressable>
            </View>
          );
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.lg, paddingBottom: 36 },
  kicker: {
    color: colors.primaryText,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 2,
  },
  title: {
    color: colors.foreground,
    fontSize: 32,
    fontWeight: "700",
    marginTop: 10,
  },
  note: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 14 },
  sectionTitle: {
    color: colors.foreground,
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 12,
    marginTop: 28,
  },
  progressRow: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    gap: 12,
    marginBottom: 10,
    padding: 16,
  },
  rowText: { flex: 1 },
  rowTitle: { color: colors.foreground, fontSize: 16, fontWeight: "700" },
  rowMeta: { color: colors.muted, fontSize: 13, marginTop: 4 },
  empty: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 24,
  },
  emptyTitle: { color: colors.foreground, fontSize: 18, fontWeight: "700" },
  emptyText: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
    textAlign: "center",
  },
  button: {
    backgroundColor: colors.primaryDark,
    borderRadius: 10,
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  buttonText: { color: "#ffffff", fontWeight: "700" },
  card: {
    alignItems: "stretch",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    marginBottom: 14,
    overflow: "hidden",
  },
  cardMain: { flex: 1, flexDirection: "row" },
  cover: { backgroundColor: colors.peach, height: 132, width: 88 },
  coverFallback: { alignItems: "center", justifyContent: "center" },
  coverInitial: { color: colors.primary, fontSize: 34, fontWeight: "700" },
  cardBody: { flex: 1, padding: 14 },
  category: {
    color: colors.primaryText,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  cardTitle: {
    color: colors.foreground,
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 22,
    marginTop: 6,
  },
  author: { color: colors.muted, fontSize: 13, marginTop: 4 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 10 },
  removeButton: {
    alignItems: "center",
    justifyContent: "center",
    minWidth: 48,
    paddingHorizontal: 10,
  },
});
