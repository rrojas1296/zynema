import { Monitor } from "lucide-react";
import type { Server } from "@/features/server/types/server";
import { ActionForm } from "@/shared/components/action-form";
import { discover } from "@/features/server/services/discover-server";
import { savedServer } from "@/features/server/store/server-storage";

export function ConnectForm({ accept }: { accept: (server: Server) => void }) {
  return (
    <ActionForm
      label="Primer paso"
      title="Conecta tu servidor"
      icon={<Monitor size={23} />}
      submitLabel="Conectar"
      submit={async (values, signal) => accept(await discover(String(values.get("url")), signal))}
    >
      <p className="text-[.83rem] text-[#bcb3c7]">
        Introduce la dirección de tu servidor Zynema para acceder a tu biblioteca.
      </p>
      <label htmlFor="server">Dirección del servidor</label>
      <input
        className="min-h-10 w-full rounded-brand border border-[#52465b] bg-[#19151e] px-[.65rem] py-2 text-brand-ink placeholder:text-[#b3a9bb]"
        id="server"
        name="url"
        data-focus="server-input"
        required
        defaultValue={savedServer()}
        placeholder="https://zynema.ejemplo.com"
        type="text"
        inputMode="url"
        autoCapitalize="none"
        autoComplete="url"
        maxLength={255}
      />
    </ActionForm>
  );
}
