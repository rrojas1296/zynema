import { Play } from "lucide-react";
import { useState } from "react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import type { OpenTitle } from "@/features/catalog/types/catalog";
import { Artwork } from "@/shared/components/artwork";
import { Notice } from "@/shared/components/notice";
import { RequestStatus } from "@/shared/components/request-status";
import { useHome } from "@/features/catalog/hooks/use-home";
import { sectionLabels } from "@/features/catalog/constants/catalog-copy";
import { TitleTile } from "@/features/catalog/components/title-tile";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";

export function HomeScreen({
  api,
  profile,
  open,
}: {
  api: AuthenticatedClient;
  profile: Profile;
  open: OpenTitle;
}) {
  const t = useCopy();
  const { value, error, retry } = useHome(api, profile.id);
  const [highlight, setHighlight] = useState(0);
  const featured = value?.featured[highlight] ?? value?.featured[0];
  if (!value) return <RequestStatus error={error} retry={retry} />;
  return (
    <>
      <section
        className="relative isolate flex text-ui-ink min-h-[min(65vh,35rem)] items-end bg-[#211332] px-[clamp(1.25rem,4vw,3.7rem)] pt-[2.8rem] pb-[1.85rem] after:pointer-events-none after:absolute after:inset-0 after:-z-1 after:bg-[linear-gradient(90deg,#0b0b0bf5,#0b0b0b99_45%,transparent_94%),linear-gradient(0deg,#0b0b0b,transparent_58%)]"
        aria-labelledby="home-featured-title"
      >
        <Artwork
          image={featured?.backdrop ?? featured?.poster}
          origin={api.server.url}
          className="absolute inset-0 -z-2 [&>img]:object-[center_34%] [&>svg]:size-20 [&>svg]:opacity-20"
          eager
        />
        <div className="grid max-w-[min(100%,38rem)] justify-items-start gap-[.63rem]">
          <span className="block text-[.61rem] font-bold tracking-[.2em] text-[#d6b1ff] uppercase inline-flex items-center gap-2 rounded-full border border-[#b884df]/30 bg-[#21142f]/90 px-3 py-1.5">
            <span className="size-1.5 rounded-full bg-[#c58cff]" aria-hidden="true" />
            {featured
              ? t("Destacado en Zynema", "Featured on Zynema", "Destaque no Zynema")
              : t("Tu cine en casa", "Your home cinema", "Seu cinema em casa")}
          </span>
          <h1
            id="home-featured-title"
            className="text-[clamp(2.3rem,5.25vw,5rem)] leading-[.98] font-bold tracking-[-.06em] wrap-anywhere text-balance"
          >
            {featured?.title ?? `${t("Hola", "Hello", "Olá")}, ${profile.name}`}
          </h1>
          {featured && (
            <div className="text-[.76rem] font-semibold text-[#d6c4e7] tabular-nums">
              {featured.type === "MOVIE"
                ? t("Película", "Movie", "Filme")
                : t("Serie", "Series", "Série")}
              {featured.year ? ` · ${featured.year}` : ""}
            </div>
          )}
          <p className="line-clamp-4 max-w-[29rem] text-[.85rem] text-[#ded9e5]">
            {featured?.overview ||
              t(
                "Descubre películas y series de tu biblioteca personal.",
                "Discover movies and series from your library.",
                "Explore filmes e séries da sua biblioteca.",
              )}
          </p>
          {featured && (
            <Button data-focus="hero-details" onClick={() => open(featured)}>
              <Play size={20} fill="currentColor" />{" "}
              {t("Ver detalles", "View details", "Ver detalhes")}
            </Button>
          )}
          {value.featured.length > 1 && (
            <div className="flex gap-1" aria-label={t("Destacados", "Featured", "Destaques")}>
              {value.featured.map((item, index) => (
                <button
                  key={item.id}
                  className="group grid min-h-[1.45rem] cursor-pointer items-center rounded-sm bg-transparent p-1"
                  data-focus={`featured:${index}`}
                  aria-label={`${t("Mostrar", "Show", "Mostrar")} ${item.title}`}
                  aria-pressed={featured?.id === item.id}
                  onClick={() => setHighlight(index)}
                >
                  <i className="h-1 w-2.5 rounded-full bg-[#afa1bd] group-aria-pressed:w-5 group-aria-pressed:bg-[#d4a4ff]" />
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
      <div className="grid gap-[1.2rem] px-[clamp(1.25rem,4vw,3.7rem)] pt-[.68rem] pb-8">
        {value.sections
          .filter((section) => section.items.length)
          .map((section) => (
            <section key={section.id} className="min-w-0">
              <header className="mb-1 flex items-baseline gap-3">
                <h2 className="mb-1 text-[1.2rem] font-semibold tracking-tight">
                  {section.titleParams?.name ??
                    t(...(sectionLabels[section.type] ?? ["Explorar", "Explore", "Explorar"]))}
                </h2>
                <span className="text-[.63rem] font-medium tracking-wide text-ui-muted tabular-nums">
                  {section.items.length}{" "}
                  {section.items.length === 1
                    ? t("título", "title", "título")
                    : t("títulos", "titles", "títulos")}
                </span>
              </header>
              <div className="-mx-[.4rem] flex gap-[.6rem] overflow-auto px-[.4rem] pt-[.38rem] pb-[.55rem] [scrollbar-width:thin] [&>*]:shrink-0">
                {section.items.map((item) => {
                  const id = `${section.id}:${item.episode?.id ?? item.id}`;
                  return (
                    <TitleTile
                      key={id}
                      focusId={id}
                      item={item}
                      origin={api.server.url}
                      wide={section.type === "resume" || section.type === "newEpisodes"}
                      open={() => open(item, item.episode?.id)}
                    />
                  );
                })}
              </div>
            </section>
          ))}
        {!featured && !value.sections.length && (
          <Notice
            title={t(
              "Tu biblioteca está vacía",
              "Your library is empty",
              "Sua biblioteca está vazia",
            )}
          >
            {t(
              "Añade contenido desde Zynema Web para verlo aquí.",
              "Add content from Zynema Web to see it here.",
              "Adicione conteúdo pelo Zynema Web para vê-lo aqui.",
            )}
          </Notice>
        )}
      </div>
    </>
  );
}
