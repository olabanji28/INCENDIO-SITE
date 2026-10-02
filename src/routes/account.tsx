import { createFileRoute, Link } from "@tanstack/react-router";
import { format } from "date-fns";
import { useEffect, useState, type FormEvent } from "react";
import { Footer, Header } from "@/components/header";
import { LetterCard } from "@/components/letter-card";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { formatNaira } from "@/lib/money";
import { loadAccount, settleBalance } from "@/lib/shop.functions";
import type { AccountDesk, HouseOrder, Letter } from "@/lib/shop-types";

export const Route = createFileRoute("/account")({
  component: AccountPage,
});

const STATUS_LABEL: Record<HouseOrder["status"], string> = {
  reserved: "Deposit held",
  balance_due: "Balance due",
  fulfilled: "Delivery arranged",
};

function AccountPage() {
  const { user, isPending } = useCurrentUserState();
  const [desk, setDesk] = useState<AccountDesk | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fresh, setFresh] = useState<Letter | null>(null);

  useEffect(() => {
    if (!user) return;
    let live = true;
    loadAccount()
      .then((next) => {
        if (live) setDesk(next);
      })
      .catch((err: unknown) => {
        if (live) setError(err instanceof Error ? err.message : "Could not open your account.");
      });
    return () => {
      live = false;
    };
  }, [user]);

  if (isPending) {
    return (
      <div className="min-h-screen bg-paper">
        <Header />
        <main className="mx-auto max-w-3xl px-5 py-16">
          <div className="h-10 w-48 animate-pulse bg-line" />
        </main>
      </div>
    );
  }
  if (!user) return <RedirectToSignIn />;

  return (
    <div className="min-h-screen bg-paper">
      <Header />
      <main className="mx-auto max-w-3xl px-5 py-10">
        <p className="text-xs tracking-widest text-ember uppercase">Your account</p>
        <h1 className="mt-2 text-5xl">{user.displayName ?? "Holder"}</h1>
        <p className="mt-2 text-sm text-muted">{user.primaryEmail}</p>

        {error ? (
          <p role="alert" className="mt-6 text-sm text-ember-deep">
            {error}
          </p>
        ) : null}
        {fresh ? (
          <div className="mt-8">
            <LetterCard letter={fresh} />
          </div>
        ) : null}

        <h2 className="mt-12 text-3xl">Holds</h2>
        {!desk ? (
          <div className="mt-4 h-28 animate-pulse bg-line" />
        ) : desk.orders.length === 0 ? (
          <p className="mt-4 text-sm text-muted">
            Nothing reserved yet.{" "}
            <Link to="/" className="text-ink underline-offset-4 hover:underline">
              See the capsule
            </Link>
          </p>
        ) : (
          <ul className="mt-4 space-y-6">
            {desk.orders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                onSettled={(letter) => {
                  setFresh(letter);
                  setDesk((current) =>
                    current
                      ? {
                          ...current,
                          orders: current.orders.map((item) =>
                            item.id === order.id ? { ...item, status: "fulfilled" } : item,
                          ),
                          letters: [letter, ...current.letters],
                        }
                      : current,
                  );
                }}
              />
            ))}
          </ul>
        )}

        <h2 className="mt-14 text-3xl">Post from Incendio</h2>
        {!desk ? (
          <div className="mt-4 h-28 animate-pulse bg-line" />
        ) : desk.letters.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Letters appear here the moment a receipt or a ready notice is written.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {desk.letters.map((letter) => (
              <li key={letter.id}>
                <LetterCard letter={letter} />
              </li>
            ))}
          </ul>
        )}
      </main>
      <Footer />
    </div>
  );
}

function OrderCard({ order, onSettled }: { order: HouseOrder; onSettled: (letter: Letter) => void }) {
  const when = format(new Date(order.createdAt), "d MMM yyyy");
  return (
    <li className="border border-line bg-cream">
      <div className="grid gap-4 p-4 sm:grid-cols-[7rem_1fr] sm:p-5">
        <img src={order.image} alt="" className="frame-portrait w-full object-cover sm:w-28" />
        <div>
          <p className="text-xs text-ember">{STATUS_LABEL[order.status]}</p>
          <h3 className="mt-1 text-2xl">{order.productName}</h3>
          <p className="mt-1 text-sm text-muted">
            Size {order.size} · Qty {order.qty} · {order.id} · {when}
          </p>
          <p className="mt-3 text-sm tabular-nums">
            Deposit {formatNaira(order.depositNgn)} · Balance {formatNaira(order.balanceNgn)}
          </p>
          {order.status === "fulfilled" && order.deliveryCity ? (
            <p className="mt-2 text-sm text-muted">
              Sending to {order.deliveryAddress}, {order.deliveryCity}
            </p>
          ) : null}
        </div>
      </div>
      {order.status === "balance_due" ? <SettleForm order={order} onSettled={onSettled} /> : null}
    </li>
  );
}

function SettleForm({ order, onSettled }: { order: HouseOrder; onSettled: (letter: Letter) => void }) {
  const [deliveryName, setDeliveryName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Lagos");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const letter = await settleBalance({
        data: { orderId: order.id, deliveryName, phone, address, city, note },
      });
      onSettled(letter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete the purchase.");
      setBusy(false);
    }
  }

  return (
    <form className="space-y-3 border-t border-line px-4 py-5 sm:px-5" onSubmit={(event) => void submit(event)}>
      <p className="text-sm">
        Pay the remaining {formatNaira(order.balanceNgn)} and tell us where it should go.
      </p>
      <label className="block text-sm">
        Name for delivery
        <input className="field mt-1" value={deliveryName} onChange={(event) => setDeliveryName(event.target.value)} required />
      </label>
      <label className="block text-sm">
        Phone
        <input className="field mt-1" value={phone} onChange={(event) => setPhone(event.target.value)} required />
      </label>
      <label className="block text-sm">
        Address
        <input className="field mt-1" value={address} onChange={(event) => setAddress(event.target.value)} required />
      </label>
      <label className="block text-sm">
        City
        <input className="field mt-1" value={city} onChange={(event) => setCity(event.target.value)} required />
      </label>
      <label className="block text-sm">
        Note for the rider
        <input className="field mt-1" value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      {error ? (
        <p role="alert" className="text-sm text-ember-deep">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-ember" disabled={busy}>
        {busy ? "Writing the letter…" : `Pay balance ${formatNaira(order.balanceNgn)}`}
      </button>
    </form>
  );
}
