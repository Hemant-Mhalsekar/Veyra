import Image from "next/image";
import Link from "next/link";
import { ViewTransition } from "react";
import { copy } from "@/content/en";
import type { Item } from "@/lib/catalogue-query";
import { AddButton } from "./add-button";
import { Reveal } from "./reveal";
import { Tilt } from "./tilt";
import { Price } from "./ui";

const PIECE: Record<string, string> = { mango: "mango-chunk", apple: "apple-dice", kiwi: "kiwi-chip", pineapple: "pineapple-chunk", banana: "banana-chip" };
const SPOTS = [["-8.2rem", "-3.4rem", "-40deg"], ["8.2rem", "-3.8rem", "50deg"], ["-9rem", "2.6rem", "30deg"], ["9rem", "2.2rem", "-60deg"], ["-5.2rem", "-7rem", "80deg"], ["5.4rem", "-7.2rem", "-20deg"]];

export function Pieces({ flavour }: { flavour: string | null }) {
  const kinds = flavour && PIECE[flavour] ? [PIECE[flavour]] : Object.values(PIECE);
  return SPOTS.map(([x, y, r], n) => (
    // eslint-disable-next-line @next/next/no-img-element -- tiny decorative cutouts, already the right size
    <img key={n} src={`/img/dried-${kinds[n % kinds.length]}.webp`} alt="" loading="lazy" className="piece" style={{ "--x": x, "--y": y, "--r": r, "--n": n } as React.CSSProperties} />
  ));
}

/** A blot of juice that bursts open behind the pouch. */
function Splat({ colour }: { colour: string }) {
  return (
    <svg className="splat" viewBox="0 0 400 320" fill={colour} aria-hidden>
      <path d="M203 38c22-2 27 26 48 28 23 3 38-24 60-13 24 12 6 38 18 57 12 18 47 13 50 38 3 27-34 25-43 46-8 20 18 42 2 60-18 20-42-6-66 0-22 6-24 40-50 43-28 3-28-32-52-39-24-7-46 21-68 7-23-15 1-42-10-64-10-19-50-12-53-39-3-28 37-24 48-45 10-20-15-46 4-63 21-19 43 9 66 3 21-6 23-17 46-19Z" />
      <circle cx="42" cy="82" r="13" /><circle cx="366" cy="72" r="10" /><circle cx="352" cy="262" r="15" /><circle cx="60" cy="258" r="10" /><circle cx="205" cy="12" r="8" /><circle cx="24" cy="112" r="6" />
    </svg>
  );
}

export function ProductCard({ item, n = 0 }: { item: Item; n?: number }) {
  const bundle = item.kind === "bundle";
  return (
    <Reveal as="article" n={n % 3} className="rise h-full">
      <Tilt data-juice={item.model ?? "mango"} className={`card relative flex h-full flex-col p-6 ${bundle ? "bg-forest! text-cream" : ""}`}>
        <div className="card-art h-72">
          <Splat colour={bundle ? "#d4c26a" : item.colour} />
          <Pieces flavour={item.model} />
          <ViewTransition name={`pouch-${item.slug}`} share="morph" default="none">
          <Image src={item.image} alt="" width={bundle ? 960 : 400} height={bundle ? 400 : 480} sizes="(max-width: 700px) 80vw, 380px" className={`pouch w-auto ${bundle ? "max-h-56 max-w-full object-contain" : "h-72"}`} />
          </ViewTransition>
        </div>
        <p className={`eyebrow mt-4 ${bundle ? "text-gold" : "text-moss"}`}>{item.label}</p>
        <h3 className="mt-1 text-[1.65rem]"><Link href={`/shop/${item.slug}`} prefetch className="after:absolute after:inset-0 after:rounded-[2rem]">{item.name}</Link></h3>
        <p className={`mt-2 text-[0.9375rem] ${bundle ? "text-mint" : "text-moss"}`}>{item.tagline}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-6">
          <Price amounts={item.price} className="text-xl font-semibold" />
          <AddButton item={item} label={copy.product.add} className="relative z-10 px-5!" />
        </div>
      </Tilt>
    </Reveal>
  );
}
