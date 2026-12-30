import { pieceImage, sliceImage, type Fruit } from "@/lib/fruit";

/*
  Fruit slices that wander through a whole section on slow waves, behind the content.
  They pass faintly behind text, so words stay easy to read.
  Click one: it bursts into freeze-dried cubes, and the slices around it shoot off in every direction.
*/
type Slice = {
  el: HTMLElement; img: HTMLImageElement; fruit: Fruit; next: Fruit | null; size: number; far: boolean; seed: number;
  x: number; y: number; drift: number; vx: number; vy: number; dash: number; turnAt: number; angle: number; spin: number;
  flip: number; dried: boolean; hidden: number; show: number; fade: number;
};
type Cube = { el: HTMLImageElement; owner: Slice; x: number; y: number; vx: number; vy: number; angle: number; spin: number; life: number };
type Box = { l: number; t: number; r: number; b: number };
export type SliceOptions = { fruits: Fruit[]; /** Slices turn into dried pieces as they rise past the middle of the screen. */ dry?: boolean; /** Slices per screen, instead of the usual number. */ perScreen?: number };

const CALM = "h1,h2,h3,h4,p,dt,dd,li,summary,button,[role=group],input";
const CUBE_LIFE = 3.4;

export class Slices {
  private slices: Slice[] = [];
  private cubes: Cube[] = [];
  private words: Box[] = [];
  private w = 1;
  private h = 1;
  private clock = Math.random() * 60;
  private phone = innerWidth < 760;
  private shore = 0;

  constructor(private box: HTMLElement, private section: HTMLElement, private options: SliceOptions) { this.measure(); }

  measure() {
    const { clientWidth: w, clientHeight: h } = this.box, ratioX = w / this.w, ratioY = h / this.h;
    this.phone = innerWidth < 760;
    for (const s of this.slices) { s.x *= ratioX; s.y *= ratioY; }
    this.w = w; this.h = h;
    this.shore = this.section.querySelector(":scope > .edge:not(.edge-hang)") ? 56 : 0; // room for the liquid edge
    const screens = Math.max(0.7, h / innerHeight), each = this.options.perScreen ?? (this.phone ? 3 : 9);
    const want = Math.min(30, Math.round(each * screens));
    while (this.slices.length < want) this.make(this.slices.length, want);
    while (this.slices.length > want) this.slices.pop()!.el.remove();
    this.readText();
  }
  /** Finds where the words are, so slices can turn faint behind them. */
  readText() {
    const at = this.box.getBoundingClientRect();
    const range = document.createRange();
    this.words = [...this.section.querySelectorAll<HTMLElement>(CALM)].filter((e) => !e.closest(".card") && e.offsetWidth && !e.closest("[inert]")).map((e) => {
      range.selectNodeContents(e); // the words themselves, not the empty space after them
      const r = range.getBoundingClientRect();
      return { l: r.left - at.left - 12, t: r.top - at.top - 6, r: r.right - at.left + 12, b: r.bottom - at.top + 6 };
    });
  }
  private make(i: number, total: number) {
    const el = document.createElement("span"), img = new Image(), fruit = this.options.fruits[i % this.options.fruits.length], seed = (i * 0.618034 + 0.31) % 1;
    const far = i % 3 === 2, base = this.phone ? 58 : 104, size = Math.round(base * (far ? 0.5 : 0.78 + ((i * 0.37) % 1) * 0.5));
    img.src = sliceImage(fruit); img.alt = ""; img.draggable = false;
    el.className = far ? "slice far" : "slice"; el.style.width = `${size}px`;
    el.append(img);
    this.box.append(el);
    this.slices.push({
      el, img, fruit, next: null, size, far, seed: seed * 100, x: seed * this.w, y: ((i + 0.5 + (seed - 0.5) * 0.8) / total) * this.h,
      drift: (i % 2 ? 1 : -1) * (far ? 9 : 17) * (0.7 + seed * 0.6), vx: 0, vy: 0, dash: 0, turnAt: 0, angle: seed * 360, spin: 0, flip: 1, dried: false, hidden: 0, show: 0, fade: 1,
    });
  }

