import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { HomeFeature } from "@/features/catalog/components/home-feature";
import { MediaShelf } from "@/features/catalog/components/media-shelf";
import { useFetchHome } from "@/features/catalog/hooks/use-catalog";
import { useMetadataLocale } from "@/features/catalog/hooks/use-metadata-locale";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";

export function HomePage() {
  const { t } = useTranslation();
  const profileId = useAuthStore((state) => state.profileId) ?? "";
  const locale = useMetadataLocale();
  const home = useFetchHome(profileId, locale);
  const data = home.data?.data;
  const hasContent =
    data?.featured.length || data?.sections.some((section) => section.items.length > 0);

  return (
    <div
      className={cn("min-w-0 pb-12", !home.isPending && !data?.featured.length && "pt-32 lg:pt-20")}
    >
      <h1 className="sr-only">{t("nav.home")}</h1>
      {home.isPending ? (
        <div role="status" className="bg-secondary motion-safe:animate-pulse">
          <span className="sr-only">{t("common.loading")}</span>
          <div
            aria-hidden="true"
            className="mx-auto flex min-h-[42rem] max-w-[100rem] items-end px-5 pt-44 pb-10 sm:min-h-[46rem] sm:px-9 sm:pb-12 lg:min-h-[min(54rem,92svh)] lg:px-14 lg:pb-14"
          >
            <div className="w-full max-w-xl space-y-5">
              <div className="h-16 w-3/4 rounded bg-muted" />
              <div className="h-4 w-1/3 rounded bg-muted" />
              <div className="h-16 rounded bg-muted" />
              <div className="h-9 w-40 rounded bg-muted" />
            </div>
          </div>
        </div>
      ) : null}
      {data?.featured.length ? (
        <HomeFeature
          key={`${profileId}-${locale}`}
          items={data.featured}
          profileId={profileId}
          locale={locale}
        />
      ) : null}
      <div className="relative mx-auto max-w-[100rem] space-y-10 px-5 pt-2 sm:space-y-12 sm:px-9 sm:pt-4 lg:px-14">
        <header className="flex flex-col gap-4 border-b border-white/10 pb-6 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 space-y-2">
            <p className="max-w-xl text-sm leading-6 text-muted-foreground">
              {t("browseUi.homeIntro", {
                defaultValue: "Pick up where you left off, or find something else to watch.",
              })}
            </p>
          </div>
          <nav
            aria-label={t("browseUi.exploreCatalog", { defaultValue: "Explore your catalog" })}
            className="flex flex-wrap gap-2"
          >
            <Button
              asChild
              variant="outline"
              className="rounded-full border-white/20 bg-transparent hover:bg-white/10"
            >
              <Link to="/movies">{t("nav.movies")}</Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="rounded-full border-white/20 bg-transparent hover:bg-white/10"
            >
              <Link to="/series">{t("nav.series")}</Link>
            </Button>
            <Button asChild variant="ghost" className="rounded-full">
              <Link to="/my-list">{t("nav.favorites")}</Link>
            </Button>
          </nav>
        </header>
        {home.isError ? (
          <section role="alert" className="space-y-3 rounded-2xl border border-border p-5 sm:p-8">
            <h2 className="text-lg font-medium">
              {t("browseUi.homeError", { defaultValue: "Home could not be loaded." })}
            </h2>
            <Feedback error={home.error} />
            <Button variant="outline" onClick={() => void home.refetch()}>
              {t("common.retry")}
            </Button>
          </section>
        ) : null}
        {data && !hasContent ? (
          <section className="grid min-h-80 content-center gap-3 rounded-2xl border border-border px-5 py-12 text-center">
            <h2 className="text-2xl font-semibold">{t("home.emptyTitle")}</h2>
            <p className="mx-auto max-w-md text-sm leading-6 text-muted-foreground">
              {t("home.emptyBody")}
            </p>
          </section>
        ) : null}
        {data?.sections
          .filter((section) => section.items.length > 0)
          .map((section) => (
            <MediaShelf
              key={section.id}
              title={t(section.titleKey, section.titleParams ?? {})}
              items={section.items}
              variant={
                section.type === "resume" || section.type === "newEpisodes" ? "landscape" : "poster"
              }
            />
          ))}
      </div>
    </div>
  );
}
