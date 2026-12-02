const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function extractHostname(hostHeader: string | null): string {
  if (!hostHeader) return "";
  const trimmed = hostHeader.trim().toLowerCase();
  if (!trimmed) return "";
  if (trimmed.startsWith("[")) {
    const end = trimmed.indexOf("]");
    return end === -1 ? trimmed : trimmed.slice(0, end + 1);
  }
  return trimmed.split(":")[0] ?? "";
}

export function isLocalHostname(hostname: string): boolean {
  return LOCAL_HOSTS.has(hostname.trim().toLowerCase());
}

/**
 * Strict server-side guard for development-only quick login.
 * Requires BOTH NODE_ENV === "development" AND a localhost request host.
 */
export function isDevAuthAllowedServer(reqHeaders: Headers): boolean {
  if (process.env.NODE_ENV !== "development") {
    return false;
  }
  const forwardedHost = reqHeaders.get("x-forwarded-host");
  const host = reqHeaders.get("host");
  if (forwardedHost && !isLocalHostname(extractHostname(forwardedHost))) {
    return false;
  }
  return isLocalHostname(extractHostname(host));
}
