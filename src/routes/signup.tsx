import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Header } from "@/components/header";
import { authClient, explainAuthError, rememberBearer, rememberSignedIn } from "@/lib/auth/client";
import { leaveAfterAuth } from "@/lib/next-path";

export const Route = createFileRoute("/signup")({
  validateSearch: (search: Record<string, unknown>) => ({
    next: typeof search.next === "string" ? search.next : "",
  }),
  component: SignUpPage,
});

function SignUpPage() {
  const { next } = Route.useSearch();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const { data, error: signUpError } = await authClient.signUp.email(
        { name: name.trim(), email: email.trim(), password },
        {
          onSuccess(ctx: { response: Response }) {
            rememberBearer(ctx.response.headers.get("set-auth-token"));
          },
        },
      );
      if (signUpError) throw new Error(explainAuthError(signUpError, "sign-up"));
      rememberSignedIn(email, data?.token ?? null);
      leaveAfterAuth(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign up.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Header />
      <main className="mx-auto max-w-md px-5 py-10">
        <h1 className="text-3xl">Create an account</h1>
        <form className="mt-6 space-y-3" onSubmit={(event) => void submit(event)}>
          <input
            className="field"
            name="name"
            placeholder="Name"
            aria-label="Name"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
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
            autoComplete="new-password"
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <input
            className="field"
            name="confirm"
            type="password"
            placeholder="Confirm password"
            aria-label="Confirm password"
            autoComplete="new-password"
            minLength={8}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            required
          />
          {error ? (
            <p role="alert" className="text-sm">
              {error}
            </p>
          ) : null}
          <button type="submit" className="btn btn-primary w-full" disabled={busy}>
            {busy ? "One moment…" : "Sign up"}
          </button>
        </form>
        <p className="mt-4 text-center text-sm">
          Already a member?{" "}
          <Link to="/login" search={{ next }} className="underline underline-offset-4">
            Sign in
          </Link>
          .
        </p>
      </main>
    </div>
  );
}
