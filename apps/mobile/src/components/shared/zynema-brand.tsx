import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import { brandMark, brandWordmark } from "./zynema-brand-assets";

export function ZynemaBrand({
  variant = "wordmark",
  width,
  className,
  decorative = false,
  heading = false,
}: {
  variant?: "mark" | "wordmark";
  width: number;
  className?: string;
  decorative?: boolean;
  heading?: boolean;
}) {
  const mark = variant === "mark";
  return (
    <View
      className={className}
      accessible={!decorative}
      aria-hidden={decorative}
      accessibilityLabel={decorative ? undefined : "Zynema"}
      accessibilityRole={heading ? "header" : "image"}
    >
      <SvgXml
        xml={mark ? brandMark : brandWordmark}
        width={width}
        height={mark ? width : (width * 64) / 204}
        accessible={false}
      />
    </View>
  );
}
