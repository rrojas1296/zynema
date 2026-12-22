import { Link, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { Button } from "@/components/ui/button";
import { ProfileAvatar } from "@/features/profiles/components/profile-avatar";
import { useFetchProfiles } from "@/features/profiles/hooks/use-profiles";
import { useFetchUser } from "@/features/admin/hooks/use-admin-data";
export function AdminUserProfilesPage() {
  const { userId = "" } = useParams();
  const { t } = useTranslation();
  const user = useFetchUser(userId);
  const profiles = useFetchProfiles(userId);
  const base = `/admin/users/${userId}/profiles`;
  return (
    <section className="min-w-0 max-w-3xl space-y-8">
      <Button asChild variant="link" className="px-0">
        <Link to={`/admin/users/${userId}/edit`}>{t("common.back")}</Link>
      </Button>
      <AdminPageHeader
        title={`${t("nav.profiles")}${user.data?.data.name ? ` · ${user.data.data.name}` : ""}`}
        description={t("adminUi.userProfilesDescription", {
          defaultValue: "Manage the viewing profiles that belong to this account.",
        })}
        actions={
          <Button asChild>
            <Link to={`${base}/new`}>{t("profiles.create")}</Link>
          </Button>
        }
      />
      <AdminQueryState query={user} />
      <AdminSection title={t("nav.profiles")}>
        <AdminQueryState
          query={profiles}
          empty={profiles.data?.data.length === 0}
          emptyDescription={t("adminUi.userProfilesEmpty", {
            defaultValue: "This account has no profiles. Create a profile to get started.",
          })}
        />
        {!profiles.isPending && !profiles.isError ? (
          <ul className="divide-y divide-border">
            {profiles.data?.data.map((profile) => (
              <li
                key={profile.id}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <ProfileAvatar
                    profileId={profile.id}
                    name={profile.name}
                    avatar={profile.avatar}
                    avatarGradient={profile.avatarGradient}
                    className="size-10 text-sm"
                  />
                  <span className="min-w-0 break-words text-sm font-medium">{profile.name}</span>
                </div>
                <Button asChild variant="outline" size="sm">
                  <Link
                    to={`${base}/${profile.id}/edit`}
                    aria-label={t("adminUi.userEditProfileNamed", {
                      defaultValue: "Edit profile {{name}}",
                      name: profile.name,
                    })}
                  >
                    {t("users.edit")}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </AdminSection>
    </section>
  );
}
