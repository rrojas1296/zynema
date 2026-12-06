import { CircleUserRound, Pencil, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { Brand } from "@/components/shared/brand";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { useFetchProfiles } from "@/features/profiles/hooks/use-profiles";
import { useAuthStore } from "@/stores/auth-store";

export function ProfilesPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const select = useAuthStore((state) => state.selectProfile);
  const profiles = useFetchProfiles();
  return (
    <main className="mx-auto grid min-h-dvh max-w-4xl content-center justify-items-center gap-6 px-5 py-14 text-center">
      <Brand />
      <h1 className="text-3xl font-semibold tracking-tight">{t("profiles.title")}</h1>
      <Feedback error={profiles.error} />
      {profiles.isPending ? (
        <p role="status" className="text-muted-foreground">
          {t("common.loading")}
        </p>
      ) : null}
      {profiles.data?.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("profiles.first")}</p>
      ) : null}
      <ul className="flex flex-wrap justify-center gap-4 sm:gap-6">
        {profiles.data?.data.map((profile) => (
          <li key={profile.id} className="w-28 space-y-2">
            <div className="grid aspect-square place-items-center overflow-hidden rounded-lg border bg-card">
              {profile.avatar ? (
                <img
                  src={profile.avatar}
                  alt=""
                  className="size-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <CircleUserRound className="size-10 text-muted-foreground" aria-hidden="true" />
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => {
                select(profile.id);
                void navigate("/home");
              }}
            >
              <span className="truncate">{profile.name}</span>
            </Button>
            <Button asChild variant="ghost" size="icon" title={t("profiles.edit")}>
              <Link
                to={`/profiles/${profile.id}/edit`}
                aria-label={`${t("profiles.edit")}: ${profile.name}`}
              >
                <Pencil aria-hidden="true" />
              </Link>
            </Button>
          </li>
        ))}
      </ul>
      <Button asChild variant="outline">
        <Link to="/profiles/new">
          <Plus aria-hidden="true" />
          {t("profiles.create")}
        </Link>
      </Button>
      <Button asChild size="sm" variant="link">
        <Link to="/account">{t("nav.account")}</Link>
      </Button>
    </main>
  );
}
