import { PropsWithChildren } from "react";
import { View, type ViewProps } from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";
import { colors } from "@/constants/theme";

/**
 * Screen shell. Note: this app does not use NativeWind/Tailwind, so
 * there is no `className` styling — pass a real `style` prop (the old
 * screens passed className="px-5", which silently did nothing).
 */
export function ScreenContainer({
  children,
  edges = ["top", "left", "right"],
  style,
  ...props
}: PropsWithChildren<Omit<ViewProps, "className">> & { edges?: Edge[] }) {
  return (
    <View
      style={[{ flex: 1, backgroundColor: colors.background }, style]}
      {...props}
    >
      <SafeAreaView edges={edges} style={{ flex: 1 }}>
        {children}
      </SafeAreaView>
    </View>
  );
}
