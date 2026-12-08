// 획 JSON 을 두께 있는 물체로 세워 three.js 로 그림(브라우저 전용). 재질은 클레이·유리·유약·사틴 넷.
// 틀(소프트박스 환경, 바닥 비침, 조명)은 어제 scene.js 와 같은 결을 새로 짠 것
import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { DARK, accentOf, luminance, type Brand } from './brand.ts'
import { markShapes } from './mark-shapes.ts'
import { extrudeSoftV2, v2Pieces } from './scene3d-v2.ts'
import type { Role } from './stroke-v2.ts'
import { chainStrokes, markBox, strokePoints, SW, type Chain } from './stroke.ts'

const PI = Math.PI
const F = (n: number) => (+n).toFixed(4)
const lin = (h: string) => { const c = new THREE.Color(h); return `vec3(${F(c.r)},${F(c.g)},${F(c.b)})` }
export const rgba = (h: string, a: number) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})` }

const NOISE = `
varying vec3 vOP;
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.5+vn(p*2.03)*.25+vn(p*4.01)*.125+vn(p*8.1)*.0625;}
`
const CLAY_BUMP = ['fbm(vOP*2.6)*1.5+vn(vOP*30.)*.2', 0.0035] as const

interface Grad { p0: [number, number]; p1: [number, number]; a: string; b: string; ga: number; gb: number; emitOnly?: boolean }
interface Opt { color: string; rough?: number; cc?: number; ccr?: number; sheen?: number; sheenColor?: string; env?: number; bump?: readonly [string, number]; grad?: Grad; glass?: boolean; trans?: Partial<Pick<THREE.MeshPhysicalMaterial, 'thickness' | 'attenuationDistance' | 'ior' | 'dispersion' | 'specularIntensity'>> & { tint?: string } }

let SEQ = 0
function phys(o: Opt): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: o.color, roughness: o.rough ?? 0.3, metalness: 0, clearcoat: o.cc ?? 1, clearcoatRoughness: o.ccr ?? 0.06,
    sheen: o.sheen ?? 0, sheenRoughness: 0.55, sheenColor: new THREE.Color(o.sheenColor ?? '#ffffff'), envMapIntensity: o.env ?? 1,
  })
  if (o.glass) {
    const { tint, ...t } = o.trans ?? {}
    m.transmission = 1; m.thickness = 0.7; m.ior = 1.5; m.attenuationColor = new THREE.Color(tint ?? o.color); m.attenuationDistance = 0.9
    Object.assign(m, t)
  }
  const id = 'livery' + SEQ++
  m.customProgramCacheKey = () => id
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;attribute float aLit;varying float vLit;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position;vLit=aLit;')
    let col = '', emi = '', nrm = ''
    if (o.grad) {
      const G = o.grad, dx = G.p1[0] - G.p0[0], dy = G.p1[1] - G.p0[1]
      col += `float gt=clamp(dot(vOP.xy-vec2(${F(G.p0[0])},${F(G.p0[1])}),vec2(${F(dx)},${F(dy)}))/${F(dx * dx + dy * dy)},0.,1.);${G.emitOnly ? '' : `diffuseColor.rgb=mix(diffuseColor.rgb,mix(${lin(G.a)},${lin(G.b)},gt),vLit);`}`
      emi += `totalEmissiveRadiance+=mix(${lin(G.a)},${lin(G.b)},gt)*mix(${F(G.ga)},${F(G.gb)},gt)*vLit;`
    }
    if (o.bump) {
      const [h, k] = o.bump
      nrm += `{float hh=${h};vec2 dH=vec2(dFdx(hh),dFdy(hh))*${F(k)};vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
  vec3 R1=cross(sy,normal),R2=cross(normal,sx);float det=dot(sx,R1);normal=normalize(abs(det)*normal-sign(det)*(dH.x*R1+dH.y*R2));}`
    }
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit;\n' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + col)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + nrm)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + emi)
  }
  return m
}

// 꺾이는 곳을 둥글게 풀어 줌(관이 모서리에서 꺾여 보이지 않게). 원호처럼 이미 촘촘한 곳은 그대로 둠
function fillet(P: [number, number][], R: number): [number, number][] {
  const out: [number, number][] = [P[0]]
  for (let i = 1; i < P.length - 1; i++) {
    const a = new THREE.Vector2(...P[i - 1]), b = new THREE.Vector2(...P[i]), c = new THREE.Vector2(...P[i + 1])
    const d1 = b.clone().sub(a), d2 = c.clone().sub(b), l1 = d1.length(), l2 = d2.length()
    if (l1 < 1e-6 || l2 < 1e-6) continue
    d1.divideScalar(l1); d2.divideScalar(l2)
    if (d1.dot(d2) > 0.98) { out.push(P[i]); continue }
    const k = Math.min(R, l1 * 0.45, l2 * 0.45), s = b.clone().addScaledVector(d1, -k), e = b.clone().addScaledVector(d2, k)
    for (let j = 0; j <= 8; j++) {
      const t = j / 8, u = 1 - t // 이차 베지어: 시작, 꼭짓점, 끝
      out.push([u * u * s.x + 2 * u * t * b.x + t * t * e.x, u * u * s.y + 2 * u * t * b.y + t * t * e.y])
    }
  }
  out.push(P[P.length - 1])
  return out
}

/** 둥근 단면(초타원)을 중심선 따라 쓸어 만든 관. 두 끝은 둥글게 모아 닫음. 이음 없이 노멀이 이어짐 */
function tube(P: [number, number][], w: number, d: number): THREE.BufferGeometry {
  const N = 40, EXP = 3.6, END = 7, r = d * 0.34, V = P.map((p) => new THREE.Vector2(...p)), n = V.length
  const tan = V.map((_, i) => V[Math.min(i + 1, n - 1)].clone().sub(V[Math.max(i - 1, 0)]).normalize())
  // 각 점의 단면 방향(모서리는 이웃 두 선분의 각 이등분 방향으로 늘려 굵기를 지킴)
  const off = V.map((_, i) => {
    if (i === 0 || i === n - 1) return new THREE.Vector2(-tan[i].y, tan[i].x)
    const a = V[i].clone().sub(V[i - 1]).normalize(), b = V[i + 1].clone().sub(V[i]).normalize()
    return new THREE.Vector2(-(a.y + b.y), a.x + b.x).multiplyScalar(1 / (1 + a.dot(b)))
  })
  interface Ring { c: THREE.Vector2; s: number; o: THREE.Vector2 }
  const seq: Ring[] = []
  const endRings = (i: number, dir: number): Ring[] => Array.from({ length: END }, (_, j) => {
    const phi = (Math.PI / 2) * (0.2 + 0.8 * (j / END)) // 0.2*90도(끝, 작게) -> 거의 90도(본 굵기 직전)
    return { c: V[i].clone().addScaledVector(tan[i], dir * r * Math.cos(phi)), s: Math.sin(phi), o: off[i] }
  })
  seq.push(...endRings(0, -1))
  V.forEach((c, i) => seq.push({ c, s: 1, o: off[i] }))
  seq.push(...endRings(n - 1, 1).reverse())
  const pos: number[] = [], idx: number[] = []
  const sg = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), 2 / EXP)
  for (const R of seq) for (let k = 0; k < N; k++) {
    const th = (k / N) * Math.PI * 2, u = sg(Math.cos(th)) * (w / 2) * R.s, v = sg(Math.sin(th)) * (d / 2) * R.s
    pos.push(R.c.x + R.o.x * u, R.c.y + R.o.y * u, v)
  }
  for (let i = 0; i < seq.length - 1; i++) for (let k = 0; k < N; k++) {
    const a = i * N + k, b = i * N + ((k + 1) % N), c = a + N, e = b + N
    idx.push(a, b, c, b, e, c)
  }
  const at = (i: number) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])
  // 감는 방향: 가운데 링의 첫 삼각형이 바깥(중심에서 멀어지는 쪽)을 보게
  const m = Math.floor(seq.length / 2), t0 = [idx[m * N * 6], idx[m * N * 6 + 1], idx[m * N * 6 + 2]]
  const fn = at(t0[1]).sub(at(t0[0])).cross(at(t0[2]).sub(at(t0[0])))
  const ctr = new THREE.Vector3(seq[m].c.x, seq[m].c.y, 0)
  if (fn.dot(at(t0[0]).sub(ctr)) < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t }
  // 두 끝 뚜껑: 링을 복제해 부채꼴로 닫음(관과 노멀이 섞이지 않게)
  const cap = (ri: number, out: THREE.Vector2) => {
    const base = pos.length / 3
    for (let k = 0; k < N; k++) pos.push(pos[(ri * N + k) * 3], pos[(ri * N + k) * 3 + 1], pos[(ri * N + k) * 3 + 2])
    pos.push(seq[ri].c.x, seq[ri].c.y, 0)
    const c = base + N
    const f = at(base + 1).sub(at(base)).cross(at(c).sub(at(base)))
    const flip = f.x * out.x + f.y * out.y < 0
    for (let k = 0; k < N; k++) flip ? idx.push(base + ((k + 1) % N), base + k, c) : idx.push(base + k, base + ((k + 1) % N), c)
  }
  cap(0, tan[0].clone().negate()); cap(seq.length - 1, tan[n - 1])
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export type Finish = Brand['finish']

function material(finish: Finish, c1: string, c2: string, lit: Omit<Grad, 'a' | 'b' | 'ga' | 'gb'> | false, ceramic: boolean): THREE.MeshPhysicalMaterial {
  const body = ceramic ? new THREE.Color(c1).lerp(new THREE.Color('#efe8da'), 0.08).getStyle() : c1 // 강조가 있으면 몸을 아주 살짝만 도자기 쪽으로(주색은 그대로 보이게)
  const hot = new THREE.Color(c1).lerp(new THREE.Color(c2), 0.3).getStyle()
  const g = (ga: number, gb: number, emitOnly = false) => (lit ? { grad: { ...lit, a: c1, b: hot, ga, gb, emitOnly } } : {})
  switch (finish) {
    case 'glass': // 비치는 유리: 흰빛 도는 맑은 몸체, 두께만큼 색이 짙어짐, 가장자리 굴절·반사
      return phys({ color: new THREE.Color(c1).lerp(new THREE.Color('#ffffff'), 0.4).getStyle(), rough: 0.03, cc: 1, ccr: 0.02, env: 1.9, glass: true, trans: { tint: new THREE.Color(c1).lerp(new THREE.Color('#ffffff'), 0.15).getStyle(), thickness: 1.3, attenuationDistance: 3.5, ior: 1.6, dispersion: 0.15 }, ...g(0, 0.3, true) })
    case 'glaze': // 유약: 도자기처럼 매끈하고 깊은 광택, 아주 옅은 귤껍질 결
      return phys({ color: body, rough: 0.1, cc: 1, ccr: 0.02, env: 1.3, bump: ['fbm(vOP*7.)*1.', 0.0015], ...g(0.3, 1.15) })
    case 'satin': // 사틴: 비단처럼 부드럽게 퍼지는 빛, 가장자리에 옅은 광택막
      return phys({ color: body, rough: 0.36, cc: 0.5, ccr: 0.5, sheen: 1, sheenColor: c2, env: 0.9, ...g(0.3, 1.15) })
    default: // 클레이
      return phys({ color: body, rough: 0.46, cc: 0.25, ccr: 0.45, sheen: 0.3, sheenColor: '#ffffff', bump: CLAY_BUMP, ...g(0.35, 1.3) })
  }
}

// 점 p 에서 꺾인 선까지 거리
function distToLine(p: [number, number], L: [number, number][]) {
  let best = Infinity
  for (let i = 0; i < L.length - 1; i++) {
    const [a, b] = [L[i], L[i + 1]], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2))
    best = Math.min(best, Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy))
  }
  return best
}

/** 한 줄로 이어 붙인 획 안에서 강조(lit)가 걸린 획 근처만 1, 나머지는 0 (이음매에서 부드럽게 넘어감) */
function litMask(geo: THREE.BufferGeometry, own: [number, number][], others: [number, number][][]) {
  const pos = geo.getAttribute('position'), a = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const p: [number, number] = [pos.getX(i), pos.getY(i)]
    if (!others.length) { a[i] = 1; continue }
    const k = (Math.min(...others.map((o) => distToLine(p, o))) - distToLine(p, own)) / 0.1
    const t = Math.max(0, Math.min(1, (k + 1) / 2))
    a[i] = t * t * (3 - 2 * t)
  }
  geo.setAttribute('aLit', new THREE.BufferAttribute(a, 1))
}

// 글자·SVG 면 세우기용(획 심볼은 위 둥근 관을 씀)
function strokePoly(pts: [number, number][], t: number): [number, number][] {
  const P = pts.map((p) => new THREE.Vector2(...p)), n: THREE.Vector2[] = [], L: THREE.Vector2[] = [], R: THREE.Vector2[] = []
  for (let i = 0; i < P.length - 1; i++) { const d = P[i + 1].clone().sub(P[i]).normalize(); n.push(new THREE.Vector2(-d.y, d.x)) }
  for (let i = 0; i < P.length; i++) {
    let o: THREE.Vector2
    if (i === 0) o = n[0].clone()
    else if (i === P.length - 1) o = n[i - 1].clone()
    else o = n[i - 1].clone().add(n[i]).multiplyScalar(1 / (1 + n[i - 1].dot(n[i])))
    L.push(P[i].clone().addScaledVector(o, t / 2)); R.push(P[i].clone().addScaledVector(o, -t / 2))
  }
  return [...L, ...R.reverse()].map((v) => [v.x, v.y])
}
const shapeOf = (pts: [number, number][]) => { const s = new THREE.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); s.closePath(); return s }
function extrude(shape: THREE.Shape, depth: number, bev: number) {
  const d = Math.max(depth - 2 * bev, 0.001)
  const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 6, curveSegments: 64 })
  g.translate(0, 0, -d / 2)
  return g
}
// 클레이 느낌: 꼭짓점을 합쳐 노멀을 매끈하게
const soft = (g: THREE.BufferGeometry) => { g.deleteAttribute('normal'); g.deleteAttribute('uv'); const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m }

// 글자·올린 SVG 심볼: 면(과 선)을 그대로 세움. 강조(lit) 없음
function buildFlat(b: Brand, ms: NonNullable<ReturnType<typeof markShapes>>) {
  const [x0, y0, x1, y1] = ms.box
  const s = Math.min(1.8 / (y1 - y0), 2.0 / (x1 - x0)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  const T = ([x, y]: [number, number]): [number, number] => [(x - cx) * s, 1.0 + (cy - y) * s]
  const { primary: c1, secondary: c2 } = b.colors
  const glass = b.finish === 'glass'
  const group = new THREE.Group()
  // 작은 글자는 두께를 줄여 속(글자 구멍)이 안 막히게: 면 높이 중앙값의 절반까지
  const hs = ms.shapes.map((sh) => { const ys = sh.outer.map((p) => p[1]); return (Math.max(...ys) - Math.min(...ys)) * s }).sort((a, b) => a - b)
  const depth = Math.min(glass ? 0.5 : 0.56, Math.max(0.12, 0.5 * (hs[hs.length >> 1] ?? 1)))
  // 구멍(글자 속 공간)이 작으면 그 폭에 맞춰 더 얇게, 모서리 깎기도 구멍 폭에 비례해 줄임(깊은 우물이 되거나 깔때기로 뭉개지지 않게)
  const add = (shape: THREE.Shape, hole = Infinity) => {
    const d = Math.min(depth, Math.max(0.08, hole * 0.7)), bev = Math.min(glass ? 0.05 : 0.06, d / 5, hole * 0.1)
    const geo0 = extrude(shape, d, bev), geo = glass ? geo0 : soft(geo0)
    geo.setAttribute('aLit', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count), 1))
    group.add(new THREE.Mesh(geo, material(b.finish, c1, c2, false, false)))
  }
  for (const sh of ms.shapes) {
    const shape = shapeOf(sh.outer.map(T))
    for (const h of sh.holes) { const hp = new THREE.Path(); h.map(T).forEach((p, i) => (i ? hp.lineTo(p[0], p[1]) : hp.moveTo(p[0], p[1]))); hp.closePath(); shape.holes.push(hp) }
    const hole = Math.min(...sh.holes.map((h) => { const xs = h.map((p) => p[0]), ys = h.map((p) => p[1]); return Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * s }))
    add(shape, hole)
  }
  for (const l of ms.lines) if (l.pts.length > 1) add(shapeOf(strokePoly(l.pts.map(T), l.width * s)))
  return { group, light: new THREE.Color(c1) }
}

// 면 마크(v2): 조각마다 색 역할 재질. 어두운 타일 위에서도 보이게 ink 는 주색 쪽으로 끌어올림
function buildV2(b: Brand, m: Extract<Brand['mark'], { kind: 'shapes' }>) {
  const sc = v2Pieces(m), { primary, secondary, ink } = b.colors
  const lift = (c: string, to: string, t: number) => new THREE.Color(c).lerp(new THREE.Color(to), t).getStyle()
  // 어두운 타일에서 묻히지 않게, 너무 어두운 색은 같은 색상 그대로 밝기만 올림(상대 휘도 0.07 이상으로)
  const bright = (c: string) => { let k = 0, out = c; while (luminance(out) < 0.07 && k < 0.7) { k += 0.05; out = lift(c, '#ffffff', k) } return out }
  const col: Record<Role, string> = { primary: bright(primary), secondary: bright(secondary), accent: bright(accentOf(b.colors)), ink: bright(lift(ink, primary, 0.42)) }
  const group = new THREE.Group(), mats = new Map<string, THREE.MeshPhysicalMaterial>()
  for (const p of sc.pieces) {
    const key = `${p.role}|${p.alpha}`
    let mat = mats.get(key)
    if (!mat) {
      mat = material(b.finish, col[p.role], p.role === 'primary' ? secondary : primary, false, false)
      if (p.alpha < 1) { mat.transparent = true; mat.opacity = p.alpha }
      mats.set(key, mat)
    }
    const geo = extrudeSoftV2(p)
    geo.setAttribute('aLit', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count), 1))
    group.add(new THREE.Mesh(geo, mat))
  }
  return { group, light: new THREE.Color(primary) }
}

function buildMark(b: Brand, wide: number) {
  if (b.mark.kind === 'shapes') return buildV2(b, b.mark)
  const ms = markShapes(b.mark)
  if (ms) return buildFlat(b, ms)
  const sk = b.mark as Extract<Brand['mark'], { kind: 'strokes' }>
  const [x0, y0, x1, y1] = markBox(sk.strokes)
  const s = Math.min(1.8 / (y1 - y0 + SW), 2.0 / (x1 - x0 + SW)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  const T = ([x, y]: [number, number]): [number, number] => [(x - cx) * s, 1.0 + (cy - y) * s]
  const { primary: c1, secondary: c2 } = b.colors
  const group = new THREE.Group()
  const lines = sk.strokes.map((st) => strokePoints(st).map(T))
  // 이어지는 획은 한 몸으로 세움(끝 캡 사이의 홈이 안 생김)
  chainStrokes(sk.strokes).forEach((ch: Chain) => {
    const litIdx = ch.strokes.find((i) => sk.strokes[i].lit)
    const l = litIdx === undefined ? undefined : sk.strokes[litIdx].lit!
    const lit = l && { p0: T([l[0], l[1]]), p1: T([l[2], l[3]]) }
    const mat = material(b.finish, c1, c2, lit || false, sk.strokes.some((st) => st.lit))
    const geo = tube(fillet(ch.pts.map(T), SW * s * 1.0), SW * s * wide, SW * s * (wide - 0.15))
    if (lit && litIdx !== undefined) litMask(geo, lines[litIdx], ch.strokes.filter((i) => i !== litIdx).map((i) => lines[i]))
    else geo.setAttribute('aLit', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count), 1))
    group.add(new THREE.Mesh(geo, mat))
  })
  return { group, light: new THREE.Color(c1) }
}

// 환경: 어두운 방에 소프트박스 셋
function studio() {
  const sc = new THREE.Scene()
  sc.add(new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), new THREE.MeshBasicMaterial({ color: 0x0b0a09, side: THREE.BackSide })))
  const box = (w: number, h: number, col: number, k: number, pos: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide }))
    m.position.set(...pos); m.lookAt(0, 0, 0); sc.add(m)
  }
  box(14, 7, 0xfff4e6, 9, [-9, 13, 8]); box(3, 16, 0xffffff, 6, [15, 4, 4]); box(10, 3, 0xffd2b0, 3, [-14, 2, -6]); box(12, 6, 0xffffff, 1.6, [2, 6, 17])
  return sc
}

// 유리 뒤에 놓는 밝은 배경판. 굴절 때 비치는 빛이 되고, 최종 그림에는 찍히지 않음(투과 패스에서만 색이 나옴)
function glassBackdrop(primary: string): THREE.Mesh {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256
  const x = cv.getContext('2d')!, g = x.createRadialGradient(128, 160, 0, 128, 160, 200)
  const hi = new THREE.Color(primary).lerp(new THREE.Color('#ffffff'), 0.85), lo = new THREE.Color(primary).lerp(new THREE.Color('#ffffff'), 0.5)
  g.addColorStop(0, hi.getStyle()); g.addColorStop(0.55, new THREE.Color(primary).lerp(new THREE.Color('#ffffff'), 0.6).getStyle()); g.addColorStop(1, lo.getStyle())
  x.fillStyle = g; x.fillRect(0, 0, 256, 256)
  // 굴절이 눈에 보이도록 밝고 어두운 띠를 몇 줄 둠
  const band = (cx: number, w: number, c: string) => { const b = x.createLinearGradient(cx - w, 0, cx + w, 0); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(0.5, c); b.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = b; x.fillRect(cx - w, 0, 2 * w, 256) }
  band(52, 16, 'rgba(255,255,255,.85)'); band(110, 12, 'rgba(8,20,60,.7)'); band(170, 18, 'rgba(255,255,255,.8)'); band(222, 10, 'rgba(8,20,60,.6)')
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, depthWrite: false })
  const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), mat)
  m.position.set(0, 1, -3.2)
  m.onBeforeRender = (r) => { mat.colorWrite = r.getRenderTarget() !== null } // 메인 그림에서는 색을 쓰지 않음
  return m
}

export interface Stage { renderer: THREE.WebGLRenderer; scene: THREE.Scene; obj: THREE.Group; mir: THREE.Group; brand: Brand }

/** wide: 관 굵기 배율(선 굵기 대비). 64px 이하 작은 아이콘은 1.05 쯤으로 낮춰 두 줄이 뭉치지 않게 */
export function buildStage(b: Brand, wide = 1.3): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1); renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer)
  scene.environment = pm.fromScene(studio(), 0.03).texture
  const g = document.createElement('canvas'); g.width = g.height = 256
  const gx = g.getContext('2d')!, rg = gx.createRadialGradient(128, 128, 0, 128, 128, 128)
  rg.addColorStop(0, '#fff'); rg.addColorStop(0.45, '#fff'); rg.addColorStop(1, '#000'); gx.fillStyle = rg; gx.fillRect(0, 0, 256, 256)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: floorColor(b), roughness: 1, transparent: true, opacity: 0.86, alphaMap: new THREE.CanvasTexture(g), envMapIntensity: 0 }))
  floor.rotation.x = -PI / 2; floor.position.y = 0.001; floor.receiveShadow = true; floor.renderOrder = 2; scene.add(floor)
  const key = new THREE.DirectionalLight(0xfff1e2, 1.75); key.position.set(-3.5, 5.5, 4.5); key.castShadow = true
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.bias = -0.0004
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 16 }); scene.add(key)
  const rim = new THREE.DirectionalLight(0xffd9c0, 0.7); rim.position.set(4, 2.5, -4); scene.add(rim)
  const { group } = buildMark(b, wide)
  const obj = new THREE.Group(); obj.add(group)
  obj.traverse((m) => { if ((m as THREE.Mesh).isMesh) m.castShadow = m.receiveShadow = true })
  // 바닥 비침(거울상)은 12-08 사용자 결정으로 뺌. mir 는 회전 맞추기용 빈 묶음으로만 둠
  const mir = new THREE.Group()
  scene.add(obj)
  if (b.finish === 'glass') scene.add(glassBackdrop(b.colors.primary))
  return { renderer, scene, obj, mir, brand: b }
}

interface Cam { fov: number; pos: [number, number, number]; at: [number, number, number]; off?: [number, number] }
function shoot(S: Stage, w: number, h: number, ss: number, cam: Cam): HTMLCanvasElement {
  const { renderer, scene } = S
  renderer.setSize(w * ss, h * ss, false)
  const c = new THREE.PerspectiveCamera(cam.fov, w / h, 0.1, 60)
  c.position.set(...cam.pos); c.lookAt(...cam.at)
  if (cam.off) c.setViewOffset(w, h, cam.off[0] * w, cam.off[1] * h, w, h)
  renderer.render(scene, c)
  return renderer.domElement
}
const rrect = (x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) => { x.beginPath(); x.roundRect(a, b, w, h, r) }
const ICON_CAM: Cam = { fov: 22, pos: [1.9, 1.8, 7.5], at: [0.03, 0.96, 0] }

/** 3D 아이콘 타일 바탕 세 점(위, 가운데, 아래). bg.tone 이 light 면 종이색, brand 면 주색 계열 */
const mix = (a: string, c: string, t: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(c.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('')

/** 바닥 색: 어두운 바탕은 거의 검정, 밝은·브랜드 바탕은 타일 아래 색을 조금 눌러 이어지게 */
function floorColor(b: Brand): string {
  if (b.bg?.tone === 'light' || b.bg?.tone === 'brand') return mix(tileStops(b)[2], '#000000', 0.06)
  return '#080706'
}

function tileStops(b: Brand): [string, string, string] {
  if (b.bg?.tone === 'light') return [mix(b.colors.paper, '#ffffff', 0.5), b.colors.paper, mix(b.colors.paper, '#000000', 0.08)]
  if (b.bg?.tone === 'brand') return [mix(b.colors.primary, '#ffffff', 0.18), b.colors.primary, mix(b.colors.primary, '#000000', 0.25)]
  return ['#2a2623', '#171412', '#0c0a09']
}

/** 3D 앱 아이콘: 검은 둥근 타일 안에 물체와 바닥 비침 */
export function renderIcon(S: Stage, size: number, ss = 2): HTMLCanvasElement {
  S.obj.rotation.y = S.mir.rotation.y = 0
  const gl = shoot(S, size, size, ss, ICON_CAM)
  const cv = document.createElement('canvas'); cv.width = cv.height = size
  const x = cv.getContext('2d')!, k = size / 1024, m = 100 * k, t = 824 * k, r = 186 * k
  x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 28 * k; x.shadowOffsetY = 12 * k; rrect(x, m, m, t, t, r); x.fillStyle = '#141210'; x.fill(); x.restore()
  x.save(); rrect(x, m, m, t, t, r); x.clip()
  let g = x.createLinearGradient(0, m, 0, m + t); const [c0, c1, c2] = tileStops(S.brand); g.addColorStop(0, c0); g.addColorStop(0.55, c1); g.addColorStop(1, c2); x.fillStyle = g; x.fillRect(m, m, t, t)
  x.imageSmoothingQuality = 'high'; x.drawImage(gl, m, m, t, t); x.restore()
  g = x.createLinearGradient(0, m, 0, m + t); g.addColorStop(0, 'rgba(255,255,255,.30)'); g.addColorStop(0.18, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,.05)')
  rrect(x, m + 1.5 * k, m + 1.5 * k, t - 3 * k, t - 3 * k, r - 1.5 * k); x.strokeStyle = g; x.lineWidth = 3 * k; x.stroke()
  return cv
}

export interface OGText { no?: string; name: string; line: string; foot: string; bars: string[] }

/** OG 1200x630: 검은 바탕, 오른쪽 물체, 왼쪽 이름·한 줄 */
export function renderOG(S: Stage, t: OGText, w = 1200, h = 630, ss = 2): HTMLCanvasElement {
  S.obj.rotation.y = S.mir.rotation.y = -0.42
  const col = S.brand.colors.primary
  const gl = shoot(S, w, h, ss, { fov: 26, pos: [0.3, 0.95, 7.3], at: [0, 0.84, 0], off: [-0.225, 0] })
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h
  const x = cv.getContext('2d')!
  x.fillStyle = DARK; x.fillRect(0, 0, w, h)
  let g = x.createRadialGradient(w * 0.73, h * 0.52, 0, w * 0.73, h * 0.52, w * 0.3)
  g.addColorStop(0, rgba(col, 0.14)); g.addColorStop(0.5, rgba(col, 0.04)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, w, h)
  x.imageSmoothingQuality = 'high'; x.drawImage(gl, 0, 0, w, h)
  g = x.createLinearGradient(0, 0, w * 0.5, 0); g.addColorStop(0, 'rgba(18,17,16,.55)'); g.addColorStop(1, 'rgba(18,17,16,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h)
  const L = 84, maxW = 500
  x.textBaseline = 'top'
  // 이름 크기: 긴 이름은 폭에 맞춰 줄임
  let fs = 84; x.font = `620 ${fs}px "Geist"`; x.letterSpacing = `${-fs * 0.038}px`
  while (x.measureText(t.name).width > maxW && fs > 48) { fs -= 4; x.font = `620 ${fs}px "Geist"`; x.letterSpacing = `${-fs * 0.038}px` }
  x.font = '450 30px "Pretendard"'; x.letterSpacing = '-0.4px'
  const lines: string[] = []; let cur = ''
  const toks = t.line.includes(' ') ? t.line.split(/(?<= )/) : [...t.line]
  for (const ch of toks) { if (x.measureText(cur + ch).width > maxW && cur) { lines.push(cur.trim()); cur = '' } cur += ch }
  if (cur) lines.push(cur.trim())
  const lh = 40, blockH = (t.no ? 56 : 0) + fs * 1.04 + 22 + lines.length * lh
  let y = (h - 70 - blockH) / 2 + 10
  if (t.no) { x.fillStyle = col; x.font = '500 24px "Geist Mono"'; x.letterSpacing = '1.5px'; x.fillText('No.' + t.no, L, y); y += 56 }
  x.fillStyle = '#f4f1ec'; x.font = `620 ${fs}px "Geist"`; x.letterSpacing = `${-fs * 0.038}px`; x.fillText(t.name, L - 4, y); y += fs * 1.04 + 22
  x.fillStyle = '#b4aea6'; x.font = '450 30px "Pretendard"'; x.letterSpacing = '-0.4px'
  for (const ln of lines) { x.fillText(ln, L, y); y += lh }
  const by = h - 46 - 20
  t.bars.forEach((c, i) => { x.fillStyle = c; rrect(x, L + i * 7, by, 4, 20, 2); x.fill() })
  x.fillStyle = 'rgba(244,241,236,.72)'; x.font = '650 22px "Pretendard"'; x.letterSpacing = '-0.3px'; x.textBaseline = 'middle'
  x.fillText(t.foot, L + t.bars.length * 7 + 14, by + 11)
  return cv
}
