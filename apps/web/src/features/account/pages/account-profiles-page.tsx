import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { Pencil, Plus } from "lucide-react";
import { ProfileAvatar } from "@/features/profiles/components/profile-avatar";
import { Button } from "@/components/ui/button";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { useFetchProfiles } from "@/features/profiles/hooks/use-profiles";
import { useAuthStore } from "@/stores/auth-store";

export function AccountProfilesPage() {
  const { t } = useTranslation();
  const profiles = useFetchProfiles();
  const activeProfileId = useAuthStore((state) => state.profileId);

  return (
    <section aria-labelledby="account-profiles-title" className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-60">
          <h2 id="account-profiles-title" className="text-xl font-semibold tracking-tight">
            {t("nav.profiles")}
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {t("accountUi.profilesDescription")}
          </p>
        </div>
        <Button asChild>
          <Link to="/account/profiles/new">
            <Plus aria-hidden="true" />
            {t("profiles.create")}
          </Link>
        </Button>
      </div>
      <AdminQueryState
        query={profiles}
        empty={profiles.data?.data.length === 0}
        emptyDescription={t("adminUi.userProfilesEmpty")}
      />
      {!profiles.isPending && !profiles.isError && profiles.data?.data.length ? (
        <ul className="divide-y divide-border border-y border-border">
          {profiles.data.data.map((profile) => (
            <li key={profile.id} className="flex flex-wrap items-center justify-between gap-4 py-5">
              <div className="flex min-w-0 flex-1 basis-40 items-center gap-3">
                <ProfileAvatar
                  profileId={profile.id}
                  name={profile.name}
                  avatar={profile.avatar}
                  avatarGradient={profile.avatarGradient}
                />
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium">{profile.name}</p>
                  {profile.id === activeProfileId ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t("accountUi.activeProfile")}
                    </p>
                  ) : null}
                </div>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link
                  to={`/account/profiles/${profile.id}/edit`}
                  aria-label={t("adminUi.userEditProfileNamed", { name: profile.name })}
                >
                  <Pencil aria-hidden="true" />
                  {t("profiles.edit")}
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
