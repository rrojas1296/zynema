import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { FormField } from "@/components/shared/form-field";
import { Feedback } from "@/components/shared/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PaymentDestinationDetails } from "./payment-destination-details";
import { PaymentEvidenceDropzone } from "./payment-evidence-dropzone";
import {
  submitPayment,
  type BillingSettings,
  type PaymentInput,
  type PaymentMethod,
} from "../services/billing-service";

import { paymentFormReady, validPaymentEvidence } from "../utils/payment-validation";

export function PaymentForm({ settings }: { settings: BillingSettings }) {
  const { t, i18n } = useTranslation();
  const client = useQueryClient();
  const [planId, setPlanId] = useState("");
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [evidence, setEvidence] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState(false);
  const [operation, setOperation] = useState<{ signature: string; id: string } | null>(null);
  const ready = !fileError && paymentFormReady(settings, { planId, method, reference, evidence });
  const destination = settings.destinations?.find((item) => item.method === method);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  const mutation = useMutation({
    mutationFn: ({ input, file }: { input: PaymentInput; file: File }) =>
      submitPayment(input, file),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["billing", "requests"] });
    },
  });
  return (
    <form
      className="grid max-w-2xl gap-5"
      aria-busy={mutation.isPending}
      onSubmit={(event) => {
        event.preventDefault();
        if (mutation.isPending || !ready || !evidence || !method) return;
        const data = {
          planId,
          method,
          reference: reference.trim(),
          notes: notes.trim(),
          channel: "WEB" as const,
        };
        const signature = JSON.stringify([
          data,
          [evidence.name, evidence.size, evidence.lastModified],
        ]);
        const next =
          operation?.signature === signature ? operation : { signature, id: crypto.randomUUID() };
        setOperation(next);
        mutation.mutate({ input: { ...data, operationId: next.id }, file: evidence });
      }}
    >
      <fieldset className="grid gap-5 disabled:opacity-70" disabled={mutation.isPending}>
        <FormField id="payment-plan" label={t("billing.plan")}>
          <Select
            name="planId"
            required
            value={planId}
            onValueChange={setPlanId}
            disabled={mutation.isPending}
          >
            <SelectTrigger id="payment-plan">
              <SelectValue placeholder={t("billing.choosePlan")} />
            </SelectTrigger>
            <SelectContent>
              {settings.plans
                .filter((plan) => plan.enabled)
                .map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>
                    {plan.name} · {t("billing.monthCount", { count: plan.months })} ·{" "}
                    {new Intl.NumberFormat(i18n.language, {
                      style: "currency",
                      currency: plan.currency,
                    }).format(plan.amountCents / 100)}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </FormField>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField id="payment-method" label={t("billing.method")}>
            <Select
              name="method"
              required
              value={method}
              onValueChange={(value) => setMethod(value as PaymentMethod)}
              disabled={mutation.isPending}
            >
              <SelectTrigger id="payment-method">
                <SelectValue placeholder={t("billing.chooseMethod")} />
              </SelectTrigger>
              <SelectContent>
                {settings.methods.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`billing.methods.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          <FormField id="payment-reference" label={t("billing.reference")}>
            <Input
              id="payment-reference"
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              required
              minLength={1}
              maxLength={200}
              autoComplete="off"
            />
          </FormField>
        </div>
        {method ? <PaymentDestinationDetails destination={destination} /> : null}
        <FormField
          id="payment-evidence"
          label={t("billing.evidence")}
          error={fileError ? t("billing.invalidEvidence") : undefined}
        >
          <PaymentEvidenceDropzone
            file={evidence}
            preview={preview}
            invalid={fileError}
            disabled={mutation.isPending}
            onFiles={(files) => {
              if (!files.length) return;
              const file = files[0];
              const invalid = files.length !== 1 || !validPaymentEvidence(file);
              setOperation(null);
              setFileError(invalid);
              setEvidence(invalid ? null : file);
              setPreview(invalid ? null : URL.createObjectURL(file));
            }}
            onRemove={() => {
              setOperation(null);
              setFileError(false);
              setEvidence(null);
              setPreview(null);
            }}
          />
        </FormField>
        <p id="payment-evidence-help" className="-mt-3 text-sm leading-6 text-muted-foreground">
          {t("billing.evidenceHelp")}
        </p>
        <FormField id="payment-notes" label={t("billing.notes")}>
          <Textarea
            id="payment-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={1000}
          />
        </FormField>
        <p className="text-sm leading-6 text-muted-foreground">{t("billing.pendingHelp")}</p>
        <Feedback error={mutation.error} />
        {mutation.isSuccess ? (
          <p role="status" className="text-sm text-success">
            {t("billing.sent")}
          </p>
        ) : null}
        <Button
          className="min-h-11 justify-self-start"
          disabled={mutation.isPending || !ready}
          type="submit"
        >
          {t(mutation.isPending ? "billing.sending" : "billing.submit")}
        </Button>
      </fieldset>
    </form>
  );
}
