import type { Metadata } from "next";
import { CartView } from "@/components/cart-view";
import { Reveal } from "@/components/reveal";
import { Drift } from "@/components/drift";
import { Liquid } from "@/components/liquid";
import { Letters } from "@/components/ui";
import { copy } from "@/content/en";
import { getCatalogue } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default async function Cart() {
  return <div className="light wet min-h-[80svh] pb-40 pt-14"><Liquid colours={["apple", "mango", "kiwi"]} pool="forest" /><Drift items={[["fruit-apple", "48%", "4%", 100, 90, true], ["fruit-kiwi-half", "3%", "78%", 110, 120], ["fruit-banana", "90%", "74%", 130, 150]]} /><div className="wrap"><Reveal as="h1" className="heading"><Letters text={copy.cart.title} /></Reveal><CartView items={await getCatalogue()} /></div></div>;
}
