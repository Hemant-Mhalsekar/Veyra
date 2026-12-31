import type { Metadata } from "next";
import { Edge } from "@/components/edge";
import { FloatingSlices } from "@/components/floating-slices";
import { Confirmed } from "@/components/orders";
import { Reveal } from "@/components/reveal";
import { Letters } from "@/components/ui";
import { copy } from "@/content/en";

export const metadata: Metadata = { title: "Order confirmed", description: "Your order is saved.", robots: { index: false } };

export default function Page() {
  return (
    <div className="light wet min-h-[80svh] pb-40 pt-14">
      <FloatingSlices fruits={["mango", "kiwi", "apple", "pineapple", "banana"]} />
      <Edge colour="var(--color-forest)" />
      <div className="wrap">
        <Reveal as="h1" className="heading text-center"><Letters text={copy.confirmed.title} /></Reveal>
        <Confirmed />
      </div>
    </div>
  );
}
