// Veyra 3D look: studio light, soft shadow, wet or waxy surfaces, light through flesh, kiwi fuzz.
// Used by the model viewer, and written to be reused in the website.
import * as T from 'three';

const SKIN = { // clearcoat = waxy or wet film; sss = how much light passes through
  apple: { clearcoat: .5, coatRough: .2, sss: .12 }, 'apple-slice': { clearcoat: .45, coatRough: .2, sss: .12 },
  mango: { clearcoat: .2, coatRough: .34, sss: .22 }, 'mango-slice': { clearcoat: .2, coatRough: .34, sss: .22 },
  banana: { clearcoat: .1, coatRough: .4, sss: .28 }, 'banana-slice': { clearcoat: .1, coatRough: .4, sss: .28 },
  pineapple: { clearcoat: .06, coatRough: .45, sss: .1 },
  'kiwi-whole': { fuzz: 42000 }, 'kiwi-half': { fuzz: 30000 }, 'kiwi-slice': { fuzz: 9000 },
};
const FLESH = { clearcoat: .4, coatRough: .16, sss: 1 };

export function studio(renderer, scene, lite) {
  const e = new T.Scene(); e.background = new T.Color(.26, .26, .25);
  for (const [x, y, z, w, h, i, c] of [[-4.2, 4.6, 2.6, 1.5, 3.2, 13, '#fff4e2'], [-2.3, 5.2, 2.8, 1.5, 3.2, 11, '#fff4e2'], [6, 2, 2, 1.2, 5, 2.6, '#e6efff'], [1, 4, -6, 5, 2.4, 5, '#ffffff'], [0, -5, 0, 14, 14, .55, '#e4dccb']]) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m);
  }
  scene.environment = new T.PMREMGenerator(renderer).fromScene(e, .02).texture; scene.environmentIntensity = .7;
  const key = new T.DirectionalLight('#fff0d6', 1.75); key.position.set(-2.4, 6.4, 3.6); key.castShadow = !lite;
  key.shadow.mapSize.set(512, 512); Object.assign(key.shadow.camera, { left: -2.3, right: 2.3, top: 2.6, bottom: -2.3, near: 1, far: 14 });
  key.shadow.radius = 10; key.shadow.blurSamples = 20; key.shadow.bias = -.0008; key.shadow.normalBias = .02;
  const rim = new T.DirectionalLight('#fff7e6', 1.1); rim.position.set(2.5, 2.4, -4.5); scene.add(key, rim);
  const ground = new T.Mesh(new T.CircleGeometry(9, 48), new T.ShadowMaterial({ color: '#3a2c14', opacity: .24 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -1.002; ground.receiveShadow = true; scene.add(ground);
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'), g = x.createRadialGradient(128, 128, 2, 128, 128, 126);
  g.addColorStop(0, 'rgba(40,28,10,.62)'); g.addColorStop(.3, 'rgba(40,28,10,.32)'); g.addColorStop(.65, 'rgba(40,28,10,.09)'); g.addColorStop(1, 'rgba(40,28,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const contact = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.position.y = -1; contact.renderOrder = -1; scene.add(contact);
  return { key, ground, contact };
}

// Light entering the front, plus a glow when lit from behind. The red channel of the roughness map says how thin each spot is.
function letLightThrough(mat, amount) {
  mat.onBeforeCompile = s => {
    s.uniforms.sss = { value: amount };
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float sss;\nvoid main() {').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{float thin=1.;
#ifdef USE_ROUGHNESSMAP
thin=texture2D(roughnessMap,vRoughnessMapUv).r;
#endif
vec3 deep=pow(diffuseColor.rgb,vec3(.72))*mix(vec3(1.),normalize(diffuseColor.rgb+.05)*1.5,.6);DirectionalLight dl;
#pragma unroll_loop_start
for(int i=0;i<NUM_DIR_LIGHTS;i++){{dl=directionalLights[i];float nl=dot(normal,dl.direction);float wrap=max(0.,(nl+.55)/1.55)-max(0.,nl);float back=pow(max(0.,dot(normalize(vViewPosition),-normalize(dl.direction+normal*.35))),2.5);reflectedLight.directDiffuse+=sss*thin*deep*dl.color*(wrap*.10+back*.34+.012);}}
#pragma unroll_loop_end
}
#endif`);
  };
  mat.customProgramCacheKey = () => 'sss' + amount;
}

function fuzz(m, n) {
  const p = m.geometry.attributes.position, N = m.geometry.attributes.normal, ix = m.geometry.index, g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, 0, 1, 0], 3)); g.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  const h = new T.InstancedMesh(g, new T.MeshStandardMaterial({ color: '#b79a68', roughness: 1, side: T.DoubleSide }), n), t = ix.count / 3, area = []; let tot = 0, seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, v = [0, 1, 2].map(() => new T.Vector3()), q = [0, 1, 2].map(() => new T.Vector3()), x = new T.Vector3(), y = new T.Vector3(), z = new T.Vector3(), e = new T.Vector3(), M = new T.Matrix4(), col = new T.Color();
  for (let i = 0; i < t; i++) { v.forEach((a, k) => a.fromBufferAttribute(p, ix.getX(i * 3 + k))); tot += e.subVectors(v[1], v[0]).cross(z.subVectors(v[2], v[0])).length(); area.push(tot); }
  for (let i = 0; i < n; i++) {
    const f = rnd() * tot; let lo = 0, hi = t - 1; while (lo < hi) { const c = lo + hi >> 1; if (area[c] < f) lo = c + 1; else hi = c; }
    v.forEach((a, k) => a.fromBufferAttribute(p, ix.getX(lo * 3 + k))); q.forEach((a, k) => a.fromBufferAttribute(N, ix.getX(lo * 3 + k)));
    let a = rnd(), b = rnd(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
    x.copy(v[0]).multiplyScalar(1 - a - b).addScaledVector(v[1], a).addScaledVector(v[2], b); y.copy(q[0]).multiplyScalar(1 - a - b).addScaledVector(q[1], a).addScaledVector(q[2], b).normalize();
    y.addScaledVector(e.set(rnd() - .5, rnd() - .9, rnd() - .5), 1.7).normalize(); z.set(rnd() - .5, rnd() - .5, rnd() - .5).cross(y).normalize();
    M.makeBasis(new T.Vector3().crossVectors(y, z).multiplyScalar(.0026), y.clone().multiplyScalar(.012 + .02 * rnd()), z); M.setPosition(x); h.setMatrixAt(i, M); h.setColorAt(i, col.setScalar(.55 + .6 * rnd()));
  }
  h.receiveShadow = true; return h;
}

export function upgrade(root, id, lite) {
  const meshes = []; root.traverse(m => m.isMesh && meshes.push(m));
  for (const m of meshes) {
    m.castShadow = m.receiveShadow = !lite; const o = m.material, flesh = o.name.startsWith('flesh'), leaf = o.name === 'leaf', p = flesh ? FLESH : (o.name === 'skin' && SKIN[id]) || (leaf ? { sss: .8 } : o.name === 'dried' ? { sss: 1 } : o.name === 'seed' ? { clearcoat: .7, coatRough: .12 } : null);
    if (!p) continue;
    if (p.clearcoat && !lite) {
      const n = new T.MeshPhysicalMaterial({ name: o.name, map: o.map, normalMap: o.normalMap, roughnessMap: o.roughnessMap, roughness: o.roughness, metalness: 0, color: o.color, side: o.side, clearcoat: p.clearcoat, clearcoatRoughness: p.coatRough, specularIntensity: .55 });
      if (o.normalMap) { n.normalScale.copy(o.normalScale); n.clearcoatNormalMap = o.normalMap; n.clearcoatNormalScale.copy(o.normalScale).multiplyScalar(.45); }
      m.material = n;
    }
    if (p.sss) letLightThrough(m.material, p.sss);
    if (p.fuzz && !lite) m.add(fuzz(m, p.fuzz));
  }
}
