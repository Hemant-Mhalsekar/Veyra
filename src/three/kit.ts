import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { upgrade } from "./materials";

export const FLAVOURS = ["apple", "kiwi", "mango", "pineapple", "banana", "mixed"] as const;
export type Flavour = (typeof FLAVOURS)[number];
export const DRIED: Record<Exclude<Flavour, "mixed">, string> = {
  apple: "dried-apple-dice", kiwi: "dried-kiwi-chip", mango: "dried-mango-chunk",
  pineapple: "dried-pineapple-chunk", banana: "dried-banana-chip",
};
export const driedFor = (f: Flavour) => (f === "mixed" ? Object.values(DRIED) : [DRIED[f]]);

export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Smooth 0 to 1 as x goes from a to b. */
export const ramp = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Same, but overshoots a little before it settles. This is what makes things feel springy. */
export const pop = (x: number, a: number, b: number) => { const t = clamp((x - a) / (b - a)) - 1; return 1 + 2.7 * t ** 3 + 1.7 * t ** 2; };

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const files = new Map<string, Promise<T.Group>>();

function fetchModel(id: string, lite: boolean) {
  const key = id + (lite ? "-lite" : "");
  if (!files.has(key)) {
    const job = loader.loadAsync(`/models/${id}.glb`).then(({ scene }) => {
      const box = new T.Box3().setFromObject(scene), size = box.getSize(new T.Vector3());
      scene.position.sub(box.getCenter(new T.Vector3()));
      upgrade(scene, id, lite);
      const fit = new T.Group();
      fit.add(scene);
      fit.scale.setScalar(2 / Math.max(size.x, size.y, size.z));
      return fit;
    });
    job.catch(() => files.delete(key)); // a dropped connection may be retried
    files.set(key, job);
  }
  return files.get(key)!;
}

/** Offsets that one-off animations (hops, drops, spins) add on top of the scroll position. */
const still = () => ({ y: 0, ry: 0, rz: 0, sx: 1, sy: 1 });

/** One model on stage. Every model is centred and scaled so its longest side is 2 units. */
export class Actor {
  root = new T.Group();
  fx = still();
  private morphs: number[][] = [];
  private strip?: T.Object3D;
  private stripHome = new T.Vector3();

  constructor(public id: string, public fit: T.Object3D) {
    this.root.add(fit);
    this.root.visible = false;
    fit.traverse((o) => { if ((o as T.Mesh).morphTargetInfluences) this.morphs.push((o as T.Mesh).morphTargetInfluences!); });
    this.strip = fit.getObjectByName("tear_strip");
    if (this.strip) this.stripHome.copy(this.strip.position);
  }
  static async load(id: string, lite: boolean) {
    return new Actor(id, (await fetchModel(id, lite)).clone(true));
  }
  place(x: number, y: number, z: number, s: number, rx = 0, ry = 0, rz = 0) {
    const { fx, root } = this;
    root.visible = s > 0.004;
    root.position.set(x, y + fx.y + (fx.sy - 1) * s, z);
    root.rotation.set(rx, ry + fx.ry, rz + fx.rz);
    root.scale.set(s * fx.sx, s * fx.sy, s * fx.sx);
  }
  /** 0 = sealed, 1 = wide open with the tear strip gone. */
  open(amount: number) {
    const mouth = ramp(amount, 0.12, 0.6), tear = ramp(amount, 0, 0.4);
    for (const m of this.morphs) m[0] = mouth;
    if (!this.strip) return;
    this.strip.position.set(this.stripHome.x + tear * 1.5, this.stripHome.y + tear * 0.5, this.stripHome.z + tear * 0.5);
    this.strip.rotation.z = -tear * 0.9;
    this.strip.visible = tear < 0.98;
  }
}

/** Little dried pieces thrown in the air, with gravity. Reuses a fixed pool, so nothing is created while playing. */
export class Popper {
  private live: { a: Actor; v: T.Vector3; spin: T.Vector3; life: number; size: number }[] = [];
  private pool = new Map<string, Actor[]>();
  constructor(private scene: T.Object3D) {}
  add(id: string, actors: Actor[]) {
    this.pool.set(id, actors);
    for (const a of actors) this.scene.add(a.root);
  }
  burst(at: T.Vector3, ids: string[], count: number, power = 1, spread = 1) {
    for (let i = 0; i < count; i++) {
      const free = this.pool.get(ids[i % ids.length])?.find((a) => !this.live.some((l) => l.a === a));
      if (!free) continue;
      free.root.position.copy(at);
      const side = Math.random() * 2 - 1;
      this.live.push({
        a: free, life: 0, size: 0.09 + Math.random() * 0.07,
        v: new T.Vector3(side * 2.6 * power * spread, (3.4 + Math.random() * 2.6) * power, 0.6 + Math.random() * 1.6),
        spin: new T.Vector3(Math.random() * 9 - 4, Math.random() * 9 - 4, Math.random() * 9 - 4),
      });
    }
  }
  update(dt: number) {
    this.live = this.live.filter((p) => {
      p.life += dt;
      p.v.y -= 8.5 * dt;
      const { root } = p.a;
      root.position.addScaledVector(p.v, dt);
      root.rotation.set(root.rotation.x + p.spin.x * dt, root.rotation.y + p.spin.y * dt, root.rotation.z + p.spin.z * dt);
      const s = p.size * Math.min(1, p.life * 9) * clamp((1.9 - p.life) * 3);
      root.scale.setScalar(Math.max(s, 0.0001));
      root.visible = p.life < 1.9;
      return p.life < 1.9;
    });
  }
}

export function createRenderer(canvas: HTMLCanvasElement, lite: boolean) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, lite ? 1.5 : 1.75));
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.toneMappingExposure = 1.55;
  return renderer;
}

export const isLite = () => innerWidth < 760 || matchMedia("(pointer: coarse)").matches;

/** Frees everything on the graphics card when a page closes. The model files stay in memory for the next page. */
export function dispose(renderer: T.WebGLRenderer, scene: T.Scene) {
  scene.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    for (const mat of [m.material].flat()) {
      for (const v of Object.values(mat)) if ((v as T.Texture)?.isTexture) (v as T.Texture).dispose();
      mat.dispose();
    }
  });
  scene.environment?.dispose();
  renderer.dispose();
}
