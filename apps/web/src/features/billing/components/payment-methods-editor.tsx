import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FormField } from "@/components/shared/form-field";
import type { PaymentDestination, PaymentMethod } from "../services/billing-service";

const methods: PaymentMethod[] = ["YAPE", "PLIN", "TRANSFER"];
export function PaymentMethodsEditor({
  value,
  onChange,
  disabled,
}: {
  value: PaymentDestination[];
  onChange: (value: PaymentDestination[]) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation();
  const available = methods.filter((method) => !value.some((item) => item.method === method));
  return (
    <div className="space-y-5">
      <Select
        value=""
        disabled={disabled || available.length === 0}
        onValueChange={(method) => {
          if (method !== "YAPE" && method !== "PLIN" && method !== "TRANSFER") return;
          if (value.some((item) => item.method === method)) return;
          const destination: PaymentDestination =
            method === "TRANSFER"
              ? { method, holder: "", bank: "", account: "" }
              : { method, holder: "", phone: "" };
          onChange([...value, destination]);
        }}
      >
        <SelectTrigger id="add-payment-method" aria-label={t("billing.addMethod")}>
          <SelectValue placeholder={t("billing.addMethod")} />
        </SelectTrigger>
        <SelectContent>
          {available.map((method) => (
            <SelectItem key={method} value={method}>
              {t(`billing.methods.${method}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {!value.length ? (
        <p className="text-sm text-muted-foreground">{t("billing.noMethods")}</p>
      ) : null}
      <div className="divide-y divide-border">
        {value.map((destination) => {
          const update = (next: PaymentDestination) =>
            onChange(value.map((item) => (item.method === destination.method ? next : item)));
          return (
            <fieldset
              key={destination.method}
              aria-labelledby={`destination-${destination.method}-title`}
              className="space-y-4 py-5 first:pt-0"
              disabled={disabled}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3
                  id={`destination-${destination.method}-title`}
                  className="text-sm font-semibold"
                >
                  {t(`billing.methods.${destination.method}`)}
                </h3>
                <Button
                  type="button"
                  variant="outline"
                  disabled={disabled}
                  onClick={() =>
                    onChange(value.filter((item) => item.method !== destination.method))
                  }
                >
                  {t("billing.removeMethod")}
                </Button>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  id={`destination-${destination.method}-holder`}
                  label={t("billing.recipient")}
                >
                  <Input
                    id={`destination-${destination.method}-holder`}
                    required
                    maxLength={100}
                    value={destination.holder}
                    onChange={(event) => update({ ...destination, holder: event.target.value })}
                  />
                </FormField>
                {destination.method === "TRANSFER" ? (
                  <>
                    <FormField id="destination-TRANSFER-bank" label={t("billing.bank")}>
                      <Input
                        id="destination-TRANSFER-bank"
                        required
                        maxLength={100}
                        value={destination.bank}
                        onChange={(event) => update({ ...destination, bank: event.target.value })}
                      />
                    </FormField>
                    <FormField id="destination-TRANSFER-account" label={t("billing.bankAccount")}>
                      <Input
                        id="destination-TRANSFER-account"
                        required
                        inputMode="numeric"
                        pattern="[0-9]{6,24}"
                        maxLength={24}
                        value={destination.account}
                        onChange={(event) =>
                          update({ ...destination, account: event.target.value })
                        }
                      />
                    </FormField>
                  </>
                ) : (
                  <FormField
                    id={`destination-${destination.method}-phone`}
                    label={t("billing.phone")}
                  >
                    <Input
                      id={`destination-${destination.method}-phone`}
                      type="tel"
                      inputMode="numeric"
                      required
                      pattern="9[0-9]{8}"
                      maxLength={9}
                      value={destination.phone}
                      onChange={(event) => update({ ...destination, phone: event.target.value })}
                      aria-describedby="payment-destinations-help"
                    />
                  </FormField>
                )}
              </div>
            </fieldset>
          );
        })}
      </div>
      <p id="payment-destinations-help" className="text-sm leading-6 text-muted-foreground">
        {t("billing.destinationSafety")}
      </p>
    </div>
  );
}
