import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { getRequest } from "@tanstack/react-start/server";
import { getSql } from "@/lib/db";
import { env } from "@/lib/env.server";
import { quote } from "@/lib/money";
import { fetchProduct, reservePiece } from "@/lib/shop.server";

export type PaystackMode = "missing" | "test" | "live";

function paystackKey(): string {
  const fromEnv = env("PAYSTACK_SECRET_KEY");
  if (fromEnv) return fromEnv;
  try {
    const text = readFileSync(join(process.cwd(), ".env"), "utf8");
    const line = text.split("\n").find((row) => row.startsWith("PAYSTACK_SECRET_KEY="));
    return line?.slice("PAYSTACK_SECRET_KEY=".length).trim().replace(/^["']|["']$/g, "") ?? "";
  } catch {
    return "";
  }
}

export function paystackMode(): PaystackMode {
  const key = paystackKey();
  if (!key) return "missing";
  return key.startsWith("sk_live_") ? "live" : "test";
}

function publicOrigin(): string {
  const request = getRequest();
  if (!request) throw new Error("Checkout could not read this site's address.");
  const forwarded = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (forwarded) return `${proto}://${forwarded}`;
  return new URL(request.url).origin;
}

async function paystack<T>(path: string, init?: RequestInit): Promise<T> {
  const key = paystackKey();
  if (!key) {
    throw new Error(
      "Paystack is still in test mode, and the test secret key is not on the site yet.",
    );
  }
  const response = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "User-Agent": "Incendio/1.0",
      Accept: "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const text = await response.text();
  let body: { status?: boolean; message?: string; data?: T } = {};
  try {
    body = JSON.parse(text) as { status?: boolean; message?: string; data?: T };
  } catch {
    body = { message: text };
  }
  if (!response.ok || body.status === false || body.data === undefined) {
    throw new Error(body.message || "Paystack could not start this payment.");
  }
  return body.data;
}

export async function startCheckout(
  userId: string,
  input: { productId: string; size: string; qty: number },
): Promise<{ url: string; mode: PaystackMode }> {
  const product = await fetchProduct(input.productId);
  if (!product) throw new Error("That piece is not in the shop.");
  if (product.status !== "preorder") throw new Error("Pre-order for this piece has closed.");
  if (!product.sizes.includes(input.size)) throw new Error("Choose a size first.");
  const { deposit } = quote(product.priceNgn, product.holdNgn, input.qty);
  const amountKobo = deposit * 100;
  const sql = await getSql();
  const users = await sql<{ email: string }>`
    select "email" as email from "user" where "id" = ${userId}
  `;
  const email = users[0]?.email;
  if (!email) throw new Error("Your account has no email for Paystack.");
  const reference = `inc_${randomUUID().replaceAll("-", "").slice(0, 20)}`;
  await sql`
    insert into payments (reference, user_id, product_id, size, qty, amount_kobo, status)
    values (
      ${reference},
      ${userId},
      ${product.id},
      ${input.size},
      ${input.qty},
      ${amountKobo},
      'pending'
    )
  `;
  const data = await paystack<{ authorization_url: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email,
      amount: amountKobo,
      currency: "NGN",
      reference,
      callback_url: `${publicOrigin()}/pay/callback`,
      metadata: {
        userId,
        productId: product.id,
        size: input.size,
        qty: input.qty,
      },
    }),
  });
  if (!data.authorization_url) throw new Error("Paystack did not open a checkout page.");
  return { url: data.authorization_url, mode: paystackMode() };
}

type Verified = {
  status: string;
  amount: number;
  currency: string;
  reference: string;
};

export async function confirmCheckout(userId: string, reference: string): Promise<{ orderId: string }> {
  const sql = await getSql();
  const rows = await sql<{
    user_id: string;
    product_id: string;
    size: string;
    qty: number;
    amount_kobo: number;
    order_id: string | null;
  }>`
    select user_id, product_id, size, qty, amount_kobo, order_id
    from payments
    where reference = ${reference}
  `;
  const payment = rows[0];
  if (!payment || payment.user_id !== userId) {
    throw new Error("This payment does not belong to your account.");
  }
  if (payment.order_id) return { orderId: payment.order_id };
  const verified = await paystack<Verified>(`/transaction/verify/${encodeURIComponent(reference)}`);
  if (verified.status !== "success") throw new Error("Paystack has not confirmed this payment.");
  if (verified.currency !== "NGN" || verified.amount !== payment.amount_kobo) {
    throw new Error("The amount paid does not match the hold.");
  }
  let orderId: string;
  try {
    const reserved = await reservePiece(userId, {
      productId: payment.product_id,
      size: payment.size,
      qty: payment.qty,
    });
    orderId = reserved.orderId;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (!message.includes("already hold")) throw error;
    const existing = await sql<{ id: string }>`
      select id from orders
      where user_id = ${userId}
        and product_id = ${payment.product_id}
        and size = ${payment.size}
        and status <> 'fulfilled'
      order by created_at desc
      limit 1
    `;
    const found = existing[0]?.id;
    if (!found) throw error;
    orderId = found;
  }
  await sql`
    update payments
    set status = 'paid', order_id = ${orderId}
    where reference = ${reference}
  `;
  return { orderId };
}
