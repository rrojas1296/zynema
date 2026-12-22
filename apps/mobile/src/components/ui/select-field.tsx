import { BottomSheetFlatList, BottomSheetTextInput } from "@gorhom/bottom-sheet";
import { useCallback, useState } from "react";
import { Keyboard, Platform, StyleSheet, TextInput, View, type TextInputProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronDown, X, type LucideIcon } from "lucide-react-native";
import { Button } from "@/components/ui/button";
import { SurfaceGradient } from "@/components/ui/gradient-surface";
import { Text } from "@/components/ui/text";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";
import { SelectSheet } from "./select-sheet";

// The library's keyboard integration uses native TextInput state unavailable on web.
const SheetSearchInput = Platform.OS === "web" ? TextInput : BottomSheetTextInput;

const styles = StyleSheet.create({
  search: {
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 9999, // Matches the shared Input's rounded-full shape.
    fontSize: 16,
  },
});

export interface SelectOption<Value extends string> {
  value: Value;
  label: string;
}

export function SelectField<Value extends string>({
  label,
  value,
  options,
  onChange,
  closeLabel,
  search,
  className,
  compact = false,
  placeholder,
  chip,
}: {
  label: string;
  value: Value;
  options: readonly SelectOption<Value>[];
  onChange: (value: Value) => void;
  closeLabel: string;
  search?: {
    label: string;
    empty: string;
    keyboardType?: TextInputProps["keyboardType"];
    maxLength?: number;
  };
  className?: string;
  compact?: boolean;
  placeholder?: string;
  chip?: { icon: LucideIcon; active: boolean };
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const selectedLabel = options.find((option) => option.value === value)?.label ?? label;
  const searchTerm = query.trim().toLocaleLowerCase();
  const choices = searchTerm
    ? options.filter((option) => option.label.toLocaleLowerCase().includes(searchTerm))
    : options;
  const close = useCallback(() => {
    Keyboard.dismiss();
    setOpen(false);
  }, []);
  const ChipIcon = chip?.active ? Check : chip?.icon;
  const triggerContent = (
    <>
      <Text className={cn("min-w-0 flex-1 font-medium", compact && "text-sm")}>
        {value === "" ? (placeholder ?? selectedLabel) : selectedLabel}
      </Text>
      <ChevronDown size={compact ? 15 : 18} color={colors.muted} aria-hidden />
    </>
  );
  return (
    <View className={cn("gap-1.5", className)}>
      {!chip ? (
        <Text
          aria-hidden
          className={cn("px-1 font-medium text-muted-foreground", compact ? "text-xs" : "text-sm")}
        >
          {label}
        </Text>
      ) : null}
      <Button
        size={chip ? "sm" : undefined}
        variant={compact || chip ? "outline" : "secondary"}
        className={cn(
          "grow justify-between px-3",
          chip
            ? cn("gap-1.5 rounded-full bg-card", chip.active && "border-emphasis bg-secondary")
            : compact
              ? "gap-1.5 py-1.5"
              : "border border-input",
        )}
        accessibilityLabel={`${label}: ${selectedLabel}`}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          Keyboard.dismiss();
          setQuery("");
          setOpen(true);
        }}
      >
        {compact || chip ? <SurfaceGradient selected={chip?.active} radius={9999} /> : null}
        {chip && ChipIcon ? (
          <>
            <ChipIcon size={16} color={colors.foreground} aria-hidden />
            <Text className="min-w-0 shrink text-sm font-semibold">
              {chip.active ? selectedLabel : label}
            </Text>
            <ChevronDown size={14} color={colors.foreground} aria-hidden />
          </>
        ) : (
          triggerContent
        )}
      </Button>
      {open ? (
        <SelectSheet onClose={close} draggable={compact}>
          <BottomSheetFlatList<SelectOption<Value>>
            data={choices}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: Math.max(12, bottom) }}
            ListHeaderComponent={
              <View>
                <View className="flex-row items-center justify-between gap-3">
                  <Text accessibilityRole="header" className="flex-1 text-xl font-bold">
                    {label}
                  </Text>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="border-0 bg-transparent"
                    accessibilityLabel={closeLabel}
                    onPress={close}
                  >
                    <X size={22} color={colors.foreground} aria-hidden />
                  </Button>
                </View>
                {search ? (
                  <View className="relative mb-3">
                    <SurfaceGradient radius={9999} />
                    <SheetSearchInput
                      accessibilityLabel={search.label}
                      placeholder={search.label}
                      placeholderTextColor={colors.muted}
                      selectionColor={colors.emphasis}
                      value={query}
                      onChangeText={setQuery}
                      keyboardType={search.keyboardType}
                      maxLength={search.maxLength}
                      style={[
                        styles.search,
                        {
                          backgroundColor: "transparent",
                          borderColor: colors.input,
                          color: colors.foreground,
                        },
                      ]}
                    />
                  </View>
                ) : null}
              </View>
            }
            keyExtractor={(option) => option.value}
            ListEmptyComponent={
              search ? (
                <Text className="py-4 text-muted-foreground">{search.empty}</Text>
              ) : undefined
            }
            renderItem={({ item: option }) => {
              const checked = option.value === value;
              return (
                <Button
                  variant={checked ? "default" : "ghost"}
                  className="justify-between px-3"
                  accessibilityRole="radio"
                  accessibilityState={{ checked }}
                  onPress={() => {
                    close();
                    onChange(option.value);
                  }}
                >
                  <Text className="flex-1 font-medium">{option.label}</Text>
                  {checked ? <Check size={20} color={colors.foreground} aria-hidden /> : null}
                </Button>
              );
            }}
          />
        </SelectSheet>
      ) : null}
    </View>
  );
}
