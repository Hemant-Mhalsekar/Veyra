import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { endSession, forget, LIMITS, makeCode, readMe, saveDetails, useCode as checkCode, whoIs } from "@/db/customers";
import { createLocalDb } from "@/db/local";
import { createOrder, payOrder } from "@/db/orders";
import { customers, loginCodes, orders, sessions } from "@/db/schema";
import type { Db } from "@/db/types";

let db: Db;
beforeEach(async () => { db = await createLocalDb(); });
const ask = async (email = "noura@example.com", from = "1.1.1.1") => { const m = await makeCode(db, email, from); if (!m) throw new Error("limited"); return m; };
const enter = async (email?: string) => { const m = await ask(email), r = await checkCode(db, m.attempt, m.code); if (typeof r === "string") throw new Error(r); return r.session; };
const other = (code: string) => (code === "000000" ? "111111" : "000000");
const kuwait = { name: "Noura", phone: "51234567", area: "Salmiya", block: "4", street: "12", building: "7", surprise: "no" };

describe("signing in with a code", () => {
  it("signs in once per code, and finds the same person again", async () => {
    const m = await ask(" Noura@Example.com ");
    expect(m.code).toMatch(/^\d{6}$/);
    const r = await checkCode(db, m.attempt, m.code) as { session: string };
    const who = await whoIs(db, r.session);
    expect(who).toMatchObject({ email: "noura@example.com" });
    expect(await checkCode(db, m.attempt, m.code)).toBe("expired");
    expect((await whoIs(db, await enter()))?.id).toBe(who?.id);
    expect(await db.select().from(customers)).toHaveLength(1);
  });
  it("keeps neither the code nor the sign-in token", async () => {
    const m = await ask(), r = await checkCode(db, m.attempt, m.code) as { session: string }, all = JSON.stringify([await db.select().from(loginCodes), await db.select().from(sessions)]);
    for (const secret of [m.code + '"', m.attempt, r.session, "1.1.1.1"]) expect(all).not.toContain(secret);
  });
  it("stops after five wrong guesses, even sent together", async () => {
    const m = await ask(), answers = await Promise.all(Array.from({ length: 8 }, () => checkCode(db, m.attempt, other(m.code))));
    expect(answers.filter((a) => a === "wrong")).toHaveLength(4);
    expect(await checkCode(db, m.attempt, m.code)).toBe("expired");
  });
  it("needs the browser that asked, and does not wait forever", async () => {
    const mine = await ask(), theirs = await ask();
    if (mine.code !== theirs.code) expect(await checkCode(db, theirs.attempt, mine.code)).toBe("wrong");
    await db.update(loginCodes).set({ expiresAt: sql`now() - interval '1 second'` });
    expect(await checkCode(db, mine.attempt, mine.code)).toBe("expired");
  });
  it("limits codes per email and per connection", async () => {
    for (let i = 0; i < LIMITS.email15; i++) await ask();
    expect(await makeCode(db, "NOURA@example.com", "2.2.2.2")).toBeNull();
    for (let i = LIMITS.email15; i < LIMITS.fromHour; i++) await ask(`a${i}@example.com`);
    expect(await makeCode(db, "new@example.com", "1.1.1.1")).toBeNull();
    expect(await makeCode(db, "new@example.com", "3.3.3.3")).not.toBeNull();
    await db.update(loginCodes).set({ createdAt: sql`now() - interval '2 days'` });
    await ask();
    expect(await db.select().from(loginCodes)).toHaveLength(1); // old ones are cleaned up
  });
  it("signs out, and forgets old sign-ins", async () => {
    const a = await enter(), b = await enter();
    await endSession(db, a);
    expect(await whoIs(db, a)).toBeNull();
    expect(await whoIs(db, b)).not.toBeNull();
    await db.update(sessions).set({ expiresAt: sql`now() - interval '1 second'` });
    expect(await whoIs(db, b)).toBeNull();
    expect(await whoIs(db, "made-up")).toBeNull();
  });
});

describe("the profile", () => {
  it("keeps one address per country", async () => {
    const who = (await whoIs(db, await enter()))!;
    await saveDetails(db, who.id, "kw", kuwait);
    await saveDetails(db, who.id, "in", { name: "Noura A", phone: "9123456789", line: "12 MG Road", city: "Pune", state: "Maharashtra", pin: "411001" });
    await saveDetails(db, who.id, "kw", { ...kuwait, name: "Noura A", block: "5" });
    const me = await readMe(db, { ...who, name: "Noura A" });
    expect(me.saved.kw).toEqual({ phone: "51234567", area: "Salmiya", block: "5", street: "12", building: "7" });
    expect(me.saved.in).toMatchObject({ pin: "411001", phone: "9123456789" });
  });
  it("shows paid orders made with the email, also from before, and nobody else's", async () => {
    const place = async (id: string, email: string, pay = true) => {
      const r = await createOrder(db, { requestId: id, market: "kw", bag: [{ sku: "VEY-MANGO-40", quantity: 1 }], total: 3250, form: { ...kuwait, email, phone: `5100000${id}` } });
      if ("problem" in r) throw new Error(r.problem);
      if (pay) await payOrder(db, r.order.number, "demo");
      return r.order.number;
    };
    const mine = await place("1", "Noura@example.com");
    await place("2", "someone@example.com"); await place("3", "noura@example.com", false);
    const who = (await whoIs(db, await enter()))!, me = await readMe(db, who);
    expect(me.orders.map((o) => o.number)).toEqual([mine]);
    expect(me.orders[0].lines).toHaveLength(1);
  });
  it("is deleted with every sign-in, and leaves the orders", async () => {
    const a = await enter(), b = await enter(), who = (await whoIs(db, a))!;
    await saveDetails(db, who.id, "kw", kuwait);
    await createOrder(db, { requestId: "x", market: "kw", bag: [{ sku: "VEY-MANGO-40", quantity: 1 }], total: 3250, form: { ...kuwait, email: who.email } });
    await forget(db, who.id);
    expect([await whoIs(db, a), await whoIs(db, b)]).toEqual([null, null]);
    expect(await db.select().from(customers).where(eq(customers.id, who.id))).toHaveLength(0);
    expect(await db.select().from(orders)).toHaveLength(1);
  });
});
