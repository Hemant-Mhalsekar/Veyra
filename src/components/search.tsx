"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { copy } from "@/content/en";
import type { Item } from "@/lib/catalogue-query";
import { Icon, Price } from "./ui";

export type Found = Pick<Item, "slug" | "name" | "tagline" | "label" | "image" | "model" | "price" | "kind">;

export function Search({ items, open, onClose }: { items: Found[]; open: boolean; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), [q, setQ] = useState("");
  useEffect(() => { if (open) box.current?.showModal(); else box.current?.close(); }, [open]);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = items.filter((i) => words.every((w) => `${i.name} ${i.tagline} ${i.label} ${i.kind} ${i.model ?? "bundle all five"}`.toLowerCase().includes(w)));
  return (
    <dialog ref={box} aria-label={copy.search.title} onClose={() => { onClose(); setQ(""); }} onClick={(e) => { if (e.target === box.current) onClose(); }} className="search light w-[min(42rem,calc(100%-2rem))] rounded-[2rem] p-5 text-forest shadow-deep sm:p-7">
      <div className="flex items-center gap-2">
        <Icon name="search" /><input autoFocus type="text" enterKeyHint="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={copy.search.title} placeholder={copy.search.placeholder} className="min-h-12 min-w-0 flex-1 bg-transparent text-xl outline-none placeholder:text-moss/60" />
        <button type="button" aria-label={copy.search.close} onClick={onClose} className="grid size-11 place-items-center rounded-full hover:bg-forest/10"><Icon name="close" /></button>
      </div>
      <ul className="mt-3 grid max-h-[60svh] gap-1 overflow-y-auto border-t border-forest/15 pt-3" data-lenis-prevent>
        {hits.map((i, n) => (
          <li key={i.slug} className="swap" style={{ animationDelay: `${n * 35}ms` }}>
            <Link href={`/shop/${i.slug}`} onClick={onClose} className="group flex items-center gap-4 rounded-2xl p-2 hover:bg-forest/8">
              <Image src={i.image} alt="" width={120} height={144} sizes="64px" className="size-16 object-contain transition-[scale,rotate] duration-500 ease-spring group-hover:-rotate-6 group-hover:scale-112" />
              <span className="min-w-0 flex-1"><span className="block font-semibold">{i.name}</span><span className="block truncate text-sm text-moss">{i.tagline}</span></span>
              <Price amounts={i.price} className="font-semibold" />
            </Link>
          </li>
        ))}
        {!hits.length && <li className="py-8 text-center text-moss">{copy.search.none.replace("{q}", q)}</li>}
      </ul>
    </dialog>
  );
}
