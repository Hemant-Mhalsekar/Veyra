"use server";
import { headers } from "next/headers";
import { z } from "zod";
import { copy } from "@/content/en";
import { getDb, hasDatabase } from "@/db";
import { CODE_MINUTES, endSession, forget, makeCode, saveDetails, tidyEmail, useCode as checkCode } from "@/db/customers";
import { emailOn, sendCode } from "@/lib/email";
import { profileSchema, type Saving } from "@/lib/order";
import { attemptToken, clearSession, currentCustomer, sessionToken, startAttempt, startSession } from "@/lib/session";

const c = copy.account;
export type Step = { ok: boolean; text: string };
const failed = (what: string, error: unknown): Step => { console.error(what, error); return { ok: false, text: copy.form.failed }; };

/** Says the same thing whether or not the email is known, so nobody can find out who shops here. */
export async function requestCode(typed: string): Promise<Step> {
  const email = z.email().max(200).safeParse(typeof typed === "string" ? tidyEmail(typed) : "");
  if (!email.success) return { ok: false, text: copy.form.email };
  if (!emailOn() || (process.env.NODE_ENV === "production" && !hasDatabase)) return { ok: false, text: c.closed };
  try {
    const h = await headers(), from = h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
    const made = await makeCode(await getDb(), email.data, from);
    if (!made) return { ok: false, text: c.slow };
    await sendCode(email.data, made.code, CODE_MINUTES);
    await startAttempt(made.attempt, CODE_MINUTES);
    return { ok: true, text: c.sent.replace("{email}", email.data) };
  } catch (error) { return failed("Could not send a sign-in code", error); }
}

export async function verifyCode(typed: string): Promise<Step> {
  const code = String(typed).replace(/\D/g, ""), attempt = await attemptToken();
  if (!attempt) return { ok: false, text: c.expired };
  if (code.length !== 6) return { ok: false, text: c.wrong };
  try {
    const result = await checkCode(await getDb(), attempt, code);
    if (typeof result === "string") return { ok: false, text: c[result] };
    await startSession(result.session);
    return { ok: true, text: "" };
  } catch (error) { return failed("Could not check a sign-in code", error); }
}

const saving = z.object({ market: z.enum(["kw", "in"]), form: z.record(z.string().max(20), z.string().max(200)) });
export async function saveProfile(input: { market: "kw" | "in"; form: Record<string, string> }): Promise<Saving> {
  const sent = saving.safeParse(input);
  if (!sent.success) return { ok: false, text: copy.form.failed };
  const checked = profileSchema(sent.data.market).safeParse(sent.data.form);
  if (!checked.success) return { ok: false, text: copy.checkout.fix, fields: Object.fromEntries(checked.error.issues.map((i) => [String(i.path[0]), i.message]).reverse()) };
  try {
    const who = await currentCustomer();
    if (!who) return { ok: false, text: c.again2 };
    await saveDetails(await getDb(), who.id, sent.data.market, checked.data);
    return { ok: true, text: c.savedDetails };
  } catch (error) { return failed("Could not save a profile", error); }
}

export async function signOut() {
  const token = await sessionToken();
  try { if (token) await endSession(await getDb(), token); } catch (error) { console.error("Could not end a session", error); }
  await clearSession();
}
export async function deleteProfile(): Promise<Step> {
  try {
    const who = await currentCustomer();
    if (who) await forget(await getDb(), who.id);
    await clearSession();
    return { ok: true, text: "" };
  } catch (error) { return failed("Could not delete a profile", error); }
}
