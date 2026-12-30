"use client";
import { useState } from "react";
import type { Item } from "@/lib/catalogue-query";
import { CrunchTray } from "./crunch-tray";
import { RubKiwi } from "./rub-kiwi";
import { SwipeHero } from "./swipe-hero";
import { TearPouch } from "./tear-pouch";

/** The phone's own home page: things to swipe, tear, rub and tilt instead of a long scroll. */
export function PhoneHome({ items }: { items: Item[] }) {
  const [index, setIndex] = useState(0);
  return <><SwipeHero items={items} index={index} onChange={setIndex} /><TearPouch item={items[index]} /><RubKiwi /><CrunchTray /></>;
}
