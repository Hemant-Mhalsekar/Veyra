import { gsap } from "gsap";
import * as T from "three";
import { Actor, createRenderer, dispose, driedFor, isLite, Popper, type Flavour } from "./kit";
import { studio } from "./materials";

/** One pouch you can spin, open and swap. Used on product pages and Our Story. */
export class PouchScene {
  private lite = isLite();
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(28, 1, 0.1, 40);
  private rig: ReturnType<typeof studio>;
  private popper = new Popper(this.scene);
  private actor?: Actor;
  private state = { open: 0, zoom: 0 };
  private spin = 0;
  private velocity = 0;
  private target: number | null = 0;
  private clock = 0;
  private dead = false;
  opened = false;
  onSplash: (x: number, y: number, power: number) => void = () => undefined;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = createRenderer(canvas, this.lite);
    if (!this.lite) { this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = T.VSMShadowMap; }
    this.rig = studio(this.renderer, this.scene, this.lite);
    this.rig.ground.position.y = -1.16;
    this.rig.contact.position.y = -1.155;
    this.rig.contact.scale.set(1.9, 0.9, 1);
    this.resize();
  }

  async load(flavour: Flavour) {
    const ids = driedFor(flavour);
    this.actor = await Actor.load(`pouch-${flavour}`, this.lite);
    if (this.dead) return;
    this.scene.add(this.actor.root);
    const { fx } = this.actor;
    gsap.timeline().to(fx, { y: 0.45, ry: Math.PI, duration: 0.34, ease: "power2.out" }).to(fx, { y: 0, ry: Math.PI * 2, duration: 0.34, ease: "power2.in" }).set(fx, { ry: 0 });
    gsap.timeline({ delay: 0.68 }).call(() => this.splash(0.78, 1.3)).to(fx, { sy: 0.85, sx: 1.09, duration: 0.09 }).to(fx, { sy: 1, sx: 1, duration: 0.9, ease: "elastic.out(1.1,0.35)" });
    void Promise.all(ids.map(async (id) => {
      const pieces = await Promise.all(Array.from({ length: Math.ceil(22 / ids.length) }, () => Actor.load(id, this.lite)));
      if (!this.dead) this.popper.add(id, pieces);
    })).catch(() => undefined);
    this.pieces = ids;
  }
  private pieces: string[] = [];
  /** `down` is how far down the picture the splash starts, from 0 to 1. */
  private splash(down: number, power: number) {
    if (this.dead) return;
    const b = this.canvas.getBoundingClientRect();
    this.onSplash(b.left + b.width / 2, b.top + b.height * down, power);
  }

  toggle(open = !this.opened) {
    this.opened = open;
    const fx = this.actor?.fx;
    if (!fx) return;
    gsap.killTweensOf(this.state, "open");
    gsap.to(this.state, { open: open ? 1 : 0, duration: open ? 0.6 : 0.7, ease: "power2.inOut" });
    if (!open) return;
    gsap.timeline().to(fx, { sy: 0.87, sx: 1.07, duration: 0.14 }).to(fx, { sy: 1, sx: 1, duration: 0.9, ease: "elastic.out(1.2,0.35)" });
    const at = new T.Vector3(0, 0.95, 0.1);
    for (const [delay, n, power] of [[0.25, 12, 0.66], [0.5, 10, 0.52]] as const) gsap.delayedCall(delay, () => { if (this.dead) return; this.popper.burst(at, this.pieces, n, power, 0.6); this.splash(0.24, power * 2.4); });
  }
  /** Turn to an angle in degrees, the short way round. */
  turn(degrees: number) {
    const goal = T.MathUtils.degToRad(degrees), full = Math.PI * 2;
    this.target = goal + Math.round((this.spin - goal) / full) * full;
    this.velocity = 0;
  }
  drag(pixels: number) { this.target = null; this.velocity = pixels * 0.012; this.spin += pixels * 0.009; }
  zoom(on: boolean) { gsap.to(this.state, { zoom: on ? 1 : 0, duration: 0.7, ease: "power3.out" }); }

  resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  update(dt: number) {
    if (this.dead) return;
    this.clock += dt;
    if (this.target !== null) this.spin += (this.target - this.spin) * (1 - Math.exp(-dt * 6));
    else { this.spin += this.velocity * dt * 12; this.velocity *= Math.exp(-dt * 2.6); }
    const wide = Math.max(1, 0.82 / this.camera.aspect), distance = 6.3 * wide * (1 - this.state.zoom * 0.34);
    this.camera.position.set(0, 0.35, distance);
    this.camera.lookAt(0, 0.05 * (1 - this.state.zoom), 0);
    this.actor?.open(this.state.open);
    this.actor?.place(0, -0.12, 0, 1, this.state.open * 0.12, this.spin + Math.sin(this.clock * 0.7) * 0.09, 0);
    this.popper.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
  destroy() {
    this.dead = true;
    gsap.killTweensOf(this.state);
    if (this.actor) gsap.killTweensOf(this.actor.fx);
    dispose(this.renderer, this.scene);
  }
}
