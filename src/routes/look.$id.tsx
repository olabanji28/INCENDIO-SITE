import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { Footer, Header } from "@/components/header";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { formatNaira, quote } from "@/lib/money";
import { rememberReturn } from "@/lib/next-path";
import { getProduct } from "@/lib/shop.functions";

export const Route = createFileRoute("/look/$id")({
  loader: async ({ params }) => {
    const product = await getProduct({ data: params.id });
    if (!product) throw notFound();
    return product;
  },
  component: LookPage,
});

function LookPage() {
  const product = Route.useLoaderData();
  const { user } = useCurrentUserState();
  const router = useRouter();
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const { total, deposit, balance } = quote(product.priceNgn, product.holdNgn, qty);
  const open = product.status === "preorder";

  function checkout() {
    if (!size) return;
    const next = `/reserve/${product.id}?size=${encodeURIComponent(size)}&qty=${qty}`;
    if (!user) {
      rememberReturn(next);
      void router.navigate({ to: "/signup", search: { next } });
      return;
    }
    void router.navigate({ to: "/reserve/$id", params: { id: product.id }, search: { size, qty } });
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Header />
      <main className="mx-auto grid max-w-6xl gap-8 px-5 py-8 lg:grid-cols-2 lg:py-12">
        <img src={product.image} alt={product.name} className="w-full bg-snow object-contain" />
        <div className="lg:py-4">
          <p className="text-sm">{product.fabric}</p>
          <h1 className="mt-2 text-4xl">{product.name}</h1>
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
          <p className="mt-4 max-w-md text-base leading-relaxed">{product.story}</p>
          <div className="mt-6 border border-ink bg-snow px-4 py-4 text-sm leading-relaxed">
            The original price of this tee is {formatNaira(total)}. You pay {formatNaira(deposit)} now to
            secure your spot. When the clothing is ready, you pay the balance of {formatNaira(balance)} before
            delivery is arranged.
          </div>
          {open ? (
            <>
              <label className="mt-8 block text-sm" htmlFor="size">
                Size
                <select
                  id="size"
                  className="size-pick"
                  value={size ?? ""}
                  onChange={(event) => setSize(event.target.value || null)}
                >
                  <option value="">Choose a size</option>
                  {product.sizes.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="btn btn-primary mt-4" disabled={!size} onClick={checkout}>
                Checkout
              </button>
              {user ? null : (
                <Link
                  to="/signup"
                  search={{ next: `/look/${product.id}` }}
                  className="btn btn-ghost mt-3"
                  onClick={() => rememberReturn(`/look/${product.id}`)}
                >
                  Sign up
                </Link>
              )}
            </>
          ) : (
            <p className="mt-8 border border-line bg-cream px-4 py-4 text-sm">
              This piece has been released. If you hold one, the balance letter is in your account.
            </p>
          )}
          <p className="mt-6">
            <Link to="/shop" className="text-sm underline-offset-4 hover:underline">
              Back to shop
            </Link>
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
