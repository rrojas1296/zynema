import { useState } from "react";
import { View, type TextInputProps } from "react-native";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Text } from "@/components/ui/text";

export function PasswordInput(props: TextInputProps) {
  const [visible, setVisible] = useState(false);
  const { t } = useTranslation();
  return (
    <View className="flex-row items-center gap-2">
      <Input
        {...props}
        className="flex-1"
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button
        variant="outline"
        size="sm"
        onPress={() => setVisible((value) => !value)}
        accessibilityLabel={
          visible
            ? t("auth.hidePassword", { defaultValue: "Ocultar contraseña" })
            : t("auth.showPassword", { defaultValue: "Mostrar contraseña" })
        }
        accessibilityState={{ selected: visible }}
      >
        <Text>
          {visible
            ? t("auth.hide", { defaultValue: "Ocultar" })
            : t("auth.show", { defaultValue: "Mostrar" })}
        </Text>
      </Button>
    </View>
  );
}
