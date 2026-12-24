// The storybook from The 7 Crowns. The pages bend, move and catch the light the way they do in the game:
// paper.json holds the game's simulated sheet, 7 ribs of 64 links over 120 steps.
import * as THREE from 'three';
import paper from './paper.json';

const { guides, columns, steps } = paper, W = 651, HT = 798, rows = 24, stride = columns + 1, count = stride * (rows + 1), poses = steps * 2;
const LEAF = 850, STAGGER = 170; // milliseconds, as in the game
const head = [[203, 70], [213, 58], [223, 54], [345, 48], [525, 41], [675, 32], [738, 33], [787, 38], [813, 45], [836, 56]];
const foot = [[185, 790], [195, 806], [205, 810], [226, 812], [318, 812], [482, 810], [653, 804], [740, 807], [791, 813], [819, 820], [836, 830]];
const along = (e, x) => { for (let i = 1; i < e.length; i++) if (x <= e[i][0]) return e[i - 1][1] + (e[i][1] - e[i - 1][1]) * (x - e[i - 1][0]) / (e[i][0] - e[i - 1][0]); return e[e.length - 1][1] };
const point = (u, v) => { const a = 836 - 633 * u, b = 836 - 651 * u; return [a + (b - a) * v, along(head, a) * (1 - v) + along(foot, b) * v] };

let X, Z, Y, D;
function table() {
  const raw = new Uint16Array(Uint8Array.from(atob(paper.angles), c => c.charCodeAt(0)).buffer), link = W / columns;
  X = new Float32Array((poses + 1) * count); Z = new Float32Array(X.length); Y = new Float32Array(count); D = new Float32Array(count);
  for (let r = 0; r <= rows; r++) {
    const v = r / rows, k = Math.min(guides - 2, Math.floor(v * (guides - 1))), m = v * (guides - 1) - k, at = r * stride;
    for (let i = 0; i <= columns; i++) { const [x, y] = point(i / columns, v); Y[at + i] = 470.5 - y; D[at + i] = i ? (836 - x) / (W * i / columns) : 1 }
    for (let f = 0; f <= poses; f++) {
      const lo = Math.min(steps - 1, f >> 1), s = f / 2 - lo, src = (lo * guides + k) * stride;
      for (let i = 1; i <= columns; i++) {
        const a = src + i, b = a + guides * stride, e = raw[a] * (1 - m) + raw[a + stride] * m, l = raw[b] * (1 - m) + raw[b + stride] * m, turn = Math.PI * (e * (1 - s) + l * s) / 65535, o = f * count + at + i;
        X[o] = X[o - 1] + link * Math.cos(turn); Z[o] = Z[o - 1] + link * Math.sin(turn);
      }
    }
  }
}
function bend(g, t) {
  const p = g.attributes.position, s = g.attributes.stroke, f = poses * t, lo = Math.min(poses - 1, Math.floor(f)), m = f - lo;
  for (let d = 0, a = lo * count; d < count; d++, a++) { const b = a + count; p.array[d * 3] = (X[a] * (1 - m) + X[b] * m) * D[d]; p.array[d * 3 + 1] = Y[d]; p.array[d * 3 + 2] = Z[a] * (1 - m) + Z[b] * m; s.array[d * 2] = (X[b] - X[a]) * D[d]; s.array[d * 2 + 1] = Z[b] - Z[a] }
  p.needsUpdate = s.needsUpdate = true; g.computeVertexNormals();
}

