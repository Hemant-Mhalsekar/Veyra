"use client";
import { useEffect, useImperativeHandle, useRef, useState } from "react";
import { floatersOf } from "@/lib/fruit";
import { Drift, type Floating } from "./drift";

const flavour = (f: string): Floating[] => {
  const [slice, fruit, dried] = floatersOf(f);
  return [{ img: slice, at: "R", top: 24, size: 124, phone: true }, { img: fruit, at: "L", top: 84, size: 112 }, { img: dried, at: "R", top: 88, size: 58, far: true }];
};
/** What floats beside each scene of the home story. Few on purpose: the pouches are the stars. */
const SETS: Record<string, Floating[]> = {
  0: [{ img: "fruit-kiwi-half", at: "L", top: 24, size: 118, phone: true }, { img: "fruit-banana", at: "R", top: 21, size: 128, phone: true }, { img: "fruit-apple-slice", at: "R", top: 86, size: 62, far: true }],
  1: [{ img: "fruit-mango", at: "L", top: 26, size: 124, phone: true }, { img: "fruit-mango-slice", at: "R", top: 72, size: 118 }, { img: "dried-mango-chunk", at: "R", top: 22, size: 58, far: true }],
  2: [{ img: "fruit-pineapple", at: "L", top: 80, size: 128 }, { img: "fruit-apple-slice", at: "L", top: 20, size: 66, far: true }],
  3: [{ img: "fruit-kiwi-half", at: "R", top: 20, size: 108, phone: true }, { img: "dried-kiwi-chip", at: "R", top: 86, size: 66, far: true }],
  4: [{ img: "fruit-pineapple-slice", at: "L", top: 25, size: 108 }, { img: "fruit-apple-slice", at: "R", top: 25, size: 108 }],
  apple: flavour("apple"), kiwi: flavour("kiwi"), mango: flavour("mango"), pineapple: flavour("pineapple"), banana: flavour("banana"), mixed: flavour("mixed"),
};
export type SceneFruitHandle = { show: (key: string) => void };

/** Swaps the floating fruit: the old set drifts out of the sides while the new one drifts in. */
export function SceneFruit({ ref }: { ref: React.Ref<SceneFruitHandle> }) {
  const [[now, before], set] = useState<[string, string | null]>(["0", null]), key = useRef("0");
  useImperativeHandle(ref, () => ({ show: (next) => { if (next === key.current) return; const old = key.current; key.current = next; set([next, old]); } }), []);
  useEffect(() => {
    if (!before) return;
    const done = setTimeout(() => set(([n]) => [n, null]), 800);
    return () => clearTimeout(done);
  }, [now, before]);
  return <>{before && <Drift key={before} items={SETS[before]} className="leaving" />}<Drift key={now} items={SETS[now]} className="arriving" /></>;
}
