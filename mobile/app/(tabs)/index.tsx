import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { StoryCard } from "@/components/story-card";
import { colors, spacing } from "@/constants/theme";
import { listStories, type Story } from "@/lib/api";

export default function HomeScreen() {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    try {
      const rows = await listStories({ limit: 20 });
      setStories(rows);
      setError(undefined);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load stories."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <ScreenContainer
      style={{ paddingHorizontal: 20 }}
      edges={["top", "left", "right"]}
    >
      <FlatList
        data={stories}
        keyExtractor={item => String(item.id)}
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
        ListHeaderComponent={
          <View>
            <Text style={styles.kicker}>BLOSSOM BOOKS</Text>
            <Text style={styles.title}>Make room for a good story.</Text>
            <Text style={styles.subtitle}>
              A community where Christian writers publish — books by many
              authors, hosted by Blossom.
            </Text>
            <Text style={styles.sectionTitle}>Freshly published</Text>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator
              color={colors.primary}
              accessibilityLabel="Loading stories"
            />
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>
                {error ? "Could not load stories" : "No published stories yet"}
              </Text>
              <Text style={styles.emptyText}>
                {error ?? "Check back soon for the first Blossom book."}
              </Text>
              {error ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Try loading stories again"
                  onPress={() => {
                    setLoading(true);
                    void load();
                  }}
                  style={styles.retry}
                >
                  <Text style={styles.retryText}>Try again</Text>
                </Pressable>
              ) : null}
            </View>
          )
        }
        renderItem={({ item }) => <StoryCard story={item} />}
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
    fontSize: 34,
    fontWeight: "700",
    lineHeight: 39,
    marginTop: 10,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 12,
    marginBottom: 28,
  },
  sectionTitle: {
    color: colors.foreground,
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 14,
  },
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
    marginTop: 8,
    textAlign: "center",
  },
  retry: {
    backgroundColor: colors.primaryDark,
    borderRadius: 10,
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  retryText: { color: "#ffffff", fontWeight: "700" },
});
