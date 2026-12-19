import { Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { setupSteps } from "@/features/setup/schemas/setup-form";
import type { SetupStep } from "@/features/setup/schemas/setup-form";
import { cn } from "@/lib/utils";

export function SetupStepIndicator({ current, busy }: { current: SetupStep; busy: boolean }) {
  const { t } = useTranslation();
  const index = setupSteps.indexOf(current);
  return (
    <nav aria-label={t("setup.progress")} className="border-y border-border py-5">
      <ol className="grid grid-cols-4 gap-2 sm:gap-4">
        {setupSteps.map((step, position) => {
          const completed = position < index;
          const content = (
            <>
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full border text-xs font-medium",
                  position === index
                    ? "border-emphasis bg-primary text-primary-foreground"
                    : completed
                      ? "border-border bg-accent text-foreground"
                      : "border-border text-muted-foreground",
                )}
              >
                {completed ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : (
                  <span aria-hidden="true">{position + 1}</span>
                )}
              </span>
              <span
                className={cn(
                  "sr-only text-xs leading-5 break-words sm:not-sr-only",
                  position === index ? "font-medium text-foreground" : "text-muted-foreground",
                )}
              >
                {t(`setup.${step}`)}
              </span>
            </>
          );
          return (
            <li key={step} aria-current={position === index ? "step" : undefined}>
              {completed && !busy ? (
                <Link
                  to={`/setup/${step}`}
                  className="flex h-full min-h-10 flex-col items-start justify-center gap-2 rounded-md outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={t("setup.editStep", { name: t(`setup.${step}`) })}
                >
                  {content}
                </Link>
              ) : (
                <span className="flex min-h-10 flex-col items-start justify-center gap-2">
                  {content}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
