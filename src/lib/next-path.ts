const RETURN_KEY = "incendio-after-auth";

export function safeNext(value: unknown, fallback = "/account"): string {
  if (typeof value !== "string" || !value.trim()) return fallback;
  let path = value.trim();
  try {
    path = decodeURIComponent(path);
  } catch {
    return fallback;
  }
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return fallback;
  const bare = path.split("?")[0]?.split("#")[0] ?? path;
  if (bare === "/signup" || bare === "/login") return fallback;
  return path;
}

/** Remember the page to open after sign-up or sign-in. */
export function rememberReturn(path: string): void {
  if (typeof window === "undefined") return;
  const safe = safeNext(path, "");
  if (!safe) return;
  try {
    window.sessionStorage.setItem(RETURN_KEY, safe);
  } catch {
    /* storage unavailable */
  }
}

export function peekReturn(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(RETURN_KEY) ?? "";
  } catch {
    return "";
  }
}

/** Page to open after auth. The URL wins, unless it is the old account fallback. */
export function destinationAfterAuth(fromSearch: string): string {
  const fromUrl = safeNext(fromSearch, "");
  const stored = safeNext(peekReturn(), "");
  if (fromUrl && fromUrl !== "/account") return fromUrl;
  if (stored) return stored;
  return fromUrl || "/";
}

/** Leave the sign-in or sign-up page for the page the visitor came from. */
export function leaveAfterAuth(fromSearch: string): void {
  if (typeof window === "undefined") return;
  const fromUrl = new URLSearchParams(window.location.search).get("next") || fromSearch;
  window.location.replace(destinationAfterAuth(fromUrl));
}
