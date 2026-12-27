export interface AdminBreadcrumb {
  label: string;
  to?: string;
}

const sectionLabels: Record<string, string> = {
  media: "media",
  movies: "media",
  series: "media",
  imports: "media",
  storage: "storage",
  users: "users",
  payments: "payments",
  devices: "devices",
  genres: "genres",
  activity: "activity",
  processing: "processing",
  uploads: "uploads",
  trash: "trash",
  settings: "settings",
};

export function adminBreadcrumbs(pathname: string): AdminBreadcrumb[] {
  const [, , section, detail, subpage] = pathname.split("/");
  const label = sectionLabels[section] ?? "dashboard";
  const crumbs: AdminBreadcrumb[] = [
    { label: "nav.admin", to: "/admin" },
    {
      label: label === "payments" ? "billing.reviewTitle" : `nav.${label}`,
      to: section ? `/admin/${label === "media" ? "media" : section}` : undefined,
    },
  ];
  if (detail) {
    if (section === "payments" && detail === "settings") {
      crumbs.push({ label: "billing.settingsTitle" });
    } else if (section === "media" && detail === "imports") {
      crumbs.push({ label: "mediaAdmin.history", to: "/admin/media/imports" });
      if (subpage) crumbs.push({ label: "catalog.details" });
    } else if (section === "media" && ["upload", "import"].includes(detail)) {
      crumbs.push({
        label: detail === "upload" ? "mediaAdmin.uploadLocal" : "mediaAdmin.importStorage",
      });
    } else if (section === "users" && subpage === "profiles") {
      crumbs.push({ label: "nav.profiles", to: `/admin/users/${detail}/profiles` });
      if (pathname.endsWith("/new")) crumbs.push({ label: "adminUi.create" });
      else if (pathname.endsWith("/edit")) crumbs.push({ label: "common.edit" });
    } else if (section === "users" && subpage === "security") {
      crumbs.push({ label: "account.security" });
    } else if (detail === "new") {
      crumbs.push({ label: "adminUi.create" });
    } else if (section === "media" && subpage) {
      crumbs.push({ label: "catalog.details", to: `/admin/media/${detail}` });
      crumbs.push({
        label:
          subpage === "edit"
            ? "common.edit"
            : subpage === "episodes"
              ? "adminUi.newEpisode"
              : "catalog.episodes",
      });
    } else {
      crumbs.push({
        label: pathname.endsWith("/edit")
          ? "common.edit"
          : section === "storage"
            ? "storage.browse"
            : "catalog.details",
      });
    }
  }
  return crumbs.map((crumb, index) =>
    index === crumbs.length - 1 ? { label: crumb.label } : crumb,
  );
}
