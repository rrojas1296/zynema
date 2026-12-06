import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Brand } from "@/components/shared/brand";
import { Button } from "@/components/ui/button";

export function RouteErrorPage() {
  const { t } = useTranslation();
  return (
    <main className="grid min-h-dvh content-center justify-items-center gap-4 px-5 text-center">
      <Brand />
      <h1 className="text-xl font-semibold">{t("errors.PAGE_UNAVAILABLE")}</h1>
      <Button asChild variant="outline">
        <Link to="/">{t("nav.home")}</Link>
      </Button>
    </main>
  );
}
