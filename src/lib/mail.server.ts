import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getSql } from "@/lib/db";
import { env } from "@/lib/env.server";

const FROM = "Incendio <onboarding@resend.dev>";
const REPLY_TO = "officialincendio1@gmail.com";

function resendKey(): string {
  const fromEnv = env("RESEND_API_KEY");
  if (fromEnv) return fromEnv;
  try {
    const text = readFileSync(join(process.cwd(), ".env"), "utf8");
    const line = text.split("\n").find((row) => row.startsWith("RESEND_API_KEY="));
    return line?.slice("RESEND_API_KEY=".length).trim() ?? "";
  } catch {
    return "";
  }
}

function firstName(name: string): string {
  const word = name.trim().split(/\s+/)[0] ?? "";
  return word || "there";
}

function escapeHtml(value: string): string {
  const amp = String.fromCharCode(38);
  return value
    .replaceAll(amp, amp + "amp;")
    .replaceAll("<", amp + "lt;")
    .replaceAll(">", amp + "gt;")
    .replaceAll('"', amp + "quot;");
}

function welcomeHtml(name: string): string {
  const who = escapeHtml(firstName(name));
  return `<!doctype html>
<html>
  <body style="margin:0;background:#f4ead8;color:#000;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4ead8;">
      <tr>
        <td style="padding:28px 24px 40px;font-family:Arial,Helvetica,sans-serif;">
          <img src="cid:incendio-logo" alt="Incendio" width="180" style="display:block;border:0;" />
          <h1 style="margin:28px 0 12px;font-size:22px;line-height:1.3;font-weight:700;">Hello ${who}, welcome to the family</h1>
          <p style="margin:0;max-width:460px;font-size:16px;line-height:1.5;">With warm hearts, we welcome you to the family. Your journey to fire fits starts here. Welcome to INCENDIO!</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendWelcomeEmail(name: string, to: string): Promise<void> {
  const key = resendKey();
  if (!key) throw new Error("Welcome mail is not configured.");
  const logo = readFileSync(join(process.cwd(), "public/email-logo.png"));
  const who = firstName(name);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: FROM,
      to: [to],
      reply_to: REPLY_TO,
      subject: `Hello ${who}, welcome to the family`,
      html: welcomeHtml(name),
      attachments: [
        {
          filename: "logo.png",
          content: logo.toString("base64"),
          content_id: "incendio-logo",
        },
      ],
    }),
  });
  if (!response.ok) {
    const detail = await response.text();
    let message = detail;
    try {
      const parsed = JSON.parse(detail) as { message?: string };
      if (parsed.message) message = parsed.message;
    } catch {
      /* keep the raw text */
    }
    throw new Error(message || "The welcome mail could not be sent.");
  }
}

export async function deliverWelcome(userId: string): Promise<{ sent: boolean }> {
  const sql = await getSql();
  const rows = await sql<{ name: string; email: string }>`
    select "name" as name, "email" as email from "user" where "id" = ${userId}
  `;
  const user = rows[0];
  if (!user?.email) throw new Error("Your account has no email to write to.");
  const already = await sql<{ user_id: string }>`
    select user_id from welcome_mails where user_id = ${userId}
  `;
  if (already[0]) return { sent: false };
  await sendWelcomeEmail(user.name ?? "", user.email);
  await sql`
    insert into welcome_mails (user_id) values (${userId})
    on conflict (user_id) do nothing
  `;
  return { sent: true };
}
