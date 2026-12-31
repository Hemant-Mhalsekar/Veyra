"use client";
import { useRef, useState } from "react";
import type { Said } from "@/app/admin/actions";

type Act = (form: FormData) => Promise<Said>;
const FAILED: Said = { ok: false, text: "No answer from the server. Check your connection and try again." };

function useAct(action: Act) {
  const [busy, setBusy] = useState(false), [said, setSaid] = useState<Said>({ ok: true, text: "" });
  const run = async (form: FormData) => { setBusy(true); const r = await action(form).catch(() => FAILED); setSaid(r ?? { ok: true, text: "" }); setBusy(false); return r; };
  return { busy, said, run, hush: () => setSaid({ ok: true, text: "" }) };
}
const Answer = ({ said }: { said: Said }) => <p role="status" className={`text-sm font-semibold ${said.text ? "" : "sr-only"} ${said.ok ? "text-moss" : "text-[#9c2f1b]"}`}>{said.text}</p>;

/** A form that keeps what was typed when something is wrong, and says what happened. */
export function ActForm({ action, button, children, className = "grid gap-4", clear, line }: { action: Act; button: string; children: React.ReactNode; className?: string; clear?: boolean; line?: boolean }) {
  const { busy, said, run } = useAct(action);
  return (
    <form className={className} onSubmit={async (e) => { e.preventDefault(); const form = e.currentTarget, r = await run(new FormData(form)); if (clear && r?.ok) form.reset(); }}>
      {children}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><button className={`btn ${line ? "btn-line" : ""}`} disabled={busy}>{busy ? "Working…" : button}</button><Answer said={said} /></div>
    </form>
  );
}

/** One button. With `sure`, it first explains what will happen and asks again. */
export function ActButton({ action, fields, button, sure, yes, children, small, danger }: { action: Act; fields: Record<string, string | number>; button: string; sure?: string; yes?: string; children?: React.ReactNode; small?: boolean; danger?: boolean }) {
  const { busy, said, run, hush } = useAct(action), [open, setOpen] = useState(false), form = useRef<HTMLFormElement>(null);
  const look = `btn btn-line ${small ? "min-h-10! px-4! text-sm!" : ""} ${danger ? "text-[#9c2f1b]!" : ""}`;
  return (
    <form ref={form} className="grid gap-2" onSubmit={async (e) => { e.preventDefault(); const r = await run(new FormData(e.currentTarget)); if (r?.ok) setOpen(false); }}>
      {Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {!sure ? <button className={`${look} justify-self-start`} disabled={busy}>{busy ? "Working…" : button}</button>
        : !open ? <button type="button" className={`${look} justify-self-start`} onClick={() => { hush(); setOpen(true); }}>{button}</button>
        : <div className="grid gap-3 rounded-2xl bg-forest/8 p-4"><p>{sure}</p>{children}<div className="flex flex-wrap gap-2"><button type="button" autoFocus className="btn min-h-10!" onClick={() => setOpen(false)}>Keep it</button><button className="btn btn-line min-h-10! text-[#9c2f1b]!" disabled={busy}>{busy ? "Working…" : yes}</button></div></div>}
      <Answer said={said} />
    </form>
  );
}

export function CopyButton({ text, button }: { text: string; button: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="btn btn-line min-h-10! px-4! text-sm!" onClick={async () => { await navigator.clipboard.writeText(text).then(() => setDone(true), () => undefined); setTimeout(() => setDone(false), 2000); }}>{done ? "Copied" : button}</button>;
}
