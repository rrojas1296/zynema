import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Feedback } from "@/components/shared/feedback";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useBillingScope } from "../hooks/use-billing";
import { fetchEvidence, reviewPayment, type PaymentRequest } from "../services/billing-service";

export function PaymentEvidence({ id }: { id: string }) {
  const { t } = useTranslation();
  const scope = useBillingScope();
  const [open, setOpen] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  const query = useQuery({
    queryKey: ["billing", "evidence", id, ...scope],
    queryFn: ({ signal }) => fetchEvidence(id, signal),
    enabled: open,
    gcTime: 0,
    staleTime: Infinity,
  });
  useEffect(() => {
    const element = image.current;
    if (!open || !query.data || !element) return;
    const value = URL.createObjectURL(query.data);
    element.src = value;
    return () => {
      URL.revokeObjectURL(value);
      element.removeAttribute("src");
    };
  }, [open, query.data]);
  return (
    <div className="space-y-3">
      <Button variant="outline" size="sm" onClick={() => setOpen(!open)}>
        {t(open ? "billing.hideEvidence" : "billing.viewEvidence")}
      </Button>
      {open ? (
        <>
          {query.isPending ? <p role="status">{t("common.loading")}</p> : null}
          <Feedback error={query.error} />
          {query.isError ? (
            <Button variant="outline" onClick={() => void query.refetch()}>
              {t("common.retry")}
            </Button>
          ) : null}
          {query.data ? (
            <img
              ref={image}
              alt={t("billing.evidenceAlt")}
              className="max-h-96 max-w-full rounded-lg object-contain"
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function PaymentHistoryItem({ request, admin }: { request: PaymentRequest; admin: boolean }) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const mutation = useMutation({
    mutationFn: (action: "approve" | "reject" | "cancel") =>
      reviewPayment(request.id, action, reason.trim()),
    onSuccess: async () => {
      setRejecting(false);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["billing", "requests"] }),
        client.invalidateQueries({ queryKey: ["account", "subscription"] }),
      ]);
    },
  });
  return (
    <li className="space-y-4 py-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words font-medium">
            {request.planName} · {t("billing.monthCount", { count: request.months })}
          </h3>
          {request.user ? (
            <p className="mt-1 break-all text-sm text-muted-foreground">
              {request.user.name} · {request.user.email}
            </p>
          ) : null}
          <p className="mt-1 text-sm text-muted-foreground">
            {new Date(request.createdAt).toLocaleString(i18n.language)}
          </p>
        </div>
        <span className="rounded-md border border-border px-2 py-1 text-sm">
          {t(`billing.status.${request.status}`)}
        </span>
      </div>
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-muted-foreground">{t("billing.amount")}</dt>
          <dd className="font-medium tabular-nums">
            {new Intl.NumberFormat(i18n.language, {
              style: "currency",
              currency: request.currency,
            }).format(request.amountCents / 100)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t("billing.method")}</dt>
          <dd>{t(`billing.methods.${request.method}`)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted-foreground">{t("billing.reference")}</dt>
          <dd className="break-all">{request.reference}</dd>
        </div>
      </dl>
      {request.notes ? (
        <p className="whitespace-pre-wrap break-words text-sm">{request.notes}</p>
      ) : null}
      {request.reviewReason ? (
        <p className="whitespace-pre-wrap break-words text-sm">
          {t("billing.reason")}: {request.reviewReason}
        </p>
      ) : null}
      {request.newExpiresAt ? (
        <p className="text-sm">
          {t("billing.newExpiration")}:{" "}
          {new Date(request.newExpiresAt).toLocaleDateString(i18n.language, { timeZone: "UTC" })}{" "}
          UTC
        </p>
      ) : null}
      {request.hasEvidence ? <PaymentEvidence id={request.id} /> : null}
      <Feedback error={mutation.error} />
      {request.status === "PENDING" ? (
        <div className="flex flex-wrap gap-3">
          {admin ? (
            <>
              <ConfirmAction
                title={t("billing.approve")}
                description={t("billing.approveWarning")}
                onConfirm={() => mutation.mutate("approve")}
              >
                <Button disabled={mutation.isPending}>{t("billing.approve")}</Button>
              </ConfirmAction>
              <Button
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => setRejecting(!rejecting)}
              >
                {t("billing.reject")}
              </Button>
            </>
          ) : (
            <ConfirmAction
              title={t("billing.cancelRequest")}
              description={t("billing.cancelWarning")}
              destructive
              onConfirm={() => mutation.mutate("cancel")}
            >
              <Button variant="outline" disabled={mutation.isPending}>
                {t("billing.cancelRequest")}
              </Button>
            </ConfirmAction>
          )}
        </div>
      ) : null}
      {rejecting && request.status === "PENDING" ? (
        <form
          className="grid max-w-xl gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            mutation.mutate("reject");
          }}
        >
          <FormField id={`reason-${request.id}`} label={t("billing.reason")}>
            <Textarea
              id={`reason-${request.id}`}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              required
              minLength={3}
              maxLength={1000}
              disabled={mutation.isPending}
            />
          </FormField>
          <Button
            className="justify-self-start text-destructive"
            disabled={mutation.isPending || reason.trim().length < 3}
            variant="outline"
          >
            {t("billing.confirmReject")}
          </Button>
        </form>
      ) : null}
    </li>
  );
}

export function PaymentHistory({
  requests,
  admin = false,
}: {
  requests: PaymentRequest[];
  admin?: boolean;
}) {
  const { t } = useTranslation();
  if (requests.length === 0)
    return <p className="py-6 text-sm text-muted-foreground">{t("billing.empty")}</p>;
  return (
    <ul className="divide-y divide-border">
      {requests.map((request) => (
        <PaymentHistoryItem key={request.id} request={request} admin={admin} />
      ))}
    </ul>
  );
}
