import { Link, useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from "@/components/ui/collapsible";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Feedback } from "@/components/shared/feedback";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { useFetchAdminMediaDetails, useRemoveMedia } from "@/features/admin/hooks/use-admin-data";

export function AdminMediaDetailsPage() {
  const { t, i18n } = useTranslation();
  const { id = "", seasonId } = useParams();
  const navigate = useNavigate();
  const record = useFetchAdminMediaDetails(id);
  const remove = useRemoveMedia();
  const data = record.data?.data;
  const base = "/admin/media";
  const season = data?.seasons.find((item) => item.id === seasonId);
  const groups =
    data?.type === "MOVIE"
      ? [{ id: data.id, number: undefined, files: data.files }]
      : (season?.episodes ?? []);
  return (
    <section className="min-w-0 space-y-6">
      <Button asChild variant="link" className="px-0">
        <Link to={season ? `${base}/${id}` : base}>{t("common.back")}</Link>
      </Button>
      <AdminPageHeader
        title={data?.originalTitle ?? t("nav.media")}
        description={t("adminUi.mediaDetailsDescription", {
          defaultValue: "Manage catalog details, episodes and source files for this title.",
        })}
        actions={
          data ? (
            <>
              <Button asChild>
                <Link to={`${base}/${id}/edit`}>{t("common.edit")}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to={`${base}/import?media=${id}&type=${data.type}`}>
                  {t("imports.addVersion")}
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to={`${base}/upload?media=${id}&type=${data.type}`}>
                  {t("uploads.title")}
                </Link>
              </Button>
              {data.type === "SERIES" ? (
                <Button asChild variant="outline">
                  <Link to={`${base}/${id}/episodes/new`}>{t("uploads.newEpisode")}</Link>
                </Button>
              ) : null}
            </>
          ) : undefined
        }
      />
      <AdminQueryState query={record} empty={!data} />
      <Feedback error={remove.error} />
      {data ? (
        <>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">{t("catalog.type")}</dt>
              <dd className="mt-1 font-medium">
                {t(data.type === "MOVIE" ? "nav.movies" : "nav.series")}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("catalog.year")}</dt>
              <dd className="mt-1 tabular-nums">{data.year ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("mediaAdmin.visibility")}</dt>
              <dd className="mt-1">{t(data.enabled ? "status.ENABLED" : "status.DISABLED")}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{t("home.featured")}</dt>
              <dd className="mt-1">{t(data.featured ? "status.ENABLED" : "status.DISABLED")}</dd>
            </div>
          </dl>
          {data.type === "SERIES" && !season ? (
            <AdminSection
              title={t("adminUi.mediaSeasons", { defaultValue: "Seasons" })}
              description={t("adminUi.mediaSeasonsHelp", {
                defaultValue: "Choose a season to review its episodes and files.",
              })}
            >
              {data.seasons.length ? (
                <ul className="divide-y divide-border">
                  {data.seasons.map((item) => (
                    <li key={item.id}>
                      <Link
                        className="flex h-10 items-center justify-between gap-3 rounded-md px-3 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        to={`${base}/${id}/seasons/${item.id}`}
                      >
                        {t("catalog.season", { number: item.number })}
                        <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("adminUi.mediaNoSeasons", {
                    defaultValue: "No seasons yet. Add an episode to get started.",
                  })}
                </p>
              )}
            </AdminSection>
          ) : (
            <AdminSection
              title={
                season
                  ? t("catalog.season", { number: season.number })
                  : t("adminUi.mediaFiles", { defaultValue: "Source files" })
              }
            >
              {!groups.length ? (
                <p className="text-sm text-muted-foreground">
                  {t("adminUi.mediaNoEpisodes", {
                    defaultValue: "No episodes in this season yet.",
                  })}
                </p>
              ) : null}
              {groups.map((group) => (
                <div key={group.id} className="min-w-0 space-y-3">
                  {group.number !== undefined ? (
                    <h3 className="text-sm font-semibold">
                      {t("adminUi.mediaEpisodeNumber", {
                        defaultValue: "Episode {{number}}",
                        number: group.number,
                      })}
                    </h3>
                  ) : null}
                  {!group.files.length ? (
                    <p className="text-sm text-muted-foreground">
                      {t("adminUi.mediaNoFiles", {
                        defaultValue:
                          "No source files yet. Upload a file or import a version from storage.",
                      })}
                    </p>
                  ) : null}
                  <ul className="divide-y divide-border">
                    {group.files.map((file) => (
                      <li key={file.id} className="min-w-0 py-3 text-sm">
                        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                          <p className="min-w-0 break-all font-medium">{file.originalName}</p>
                          <p className="shrink-0 text-xs tabular-nums text-muted-foreground">
                            {t(`status.${file.status}`)} ·{" "}
                            {new Intl.NumberFormat(i18n.language, {
                              style: "unit",
                              unit: "megabyte",
                              maximumFractionDigits: 1,
                            }).format(Number(file.size) / 1_000_000)}
                          </p>
                        </div>
                        {file.inspection ? (
                          <Collapsible className="mt-2 min-w-0">
                            <CollapsibleTrigger asChild>
                              <Button type="button" variant="ghost" size="sm" className="group">
                                <ChevronDown
                                  className="size-4 group-data-[state=open]:rotate-180"
                                  aria-hidden="true"
                                />
                                {t("nav.processing")}
                              </Button>
                            </CollapsibleTrigger>
                            <CollapsibleContent className="min-w-0">
                              <pre className="surface-panel mt-2 max-h-80 max-w-full overflow-auto rounded-md border bg-card p-3 text-xs">
                                {JSON.stringify(file.inspection, null, 2)}
                              </pre>
                            </CollapsibleContent>
                          </Collapsible>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </AdminSection>
          )}
          <AdminSection
            title={t("adminUi.mediaRemoveTitle", { defaultValue: "Remove media" })}
            description={t("catalog.confirmDelete")}
          >
            <ConfirmAction
              title={t("users.delete")}
              description={t("catalog.confirmDelete")}
              onConfirm={() => remove.mutate(id, { onSuccess: () => void navigate(base) })}
              destructive
            >
              <Button
                type="button"
                variant="outline"
                className="text-destructive"
                disabled={remove.isPending}
              >
                {remove.isPending
                  ? t("adminUi.mediaRemoving", { defaultValue: "Removing…" })
                  : t("users.delete")}
              </Button>
            </ConfirmAction>
          </AdminSection>
        </>
      ) : null}
    </section>
  );
}
