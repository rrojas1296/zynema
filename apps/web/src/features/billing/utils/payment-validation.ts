import type { BillingSettings, PaymentMethod } from "../services/billing-service";

export const evidenceLimit = 5 * 1024 * 1024;
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
type EvidenceFile = { type: string; size: number };

export function validPaymentEvidence(file: EvidenceFile | null): boolean {
  return Boolean(file && imageTypes.has(file.type) && file.size > 0 && file.size <= evidenceLimit);
}

export function paymentFormReady(
  settings: BillingSettings,
  input: {
    planId: string;
    method: PaymentMethod | "";
    reference: string;
    evidence: EvidenceFile | null;
  },
): boolean {
  const reference = input.reference.trim();
  return Boolean(
    settings.enabled &&
    settings.plans.some((plan) => plan.enabled && plan.id === input.planId) &&
    settings.methods.some((method) => method === input.method) &&
    settings.destinations.some((destination) => destination.method === input.method) &&
    reference.length > 0 &&
    reference.length <= 200 &&
    validPaymentEvidence(input.evidence),
  );
}
