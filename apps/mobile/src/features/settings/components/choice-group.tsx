import { View } from "react-native";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";

interface ChoiceGroupProps<T extends string> {
  label: string;
  description: string;
  value: T;
  choices: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  disabled?: boolean;
}
export function ChoiceGroup<T extends string>({
  label,
  description,
  value,
  choices,
  onChange,
  disabled,
}: ChoiceGroupProps<T>) {
  return (
    <View className="gap-3">
      <View className="gap-1">
        <Text className="font-semibold">{label}</Text>
        <Text className="text-sm leading-5 text-muted-foreground">{description}</Text>
      </View>
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
        {choices.map((choice) => (
          <Button
            key={choice.value}
            variant={value === choice.value ? "default" : "outline"}
            size="sm"
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityLabel={`${label}: ${choice.label}`}
            accessibilityState={{ checked: choice.value === value, disabled }}
            onPress={() => onChange(choice.value)}
          >
            <Text>{choice.label}</Text>
          </Button>
        ))}
      </View>
    </View>
  );
}
