import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { LoaderCircle } from "lucide-react";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { AdminSection } from "@/features/admin/components/admin-section";
import { AdminQueryState } from "@/features/admin/components/admin-query-state";
import { useTranslation } from "react-i18next";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { Link, useNavigate, useParams } from "react-router";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Feedback } from "@/components/shared/feedback";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DatePicker } from "@/components/shared/date-picker";
import { SelectItem } from "@/components/ui/select";
import { ControlledSelect } from "@/components/shared/controlled-select";
import { ControlledCheckbox } from "@/components/shared/controlled-checkbox";
import {
  useCreateUser,
  useDeleteUser,
  useFetchUser,
  useUpdateUser,
} from "@/features/admin/hooks/use-admin-data";
import { PasswordInput } from "@/features/auth/components/password-input";
import { useAuthStore } from "@/stores/auth-store";
import { previewSubscription, subscriptionUpdate } from "@/features/account/utils/subscription";
import { SubscriptionSummary } from "@/features/account/components/subscription-summary";
import { generateUserPassword } from "@/features/admin/utils/generate-user-password";

const schema = z
  .object({
    name: z.string().trim().min(1).max(100),
    email: z.email().max(254),
    role: z.enum(["USER", "ADMIN"]),
    maxProfiles: z.number().int().min(1).max(20),
    maxDevices: z.number().int().min(1).max(50),
    suspended: z.boolean(),
    activationPending: z.boolean(),
    mustChangePassword: z.boolean(),
    subscriptionMode: z.enum(["keep", "months", "date", "unlimited"]),
    subscriptionMonths: z.unknown(),
    expiration: z.string(),
    password: z.string().max(128),
    confirmation: z.string().max(128),
  })
  .refine(
    (value) =>
      value.activationPending ||
      value.subscriptionMode !== "months" ||
      (typeof value.subscriptionMonths === "number" &&
        Number.isInteger(value.subscriptionMonths) &&
        value.subscriptionMonths >= 1 &&
        value.subscriptionMonths <= 120),
    { path: ["subscriptionMonths"], message: "VALIDATION_FAILED" },
  )
  .refine(
    (value) =>
      value.activationPending ||
      value.subscriptionMode !== "date" ||
      /^\d{4}-\d{2}-\d{2}$/.test(value.expiration),
    {
      path: ["expiration"],
      message: "VALIDATION_FAILED",
    },
  );
type Form = z.infer<typeof schema>;
const defaults: Form = {
  name: "",
  email: "",
  role: "USER",
  maxProfiles: 4,
  maxDevices: 5,
  suspended: false,
  activationPending: false,
  mustChangePassword: true,
  subscriptionMode: "months",
  subscriptionMonths: 1,
  expiration: "",
  password: "",
  confirmation: "",
};

