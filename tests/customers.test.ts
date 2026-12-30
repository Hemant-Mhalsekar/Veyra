import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { changePassword, confirmPassword, endSession, finishCode, forget, LIMITS, makeCode, readMe, saveDetails, signIn, whoIs } from "@/db/customers";
import { createLocalDb } from "@/db/local";
import { createOrder, payOrder } from "@/db/orders";
import { customers, loginCodes, orders, sessions, signInTries } from "@/db/schema";
import type { Db } from "@/db/types";
import { passwordProblem } from "@/lib/account";
import { hashPassword } from "@/lib/password";

let db: Db;
const PASSWORD = "crunchy mango 7", N = "noura@example.com", IP = "1.1.1.1";
beforeEach(async () => { db = await createLocalDb(); });
const signup = async (email = N, from = IP, password = PASSWORD) => { const m = await makeCode(db, email, from, { purpose: "signup", name: "Noura", passwordHash: await hashPassword(password) }); if (!m) throw new Error("limited"); return m; };
const reset = async (email = N, from = IP) => { const m = await makeCode(db, email, from, { purpose: "reset" }); if (!m) throw new Error("limited"); return m; };
const enter = async () => { const r = await openIt(N); if (r) return r; const m = await signup(), done = await finishCode(db, m.attempt, m.code, "signup"); if (typeof done === "string") throw new Error(done); return done.session; };
const openIt = async (email: string, password = PASSWORD) => { const r = await signIn(db, email, password, IP, true); return typeof r === "string" ? null : r.session; };
const other = (code: string) => (code === "000000" ? "111111" : "000000");
const kuwait = { name: "Noura", phone: "51234567", area: "Salmiya", block: "4", street: "12", building: "7", surprise: "no" };

describe("signing up", () => {
  it("makes the account only after the code, once", async () => {
    const m = await signup(" Noura@Example.com ");
    expect(m).toMatchObject({ send: true, code: expect.stringMatching(/^\d{6}$/) });
    expect(await db.select().from(customers)).toHaveLength(0);
    expect(await signIn(db, N, PASSWORD, IP, true)).toBe("wrong");
    const r = await finishCode(db, m.attempt, m.code, "signup") as { session: string };
    expect(await whoIs(db, r.session)).toMatchObject({ email: N, name: "Noura" });
    expect(await finishCode(db, m.attempt, m.code, "signup")).toBe("expired");
    expect(await openIt("NOURA@example.com")).not.toBeNull();
  });
  it("cannot take over an email that already has an account", async () => {
    await enter();
    const m = await signup(N, "2.2.2.2", "something else 1");
    expect(m.send).toBe(false);
    expect(await finishCode(db, m.attempt, m.code, "signup")).toBe("wrong"); // even the right code opens nothing
    expect(await openIt(N, "something else 1")).toBeNull();
    expect(await openIt(N)).not.toBeNull();
  });
  it("keeps no password, code or sign-in token", async () => {
    const m = await signup(), r = await finishCode(db, m.attempt, m.code, "signup") as { session: string };
    const all = JSON.stringify([await db.select().from(loginCodes), await db.select().from(sessions), await db.select().from(customers)]);
    for (const secret of [PASSWORD, `"${m.code}"`, m.attempt, r.session, IP]) expect(all).not.toContain(secret);
  });
  it("stops after five wrong codes, even sent together, and needs the browser that asked", async () => {
    const m = await signup(), answers = await Promise.all(Array.from({ length: 8 }, () => finishCode(db, m.attempt, other(m.code), "signup")));
    expect(answers.filter((a) => a === "wrong")).toHaveLength(4);
    expect(await finishCode(db, m.attempt, m.code, "signup")).toBe("expired");
    expect(await finishCode(db, "someone else", m.code, "signup")).toBe("expired");
    const late = await signup();
    await db.update(loginCodes).set({ expiresAt: sql`now() - interval '1 second'` });
    expect(await finishCode(db, late.attempt, late.code, "signup")).toBe("expired");
  });
  it("limits emails per address and per connection", async () => {
    for (let i = 0; i < LIMITS.email15; i++) await reset();
    expect(await makeCode(db, "NOURA@example.com", "2.2.2.2", { purpose: "reset" })).toBeNull();
    for (let i = LIMITS.email15; i < LIMITS.fromHour; i++) await reset(`a${i}@example.com`);
    expect(await makeCode(db, "new@example.com", IP, { purpose: "reset" })).toBeNull();
    expect(await makeCode(db, "new@example.com", "3.3.3.3", { purpose: "reset" })).not.toBeNull();
  });
  it("refuses only weak passwords", () => {
    expect(passwordProblem("short")).toBe("short");
    for (const p of ["password1", "Password", "12345678", "aaaaaaaa", N]) expect(passwordProblem(p, N)).toBe("common");
    for (const p of [PASSWORD, "kiwi-lime-snap", "पासवर्ड मेरा"]) expect(passwordProblem(p, N)).toBeNull();
  });
});

