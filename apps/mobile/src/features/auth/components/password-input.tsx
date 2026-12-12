import { useState } from "react";
import { View, type TextInputProps } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

export function PasswordInput({ className, ...props }: TextInputProps) {
  const [visible, setVisible] = useState(false);
  const { t } = useTranslation();
  const { colors } = useTheme();
  const Icon = visible ? Eye : EyeOff;
  return (
    <View className="relative">
      <Input
        {...props}
        className={cn(className, "pr-14")}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button
        variant="ghost"
        size="icon"
        className="absolute inset-y-0 right-0 h-auto"
        onPress={() => setVisible((value) => !value)}
        accessibilityLabel={
          visible
            ? t("auth.hidePassword", { defaultValue: "Ocultar contraseña" })
            : t("auth.showPassword", { defaultValue: "Mostrar contraseña" })
        }
      >
        <Icon size={22} color={colors.muted} accessible={false} />
      </Button>
    </View>
  );
}
