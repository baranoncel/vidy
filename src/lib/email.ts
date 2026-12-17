import "server-only";
import { Resend } from "resend";
import { log } from "./logger";

/**
 * Transactional email through Resend. Sending needs both RESEND_API_KEY and
 * EMAIL_FROM (an address on a domain verified in Resend, e.g.
 * "Vidy <hello@vidy.ai>"); without either, nothing is sent.
 */
const apiKey = process.env.RESEND_API_KEY;
const from = process.env.EMAIL_FROM;
const resend = apiKey && from ? new Resend(apiKey) : null;

export function emailConfigured(): boolean {
  return !!resend;
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function verificationEmail(name: string | null | undefined, url: string, bonusCoins: number): { subject: string; text: string; html: string } {
  const hello = name?.trim() ? `Hi ${name.trim().slice(0, 80)},` : "Hi,";
  const credits = bonusCoins.toLocaleString("en-US");
  const text = `${hello}\n\nConfirm your email to finish setting up your Vidy account and get your ${credits} free computational credits:\n\n${url}\n\nThe link works for one hour. If you did not sign up for Vidy, ignore this email.`;
  const html = `<p>${escapeHtml(hello)}</p><p>Confirm your email to finish setting up your Vidy account and get your ${credits} free computational credits.</p><p><a href="${escapeHtml(url)}">Confirm my email</a></p><p>The link works for one hour. If you did not sign up for Vidy, ignore this email.</p>`;
  return { subject: "Confirm your email for Vidy", text, html };
}

/** Sends one email. Throws if sending is not configured or Resend refuses it. */
export async function sendEmail(to: string, message: { subject: string; text: string; html: string }): Promise<void> {
  if (!resend || !from) throw new Error("Email is not configured (RESEND_API_KEY and EMAIL_FROM)");
  const { error } = await resend.emails.send({ from, to, subject: message.subject, text: message.text, html: message.html });
  if (error) {
    log.error("email send failed", { name: error.name, message: error.message });
    throw new Error(`Email send failed: ${error.name}`);
  }
}
