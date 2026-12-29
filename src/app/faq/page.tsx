import type { Metadata } from "next";
import { FloatingSlices } from "@/components/floating-slices";
import { Edge } from "@/components/edge";
import { Faq } from "@/components/faq";
import { Contact } from "@/components/forms";
import { Reveal } from "@/components/reveal";
import { Letters } from "@/components/ui";
import { copy } from "@/content/en";

export const metadata: Metadata = { title: "FAQ and contact", description: "What is in a pouch, how to keep it crunchy, and how to reach us." };


export default function FaqPage() {
  return (
    <div className="light wet min-h-[88svh] pb-40 pt-16">
      <FloatingSlices fruits={["pineapple", "kiwi", "mango", "apple", "banana"]} />
      <Edge colour="var(--color-forest)" />
      <div className="wrap grid items-start gap-14 lg:grid-cols-[1.25fr_1fr]">
      <div><Reveal as="h1" className="heading mb-8"><Letters text={copy.faqTitle} /></Reveal><Faq /></div>
      <Reveal n={2} className="rise dark rounded-[2rem] p-7 shadow-deep sm:p-9 lg:sticky lg:top-24"><h2 className="text-3xl text-gold">{copy.contact.title}</h2><Contact /></Reveal>
    </div></div>
  );
}
