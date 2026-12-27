import { useState } from "react";
import { Link } from "react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { FormField } from "@/components/shared/form-field";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { PaymentMethodsEditor } from "../components/payment-methods-editor";
import { useBillingSettings } from "../hooks/use-billing";
import { saveBillingSettings, type BillingSettings } from "../services/billing-service";

function SettingsForm({ initial }: { initial: BillingSettings }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(() => ({
    ...initial,
    instructions: "",
    destinations: initial.destinations ?? [],
    methods: (initial.destinations ?? []).map((item) => item.method),
  }));
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: saveBillingSettings,
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["billing", "settings"] });
    },
  });
  const toggle = (key: "enabled" | "registrationEnabled" | "androidEnabled", value: boolean) =>
    setDraft({
      ...draft,
      [key]: value,
      ...(key === "enabled" && !value ? { registrationEnabled: false, androidEnabled: false } : {}),
    });
  return (
    <form
      className="space-y-8"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(draft);
      }}
      aria-busy={save.isPending}
    >
      <fieldset className="space-y-8" disabled={save.isPending}>
        <AdminSection title={t("billing.availability")} description={t("billing.availabilityHelp")}>
          <div className="grid gap-4">
            {(["enabled", "registrationEnabled", "androidEnabled"] as const).map((key) => (
              <label className="flex min-h-10 items-center gap-3 text-sm" key={key}>
                <Checkbox
                  checked={draft[key]}
                  disabled={save.isPending || (key !== "enabled" && !draft.enabled)}
                  onCheckedChange={(checked) => toggle(key, checked === true)}
                />
                {t(`billing.config.${key}`)}
              </label>
            ))}
            <p className="text-sm leading-6 text-muted-foreground">{t("billing.androidPolicy")}</p>
          </div>
        </AdminSection>
        <AdminSection
          title={t("billing.availableMethods")}
          description={t("billing.destinationsHelp")}
        >
          <PaymentMethodsEditor
            value={draft.destinations}
            disabled={save.isPending}
            onChange={(destinations) =>
              setDraft({ ...draft, destinations, methods: destinations.map((item) => item.method) })
            }
          />
        </AdminSection>
        <AdminSection title={t("billing.plans")} description={t("billing.planSnapshotHelp")}>
          <div className="divide-y divide-border">
            {draft.plans.map((plan, index) => {
              const update = (value: Partial<typeof plan>) =>
                setDraft({
                  ...draft,
                  plans: draft.plans.map((item) =>
                    item.id === plan.id ? { ...item, ...value } : item,
                  ),
                });
              return (
                <fieldset className="grid gap-4 py-5 first:pt-0" key={plan.id}>
                  <legend className="sr-only">
                    {t("billing.plan")} {index + 1}
                  </legend>
                  <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
                    <FormField id={`plan-name-${plan.id}`} label={t("common.name")}>
                      <Input
                        id={`plan-name-${plan.id}`}
                        value={plan.name}
                        onChange={(event) => update({ name: event.target.value })}
                        required
                        maxLength={100}
                      />
                    </FormField>
                    <FormField id={`plan-months-${plan.id}`} label={t("billing.months")}>
                      <Input
                        id={`plan-months-${plan.id}`}
                        type="number"
                        min={1}
                        max={120}
                        required
                        value={Number.isNaN(plan.months) ? "" : plan.months}
                        onChange={(event) => update({ months: event.target.valueAsNumber })}
                      />
                    </FormField>
                    <FormField id={`plan-price-${plan.id}`} label={t("billing.pricePEN")}>
                      <Input
                        id={`plan-price-${plan.id}`}
                        type="number"
                        step="0.01"
                        min="0.01"
                        max="100000"
                        required
                        value={Number.isNaN(plan.amountCents) ? "" : plan.amountCents / 100}
                        onChange={(event) =>
                          update({ amountCents: Math.round(event.target.valueAsNumber * 100) })
                        }
                      />
                    </FormField>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex min-h-10 items-center gap-2 text-sm">
                      <Checkbox
                        checked={plan.enabled}
                        disabled={save.isPending}
                        onCheckedChange={(checked) => update({ enabled: checked === true })}
                      />
                      {t("billing.planEnabled")}
                    </label>
                    <Button
                      variant="outline"
                      type="button"
                      onClick={() =>
                        setDraft({
                          ...draft,
                          plans: draft.plans.filter((item) => item.id !== plan.id),
                        })
                      }
                    >
                      {t("billing.removePlan")}
                    </Button>
                  </div>
                </fieldset>
              );
            })}
          </div>
          <Button
            variant="outline"
            type="button"
            onClick={() =>
              setDraft({
                ...draft,
                plans: [
                  ...draft.plans,
                  {
                    id: crypto.randomUUID(),
                    name: "",
                    months: 1,
                    amountCents: 0,
                    currency: "PEN",
                    enabled: true,
                  },
                ],
              })
            }
          >
            {t("billing.addPlan")}
          </Button>
        </AdminSection>
        <Feedback error={save.error} />
        {save.isSuccess ? (
          <p role="status" className="text-sm text-success">
            {t("billing.saved")}
          </p>
        ) : null}
        <Button type="submit" disabled={save.isPending}>
          {t(save.isPending ? "billing.saving" : "common.save")}
        </Button>
      </fieldset>
    </form>
  );
}

export function AdminPaymentSettingsPage() {
  const { t } = useTranslation();
  const settings = useBillingSettings(true);
  return (
    <section className="max-w-3xl space-y-8">
      <AdminPageHeader
        title={t("billing.settingsTitle")}
        description={t("billing.settingsHelp")}
        actions={
          <Button asChild variant="outline">
            <Link to="/admin/payments">{t("billing.reviewTitle")}</Link>
          </Button>
        }
      />
      <Feedback error={settings.error} />
      {settings.isPending ? <p role="status">{t("common.loading")}</p> : null}
      {settings.isError ? (
        <Button variant="outline" onClick={() => void settings.refetch()}>
          {t("common.retry")}
        </Button>
      ) : null}
      {settings.data ? <SettingsForm initial={settings.data} /> : null}
    </section>
  );
}
