import { gsap } from "gsap";
import * as T from "three";
import { Actor, createRenderer, dispose, driedFor, frameTo, isLite, Popper, type Flavour } from "./kit";
import { studio } from "./materials";

const ORDER: Flavour[] = ["mango", "pineapple", "banana", "apple", "kiwi"];
const STEP = (Math.PI * 2) / ORDER.length;

/** Five pouches on a turntable. Drag to turn it, tap one to open it, or open them all. */
export class BundleScene {
  private lite = isLite();
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(28, 1, 0.1, 40);
  private popper = new Popper(this.scene);
  private pouches: { actor: Actor; flavour: Flavour; state: { open: number }; opened: boolean }[] = [];
  private angle = -1.6;
  private goal = 0;
  private velocity = 0;
  private held = false;
  private clock = 0;
  private dead = false;
  private front = -1;
  onFront: (flavour: Flavour) => void = () => undefined;
  onSplash: (x: number, y: number, flavour: Flavour, power: number) => void = () => undefined;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = createRenderer(canvas, this.lite);
    if (!this.lite) { this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = T.VSMShadowMap; }
    const rig = studio(this.renderer, this.scene, this.lite);
    if (!this.lite) Object.assign(rig.key.shadow.camera, { left: -3.4, right: 3.4, top: 3, bottom: -3 });
    rig.key.shadow.camera.updateProjectionMatrix();
    rig.ground.position.y = -0.8;
    rig.contact.position.y = -0.795;
    rig.contact.scale.set(4.4, 2.6, 1);
    this.popper.floor = -0.8;
    this.resize();
  }
  async load() {
    const actors = await Promise.all(ORDER.map((f) => Actor.load(`pouch-${f}`, this.lite)));
    if (this.dead) return;
    actors.forEach((actor, i) => {
      this.scene.add(actor.root);
      this.pouches.push({ actor, flavour: ORDER[i], state: { open: 0 }, opened: false });
      gsap.fromTo(actor.fx, { y: 3 }, { y: 0, duration: 1, delay: i * 0.09, ease: "bounce.out" });
    });
    void Promise.all(ORDER.flatMap((f) => driedFor(f)).map(async (id) => {
      const pieces = await Promise.all(Array.from({ length: this.lite ? 14 : 24 }, () => Actor.load(id, this.lite)));
      if (!this.dead) this.popper.add(id, pieces);
    })).catch(() => undefined);
  }
  resize() { frameTo(this.canvas, this.renderer, this.camera); }

  grab() { this.held = true; this.velocity = 0; }
  drag(pixels: number) { const turn = (pixels / this.canvas.parentElement!.clientWidth) * 3.4; this.angle += turn; this.velocity = turn; }
  /** Lets go: the table runs on a little and stops with a pouch in front. */
  release() { this.held = false; this.goal = Math.round((this.angle + this.velocity * 7) / STEP) * STEP; }
  turn(by: number) { this.goal = (Math.round(this.goal / STEP) - by) * STEP; }

  private open(i: number, amount: number) {
    const p = this.pouches[i], { fx, root } = p.actor;
    p.opened = true;
    gsap.killTweensOf(p.state);
    gsap.timeline()
      .to(p.state, { open: 1, duration: 0.5, ease: "power2.inOut" })
      .to(fx, { sy: 0.86, sx: 1.08, duration: 0.14 }, 0).to(fx, { sy: 1, sx: 1, duration: 0.9, ease: "elastic.out(1.2,0.35)" }, 0.14)
      .call(() => {
        if (this.dead) return;
        const at = root.position.clone().add(new T.Vector3(0, root.scale.y * 0.92, 0)), s = at.clone().project(this.camera), b = this.canvas.getBoundingClientRect();
        this.popper.fountain(at, driedFor(p.flavour), amount, 1.2, 0.8);
        this.onSplash(b.left + ((s.x + 1) / 2) * b.width, b.top + ((1 - s.y) / 2) * b.height, p.flavour, 0.9);
      }, [], 0.22)
      .to(p.state, { open: 0, duration: 0.6, ease: "power2.inOut", onComplete: () => { p.opened = false; } }, 3.2);
  }
  openAll() { this.pouches.forEach((p, i) => { if (!p.opened) gsap.delayedCall(i * 0.22, () => { if (!this.dead) this.open(i, this.lite ? 12 : 20); }); }); }
  /** Tapping the front pouch opens it. Tapping another one brings it forward. */
  tap(x: number, y: number) {
    const b = this.canvas.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2), this.camera);
    const hit = this.pouches.map((p, i) => ({ i, far: ray.intersectObject(p.actor.root, true)[0]?.distance ?? Infinity })).sort((a, c) => a.far - c.far)[0];
    if (!hit || hit.far === Infinity) return;
    if (hit.i !== this.front) { const now = Math.round(this.goal / STEP), ahead = (((-hit.i - now) % 5) + 7) % 5 - 2; this.goal = (now + ahead) * STEP; } 
    else if (!this.pouches[hit.i].opened) this.open(hit.i, this.lite ? 14 : 24);
  }
  update(dt: number) {
    if (this.dead) return;
    this.clock += dt;
    if (!this.held) this.angle += (this.goal - this.angle) * (1 - Math.exp(-dt * 5.5));
    const slim = Math.max(1, 1.06 / this.camera.aspect);
    this.camera.position.set(0, 0.85 * slim, 6.3 * slim);
    this.camera.lookAt(0, -0.08, 0);
    this.camera.updateProjectionMatrix();
    let best = -1, near = -2;
    this.pouches.forEach((p, i) => {
      const a = i * STEP + this.angle, z = Math.cos(a);
      if (z > near) { near = z; best = i; }
      p.actor.open(p.state.open);
      p.actor.place(Math.sin(a) * 1.36, 0.02 + Math.sin(this.clock * 1.2 + i) * 0.012, z * 1.05 - 0.4, 0.78 + z * 0.05, p.state.open * 0.08, Math.sin(a) * 0.55, 0);
    });
    if (best !== this.front && this.pouches.length) { this.front = best; this.onFront(this.pouches[best].flavour); }
    this.popper.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
  destroy() {
    this.dead = true;
    for (const p of this.pouches) { gsap.killTweensOf(p.state); gsap.killTweensOf(p.actor.fx); }
    dispose(this.renderer, this.scene);
  }
}
