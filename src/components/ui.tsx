import { Fragment } from "react";
import { formatMoney, MARKET_CODES, type Market } from "@/lib/markets";

/** Both prices are in the page; CSS shows the one for the chosen country. That keeps every page fast and static. */
export function Price({ amounts, className }: { amounts: Record<Market, number>; className?: string }) {
  return <span className={`tabular-nums ${className ?? ""}`}>{MARKET_CODES.map((m) => <span key={m} data-m={m}>{formatMoney(amounts[m], m)}</span>)}</span>;
}

const STOPS = { fruit: ["#D93829", "#E8762F", "#5B9E35", "#8C5A3C"], glow: ["#F5E6C8", "#D4C26A", "#F2994A"], fresh: ["#A8CFBC", "#7CC957", "#D4C26A"] };
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
function blend(stops: string[], t: number) {
  const x = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), a = hex(stops[i]), b = hex(stops[i + 1]);
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * (x - i))).join(" ")})`;
}

/** Splits a headline into letters so it can bounce in. Words between *stars* get the fruit colours. */
export function Letters({ text, tone = "fruit" }: { text: string; tone?: keyof typeof STOPS }) {
  let n = 0;
  const words = text.split("*").flatMap((part, k) => part.trim().split(/\s+/).filter(Boolean).map((word) => ({ word, bright: k % 2 === 1, part: k })));
  const total = (part: number) => words.filter((w) => w.part === part).reduce((s, w) => s + w.word.length, 0);
  const seen: Record<number, number> = {};
  return (
    <>
      <span className="sr-only">{text.replaceAll("*", "")}</span>
      <span className="letters" aria-hidden>
        {words.map(({ word, bright, part }, w) => (
          <Fragment key={w}>{w > 0 && " "}<span>
            {[...word].map((letter, i) => {
              const at = seen[part] = (seen[part] ?? -1) + 1;
              return <i key={i} style={{ "--n": n++, color: bright ? blend(STOPS[tone], at / Math.max(1, total(part) - 1)) : undefined } as React.CSSProperties}>{letter}</i>;
            })}
          </span></Fragment>
        ))}
      </span>
    </>
  );
}

const PATHS = {
  bag: "M6 8h12l1 12H5L6 8Zm3 0V7a3 3 0 0 1 6 0v1", plus: "M12 5v14M5 12h14", minus: "M5 12h14", left: "M19 12H5m6-6-6 6 6 6", right: "M5 12h14m-6-6 6 6-6 6",
  home: "M4 11 12 4l8 7v8.5h-5.500V14h-5v5.500H4V11Z", shop: "M5 5h5.500v5.500H5V5Zm8.500 0H19v5.500h-5.500V5ZM5 13.500h5.500V19H5v-5.500Zm8.500 0H19V19h-5.500v-5.500Z", pin: "M12 21s-6.500-5.700-6.500-11a6.500 6.500 0 0 1 13 0c0 5.300-6.500 11-6.500 11Zm0-8.700a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600Z",
  search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm4.8 11.3L20 20", person: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM4.5 20c.6-3.6 3.6-5.5 7.5-5.5s6.9 1.9 7.5 5.5", check: "m5 12.5 4.5 4.5L19 7.5",
  down: "M12 5v14m-6-6 6 6 6-6", menu: "M4 8h16M4 16h16", close: "m6 6 12 12M18 6 6 18", zoom: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 4 4M11 8v6M8 11h6",
};
export function Icon({ name, size = 22 }: { name: keyof typeof PATHS; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={PATHS[name]} /></svg>;
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-display text-xl tracking-wide text-gold">
      <svg width="26" height="22" viewBox="0 0 26 22" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden>
        <path d="M1 2 9 6.5 13 14l4-7.5L25 2l-3 9.5-9 9-9-9L1 2Zm8 4.5L8 14m9-7.5 1 7.5M13 14v6.5" />
      </svg>
      VEYRA
    </span>
  );
}
