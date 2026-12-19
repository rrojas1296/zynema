import type { ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Screen } from "@/components/shared/screen";
import { ZynemaBrand } from "@/components/shared/zynema-brand";
import { mobileGradients } from "@/constants/design-tokens";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <Screen gradient={false}>
      <Image
        source={require("../../../../assets/images/auth-background.jpg")}
        className="absolute inset-0 h-full w-full"
        contentFit="cover"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <LinearGradient
        colors={mobileGradients.auth}
        locations={[0, 0.49, 1]}
        pointerEvents="none"
        className="absolute inset-0"
      />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerClassName="flex-grow justify-center p-6"
      >
        <View className="w-full max-w-lg self-center gap-8 py-8">
          <ZynemaBrand width={222} className="self-center" />
          {children}
        </View>
      </ScrollView>
    </Screen>
  );
}
