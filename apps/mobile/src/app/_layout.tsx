import "@/global.css";
import "@/lib/nativewind";
import { AppProviders } from "@/providers/app-providers";
import { RootNavigator } from "@/components/layout/root-navigator";

export default function RootLayout() {
  return (
    <AppProviders>
      <RootNavigator />
    </AppProviders>
  );
}
