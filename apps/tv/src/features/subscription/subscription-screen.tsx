import { useState } from "react";
import { useCopy, useLocales } from "@/features/settings/hooks/use-locales";
import { Button } from "@/shared/components/button";
import type { useSubscription } from "./use-subscription";

export type SubscriptionState = ReturnType<typeof useSubscription>;

export function SubscriptionScreen({
  subscription,
  logout,
}: {
  subscription: SubscriptionState;
  logout: () => Promise<void>;
}) {
  const t = useCopy();
  const [closing, setClosing] = useState(false);
  const pending = subscription.value?.status === "pending";
  const expired = subscription.value?.status === "expired";
  const title = pending
    ? t(
        "Tu cuenta aún no está activada",
        "Your account is not activated yet",
        "Sua conta ainda não está ativada",
      )
    : expired
      ? t("Tu suscripción venció", "Your subscription expired", "Sua assinatura expirou")
      : subscription.error
        ? t(
            "No se pudo comprobar tu suscripción",
            "Could not check your subscription",
            "Não foi possível verificar sua assinatura",
          )
        : t(
            "Comprobando tu suscripción",
            "Checking your subscription",
            "Verificando sua assinatura",
          );
  return (
    <section aria-labelledby="subscription-title" className="grid gap-4">
      <h2
        id="subscription-title"
        className="text-[clamp(1.5rem,2.4vw,2.35rem)] leading-tight font-semibold"
      >
        {title}
      </h2>
      {pending || expired ? (
        <p className="text-sm text-ui-muted">
          {pending
            ? t(
                "Completa la activación en Zynema desde el móvil o la web. Si ya enviaste el pago, espera su aprobación y luego actualiza el estado aquí.",
                "Complete activation in Zynema on your phone or the web. If you've already submitted your payment, wait for approval, then check again here.",
                "Conclua a ativação no Zynema pelo celular ou pela web. Se já enviou o pagamento, aguarde a aprovação e atualize o status aqui.",
              )
            : t(
                "Renueva tu suscripción en Zynema desde el móvil o la web. Cuando se confirme la renovación, actualiza el estado aquí.",
                "Renew your subscription in Zynema on your phone or the web. Once renewal is confirmed, check again here.",
                "Renove sua assinatura no Zynema pelo celular ou pela web. Quando a renovação for confirmada, atualize o status aqui.",
              )}
        </p>
      ) : null}
      <SubscriptionError error={subscription.error} />
      <div className="flex flex-wrap items-center gap-3">
        <RefreshSubscription subscription={subscription} disabled={closing} />
        <Button
          variant="secondary"
          data-focus="subscription-logout"
          aria-disabled={closing}
          onClick={() => {
            if (closing) return;
            setClosing(true);
            void logout().finally(() => setClosing(false));
          }}
        >
          {t("Cerrar sesión", "Sign out", "Sair")}
        </Button>
      </div>
    </section>
  );
}

export function SubscriptionDetails({ subscription }: { subscription: SubscriptionState }) {
  const t = useCopy();
  const { locale } = useLocales();
  const value = subscription.value;
  return (
    <div className="mt-4 grid justify-items-start gap-2 text-sm">
      <p className="font-semibold">{t("Suscripción", "Subscription", "Assinatura")}</p>
      {value?.status === "unlimited" ? (
        <p className="text-ui-muted">{t("Sin vencimiento", "No expiration", "Sem vencimento")}</p>
      ) : value?.status === "active" ? (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-ui-muted">
            {t("Tiempo restante", "Time remaining", "Tempo restante")}
          </dt>
          <dd>
            {value.daysRemaining === 1
              ? t("1 día restante", "1 day left", "1 dia restante")
              : t(
                  `${value.daysRemaining} días restantes`,
                  `${value.daysRemaining} days left`,
                  `${value.daysRemaining} dias restantes`,
                )}
          </dd>
          <dt className="text-ui-muted">{t("Vencimiento", "Expiration date", "Vencimento")}</dt>
          <dd>
            <time dateTime={value.expiresAt}>
              {new Intl.DateTimeFormat(locale, {
                year: "numeric",
                month: "long",
                day: "numeric",
              }).format(new Date(value.expiresAt))}
            </time>
          </dd>
        </dl>
      ) : null}
      <SubscriptionError error={subscription.error} />
      <RefreshSubscription subscription={subscription} />
    </div>
  );
}

function SubscriptionError({ error }: { error: boolean }) {
  const t = useCopy();
  return error ? (
    <p role="status" className="text-sm text-ui-muted">
      {t(
        "Comprueba la conexión con el servidor e inténtalo otra vez.",
        "Check your connection to the server and try again.",
        "Verifique a conexão com o servidor e tente novamente.",
      )}
    </p>
  ) : null;
}

function RefreshSubscription({
  subscription,
  disabled,
}: {
  subscription: SubscriptionState;
  disabled?: boolean;
}) {
  const t = useCopy();
  const busy = subscription.checking || disabled;
  return (
    <Button
      variant="secondary"
      data-focus="subscription-refresh"
      aria-disabled={Boolean(busy)}
      onClick={() => {
        if (!busy) subscription.refresh();
      }}
    >
      {subscription.checking
        ? t("Comprobando…", "Checking…", "Verificando…")
        : t("Actualizar estado", "Check status", "Atualizar status")}
    </Button>
  );
}
