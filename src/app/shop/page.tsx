import type { Metadata } from "next";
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
    <div className="light py-16"><div className="wrap">
      <Reveal as="h1" className="heading"><Letters text={copy.shop.title} /></Reveal>
      <Reveal className="rise mt-3 text-lg text-moss">{copy.shop.text}</Reveal>
      <ShopGrid cards={items.map((item, n) => ({ id: item.slug, bundle: item.kind === "bundle", node: <ProductCard item={item} n={n} /> }))} />
    </div></div>
  );
}
