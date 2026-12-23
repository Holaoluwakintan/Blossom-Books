import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { StoryCard } from "@/components/story-card";
import { colors, spacing } from "@/constants/theme";
import {
  listCategories,
  listStories,
  type Story,
  type StoryCategory,
} from "@/lib/api";

export default function DiscoverScreen() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | undefined>(undefined);
  const [categories, setCategories] = useState<StoryCategory[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string>();
  const requestSeq = useRef(0);

  const load = useCallback(
    async (nextQuery: string, nextCategory: string | undefined) => {
      const seq = ++requestSeq.current;
      try {
        const rows = await listStories({
          query: nextQuery.trim() || undefined,
          category: nextCategory,
          limit: 50,
        });
        if (seq !== requestSeq.current) return; // stale response
        setStories(rows);
        setError(undefined);
      } catch (err) {
        if (seq !== requestSeq.current) return;
        // A failed search must never look like "no stories" (audit finding).
        setStories([]);
        setError(
          err instanceof Error ? err.message : "Could not search stories."
        );
      } finally {
        if (seq === requestSeq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    listCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    setLoading(true);
    const timer = setTimeout(() => void load(query, category), 300);
    return () => clearTimeout(timer);
  }, [query, category, load]);

  return (
    <ScreenContainer
      style={{ paddingHorizontal: 20 }}
      edges={["top", "left", "right"]}
    >
      <FlatList
        data={stories}
        keyExtractor={item => String(item.id)}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void load(query, category);
            }}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View>
            <Text style={styles.kicker}>DISCOVER</Text>
            <Text style={styles.title}>Find your next favourite.</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search stories, writers, themes"
              placeholderTextColor={colors.muted}
              style={styles.input}
              accessibilityLabel="Search stories, writers and themes"
              returnKeyType="search"
              autoCorrect={false}
            />
            {categories.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.pills}
                accessibilityLabel="Filter by category"
              >
                <CategoryPill
                  label="All stories"
                  selected={category === undefined}
                  onPress={() => setCategory(undefined)}
                />
                {categories.map(row => (
                  <CategoryPill
                    key={row.category}
                    label={`${row.category} (${row.count})`}
                    selected={category === row.category}
                    onPress={() =>
                      setCategory(
                        category === row.category ? undefined : row.category
                      )
                    }
                  />
                ))}
              </ScrollView>
            ) : null}
            <Text style={styles.result} accessibilityLiveRegion="polite">
              {loading
                ? "Searching…"
                : error
                  ? "Search failed"
                  : `${stories.length} ${stories.length === 1 ? "story" : "stories"}`}
            </Text>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator
              color={colors.primary}
              accessibilityLabel="Searching stories"
            />
          ) : error ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Could not search</Text>
              <Text style={styles.emptyText}>{error}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Try the search again"
                onPress={() => {
                  setLoading(true);
                  void load(query, category);
                }}
                style={styles.retry}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : (
            <Text style={styles.emptyText}>
              No stories matched that search. Try another word or category.
            </Text>
          )
        }
        renderItem={({ item }) => <StoryCard story={item} />}
      />
    </ScreenContainer>
  );
}

function CategoryPill({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Category ${label}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.pill, selected && styles.pillSelected]}
    >
      <Text style={[styles.pillText, selected && styles.pillTextSelected]}>
        {label}
      </Text>
    </Pressable>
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
    fontSize: 30,
    fontWeight: "700",
    marginTop: 10,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 12,
    borderWidth: 1,
    color: colors.foreground,
    fontSize: 15,
    marginTop: 22,
    padding: 14,
  },
  pills: { gap: 8, paddingTop: 14, paddingRight: 4 },
  pill: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  pillSelected: {
    backgroundColor: colors.primaryDark,
    borderColor: colors.primaryDark,
  },
  pillText: { color: colors.foreground, fontSize: 13, fontWeight: "600" },
  pillTextSelected: { color: "#ffffff" },
  result: { color: colors.muted, fontSize: 13, marginBottom: 12, marginTop: 18 },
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
  retry: {
    backgroundColor: colors.primaryDark,
    borderRadius: 10,
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  retryText: { color: "#ffffff", fontWeight: "700" },
});