  /** Slices spin round one after another and come back as other fruit. */
  change(fruits: Fruit[]) {
    this.options.fruits = fruits;
    this.slices.forEach((s, i) => { const to = fruits[i % fruits.length]; if (to !== s.fruit || s.next) setTimeout(() => { s.next = to; }, i * 55); });
  }

  private under(x: number, y: number) {
    let best: Slice | null = null, near = Infinity;
    for (const s of this.slices) {
      const d = Math.hypot(s.x + this.sway(s).x - x, s.y + this.sway(s).y - y);
      if (!s.hidden && d < Math.max(24, s.size * 0.6) && d < near) { best = s; near = d; }
    }
    return best;
  }
  /** x and y are measured from the corner of the section. */
  over(x: number, y: number) { return this.under(x, y) !== null; }
  poke(x: number, y: number) {
    const hit = this.under(x, y);
    if (!hit) return false;
    this.burst(hit);
    for (const s of this.slices) {
      const at = this.sway(s), dx = s.x + at.x - x, dy = s.y + at.y - y, d = Math.hypot(dx, dy);
      if (s === hit || s.hidden || d > (this.phone ? 260 : 460)) continue;
      const away = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.9, speed = (this.phone ? 700 : 1150) * (1.15 - d / 900);
      s.vx = Math.cos(away) * speed; s.vy = Math.sin(away) * speed;
      s.dash = 1.1; s.turnAt = 0.86; s.spin = (Math.random() - 0.5) * 1500;
    }
    return true;
  }
  private burst(s: Slice) {
    const at = this.sway(s), count = s.far ? 4 : 7;
    s.hidden = CUBE_LIFE + 0.5; s.show = 0;
    for (let i = 0; i < count; i++) {
      const el = new Image(), size = s.size * (0.3 + Math.random() * 0.12), angle = (i / count) * Math.PI * 2 + Math.random() * 0.6, speed = 150 + Math.random() * 240;
      el.src = pieceImage(s.fruit); el.alt = ""; el.className = "cube"; el.style.width = `${size}px`;
      this.box.append(el);
      this.cubes.push({ el, owner: s, x: s.x + at.x + Math.cos(angle) * s.size * 0.2, y: s.y + at.y + Math.sin(angle) * s.size * 0.2, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 170, angle: Math.random() * 360, spin: (Math.random() - 0.5) * 700, life: 0 });
    }
  }

  /** Eases slices to a stop before the top and bottom of their section, so they are never cut in half there. */
  private keepIn(s: Slice, y: number) {
    const low = s.size * 0.72, high = this.h - s.size * 0.72 - this.shore, soft = 70;
    if (y < low + soft) return low + soft * Math.exp((y - low - soft) / soft);
    if (y > high - soft) return high - soft * Math.exp((high - soft - y) / soft);
    return y;
  }
  private sway(s: Slice) {
    const t = this.clock, k = s.far ? 0.6 : 1;
    const y = (Math.sin(t * 0.52 + s.seed * 1.7) * 44 + Math.sin(t * 0.19 + s.seed * 0.6) * 58) * k;
    return { x: Math.sin(t * 0.23 + s.seed) * 46 * k, y: this.keepIn(s, s.y + y) - s.y };
  }