describe("signing in", () => {
  it("needs the right password, and slows down guessing", async () => {
    await enter();
    for (let i = 0; i < LIMITS.wrong15; i++) expect(await signIn(db, N, `wrong ${i}`, `9.9.9.${i}`, true)).toBe("wrong");
    expect(await signIn(db, N, PASSWORD, IP, true)).toBe("slow");
    expect(await signIn(db, "nobody@example.com", PASSWORD, IP, true)).toBe("wrong"); // says the same as a wrong password
    await db.update(signInTries).set({ createdAt: sql`now() - interval '16 minutes'` });
    expect(await openIt(N)).not.toBeNull();
  });
  it("does not count correct passwords as tries", async () => {
    await enter();
    for (let i = 0; i < LIMITS.wrong15 + 2; i++) expect(await openIt(N)).not.toBeNull();
    expect(await db.select().from(signInTries)).toHaveLength(0);
  });
  it("signs out, and ends a short sign-in after a day", async () => {
    const a = await enter(), b = (await openIt(N))!;
    await endSession(db, a);
    expect(await whoIs(db, a)).toBeNull();
    expect(await whoIs(db, b)).not.toBeNull();
    expect(await whoIs(db, "made-up")).toBeNull();
    await db.delete(sessions);
    await signIn(db, N, PASSWORD, IP, false);
    const [s] = await db.select().from(sessions);
    expect(Math.round((s.expiresAt.getTime() - Date.now()) / 3_600_000)).toBe(24);
  });
  it("sets a new password with a code, and signs out everyone else", async () => {
    const thief = await enter(), m = await reset();
    expect(await finishCode(db, m.attempt, m.code, "signup")).toBe("wrong"); // a reset code cannot be used for signing up
    const r = await finishCode(db, m.attempt, m.code, "reset", "brand new kiwi") as { session: string };
    expect(await whoIs(db, r.session)).not.toBeNull();
    expect(await whoIs(db, thief)).toBeNull();
    expect(await openIt(N)).toBeNull();
    expect(await openIt(N, "brand new kiwi")).not.toBeNull();
    expect((await reset("nobody@example.com")).send).toBe(false);
  });
  it("changes the password only with the old one, and keeps this device", async () => {
    const here = await enter(), there = (await openIt(N))!, who = (await whoIs(db, here))!;
    expect(await confirmPassword(db, who, "wrong one", IP)).toBe("wrong");
    expect(await confirmPassword(db, who, PASSWORD, IP)).toBe("right");
    await changePassword(db, who.id, here, "brand new kiwi");
    expect(await whoIs(db, here)).not.toBeNull();
    expect(await whoIs(db, there)).toBeNull();
    expect(await openIt(N, "brand new kiwi")).not.toBeNull();
  });
  it("lets an account from before passwords set one", async () => {
    await db.insert(customers).values({ email: N });
    expect(await signIn(db, N, "", IP, true)).toBe("wrong");
    const m = await reset();
    expect(m.send).toBe(true);
    await finishCode(db, m.attempt, m.code, "reset", PASSWORD);
    expect(await openIt(N)).not.toBeNull();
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
