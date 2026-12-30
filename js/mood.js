// Lamplight for a whole building from one small picture: a map of how much light reaches each spot of each storey, worked out when
// the lamps change. Every plain material looks itself up in it by where it is in the world, so no lamp costs anything to draw.
// It also gives the surfaces a little grain, the floors a reflection of the lamps, and the sunlit floor a bright edge.
import * as THREE from 'three';
const CELL = 0.25, STOREY = 5, REACH = 34, MAX = 3; // cells of the map, how many cells a lamp reaches, and the light that counts as full
const USUAL = { x0: -15, z0: -68, w: 120, d: 256, n: 3, range: [-14.4, 14.4, -67.4, -5.02] }; let { x0: X0, z0: Z0, w: W, d: D, n: N } = USUAL; // the corner of the map, its size in cells, storeys, and where indoors is. A level that needs another one says so in its `site`
const tex = () => { const t = new THREE.DataTexture(new Uint8Array(W * D * N * 4), W, D * N); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
const sheets = () => [0, 1].map(() => ({ light: tex(), lamps: tex(), key: '' })); let maps = sheets(); // with the power on, and in the blackout
const U = { kLight: { value: maps[0].light }, kLamp: { value: maps[0].lamps }, kOn: { value: 0 }, kAmb: { value: 0.3 }, kGain: { value: 1 }, kRim: { value: new THREE.Vector4() }, kDim: { value: 1 }, kSun: { value: new THREE.Vector4() }, kJam: { value: new THREE.Vector4() }, kBox: { value: new THREE.Vector4() }, kN: { value: 3 }, kRange: { value: new THREE.Vector4() }, kDynN: { value: 0 }, kDynP: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) }, kDynC: { value: Array.from({ length: 12 }, () => new THREE.Vector3()) }, kDynD: { value: Array.from({ length: 12 }, () => new THREE.Vector4()) } };
// Lights that move or flash: { p: Vector3, r: reach in metres, c: Color, k: strength, dir: Vector3 and cos for a beam, flat: true to stay on its own storey }. Push them here and take them out again. The twelve that matter most are drawn.
export const dyn = [];
let dynCap = 12; // how many moving lights the shaders draw; low quality draws fewer, which the loop below already breaks out of early
export function moodQuality(low) { dynCap = low ? 4 : 12; }
let wall = null, shade = null, reach = null; const sites = {}; // what is known about each level: its walls, and what each lamp reaches

