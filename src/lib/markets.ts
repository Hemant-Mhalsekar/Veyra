/** The two shops. Money is always stored as whole minor units: fils (KWD) or paise (INR). */
export const MARKETS = {
  kw: { code: "kw", name: "Kuwait", currency: "KWD", minor: 1000 },
  in: { code: "in", name: "India", currency: "INR", minor: 100 },
} as const;

export type Market = keyof typeof MARKETS;
export const MARKET_CODES = Object.keys(MARKETS) as Market[];
export const DEFAULT_MARKET: Market = "kw";
export const MARKET_COOKIE = "veyra_market";

export const isMarket = (value: unknown): value is Market =>
  typeof value === "string" && Object.hasOwn(MARKETS, value);

/** 2250 fils -> "2.250 KWD", 62000 paise -> "₹620". Works on integers, so nothing is ever rounded. */
export function formatMoney(amount: number, market: Market): string {
  if (!Number.isSafeInteger(amount)) throw new Error("Money must be a whole number of minor units");
  const { minor } = MARKETS[market];
  const sign = amount < 0 ? "-" : "";
  const whole = Math.floor(Math.abs(amount) / minor);
  const rest = Math.abs(amount) % minor;
  if (market === "kw") return `${sign}${whole.toLocaleString("en-US")}.${String(rest).padStart(3, "0")} KWD`;
  return `${sign}₹${whole.toLocaleString("en-IN")}${rest ? `.${String(rest).padStart(2, "0")}` : ""}`;
}

/** A cookie the page can read. It only means "someone may be signed in", the real sign-in cookie is hidden from scripts. */
export const SIGNED_IN = "veyra_in";
