import { useLayoutEffect, useRef } from "react";
import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import type { CatalogTab, OpenTitle } from "@/features/catalog/types/catalog";
import { Notice } from "@/shared/components/notice";
import { RequestStatus } from "@/shared/components/request-status";
import { useCatalogResults } from "@/features/catalog/hooks/use-catalog-results";
import { TitleTile } from "@/features/catalog/components/title-tile";
import { SearchSuggestions } from "@/features/catalog/components/search-suggestions";
import { useCopy } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";

export function CatalogResults({
  tab,
  api,
  profile,
  page,
  term,
  open,
  update,
  pending = false,
  showAll,
}: {
  tab: CatalogTab;
  api: AuthenticatedClient;
  profile: Profile;
  page: number;
  term: string;
  open: OpenTitle;
  update: (page: number, term: string) => void;
  pending?: boolean;
  showAll?: () => void;
}) {
  const t = useCopy();
  const { value, error, retry } = useCatalogResults(api, {
    tab,
    profileId: profile.id,
    page,
    term,
  });
  const grid = useRef<HTMLDivElement>(null);
  const focusGrid = useRef(false);
  const preview = Boolean(showAll);
  useLayoutEffect(() => {
    if (preview || !focusGrid.current) return;
    focusGrid.current = false;
    const first = grid.current?.querySelector<HTMLButtonElement>("button[data-focus]");
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [preview]);

  const loadingLayout = tab === "search" ? "region" : "screen";
  if (pending) return <RequestStatus retry={retry} layout={loadingLayout} />;
  if (!value) return <RequestStatus error={error} retry={retry} layout={loadingLayout} />;
  return (
    <>
      {tab === "search" && (
        <p className="text-[.83rem] text-ui-muted mb-3 wrap-anywhere" role="status">
          {t(`Resultados para «${term}»`, `Results for “${term}”`, `Resultados para “${term}”`)}
        </p>
      )}
      {value.items.length && showAll ? (
        <SearchSuggestions
          items={value.items}
          term={term}
          origin={api.server.url}
          hasMore={value.totalPages > 1}
          open={open}
          showAll={() => {
            focusGrid.current = true;
            showAll();
          }}
        />
      ) : value.items.length ? (
        <div
          ref={grid}
          className="grid grid-cols-[repeat(auto-fill,minmax(clamp(8.5rem,13.5vw,14rem),1fr))] gap-[1rem] [&>button]:w-full"
        >
          {value.items.map((item) => (
            <TitleTile
              key={item.id}
              focusId={`result:${item.id}`}
              item={item}
              origin={api.server.url}
              open={() => open(item)}
            />
          ))}
        </div>
      ) : (
        <Notice
          title={
            tab === "favorites"
              ? t("Tu lista está vacía", "Your list is empty", "Sua lista está vazia")
              : t("No encontramos títulos", "No titles found", "Nenhum título encontrado")
          }
        >
          {tab === "favorites"
            ? t(
                "Guarda títulos desde su ficha para tenerlos aquí.",
                "Save titles from their details page to see them here.",
                "Salve títulos na página de detalhes para vê-los aqui.",
              )
            : t(
                "Prueba otra búsqueda o vuelve al inicio.",
                "Try another search or go back home.",
                "Tente outra busca ou volte ao início.",
              )}
        </Notice>
      )}
      {!preview && value.totalPages > 1 && (
        <div className="mt-[1.1rem] flex items-center justify-center gap-[.65rem]">
          <Button
            variant="secondary"
            data-focus="prev-page"
            disabled={page <= 1}
            onClick={() => update(page - 1, term)}
          >
            {t("Anterior", "Previous", "Anterior")}
          </Button>
          <span>
            {value.page} / {value.totalPages}
          </span>
          <Button
            variant="secondary"
            data-focus="next-page"
            disabled={page >= value.totalPages}
            onClick={() => update(page + 1, term)}
          >
            {t("Siguiente", "Next", "Próxima")}
          </Button>
        </div>
      )}
    </>
  );
}
