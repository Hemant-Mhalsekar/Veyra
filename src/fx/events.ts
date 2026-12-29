import type { JuiceName } from "./juice";

export type Splash = { x: number; y: number; flavour: JuiceName; power: number };

/** Anything on the page can ask for a splash at a point on the screen. The section under that point answers. */
export const splashAt = (detail: Splash) => dispatchEvent(new CustomEvent("veyra:splash", { detail }));
export function onSplash(run: (splash: Splash) => void) {
  const listen = (e: Event) => run((e as CustomEvent<Splash>).detail);
  addEventListener("veyra:splash", listen);
  return () => removeEventListener("veyra:splash", listen);
}

const FRUIT = ["fruit-apple", "fruit-mango", "fruit-kiwi-half", "fruit-banana", "fruit-pineapple-slice", "fruit-apple-slice", "dried-kiwi-chip", "dried-mango-chunk"];

/** A happy shower of fruit from the top of the screen. */
export function fruitRain(count = 22) {
  if (!document.documentElement.classList.contains("motion")) return;
  for (let i = 0; i < count; i++) {
    const size = 44 + Math.random() * 62, name = FRUIT[i % FRUIT.length], x = Math.random() * (innerWidth - size), floor = innerHeight - size * 0.85;
    const img = Object.assign(new Image(), { src: `/img/${name}.webp`, className: "flyer", width: size, alt: "" });
    document.body.append(img);
    const turn = (Math.random() - 0.5) * 540, drift = (Math.random() - 0.5) * 160;
    const at = (y: number, k: number, offset: number, easing: string) => ({ transform: `translate(${x + drift * k}px,${y}px) rotate(${turn * k}deg)`, offset, easing });
    img.animate([
      at(-size * 1.5, 0, 0, "cubic-bezier(.5,0,.9,.6)"), at(floor, 0.5, 0.4, "cubic-bezier(.1,.5,.4,1)"), at(floor - 130, 0.68, 0.56, "cubic-bezier(.6,0,.9,.5)"),
      at(floor, 0.84, 0.72, "cubic-bezier(.1,.5,.4,1)"), at(floor - 34, 0.92, 0.79, "cubic-bezier(.6,0,.9,.5)"), at(floor, 1, 0.86, "ease-in"), at(innerHeight + size, 1.05, 1, "linear"),
    ], { duration: 2300 + Math.random() * 700, delay: Math.random() * 650, fill: "backwards" }).finished.catch(() => undefined).finally(() => img.remove());
  }
}

export type Ripple = { x: number; y: number; force: number };

/** A drop fell onto the liquid edge of a section. */
export const rippleAt = (detail: Ripple) => dispatchEvent(new CustomEvent("veyra:ripple", { detail }));
export function onRipple(run: (ripple: Ripple) => void) {
  const listen = (e: Event) => run((e as CustomEvent<Ripple>).detail);
  addEventListener("veyra:ripple", listen);
  return () => removeEventListener("veyra:ripple", listen);
}
