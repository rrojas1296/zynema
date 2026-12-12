// HTTP is opt-in for literal local hosts only. Never change ATS/Android global policy here.
export function isLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host === "[::1]"
  )
    return true;
  if (/^\[(?:f[cd][\da-f]{2}:|fe[89ab][\da-f]:)/i.test(host)) return true;
  const parts = host.split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255))
    return false;
  const [a, b] = parts.map(Number);
  return (
    a === 127 ||
    a === 10 ||
    (a === 192 && b === 168) ||
    (a === 172 && b !== undefined && b >= 16 && b <= 31) ||
    (a === 169 && b === 254)
  );
}

export function normalizeServerUrl(raw: string, allowLocalHttp = false): string {
  const value = raw.trim();
  if (!value || value.length > 2048 || /[\s\\?#]/u.test(value)) throw new Error("INVALID_URL");
  const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new Error("INVALID_URL");
  }
  // Check the authority too: URL.username is empty for the otherwise misleading https://@host.
  const authority = candidate.split("://")[1]?.split("/")[0] ?? "";
  if (
    !authority ||
    authority.includes("@") ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !["/", "/api", "/api/"].includes(url.pathname) ||
    !url.hostname
  )
    throw new Error("INVALID_URL");
  if (url.protocol === "http:") {
    if (!isLocalHost(url.hostname)) throw new Error("HTTPS_REQUIRED");
    if (!allowLocalHttp) throw new Error("LOCAL_HTTP_CONSENT_REQUIRED");
  } else if (url.protocol !== "https:") throw new Error("HTTPS_REQUIRED");
  return url.origin;
}
