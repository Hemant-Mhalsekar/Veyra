"use client";
import { useState } from "react";
import { adminCode, adminPassword, type Said } from "@/app/admin/actions";
import { PasswordInput } from "../sign-in";

export function AdminLogin() {
  const [code, setCode] = useState(false), [busy, setBusy] = useState(false), [said, setSaid] = useState<Said>({ ok: true, text: "" });
  const send = async (e: React.FormEvent<HTMLFormElement>, action: (f: FormData) => Promise<Said>) => {
    e.preventDefault();
    setBusy(true);
    const r = await action(new FormData(e.currentTarget)).catch((error) => { if (String(error?.digest).startsWith("NEXT_REDIRECT")) throw error; return { ok: false, text: "No answer from the server. Please try again." }; });
    setBusy(false);
    if (r) { setSaid(r); if (r.ok) setCode(true); }
  };
  return (
    <section className="rounded-[2rem] bg-forest p-7 shadow-deep sm:p-9">
      <h1 className="text-3xl text-gold">{code ? "Check your email" : "Dashboard"}</h1><p className="mt-2 text-mint">{code ? "Type the 6-digit code we just sent you." : "Only for the owner of the shop."}</p>
      {code ? <form key="code" className="swap mt-6 grid gap-4" onSubmit={(e) => send(e, adminCode)}>
        <label className="grid gap-1.5 text-sm font-semibold">6-digit code<input className="field text-center text-2xl font-bold tracking-[0.4em]" name="code" required autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={7} /></label>
        <button className="btn" disabled={busy}>{busy ? "Checking…" : "Open the dashboard"}</button><button type="button" className="min-h-11 text-sm font-semibold underline underline-offset-4" onClick={() => { setCode(false); setSaid({ ok: true, text: "" }); }}>Start again</button></form>
        : <form key="password" className="mt-6 grid gap-4" onSubmit={(e) => send(e, adminPassword)}>
          <label className="grid gap-1.5 text-sm font-semibold">Email<input className="field text-base font-normal" type="email" name="email" required autoComplete="username" /></label><PasswordInput label="Password" /><button className="btn" disabled={busy}>{busy ? "Checking…" : "Continue"}</button></form>}
      <p role="status" className={`mt-3 min-h-6 text-sm ${said.ok ? "text-gold" : "text-[#ffb9aa]"}`}>{said.text}</p>
    </section>
  );
}
