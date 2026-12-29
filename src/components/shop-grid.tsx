"use client";
import { useRef, useState } from "react";
import { copy } from "@/content/en";

type Filter = keyof typeof copy.shop.filters;

/** Filters what is already on the page. Where the browser can, cards glide to their new places. */
export function ShopGrid({ cards }: { cards: { id: string; bundle: boolean; node: React.ReactNode }[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const grid = useRef<HTMLDivElement>(null);
  const shown = cards.filter((c) => filter === "all" || c.bundle === (filter === "bundles"));
  const change = async (f: Filter) => {
    const { flushSync } = await import("react-dom");
    if (!document.startViewTransition || !document.documentElement.classList.contains("motion")) return setFilter(f);
    const name = (on: boolean) => grid.current?.querySelectorAll<HTMLElement>("[data-card]").forEach((el) => {
      el.style.viewTransitionName = on ? `card-${el.dataset.card}` : "";
      el.style.setProperty("view-transition-class", on ? "shuffle" : "");
    });
    name(true);
    document.startViewTransition(() => { flushSync(() => setFilter(f)); name(true); }).finished.finally(() => name(false));
  };
  return (
    <>
      <div role="group" aria-label="Filter" className="mt-8 flex flex-wrap gap-2">
        {(Object.keys(copy.shop.filters) as Filter[]).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => change(f)}
            className="btn btn-line aria-pressed:bg-forest! aria-pressed:text-cream">{copy.shop.filters[f]}</button>
        ))}
      </div>
      <div ref={grid} className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((c) => <div key={c.id} id={c.id === "family-pack" ? "bundles" : undefined} data-card={c.id} className="scroll-mt-24">{c.node}</div>)}
      </div>
    </>
  );
}
