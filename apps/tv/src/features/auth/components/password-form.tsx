import { UserRound } from "lucide-react";
import type { TvSessionClient } from "@/features/auth/services/tv-session-client";
import { ActionForm } from "@/shared/components/action-form";

export function PasswordForm({ api, back }: { api: TvSessionClient; back: () => void }) {
  return (
    <ActionForm
      label="Seguridad"
      title="Cambia tu contraseña"
      icon={<UserRound size={23} />}
      submitLabel="Guardar contraseña"
      back={back}
      backLabel="Cerrar sesión"
      submit={async (values) => {
        const password = String(values.get("password"));
        const confirmation = String(values.get("confirmation"));
        if (password !== confirmation) throw "Las contraseñas no coinciden.";
        await api.changePassword({
          currentPassword: String(values.get("currentPassword")),
          password,
          confirmation,
        });
      }}
    >
      <label htmlFor="currentPassword">Contraseña actual</label>
      <input
        className="min-h-10 w-full rounded-brand border border-[#52465b] bg-[#19151e] px-[.65rem] py-2 text-brand-ink placeholder:text-[#b3a9bb]"
        id="currentPassword"
        data-focus="current-password"
        name="currentPassword"
        type="password"
        required
        autoComplete="current-password"
        maxLength={128}
      />
      <label htmlFor="newPassword">Nueva contraseña (mín. 12 caracteres)</label>
      <input
        className="min-h-10 w-full rounded-brand border border-[#52465b] bg-[#19151e] px-[.65rem] py-2 text-brand-ink placeholder:text-[#b3a9bb]"
        id="newPassword"
        data-focus="new-password"
        name="password"
        type="password"
        minLength={12}
        maxLength={128}
        required
        autoComplete="new-password"
      />
      <label htmlFor="confirmation">Confirmar contraseña</label>
      <input
        className="min-h-10 w-full rounded-brand border border-[#52465b] bg-[#19151e] px-[.65rem] py-2 text-brand-ink placeholder:text-[#b3a9bb]"
        id="confirmation"
        data-focus="confirm-password"
        name="confirmation"
        type="password"
        minLength={12}
        maxLength={128}
        required
        autoComplete="new-password"
      />
    </ActionForm>
  );
}
