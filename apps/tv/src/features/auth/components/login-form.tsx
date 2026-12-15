import { UserRound } from "lucide-react";
import type { Server } from "@/features/server/types/server";
import { ActionForm } from "@/shared/components/action-form";
import { canRememberSession } from "@/features/auth/store/session-vault";

export function LoginForm({
  server,
  login,
  change,
  warning,
}: {
  server: Server;
  login: (email: string, password: string, remember: boolean, signal: AbortSignal) => Promise<void>;
  change: () => void;
  warning: string;
}) {
  const available = canRememberSession();
  return (
    <ActionForm
      label={server.name}
      title="Inicia sesión"
      icon={<UserRound size={23} />}
      submitLabel="Entrar"
      back={change}
      backLabel="Cambiar servidor"
      submit={(values, signal) =>
        login(
          String(values.get("email")),
          String(values.get("password")),
          values.has("remember-session"),
          signal,
        )
      }
    >
      {warning && (
        <p className="text-[.83rem] text-[#bcb3c7]" role="status">
          {warning}
        </p>
      )}
      <label htmlFor="email">Correo electrónico</label>
      <input
        className="min-h-10 w-full rounded-brand border border-[#52465b] bg-[#19151e] px-[.65rem] py-2 text-brand-ink placeholder:text-[#b3a9bb]"
        id="email"
        data-focus="email"
        name="email"
        type="email"
        required
        autoComplete="username"
        maxLength={254}
      />
      <label htmlFor="password">Contraseña</label>
      <input
        className="min-h-10 w-full rounded-brand border border-[#52465b] bg-[#19151e] px-[.65rem] py-2 text-brand-ink placeholder:text-[#b3a9bb]"
        id="password"
        data-focus="password"
        name="password"
        type="password"
        required
        autoComplete="current-password"
        maxLength={128}
      />
      <label className="flex cursor-pointer items-start gap-2 rounded-brand border border-white/10 bg-white/5 p-2.5 focus-within:outline-2 focus-within:outline-focus">
        <input
          type="checkbox"
          data-focus="remember-session"
          name="remember-session"
          defaultChecked={available}
          disabled={!available}
          className="mt-0.5 size-[1em] shrink-0 accent-brand-accent"
          aria-labelledby="remember-session-label"
          aria-describedby="remember-session-help"
        />
        <span>
          <span id="remember-session-label">Mantener sesión en este televisor</span>
          <span
            id="remember-session-help"
            className="block pt-0.5 text-xs font-normal text-[#c7bdd3]"
          >
            {available
              ? "Desactívalo si estás usando un televisor compartido."
              : "Este dispositivo no admite el almacenamiento de la sesión."}
          </span>
        </span>
      </label>
    </ActionForm>
  );
}
