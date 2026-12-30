"use client";
import { useActionState, useEffect } from "react";
import { joinList, sendMessage, type FormState } from "@/app/actions";
import { copy } from "@/content/en";
import { fruitRain } from "@/fx/events";
import { useMarket } from "./store";

function Hidden() {
  return <><input type="hidden" name="market" value={useMarket()} /><input name="leave_empty" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" /></>;
}
/** Says what happened, and celebrates when it worked. */
function Answer({ state }: { state: FormState }) {
  useEffect(() => { if (state?.ok) fruitRain(); }, [state]);
  return <p role="status" className={`min-h-6 text-sm ${state?.ok ? "text-gold" : "text-[#ffb9aa]"}`}>{state?.text}</p>;
}

export function Signup() {
  const [state, action, busy] = useActionState(joinList, null);
  return (
    <form action={action} noValidate className="w-full max-w-md">
      <Hidden />
      <div className="flex gap-2">
        <input className="field min-w-0" type="email" name="email" required autoComplete="email" aria-label={copy.signup.label} placeholder={copy.signup.label} aria-invalid={state?.fields?.includes("email")} />
        <button className="btn" disabled={busy}>{copy.signup.button}</button>
      </div>
      <div className="mt-2"><Answer state={state} /></div>
    </form>
  );
}

export function Contact() {
  const [state, action, busy] = useActionState(sendMessage, null), bad = (f: string) => state?.fields?.includes(f);
  return (
    <form action={action} noValidate className="mt-6 grid gap-4">
      <Hidden />
      <label className="grid gap-1.5 text-sm font-medium">{copy.contact.name}<input className="field text-base" name="name" required maxLength={100} autoComplete="name" aria-invalid={bad("name")} /></label>
      <label className="grid gap-1.5 text-sm font-medium">{copy.contact.email}<input className="field text-base" type="email" name="email" required autoComplete="email" aria-invalid={bad("email")} /></label>
      <label className="grid gap-1.5 text-sm font-medium">{copy.contact.message}<textarea className="field min-h-32 text-base" name="body" required maxLength={3000} aria-invalid={bad("body")} /></label>
      <button className="btn" disabled={busy}>{copy.contact.button}</button>
      <Answer state={state} />
    </form>
  );
}
