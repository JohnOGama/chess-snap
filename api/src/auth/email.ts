/**
 * Sends the sign-in link through Resend. Outside production the link is also printed to the log,
 * so you can sign in locally with any address (never in production: the log would hold live links).
 */
export async function sendMagicLink(email: string, url: string): Promise<void> {
  if (process.env.NODE_ENV !== 'production') console.log(`Sign-in link for ${email}: ${url}`);
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: email,
      subject: 'Sign in to Chess Snap',
      text: `Sign in to Chess Snap:\n\n${url}\n\nThe link works once and expires in 5 minutes. If you didn't ask for it, ignore this email.`,
    }),
  });
  if (!res.ok) throw new Error(`Resend refused the email: ${res.status} ${await res.text()}`);
}
