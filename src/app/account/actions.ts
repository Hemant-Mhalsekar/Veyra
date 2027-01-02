"use server";
import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { copy } from "@/content/en";
import { getDb, hasDatabase } from "@/db";
import { changePassword as setPassword, CODE_MINUTES, confirmPassword, endSession, finishCode, forget, makeCode, saveDetails, signIn as openWithPassword, tidyEmail } from "@/db/customers";
import { passwordProblem } from "@/lib/account";
import { addReview } from "@/db/reviews";
import { emailOn, sendCode, sendKnown } from "@/lib/email";
import { profileSchema, type Saving } from "@/lib/order";
import { REVIEWS_TAG } from "@/lib/reviews";
import { hashPassword } from "@/lib/password";
import { attemptToken, clearSession, currentCustomer, sessionToken, startAttempt, startSession } from "@/lib/session";

const c = copy.account;
export type Step = { ok: boolean; text: string };
const no = (text: string): Step => ({ ok: false, text }), yes = (text = ""): Step => ({ ok: true, text });
const failed = (what: string, error: unknown) => { console.error(what, error); return no(copy.form.failed); };
const closed = () => process.env.NODE_ENV === "production" && !hasDatabase();
const from = async () => { const h = await headers(); return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"; };

const email = z.string().max(200).transform(tidyEmail).pipe(z.email()), password = z.string().max(200), code = z.string().max(20).transform((v) => v.replace(/\D/g, ""));
const newAccount = z.object({ name: z.string().trim().min(1).max(100), email, password });

/** Step 1 of signing up. The account is made only after the code, so nobody can take an email that isn't theirs. */
export async function startSignUp(input: { name: string; email: string; password: string }): Promise<Step> {
  const d = newAccount.safeParse(input);
  if (!d.success) return no(d.error.issues[0].path[0] === "name" ? c.noName : copy.form.email);
  const weak = passwordProblem(d.data.password, d.data.email);
  if (weak) return no(c[weak]);
  if (!emailOn() || closed()) return no(c.closed);
  try {
    const made = await makeCode(await getDb(), d.data.email, await from(), { purpose: "signup", name: d.data.name, passwordHash: await hashPassword(d.data.password) });
    if (!made) return no(c.slow);
    await (made.send ? sendCode(d.data.email, made.code, CODE_MINUTES, "signup") : sendKnown(d.data.email));
    await startAttempt(made.attempt, CODE_MINUTES);
    return yes(c.sent.replace("{email}", d.data.email));
  } catch (error) { return failed("Could not start a sign-up", error); }
}

/** Says the same thing whether or not the email is known, so nobody can find out who shops here. */
export async function startReset(typed: string): Promise<Step> {
  const d = email.safeParse(typed);
  if (!d.success) return no(copy.form.email);
  if (!emailOn() || closed()) return no(c.closed);
  try {
    const made = await makeCode(await getDb(), d.data, await from(), { purpose: "reset" });
    if (!made) return no(c.slow);
    if (made.send) await sendCode(d.data, made.code, CODE_MINUTES, "reset");
    else await new Promise((r) => setTimeout(r, 250 + Math.random() * 350)); // about as long as sending takes
    await startAttempt(made.attempt, CODE_MINUTES);
    return yes(c.sentReset.replace("{email}", d.data));
  } catch (error) { return failed("Could not start a password reset", error); }
}

/** Step 2 of signing up or of setting a new password. Both end signed in. */
export async function finish(input: { code: string; password?: string }): Promise<Step> {
  const d = z.object({ code, password: password.optional() }).safeParse(input), attempt = await attemptToken();
  if (!attempt) return no(c.expired);
  if (!d.success || d.data.code.length !== 6) return no(c.wrong);
  const reset = d.data.password !== undefined, weak = reset && passwordProblem(d.data.password!);
  if (weak) return no(c[weak]);
  try {
    const result = await finishCode(await getDb(), attempt, d.data.code, reset ? "reset" : "signup", d.data.password);
    if (typeof result === "string") return no(c[result]);
    await startSession(result.session);
    return yes();
  } catch (error) { return failed("Could not finish with a code", error); }
}

export async function signIn(input: { email: string; password: string; keep: boolean }): Promise<Step> {
  const d = z.object({ email, password: password.min(1), keep: z.boolean() }).safeParse(input);
  if (!d.success) return no(c.noMatch);
  if (closed()) return no(c.closed);
  try {
    const result = await openWithPassword(await getDb(), d.data.email, d.data.password, await from(), d.data.keep);
    if (typeof result === "string") return no(result === "slow" ? c.tries : c.noMatch);
    await startSession(result.session, d.data.keep);
    return yes();
  } catch (error) { return failed("Could not sign in", error); }
}

export async function changePassword(input: { current: string; next: string }): Promise<Step> {
  const d = z.object({ current: password, next: password }).safeParse(input);
  if (!d.success) return no(copy.form.failed);
  try {
    const who = await currentCustomer(), session = await sessionToken();
    if (!who || !session) return no(c.again2);
    const weak = passwordProblem(d.data.next, who.email);
    if (weak) return no(c[weak]);
    const db = await getDb(), answer = await confirmPassword(db, who, d.data.current, await from());
    if (answer !== "right") return no(answer === "slow" ? c.tries : c.wrongPassword);
    await setPassword(db, who.id, session, d.data.next);
    return yes(c.changed);
  } catch (error) { return failed("Could not change a password", error); }
}

const saving = z.object({ market: z.enum(["kw", "in"]), form: z.record(z.string().max(20), z.string().max(200)) });
export async function saveProfile(input: { market: "kw" | "in"; form: Record<string, string> }): Promise<Saving> {
  const sent = saving.safeParse(input);
  if (!sent.success) return no(copy.form.failed);
  const checked = profileSchema(sent.data.market).safeParse(sent.data.form);
  if (!checked.success) return { ok: false, text: copy.checkout.fix, fields: Object.fromEntries(checked.error.issues.map((i) => [String(i.path[0]), i.message]).reverse()) };
  try {
    const who = await currentCustomer();
    if (!who) return no(c.again2);
    await saveDetails(await getDb(), who.id, sent.data.market, checked.data);
    return yes(c.savedDetails);
  } catch (error) { return failed("Could not save a profile", error); }
}

export async function signOut() {
  const token = await sessionToken();
  try { if (token) await endSession(await getDb(), token); } catch (error) { console.error("Could not end a session", error); }
  await clearSession();
}
export async function deleteProfile(typed: string): Promise<Step> {
  const d = password.safeParse(typed);
  if (!d.success) return no(c.wrongPassword);
  try {
    const who = await currentCustomer(), db = await getDb();
    if (who) {
      const answer = await confirmPassword(db, who, d.data, await from());
      if (answer !== "right") return no(answer === "slow" ? c.tries : c.wrongPassword);
      await forget(db, who.id);
      updateTag(REVIEWS_TAG); // their reviews go with them
    }
    await clearSession();
    return yes();
  } catch (error) { return failed("Could not delete a profile", error); }
}

const opinion = z.object({ number: z.string().regex(/^VY-[A-Z0-9]{6}$/), slug: z.string().max(60), stars: z.number().int().min(1, c.pickStars).max(5), body: z.string().trim().min(10, c.reviewShort).max(600, c.reviewLong) });
/** Kept for the owner to read first. Nothing here goes straight onto the site. */
export async function writeReview(input: { number: string; slug: string; stars: number; body: string }): Promise<Step> {
  const d = opinion.safeParse(input);
  if (!d.success) return no(d.error.issues[0].message);
  try {
    const who = await currentCustomer();
    if (!who) return no(c.again2);
    const r = await addReview(await getDb(), who, d.data);
    return r === "ok" ? yes(c.reviewThanks) : no(r === "twice" ? c.reviewTwice : c.reviewNo);
  } catch (error) { return failed("Could not save a review", error); }
}
