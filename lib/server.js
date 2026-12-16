// Server-only helpers for the waiting list: never import from a "use client" file.
import { createClient } from "@supabase/supabase-js";
import nodemailer from "nodemailer";

export const SITE_URL = process.env.SITE_URL || "https://cat-adoption-petsmart.vercel.app";
export const WAITLIST_SLUGS = ["kittens", "cats", "puppies", "dogs"];

export function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://hrovdsymdsymhjqjwqzg.supabase.co";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(url, key, { auth: { persistSession: false } });
}

let transport;
export async function sendMail({ to, subject, html, text, headers }) {
  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("GMAIL_USER / GMAIL_APP_PASSWORD are not set");
  transport ||= nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass } });
  return transport.sendMail({ from: `"Foster to Forever" <${user}>`, to, subject, html, text, headers });
}

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Same black-and-white card as the login emails.
export function emailShell({ preheader, body, footer }) {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"></head>
<body style="margin:0;padding:0;background:#f5f5f5;font-family:Inter,'Helvetica Neue',Helvetica,Arial,sans-serif;color:rgba(0,0,0,0.87);">
<div style="display:none;max-height:0;overflow:hidden;">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f5f5f5;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;background:#ffffff;border-radius:12px;box-shadow:0 0 0.5px rgba(0,0,0,0.14),0 1px 1px rgba(0,0,0,0.24);">
<tr><td align="center" style="padding:36px 32px 8px;"><img src="${SITE_URL}/email/logo.png" width="60" height="52" alt="Foster to Forever" style="display:block;border:0;"><div style="margin-top:12px;font-size:16px;font-weight:700;color:#000;">Foster to Forever</div></td></tr>
${body}
<tr><td align="center" style="padding:24px 32px 32px;font-size:12px;line-height:1.5;color:rgba(0,0,0,0.45);">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}
export const button = (href, label) => `<a href="${href}" style="display:inline-block;background:#000;color:#fff;text-decoration:none;font-size:16px;font-weight:600;padding:14px 32px;border-radius:50px;">${esc(label)}</a>`;
