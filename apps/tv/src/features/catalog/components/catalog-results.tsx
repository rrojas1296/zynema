import type { AuthenticatedClient } from "@/shared/http/authenticated-client";
import type { Profile } from "@/features/profiles/types/profile";
import type { CatalogTab, OpenTitle } from "@/features/catalog/types/catalog";
import { Notice } from "@/shared/components/notice";
import { RequestStatus } from "@/shared/components/request-status";
import { useCatalogResults } from "@/features/catalog/hooks/use-catalog-results";
import { TitleTile } from "@/features/catalog/components/title-tile";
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
}: {
  tab: CatalogTab;
  api: AuthenticatedClient;
  profile: Profile;
  page: number;
  term: string;
  open: OpenTitle;
  update: (page: number, term: string) => void;
}) {
  const t = useCopy();
  const { value, error, retry } = useCatalogResults(api, {
    tab,
    profileId: profile.id,
    page,
    term,
  });
  if (!value) return <RequestStatus error={error} retry={retry} />;
  return (
    <>
      {tab === "search" && (
        <p className="text-[.83rem] text-ui-muted mb-3 wrap-anywhere" role="status">
          {t(`Resultados para «${term}»`, `Results for “${term}”`, `Resultados para “${term}”`)}
        </p>
      )}
      {value.items.length ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(clamp(6rem,10.2vw,11rem),1fr))] gap-[.72rem] [&>button]:w-full">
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
      {value.totalPages > 1 && (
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