  update(dt: number) {
    this.clock += dt;
    const { w, h, clock: t } = this, top = this.options.dry ? this.box.getBoundingClientRect().top : 0, middle = innerHeight * 0.52;
    for (const s of this.slices) {
      if (s.hidden > 0 && (s.hidden -= dt) <= 0) { s.hidden = 0; s.x = Math.max(40, Math.min(w - 40, s.x)); }
      s.show += ((s.hidden ? 0 : 1) - s.show) * (1 - Math.exp(-dt * 7));
      if (s.dash > 0) { // zigzag at high speed, bouncing off the sides, then calm down
        s.dash -= dt;
        if (s.dash < s.turnAt) { s.turnAt -= 0.24; const a = Math.atan2(s.vy, s.vx) + (Math.random() < 0.5 ? -1 : 1) * (0.9 + Math.random() * 0.8), v = Math.hypot(s.vx, s.vy); s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; }
        if ((s.x < s.size / 2 && s.vx < 0) || (s.x > w - s.size / 2 && s.vx > 0)) s.vx *= -1;
      }
      if ((s.y < s.size / 2 && s.vy < 0) || (s.y > h - s.size / 2 && s.vy > 0)) s.vy *= -1;
      const drag = Math.exp(-dt * (s.dash > 0 ? 0.7 : 3.2));
      s.vx *= drag; s.vy *= drag;
      s.spin *= Math.exp(-dt * 1.5);
      s.x += (s.drift + s.vx) * dt; s.y += s.vy * dt;
      s.angle += (s.spin + s.drift * 0.55) * dt;
      const edge = s.size + 50; // leaves on one side, comes back on the other
      if (s.dash <= 0) { if (s.x > w + edge) s.x = -edge; else if (s.x < -edge) s.x = w + edge; }
      const at = this.sway(s), x = s.x + at.x, y = s.y + at.y;

      const dry = Boolean(this.options.dry) && top + y < middle, turning = s.next !== null || dry !== s.dried;
      s.flip = turning ? Math.max(0, s.flip - dt * 4.5) : Math.min(1, s.flip + dt * 3.4);
      if (turning && s.flip === 0) {
        if (s.next) { s.fruit = s.next; s.next = null; }
        s.dried = dry;
        s.img.src = dry ? pieceImage(s.fruit) : sliceImage(s.fruit);
      }
      const r = s.size * 0.42, behind = this.words.some((b) => x + r > b.l && x - r < b.r && y + r > b.t && y - r < b.b);
      s.fade += ((behind ? 0.2 : 1) - s.fade) * (1 - Math.exp(-dt * 5));
      const lean = Math.sin(t * 0.41 + s.seed) * 42, nod = Math.cos(t * 0.33 + s.seed * 2.1) * 36, scale = (0.3 + 0.7 * s.show) * (s.dried ? 0.72 : 1);
      s.el.style.opacity = (s.fade * s.show * (s.far ? 0.75 : 1)).toFixed(3);
      s.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) perspective(600px) rotateX(${nod.toFixed(1)}deg) rotateY(${(lean + (1 - s.flip) * 90).toFixed(1)}deg) rotateZ(${s.angle.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
    }
    this.cubes = this.cubes.filter((c) => {
      c.life += dt;
      const slow = Math.exp(-dt * 1.9), home = Math.max(0, (c.life - CUBE_LIFE + 0.9) / 0.9), at = this.sway(c.owner);
      c.vx *= slow; c.vy = c.vy * slow + 26 * dt;
      c.x += c.vx * dt; c.y += c.vy * dt;
      if (home) { const k = 1 - Math.exp(-dt * 9 * home); c.x += (c.owner.x + at.x - c.x) * k; c.y += (c.owner.y + at.y - c.y) * k; } // the pieces gather and become the slice again
      c.spin *= Math.exp(-dt * 0.9);
      c.angle += c.spin * dt;
      const scale = Math.min(1, c.life * 9) * (1 - home * 0.6);
      c.el.style.opacity = Math.min(1, (CUBE_LIFE - c.life) * 5).toFixed(2);
      c.el.style.transform = `translate3d(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px,0) translate(-50%,-50%) rotate(${c.angle.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      if (c.life < CUBE_LIFE) return true;
      c.el.remove();
      return false;
    });
  }
  destroy() { for (const s of this.slices) s.el.remove(); for (const c of this.cubes) c.el.remove(); }
}
