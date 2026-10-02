import { genericOAuthClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { runPreSignInSignOut, runSignOut } from "../../../scripts/sign-out-plan.mjs";
import { GROK_PROVIDERS } from "./providers";

/**
 * Better Auth client for this React SPA (browser-side).
 *
 * Talks to this app's OWN Better Auth at same-origin `/api/auth/*`. In the live
 * preview the app is an embedded iframe with PARTITIONED cookies, so after a
 * popup sign-in it can't read the session cookie — it authenticates with a
 * bearer token instead (captured from the popup, see `signIn`). The `onRequest`
 * hook attaches that token when present; when deployed (cookie auth) no token
 * is stored, so nothing changes.
 *
 * To sign out call `signOut()` below, NOT `authClient.signOut()`: the raw call
 * leaves the bearer token in place, and `onRequest` keeps re-attaching it, so
 * the visitor stays signed in.
 */
export const authClient = createAuthClient({
  plugins: [genericOAuthClient()],
  fetchOptions: {
    onRequest(ctx) {
      const token = getBearerToken();
      if (token) ctx.headers.set("Authorization", `Bearer ${token}`);
      return ctx;
    },
  },
});

/**
 * True when sign-in UI should be shown — i.e. whenever `VITE_AUTH_ENABLED` is
 * not `"false"`. The shipped template sets it to `"false"`
 * (`.grok/app-env.json`), which selects the dev user (see `use-current-user`);
 * with the key removed, sign-in is real in preview (baked preview client) and
 * when deployed (injected per-app client).
 */
export const authEnabled = import.meta.env.VITE_AUTH_ENABLED !== "false";

/** The upstream providers to render sign-in buttons for. */
export { GROK_PROVIDERS };

const BEARER_KEY = "grok-auth.bearer-token";
const ACCOUNT_EMAIL_KEY = "incendio-account-email";

/** The stored preview bearer token, or null. */
export function getBearerToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(BEARER_KEY);
  } catch {
    return null;
  }
}

function setBearerToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) window.sessionStorage.setItem(BEARER_KEY, token);
    else window.sessionStorage.removeItem(BEARER_KEY);
  } catch {
    /* storage unavailable — ignore */
  }
}

/** Keep the signed-in account for this tab only. Closing the tab clears it. */
export function rememberBearer(token: string | null): void {
  if (!token) return;
  setBearerToken(token);
}

/** Keep this email sign-in for the open tab. Closing the tab clears it. */
export function rememberSignedIn(email: string, token: string | null): void {
  rememberBearer(token);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(ACCOUNT_EMAIL_KEY, email.trim());
  } catch {
    /* storage unavailable */
  }
}

