import { createFileRoute, Link } from "@tanstack/react-router";
import { Footer, Header } from "@/components/header";
import { formatNaira } from "@/lib/money";
import { listProducts } from "@/lib/shop.functions";

export const Route = createFileRoute("/shop")({
  loader: () => listProducts(),
  component: ShopPage,
});

function ShopPage() {
  const products = Route.useLoaderData();

  return (
    <div className="home-page">
      <Header />
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-5">
        <h1 className="text-3xl sm:text-4xl">Shop</h1>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-8">
          {products.map((product) => (
            <div key={product.id}>
              <Link to="/look/$id" params={{ id: product.id }} className="block">
                <img src={product.image} alt={product.name} className="w-full bg-snow object-contain" />
                <div className="mt-3 flex items-start justify-between gap-2">
                  <h2 className="text-sm sm:text-xl">{product.name}</h2>
                  <span className="shrink-0 text-sm sm:text-xl">{formatNaira(product.holdNgn)}</span>
                </div>
              </Link>
              <Link to="/look/$id" params={{ id: product.id }} className="btn btn-primary mt-3 w-full text-center">
                Add to cart
              </Link>
            </div>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