function site(s) { ({ x0: X0, z0: Z0, w: W, d: D, n: N } = s); U.kBox.value.set(X0, Z0, W * CELL, D * CELL); U.kN.value = N; U.kRange.value.fromArray(s.range); }
site(USUAL);
function survey(solids) { // which cells are wall, and how much furniture stands round each one
  wall = new Uint8Array(W * D * N); const low = new Uint8Array(W * D * N); shade = new Uint8Array(W * D * N);
  const cell = (v, o, m) => Math.max(0, Math.min(m, Math.round((v - o) / CELL)));
  for (const b of solids) for (let n = 0; n < N; n++) { const y = n * STOREY; if (b.off || b.glass || b.rail || b.slab || b.ceil || b.door || b.prop && b.prop.barricade || b.y0 > y + 1.8 || b.y1 < y + 0.3) continue; const tall = b.y1 > y + 2.6, a0 = cell(b.x0, X0, W), a1 = cell(b.x1, X0, W), c0 = cell(b.z0, Z0, D), c1 = cell(b.z1, Z0, D); for (let z = c0; z < c1; z++) for (let x = a0; x < a1; x++) { const i = (n * D + z) * W + x; if (tall) wall[i] = 1; if (b.y0 < y + 0.5) low[i] = 1; } }
  for (let n = 0; n < N; n++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { let o = 0, t = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const X = x + b, Z = z + a; if (X < 0 || Z < 0 || X >= W || Z >= D) continue; t++; o += low[(n * D + Z) * W + X]; } shade[(n * D + z) * W + x] = 255 * (1 - 0.55 * o / t); }
}
function spread(l) { // the cells one lamp lights: a list of cell, strength
  const n = l.n, long = Math.max(l.w, l.d), k = Math.max(1, Math.round(long / 0.8)), p = (l.p || 1) * (n === 2 && !l.p ? 1.7 : 1) * 1.5 * (0.5 + long * 0.55) / k, out = new Map();
  const fall = l.key ? r => { const e = r / 25; return e < 1 ? 1.5 / (1.5 + r * r * CELL * CELL) * (1 - e * e) ** 2 : 0; } : r => 5 / (5 + r * r * CELL * CELL) * (1 - (r / REACH) ** 2); // an emergency lamp only makes a small pool of light
  for (let q = 0; q < k; q++) { const o = k > 1 ? (q / (k - 1) * 2 - 1) * long * 0.8 : 0, lx = (l.x + (l.w > l.d ? o : 0) - X0) / CELL, lz = (l.z + (l.w > l.d ? 0 : o) - Z0) / CELL;
    for (let z = Math.max(0, Math.floor(lz - REACH)); z < Math.min(D, lz + REACH); z++) for (let x = Math.max(0, Math.floor(lx - REACH)); x < Math.min(W, lx + REACH); x++) {
      const dx = x + 0.5 - lx, dz = z + 0.5 - lz, r = Math.hypot(dx, dz); if (r > REACH) continue; const s = Math.ceil(r); let open = true; for (let j = 2; j < s; j++) if (wall[(n * D + Math.floor(lz + dz * j / s)) * W + Math.floor(lx + dx * j / s)]) { open = false; break; }
      if (open) { const i = (n * D + z) * W + x; out.set(i, (out.get(i) || 0) + p * fall(r)); } } }
  return [...out];
}
function bake(m, lamps) {
  const sum = new Float32Array(W * D * N * 3), c = new THREE.Color(), white = new THREE.Color('#fff'), g = m.lamps.image.data, a = m.light.image.data; g.fill(0);
  for (const l of lamps) { const id = l.key || l; if (!reach.has(id)) reach.set(id, spread(l)); c.set(l.c); for (let z = Math.floor((l.z - l.d - Z0) / CELL - 0.3); z <= Math.ceil((l.z + l.d - Z0) / CELL - 0.7); z++) for (let x = Math.floor((l.x - l.w - X0) / CELL - 0.3); x <= Math.ceil((l.x + l.w - X0) / CELL - 0.7); x++) if (x >= 0 && z >= 0 && x < W && z < D) { const i = ((l.n * D + z) * W + x) * 4; g[i] = 255 * c.r; g[i + 1] = 255 * c.g; g[i + 2] = 255 * c.b; } c.lerp(white, 0.35); for (const [i, v] of reach.get(id)) { sum[i * 3] += c.r * v; sum[i * 3 + 1] += c.g * v; sum[i * 3 + 2] += c.b * v; } }
  for (let n = 0; n < N; n++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { const i = (n * D + z) * W + x; let r = 0, e = 0, b = 0, t = 0; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= W || Z >= D) continue; const j = (n * D + Z) * W + X; if (wall[j]) continue; t++; r += sum[j * 3]; e += sum[j * 3 + 1]; b += sum[j * 3 + 2]; } const k = t ? 255 / t / MAX : 0; a[i * 4] = Math.min(255, r * k); a[i * 4 + 1] = Math.min(255, e * k); a[i * 4 + 2] = Math.min(255, b * k); a[i * 4 + 3] = shade[i]; }
  m.light.needsUpdate = m.lamps.needsUpdate = true;
}

const HEAD = `varying vec3 vKp;uniform sampler2D kLight,kLamp;uniform float kDim,kOn,kAmb,kGain;uniform vec4 kRim;uniform vec4 kSun,kJam,kBox,kRange;uniform float kN;uniform int kDynN;uniform vec4 kDynP[12],kDynD[12];uniform vec3 kDynC[12];
float kH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float kNo(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kH(i),kH(i+vec2(1,0)),f.x),mix(kH(i+vec2(0,1)),kH(i+vec2(1,1)),f.x),f.y);}
vec2 kUv(vec2 q,float n){vec2 u=(q-kBox.xy)/kBox.zw;return vec2(clamp(u.x,.005,.995),(clamp(u.y,.003,.997)+n)/kN);}
float kIn(vec3 p){return step(kRange.x,p.x)*step(p.x,kRange.y)*step(p.z,kRange.w)*step(kRange.z,p.z)*step(-.5,p.y);}
float kHole(float x,float z){return step(abs(x),11.)*step(z,-28.)*step(-44.,z);}
// the same sum as sunAt in tower.js, so the bright edge is where he really stops
float kLit(vec3 p){float i=clamp(floor((p.x+14.)/9.3333),0.,2.),o=i<.5?kSun.x:i<1.5?kSun.y:kSun.z,j=i<.5?kJam.x:i<1.5?kJam.y:kJam.z,y=p.y+.15,z=p.z-(15.-y)/kSun.w,a=p.z-(9.8-y)/kSun.w,b=p.z-(4.8-y)/kSun.w;
 float r=o*step(j,z)*step(z,-25.)*step(p.z,-25.)*step(-47.,p.z);r*=max(step(9.6,y),kHole(p.x,a)*(1.-step(8.,p.x)*step(a,-36.)));return r*max(step(4.6,y),kHole(p.x,b));}`;
