import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Footer, Header } from "@/components/header";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { confirmPaystack } from "@/lib/pay.functions";

type Search = { reference: string };

export const Route = createFileRoute("/pay/callback")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const reference = typeof search.reference === "string" ? search.reference : "";
    const trxref = typeof search.trxref === "string" ? search.trxref : "";
    return { reference: reference || trxref };
  },
  component: CallbackPage,
});

function CallbackPage() {
  const { reference } = Route.useSearch();
  const { user, isPending } = useCurrentUserState();
  const [orderId, setOrderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isPending || !user || !reference) return;
    let stop = false;
    void confirmPaystack({ data: { reference } })
      .then((result) => {
        if (!stop) setOrderId(result.orderId);
      })
      .catch((err: unknown) => {
        if (!stop) setError(err instanceof Error ? err.message : "The payment could not be confirmed.");
      });
    return () => {
      stop = true;
    };
  }, [isPending, user, reference]);

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Header />
      <main className="mx-auto max-w-xl px-5 py-12">
        <h1 className="text-3xl">Payment</h1>
        {!reference ? (
          <p className="mt-4 text-sm">Paystack did not send a payment reference.</p>
        ) : error ? (
          <p className="mt-4 text-sm" role="alert">
            {error}
          </p>
        ) : orderId ? (
          <>
            <p className="mt-4 text-sm leading-relaxed">
              Paystack confirmed the hold. Your spot is saved. Receipt {orderId}.
            </p>
            <Link to="/account" className="btn btn-primary mt-6">
              Open your account
            </Link>
          </>
        ) : (
          <p className="mt-4 text-sm">Confirming the payment with Paystack…</p>
        )}
      </main>
      <Footer />
    </div>
  );
}
