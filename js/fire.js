// Fire and smoke. Both are pools of flat pictures drawn by a small shader, one draw call each, so a phone can fill a building with them.
// Fire: flames that always face the camera. Smoke: a layer that hangs from the ceiling down to a height, drawn as sheets lying down and standing across it.
import * as THREE from 'three';
import { qual } from './qual.js';
const NF = 170, NS = 420, NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
const quads = (n, extra) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, s] of extra) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * s), s)); g.instanceCount = 0; return g; };

export function makeFire(scene) {
  const time = { value: 0 }, look = { value: new THREE.Color('#1b1614') }, lit = { value: new THREE.Color('#6b2f14') }, fg = quads(NF, [['at', 3], ['size', 4]]), sg = quads(NS, [['at', 3], ['size', 4], ['edge', 2]]);
  const fm = new THREE.Mesh(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time },
    vertexShader: `attribute vec3 at;attribute vec4 size;varying vec2 u;varying float s;varying float w;void main(){u=uv;s=size.z;w=size.w;vec3 d=cameraPosition-at;vec2 r=normalize(vec2(d.z,-d.x)+1e-4);vec3 p=at+vec3(r.x,0.,r.y)*position.x*size.x+vec3(0.,position.y*size.y,0.);p.xz+=normalize(d.xz+1e-4)*.12;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 u;varying float s;varying float w;uniform float time;${NOISE}
void main(){float t=time*1.5+s*7.;vec2 p=vec2((u.x-.5)*2.,u.y);p.x+=(n2(vec2(u.y*2.4-t*1.1,s*9.))-.5)*.75*u.y;
float n=n2(vec2(p.x*2.6+s*31.,u.y*3.-t*1.7))*.62+n2(vec2(p.x*5.5+s*17.,u.y*6.-t*2.9))*.38;
float tongues=.62+.5*n2(vec2(p.x*1.9+s*53.,t*.7));float body=(1.-smoothstep(.25,1.,abs(p.x)))*(1.-smoothstep(.0,tongues,u.y));float f=body*1.15+n*.75-.62-u.y*.25;f*=smoothstep(0.,.05,u.y+.03);if(f<.02)discard;
vec3 c=mix(vec3(.75,.1,.015),vec3(1.,.38,.04),smoothstep(.04,.3,f));c=mix(c,vec3(1.,.82,.36),smoothstep(.3,.62,f));gl_FragColor=vec4(c,smoothstep(.02,.16,f)*w);
#include <colorspace_fragment>
}` }));
  const sm = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time, look, lit },
    vertexShader: `attribute vec3 at;attribute vec4 size;attribute vec2 edge;varying vec2 u,e;varying vec3 q;varying float k,up;void main(){u=uv;e=edge;k=size.w;up=size.z;vec3 p=at+(size.z>.5?vec3(position.x*size.x,position.y*size.y,0.):vec3(position.x*size.x,0.,(position.y-.5)*size.y));q=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 u,e;varying vec3 q;varying float k,up;uniform float time;uniform vec3 look,lit;${NOISE}
void main(){vec2 p=up>.5?vec2(q.x*.8+q.z*3.1,q.y*1.1-time*.12):q.xz*.75;p+=vec2(time*.16,time*.09);float n=n2(p)*.55+n2(p*2.3+7.)*.3+n2(p*4.9-time*.2)*.15;
vec2 a=smoothstep(vec2(0.),e,u)*smoothstep(vec2(0.),e,1.-u);float f=up>.5?a.x*smoothstep(0.,.34,u.y+(n-.5)*.3):a.x*a.y;f*=smoothstep(.16,.62,n+.12)*k*smoothstep(.15,1.1,distance(q,cameraPosition));if(f<.01)discard;
gl_FragColor=vec4(mix(look,lit,smoothstep(.45,.95,n)*.32),f);
#include <colorspace_fragment>
}` }));
  for (const m of [sm, fm]) { m.frustumCulled = false; m.visible = false; scene.add(m); } sm.renderOrder = 3; fm.renderOrder = 4;
  const F = { list: [], zones: [], flame: fm.material, smoke: { look: look.value, lit: lit.value } };
  // fires: [x, y, z, width, height, strength?]
  F.fires = list => { F.list = list.map((q, i) => { const [x, y, z, w, h, k = 1] = q; return { x, y, z, w, h, k, now: 0, s: (i * 0.618) % 1 }; }); };
  // smoke: { x0, x1, z0, z1, y, low, top, thick }. low is the height of its underside above the floor y, and may change every frame
  F.fill = zones => { F.zones = zones; };
  F.step = (dt, eye) => {
    time.value += dt; let n = 0; const a = fg.attributes.at.array, b = fg.attributes.size.array;
    for (const f of F.list) { f.now += (f.k - f.now) * Math.min(1, dt * 1.4); if (f.now < 0.02 || Math.abs(f.y - eye.y) > 7 || n + 2 > NF) continue; for (let j = 0; j < (qual.low ? 1 : 2); j++) { a.set([f.x + (j ? 0.22 * f.w * (f.s - 0.5) : 0), f.y - 0.03, f.z + (j ? 0.18 : 0)], n * 3); b.set([f.w * (j ? 0.75 : 1), f.h * (j ? 0.72 : 1) * (0.5 + 0.5 * f.now), (f.s + j * 0.37) % 1, Math.min(1, f.now * 1.4)], n * 4); n++; } }
    fg.instanceCount = n; fm.visible = n > 0; fg.attributes.at.needsUpdate = fg.attributes.size.needsUpdate = true;
    n = 0; const c = sg.attributes.at.array, d = sg.attributes.size.array, e = sg.attributes.edge.array;
    for (const q of F.zones) {
      const top = q.top ?? 3.35; if (q.low > top - 0.1 || Math.abs(q.y - eye.y + 1.5) > 4 || !(q.thick > 0.02)) continue; const w = q.x1 - q.x0, l = q.z1 - q.z0, x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2, h = top - q.low, ex = 0.12, ez = Math.min(0.45, 1.2 / l);
      const put = (y, s, up, k, ex2, ez2, zz) => { if (n >= NS) return; c.set([x, y, zz], n * 3); d.set([w, s, up, k], n * 4); e.set([ex2, ez2], n * 2); n++; };
      const m = qual.low ? Math.max(1, Math.round(l / 2.6)) : Math.max(2, Math.round(l / 1.3)), dir = eye.z > z ? 1 : -1; for (let i = 0; i < m; i++) { const zz = z - dir * l / 2 + dir * l * (i + 0.5) / m; put(q.y + q.low - 0.12, h + 0.12, 1, 0.42 * q.thick, ex, 1, zz); } // far ones first
      for (let i = 0; i < (qual.low ? 2 : 4); i++) { const y = q.low + [0.75, 0.42, 0.16, 0][i]; if (y < top) put(q.y + y, l, 0, [0.7, 0.6, 0.5, 0.36][i] * q.thick, ex, ez, z); }
    }
    sg.instanceCount = n; sm.visible = n > 0; sg.attributes.at.needsUpdate = sg.attributes.size.needsUpdate = sg.attributes.edge.needsUpdate = true;
  };
  // How low the smoke hangs above this point, as a height in the world, or Infinity.
  F.under = p => { let y = Infinity; for (const q of F.zones) if (q.thick > 0.5 && p.x > q.x0 && p.x < q.x1 && p.z > q.z0 && p.z < q.z1 && p.y > q.y - 0.5 && p.y < q.y + 3.6) y = Math.min(y, q.y + q.low); return y; };
  // The fire that burns someone standing here, if any.
  F.burns = p => { for (const f of F.list) if (f.now > 0.4 && p.y < f.y + f.h * 0.7 && p.y > f.y - 1.2) { const dx = p.x - f.x, dz = p.z - f.z, r = 0.14 + f.w * 0.3; if (dx * dx + dz * dz < r * r) return f; } return null; };
  F.clear = () => { F.list = []; F.zones = []; fg.instanceCount = sg.instanceCount = 0; fm.visible = sm.visible = false; };
  return F;
}
