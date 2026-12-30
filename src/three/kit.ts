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
  /** The strip follows a finger: `pull` from 0 to 1, `side` is the direction. The mouth starts to give way near the end. */
  tear(pull: number, side: number) {
    for (const m of this.morphs) m[0] = ramp(pull, 0.45, 1) * 0.3;
    if (!this.strip) return;
    this.strip.visible = true;
    this.strip.position.set(this.stripHome.x + side * pull * 0.5, this.stripHome.y + pull * 0.16, this.stripHome.z + pull * 0.22);
    this.strip.rotation.z = -side * pull * 0.42;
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

type Piece = { a: Actor; v: T.Vector3; spin: T.Vector3; life: number; max: number; size: number };
type Jet = { at: T.Vector3; ids: string[]; left: number; gap: number; wait: number; power: number };

/** Little dried pieces in the air, with gravity. Reuses a fixed pool, so nothing is created while playing. */
export class Popper {
  private live: Piece[] = [];
  private jets: Jet[] = [];
  private pool = new Map<string, Actor[]>();
  /** Height of the ground, when there is one: pieces bounce on it and come to rest. */
  floor: number | null = null;
  constructor(private scene: T.Object3D) {}
  add(id: string, actors: Actor[]) {
    this.pool.set(id, actors);
    for (const a of actors) this.scene.add(a.root);
  }
  private launch(at: T.Vector3, id: string, v: T.Vector3, size: number, max: number) {
    const free = this.pool.get(id)?.find((a) => !this.live.some((l) => l.a === a));
    if (!free) return;
    free.root.position.copy(at);
    free.root.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    this.live.push({ a: free, life: 0, max, size, v, spin: new T.Vector3(Math.random() * 10 - 5, Math.random() * 10 - 5, Math.random() * 10 - 5) });
  }
  /** One quick pop, spreading to every side. */
  burst(at: T.Vector3, ids: string[], count: number, power = 1) {
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random() * 0.7) / count) * Math.PI * 2, out = (0.9 + Math.random() * 1.7) * power;
      this.launch(at, ids[i % ids.length], new T.Vector3(Math.cos(angle) * out, (3.4 + Math.random() * 2.4) * power, Math.sin(angle) * out * 0.8), 0.09 + Math.random() * 0.07, 1.9);
    }
  }
  /** Keeps pouring for a while, over the rim and down on every side. */
  fountain(at: T.Vector3, ids: string[], count: number, seconds: number, power = 1) {
    this.jets.push({ at: at.clone(), ids, left: count, gap: seconds / count, wait: 0, power });
  }
  private pour(dt: number) {
    for (const j of this.jets) {
      j.wait -= dt;
      while (j.wait <= 0 && j.left > 0) {
        j.wait += j.gap;
        j.left--;
        // The golden angle sends each piece to a new side, so the ring around the pouch fills evenly.
        const angle = j.left * 2.39996 + Math.random() * 0.5, out = (0.6 + Math.random() * 1.15) * j.power;
        const from = new T.Vector3(j.at.x + Math.cos(angle) * 0.24, j.at.y, j.at.z + Math.sin(angle) * 0.07);
        this.launch(from, j.ids[j.left % j.ids.length], new T.Vector3(Math.cos(angle) * out, (2.3 + Math.random() * 1.5) * Math.sqrt(j.power), Math.sin(angle) * out), 0.1 + Math.random() * 0.06, this.floor === null ? 2.2 : 3.6);
      }
    }
    this.jets = this.jets.filter((j) => j.left > 0);
  }
  update(dt: number) {
    this.pour(dt);
    this.live = this.live.filter((p) => {
      p.life += dt;
      p.v.y -= 8.5 * dt;
      const { root } = p.a;
      root.position.addScaledVector(p.v, dt);
      if (this.floor !== null && root.position.y < this.floor + p.size * 0.5 && p.v.y < 0) {
        root.position.y = this.floor + p.size * 0.5;
        p.v.set(p.v.x * 0.55, p.v.y < -0.8 ? p.v.y * -0.34 : 0, p.v.z * 0.55);
        p.spin.multiplyScalar(0.45);
      }
      root.rotation.set(root.rotation.x + p.spin.x * dt, root.rotation.y + p.spin.y * dt, root.rotation.z + p.spin.z * dt);
      root.scale.setScalar(Math.max(p.size * Math.min(1, p.life * 9) * clamp((p.max - p.life) * 3), 0.0001));
      root.visible = p.life < p.max;
      return root.visible;
    });
  }
}

/**
 * Lets a canvas be larger than the box it belongs to, so flying pieces are not cut off at the edge.
 * The picture is composed for the box; the extra canvas around it only shows what spills over.
 */
export function frameTo(canvas: HTMLCanvasElement, renderer: T.WebGLRenderer, camera: T.PerspectiveCamera) {
  const box = canvas.parentElement!, w = box.clientWidth || 1, h = box.clientHeight || 1, cw = canvas.clientWidth || w, ch = canvas.clientHeight || h;
  renderer.setSize(cw, ch, false);
  camera.aspect = w / h;
  camera.setViewOffset(w, h, (w - cw) / 2, (h - ch) / 2, cw, ch);
  return { w, h };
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
