import type { BillingSettings, PaymentDraft, Subscription } from "./types";

export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;
const mimeTypes = ["image/jpeg", "image/png", "image/webp"];
export function androidBillingAllowed(platform: string, settings?: BillingSettings): boolean {
  return platform === "android" && settings?.enabled === true && settings.androidEnabled === true;
}
export function registrationAllowed(platform: string, settings?: BillingSettings): boolean {
  return androidBillingAllowed(platform, settings) && settings?.registrationEnabled === true;
}
export function contentAllowed(subscription?: Subscription, activationPending = false): boolean {
  return (
    !activationPending &&
    (subscription?.status === "active" || subscription?.status === "unlimited")
  );
}
export function evidenceValid(value: {
  uri?: string;
  mimeType?: string;
  fileSize?: number;
}): boolean {
  return Boolean(
    value.uri &&
    /^(file|content):\/\//.test(value.uri) &&
    mimeTypes.includes(value.mimeType ?? "") &&
    Number.isInteger(value.fileSize) &&
    value.fileSize! > 0 &&
    value.fileSize! <= MAX_EVIDENCE_BYTES,
  );
}
export function draftKey(serverId: string, serverUrl: string, accountId: string): string {
  return `zynema.manual-payment.v1:${JSON.stringify([serverId, serverUrl, accountId])}`;
}
export function parseDraft(raw: string | null): PaymentDraft | null {
  if (!raw || raw.length > 20_000) return null;
  try {
    const d: unknown = JSON.parse(raw);
    if (typeof d !== "object" || !d) return null;
    const v = d as Record<string, unknown>;
    if (
      v.version !== 1 ||
      typeof v.operationId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        v.operationId,
      ) ||
      typeof v.planId !== "string" ||
      v.planId.length > 200 ||
      typeof v.method !== "string" ||
      !["", "YAPE", "PLIN", "TRANSFER"].includes(v.method) ||
      typeof v.reference !== "string" ||
      v.reference.length > 200 ||
      typeof v.paidAt !== "string" ||
      v.paidAt.length > 80 ||
      !Number.isFinite(Date.parse(v.paidAt)) ||
      typeof v.notes !== "string" ||
      v.notes.length > 2000
    )
      return null;
    let evidence = null;
    if (typeof v.evidence === "object" && v.evidence !== null) {
      const e = v.evidence as Record<string, unknown>;
      if (
        typeof e.uri === "string" &&
        typeof e.mimeType === "string" &&
        typeof e.fileSize === "number" &&
        evidenceValid(e)
      )
        evidence = { uri: e.uri, mimeType: e.mimeType, fileSize: e.fileSize };
    }
    // Explicit allowlist: never restore credentials or arbitrary extra properties.
    return {
      version: 1,
      operationId: v.operationId,
      planId: v.planId,
      method: v.method as PaymentDraft["method"],
      reference: v.reference,
      paidAt: v.paidAt,
      notes: v.notes,
      evidence,
    };
  } catch {
    return null;
  }
}
export function paymentFormReady(draft: PaymentDraft, settings: BillingSettings): boolean {
  const reference = draft.reference.trim();
  return Boolean(
    androidBillingAllowed("android", settings) &&
    settings.plans.some((plan) => plan.enabled && plan.id === draft.planId) &&
    settings.methods.some((method) => method === draft.method) &&
    settings.destinations.some((destination) => destination.method === draft.method) &&
    reference.length > 0 &&
    reference.length <= 200 &&
    draft.evidence &&
    evidenceValid(draft.evidence),
  );
}
export function paymentPayload(draft: PaymentDraft) {
  const method = draft.method;
  if (!draft.planId.trim() || draft.planId.trim().length > 100)
    throw new Error("Selecciona un período.");
  if (method !== "YAPE" && method !== "PLIN" && method !== "TRANSFER")
    throw new Error("Selecciona un método de pago.");
  if (!draft.reference.trim() || draft.reference.trim().length > 200)
    throw new Error("Completa el número de operación.");
  if (!draft.evidence || !evidenceValid(draft.evidence))
    throw new Error("Adjunta una imagen válida del comprobante antes de enviar.");
  return {
    operationId: draft.operationId,
    planId: draft.planId.trim(),
    method,
    reference: draft.reference.trim(),
    notes: draft.notes.trim(),
    channel: "ANDROID" as const,
  };
}
export function imageMime(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((n, i) => bytes[i] === n)) return "image/png";
  if (
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  )
    return "image/webp";
  return null;
}
export function bytesToBase64(bytes: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const chunks: string[] = [];
  let chunk = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i],
      b = bytes[i + 1] ?? 0,
      c = bytes[i + 2] ?? 0;
    chunk +=
      alphabet[a >> 2] +
      alphabet[((a & 3) << 4) | (b >> 4)] +
      (i + 1 < bytes.length ? alphabet[((b & 15) << 2) | (c >> 6)] : "=") +
      (i + 2 < bytes.length ? alphabet[c & 63] : "=");
    if (chunk.length >= 8192) {
      chunks.push(chunk);
      chunk = "";
    }
  }
  if (chunk) chunks.push(chunk);
  return chunks.join("");
}
