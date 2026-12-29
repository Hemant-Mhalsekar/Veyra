/** Which little pictures belong to which flavour. */
const PIECE: Record<string, string> = { mango: "dried-mango-chunk", apple: "dried-apple-dice", kiwi: "dried-kiwi-chip", pineapple: "dried-pineapple-chunk", banana: "dried-banana-chip" };
const FRESH: Record<string, [string, string]> = {
  mango: ["fruit-mango-slice", "fruit-mango"], apple: ["fruit-apple-slice", "fruit-apple"], kiwi: ["fruit-kiwi-half", "dried-kiwi-chip"],
  pineapple: ["fruit-pineapple-slice", "fruit-pineapple"], banana: ["fruit-banana", "dried-banana-chip"],
};

/** Freeze-dried pieces of a flavour. Mixed pouches and bundles get all five. */
export const piecesOf = (flavour: string | null) => (flavour && PIECE[flavour] ? [PIECE[flavour]] : Object.values(PIECE));
/** Three pictures to float around a flavour: a slice, the fruit, and a dried piece. */
export const floatersOf = (flavour: string | null): [string, string, string] =>
  flavour && FRESH[flavour] ? [...FRESH[flavour], PIECE[flavour]] : ["fruit-kiwi-half", "fruit-mango", "fruit-apple-slice"];