const BODY = `{vec3 kn=inverseTransformDirection(normal,viewMatrix);float s=clamp(floor((vKp.y+.12)/${STOREY}.),0.,kN-1.),h=vKp.y-s*${STOREY}.,flat_=step(.5,abs(kn.y));
 #ifdef KP_WORLD
 vec2 kp=abs(kn.y)>.5?vKp.xz:abs(kn.x)>.5?vKp.zy:vKp.xy;float grain=kNo(kp*9.)*.5+kNo(kp*vec2(.9,.6))*.5;
 reflectedLight.indirectDiffuse*=.88+.24*grain;reflectedLight.directDiffuse*=.91+.18*grain;
 #else
 float grain=.5;
 #endif
 if(kOn>0.&&kIn(vKp)>.5){vec4 l=texture2D(kLight,kUv(vKp.xz+kn.xz*.35,s));vec3 L=l.rgb*${MAX}.*kGain;
  float up=kn.y>.5?1.:kn.y<-.5?.8:mix(.7,1.15,smoothstep(0.,4.,h));
  #ifdef KP_WORLD
  float ao=mix(1.,l.a,step(.5,kn.y)*step(h,.2))*mix(.74,1.,smoothstep(0.,.5,h+flat_))*mix(.82,1.,smoothstep(0.,.7,4.6-h+flat_)),amb=kAmb;
  #else
  float ao=1.,amb=kAmb+.16+kRim.w*.35;
  #endif
  vec3 T=vec3(amb*(s>1.5&&kN<4.?1.45:1.))+L*up;reflectedLight.indirectDiffuse*=T*(1.+T*.12)/(1.+T*.45)*ao*1.12;reflectedLight.directDiffuse*=mix(1.,.25+.75*min(1.,L.g),kDim);
  #ifdef KP_GLOSS
  vec3 v=normalize(vKp-cameraPosition),r=vec3(v.x,-v.y,v.z);vec2 q=vKp.xz+r.xz*(4.55-h)/max(r.y,.05)+(grain-.5)*.35,e=normalize(r.xz+1e-4)*.35;float f=KP_GLOSS*(.12+.88*pow(1.-max(-v.y,0.),4.));
  if(kIn(vec3(q.x,1.,q.y))>.5){vec3 m=texture2D(kLamp,kUv(q,s)).rgb*.4+texture2D(kLamp,kUv(q+e,s)).rgb*.3+texture2D(kLamp,kUv(q-e,s)).rgb*.3;reflectedLight.directDiffuse+=(m*1.6+L*.05)*f;}
  if(kSun.x+kSun.y+kSun.z>0.&&vKp.z<-25.){float c=kLit(vKp),o=min(min(kLit(vKp+vec3(.13,0.,0.)),kLit(vKp-vec3(.13,0.,0.))),min(kLit(vKp+vec3(0.,0.,.13)),kLit(vKp-vec3(0.,0.,.13))));reflectedLight.directDiffuse+=vec3(1.,.72,.38)*(c*.1+c*(1.-o)*.75);}
  #endif
 }
 #ifndef KP_WORLD
 if(kRim.w>0.){float e=1.-abs(dot(normal,normalize(vViewPosition)));reflectedLight.directDiffuse+=kRim.rgb*kRim.w*(e*e*e)*(.45+.55*smoothstep(-.6,.8,kn.y));}
 #endif
 for(int i=0;i<12;i++){if(i>=kDynN)break;vec3 d=kDynP[i].xyz-vKp;float q=dot(d,d),r=kDynP[i].w;if(q>r*r)continue;q=sqrt(q);d/=q;float a=1.-q/r;a*=a*(1.+1.5/(1.+q));
  if(kDynD[i].w>-1.5){float c=dot(-d,kDynD[i].xyz);a*=smoothstep(kDynD[i].w,mix(kDynD[i].w,1.,.45),c);}else if(kDynD[i].w<-2.5)a*=step(abs(floor((kDynP[i].y+.12)/${STOREY}.)-s),.5);
  #ifdef KP_WORLD
  float u=max(dot(kn,d),0.)*.85+.15;
  #else
  float u=dot(kn,d)*.4+.6;
  #endif
  reflectedLight.directDiffuse+=diffuseColor.rgb*kDynC[i]*a*u;
  #ifdef KP_GLOSS
  vec3 hv=normalize(d-normalize(vKp-cameraPosition));reflectedLight.directDiffuse+=kDynC[i]*a*pow(max(dot(kn,hv),0.),70.)*KP_GLOSS*(.6+grain);
  #endif
 }}`;
