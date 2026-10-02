import { createServerFn } from "@tanstack/react-start";
import { authMiddleware } from "@/lib/auth/middleware";

export const sendWelcomeMail = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { deliverWelcome } = await import("./mail.server");
    return deliverWelcome(context.userId);
  });
