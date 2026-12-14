import { useState } from "react";
import { FlatList, Keyboard, Modal, Pressable, View, type TextInputProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Check, ChevronDown, X } from "lucide-react-native";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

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
  const close = () => {
    Keyboard.dismiss();
    setOpen(false);
  };
  return (
    <View className={cn("gap-1.5", className)}>
      {!compact ? (
        <Text className="px-1 text-sm font-medium text-muted-foreground">{label}</Text>
      ) : null}
      <Button
        variant={compact ? "outline" : "secondary"}
        className={cn(
          "grow justify-between px-3",
          compact ? "rounded-full" : "border border-input",
        )}
        accessibilityLabel={`${label}: ${selectedLabel}`}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          Keyboard.dismiss();
          setQuery("");
          setOpen(true);
        }}
      >
        <Text className={cn("font-medium", compact ? "shrink text-sm" : "flex-1")}>
          {value === "" ? (placeholder ?? selectedLabel) : selectedLabel}
        </Text>
        <ChevronDown size={18} color={colors.muted} aria-hidden />
      </Button>
      {open ? (
        <Modal transparent animationType="fade" onRequestClose={close}>
          <View className="flex-1 justify-end">
            <Pressable
              className="absolute inset-0 bg-black/60"
              accessible={false}
              importantForAccessibility="no"
              onPress={close}
            />
            <View
              accessibilityViewIsModal
              className="max-h-[82%] rounded-t-3xl border border-border bg-background px-4 pt-2"
              style={{ paddingBottom: Math.max(12, bottom) }}
            >
              <View aria-hidden className="mb-1 h-1 w-9 self-center rounded-full bg-border" />
              <View className="flex-row items-center justify-between gap-3">
                <Text accessibilityRole="header" className="flex-1 text-xl font-bold">
                  {label}
                </Text>
                <Button variant="ghost" size="icon" accessibilityLabel={closeLabel} onPress={close}>
                  <X size={22} color={colors.foreground} aria-hidden />
                </Button>
              </View>
              {search ? (
                <Input
                  accessibilityLabel={search.label}
                  placeholder={search.label}
                  value={query}
                  onChangeText={setQuery}
                  keyboardType={search.keyboardType}
                  maxLength={search.maxLength}
                  className="mb-3"
                />
              ) : null}
              <FlatList
                data={choices}
                keyboardShouldPersistTaps="handled"
                style={{ flexGrow: 0 }}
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
                      variant={checked ? "secondary" : "ghost"}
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
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
