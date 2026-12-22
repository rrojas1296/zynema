import { useFormContext } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Check, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SetupForm } from "@/features/setup/schemas/setup-form";

export function SetupReview() {
  const { t } = useTranslation();
  const { getValues, formState } = useFormContext<SetupForm>();
  const values = getValues();
  const sections = [
    {
      step: "server",
      rows: [
        ["setup.name", values.serverName],
        ["setup.description", values.description],
      ],
    },
    {
      step: "admin",
      rows: [
        ["setup.adminName", values.adminName],
        ["auth.email", values.email],
      ],
    },
    {
      step: "storage",
      rows: [
        ["storage.name", values.storageName],
        [
          "storage.type",
          t(
            values.type === "LOCAL"
              ? "storage.local"
              : values.type === "AMAZON_S3"
                ? "storage.s3"
                : "storage.b2",
          ),
        ],
      ],
    },
  ];
  return (
    <div className="grid gap-5">
      <div className="divide-y divide-border">
        {sections.map(({ step, rows }) => (
          <section key={step} className="py-4 first:pt-0 last:pb-0">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium">{t(`setup.${step}`)}</h3>
              {!formState.isSubmitting ? (
                <Button asChild variant="ghost" size="sm">
                  <Link
                    to={`/setup/${step}`}
                    aria-label={t("setup.editStep", { name: t(`setup.${step}`) })}
                  >
                    <Pencil aria-hidden="true" className="size-3.5" />
                    {t("common.edit")}
                  </Link>
                </Button>
              ) : null}
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              {rows.map(([label, value]) =>
                value ? (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{t(label)}</dt>
                    <dd className="mt-1 text-sm break-words">{value}</dd>
                  </div>
                ) : null,
              )}
            </dl>
          </section>
        ))}
      </div>
      <p className="surface-panel flex items-start gap-2 rounded-md bg-card p-3 text-sm leading-6 text-muted-foreground">
        <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-success" />
        {t("setup.initialProfileHint")}
      </p>
    </div>
  );
}
