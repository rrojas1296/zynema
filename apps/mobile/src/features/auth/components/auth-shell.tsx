import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Screen } from "@/components/shared/screen";
import { useTheme } from "@/hooks/use-theme";

export function AuthShell({ children }: { children: ReactNode }) {
  const { isDark } = useTheme();
  return (
    <Screen>
      <Image
        source={require("../../../../assets/images/auth-background.jpg")}
        className="absolute inset-0 h-full w-full"
        contentFit="cover"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <LinearGradient
        colors={
          isDark ? ["#0b0b0bb0", "#0b0b0bf5", "#0b0b0b"] : ["#fafafacc", "#fafafaf5", "#fafafa"]
        }
        className="absolute inset-0"
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="flex-grow justify-center p-6"
      >
        <View className="w-full max-w-lg self-center gap-8 py-8">
          <Image
            source={require("../../../../assets/images/zynema-logo.png")}
            className="h-16 w-48 self-center"
            contentFit="contain"
            accessibilityLabel="Zynema"
          />
          {children}
        </View>
      </ScrollView>
    </Screen>
  );
}
