import type { Metadata } from "next";
import { Edge } from "@/components/edge";
import { FloatingSlices } from "@/components/floating-slices";
import { Track } from "@/components/orders";
import { Reveal } from "@/components/reveal";
import { Letters } from "@/components/ui";
import { copy } from "@/content/en";

export const metadata: Metadata = { title: "Track an order", description: "Follow your pouches home.", robots: { index: false } };

export default function Page() {
  return (
    <div className="light wet min-h-[80svh] pb-40 pt-14">
      <FloatingSlices fruits={["mango", "kiwi", "apple", "pineapple", "banana"]} />
      <Edge colour="var(--color-forest)" />
      <div className="wrap">
        <Reveal as="h1" className="heading text-center"><Letters text={copy.track.title} /></Reveal>
        <p className="mt-3 text-center text-lg text-moss">{copy.track.text}</p>
        <Track />
      </div>
    </div>
  );
}
