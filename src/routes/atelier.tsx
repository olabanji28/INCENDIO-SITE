import { createFileRoute } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Header } from "@/components/header";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { formatNaira } from "@/lib/money";
import { openAtelier, releaseLook } from "@/lib/shop.functions";
import type { AtelierDesk } from "@/lib/shop-types";

export const Route = createFileRoute("/atelier")({
  component: AtelierPage,
});

function AtelierPage() {
  const { user, isPending } = useCurrentUserState();
  const [pin, setPin] = useState("");
  const [desk, setDesk] = useState<AtelierDesk | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  async function unlock(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setDesk(await openAtelier({ data: { pin } }));
    } catch (err) {
      setDesk(null);
      setError(err instanceof Error ? err.message : "The desk stayed shut.");
    } finally {
      setBusy(false);
    }
  }

  async function release(productId: string) {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const result = await releaseLook({ data: { pin, productId } });
      setDesk(await openAtelier({ data: { pin } }));
      setConfirmId(null);
      setNote(
        result.written === 0
          ? "Released. No open holds were waiting."
          : `Released. ${result.written} ready ${result.written === 1 ? "letter was" : "letters were"} written.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not release the piece.");
    } finally {
      setBusy(false);
    }
  }

  if (isPending) {
    return (
      <div className="min-h-screen bg-paper">
        <Header />
      </div>
    );
  }
  if (!user) return <RedirectToSignIn to="/login" />;

  return (
    <div className="min-h-screen bg-night text-paper">
      <Header night />
      <main className="mx-auto max-w-5xl px-5 py-10">
        <p className="text-xs tracking-widest text-ember uppercase">Atelier desk</p>
        <h1 className="mt-2 text-5xl text-paper">Release the cloth.</h1>
        <p className="mt-3 max-w-xl text-sm text-paper/70">
          When a piece is finished, release it here. Incendio writes to every holder: come back, pay the
          balance, and arrange delivery.
        </p>

        <form className="mt-8 flex max-w-md flex-col gap-3 sm:flex-row" onSubmit={(event) => void unlock(event)}>
          <label className="block flex-1 text-sm">
            House code
            <input
              className="field mt-1 text-ink"
              type="password"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              autoComplete="off"
              required
            />
          </label>
          <button type="submit" className="btn btn-ember sm:self-end" disabled={busy}>
            {busy ? "Opening…" : "Open desk"}
          </button>
        </form>
        {error ? (
          <p role="alert" className="mt-4 text-sm text-ember">
            {error}
          </p>
        ) : null}
        {note ? <p className="mt-4 text-sm text-paper">{note}</p> : null}

        {desk ? (
          <>
            <ul className="mt-10 divide-y divide-paper/15 border-y border-paper/15">
              {desk.looks.map((look) => (
                <li key={look.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-2xl text-paper">{look.name}</p>
                    <p className="text-sm text-paper/70">
                      {look.status === "ready" ? "Released" : "Still in pre-order"} · {look.holds}{" "}
                      {look.holds === 1 ? "hold" : "holds"}
                    </p>
                  </div>
                  {look.status === "ready" ? (
                    <p className="text-sm text-paper/70">Letters already sent</p>
                  ) : confirmId === look.id ? (
                    <div className="flex gap-2">
                      <button type="button" className="btn btn-ember" disabled={busy} onClick={() => void release(look.id)}>
                        Write to holders
                      </button>
                      <button type="button" className="btn btn-ghost text-paper" onClick={() => setConfirmId(null)}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="btn btn-ghost text-paper" onClick={() => setConfirmId(look.id)}>
                      Mark ready
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <h2 className="mt-12 text-3xl text-paper">Holds</h2>
            {desk.holds.length === 0 ? (
              <p className="mt-3 text-sm text-paper/70">No pre-orders yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {desk.holds.map((hold) => (
                  <li key={hold.id} className="border border-paper/15 px-4 py-3 text-sm">
                    <p className="text-paper">
                      {hold.name} · {hold.email}
                    </p>
                    <p className="text-paper/70">
                      {hold.productName} · {hold.size} · {hold.status.replaceAll("_", " ")} · deposit{" "}
                      {formatNaira(hold.depositNgn)} · balance {formatNaira(hold.balanceNgn)}
                    </p>
                    {hold.address ? (
                      <p className="text-paper/70">
                        {hold.address}, {hold.city} · {hold.phone}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
}