export function AdminUserFormPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { id = "" } = useParams();
  const isRoot = useAuthStore((state) => state.session?.account.role === "ROOT");
  const current = useFetchUser(id);
  const user = current.data?.data;
  const create = useCreateUser();
  const edit = useUpdateUser();
  const remove = useDeleteUser();
  const [renewalOperation, setRenewalOperation] = useState<{
    signature: string;
    id: string;
  } | null>(null);
  const form = useForm<Form>({
    resolver: zodResolver(schema),
    values: user
      ? {
          ...defaults,
          ...user,
          activationPending: user.activationPending ?? false,
          subscriptionMode: user.activationPending ? "months" : "keep",
          subscriptionMonths: user.activationPending
            ? (user.requestedSubscriptionMonths ?? defaults.subscriptionMonths)
            : defaults.subscriptionMonths,
          expiration: user.expiresAt?.slice(0, 10) ?? "",
        }
      : defaults,
    resetOptions: { keepDirtyValues: true },
  });
  const mode = useWatch({ control: form.control, name: "subscriptionMode" });
  const activationPending = useWatch({ control: form.control, name: "activationPending" });
  const months = Number(useWatch({ control: form.control, name: "subscriptionMonths" }));
  const preview = mode === "months" ? previewSubscription(user?.expiresAt, months) : null;
  return (
    <section className="min-w-0 max-w-3xl space-y-8">
      <Button asChild variant="link" className="px-0">
        <Link to="/admin/users">{t("common.back")}</Link>
      </Button>
      <AdminPageHeader
        title={t(id ? "users.edit" : "users.add")}
        description={t("adminUi.userFormDescription", {
          defaultValue: "Set account details, access limits, and security requirements.",
        })}
        actions={
          id ? (
            <>
              <Button asChild variant="outline">
                <Link to={`/admin/users/${id}/profiles`}>{t("nav.profiles")}</Link>
              </Button>
              <Button asChild variant="outline">
                <Link to={`/admin/users/${id}/security`}>{t("account.security")}</Link>
              </Button>
            </>
          ) : undefined
        }
      />
      {id ? <AdminQueryState query={current} /> : null}
      <Feedback
        error={
          create.error ??
          edit.error ??
          remove.error ??
          (form.formState.errors.root ? new Error("PASSWORD_MISMATCH") : null)
        }
      />
      {id && (!user || current.isError) ? null : (
        <form
          className="space-y-8"
          onSubmit={form.handleSubmit(
            async ({
              password,
              confirmation,
              expiration,
              subscriptionMode,
              subscriptionMonths,
              ...fields
            }) => {
              if (!id && (password !== confirmation || password.length < 12)) {
                form.setError("root", { message: "PASSWORD_MISMATCH" });
                return;
              }
              const input = {
                ...fields,
                ...(!fields.activationPending
                  ? subscriptionUpdate(subscriptionMode, Number(subscriptionMonths), expiration)
                  : {}),
              };
              // Reuse the operation ID after a timeout/lost response, but not for changed input.
              const signature = JSON.stringify({ id, input });
              const operation =
                renewalOperation?.signature === signature
                  ? renewalOperation
                  : { signature, id: crypto.randomUUID() };
              setRenewalOperation(operation);
              const writeInput = {
                ...input,
                ...(id && !fields.activationPending && subscriptionMode === "months"
                  ? { subscriptionOperationId: operation.id }
                  : {}),
              };
              const result = await (
                id
                  ? edit.mutateAsync({ id, input: writeInput })
                  : create.mutateAsync({ ...writeInput, password, confirmation })
              ).catch(() => null);
              if (result) await navigate("/admin/users");
            },
          )}
        >
          <AdminSection
            title={t("adminUi.userIdentity", { defaultValue: "Account details" })}
            description={t("adminUi.userIdentityDescription", {
              defaultValue:
                "The name and email identify this account. Role controls administrative access.",
            })}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="user-name"
                label={t("common.name")}
                error={form.formState.errors.name ? t("errors.VALIDATION_FAILED") : undefined}
              >
                <Input id="user-name" required {...form.register("name")} />
              </FormField>
              <FormField
                id="user-email"
                label={t("auth.email")}
                error={form.formState.errors.email ? t("errors.VALIDATION_FAILED") : undefined}
              >
                <Input id="user-email" type="email" required {...form.register("email")} />
              </FormField>
              <FormField id="user-role" label={t("users.role")}>
                <ControlledSelect id="user-role" control={form.control} name="role">
                  <SelectItem value="USER">{t("users.USER")}</SelectItem>
                  {isRoot ? <SelectItem value="ADMIN">{t("users.ADMIN")}</SelectItem> : null}
                </ControlledSelect>
              </FormField>
            </div>
          </AdminSection>
          <AdminSection
            title={t("account.security")}
            description={t("adminUi.userSecurityDescription", {
              defaultValue: "Manage account access and password requirements.",
            })}
          >
            {!id ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={create.isPending}
                    aria-describedby="generate-password-help"
                    onClick={() => {
                      const password = generateUserPassword();
                      form.setValue("password", password, {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                      form.setValue("confirmation", password, {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                      form.clearErrors("root");
                    }}
                  >
                    {t("users.generatePassword")}
                  </Button>
                  <p
                    id="generate-password-help"
                    className="text-sm leading-6 text-muted-foreground"
                  >
                    {t("users.generatePasswordHelp")}
                  </p>
                </div>
                <FormField id="new-password" label={t("auth.password")}>
                  <PasswordInput
                    id="new-password"
                    autoComplete="new-password"
                    required
                    minLength={12}
                    maxLength={128}
                    {...form.register("password")}
                  />
                </FormField>
                <FormField id="confirm-password" label={t("auth.confirm")}>
                  <PasswordInput
                    id="confirm-password"
                    autoComplete="new-password"
                    required
                    minLength={12}
                    maxLength={128}
                    {...form.register("confirmation")}
                  />
                </FormField>
              </div>
            ) : null}
            <label className="flex min-h-10 items-center gap-3 text-sm">
              <ControlledCheckbox control={form.control} name="mustChangePassword" />
              {t("users.mustChange")}
            </label>
          </AdminSection>
          <AdminSection
            title={t("adminUi.userLimits", { defaultValue: "Usage limits" })}
            description={t("adminUi.userLimitsDescription", {
              defaultValue:
                "Set the profile and device limits. Each existing profile adds one concurrent stream to the account.",
            })}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              {(["maxProfiles", "maxDevices"] as const).map((name) => (
                <FormField key={name} id={name} label={t(`users.${name}`)}>
                  <Input
                    id={name}
                    type="number"
                    min={1}
                    max={name === "maxDevices" ? 50 : 20}
                    required
                    {...form.register(name, { valueAsNumber: true })}
                  />
                </FormField>
              ))}
            </div>
          </AdminSection>
          <AdminSection
            title={t("subscription.title")}
            description={t(id ? "subscription.editHint" : "subscription.createHint")}
          >
            {user?.requestedSubscriptionMonths ? (
              <p className="text-sm leading-6 text-muted-foreground">
                {t("billing.requestedMonths", { count: user.requestedSubscriptionMonths })}
              </p>
            ) : null}
            {user ? (
              user.activationPending ? (
                <p className="text-sm text-warning">{t("billing.pendingActivation")}</p>
              ) : (
                <SubscriptionSummary expiresAt={user.expiresAt ?? null} />
              )
            ) : null}
            <label className="flex min-h-10 items-center gap-3 text-sm">
              <ControlledCheckbox control={form.control} name="activationPending" />
              {t("billing.pendingAccount")}
            </label>
            <p className="text-sm leading-6 text-muted-foreground">
              {t("billing.pendingAccountHelp")}
            </p>
            <fieldset
              disabled={activationPending}
              className="grid gap-4 disabled:opacity-50 sm:grid-cols-2"
            >
              <FormField id="subscription-mode" label={t("subscription.action")}>
                <ControlledSelect
                  id="subscription-mode"
                  control={form.control}
                  name="subscriptionMode"
                >
                  {id ? <SelectItem value="keep">{t("subscription.keep")}</SelectItem> : null}
                  <SelectItem value="months">
                    {t(id ? "subscription.addMonths" : "subscription.assignMonths")}
                  </SelectItem>
                  <SelectItem value="date">{t("subscription.setDate")}</SelectItem>
                  <SelectItem value="unlimited">{t("subscription.unlimited")}</SelectItem>
                </ControlledSelect>
              </FormField>
              {mode === "months" ? (
                <FormField
                  id="subscriptionMonths"
                  label={t("subscription.months")}
                  error={
                    form.formState.errors.subscriptionMonths
                      ? t("subscription.monthsError")
                      : undefined
                  }
                >
                  <Input
                    id="subscriptionMonths"
                    type="number"
                    min={1}
                    max={120}
                    step={1}
                    required
                    aria-describedby="subscription-months-hint"
                    aria-invalid={Boolean(form.formState.errors.subscriptionMonths)}
                    {...form.register("subscriptionMonths", { valueAsNumber: true })}
                  />
                </FormField>
              ) : null}
              {mode === "date" ? (
                <FormField
                  id="expiration"
                  label={t("users.expiration")}
                  error={
                    form.formState.errors.expiration ? t("errors.VALIDATION_FAILED") : undefined
                  }
                >
                  <Controller
                    control={form.control}
                    name="expiration"
                    render={({ field, fieldState }) => (
                      <DatePicker
                        id="expiration"
                        required
                        name={field.name}
                        ref={field.ref}
                        value={field.value}
                        onValueChange={field.onChange}
                        onBlur={field.onBlur}
                        disabled={form.formState.isSubmitting || activationPending}
                        aria-invalid={fieldState.invalid}
                        aria-describedby="subscription-date-hint"
                      />
                    )}
                  />
                  <p id="subscription-date-hint" className="text-sm text-muted-foreground">
                    {t("subscription.dateHint")}
                  </p>
                </FormField>
              ) : null}
            </fieldset>
            <p className="text-sm leading-6 text-muted-foreground">{t("billing.courtesyHelp")}</p>
            {mode === "months" && !activationPending ? (
              <div className="space-y-2 text-sm">
                <p id="subscription-months-hint" className="text-muted-foreground">
                  {t("subscription.renewalHint")}
                </p>
                <p role="status">
                  {preview
                    ? t("subscription.preview", {
                        date: new Date(preview).toLocaleDateString(i18n.language, {
                          timeZone: "UTC",
                        }),
                      })
                    : t("subscription.monthsError")}
                </p>
              </div>
            ) : null}
          </AdminSection>
          <AdminSection
            title={t("adminUi.userAccess", { defaultValue: "Account availability" })}
            description={t("adminUi.userAccessDescription", {
              defaultValue:
                "Leave expiration empty for no expiry. Suspension restricts this account without deleting it.",
            })}
          >
            <label className="flex min-h-10 items-center gap-3 text-sm">
              <ControlledCheckbox control={form.control} name="suspended" />
              {t("users.suspended")}
            </label>
          </AdminSection>
          <div className="flex flex-wrap gap-2 border-t border-border pt-6">
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? (
                <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
              ) : null}
              {form.formState.isSubmitting ? t("common.loading") : t("common.save")}
            </Button>
            <Button asChild variant="outline">
              <Link to="/admin/users">{t("common.back")}</Link>
            </Button>
          </div>
          {id ? (
            <AdminSection
              title={t("adminUi.userDeleteSection", { defaultValue: "Delete account" })}
              description={t("users.confirmDelete")}
            >
              <ConfirmAction
                title={t("users.delete")}
                description={t("users.confirmDelete")}
                onConfirm={() =>
                  remove.mutate(id, { onSuccess: () => void navigate("/admin/users") })
                }
                destructive
              >
                <Button type="button" variant="outline" disabled={remove.isPending}>
                  {remove.isPending ? (
                    <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />
                  ) : null}
                  {remove.isPending ? t("common.loading") : t("users.delete")}
                </Button>
              </ConfirmAction>
            </AdminSection>
          ) : null}
        </form>
      )}
    </section>
  );
}
