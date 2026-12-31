import type { Metadata } from "next";
import { Account } from "@/components/account";
import { Edge } from "@/components/edge";
import { FloatingSlices } from "@/components/floating-slices";
import { Reveal } from "@/components/reveal";
import { Letters } from "@/components/ui";
import { copy } from "@/content/en";
import { getCatalogue } from "@/lib/catalogue";

export const metadata: Metadata = { title: "Your account", description: "Your orders and sign-in.", robots: { index: false } };

export default async function Page() {
  return (
    <div className="light wet min-h-[80svh] pb-40 pt-14">
      <FloatingSlices fruits={["mango", "kiwi", "apple", "pineapple", "banana"]} />
      <Edge colour="var(--color-forest)" />
      <div className="wrap">
        <Reveal as="h1" className="heading "><Letters text={copy.account.title} /></Reveal>
        <Account items={await getCatalogue()} />
      </div>
    </div>
  );
}
