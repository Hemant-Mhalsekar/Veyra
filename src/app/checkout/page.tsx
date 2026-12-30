import type { Metadata } from "next";
import { Edge } from "@/components/edge";
import { FloatingSlices } from "@/components/floating-slices";
import { Checkout } from "@/components/checkout";
import { Reveal } from "@/components/reveal";
import { Letters } from "@/components/ui";
import { copy } from "@/content/en";
import { getCatalogue } from "@/lib/catalogue";
import { paymentsOn } from "@/lib/razorpay";

export const metadata: Metadata = { title: "Checkout", description: "Tell us where your fruit should go.", robots: { index: false } };

export default async function Page() {
  return (
    <div className="light wet min-h-[80svh] pb-40 pt-14">
      <FloatingSlices fruits={["mango", "kiwi", "apple", "pineapple", "banana"]} />
      <Edge colour="var(--color-forest)" />
      <div className="wrap">
        <Reveal as="h1" className="heading "><Letters text={copy.checkout.title} /></Reveal>
        <Checkout items={await getCatalogue()} pays={paymentsOn()} />
      </div>
    </div>
  );
}
