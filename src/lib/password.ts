import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/** Server only. Scrypt is slow and hungry for memory on purpose: a stolen list of these cannot be guessed quickly. */
const COST = 2 ** 15, SIZE = 32;
const stretch = (password: string, salt: Buffer, N: number) => new Promise<Buffer>((done, fail) =>
  scrypt(password.normalize("NFKC"), salt, SIZE, { N, r: 8, p: 1, maxmem: 256 * N * 8 }, (error, key) => (error ? fail(error) : done(key))));

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `scrypt.${COST}.${salt.toString("base64url")}.${(await stretch(password, salt, COST)).toString("base64url")}`;
}
export async function checkPassword(password: string, saved: string) {
  const [kind, cost, salt, key] = saved.split(".");
  if (kind !== "scrypt" || !key) return false;
  const theirs = Buffer.from(key, "base64url"), ours = await stretch(password, Buffer.from(salt, "base64url"), Number(cost));
  return ours.length === theirs.length && timingSafeEqual(ours, theirs);
}
