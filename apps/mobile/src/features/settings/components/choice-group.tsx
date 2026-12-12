import { View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

interface ChoiceGroupProps<T extends string> {
  label: string;
  value: T;
  choices: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}
export function ChoiceGroup<T extends string>({
  label,
  value,
  choices,
  onChange,
  disabled,
}: ChoiceGroupProps<T>) {
  return (
    <View className="gap-3">
      <Text className="font-semibold">{label}</Text>
      <View className="flex-row flex-wrap gap-2">
        {choices.map((choice) => (
          <Button
            key={choice.value}
            variant={value === choice.value ? "default" : "outline"}
            size="sm"
            disabled={disabled}
            accessibilityState={{ selected: choice.value === value }}
            onPress={() => onChange(choice.value)}
          >
            <Text>{choice.label}</Text>
          </Button>
        ))}
      </View>
    </View>
  );
}
