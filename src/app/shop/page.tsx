import type { Metadata } from "next";
import { Drift } from "@/components/drift";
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
      <Liquid colours={["mango", "apple", "kiwi", "pineapple"]} pool="forest" />
      <Drift items={[["fruit-banana", "-2%", "38%", 150, 160], ["fruit-pineapple-slice", "93%", "52%", 140, 220], ["fruit-apple-slice", "-1%", "72%", 130, 180]]} />
      <div className="wrap relative">
      <div className="tumble" aria-hidden>{["pineapple", "apple", "mango", "kiwi-half", "banana"].map((f, n) => (
        // eslint-disable-next-line @next/next/no-img-element -- small decorative cutouts, already the right size
        <img key={f} src={`/img/fruit-${f}.webp`} alt="" style={{ "--n": n } as React.CSSProperties} />
      ))}</div>
      <Reveal as="h1" className="heading"><Letters text={copy.shop.title} /></Reveal>
      <Reveal className="rise mt-3 text-lg text-moss">{copy.shop.text}</Reveal>
      <ShopGrid cards={items.map((item, n) => ({ id: item.slug, bundle: item.kind === "bundle", node: <ProductCard item={item} n={n} /> }))} />
    </div></div>
  );
}
