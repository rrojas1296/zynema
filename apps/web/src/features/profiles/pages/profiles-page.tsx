import { Plus } from "lucide-react";
import { ProfileAvatar } from "@/features/profiles/components/profile-avatar";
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
            <button
              type="button"
              className="group grid w-full cursor-pointer gap-3 rounded-lg text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:text-foreground motion-reduce:transition-none"
              onClick={() => {
                select(profile.id);
                void navigate("/home");
              }}
            >
              <ProfileAvatar
                profileId={profile.id}
                name={profile.name}
                avatar={profile.avatar}
                avatarGradient={profile.avatarGradient}
                className="size-28 text-4xl ring-2 ring-transparent ring-offset-4 ring-offset-background transition-[box-shadow] group-hover:ring-foreground group-focus-visible:ring-foreground motion-reduce:transition-none"
              />
              <span className="w-full truncate text-sm font-medium" title={profile.name}>
                {profile.name}
              </span>
            </button>
          </li>
        ))}
        <li className="w-28">
          <Link
            to="/profiles/new"
            className="group grid w-full gap-3 rounded-lg text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:text-foreground motion-reduce:transition-none"
          >
            <span className="grid size-28 place-items-center rounded-lg border border-dashed border-border bg-card ring-2 ring-transparent ring-offset-4 ring-offset-background transition-[background-color,box-shadow] group-hover:bg-accent group-hover:ring-foreground group-focus-visible:ring-foreground motion-reduce:transition-none">
              <Plus className="size-10" aria-hidden="true" />
            </span>
            <span className="text-sm font-medium">{t("profiles.add")}</span>
          </Link>
        </li>
      </ul>
      <Button asChild size="sm" variant="link" className="mt-2 text-muted-foreground">
        <Link to="/account/profiles">{t("profiles.manage")}</Link>
      </Button>
    </main>
  );
}
