import Image from "next/image";
import Link from "next/link";
import { copy } from "@/content/en";
import type { Item } from "@/lib/catalogue-query";
import { AddButton } from "./add-button";
import { Reveal } from "./reveal";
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

export function ProductCard({ item, n = 0 }: { item: Item; n?: number }) {
  const bundle = item.kind === "bundle";
  return (
    <Reveal as="article" n={n % 3} className="rise h-full">
      <div className={`card relative flex h-full flex-col p-6 ${bundle ? "bg-forest! text-cream" : ""}`}>
        <div className="card-art h-72">
          <Pieces flavour={item.model} />
          <Image src={item.image} alt="" width={bundle ? 960 : 400} height={bundle ? 400 : 480} sizes="(max-width: 700px) 80vw, 380px" className={`pouch w-auto ${bundle ? "max-h-56 max-w-full object-contain" : "h-72"}`} />
        </div>
        <p className={`eyebrow mt-4 ${bundle ? "text-gold" : "text-moss"}`}>{item.label}</p>
        <h3 className="mt-1 text-[1.65rem]"><Link href={`/shop/${item.slug}`} className="after:absolute after:inset-0 after:rounded-[2rem]">{item.name}</Link></h3>
        <p className={`mt-2 text-[0.9375rem] ${bundle ? "text-mint" : "text-moss"}`}>{item.tagline}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-6">
          <Price amounts={item.price} className="text-xl font-semibold" />
          <AddButton item={item} label={copy.product.add} className="relative z-10 px-5!" />
        </div>
      </div>
    </Reveal>
  );
}
