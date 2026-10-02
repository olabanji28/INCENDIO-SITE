import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Header } from "@/components/header";
import { authClient, explainAuthError, rememberBearer, rememberSignedIn } from "@/lib/auth/client";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { leaveAfterAuth } from "@/lib/next-path";

export const Route = createFileRoute("/login")({
  validateSearch: (search: Record<string, unknown>) => ({
    next: typeof search.next === "string" ? search.next : "",
  }),
  component: SignInPage,
});

function SignInPage() {
  const { next } = Route.useSearch();
  const { user, isPending } = useCurrentUserState();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isPending || !user) return;
    leaveAfterAuth(next);
  }, [isPending, user, next]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data, error: signInError } = await authClient.signIn.email(
        { email: email.trim(), password, rememberMe: false },
        {
          onSuccess(ctx: { response?: Response }) {
            try {
              rememberBearer(ctx.response?.headers.get("set-auth-token") ?? null);
            } catch {
              /* the session cookie still signs them in */
            }
          },
        },
      );
      if (signInError) throw new Error(explainAuthError(signInError, "sign-in"));
      rememberSignedIn(email, data?.token ?? null);
      leaveAfterAuth(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Header />
      <main className="mx-auto max-w-md px-5 py-10">
        <h1 className="text-3xl">Sign in</h1>
        <form className="mt-6 space-y-3" onSubmit={(event) => void submit(event)}>
          <input
            className="field"
            name="email"
            type="email"
            placeholder="Email"
            aria-label="Email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <input
            className="field"
            name="password"
            type="password"
            placeholder="Password"
            aria-label="Password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          {error ? (
            <p role="alert" className="text-sm">
              {error}
            </p>
          ) : null}
          <button type="submit" className="btn btn-primary w-full" disabled={busy} aria-busy={busy}>
            {busy ? <span className="spinner" aria-hidden="true" /> : null}
            {busy ? "Signing in" : "Sign in"}
          </button>
        </form>
      </main>
    </div>
  );
}
