import type { ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Text } from "@/components/ui/text";
import { HomeMasthead } from "@/features/home/components/home-masthead";

export function CatalogMasthead({
  title,
  description,
  showSearch,
}: {
  title: string;
  description: string;
  showSearch?: boolean;
}) {
  return (
    <SafeAreaView edges={["top", "left", "right"]}>
      <HomeMasthead title={title} showSearch={showSearch} />
      <Text className="w-full max-w-3xl self-center px-4 pt-2 text-sm leading-5 text-muted-foreground">
        {description}
      </Text>
    </SafeAreaView>
  );
}

export function CatalogHeaderContent({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView edges={["left", "right"]}>
      <View className="w-full max-w-3xl gap-4 self-center px-4 pb-3 pt-2">{children}</View>
    </SafeAreaView>
  );
}
