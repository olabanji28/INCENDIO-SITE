import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { authMiddleware } from "@/lib/auth/middleware";

const startSchema = z.object({
  productId: z.string().trim().min(1).max(40),
  size: z.string().trim().min(1).max(8),
  qty: z.number().int().min(1).max(10),
});

function parsed<T>(schema: { safeParse: (input: unknown) => { success: boolean; data?: T } }, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success || result.data === undefined) throw new Error("Check the details and try again.");
  return result.data;
}

export const paystackStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { paystackMode } = await import("./paystack.server");
  return { mode: paystackMode() };
});

export const startPaystack = createServerFn({ method: "POST" })
  .validator((input: unknown) => parsed(startSchema, input))
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { startCheckout } = await import("./paystack.server");
    return startCheckout(context.userId, data);
  });

export const confirmPaystack = createServerFn({ method: "POST" })
  .validator((input: unknown) => {
    if (!input || typeof input !== "object" || !("reference" in input)) {
      throw new Error("Paystack did not return a reference.");
    }
    const reference = (input as { reference: unknown }).reference;
    if (typeof reference !== "string" || !/^inc_[a-z0-9]+$/i.test(reference)) {
      throw new Error("Paystack did not return a reference.");
    }
    return reference;
  })
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const { confirmCheckout } = await import("./paystack.server");
    return confirmCheckout(context.userId, data);
  });
