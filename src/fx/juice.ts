/*
  Splashes of fruit juice. Drops melt together while they are close, then break apart and fall.
  One hidden WebGL canvas draws for every section on the page and each section copies the result.
  Nothing is drawn while nothing is splashing.
*/
export const JUICE = { apple: "#e0402f", kiwi: "#74c043", mango: "#f5a044", pineapple: "#f7cf55", banana: "#f0dc9a", mixed: "#38a37c" } as const;
export type JuiceName = keyof typeof JUICE;

type RGB = [number, number, number];
const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as RGB;
const MAX = 30;

const VERTEX = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size;uniform int count;uniform vec4 ball[${MAX}];uniform vec3 tint[${MAX}];
out vec4 result;
void main(){
  vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);
  float f=0.,rr=0.;vec2 g=vec2(0.);vec3 c=vec3(0.);
  for(int i=0;i<count;i++){
    vec2 d=p-ball[i].xy;float r=ball[i].z,R=r*2.,q=dot(d,d)/(R*R);
    if(q<1.){float k=1.-q,w=k*k/.5625;f+=w;g+=d*(-4.*k/(R*R*.5625));rr+=r*w;c+=tint[i]*w;}
  }
  float edge=fwidth(f)*1.1+.001,a=smoothstep(1.-edge,1.+edge,f);
  if(a<.004)discard;
  c/=f;rr/=f;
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
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn("Splashes could not start", gl.getProgramInfoLog(program)); return (shared = null); }
  gl.useProgram(program);
  const where = gl.getAttribLocation(program, "p");
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(where);
  gl.vertexAttribPointer(where, 2, gl.FLOAT, false, 0, 0);
  const known = new Map<string, WebGLUniformLocation | null>();
  canvas.addEventListener("webglcontextlost", () => { shared = null; });
  return (shared = { gl, canvas, at: (n) => { if (!known.has(n)) known.set(n, gl.getUniformLocation(program, n)); return known.get(n)!; } });
}

type Drop = { x: number; y: number; vx: number; vy: number; r: number; colour: RGB; life: number; max: number; heavy: boolean };

export class Juice {
  private context: CanvasRenderingContext2D;
  private drops: Drop[] = [];
  private small = innerWidth < 760;
  private w = 1;
  private h = 1;
  private clean = true;
  private detail = 1;
  private pace = 1 / 60;
  private slow = 0;
  /** Where drops land, in pixels from the top of the canvas, and what to do when one does. */
  surface = Infinity;
  onLand: (x: number, y: number, force: number) => void = () => undefined;

  constructor(private canvas: HTMLCanvasElement) {
    this.context = canvas.getContext("2d")!;
    this.resize();
  }
  static supported() { return painter() !== null; }

  private get scale() { return Math.min(devicePixelRatio, 2) * this.detail; }
  resize() {
    this.w = this.canvas.clientWidth || 1;
    this.h = this.canvas.clientHeight || 1;
    this.canvas.width = Math.round(this.w * this.scale);
    this.canvas.height = Math.round(this.h * this.scale);
  }

  /** The juice jumps up from a point like a crown and falls back down. */
  splash(x: number, y: number, name: JuiceName, power = 1) {
    const colour = rgb(JUICE[name]), k = (this.small ? 0.66 : 1) * power, n = this.small ? 8 : 13;
    this.add({ x, y, vx: 0, vy: -40, r: 46 * k, colour, life: 0, max: 0.55, heavy: false });
    for (let i = 0; i < n; i++) {
      const side = ((i + 0.5) / n) * 2 - 1, up = 1 - Math.abs(side) * 0.45;
      this.add({ x: x + side * 22 * k, y, vx: side * (250 + Math.random() * 190) * k, vy: -(430 + Math.random() * 460) * up * Math.sqrt(k), r: (7 + Math.random() ** 2 * 19) * k, colour, life: 0, max: 1.7, heavy: true });
    }
  }
  private add(drop: Drop) {
    if (this.drops.length >= MAX) this.drops.shift();
    this.drops.push(drop);
  }
  /** Keeps drops in place on the page while the canvas stays on the screen. */
  shift(dy: number) { for (const d of this.drops) d.y -= dy; }

  update(dt: number) {
    if (!this.drops.length) {
      if (!this.clean) { this.context.clearRect(0, 0, this.canvas.width, this.canvas.height); this.clean = true; }
      return;
    }
    // If the device falls behind, draw smaller. Nobody should wait for a splash.
    this.pace += (dt - this.pace) * 0.06;
    this.slow = this.pace > 0.027 ? this.slow + dt : 0;
    if (this.slow > 0.8 && this.detail > 0.4) { this.detail *= 0.7; this.slow = 0; this.resize(); }
    this.drops = this.drops.filter((d) => {
      d.life += dt;
      if (d.heavy) d.vy += 1350 * dt;
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (d.heavy && d.vy > 0 && d.y > this.surface) {
        this.onLand(d.x, d.y, Math.min(1, d.vy / 900) * d.r * 9);
        return false;
      }
      return d.life < d.max && d.y < this.h + 80;
    });
    this.draw();
  }

  private draw() {
    const p = painter(), { width: W, height: H } = this.canvas;
    if (!p) return;
    const { gl, canvas, at } = p, k = this.scale, balls: number[] = [], tints: number[] = [];
    if (canvas.width < W || canvas.height < H) { canvas.width = Math.max(canvas.width, W); canvas.height = Math.max(canvas.height, H); }
    for (const d of this.drops) {
      const grow = Math.min(1, d.life * 12), shrink = Math.min(1, (d.max - d.life) * 3.2);
      balls.push(d.x * k, d.y * k, Math.max(0.5, d.r * grow * shrink) * k, 0);
      tints.push(...d.colour);
    }
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (this.drops.length) {
      gl.uniform2f(at("size"), W, H);
      gl.uniform1i(at("count"), this.drops.length);
      gl.uniform4fv(at("ball[0]"), balls);
      gl.uniform3fv(at("tint[0]"), tints);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    this.context.clearRect(0, 0, W, H);
    this.context.drawImage(canvas, 0, canvas.height - H, W, H, 0, 0, W, H);
    this.clean = false;
  }
}
