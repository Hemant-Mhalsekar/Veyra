import type { Metadata } from "next";
import { FloatingSlices } from "@/components/floating-slices";
import { Edge } from "@/components/edge";
import { Liquid } from "@/components/liquid";
import { ProductCard } from "@/components/product-card";
import { Reveal } from "@/components/reveal";
import { ShopGrid } from "@/components/shop-grid";
import { Letters } from "@/components/ui";
import { copy } from "@/content/en";
import { getCatalogue } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Shop", description: copy.shop.text };


export default async function Shop() {
  const items = await getCatalogue();
  return (
    <div className="light wet pb-40 pt-16">
      <Liquid />
      <FloatingSlices fruits={["mango", "kiwi", "apple", "pineapple", "banana"]} />
      <Edge colour="var(--color-forest)" />
      <div className="wrap relative">
      <div className="tumble" aria-hidden>{["pineapple", "apple", "mango", "kiwi", "banana"].map((f, n) => (
        // eslint-disable-next-line @next/next/no-img-element -- small decorative cutouts, already the right size
        <img key={f} src={`/img/slice-${f}.webp`} alt="" style={{ "--n": n } as React.CSSProperties} />
      ))}</div>
      <Reveal as="h1" className="heading"><Letters text={copy.shop.title} /></Reveal>
      <Reveal className="rise mt-3 text-lg text-moss">{copy.shop.text}</Reveal>
      <ShopGrid cards={items.map((item, n) => ({ id: item.slug, bundle: item.kind === "bundle", node: <ProductCard item={item} n={n} /> }))} />
    </div></div>
  );
}
