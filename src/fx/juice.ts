/*
  Glossy fruit juice, drawn behind the page.
  Small balls of liquid melt together when they touch. One hidden WebGL canvas draws for every section on the page,
  and each section copies the result, so ten sections cost no more memory than one.
*/
export const JUICE = { apple: "#e0402f", kiwi: "#74c043", mango: "#f5a044", pineapple: "#f7cf55", banana: "#f0dc9a", mixed: "#38a37c", cream: "#f5e6c8", forest: "#052c1f" } as const;
export type JuiceName = keyof typeof JUICE;

type RGB = [number, number, number];
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;
const MAX = 30, COLUMNS = 40;

const VERTEX = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;uniform int count;uniform vec4 ball[${MAX}];uniform vec3 tint[${MAX}];
uniform float wave[${COLUMNS}];uniform vec3 pool;uniform float hasPool;uniform float unit;
out vec4 result;
void main(){
  vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);
  float f=0.,rr=0.,sum=0.;vec2 g=vec2(0.);vec3 c=vec3(0.);
  for(int i=0;i<count;i++){
    vec2 d=p-ball[i].xy;float r=ball[i].z,R=r*2.,q=dot(d,d)/(R*R);
    if(q<1.){float k=1.-q,w=k*k/.5625;f+=w;g+=d*(-4.*k/(R*R*.5625));rr+=r*w;sum+=w;c+=tint[i]*w;}
  }
  if(hasPool>.5){
    float x=clamp(p.x/size.x,0.,1.)*float(${COLUMNS - 1});int i=int(min(floor(x),float(${COLUMNS - 2})));float t=x-float(i),u=1.-t;
    float y0=wave[max(i-1,0)],y1=wave[i],y2=wave[i+1],y3=wave[min(i+2,39)];
    float level=(u*u*u*y0+(3.*t*t*t-6.*t*t+4.)*y1+(-3.*t*t*t+3.*t*t+3.*t+1.)*y2+t*t*t*y3)/6.; // smooth curve through the wave
    float s=15.*unit,depth=p.y-level,k=clamp((depth+s)/(2.*s),0.,1.),w=2.*k*k*(3.-2.*k);
    f+=w;g.y+=12.*k*(1.-k)/(2.*s);rr+=s*w;sum+=w;c+=pool*w*(1.+3.*k);sum+=3.*k*w;rr+=3.*k*w*s;
  }
  float edge=fwidth(f)*1.1+.001,a=smoothstep(1.-edge,1.+edge,f);
  if(a<.004)discard;
  c/=sum;rr/=sum;
  vec2 n2=-g*rr*.72;float l=length(n2);if(l>.97)n2*=.97/l;
  vec3 n=vec3(n2.x,-n2.y,sqrt(1.-dot(n2,n2))),L=normalize(vec3(-.5,.62,.6)),H=normalize(L+vec3(0.,0.,1.));
  float light=dot(n,L)-L.z,shine=pow(max(dot(n,H),0.),70.),soft=pow(max(dot(n,normalize(vec3(.35,-.75,.55))),0.),5.);
  vec3 col=c*(1.+.34*light)-(1.-n.z)*c*c*.12+soft*c*.16+shine*.62;
  result=vec4(clamp(col,0.,1.)*a,a);
}`;

let shared: { gl: WebGL2RenderingContext; canvas: HTMLCanvasElement; at: (n: string) => WebGLUniformLocation | null } | null | undefined;
function painter() {
  if (shared !== undefined) return shared;
  const canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false, depth: false });
  if (!gl) return (shared = null);
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn("Juice could not start", gl.getProgramInfoLog(program)); return (shared = null); }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(program, 0, "p");
  gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0);
  const known = new Map<string, WebGLUniformLocation | null>();
  canvas.addEventListener("webglcontextlost", () => { shared = null; });
  return (shared = { gl, canvas, at: (n) => { if (!known.has(n)) known.set(n, gl.getUniformLocation(program, n)); return known.get(n)!; } });
}

type Drop = { x: number; y: number; vx: number; vy: number; r: number; colour: RGB; life: number; max: number; heavy: boolean };
type Blob = { side: 0 | 1; reach: number; hx: number; hy: number; r: number; phase: number; dx: number; dy: number; vx: number; vy: number; colour: RGB; goal: RGB; swell: number };

// Resting places: side, height in the view, size, and how far it reaches into the empty margin beside the text (1 = all of it).
const HOMES: [side: 0 | 1, y: number, size: number, reach: number][] = [[0, 0.2, 1.1, 0.8], [1, 0.33, 1.3, 0.85], [0, 0.31, 0.55, 1.1], [1, 0.17, 0.62, 1.15], [0, 0.74, 0.95, 0.75], [1, 0.8, 0.85, 0.8], [0, 0.85, 0.42, 1.1]];
/** The empty space beside the page content. Matches .wrap in globals.css. */
export const margin = (w: number) => (w - Math.min(1200, w - Math.min(144, Math.max(40, w * 0.1)))) / 2;

export class Juice {
  private context: CanvasRenderingContext2D;
  private blobs: Blob[];
  private drops: Drop[] = [];
  private h = new Float32Array(COLUMNS);
  private v = new Float32Array(COLUMNS);
  private out = new Float32Array(COLUMNS);
  private pool: RGB | null;
  private time = Math.random() * 50;
  private nextDrip = 1.2;
  private small: boolean;
  private w = 1;
  private hgt = 1;
  /** Distance from the top of the canvas to the bottom of the section, in pixels. */
  floor = Infinity;
  pointer = { x: -9999, y: -9999 };

  constructor(private canvas: HTMLCanvasElement, colours: JuiceName[], pool?: JuiceName) {
    this.context = canvas.getContext("2d")!;
    this.small = innerWidth < 760;
    this.pool = pool ? rgb(JUICE[pool]) : null;
    this.blobs = HOMES.slice(0, this.small ? 5 : 7).map(([side, hy, r, reach], i) => {
      const c = rgb(JUICE[colours[i % colours.length]]);
      return { side, reach, hx: 0, hy, r: r * (this.small ? 34 : 66), phase: i * 1.9, dx: 0, dy: 0, vx: 0, vy: 0, colour: [...c] as RGB, goal: c, swell: 0 };
    });
    this.resize();
  }
  static supported() { return painter() !== null; }

  resize() {
    this.w = this.canvas.clientWidth || 1;
    this.hgt = this.canvas.clientHeight || 1;
    for (const b of this.blobs) { const inside = Math.max(16, margin(this.w) * b.reach) - b.r; b.hx = (b.side ? this.w - inside : inside) / this.w; }
    const scale = this.scale;
    this.canvas.width = Math.round(this.w * scale);
    this.canvas.height = Math.round(this.hgt * scale);
  }
  private detail = 1;
  private pace = 1 / 60;
  private slow = 0;
  private get scale() { return Math.min(devicePixelRatio, this.small ? 1.25 : 1) * this.detail; }
  /** If the device falls behind for a while, draw the juice smaller. It is a background, nobody should wait for it. */
  private keepUp(dt: number) {
    this.pace += (dt - this.pace) * 0.04;
    this.slow = this.pace > 0.027 ? this.slow + dt : 0;
    if (this.slow > 1.5 && this.detail > 0.45) { this.detail *= 0.7; this.slow = 0; this.resize(); }
  }

  colours(names: JuiceName[]) { this.blobs.forEach((b, i) => { b.goal = rgb(JUICE[names[i % names.length]]); }); }

  /** The liquid jumps up from a point like a crown and falls back down. */
  splash(x: number, y: number, name: JuiceName, power = 1) {
    const colour = rgb(JUICE[name]), k = (this.small ? 0.66 : 1) * power, n = this.small ? 8 : 13;
    this.add({ x, y, vx: 0, vy: -40, r: 46 * k, colour, life: 0, max: 0.55, heavy: false });
    for (let i = 0; i < n; i++) {
      const side = ((i + 0.5) / n) * 2 - 1, up = 1 - Math.abs(side) * 0.45;
      this.add({ x: x + side * 22 * k, y, vx: side * (250 + Math.random() * 190) * k, vy: -(430 + Math.random() * 460) * up * Math.sqrt(k), r: (7 + Math.random() ** 2 * 19) * k, colour, life: 0, max: 1.7, heavy: true });
    }
    for (const b of this.blobs) { // nearby liquid gets pushed
      const bx = b.hx * this.w + b.dx - x, by = b.hy * this.hgt + b.dy - y, d = Math.hypot(bx, by) || 1, push = 30000 * k / (d + 120);
      b.vx += (bx / d) * push; b.vy += (by / d) * push;
    }
  }
  private add(drop: Drop) {
    if (this.drops.length >= MAX - this.blobs.length) this.drops.shift();
    this.drops.push(drop);
  }
  /** Scrolling moves the page under the liquid, and makes the pool slosh. */
  scrolled(dy: number, shift = 0) {
    for (const d of this.drops) d.y -= shift;
    const push = Math.max(-26, Math.min(26, dy)) * 5;
    for (let i = 0; i < COLUMNS; i++) this.v[i] += push * Math.sin(i * 0.42 + this.time * 2);
    for (const b of this.blobs) b.vy -= Math.max(-60, Math.min(60, dy)) * 3;
  }
  private ripple(x: number, force: number) {
    const at = (x / this.w) * (COLUMNS - 1);
    for (let i = 0; i < COLUMNS; i++) this.v[i] += force * Math.exp(-((i - at) ** 2) / 2.4);
  }

  update(dt: number) {
    this.keepUp(dt);
    this.time += dt;
    const { time: t, w, hgt } = this, depth = this.small ? 30 : 46, surface = this.floor - depth;
    for (const b of this.blobs) {
      const gx = Math.sin(t * 0.5 + b.phase) * 13, gy = Math.cos(t * 0.38 + b.phase * 1.4) * 34;
      const px = b.hx * w + b.dx - this.pointer.x, py = b.hy * hgt + b.dy - this.pointer.y, d = Math.hypot(px, py), near = Math.max(0, 1 - d / 260);
      b.vx += ((gx - b.dx) * 26 + (px / (d || 1)) * near * 2600) * dt;
      b.vy += ((gy - b.dy) * 26 + (py / (d || 1)) * near * 2600) * dt;
      const drag = Math.exp(-dt * 3.2);
      b.vx *= drag; b.vy *= drag;
      b.dx += b.vx * dt; b.dy += b.vy * dt;
      b.swell *= Math.exp(-dt * 2.2);
      for (let k = 0; k < 3; k++) b.colour[k] += (b.goal[k] - b.colour[k]) * (1 - Math.exp(-dt * 2.6));
    }
    if ((this.nextDrip -= dt) < 0) { // a drop lets go of one of the upper blobs
      this.nextDrip = 1.6 + Math.random() * 2.8;
      const b = this.blobs[Math.floor(Math.random() * Math.min(4, this.blobs.length))];
      const x = Math.max(14, Math.min(w - 14, b.hx * w + b.dx + (b.side ? -1 : 1) * b.r * 0.5));
      this.add({ x, y: b.hy * hgt + b.dy + b.r * 0.7, vx: 0, vy: 10, r: b.r * 0.2 + 5, colour: [...b.colour] as RGB, life: 0, max: 4, heavy: true });
    }
    this.drops = this.drops.filter((d) => {
      d.life += dt;
      if (d.heavy) d.vy += 1350 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (this.pool && d.heavy && d.vy > 0 && d.y > surface) {
        const force = Math.min(1, d.vy / 900) * d.r;
        this.ripple(d.x, force * 34);
        if (d.r > 12 && d.vy > 420) for (const s of [-1, 1, 0]) this.add({ x: d.x + s * 8, y: surface - 6, vx: s * 90 + Math.random() * 40 - 20, vy: -260 - Math.random() * 200, r: d.r * 0.42, colour: d.colour, life: 0, max: 1.5, heavy: true });
        return false;
      }
      return d.life < d.max && d.y < hgt + 80;
    });
    if (this.pool) {
      const { h, v } = this;
      for (let i = 0; i < COLUMNS; i++) {
        const left = h[Math.max(0, i - 1)], right = h[Math.min(COLUMNS - 1, i + 1)];
        v[i] += (-h[i] * 34 + (left + right - 2 * h[i]) * 210) * dt;
        v[i] *= Math.exp(-dt * 1.9);
      }
      for (let i = 1; i < COLUMNS - 1; i++) v[i] += (v[i - 1] + v[i + 1] - 2 * v[i]) * 0.12; // keeps waves round
      for (let i = 0; i < COLUMNS; i++) h[i] = Math.max(-46, Math.min(30, h[i] + v[i] * dt));
    }
    this.draw(surface);
  }

  private draw(surface: number) {
    const p = painter(), { width: W, height: H } = this.canvas;
    if (!p) return;
    const { gl, canvas, at } = p, k = this.scale;
    if (canvas.width < W || canvas.height < H) { canvas.width = Math.max(canvas.width, W); canvas.height = Math.max(canvas.height, H); }
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const balls: number[] = [], tints: number[] = [];
    for (const b of this.blobs) { balls.push((b.hx * this.w + b.dx) * k, (b.hy * this.hgt + b.dy) * k, b.r * (1 + Math.sin(this.time * 0.7 + b.phase) * 0.07) * k, 0); tints.push(...b.colour); }
    for (const d of this.drops) {
      const grow = Math.min(1, d.life * 12), shrink = Math.min(1, (d.max - d.life) * 3.2);
      balls.push(d.x * k, d.y * k, Math.max(0.5, d.r * grow * shrink) * k, 0); tints.push(...d.colour);
    }
    const n = Math.min(MAX, balls.length / 4);
    gl.uniform2f(at("size"), W, H);
    gl.uniform1f(at("unit"), k);
    gl.uniform1i(at("count"), n);
    gl.uniform4fv(at("ball[0]"), balls.slice(0, n * 4));
    gl.uniform3fv(at("tint[0]"), tints.slice(0, n * 3));
    const wet = this.pool !== null && surface < this.hgt + 60;
    gl.uniform1f(at("hasPool"), wet ? 1 : 0);
    if (wet && this.pool) {
      for (let i = 0; i < COLUMNS; i++) this.out[i] = (surface - this.h[i] + Math.sin(this.time * 1.1 + i * 0.5) * 6 + Math.sin(this.time * 0.7 - i * 0.23) * 7) * k;
      gl.uniform1fv(at("wave[0]"), this.out);
      gl.uniform3fv(at("pool"), this.pool);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.context.clearRect(0, 0, W, H);
    this.context.drawImage(canvas, 0, canvas.height - H, W, H, 0, 0, W, H);
  }
}
