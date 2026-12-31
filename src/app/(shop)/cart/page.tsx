import type { Metadata } from "next";
import { CartView } from "@/components/cart-view";
import { Reveal } from "@/components/reveal";
import { Edge } from "@/components/edge";
import { Letters } from "@/components/ui";
import { copy } from "@/content/en";
import { getCatalogue } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default async function Cart() {
  return <div className="light wet min-h-[80svh] pb-40 pt-14"><Edge colour="var(--color-forest)" /><div className="wrap"><Reveal as="h1" className="heading"><Letters text={copy.cart.title} /></Reveal><CartView items={await getCatalogue()} /></div></div>;
}
