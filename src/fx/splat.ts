export const JUICE = { apple: "#e0402f", kiwi: "#74c043", mango: "#f5a044", pineapple: "#f7cf55", banana: "#f0dc9a", mixed: "#38a37c" } as const;
export type JuiceName = keyof typeof JUICE;

/** One closed blot with rounded fingers. Every splash gets its own shape. */
function blot(size: number) {
  const fingers = 9 + Math.floor(Math.random() * 3), turn = Math.random() * 6.28, points: [number, number][] = [];
  const put = (angle: number, r: number) => points.push([size * (1 + Math.cos(angle) * r), size * (1 + Math.sin(angle) * r * 0.9)]);
  for (let i = 0; i < fingers; i++) {
    const a = turn + ((i + (Math.random() - 0.5) * 0.35) / fingers) * Math.PI * 2, step = Math.PI / fingers, long = i % 2 ? 0.62 + Math.random() * 0.12 : 0.8 + Math.random() * 0.18, wide = 0.075 / long;
    put(a - step, 0.46 + Math.random() * 0.05);
    put(a - wide * 1.25, 0.56); put(a - wide * 1.45, long * 0.9); put(a, long); put(a + wide * 1.45, long * 0.9); put(a + wide * 1.25, 0.56);
  }
  const n = points.length, at = (i: number) => points[(i + n) % n], f = (v: number) => v.toFixed(1);
  let d = `M${f(points[0][0])} ${f(points[0][1])}`;
  for (let i = 0; i < n; i++) {
    const [p, a, b, q] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(a[0] + (b[0] - p[0]) / 6)} ${f(a[1] + (b[1] - p[1]) / 6)} ${f(b[0] - (q[0] - a[0]) / 6)} ${f(b[1] - (q[1] - a[1]) / 6)} ${f(b[0])} ${f(b[1])}`;
  }
  return `${d}Z`;
}

/**
 * A soft blot of juice that opens behind a product and fades. It is a backdrop: no flying drops, gone in about a second.
 * x and y are measured from the corner of `box`, which has to sit behind the content.
 */
export function splat(box: HTMLElement, x: number, y: number, name: JuiceName, power = 1) {
  if (box.childElementCount > 7) return;
  const half = Math.round((innerWidth < 760 ? 92 : 150) * power), svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  svg.setAttribute("viewBox", `0 0 ${half * 2} ${half * 2}`);
  svg.setAttribute("class", "blot");
  svg.style.cssText = `width:${half * 2}px;left:${x - half}px;top:${y - half}px`;
  path.setAttribute("d", blot(half));
  path.setAttribute("fill", JUICE[name]);
  svg.append(path);
  box.append(svg);
  const turn = (Math.random() < 0.5 ? -1 : 1) * 24;
  svg.animate([
    { transform: `scale(.12) rotate(${turn}deg)`, opacity: 0.85, easing: "cubic-bezier(.15,.9,.3,1.18)" },
    { transform: "scale(1) rotate(0deg)", opacity: 0.72, offset: 0.36, easing: "ease-in" },
    { transform: "translateY(3px) scale(1.01)", opacity: 0.6, offset: 0.58, easing: "ease-in" },
    { transform: "translateY(16px) scale(1.03)", opacity: 0 },
  ], { duration: 1250 }).finished.catch(() => undefined).finally(() => svg.remove());
}
