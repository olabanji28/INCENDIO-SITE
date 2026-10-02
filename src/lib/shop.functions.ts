import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

const reserveSchema = z.object({
  productId: z.string().trim().min(1).max(40),
  size: z.string().trim().min(1).max(8),
  qty: z.number().int().min(1).max(10),
});

const completeSchema = z.object({
  orderId: z.string().trim().min(4).max(20),
  deliveryName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(20),
  address: z.string().trim().min(8).max(200),
  city: z.string().trim().min(2).max(60),
  note: z.string().trim().max(240).optional().default(""),
});

const atelierSchema = z.object({
  pin: z.string().trim().min(1).max(40),
});

const releaseSchema = atelierSchema.extend({
  productId: z.string().trim().min(1).max(40),
});

function parsed<T>(schema: { safeParse: (input: unknown) => { success: boolean; data?: T } }, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success || result.data === undefined) {
    throw new Error("Check the details and try again.");
  }
  return result.data;
}

export const listProducts = createServerFn({ method: "GET" }).handler(async () => {
  const { fetchProducts } = await import("./shop.server");
  return fetchProducts();
});

export const getProduct = createServerFn({ method: "GET" })
  .validator((id: unknown) => {
    if (typeof id !== "string" || !id.trim()) throw new Error("Missing piece.");
    return id.trim();
  })
  .handler(async ({ data }) => {
    const { fetchProduct } = await import("./shop.server");
    return fetchProduct(data);
  });

export const loadAccount = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { fetchAccount } = await import("./shop.server");
    return fetchAccount(context.userId);
  });

export const placePreorder = createServerFn({ method: "POST" })
  .validator((input: unknown) => parsed(reserveSchema, input))
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { reservePiece } = await import("./shop.server");
    return reservePiece(context.userId, data);
  });

export const settleBalance = createServerFn({ method: "POST" })
  .validator((input: unknown) => parsed(completeSchema, input))
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { completePurchase } = await import("./shop.server");
    return completePurchase(context.userId, data);
  });

export const openAtelier = createServerFn({ method: "POST" })
  .validator((input: unknown) => parsed(atelierSchema, input))
  .middleware([authMiddleware])
  .handler(async ({ data }) => {
    const { fetchAtelier } = await import("./shop.server");
    return fetchAtelier(data.pin);
  });

export const releaseLook = createServerFn({ method: "POST" })
  .validator((input: unknown) => parsed(releaseSchema, input))
  .middleware([authMiddleware])
  .handler(async ({ data }) => {
    const { releasePiece } = await import("./shop.server");
    return releasePiece(data.pin, data.productId);
  });
