import { useTranslation } from "react-i18next";
import { Check, Circle } from "lucide-react";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { useMarkWatched } from "@/features/player/hooks/use-playback-requests";
import { useAuthStore } from "@/stores/auth-store";

export function WatchStatusButton({
  kind,
  id,
  completed,
  labelContext,
}: {
  kind: "movie" | "episode";
  id: string;
  completed: boolean;
  labelContext?: string;
}) {
  const { t } = useTranslation();
  const mark = useMarkWatched();
  const profileId = useAuthStore((state) => state.profileId);
  const action = t(completed ? "watchStatus.pending" : "watchStatus.completed");
  const label = labelContext ? `${action}: ${labelContext}` : action;
  return (
    <>
      <Button
        variant="ghost"
        type="button"
        size="icon"
        disabled={mark.isPending || !profileId}
        aria-label={label}
        title={label}
        aria-pressed={completed}
        onClick={() => {
          if (profileId) mark.mutate({ profileId, kind, id, completed: !completed });
        }}
      >
        {completed ? (
          <Check aria-hidden="true" className="text-success" />
        ) : (
          <Circle aria-hidden="true" />
        )}
      </Button>
      <Feedback error={mark.error} />
    </>
  );
}
