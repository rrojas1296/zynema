import { ScrollView, View } from "react-native";
import { Text } from "@/components/ui/text";
import { GradientPanel } from "@/components/ui/gradient-surface";
import type { Details } from "../types/catalog.types";
import { parseMetadata } from "../utils/metadata";
import { CatalogImage } from "./catalog-image";
import { useCatalogTranslation } from "../i18n";

export function MediaMetadata({ detail }: { detail: Details }) {
  const { t } = useCatalogTranslation();
  const metadata = parseMetadata(detail.metadata);
  const groups = [
    { key: "creators", names: metadata.creators.map((person) => person.name) },
    { key: "studios", names: metadata.studios },
    { key: "countries", names: metadata.countries },
  ];
  return (
    <View className="gap-5 py-4">
      <GradientPanel className="gap-2 p-4">
        <Text accessibilityRole="header" className="text-xl font-bold">
          {t("overview")}
        </Text>
        <Text className="leading-6 text-muted-foreground">
          {detail.overview || t("noOverview")}
        </Text>
      </GradientPanel>
      {detail.originalTitle !== detail.title ? (
        <View>
          <Text className="text-muted-foreground">{t("originalTitle")}</Text>
          <Text>{detail.originalTitle}</Text>
        </View>
      ) : null}
      {groups
        .filter((group) => group.names.length)
        .map((group) => (
          <View key={group.key}>
            <Text className="text-muted-foreground">{t(group.key)}</Text>
            <Text>{group.names.join(", ")}</Text>
          </View>
        ))}
      {metadata.crew.length ? (
        <View className="gap-2">
          <Text accessibilityRole="header" className="text-xl font-bold">
            {t("crew")}
          </Text>
          {metadata.crew.map((person, index) => (
            <Text key={`${person.id}:${index}`}>
              <Text className="text-muted-foreground">{person.job}: </Text>
              {person.name}
            </Text>
          ))}
        </View>
      ) : null}
      {metadata.cast.length ? (
        <View className="gap-3">
          <Text accessibilityRole="header" className="text-xl font-bold">
            {t("cast")}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-4">
              {metadata.cast.map((person, index) => (
                <View key={`${person.id}:${index}`} style={{ width: 104 }} className="gap-2">
                  <CatalogImage uri={person.photo ?? null} label={person.name} />
                  <Text className="font-semibold">{person.name}</Text>
                  <Text className="text-sm text-muted-foreground">{person.character}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
