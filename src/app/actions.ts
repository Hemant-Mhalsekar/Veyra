"use server";
import { z } from "zod";
import { getDb, hasDatabase } from "@/db";
import { messages, subscribers } from "@/db/schema";
import { copy } from "@/content/en";
import { MARKET_CODES } from "@/lib/markets";

export type FormState = { ok: boolean; text: string; fields?: string[] } | null;

const email = z.email().max(200).transform((v) => v.trim());
const market = z.enum(MARKET_CODES as ["kw", "in"]).catch("kw");
const signup = z.object({ email, market });
const contact = z.object({ name: z.string().trim().min(1).max(100), email, body: z.string().trim().min(1).max(3000), market });

/** People never see the "website" field, so only bots fill it in. */
const isBot = (form: FormData) => Boolean(form.get("website"));
/** Without a real database, messages would vanish on the next restart, so say so instead of pretending. */
const closed = () => process.env.NODE_ENV === "production" && !hasDatabase();

export async function joinList(_: FormState, form: FormData): Promise<FormState> {
  if (isBot(form)) return { ok: true, text: copy.signup.done };
  const data = signup.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, text: copy.form.email, fields: ["email"] };
  if (closed()) return { ok: false, text: copy.form.closed };
  try {
    await (await getDb()).insert(subscribers).values(data.data).onConflictDoNothing();
    return { ok: true, text: copy.signup.done }; // same answer for new and known addresses, so nobody can test who is on the list
  } catch (error) {
    console.error("Sign-up failed", error);
    return { ok: false, text: copy.form.failed };
  }
}

export async function sendMessage(_: FormState, form: FormData): Promise<FormState> {
  if (isBot(form)) return { ok: true, text: copy.contact.done };
  const data = contact.safeParse(Object.fromEntries(form));
  if (!data.success) return { ok: false, text: copy.form.invalid, fields: data.error.issues.map((i) => String(i.path[0])) };
  if (closed()) return { ok: false, text: copy.form.closed };
  try {
    await (await getDb()).insert(messages).values(data.data);
    return { ok: true, text: copy.contact.done };
  } catch (error) {
    console.error("Contact message failed", error);
    return { ok: false, text: copy.form.failed };
  }
}
