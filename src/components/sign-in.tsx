"use client";
import { useState } from "react";
import { finish, signIn, startReset, startSignUp, type Step } from "@/app/account/actions";
import { copy } from "@/content/en";
import { fruitRain } from "@/fx/events";
import { MIN_PASSWORD, passwordProblem } from "@/lib/account";
import { loadMe } from "./store";

const c = copy.account, failed: Step = { ok: false, text: copy.form.failed }, quiet: Step = { ok: true, text: "" };
const link = "min-h-11 font-semibold underline underline-offset-4";
const read = (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)])); };

/** A password box with a button to look at what was typed. */
export function PasswordInput({ label, name = "password", fresh, light, hint }: { label: string; name?: string; fresh?: boolean; light?: boolean; hint?: string }) {
  const [seen, setSeen] = useState(false);
  return (
    <label className="grid gap-1.5 text-sm font-semibold">{label}
      <span className="relative"><input className={`${light ? "field-light" : "field"} pr-20! text-base font-normal`} name={name} type={seen ? "text" : "password"} required minLength={fresh ? MIN_PASSWORD : undefined} maxLength={200} autoComplete={fresh ? "new-password" : "current-password"} autoCapitalize="none" spellCheck={false} />
        <button type="button" aria-label={seen ? c.hidePassword : c.showPassword} onClick={() => setSeen(!seen)} className="absolute inset-y-0 right-1 min-w-16 px-3 text-sm font-semibold opacity-85 hover:opacity-100">{seen ? "Hide" : "Show"}</button></span>
      {hint && <span className="font-normal opacity-80">{hint}</span>}
    </label>
  );
}

type Screen = "in" | "up" | "forgot" | "code-up" | "code-forgot";

export function SignIn() {
  const [screen, setScreen] = useState<Screen>("in"), [busy, setBusy] = useState(false), [said, setSaid] = useState(quiet);
  const [typed, setTyped] = useState({ name: "", email: "", password: "" }); // kept while waiting for the code, so it can be sent again
  const go = (next: Screen) => { setScreen(next); setSaid(quiet); };
  const run = async (step: () => Promise<Step>) => { setBusy(true); const r = await step().catch(() => failed); setBusy(false); setSaid(r); return r.ok; };
  const enter = async (step: () => Promise<Step>, party: boolean) => {
    setBusy(true);
    const r = await step().catch(() => failed);
    if (r.ok) { await loadMe(); if (party) fruitRain(18); } else setSaid(r);
    setBusy(false);
  };
  const signUp = async (d: typeof typed) => { const weak = passwordProblem(d.password, d.email); if (weak) return setSaid({ ok: false, text: c[weak] }); setTyped(d); if (await run(() => startSignUp(d))) setScreen("code-up"); };
  const forgot = async (email: string) => { setTyped({ ...typed, email }); if (await run(() => startReset(email))) setScreen("code-forgot"); };
  const emailBox = <label className="grid gap-1.5 text-sm font-semibold">{copy.contact.email}<input className="field text-base font-normal" type="email" name="email" required maxLength={200} autoComplete="username" defaultValue={typed.email} /></label>;
  const code = screen === "code-up" || screen === "code-forgot";

  return (
    <section className="card bg-forest! p-7 text-cream sm:p-9">
      {(screen === "in" || screen === "up") && <div role="group" aria-label={c.tabs} className="mb-7 grid grid-cols-2 rounded-full bg-[#0a281d] p-1 font-semibold">{(["in", "up"] as const).map((s) => <button key={s} type="button" aria-pressed={screen === s} onClick={() => go(s)} className="min-h-11 rounded-full transition-colors aria-pressed:bg-gold aria-pressed:text-forest">{s === "in" ? c.signin : c.signup}</button>)}</div>}
      <div key={screen} className="swap">
        <h2 className="text-3xl text-gold">{code ? c.codeTitle : screen === "in" ? c.signin : screen === "up" ? c.signup : c.forgotTitle}</h2>
        {!code && <p className="mt-2 text-mint">{screen === "in" ? c.signinText : screen === "up" ? c.signupText : c.forgotText}</p>}

        {screen === "in" && <form className="mt-6 grid gap-4" onSubmit={(e) => { const d = read(e); setTyped({ ...typed, email: d.email }); enter(() => signIn({ email: d.email, password: d.password, keep: d.keep === "on" }), false); }}>
          {emailBox}<PasswordInput label={c.password} />
          <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" name="keep" defaultChecked className="size-5 accent-[#d4c26a]" />{c.keep}</label>
          <button className="btn" disabled={busy}>{busy ? c.signingIn : c.signin}</button>
          <button type="button" className={`${link} justify-self-start text-sm`} onClick={() => go("forgot")}>{c.forgot}</button>
        </form>}

        {screen === "up" && <form className="mt-6 grid gap-4" onSubmit={(e) => { const d = read(e); signUp({ name: d.name, email: d.email, password: d.password }); }}>
          <label className="grid gap-1.5 text-sm font-semibold">{copy.contact.name}<input className="field text-base font-normal" name="name" required maxLength={100} autoComplete="name" defaultValue={typed.name} /></label>
          {emailBox}<PasswordInput label={c.password} fresh hint={c.rule} />
          <button className="btn" disabled={busy}>{busy ? c.sending : c.create}</button>
        </form>}

        {screen === "forgot" && <form className="mt-6 grid gap-4" onSubmit={(e) => forgot(read(e).email)}>
          {emailBox}<button className="btn" disabled={busy}>{busy ? c.sending : c.send}</button>
          <button type="button" className={`${link} justify-self-start text-sm`} onClick={() => go("in")}>{c.backToSignin}</button>
        </form>}

        {code && <form className="mt-6 grid gap-4" onSubmit={(e) => { const d = read(e); enter(() => finish(screen === "code-up" ? { code: d.code } : { code: d.code, password: d.password }), screen === "code-up"); }}>
          <label className="grid gap-1.5 text-sm font-semibold">{c.code}<input className="field text-center text-2xl font-bold tracking-[0.4em]" name="code" required autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="······" /></label>
          {screen === "code-forgot" && <PasswordInput label={c.newPassword} fresh hint={c.rule} />}
          <button className="btn" disabled={busy}>{busy ? c.checking : screen === "code-up" ? c.finish : c.setPassword}</button>
          <div className="flex flex-wrap justify-between gap-x-4 text-sm"><button type="button" className={link} disabled={busy} onClick={() => run(() => (screen === "code-up" ? startSignUp(typed) : startReset(typed.email)))}>{c.resend}</button><button type="button" className={link} onClick={() => go(screen === "code-up" ? "up" : "forgot")}>{c.other}</button></div>
        </form>}
      </div>
      <p role="status" className={`mt-3 min-h-10 text-sm ${said.ok ? "text-gold" : "text-[#ffb9aa]"}`}>{said.text}</p>
    </section>
  );
}
