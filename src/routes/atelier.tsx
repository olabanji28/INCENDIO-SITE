import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Header } from "@/components/header";
import { formatNaira } from "@/lib/money";
import { openAtelier, releaseLook } from "@/lib/shop.functions";
import type { AtelierDesk } from "@/lib/shop-types";

export const Route = createFileRoute("/atelier")({
  validateSearch: (search: Record<string, unknown>) => ({
    pin: typeof search.pin === "string" ? search.pin : "",
  }),
  component: AtelierPage,
});

function AtelierPage() {
  const { pin: pinFromUrl } = Route.useSearch();
  const [pin, setPin] = useState(pinFromUrl);
  const [desk, setDesk] = useState<AtelierDesk | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!pinFromUrl) return;
    let cancelled = false;
    setBusy(true);
    setError(null);
    setDesk(null);
    openAtelier({ data: { pin: pinFromUrl } })
      .then((next) => {
        if (!cancelled) setDesk(next);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setDesk(null);
        setError(err instanceof Error ? err.message : "The desk stayed shut.");
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pinFromUrl]);

  async function release(productId: string) {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const result = await releaseLook({ data: { pin: pinFromUrl || pin, productId } });
      setDesk(await openAtelier({ data: { pin: pinFromUrl || pin } }));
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

  return (
    <div className="min-h-screen bg-night text-paper">
      <Header night />
      <main className="mx-auto max-w-5xl px-5 py-10">
        <p className="text-xs tracking-widest text-ember uppercase">Atelier desk</p>
        <h1 className="mt-2 text-5xl text-paper">The desk.</h1>
        <p className="mt-3 max-w-xl text-sm text-paper/70">
          See who created an account, who paid a deposit, and release a piece when it is ready.
        </p>

        <form className="mt-8 flex max-w-md flex-col gap-3 sm:flex-row" method="get" action="/atelier">
          <label className="block flex-1 text-sm">
            House code
            <input
              className="field mt-1 text-ink"
              type="password"
              name="pin"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              required
            />
          </label>
          <button type="submit" className="btn btn-ember sm:self-end" disabled={busy}>
            {busy ? "Opening…" : "Open desk"}
          </button>
        </form>
        {error ? (
          <p role="alert" className="mt-4 bg-paper px-3 py-2 text-sm text-ink">
            {error}
          </p>
        ) : null}
        {note ? <p className="mt-4 text-sm text-paper">{note}</p> : null}

        {desk ? (
          <>
            <h2 className="mt-10 text-3xl text-paper">Signed up</h2>
            {(desk.members ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-paper/70">No accounts yet.</p>
            ) : (
              <ul className="mt-4 space-y-3">
                {(desk.members ?? []).map((member) => (
                  <li key={member.id} className="border border-paper/15 px-4 py-3 text-sm">
                    <p className="text-paper">
                      {member.name} · {member.email}
                    </p>
                    <p className="text-paper/70">
                      Joined {member.createdAt} · {member.orders} {member.orders === 1 ? "order" : "orders"}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <h2 className="mt-12 text-3xl text-paper">Orders</h2>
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
            <ul className="mt-12 divide-y divide-paper/15 border-y border-paper/15">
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
          </>
        ) : null}
      </main>
    </div>
  );
}
