/** Server only: reads the Brevo key. */
const env = (name: string) => process.env[name]?.trim() || undefined;
/** On your own computer the code is printed in the terminal instead, so sign-in can be tried without Brevo. */
const printed = () => process.env.NODE_ENV !== "production" && !env("BREVO_API_KEY");
export const emailOn = () => Boolean(env("BREVO_API_KEY") && env("BREVO_SENDER")) || printed();

export async function sendCode(to: string, code: string, minutes: number) {
  if (printed()) { console.info(`\n  Sign-in code for ${to}: ${code}\n`); return; }
  const line = `It works for ${minutes} minutes. If you didn't ask for it, you can ignore this email.`;
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(10_000),
    headers: { "api-key": env("BREVO_API_KEY")!, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Veyra", email: env("BREVO_SENDER") }, to: [{ email: to }], subject: `${code} is your Veyra code`,
      textContent: `Your Veyra sign-in code is ${code}.\n\n${line}`,
      htmlContent: `<div style="background:#f3e8cf;padding:32px 16px;font-family:Arial,sans-serif;color:#052c1f"><div style="max-width:420px;margin:auto;background:#fffaf0;border-radius:24px;padding:32px;text-align:center"><p style="margin:0;font-size:20px;letter-spacing:3px;color:#0e2f22"><b>VEYRA</b></p><p style="font-size:16px">Your sign-in code</p><p style="margin:0;font-size:38px;letter-spacing:8px;font-weight:bold">${code}</p><p style="font-size:14px;color:#3f5a4e">${line}</p></div></div>`,
    }),
  });
  if (!response.ok) throw new Error(`Brevo answered ${response.status}: ${(await response.text()).slice(0, 200)}`);
}
