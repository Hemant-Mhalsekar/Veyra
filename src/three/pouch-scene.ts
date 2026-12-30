import { gsap } from "gsap";
import * as T from "three";
import { Actor, createRenderer, dispose, driedFor, frameTo, isLite, Popper, type Flavour } from "./kit";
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
  private state = { open: 0, zoom: 0, tear: 0, side: 1 };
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
    this.popper.floor = -1.15;
    this.resize();
  }

  flavour?: Flavour;
  /** Puts a pouch on stage, in place of the one that is there. */
  async load(flavour: Flavour) {
    if (flavour === this.flavour) return;
    this.flavour = flavour;
    const ids = driedFor(flavour), actor = await Actor.load(`pouch-${flavour}`, this.lite);
    if (this.dead || this.flavour !== flavour) return;
    if (this.actor) { gsap.killTweensOf(this.actor.fx); this.scene.remove(this.actor.root); }
    gsap.killTweensOf(this.state);
    this.state.open = this.state.tear = 0;
    this.opened = false;
    this.actor = actor;
    this.scene.add(this.actor.root);
    const { fx } = this.actor;
    gsap.timeline().to(fx, { y: 0.45, ry: Math.PI, duration: 0.34, ease: "power2.out" }).to(fx, { y: 0, ry: Math.PI * 2, duration: 0.34, ease: "power2.in" }).set(fx, { ry: 0 });
    gsap.timeline({ delay: 0.68 }).call(() => this.splash(0.78, 1.3)).to(fx, { sy: 0.85, sx: 1.09, duration: 0.09 }).to(fx, { sy: 1, sx: 1, duration: 0.9, ease: "elastic.out(1.1,0.35)" });
    void Promise.all(ids.map(async (id) => {
      const pieces = await Promise.all(Array.from({ length: Math.ceil((this.lite ? 30 : 54) / ids.length) }, () => Actor.load(id, this.lite)));
      if (!this.dead) this.popper.add(id, pieces);
    })).catch(() => undefined);
    this.pieces = ids;
  }
  private pieces: string[] = [];
  /** `down` is how far down the picture the splash starts, from 0 to 1. */
  private splash(down: number, power: number) {
    if (this.dead) return;
    const b = this.canvas.parentElement!.getBoundingClientRect();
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
    gsap.delayedCall(0.22, () => {
      if (this.dead) return;
      this.popper.fountain(new T.Vector3(0, 0.84, 0), this.pieces, this.lite ? 28 : 50, 1.5);
      this.splash(0.24, 1.35);
    });
  }
  /** A finger pulls the strip. Returns true once it has come off, and the pouch opens. */
  pull(amount: number, side: number) {
    if (this.opened) return false;
    this.state.side = side < 0 ? -1 : 1;
    this.state.tear = Math.min(1, Math.max(0, amount));
    if (this.state.tear < 1) return false;
    this.state.tear = 0;
    this.state.open = 0.3;
    this.toggle(true);
    return true;
  }
  /** Lets go of the strip: past half way it finishes by itself, before that it springs back. Returns true if it opened. */
  letGo() {
    if (!this.opened && this.state.tear > 0.5) return this.pull(1, this.state.side);
    if (!this.opened) gsap.to(this.state, { tear: 0, duration: 0.6, ease: "elastic.out(1,0.4)" });
    return false;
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
    frameTo(this.canvas, this.renderer, this.camera);
  }
  update(dt: number) {
    if (this.dead) return;
    this.clock += dt;
    if (this.target !== null) this.spin += (this.target - this.spin) * (1 - Math.exp(-dt * 6));
    else { this.spin += this.velocity * dt * 12; this.velocity *= Math.exp(-dt * 2.6); }
    const wide = Math.max(1, 0.82 / this.camera.aspect), distance = 6.3 * wide * (1 - this.state.zoom * 0.34);
    this.camera.position.set(0, 0.35, distance);
    this.camera.lookAt(0, 0.05 * (1 - this.state.zoom), 0);
    if (this.state.tear > 0 && !this.opened) this.actor?.tear(this.state.tear, this.state.side); else this.actor?.open(this.state.open);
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
