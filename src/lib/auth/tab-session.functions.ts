import { createServerFn } from "@tanstack/react-start";

/** Drop the browser cookie so only this tab's saved sign-in remains. */
export const keepForThisTab = createServerFn({ method: "POST" }).handler(async () => {
  const { setCookie } = await import("@tanstack/react-start/server");
  const { SESSION_TOKEN_COOKIE } = await import("./server");
  for (const name of [SESSION_TOKEN_COOKIE, "__Host-grok-auth.session_data"]) {
    setCookie(name, "", {
      path: "/",
      maxAge: 0,
      httpOnly: true,
      secure: true,
      sameSite: "lax",
    });
  }
  return { ok: true };
});
