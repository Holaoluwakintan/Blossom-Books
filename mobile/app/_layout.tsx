import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="story/[slug]"
          options={{ headerShown: true, title: "Story" }}
        />
        <Stack.Screen
          name="read/[slug]"
          options={{ headerShown: true, title: "Reading" }}
        />
      </Stack>
    </>
  );
}
