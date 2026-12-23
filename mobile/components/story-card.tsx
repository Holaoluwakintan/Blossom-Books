import { Link } from "expo-router";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/constants/theme";
import { formatNaira, ratingLabel, type Story } from "@/lib/api";

/** Catalogue card shared by Home and Discover. */
export function StoryCard({ story }: { story: Story }) {
  const price = formatNaira(story.priceKobo);
  return (
    <Link
      href={{ pathname: "/story/[slug]", params: { slug: story.slug } }}
      asChild
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${story.title} by ${story.authorName}, ${story.category}, ${price}. ${ratingLabel(story)}`}
        accessibilityHint="Opens the story page"
        style={({ pressed }) => [styles.card, pressed && { opacity: 0.82 }]}
      >
        {story.coverUrl ? (
          <Image
            source={{ uri: story.coverUrl }}
            style={styles.cover}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <View style={[styles.cover, styles.coverFallback]}>
            <Text style={styles.coverInitial}>
              {story.title.trim().charAt(0).toUpperCase() || "B"}
            </Text>
          </View>
        )}
        <View style={styles.cardBody}>
          <Text style={styles.category}>{story.category}</Text>
          <Text style={styles.cardTitle}>{story.title}</Text>
          <Text style={styles.author}>By {story.authorName}</Text>
          <Text numberOfLines={2} style={styles.description}>
            {story.description}
          </Text>
          <Text style={styles.meta}>
            {price} · {ratingLabel(story)} · {story.estimatedMinutes} min
            read
          </Text>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    marginBottom: 14,
    overflow: "hidden",
  },
  cover: { backgroundColor: colors.peach, height: 180, width: 116 },
  coverFallback: { alignItems: "center", justifyContent: "center" },
  coverInitial: {
    color: colors.primary,
    fontSize: 44,
    fontWeight: "700",
  },
  cardBody: { flex: 1, padding: 14 },
  category: {
    color: colors.primary,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  cardTitle: {
    color: colors.foreground,
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 23,
    marginTop: 6,
  },
  author: { color: colors.muted, fontSize: 13, marginTop: 4 },
  description: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 12,
  },
  meta: { color: colors.muted, fontSize: 12, marginTop: 12 },
});
