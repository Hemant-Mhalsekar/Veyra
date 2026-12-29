/** Which little pictures belong to which flavour. */
export const FRUITS = ["mango", "apple", "kiwi", "pineapple", "banana"] as const;
export type Fruit = (typeof FRUITS)[number];
const PIECE: Record<Fruit, string> = { mango: "dried-mango-chunk", apple: "dried-apple-dice", kiwi: "dried-kiwi-chip", pineapple: "dried-pineapple-chunk", banana: "dried-banana-chip" };

const isFruit = (flavour: string | null | undefined): flavour is Fruit => FRUITS.includes(flavour as Fruit);
/** One fruit for a single flavour, all five for mixed pouches and bundles. */
export const fruitsIn = (flavour: string | null | undefined): Fruit[] => (isFruit(flavour) ? [flavour] : [...FRUITS]);
export const sliceImage = (fruit: Fruit) => `/img/slice-${fruit}.webp`;
export const pieceImage = (fruit: Fruit) => `/img/${PIECE[fruit]}.webp`;
