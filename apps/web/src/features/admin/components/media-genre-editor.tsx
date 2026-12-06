import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Feedback } from "@/components/shared/feedback";
import { Pagination } from "@/components/shared/pagination";
import { Button } from "@/components/ui/button";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { AdminSearchField } from "@/features/admin/components/admin-search-field";
import { Checkbox } from "@/components/ui/checkbox";
import { useFetchAdminGenres, useUpdateMediaGenres } from "@/features/admin/hooks/use-operations";
import { useDebounce } from "@/hooks/use-debounce";

export function MediaGenreEditor({ id, current }: { id: string; current: string[] }) {
  const { t, i18n } = useTranslation();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState<string[]>();
  const selected = draft ?? current;
  const genres = useFetchAdminGenres(useDebounce(search), page);
  const update = useUpdateMediaGenres();
  return (
    <AdminSection
      title={t("nav.genres")}
      description={t("adminUi.mediaGenresHelp", {
        defaultValue: "Select genres across search results, then save your selection.",
      })}
    >
      <AdminSearchField
        value={search}
        label={t("adminUi.mediaSearchGenres", { defaultValue: "Search genres" })}
        onValueChange={(value) => {
          setSearch(value);
          setPage(1);
        }}
      />
      <Feedback error={update.error} />
      {update.isSuccess && !draft ? (
        <p role="status" className="text-sm text-success">
          {t("account.saved")}
        </p>
      ) : null}
      <AdminQueryState
        query={genres}
        empty={genres.data?.data.items.length === 0}
        emptyDescription={t("adminUi.mediaNoGenres", {
          defaultValue: "No matching genres. Clear the search or add a genre.",
        })}
      />
      <ul className="grid max-h-60 gap-2 overflow-auto sm:grid-cols-2">
        {genres.data?.data.items.map((genre) => (
          <li key={genre.id}>
            <label className="flex min-h-10 items-center gap-3 rounded-md px-2 text-sm hover:bg-accent">
              <Checkbox
                disabled={update.isPending}
                checked={selected.includes(genre.id)}
                onCheckedChange={(checked) => {
                  setDraft(
                    checked === true
                      ? [...selected, genre.id]
                      : selected.filter((key) => key !== genre.id),
                  );
                }}
              />
              {genre.translations.find(({ locale }) => locale === i18n.language)?.name ??
                genre.translations[0]?.name ??
                genre.slug}
            </label>
          </li>
        ))}
      </ul>
      <Pagination page={page} pages={genres.data?.data.totalPages ?? 0} change={setPage} />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={!draft || update.isPending}
          onClick={() =>
            update.mutate({ id, ids: selected }, { onSuccess: () => setDraft(undefined) })
          }
        >
          {update.isPending
            ? t("adminUi.mediaSaving", { defaultValue: "Saving…" })
            : t("adminUi.mediaSaveGenres", { defaultValue: "Save genres" })}
        </Button>
        {draft ? (
          <Button
            type="button"
            variant="ghost"
            disabled={update.isPending}
            onClick={() => setDraft(undefined)}
          >
            {t("adminUi.mediaResetSelection", { defaultValue: "Reset selection" })}
          </Button>
        ) : null}
        <Button asChild variant="outline">
          <Link to="/admin/genres/new">{t("operations.addGenre")}</Link>
        </Button>
      </div>
    </AdminSection>
  );
}