function clearSignedIn(): void {
  setBearerToken(null);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(ACCOUNT_EMAIL_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function explainAuthError(
  error: { message?: string; code?: string; status?: number } | null,
  action: "sign-in" | "sign-up",
): string {
  const code = error?.code ?? "";
  const message = error?.message ?? "";
  if (
    code === "INVALID_EMAIL_OR_PASSWORD" ||
    /invalid email or password/i.test(message) ||
    (action === "sign-in" && error?.status === 401)
  ) {
    return "You have inputted a wrong email or password.";
  }
  if (code.includes("USER_ALREADY_EXISTS") || /already exists/i.test(message)) {
    return "This account already exists.";
  }
  return message || (action === "sign-in" ? "Could not sign in." : "Could not sign up.");
}

/**
 * The sandbox live preview runs this app inside an iframe on a `*.grok-sandbox.com`
 * host, where a full-page redirect to the broker can't work — so sign-in uses a
 * popup there and a normal redirect everywhere else.
 */
function inLivePreview(): boolean {
  return typeof window !== "undefined" && window.location.hostname.endsWith(".grok-sandbox.com");
}

/** Message the popup posts back to the opener once sign-in completes. */
type PopupMessage = { source: "grok-auth-popup"; token: string | null; error?: string };

/**
 * Start sign-in with one upstream provider (`providerId` from `GROK_PROVIDERS`),
 * federating through the Grok auth broker.
 *
 * - **Live preview** (`*.grok-sandbox.com` iframe): opens a POPUP to
 *   `/auth/popup`, served by the template Vite plugin (see `vite.config.ts` +
 *   `popup.server.ts`) — 302s to the broker/upstream login (no app chrome) and,
 *   on return, posts the session bearer token back. We store it and refresh the
 *   session; no top-level navigation of the iframe to the broker.
 * - **Deployed** (and local non-iframe): a normal full-page redirect into the broker.
 *
 * Either way it clears any existing local session FIRST so switching providers
 * actually switches identity.
 */
export async function signIn(
  providerId: string,
  opts: { callbackURL?: string; errorCallbackURL?: string } = {},
): Promise<void> {
  const callbackURL = opts.callbackURL ?? "/";
  const errorCallbackURL = opts.errorCallbackURL ?? "/";

  // Open the popup SYNCHRONOUSLY on the user gesture — before any await
  // (including signOut). Awaiting first drops user-gesture privilege in some
  // browsers when the opener is a cross-origin live-preview iframe.
  const popup = inLivePreview() ? openSignInPopup(providerId) : null;

  // Clear any prior session so switching providers actually switches identity.
  await runPreSignInSignOut({
    livePreview: inLivePreview(),
    hasBearer: Boolean(getBearerToken()),
    requestSignOut: () => authClient.signOut(),
    clearToken: () => clearSignedIn(),
  });

  if (popup) {
    const token = await waitForPopup(popup);
    if (token) setBearerToken(token);
    try {
      // Refresh the client session store with the bearer attached (onRequest).
      await authClient.getSession();
    } catch {
      /* session store will recover on next useSession fetch */
    }
    return;
  }

  await authClient.signIn.oauth2({
    providerId,
    callbackURL,
    errorCallbackURL,
  });
}

function openSignInPopup(providerId: string): Window | null {
  const url = `/auth/popup?providerId=${encodeURIComponent(providerId)}`;
  return window.open(url, "grok-auth", "popup,width=480,height=720");
}

/**
 * Wait for the popup's completion page to postMessage the session bearer (or
 * for the popup to close). The completion page's postMessage wins over a racing
 * `popup.closed`.
 */
function waitForPopup(popup: Window): Promise<string | null> {
  return new Promise((resolve) => {
    let closeTimer: number | undefined;
    function settle(token: string | null) {
      cleanup();
      resolve(token);
    }
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin) return;
      const data = event.data as PopupMessage | undefined;
      if (!data || data.source !== "grok-auth-popup") return;
      settle(data.error ? null : data.token);
    }
    const pollTimer = window.setInterval(() => {
      if (!popup.closed) return;
      window.clearInterval(pollTimer);
      closeTimer = window.setTimeout(() => settle(null), 400);
    }, 300);
    function cleanup() {
      window.clearInterval(pollTimer);
      if (closeTimer !== undefined) window.clearTimeout(closeTimer);
      window.removeEventListener("message", onMessage);
    }
    window.addEventListener("message", onMessage);
  });
}

/**
 * Sign out of THIS app's local session, clear the preview token, then redirect.
 *
 * Use this, never `authClient.signOut()` — see the note on `authClient`.
 * Sequencing lives in `scripts/sign-out-plan.mjs` so it can be unit-tested.
 *
 * **Rejects when deployed if the server never confirms.** There the session is
 * an HttpOnly cookie only the server can clear, so redirecting anyway would
 * report a sign-out that did not happen. `<UserButton />` handles that for you;
 * a hand-rolled control must catch it and let the visitor retry. In the live
 * preview the local clear is sufficient, so it always resolves.
 */
export async function signOut(redirectTo = "/"): Promise<void> {
  await runSignOut({
    livePreview: inLivePreview(),
    hasBearer: Boolean(getBearerToken()),
    requestSignOut: async () => {
      const { error } = await authClient.signOut();
      if (error) throw new Error(error.message ?? "Sign-out failed");
    },
    clearToken: () => clearSignedIn(),
    redirect: () => {
      window.location.href = redirectTo;
    },
  });
}
