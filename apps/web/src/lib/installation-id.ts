// getRandomValues remains available on ordinary HTTP LAN origins.
export function v4() {
  const values = crypto.getRandomValues(new Uint8Array(16));
  const byte = (index: number) => values[index] ?? 0;
  values[6] = (byte(6) & 15) | 64;
  values[8] = (byte(8) & 63) | 128;
  const hex = Array.from(values, (n) => n.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
