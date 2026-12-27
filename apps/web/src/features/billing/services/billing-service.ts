import { api } from "@/lib/axios";
import type { HttpResponse } from "@/types/http.types";

export type PaymentMethod = "YAPE" | "PLIN" | "TRANSFER";
export interface PaymentPlan {
  id: string;
  name: string;
  months: number;
  amountCents: number;
  currency: "PEN";
  enabled: boolean;
}
export type PaymentDestination =
  | { method: "YAPE" | "PLIN"; holder: string; phone: string }
  | { method: "TRANSFER"; holder: string; bank: string; account: string };
export interface BillingSettings {
  enabled: boolean;
  registrationEnabled: boolean;
  androidEnabled: boolean;
  instructions: string;
  destinations: PaymentDestination[];
  methods: PaymentMethod[];
  plans: PaymentPlan[];
}
export interface PaymentRequest {
  id: string;
  userId: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  planName: string;
  months: number;
  amountCents: number;
  currency: string;
  method: PaymentMethod;
  reference: string;
  paidAt: string;
  notes: string | null;
  hasEvidence: boolean;
  createdAt: string;
  reviewedAt: string | null;
  reviewReason: string | null;
  previousExpiresAt: string | null;
  newExpiresAt: string | null;
  user?: { id: string; name: string; email: string; role: string };
}
export interface PaymentInput {
  operationId: string;
  planId: string;
  method: PaymentMethod;
  reference: string;
  notes?: string;
  channel: "WEB";
}
export async function fetchBillingSettings(admin = false, signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<BillingSettings>>(
    admin ? "/billing/admin/settings" : "/billing/settings",
    { signal },
  );
  return data.data;
}
export async function saveBillingSettings(input: BillingSettings) {
  const { data } = await api.put<HttpResponse<BillingSettings>>("/billing/admin/settings", input);
  return data.data;
}
export async function fetchPaymentRequests(admin = false, status = "", signal?: AbortSignal) {
  const { data } = await api.get<HttpResponse<PaymentRequest[]>>(
    admin ? "/billing/admin/requests" : "/billing/requests",
    { signal, params: status ? { status } : undefined },
  );
  return data.data;
}
export async function submitPayment(input: PaymentInput, evidence: File) {
  const body = new FormData();
  body.append("payload", JSON.stringify(input));
  body.append("evidence", evidence);
  const { data } = await api.post<HttpResponse<PaymentRequest>>("/billing/requests", body, {
    timeout: 60_000,
  });
  return data.data;
}
export async function reviewPayment(
  id: string,
  action: "approve" | "reject" | "cancel",
  reason?: string,
) {
  const path = action === "cancel" ? "/billing/requests" : "/billing/admin/requests";
  await api.post(`${path}/${id}/${action}`, reason ? { reason } : undefined);
}
export async function fetchEvidence(id: string, signal?: AbortSignal) {
  const { data } = await api.get<Blob>(`/billing/requests/${id}/evidence`, {
    responseType: "blob",
    signal,
  });
  return data;
}
