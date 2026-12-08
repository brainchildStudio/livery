// 획 JSON 을 두께 있는 물체로 세워 three.js 로 그림(브라우저 전용). 재질은 클레이·유리·유약·사틴 넷.
// 틀(소프트박스 환경, 바닥 비침, 조명)은 어제 scene.js 와 같은 결을 새로 짠 것
import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { DARK, type Brand } from '../../src/engine/brand.ts'
import { chainStrokes, markBox, strokePoints, SW, type Chain } from '../../src/engine/stroke.ts'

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
const CLAY_BUMP = ['fbm(vOP*2.6)*1.5+vn(vOP*30.)*.2+vn(vOP*80.)*.12', 0.011] as const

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

// 꺾인 선 하나를 두께 t 의 다각형으로(모서리는 뾰족하게 맞댐, 끝은 직각으로 자름)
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

export type Finish = Brand['finish']

function material(finish: Finish, c1: string, c2: string, lit: Omit<Grad, 'a' | 'b' | 'ga' | 'gb'> | false): THREE.MeshPhysicalMaterial {
  const g = (ga: number, gb: number, emitOnly = false) => (lit ? { grad: { ...lit, a: c1, b: c2, ga, gb, emitOnly } } : {})
  switch (finish) {
    case 'glass': // 비치는 유리: 흰빛 도는 맑은 몸체, 두께만큼 색이 짙어짐, 가장자리 굴절·반사
      return phys({ color: new THREE.Color(c1).lerp(new THREE.Color('#ffffff'), 0.4).getStyle(), rough: 0.03, cc: 1, ccr: 0.02, env: 1.9, glass: true, trans: { tint: new THREE.Color(c1).lerp(new THREE.Color('#ffffff'), 0.15).getStyle(), thickness: 1.3, attenuationDistance: 3.5, ior: 1.6, dispersion: 0.15 }, ...g(0, 0.3, true) })
    case 'glaze': // 유약: 도자기처럼 매끈하고 깊은 광택, 아주 옅은 귤껍질 결
      return phys({ color: c1, rough: 0.1, cc: 1, ccr: 0.02, env: 1.3, bump: ['fbm(vOP*7.)*1.', 0.004], ...g(0, 0.16) })
    case 'satin': // 사틴: 비단처럼 부드럽게 퍼지는 빛, 가장자리에 옅은 광택막
      return phys({ color: c1, rough: 0.5, cc: 0.6, ccr: 0.6, sheen: 1, sheenColor: c2, env: 0.9, ...g(0, 0.2) })
    default: // 클레이
      return phys({ color: c1, rough: 0.56, cc: 0, sheen: 0.35, sheenColor: '#ffffff', bump: CLAY_BUMP, ...g(0, 0.22) })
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

function buildMark(b: Brand) {
  const [x0, y0, x1, y1] = markBox(b.mark.strokes)
  const s = Math.min(1.8 / (y1 - y0 + SW), 2.0 / (x1 - x0 + SW)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
  const T = ([x, y]: [number, number]): [number, number] => [(x - cx) * s, 1.0 + (cy - y) * s]
  const { primary: c1, secondary: c2 } = b.colors
  const glass = b.finish === 'glass'
  const group = new THREE.Group()
  const lines = b.mark.strokes.map((st) => strokePoints(st).map(T))
  // 이어지는 획은 한 몸으로 세움(끝 캡 사이의 홈이 안 생김)
  chainStrokes(b.mark.strokes).forEach((ch: Chain) => {
    const litIdx = ch.strokes.find((i) => b.mark.strokes[i].lit)
    const l = litIdx === undefined ? undefined : b.mark.strokes[litIdx].lit!
    const lit = l && { p0: T([l[0], l[1]]), p1: T([l[2], l[3]]) }
    const mat = material(b.finish, c1, c2, lit || false)
    const poly = strokePoly(ch.pts.map(T), SW * s)
    const geo0 = extrude(shapeOf(poly), glass ? 0.5 : 0.56, glass ? 0.05 : 0.06)
    const geo = glass ? geo0 : soft(geo0)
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

export function buildStage(b: Brand): Stage {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setPixelRatio(1); renderer.setClearColor(0x000000, 0)
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer)
  scene.environment = pm.fromScene(studio(), 0.03).texture
  const g = document.createElement('canvas'); g.width = g.height = 256
  const gx = g.getContext('2d')!, rg = gx.createRadialGradient(128, 128, 0, 128, 128, 128)
  rg.addColorStop(0, '#fff'); rg.addColorStop(0.45, '#fff'); rg.addColorStop(1, '#000'); gx.fillStyle = rg; gx.fillRect(0, 0, 256, 256)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 64), new THREE.MeshStandardMaterial({ color: 0x080706, roughness: 0.35, transparent: true, opacity: 0.86, alphaMap: new THREE.CanvasTexture(g), envMapIntensity: 0.08 }))
  floor.rotation.x = -PI / 2; floor.position.y = 0.001; floor.receiveShadow = true; floor.renderOrder = 2; scene.add(floor)
  const key = new THREE.DirectionalLight(0xfff1e2, 1.75); key.position.set(-3.5, 5.5, 4.5); key.castShadow = true
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 7; key.shadow.bias = -0.0004
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 16 }); scene.add(key)
  const rim = new THREE.DirectionalLight(0xffd9c0, 0.7); rim.position.set(4, 2.5, -4); scene.add(rim)
  const { group, light } = buildMark(b)
  const obj = new THREE.Group(); obj.add(group)
  obj.traverse((m) => { if ((m as THREE.Mesh).isMesh) m.castShadow = m.receiveShadow = true })
  const mir = obj.clone(); mir.scale.y = -1
  scene.add(obj, mir)
  if (b.finish === 'glass') scene.add(glassBackdrop(b.colors.primary))
  const pl = new THREE.PointLight(light, 0.7, 4, 1.6); pl.position.set(0, 0.3, -0.7); scene.add(pl)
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

/** 3D 앱 아이콘: 검은 둥근 타일 안에 물체와 바닥 비침 */
export function renderIcon(S: Stage, size: number, ss = 2): HTMLCanvasElement {
  S.obj.rotation.y = S.mir.rotation.y = 0
  const col = S.brand.colors.primary
  const gl = shoot(S, size, size, ss, ICON_CAM)
  const cv = document.createElement('canvas'); cv.width = cv.height = size
  const x = cv.getContext('2d')!, k = size / 1024, m = 100 * k, t = 824 * k, r = 186 * k
  x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 28 * k; x.shadowOffsetY = 12 * k; rrect(x, m, m, t, t, r); x.fillStyle = '#141210'; x.fill(); x.restore()
  x.save(); rrect(x, m, m, t, t, r); x.clip()
  let g = x.createLinearGradient(0, m, 0, m + t); g.addColorStop(0, '#2a2623'); g.addColorStop(0.55, '#171412'); g.addColorStop(1, '#0c0a09'); x.fillStyle = g; x.fillRect(m, m, t, t)
  g = x.createRadialGradient(size * 0.5, m + t * 0.78, 0, size * 0.5, m + t * 0.78, t * 0.62)
  g.addColorStop(0, rgba(col, 0.26)); g.addColorStop(0.5, rgba(col, 0.08)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(m, m, t, t)
  x.imageSmoothingQuality = 'high'; x.drawImage(gl, m, m, t, t); x.restore()
  g = x.createLinearGradient(0, m, 0, m + t); g.addColorStop(0, 'rgba(255,255,255,.30)'); g.addColorStop(0.18, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,.05)')
  rrect(x, m + 1.5 * k, m + 1.5 * k, t - 3 * k, t - 3 * k, r - 1.5 * k); x.strokeStyle = g; x.lineWidth = 3 * k; x.stroke()
  return cv
}

export interface OGText { no?: string; name: string; line: string; foot: string; bars: string[] }

/** OG 1200x630: 검은 바탕, 오른쪽 물체와 바닥 비침, 왼쪽 이름·한 줄 */
export function renderOG(S: Stage, t: OGText, w = 1200, h = 630, ss = 2): HTMLCanvasElement {
  S.obj.rotation.y = S.mir.rotation.y = -0.42
  const col = S.brand.colors.primary
  const gl = shoot(S, w, h, ss, { fov: 26, pos: [0.3, 0.95, 7.3], at: [0, 0.84, 0], off: [-0.225, 0] })
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h
  const x = cv.getContext('2d')!
  x.fillStyle = DARK; x.fillRect(0, 0, w, h)
  let g = x.createRadialGradient(w * 0.72, h * 0.8, 0, w * 0.72, h * 0.8, w * 0.5)
  g.addColorStop(0, rgba(col, 0.19)); g.addColorStop(0.45, rgba(col, 0.06)); g.addColorStop(1, rgba(col, 0)); x.fillStyle = g; x.fillRect(0, 0, w, h)
  g = x.createRadialGradient(w * 0.73, h * 0.52, 0, w * 0.73, h * 0.52, w * 0.3)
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