// Where the printed frames sit in the 1672 x 941 drawing of the spread
const FRAME = 'vec2 print(vec2 q){return vec2((q.x*1.148325-190.)/1540.,1.-(q.y*1.148325-20.)/950.);}';
function sheet(index, front, back, edges) {
  const g = new THREE.PlaneGeometry(W, HT, columns, rows); g.setAttribute('stroke', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, forceSinglePass: true, uniforms: { front: { value: front }, back: { value: back }, me: { value: index }, edges, lift: { value: 0 }, exposure: { value: 0 } },
    vertexShader: `attribute vec2 stroke;uniform float exposure;varying vec2 page,drift;varying vec3 p,nn;
      void main(){page=uv;p=position;nn=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);vec4 m=projectionMatrix*modelViewMatrix*vec4(stroke.x,0.,stroke.y,0.);drift=(m.xy-gl_Position.xy/gl_Position.w*m.w)*(exposure/gl_Position.w)*vec2(836.,470.5);}`,
    fragmentShader: `varying vec2 page,drift;varying vec3 p,nn;uniform sampler2D front,back;uniform int me;uniform vec3 edges[6];uniform float lift,exposure;${FRAME}
      vec3 ink(sampler2D s,vec2 c){vec3 still=texture2D(s,c).rgb;if(exposure==0.)return still;vec2 dx=dFdx(c),dy=dFdy(c);float t=length(drift);vec2 k=t<.001?vec2(1.,0.):drift/t,a=dx*k.x+dy*k.y,b=dy*k.x-dx*k.y;float w=(t/3.)*inversesqrt(1.+t*t/144.);vec2 f=a*sqrt(1.+w*w),o=w*a;return textureGrad(s,c,f,b).rgb*.46+(textureGrad(s,c-o,f,b).rgb+textureGrad(s,c+o,f,b).rgb)*.27;}
      float near(vec3 a,vec3 b,vec3 c){float v=2.*(1.-page.y);vec3 e=mix(mix(a,b,min(v,1.)),c,max(0.,v-1.));float h=max(0.,e.y-p.z),r=e.x+h*.47,s=3.+h*.14;return e.z*smoothstep(min(0.,r)-s,min(0.,r)+s,p.x)*(1.-smoothstep(max(0.,r)-s,max(0.,r)+s,p.x))*smoothstep(0.,96.,h);}
      void main(){
        float x=page.x*(1.-(18./651.)*page.y)*651.,y=470.5-p.y;
        vec3 color=gl_FrontFacing?ink(front,print(vec2(836.+x,y))):ink(back,print(vec2(836.-x,y)));
        vec3 n=normalize(nn)*(gl_FrontFacing?1.:-1.),ray=normalize(vec3(-880.,190.,687.)-p);
        float d=dot(n,ray),lamp=max(0.,d),wick=max(0.,-d),through=pow(max(0.,1.-abs(n.z)),3.),edge=smoothstep(.996,1.,page.x),bound=pow(1.-page.x,11.),tooth=fract(52.982*fract(dot(floor(page*vec2(741.,927.)),vec2(.06711,.00584))));
        vec3 fill=vec3(.74,.73,.74)+lamp*vec3(.46,.35,.21)+wick*vec3(.16,.093,.026)-.2*bound;
        if(gl_FrontFacing){float foil=smoothstep(.05,.14,color.r-color.g)*smoothstep(.036,.1,color.g-color.b)*(1.-smoothstep(.21,.55,color.g)),shine=max(0.,dot(n,normalize(ray+vec3(0.,0.,1.))));color+=vec3(.64,.36,.095)*foil*(pow(shine,72.)*(.68+.32*tooth)+.23*pow(shine,12.))*lift;}
        color*=mix(vec3(1.),fill,lift);
        float s=me==0?near(edges[3],edges[4],edges[5]):near(edges[0],edges[1],edges[2]);color*=exp(-vec3(.34,.42,.51)*s);
        color+=vec3(1.,.68,.29)*lift*(.078*through+(.18+.14*tooth)*edge);color*=1.+(.018*tooth-.009)*lift;
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }` }));
  m.frustumCulled = false; m.renderOrder = 3; return m;
}

