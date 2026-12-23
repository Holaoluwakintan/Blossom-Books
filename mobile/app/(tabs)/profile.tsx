import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import { useCallback, useEffect, useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { ScreenContainer } from "@/components/screen-container";
import { colors, spacing } from "@/constants/theme";
import { apiBaseUrl, getCommerceStatus, webUrl } from "@/lib/api";

/**
 * Profile / about. There is no mobile sign-in yet, so this screen shows
 * no fake user: it explains the account situation honestly, links to
 * the real web policy/account pages, and reports live API status.
 */
export default function ProfileScreen() {
  const [apiState, setApiState] = useState<
    "checking" | "online" | "offline"
  >("checking");
  const [payments, setPayments] = useState<string>("Checking…");

  const checkApi = useCallback(async () => {
    setApiState("checking");
    try {
      const status = await getCommerceStatus();
      setApiState("online");
      setPayments(
        status?.configured
          ? "Payments are enabled on the website (Paystack). In-app purchase is not built yet."
          : "Payments are not enabled yet. Free books and free previews work as normal."
      );
    } catch {
      setApiState("offline");
      setPayments("Unknown — the server could not be reached.");
    }
  }, []);

  useEffect(() => {
    void checkApi();
  }, [checkApi]);

  const version = Constants.expoConfig?.version ?? "1.1.0";

  return (
    <ScreenContainer
      style={{ paddingHorizontal: 20 }}
      edges={["top", "left", "right"]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>BLOSSOM BOOKS</Text>
        <Text style={styles.title}>Your reading life, in one place.</Text>
        <Text style={styles.body}>
          You are browsing as a guest. Mobile sign-in is not built yet, so
          this app cannot show your account, sync your library, or unlock
          books bought on the website. Saved books and progress stay on
          this device for now. Account features — sign-in, buying, writing
          and account deletion — work on the Blossom Books website.
        </Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Server status</Text>
          <Text style={styles.cardText} accessibilityLiveRegion="polite">
            {apiState === "checking"
              ? "Checking the server…"
              : apiState === "online"
                ? "Online — the catalogue server answered."
                : "Offline — the server could not be reached. Check your connection; saved books on this device are still listed in your library, but chapters need the server."}
          </Text>
          <Text style={styles.cardText}>{payments}</Text>
          <Text style={styles.cardText}>Server: {apiBaseUrl}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Check server status again"
            onPress={() => void checkApi()}
            style={styles.retry}
          >
            <Text style={styles.retryText}>Check again</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>On the website</Text>
        <WebLink label="Privacy policy" path="/privacy" />
        <WebLink label="Terms of use" path="/terms" />
        <WebLink label="Community guidelines" path="/community-guidelines" />
        <WebLink label="Copyright policy" path="/copyright" />
        <WebLink label="Delete your account" path="/delete-account" />
        <WebLink label="Open Blossom Books on the web" path="/" />

        <Text style={styles.sectionTitle}>About this app</Text>
        <Text style={styles.body}>
          Blossom Books is a community where Christian writers publish —
          books by many authors, hosted by Blossom. This app lets you
          discover books, read free books and free previews in full, and
          keep a library on this device.
        </Text>
        <Text style={styles.version}>Version {version}</Text>
      </ScrollView>
    </ScreenContainer>
  );
}

function WebLink({ label, path }: { label: string; path: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${label} (opens the website)`}
      onPress={() => void Linking.openURL(webUrl(path))}
      style={({ pressed }) => [styles.linkRow, pressed && { opacity: 0.75 }]}
    >
      <Text style={styles.linkText}>{label}</Text>
      <Ionicons name="open-outline" size={18} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.lg, paddingBottom: 40 },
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
    lineHeight: 38,
    marginTop: 10,
  },
  body: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 14 },
  card: {
    backgroundColor: colors.lavender,
    borderRadius: 16,
    marginTop: 24,
    padding: 20,
  },
  cardTitle: { color: colors.foreground, fontSize: 17, fontWeight: "700" },
  cardText: {
    color: colors.foreground,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
  retry: {
    alignSelf: "flex-start",
    backgroundColor: colors.primaryDark,
    borderRadius: 10,
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  retryText: { color: "#ffffff", fontWeight: "700" },
  sectionTitle: {
    color: colors.foreground,
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 8,
    marginTop: 30,
  },
  linkRow: {
    alignItems: "center",
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 52,
    paddingVertical: 14,
  },
  linkText: { color: colors.foreground, fontSize: 16, fontWeight: "600" },
  version: { color: colors.muted, fontSize: 13, marginTop: 24 },
});
