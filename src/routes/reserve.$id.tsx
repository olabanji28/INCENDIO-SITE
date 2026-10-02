import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Footer, Header } from "@/components/header";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { formatNaira, quote } from "@/lib/money";
import { rememberReturn, safeNext } from "@/lib/next-path";
import { getProduct } from "@/lib/shop.functions";
import { paystackStatus, startPaystack } from "@/lib/pay.functions";

type Search = { size: string; qty: number };

export const Route = createFileRoute("/reserve/$id")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const raw = Number(search.qty);
    const qty = Number.isInteger(raw) && raw >= 1 && raw <= 10 ? raw : 1;
    return {
      size: typeof search.size === "string" ? search.size : "",
      qty,
    };
  },
  loaderDeps: ({ search }) => ({ size: search.size }),
  loader: async ({ params }) => {
    const product = await getProduct({ data: params.id });
    if (!product) throw notFound();
    return product;
  },
  component: ReservePage,
});

function ReservePage() {
  const product = Route.useLoaderData();
  const { size, qty: chosen } = Route.useSearch();
  const { user, isPending } = useCurrentUserState();
  const router = useRouter();
  const [qty, setQty] = useState(chosen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"missing" | "test" | "live" | null>(null);

  const sizeOk = product.sizes.includes(size);
  const { total, deposit, balance } = quote(product.priceNgn, product.holdNgn, qty);
  const next = safeNext(`/reserve/${product.id}?size=${encodeURIComponent(size)}&qty=${qty}`);

  useEffect(() => {
    if (isPending || user || !sizeOk) return;
    rememberReturn(next);
    void router.navigate({ to: "/signup", search: { next } });
  }, [isPending, user, sizeOk, next, router]);

  useEffect(() => {
    let stop = false;
    void paystackStatus()
      .then((status) => {
        if (!stop) setMode(status.mode);
      })
      .catch(() => {
        if (!stop) setMode("missing");
      });
    return () => {
      stop = true;
    };
  }, []);

  async function pay() {
    setBusy(true);
    setError(null);
    try {
      const started = await startPaystack({ data: { productId: product.id, size, qty } });
      window.location.assign(started.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Paystack could not open.");
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Header />
      <main className="mx-auto grid max-w-6xl gap-8 px-5 py-8 lg:grid-cols-2">
        <img src={product.image} alt="" className="w-full bg-snow object-contain" />
        <div>
          <h1 className="text-4xl">Checkout</h1>
          {!sizeOk ? (
            <p className="mt-4 text-sm">
              Choose a size first.{" "}
              <Link to="/look/$id" params={{ id: product.id }} className="underline-offset-4 hover:underline">
                Back to {product.name}
              </Link>
            </p>
          ) : !user ? (
            <p className="mt-6 text-sm">Taking you to sign up before checkout.</p>
          ) : (
            <>
              <p className="mt-3 text-sm">
                {product.name}, size {size}.
              </p>
              <div className="mt-6 border border-ink bg-snow px-4 py-4 text-sm leading-relaxed">
                The original price of this tee is {formatNaira(product.priceNgn)} each. You are paying{" "}
                {formatNaira(deposit)} now to secure your spot. When the clothing is ready, you will pay the
                balance of {formatNaira(balance)} before delivery is arranged.
              </div>
              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  className="btn btn-ghost min-w-12 text-lg"
                  onClick={() => setQty((count) => Math.max(1, count - 1))}
                  aria-label="Fewer"
                >
                  −
                </button>
                <span className="min-w-8 text-center text-lg tabular-nums" aria-live="polite">
                  {qty}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost min-w-12 text-lg"
                  onClick={() => setQty((count) => Math.min(10, count + 1))}
                  aria-label="More"
                >
                  +
                </button>
              </div>
              <dl className="mt-6 space-y-2 text-sm">
                <Row label="Original price" value={formatNaira(total)} />
                <Row label="Due now, to secure your spot" value={formatNaira(deposit)} />
                <Row label="Balance when ready" value={formatNaira(balance)} />
              </dl>
              <button type="button" className="btn btn-primary mt-8" disabled={busy} onClick={() => void pay()}>
                {busy ? "Opening Paystack…" : `Pay ${formatNaira(deposit)} with Paystack`}
              </button>
              {mode !== "live" ? (
                <p className="mt-4 text-sm leading-relaxed">
                  Paystack still has this account in test mode, so a real card is not charged. Use test card
                  4084084084084081, any future date, CVV 408, PIN 0000, and OTP 123456.
                </p>
              ) : null}
              {error ? (
                <p role="alert" className="mt-4 text-sm">
                  {error}
                </p>
              ) : null}
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-2">
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}
