/** Server only: reads the Brevo key. */
const env = (name: string) => process.env[name]?.trim() || undefined;
/** On your own computer the code is printed in the terminal instead, so sign-in can be tried without Brevo. */
const printed = () => process.env.NODE_ENV !== "production" && !env("BREVO_API_KEY");
export const emailOn = () => Boolean(env("BREVO_API_KEY") && env("BREVO_SENDER")) || printed();

async function send(to: string, subject: string, title: string, big: string, line: string) {
  if (printed()) { console.info(`\n  Email to ${to}: ${title} ${big}\n`); return; }
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(10_000),
    headers: { "api-key": env("BREVO_API_KEY")!, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Veyra", email: env("BREVO_SENDER") }, to: [{ email: to }], subject,
      textContent: `${title} ${big}\n\n${line}`.replace("  ", " "),
      htmlContent: `<div style="background:#f3e8cf;padding:32px 16px;font-family:Arial,sans-serif;color:#052c1f"><div style="max-width:420px;margin:auto;background:#fffaf0;border-radius:24px;padding:32px;text-align:center"><p style="margin:0;font-size:20px;letter-spacing:3px;color:#0e2f22"><b>VEYRA</b></p><p style="font-size:16px">${title}</p>${big ? `<p style="margin:0;font-size:38px;letter-spacing:8px;font-weight:bold">${big}</p>` : ""}<p style="font-size:14px;color:#3f5a4e">${line}</p></div></div>`,
    }),
  });
  if (!response.ok) throw new Error(`Brevo answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
}

export const sendCode = (to: string, code: string, minutes: number, what: "signup" | "reset" | "admin") => what === "signup"
  ? send(to, `${code} is your Veyra code`, "Your code to finish signing up:", code, `It works for ${minutes} minutes. If you didn't sign up for Veyra, you can ignore this email.`)
  : what === "admin" ? send(to, `${code} opens the Veyra dashboard`, "Your code for the dashboard:", code, `It works for ${minutes} minutes. If this wasn't you, someone knows your password: change it now.`)
  : send(to, `${code} is your Veyra code`, "Your code to set a new password:", code, `It works for ${minutes} minutes. If you didn't ask for it, ignore this email and your password stays the same. Never share this code.`);
/** Sent instead of a code when the email already has an account. The page itself does not give that away. */
export const sendKnown = (to: string) => send(to, "You already have a Veyra account", "You already have an account.", "", "Someone, probably you, tried to sign up with this email. Sign in with your password, or choose “Forgot password?” on the sign-in page.");
