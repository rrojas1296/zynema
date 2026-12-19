export function usesWebSession(url: string | null) {
  return url === window.location.origin && window.isSecureContext;
}

// A refresh rotates the cookie shared by every tab. Serialize cookie changes across tabs.
export function withWebSessionLock<T>(operation: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request("zynema.web-session", operation) : operation();
}