// world: grain and shading in the corners, for the building. Without it, for people and things that move.
function patch(m, world) {
  if (!m.isMeshLambertMaterial || m.userData.mood) return m; m.userData.mood = true; m.defines = { ...m.defines, ...(world ? { KP_WORLD: 1 } : {}), ...(m.userData.gloss ? { KP_GLOSS: m.userData.gloss.toFixed(2) } : {}) };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vKp;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 k=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nk=instanceMatrix*k;\n#endif\nvKp=(modelMatrix*k).xyz;}'); s.fragmentShader = HEAD + '\n' + s.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + BODY); };
  m.customProgramCacheKey = () => 'mood'; return m;
}
export const soft = m => patch(m, false), lambert = o => soft(new THREE.MeshLambertMaterial(o));
export function moodUse(id) { if (!sites[id]) return; ({ wall, shade, reach, maps } = sites[id]); site(sites[id].s); for (const m of maps) m.key = ''; } // the map belongs to the level being played
export function moodLevel(group, solids, id, s = USUAL) { site(s); survey(solids); sites[id] = { wall, shade, reach: new Map(), s, maps: sheets() }; group.traverse(o => { for (const m of [].concat(o.material || [])) patch(m, true); }); }
// Every frame: L is the level, or null for one that has its own plain light.
const near = new THREE.Vector3(), rimC = new THREE.Color();
function moving(eye) {
  const l = dyn.length > dynCap && eye ? dyn.map(d => [d, near.copy(d.p).sub(eye).length() - d.r * (0.6 + (d.k ?? 1) * 0.4)]).sort((a, b) => a[1] - b[1]).slice(0, dynCap).map(a => a[0]) : dyn;
  U.kDynN.value = Math.min(dynCap, l.length); for (let i = 0; i < U.kDynN.value; i++) { const d = l[i], k = d.k ?? 1; U.kDynP.value[i].set(d.p.x, d.p.y, d.p.z, d.r); U.kDynC.value[i].set(d.c.r * k, d.c.g * k, d.c.b * k); if (d.dir) U.kDynD.value[i].set(d.dir.x, d.dir.y, d.dir.z, d.cos); else U.kDynD.value[i].set(0, 0, 0, d.flat ? -3 : -2); }
}
export function moodStep(L, M, eye) {
  moving(eye);
  const rim = L && M.rim; if (rim) U.kRim.value.set(...rimC.set(rim.c).toArray(), 0).setW(rim.k); else U.kRim.value.w = 0; // M.rim: { c: colour, k: strength }, a thin edge of light on people and not on the room, so a dark fight can still be read
  U.kOn.value = L ? 1 : 0; if (!L) return; const e = L.mood(M), m = maps[M.power ? 0 : 1], ease = (u, v) => { u.value += (v - u.value) * 0.05; if (Math.abs(u.value - v) > 0.6) u.value = v; };
  if (e.gain || !m.key) { const key = M.power ? 'on' : M.lamps.map(l => l.on ? 1 : 0).join(''); if (m.key !== key) { m.key = key; bake(m, L.lit(M)); } }
  U.kLight.value = m.light; U.kLamp.value = m.lamps; ease(U.kAmb, e.amb); ease(U.kGain, e.gain); U.kDim.value = e.dim;
  const o = M.phase === 'dawn' || M.full ? [0, 0, 0] : M.open.map(v => v ? 1 : 0); U.kSun.value.set(o[0], o[1], o[2], M.tan); const j = M.jam || [-47, -47, -47]; U.kJam.value.set(j[0], j[1], j[2], 0);
}
