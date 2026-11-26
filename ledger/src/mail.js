// Sends an email through Resend's HTTP API (POST https://api.resend.com/emails, as in
// Resend's API reference). The key and the from-address are Worker secrets the admin
// types into Cloudflare; without them the pages say email is not set up.
export const RESEND_URL = 'https://api.resend.com/emails';

export const mailIsSetUp = (env = {}) => Boolean(env.RESEND_API_KEY && env.MAIL_FROM);

export class MailError extends Error {
  constructor(status) {
    // Only the status: the request carries a person's email and a sign-in link.
    super(`the email service answered ${status}`);
    this.name = 'MailError';
    this.status = status;
  }
}

// Plain text only. Returns the id Resend gives the email.
export async function sendMail(env, { to, subject, text }) {
  if (!mailIsSetUp(env)) throw new MailError('not set up');
  const res = await fetch(RESEND_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text }),
  });
  if (!res.ok) throw new MailError(res.status);
  const body = await res.json();
  return body.id;
}
