import { useForm } from "react-hook-form";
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

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().max(254),
  role: z.enum(["USER", "ADMIN"]),
  maxProfiles: z.number().int().min(1).max(20),
  maxDevices: z.number().int().min(1).max(50),
  maxStreams: z.number().int().min(1).max(20),
  suspended: z.boolean(),
  mustChangePassword: z.boolean(),
  expiration: z.string(),
  password: z.string().max(128),
  confirmation: z.string().max(128),
});
type Form = z.infer<typeof schema>;
const defaults: Form = {
  name: "",
  email: "",
  role: "USER",
  maxProfiles: 4,
  maxDevices: 5,
  maxStreams: 2,
  suspended: false,
  mustChangePassword: true,
  expiration: "",
  password: "",
  confirmation: "",
};

export function AdminUserFormPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id = "" } = useParams();
  const isRoot = useAuthStore((state) => state.session?.account.role === "ROOT");
  const current = useFetchUser(id);
  const user = current.data?.data;
  const create = useCreateUser();
  const edit = useUpdateUser();
  const remove = useDeleteUser();
  const form = useForm<Form>({
    resolver: zodResolver(schema),
    values: user
      ? { ...defaults, ...user, expiration: user.expiresAt?.slice(0, 10) ?? "" }
      : defaults,
  });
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
          onSubmit={form.handleSubmit(async ({ password, confirmation, expiration, ...fields }) => {
            if (!id && (password !== confirmation || password.length < 12)) {
              form.setError("root", { message: "PASSWORD_MISMATCH" });
              return;
            }
            const input = {
              ...fields,
              expiresAt: expiration ? new Date(`${expiration}T23:59:59.999Z`).toISOString() : null,
            };
            const result = await (
              id
                ? edit.mutateAsync({ id, input })
                : create.mutateAsync({ ...input, password, confirmation })
            ).catch(() => null);
            if (result) await navigate("/admin/users");
          })}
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
              defaultValue: "Profile, device, and simultaneous stream limits apply independently.",
            })}
          >
            <div className="grid gap-4 sm:grid-cols-3">
              {(["maxProfiles", "maxDevices", "maxStreams"] as const).map((name) => (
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
            title={t("adminUi.userAccess", { defaultValue: "Account availability" })}
            description={t("adminUi.userAccessDescription", {
              defaultValue:
                "Leave expiration empty for no expiry. Suspension restricts this account without deleting it.",
            })}
          >
            <div className="max-w-sm">
              <FormField id="expiration" label={t("users.expiration")}>
                <Input id="expiration" type="date" {...form.register("expiration")} />
              </FormField>
            </div>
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
