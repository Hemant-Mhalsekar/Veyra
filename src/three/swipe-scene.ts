import { gsap } from "gsap";
import * as T from "three";
import { Actor, createRenderer, dispose, driedFor, frameTo, Popper, type Flavour } from "./kit";
import { studio } from "./materials";

/** The phone's first screen: one big pouch at a time, thrown left and right with a thumb. */
export class SwipeScene {
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(28, 1, 0.1, 40);
  private popper = new Popper(this.scene);
  private pouches: (Actor | undefined)[] = [];
  private shadow: T.Mesh;
  private pos = 0;
  private speed = 0;
  private goal = 0;
  private from = 0;
  private held = false;
  private landed = true;
  private clock = 0;
  private dead = false;
  /** Position between flavours, for the background colour. */
  onMove: (pos: number) => void = () => undefined;
  onPick: (index: number) => void = () => undefined;
  onSplash: (x: number, y: number, index: number, power: number) => void = () => undefined;

  constructor(private canvas: HTMLCanvasElement, private order: Flavour[]) {
    this.renderer = createRenderer(canvas, true);
    const rig = studio(this.renderer, this.scene, true);
    rig.ground.visible = false;
    this.shadow = rig.contact;
    this.resize();
  }
  private wrap(i: number) { const n = this.order.length; return ((i % n) + n) % n; }
  private async bring(i: number) {
    const at = this.wrap(i);
    if (this.pouches[at]) return;
    const actor = await Actor.load(`pouch-${this.order[at]}`, true);
    if (this.dead || this.pouches[at]) return;
    this.scene.add(actor.root);
    actor.fit.traverse((o) => { const map = ((o as T.Mesh).material as T.MeshStandardMaterial | undefined)?.map; if (map) this.renderer.initTexture(map); });
    this.pouches[at] = actor;
  }
  async load(start: number) {
    this.pos = this.goal = start;
    await this.bring(start);
    if (this.dead) return;
    const fx = this.pouches[this.wrap(start)]!.fx;
    gsap.fromTo(fx, { y: 3.6 }, { y: 0, duration: 1, ease: "bounce.out" });
    gsap.delayedCall(0.36, () => this.land(1.5));
    void (async () => {
      for (const step of [1, -1, 2, -2, 3]) await this.bring(start + step); // neighbours first
      for (const id of new Set(this.order.flatMap((f) => driedFor(f)))) {
        const pieces = await Promise.all(Array.from({ length: 9 }, () => Actor.load(id, true)));
        if (this.dead) return;
        this.popper.add(id, pieces);
      }
    })().catch(() => undefined);
  }
  resize() { frameTo(this.canvas, this.renderer, this.camera); }

  grab() { this.held = true; this.from = Math.round(this.pos); }
  drag(pixels: number) {
    const move = -pixels / (this.canvas.parentElement!.clientWidth * 0.82);
    this.pos = Math.max(this.from - 1, Math.min(this.from + 1, this.pos + move));
    this.speed = move * 60;
  }
  release() {
    if (!this.held) return;
    this.held = false;
    this.aim(Math.max(this.from - 1, Math.min(this.from + 1, Math.round(this.pos + this.speed * 0.16))));
  }
  go(by: number) { this.aim(Math.round(this.goal) + by); }
  /** Goes to a flavour by the shortest way round. */
  show(index: number) { const n = this.order.length, now = Math.round(this.goal), ahead = (((index - now) % n) + n + Math.floor((n - 1) / 2)) % n - Math.floor((n - 1) / 2); if (ahead) this.aim(now + ahead); }
  private aim(goal: number) {
    if (goal !== this.goal) { this.landed = false; this.onPick(this.wrap(goal)); }
    this.goal = goal;
  }
  private land(power: number) {
    if (this.dead) return;
    const i = this.wrap(this.goal), a = this.pouches[i];
    if (!a) return;
    gsap.timeline().to(a.fx, { sy: 0.88, sx: 1.08, duration: 0.08 }).to(a.fx, { sy: 1, sx: 1, duration: 0.9, ease: "elastic.out(1.1,0.35)" });
    const b = this.canvas.parentElement!.getBoundingClientRect();
    this.onSplash(b.left + b.width / 2, b.top + b.height * 0.56, i, power);
  }
  tap() {
    const i = this.wrap(this.goal), a = this.pouches[i];
    if (!a || gsap.isTweening(a.fx)) return;
    gsap.timeline()
      .to(a.fx, { sy: 0.85, sx: 1.08, duration: 0.09 })
      .to(a.fx, { sy: 1.05, sx: 0.97, y: 0.5, ry: Math.PI, duration: 0.28, ease: "power2.out" })
      .to(a.fx, { sy: 1, sx: 1, y: 0, ry: Math.PI * 2, duration: 0.28, ease: "power2.in" }).set(a.fx, { ry: 0 }).call(() => this.land(1.3));
    this.popper.burst(new T.Vector3(0, 1.2, 0), driedFor(this.order[i]), 9, 0.95);
  }
  update(dt: number) {
    if (this.dead) return;
    this.clock += dt;
    if (!this.held) { // a springy pull to the chosen pouch
      const steps = 2, h = dt / steps;
      for (let k = 0; k < steps; k++) { this.speed += ((this.goal - this.pos) * 95 - this.speed * 13.5) * h; this.pos += this.speed * h; }
      if (!this.landed && Math.abs(this.goal - this.pos) < 0.06) { this.landed = true; this.land(1.45); }
    }
    const n = this.order.length, tall = this.camera.aspect < 0.62 ? 1 : 0.62 / this.camera.aspect;
    this.camera.position.set(0, 0.1, 8.6);
    this.camera.lookAt(0, -0.02, 0);
    this.camera.updateProjectionMatrix();
    this.pouches.forEach((a, i) => {
      if (!a) return;
      const d = (((i - this.pos) % n) + n + n / 2) % n - n / 2, far = Math.abs(d);
      a.open(0);
      if (far > 1.7) { a.root.visible = false; return; }
      a.place(d * 2.02, 0.24 - far * far * 0.16 + Math.sin(this.clock * 1.3) * 0.03, -far * 0.9, (1.1 - Math.min(1, far) * 0.2) * tall, 0, -d * 0.95 + Math.sin(this.clock * 0.7) * 0.07, d * 0.14);
    });
    const lift = this.pouches[this.wrap(Math.round(this.pos))]?.fx.y ?? 0;
    this.shadow.position.set(0, 0.24 - 1.14 * tall, 0);
    this.shadow.scale.set(2 - lift * 0.3, 0.8, 1);
    this.onMove(this.pos);
    this.popper.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
  destroy() {
    this.dead = true;
    for (const a of this.pouches) if (a) gsap.killTweensOf(a.fx);
    dispose(this.renderer, this.scene);
  }
}
