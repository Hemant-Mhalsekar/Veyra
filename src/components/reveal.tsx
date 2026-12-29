"use client";
import { useEffect, useRef } from "react";

/** Adds the class "in" the first time this element is seen. The movement itself is CSS. */
export function Reveal({ as: Tag = "div", className = "", n = 0, children, ...rest }: {
  as?: "div" | "h1" | "h2" | "li" | "article"; className?: string; n?: number; children: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLElement>, "children" | "className">) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { el.classList.add("in"); seen.disconnect(); } }, { rootMargin: "0px 0px -8% 0px" });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return <Tag ref={ref as React.Ref<never>} className={className} style={{ "--n": n } as React.CSSProperties} {...rest}>{children}</Tag>;
}
