import { gsap } from "gsap";
import * as T from "three";
import { Actor, clamp, createRenderer, dispose, DRIED, driedFor, FLAVOURS, isLite, lerp, Popper, pop, ramp, type Flavour } from "./kit";
import { studio } from "./materials";

/*
  The home page story. Everything is a function of one number, `t`:
  0 hero · 1 meet the pouch · 2 it opens · 3 inside the kiwi · 4 fresh to dried · 5 pick a flavour
  so scrolling back always plays it backwards exactly.
*/
const ROW: Flavour[] = ["apple", "kiwi", "mango", "pineapple", "banana"];
const FRUIT = [
  { whole: "apple", dried: DRIED.apple }, { whole: "mango", dried: DRIED.mango }, { whole: "kiwi-whole", dried: DRIED.kiwi },
  { whole: "banana", dried: DRIED.banana }, { whole: "pineapple", dried: DRIED.pineapple },
];
const TAU = Math.PI * 2;
/** On a mango-coloured screen mango juice would be invisible, so each flavour splashes in a colour that shows. */
const SPILL: Record<Flavour, Flavour> = { apple: "banana", kiwi: "pineapple", mango: "banana", pineapple: "mango", banana: "pineapple", mixed: "kiwi" };

export class StoryScene {
  private lite = isLite();
  private renderer: T.WebGLRenderer;
  private scene = new T.Scene();
  private camera = new T.PerspectiveCamera(28, 1, 0.1, 60);
  private actors = new Map<string, Actor>();
  private bits: { a: Actor; i: number }[] = [];
  private orbiters = new Map<string, Actor[]>();
  private clusters: Actor[][] = [];
  private shadows: T.Mesh[] = [];
  private drops: T.InstancedMesh;
  private hoop: T.Mesh;
  private popper = new Popper(this.scene);
  private rimLight: T.DirectionalLight;
  private pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  private tap = { open: 0 };
  private wide = true;
  private halfW = 4;
  private clock = 0;
  private dead = false;
  t = 0;
  /** Called with a point on the screen whenever something lands, opens or bursts. */
  onSplash: (x: number, y: number, flavour: Flavour, power: number) => void = () => undefined;
  private before = 0;
  flavour: Flavour = "apple";

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = createRenderer(canvas, this.lite);
    const rig = studio(this.renderer, this.scene, true);
    rig.ground.visible = rig.contact.visible = false;
    this.rimLight = this.scene.children.find((o): o is T.DirectionalLight => o instanceof T.DirectionalLight && o !== rig.key)!;
    for (let i = 0; i < ROW.length; i++) {
      const s = new T.Mesh(rig.contact.geometry, (rig.contact.material as T.MeshBasicMaterial).clone());
      s.rotation.x = -Math.PI / 2;
      s.visible = false;
      this.shadows.push(s);
      this.scene.add(s);
    }
    this.hoop = new T.Mesh(
      new T.TorusGeometry(1.1, 0.055, 20, 90),
      new T.MeshStandardMaterial({ color: "#eaf6ff", roughness: 0.16, metalness: 0.05, emissive: "#9fd4ee", emissiveIntensity: 0.25 }),
    );
    this.drops = new T.InstancedMesh(
      new T.SphereGeometry(1, 14, 10),
      new T.MeshStandardMaterial({ color: "#d9f1ff", roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.72 }), 46,
    );
    this.drops.frustumCulled = false;
    this.scene.add(this.hoop, this.drops);
    this.resize();
  }

  private async get(id: string) {
    const actor = await Actor.load(id, this.lite);
    if (this.dead) return actor;
    actor.fit.traverse((o) => {
      const m = (o as T.Mesh).material as T.MeshStandardMaterial | undefined;
      for (const map of [m?.map, m?.normalMap, m?.roughnessMap]) if (map) this.renderer.initTexture(map);
    });
    return actor;
  }
  private async cast(id: string) {
    const actor = await this.get(id);
    this.scene.add(actor.root);
    this.actors.set(id, actor);
    return actor;
  }

  /** Resolves when the hero can be shown. Later scenes keep loading after that. */
  async load() {
    await Promise.all(ROW.map((f) => this.cast(`pouch-${f}`)));
    if (this.dead) return;
    this.intro();
    void this.loadRest().catch((e) => console.warn("Part of the 3D story could not load", e));
  }
  private async loadRest() {
    const pieces = Object.values(DRIED), pool = this.lite ? 5 : 8;
    await Promise.all([this.cast("pouch-mixed"), ...pieces.map(async (id) => {
      const make = (n: number) => Promise.all(Array.from({ length: n }, () => this.get(id)));
      this.popper.add(id, await make(pool));
      const ring = await make(6);
      ring.forEach((a) => this.scene.add(a.root));
      this.orbiters.set(id, ring);
    })]);
    const count = this.lite ? 18 : 36;
    for (let i = 0; i < count; i++) {
      const a = await this.get(pieces[i % pieces.length]);
      this.scene.add(a.root);
      this.bits.push({ a, i });
    }
    await Promise.all(["kiwi-slice", ...FRUIT.map((f) => f.whole)].map((id) => this.cast(id)));
    const dry = await this.get(DRIED.kiwi);
    this.scene.add(dry.root);
    this.actors.set("kiwi-dry", dry);
    for (const f of FRUIT) {
      const group = await Promise.all(Array.from({ length: 5 }, () => this.get(f.dried)));
      group.forEach((a) => this.scene.add(a.root));
      this.clusters.push(group);
    }
    if (this.dead) return;
    await this.renderer.compileAsync(this.scene, this.camera);
    // One of each shape is enough: copies share it.
    const first = <V,>(list: Iterable<V[]>) => [...list].map((l) => l[0]);
    this.cold = [...["pouch-mixed", "kiwi-slice", ...FRUIT.map((f) => f.whole)].map((id) => this.actors.get(id)!), ...first(this.orbiters.values())].map((a) => a.root);
  }

  /** Pouches drop in one after another, squash and settle. */
  private intro() {
    [2, 1, 3, 0, 4].forEach((slot, n) => {
      const fx = this.actors.get(`pouch-${ROW[slot]}`)!.fx;
      gsap.fromTo(fx, { y: 4.4, rz: (slot - 2) * 0.35 }, { y: 0, rz: 0, duration: 1.15, delay: n * 0.11, ease: "bounce.out" });
      gsap.timeline({ delay: n * 0.11 + 0.41 })
        .call(() => { const { x, y } = this.actors.get(`pouch-${ROW[slot]}`)!.root.position; if (this.t < 0.4) this.splash(x, y - 0.75, 0, ROW[slot], n ? 0.8 : 1.1); })
        .to(fx, { sy: 0.84, sx: 1.1, duration: 0.09, ease: "power2.out" })
        .to(fx, { sy: 1, sx: 1, duration: 0.9, ease: "elastic.out(1.1,0.35)" });
    });
  }
  private splash(x: number, y: number, z: number, flavour: Flavour, power: number) {
    if (this.dead) return;
    const p = new T.Vector3(x, y, z).project(this.camera), box = this.canvas.getBoundingClientRect();
    this.onSplash(box.left + ((p.x + 1) / 2) * box.width, box.top + ((1 - p.y) / 2) * box.height, flavour, power);
  }
  /** Big moments in the story splash once each time you scroll forward past them. */
  private moments() {
    const { t, before, wide } = this, passed = (at: number) => before < at && t >= at && t - before < 0.5;
    if (passed(2.08)) this.splash(wide ? 2.05 : 0, wide ? 0 : -0.5, 0, "mixed", 1.6);
    if (passed(2.9)) this.splash(wide ? -2 : 0, wide ? -0.2 : 0.2, 0, "kiwi", 1.9);
    (["apple", "mango", "kiwi", "banana", "pineapple"] as const).forEach((f, j) => { if (passed(4.14 + j * 0.1)) this.splash(0, wide ? -0.4 : 0, 0, f, 0.9); });
    this.before = t;
  }
  private hop(f: Flavour) {
    const a = this.actors.get(`pouch-${f}`);
    if (!a || gsap.isTweening(a.fx)) return;
    gsap.timeline()
      .to(a.fx, { sy: 0.82, sx: 1.1, duration: 0.1, ease: "power2.out" })
      .to(a.fx, { sy: 1.06, sx: 0.96, y: 0.75, ry: TAU / 2, duration: 0.3, ease: "power2.out" })
      .to(a.fx, { sy: 1, sx: 1, y: 0, ry: TAU, duration: 0.3, ease: "power2.in" })
      .call(() => this.splash(a.root.position.x, a.root.position.y - a.root.scale.y * 0.7, 0, f, 1.2))
      .to(a.fx, { sy: 0.86, sx: 1.09, duration: 0.08 })
      .to(a.fx, { sy: 1, sx: 1, duration: 0.8, ease: "elastic.out(1.1,0.35)" })
      .set(a.fx, { ry: 0 });
    this.popper.burst(a.root.position.clone().add(new T.Vector3(0, a.root.scale.y * 0.9, 0)), driedFor(f), this.lite ? 5 : 9);
  }

  /** The "Tap to open" button: opens, throws fruit in the air, closes again. */
  tapOpen() {
    const a = this.actors.get("pouch-mango");
    if (!a || gsap.isTweening(this.tap)) return;
    const mouth = () => a.root.position.clone().add(new T.Vector3(0, a.root.scale.y * 0.95, 0.1));
    gsap.timeline()
      .to(a.fx, { sy: 0.86, sx: 1.07, duration: 0.16, ease: "power2.out" })
      .to(this.tap, { open: 1, duration: 0.45, ease: "power2.out" })
      .to(a.fx, { sy: 1, sx: 1, duration: 0.9, ease: "elastic.out(1.2,0.35)" }, "<")
      .call(() => { const m = mouth(); this.popper.burst(m, driedFor("mango"), 8, 1.1); this.splash(m.x, m.y, 0, "mango", 1.2); }, [], "<.1")
      .call(() => this.popper.burst(mouth(), driedFor("mango"), 8, 0.8), [], "<.25")
      .to(this.tap, { open: 0, duration: 0.6, ease: "power2.inOut" }, "+=1");
  }

  pick(next: Flavour, direction = 1) {
    if (next === this.flavour) return;
    const out = this.actors.get(`pouch-${this.flavour}`), into = this.actors.get(`pouch-${next}`);
    this.leaving = this.flavour;
    this.flavour = next;
    if (out) {
      gsap.killTweensOf(out.fx);
      gsap.timeline({ onComplete: () => { Object.assign(out.fx, { y: 0, ry: 0, rz: 0, sx: 1, sy: 1 }); if (this.leaving === out.id.slice(6)) this.leaving = null; } })
        .to(out.fx, { sy: 0.84, sx: 1.08, duration: 0.08 })
        .to(out.fx, { sy: 1, sx: 1, y: 5, ry: direction * 3, duration: 0.36, ease: "power2.in" });
    }
    if (into) {
      gsap.killTweensOf(into.fx);
      Object.assign(into.fx, { rz: direction * 0.25, ry: -direction * 2.4, sx: 1, sy: 1 });
      gsap.fromTo(into.fx, { y: 5 }, { y: 0, duration: 0.9, delay: 0.12, ease: "bounce.out" });
      gsap.to(into.fx, { rz: 0, ry: 0, duration: 0.8, delay: 0.12, ease: "back.out(1.6)" });
      gsap.timeline({ delay: 0.45 }).to(into.fx, { sy: 0.84, sx: 1.1, duration: 0.09 }).to(into.fx, { sy: 1, sx: 1, duration: 0.9, ease: "elastic.out(1.1,0.35)" });
      const { x, y } = this.pickSpot();
      gsap.delayedCall(0.46, () => { if (this.dead) return; this.popper.burst(new T.Vector3(x, y - 0.6, 0.4), driedFor(next), this.lite ? 6 : 10, 0.9); this.splash(x, y - 0.9, 0, SPILL[next], 1.3); });
    }
  }
  private leaving: Flavour | null = null;
  private pickSpot() { return this.wide ? { x: -2.05, y: -0.2, s: 1.35 } : { x: 0, y: 0.42, s: 0.74 }; }

  setPointer(clientX: number, clientY: number) {
    this.pointer.tx = (clientX / innerWidth) * 2 - 1;
    this.pointer.ty = (clientY / innerHeight) * 2 - 1;
  }
  private hit(clientX: number, clientY: number): Flavour | null {
    if (this.t > 0.5 && this.t < 4.95) return null;
    const box = this.canvas.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2), this.camera);
    const roots = FLAVOURS.map((f) => this.actors.get(`pouch-${f}`)?.root).filter((r): r is T.Group => Boolean(r?.visible));
    const first = ray.intersectObjects(roots, true)[0]?.object;
    return FLAVOURS.find((f) => { let o: T.Object3D | null | undefined = first; while (o) { if (o === this.actors.get(`pouch-${f}`)?.root) return true; o = o.parent; } return false; }) ?? null;
  }
  hovering(x: number, y: number) { return this.hit(x, y) !== null; }
  /** Returns true when a pouch was hit. */
  poke(x: number, y: number) { const f = this.hit(x, y); if (f) this.hop(f); return f !== null; }

  private quality = 1;
  private pace = 1 / 60;
  private slow = 0;
  /** `screen` is the height everything is composed for. The canvas can be taller, to cover phones that hide their address bar. */
  resize(screen = this.screen) {
    this.screen = screen || this.canvas.clientHeight || innerHeight;
    const w = this.canvas.clientWidth || innerWidth, h = this.screen, tall = Math.max(h, this.canvas.clientHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.lite ? 1.5 : 1.75) * this.quality);
    this.renderer.setSize(w, tall, false);
    this.camera.aspect = w / h;
    this.camera.position.set(0, 0.12, 10.03);
    this.camera.lookAt(0, 0, 0);
    this.camera.setViewOffset(w, h, 0, 0, w, tall);
    this.wide = w / h > 1;
    this.halfW = 2.5 * (w / h);
  }

  private screen = 0;
  /** If frames come too slowly for a while, draw a little less sharp. Smooth matters more than sharp while scrolling. */
  private keepUp(dt: number) {
    this.pace += (dt - this.pace) * 0.05;
    this.slow = this.pace > 0.0215 ? this.slow + dt : 0;
    if (this.slow > 1.2 && this.quality > 0.62) { this.quality *= 0.85; this.slow = 0; this.resize(); }
  }
  private cold: T.Object3D[] = [];
  /** Shows new models to the graphics card one per frame, on a single pixel, so none of them causes a hiccup when it first appears. */
  private warmUp() {
    const next = this.cold.pop();
    if (!next) return;
    for (const o of this.scene.children) if (o instanceof T.Group) o.visible = false;
    next.position.set(0, 0, 0); next.scale.setScalar(0.4); next.visible = true;
    const size = this.renderer.getSize(new T.Vector2());
    this.renderer.setViewport(0, 0, 1, 1);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setViewport(0, 0, size.x, size.y);
    next.visible = false;
  }
  update(dt: number) {
    if (this.dead) return;
    this.warmUp();
    this.keepUp(dt);
    this.clock += dt;
    const p = this.pointer, k = 1 - Math.exp(-dt * 5);
    p.x += (p.tx - p.x) * k;
    p.y += (p.ty - p.y) * k;
    for (const a of this.actors.values()) a.root.visible = false;
    for (const s of this.shadows) s.visible = false;
    this.heroToBurst();
    this.kiwi();
    this.freshToDried();
    this.picker();
    this.popper.update(dt);
    this.moments();
    this.rimLight.intensity = 1.1 + 2.6 * ramp(this.t, 2.7, 3) * (1 - ramp(this.t, 3.7, 4));
    this.renderer.render(this.scene, this.camera);
  }

  private heroToBurst() {
    const { t, wide, clock, pointer: p } = this;
    const mixed = this.actors.get("pouch-mixed");
    const fit = Math.min(1, this.halfW / 4.1); // narrower laptops and tablets
    const leave = ramp(t, 0.06, 0.62);

    if (t < 1.9) ROW.forEach((f, i) => {
      const a = this.actors.get(`pouch-${f}`), d = i - 2, far = Math.abs(d);
      if (!a || !d || leave > 0.995) return;
      const s = wide ? (1.04 - far * 0.12) * fit : far === 1 ? 0.6 : 0;
      const bob = Math.sin(clock * 1.3 + i * 1.7) * 0.045;
      const x = d * (wide ? 1.52 * fit : 0.86) * (1 + leave * 2.7), y = -0.72 - far * 0.03 + bob + leave * (0.5 + far * 0.9);
      a.open(0);
      a.place(x, y, -far * (wide ? 0.5 : 0.9) + leave * 1.6, s, p.y * 0.05, -d * 0.13 + p.x * 0.22 + leave * d * 1.6, -d * 0.045 + Math.sin(clock + i * 2) * 0.015 - leave * d * 0.5);
      this.shadow(i, x, -0.72 - s - 0.1, a, s, 1 - leave);
    });

    // The mango pouch steps forward, turns once, then flips and becomes the mixed pouch.
    const mango = this.actors.get("pouch-mango"), flip = ramp(t, 1.6, 1.98) * Math.PI, meet = ramp(t, 0.1, 0.9), side = ramp(t, 1.6, 2);
    const at = wide ? { x: 2.05 * fit, y: -0.98, s: 1.12 } : { x: 0, y: -1.2, s: 0.74 };
    const s0 = wide ? 1.04 * fit : 0.84, s1 = wide ? 1.26 : 0.76, y1 = wide ? -0.42 : 0.16;
    const x = lerp(0, at.x, side), y = lerp(lerp(-0.72, y1, meet), at.y, side) + Math.sin(clock * 1.3) * 0.04, s = lerp(lerp(s0, s1, meet), at.s, side);
    const sway = p.x * 0.3 + Math.sin(clock * 0.7) * 0.05;
    if (mango && flip < Math.PI / 2 && t < 4) {
      const closed = 1 - ramp(t, 1.62, 1.8);
      mango.open(this.tap.open * closed);
      mango.place(x, y, meet * 0.3, s, p.y * 0.06, sway + ramp(t, 0.72, 1.62) * TAU + flip, 0);
      if (leave < 1) this.shadow(2, x, -0.72 - s0 - 0.1, mango, s, 1 - leave);
    }
    if (mixed && flip >= Math.PI / 2 && t < 3.05) {
      const open = ramp(t, 1.96, 2.32), fall = ramp(t, 2.66, 2.98);
      mixed.open(open);
      const kick = Math.sin(clamp((t - 2.02) / 0.2) * Math.PI) * 0.12;
      mixed.place(x, y - fall * 5 - kick, 0.3, s, open * 0.16 + p.y * 0.06, sway * (1 - open * 0.4) + flip - Math.PI - 0.12 * open, fall * 0.7);
    }
    for (const { a, i } of this.bits) {
      const start = 2.02 + (i % 12) * 0.012, go = pop(t, start, start + 0.36), away = ramp(t, 2.62, 2.98);
      if (t < start || away > 0.99) { a.root.visible = false; continue; }
      // Golden-angle spread over a fan above the pouch, plus a few that tumble down the sides.
      const angle = 0.12 + ((i * 0.618) % 1) * (Math.PI - 0.24), far = 0.6 + 1.45 * Math.sqrt((i + 0.5) / this.bits.length);
      const right = Math.cos(angle) > 0, sideways = wide ? (right ? 0.95 : 1.5) : 0.5, down = i % 7 === 3 ? -1.5 : 0;
      const dx = Math.cos(angle) * far * sideways, dy = Math.sin(angle) * far * (wide ? 0.92 : 0.64) + down, grow = go * (1 + away * 2.4) * (1 + clamp((t - 2.25) / 0.4) * 0.16);
      const float = Math.sin(clock * 1.1 + i) * 0.06 * go;
      a.place(at.x + dx * grow, at.y + at.s * 0.8 + dy * grow + float, 0.35 + ((i * 0.37) % 1) * 1.1 * go + away * 2.5, (wide ? 0.19 : 0.13) * (0.75 + ((i * 0.53) % 1) * 0.6) * Math.min(go, 1.1) * (1 - away), i + clock * 0.35 + go * 3, i * 2 + clock * 0.28, i * 1.3);
    }
  }
  private shadow(i: number, x: number, floor: number, a: Actor, s: number, strength: number) {
    const m = this.shadows[i], lift = clamp((a.root.position.y - s - floor) / 1.6);
    m.visible = strength > 0.02 && s > 0;
    m.position.set(x, floor, a.root.position.z);
    m.scale.set(1.9 * s * (1 - lift * 0.45), 0.85 * s, 1);
    (m.material as T.MeshBasicMaterial).opacity = 0.62 * strength * (1 - lift * 0.8);
  }

  private kiwi() {
    const { t, wide, clock, pointer: p } = this;
    const fresh = this.actors.get("kiwi-slice"), dry = this.actors.get("kiwi-dry");
    const inn = ramp(t, 2.64, 2.98), out = ramp(t, 3.74, 4), shown = t > 2.64 && t < 4;
    const at = wide ? { x: Math.max(-2, -this.halfW * 0.47), y: -0.12, s: Math.min(1.72, this.halfW * 0.42) } : { x: 0, y: 0.22, s: 0.86 };
    const flip = ramp(t, 3.26, 3.5) * Math.PI;
    if (fresh && dry && shown) {
      const x = lerp(wide ? 2.05 : 0, at.x, inn) - out * 1.5, y = lerp(0, at.y, inn) + out * 4, s = at.s * pop(t, 2.64, 3.02) * (0.96 + clamp((t - 3) / 0.75) * 0.08) * (1 - out * 0.5);
      const a = flip < Math.PI / 2 ? fresh : dry, spin = flip < Math.PI / 2 ? flip : flip - Math.PI;
      a.fit.rotation.set(Math.PI / 2, clock * 0.1 + t * 2.2, 0); // the cut face looks at the camera and turns slowly
      a.place(x, y, 0.2, Math.max(0, a === dry ? s * 0.94 : s), p.y * 0.14 - 0.08, spin + p.x * 0.3 + Math.sin(clock * 0.6) * 0.12 + (1 - inn) * 2.5, 0);
    }
    // Water leaving the slice.
    const amount = ramp(t, 2.98, 3.12) * (1 - ramp(t, 3.46, 3.6));
    this.drops.visible = amount > 0.01;
    if (this.drops.visible) {
      const m = new T.Matrix4(), q = new T.Quaternion(), z = new T.Vector3(0, 0, 1);
      for (let i = 0; i < this.drops.count; i++) {
        const life = (clock * (0.2 + ((i * 0.37) % 1) * 0.16) + i * 0.618) % 1, angle = i * 2.399, r = at.s * (0.72 + life * 0.75);
        const size = (0.006 + ((i * 0.71) % 1) * 0.012) * Math.sin(life * Math.PI) * amount * (wide ? 1 : 0.8);
        m.compose(new T.Vector3(at.x + Math.cos(angle) * r, at.y + Math.sin(angle) * r + life * life * 0.5, 0.1), q.setFromAxisAngle(z, angle), new T.Vector3(size * 5, size, size));
        this.drops.setMatrixAt(i, m);
      }
      this.drops.instanceMatrix.needsUpdate = true;
    }
  }

  private freshToDried() {
    const { t, wide, clock } = this, unit = wide ? 1 : 0.62, base = wide ? -1 : -0.5, reach = this.halfW + 1;
    const ring = pop(t, 3.94, 4.12) * (1 - ramp(t, 4.68, 4.82));
    this.hoop.visible = ring > 0.01 && t > 3.94;
    this.hoop.position.set(0, base + 0.78 * unit + Math.sin(clock * 1.4) * 0.02, 0);
    this.hoop.rotation.set(0, 1.12 + Math.sin(clock * 0.8) * 0.05, 0);
    this.hoop.scale.setScalar(Math.max(0.001, ring) * unit);
    FRUIT.forEach((f, j) => {
      const whole = this.actors.get(f.whole), group = this.clusters[j], u = (t - 3.92 - j * 0.1) / 0.44;
      group?.forEach((a) => (a.root.visible = false));
      if (!whole || !group || u <= 0 || u >= 1) return;
      const hop = Math.abs(Math.sin(u * Math.PI * 3)), x = lerp(-reach, reach, u), land = (1 - hop) ** 5;
      const y = base + hop * 0.8 * unit, gone = ramp(u, 0.485, 0.515);
      whole.fx.sy = 1 - land * 0.2;
      whole.fx.sx = 1 + land * 0.12;
      whole.place(x, y, 0, 0.74 * unit * (1 - gone), 0.1, u * 9 + j, f.whole === "banana" ? 0.3 : -u * 1.2);
      const out = pop(u, 0.49, 0.62);
      if (u > 0.49) group.forEach((a, n) => {
        const angle = (n / group.length) * TAU + u * 7, r = 0.5 * unit * out;
        a.place(x + Math.cos(angle) * r, y + Math.sin(angle) * r * 0.85, Math.sin(angle * 1.3) * 0.3, 0.24 * unit * out, n + u * 10, n * 2 + u * 8, 0);
      });
    });
  }

  private picker() {
    const { t, clock, pointer: p } = this, inn = pop(t, 4.82, 5.04);
    for (const ring of this.orbiters.values()) for (const a of ring) a.root.visible = false;
    if (t < 4.82) return;
    const { x, y, s } = this.pickSpot();
    for (const f of [this.leaving, this.flavour]) {
      const a = f && this.actors.get(`pouch-${f}`);
      if (!a) continue;
      a.open(0);
      a.place(x, y - (1 - inn) * 4 + Math.sin(clock * 1.3) * 0.04, 0, s, p.y * 0.06, p.x * 0.3 + Math.sin(clock * 0.7) * 0.12, 0);
    }
    const ids = driedFor(this.flavour);
    for (let n = 0; n < 6; n++) {
      const a = this.orbiters.get(ids[n % ids.length])?.[n];
      if (!a) continue;
      const angle = clock * 0.45 + (n / 6) * TAU, r = s * 1.12;
      a.place(x + Math.cos(angle) * r, y + Math.sin(angle * 2 + n) * 0.22 + (n % 2 ? 0.55 : -0.5) * s, Math.sin(angle) * r * 0.8, 0.13 * s * clamp(inn), clock * 0.6 + n, clock * 0.5 + n * 2, 0);
    }
  }

  destroy() {
    this.dead = true;
    for (const a of this.actors.values()) gsap.killTweensOf(a.fx);
    gsap.killTweensOf(this.tap);
    dispose(this.renderer, this.scene);
  }
}