async function open(book, section) {
  await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'assets/book-pages.js'; s.onload = ok; s.onerror = no; document.head.append(s) });
  const [title, second, third] = await Promise.all(window.__pages.map(u => new THREE.TextureLoader().loadAsync(u))); delete window.__pages;
  const M = 44, vw = 1672, vh = 888.25, canvas = document.createElement('canvas'), gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  for (const t of [title, second, third]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; gl.initTexture(t) }
  table();
  canvas.setAttribute('aria-hidden', 'true'); Object.assign(canvas.style, { left: -M / vw * 100 + '%', top: -M / vh * 100 + '%', width: (1 + 2 * M / vw) * 100 + '%', height: (1 + 2 * M / vh) * 100 + '%' });
  // The camera looks down from the head of the table; the shifted film keeps the flat book exactly where it is printed
  const cam = new THREE.PerspectiveCamera(2 * Math.atan(470.5 / 4900) * 180 / Math.PI, 1672 / 941, 3500, 5200); cam.position.set(0, 302, 4900); cam.setViewOffset(1672, 941, -M, 302 - M, vw + 2 * M, vh + 2 * M); cam.updateMatrixWorld();
  const world = new THREE.Scene(), edges = { value: Array.from({ length: 6 }, () => new THREE.Vector3()) };
  const flat = 'varying vec2 q;void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  // The last page waits under the others
  const under = new THREE.Mesh(new THREE.PlaneGeometry(W, HT).translate(W / 2, 40, 0), new THREE.ShaderMaterial({ depthWrite: false, transparent: true, uniforms: { pic: { value: third } }, vertexShader: flat, fragmentShader: `varying vec2 q;uniform sampler2D pic;${FRAME}void main(){gl_FragColor=vec4(texture2D(pic,print(vec2(836.+q.x,470.5-q.y))).rgb,1.);\n#include <colorspace_fragment>\n}` })); under.renderOrder = 1;
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(1500, 890), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { edges }, vertexShader: flat, fragmentShader: `varying vec2 q;uniform vec3 edges[6];
    float shade(vec3 a,vec3 b,vec3 c){float v=clamp((423.-q.y)/390.,0.,2.);vec3 e=mix(mix(a,b,min(v,1.)),c,max(0.,v-1.));float r=e.x+e.y*.47,s=2.6+e.y*.27;return e.z*smoothstep(min(0.,r)-s,min(0.,r)+s,q.x)*(1.-smoothstep(max(0.,r)-s,max(0.,r)+s,q.x))*(1.-smoothstep(420.-.26*e.y-s,426.-.26*e.y+s,q.y))*smoothstep(-340.-.24*e.y-s,-335.-.24*e.y+s,q.y);}
    void main(){float k=shade(edges[0],edges[1],edges[2])+shade(edges[3],edges[4],edges[5]);gl_FragColor=vec4(.017,.005,.002,(1.-exp(-k*.74))*(1.-smoothstep(650.,740.,abs(q.x)))*(1.-smoothstep(390.,445.,q.y))*smoothstep(-443.,-362.,q.y));\n#include <colorspace_fragment>\n}` })); desk.position.z = -6; desk.renderOrder = 2;
  const leaves = [sheet(0, title, second, edges), sheet(1, second, third, edges)]; world.add(under, desk, ...leaves);

  const pose = leaves.map(() => ({ at: 0, v: 0 })); let goal = 0, plan = null, begun = 0, raf = 0;
  // The game's timing: neighbours follow 170 ms apart, and a page caught in the air keeps its momentum
  const aim = (n, ms) => {
    goal = n; begun = ms; plan = pose.map(({ at, v }, i) => { const left = (i < n ? LEAF : 0) - at; return { at, v, go: Math.abs(left), dir: Math.sign(left), wait: 0 } });
    for (let i = 1; i < n; i++) if (plan[i].at === 0) plan[i].wait = Math.max(0, plan[i - 1].wait + STAGGER - plan[i - 1].at);
    for (let i = plan.length - 2; i >= n; i--) if (plan[i].at === LEAF) plan[i].wait = Math.max(0, plan[i + 1].wait + STAGGER - (LEAF - plan[i + 1].at));
  };
  const step = ms => {
    let busy = false;
    plan?.forEach((s, i) => {
      const age = ms - begun - s.wait, o = pose[i]; if (age >= s.go) { o.at = s.at + s.dir * s.go; o.v = 0; return } busy = true; if (age < 0) { o.at = s.at; o.v = 0; return }
      const pull = s.v ? s.v - s.dir : 0, b = Math.min(1, age / Math.min(102, s.go)), r = 1 - b, next = s.at + age * (s.dir + pull * r * r * r); o.at = Math.max(0, Math.min(LEAF, next)); o.v = next === o.at ? s.dir + pull * r * r * (1 - 4 * b) : 0;
    }); return busy;
  };
  const draw = () => {
    leaves.forEach((l, i) => {
      const t = pose[i].at / LEAF, lift = t > 0 && t < 1 ? Math.sin(Math.PI * t) : 0, u = l.material.uniforms; u.lift.value = lift; u.exposure.value = pose[i].v * 3.5 * poses / LEAF * (canvas.height / 941);
      l.position.z = .9 * THREE.MathUtils.lerp(-i, i - 1, .5 - .5 * Math.cos(Math.PI * t)); if (l.userData.t !== t) { bend(l.geometry, t); l.userData.t = t }
      const a = l.geometry.attributes.position; for (let k = 0; k < 3; k++) { const tip = stride * (rows / 2 * k + 1) - 1; edges.value[i * 3 + k].set(a.getX(tip), a.getZ(tip), Math.sqrt(lift)) }
    }); gl.render(world, cam);
  };
  const tick = ms => { raf = 0; const busy = step(ms); draw(); if (busy) raf = requestAnimationFrame(tick) };
  const look = () => {
    const r = section.getBoundingClientRect(), q = -r.top / (r.height - innerHeight || 1), n = q > (goal > 1 ? .62 : .66) ? 2 : q > (goal > 0 ? .26 : .3) ? 1 : 0; if (n === goal) return;
    const ms = performance.now(); step(ms); aim(n, ms); if (r.bottom < 0 || r.top > innerHeight) pose.forEach((o, i) => { o.at = i < n ? LEAF : 0; o.v = 0 }), plan = null; raf ||= requestAnimationFrame(tick);
  };
  const size = () => { const w = book.offsetWidth * (1 + 2 * M / vw); gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(w, book.offsetWidth * vh / vw * (1 + 2 * M / vh), false); draw() };
  size(); await gl.compileAsync(world, cam); draw(); book.append(canvas); addEventListener('resize', size); addEventListener('scroll', look, { passive: true }); look();
  canvas.addEventListener('webglcontextlost', () => canvas.remove());
  window.__book = { pose, set: (...t) => { cancelAnimationFrame(raf); raf = 0; plan = null; t.forEach((v, i) => { pose[i].at = v * LEAF; pose[i].v = 0 }); draw() } };
}

const book = document.querySelector('.book'), calm = matchMedia('(prefers-reduced-motion:reduce)');
if (book && !calm.matches) { const section = book.closest('.crowns'); new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); open(book, section).catch(e => console.warn('Page turn unavailable:', e.message)) }, { rootMargin: '150% 0px' }).observe(section) }
