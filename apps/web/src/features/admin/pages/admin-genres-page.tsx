import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { AdminSearchField } from "@/features/admin/components/admin-search-field";
import { Pagination } from "@/components/shared/pagination";
import { Button } from "@/components/ui/button";
import { useFetchAdminGenres } from "@/features/admin/hooks/use-operations";
import { useDebounce } from "@/hooks/use-debounce";

export function AdminGenresPage() {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const list = useFetchAdminGenres(useDebounce(search), page);
  return (
    <section className="min-w-0 space-y-8">
      <AdminPageHeader
        title={t("nav.genres")}
        description={t("adminUi.systemGenresDescription", {
          defaultValue: "Organize catalog genres and maintain their translated names.",
        })}
        actions={
          <Button asChild>
            <Link to="/admin/genres/new">{t("operations.addGenre")}</Link>
          </Button>
        }
      />
      <AdminSection title={t("adminUi.systemGenreDirectory", { defaultValue: "Genre directory" })}>
        <AdminSearchField
          value={search}
          label={t("common.search")}
          onValueChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />
        <AdminQueryState
          query={list}
          empty={list.data?.data.items.length === 0}
          emptyDescription={t("adminUi.systemGenresEmpty", {
            defaultValue: "No genres match this search. Clear the search or add a genre.",
          })}
        />
        {!list.isPending && !list.isError ? (
          <ul className="divide-y divide-border">
            {list.data?.data.items.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm"
              >
                <div className="min-w-0 flex-1 basis-48">
                  <p className="break-words font-medium">
                    {item.translations.find(({ locale }) => locale === i18n.language)?.name ??
                      item.translations[0]?.name ??
                      item.slug}
                  </p>
                  <p className="mt-1 break-all text-muted-foreground">{item.slug}</p>
                  <p className="mt-1 break-words text-xs text-muted-foreground">
                    {item.translations
                      .map(
                        (translation) => `${translation.locale.toUpperCase()}: ${translation.name}`,
                      )
                      .join(" · ")}
                  </p>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link
                    to={`/admin/genres/${item.id}/edit`}
                    aria-label={t("adminUi.systemEditGenreNamed", {
                      defaultValue: "Edit genre {{name}}",
                      name:
                        item.translations.find(({ locale }) => locale === i18n.language)?.name ??
                        item.translations[0]?.name ??
                        item.slug,
                    })}
                  >
                    {t("users.edit")}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        <Pagination page={page} pages={list.data?.data.totalPages ?? 0} change={setPage} />
      </AdminSection>
    </section>
  );
}
