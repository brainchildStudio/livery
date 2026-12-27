// 면을 말랑한 덩어리로 세움. three 의 ExtrudeGeometry 베벨은 뾰족한 꼭짓점에서 면이 서로 뚫고 지나가 끝이 깨지므로 쓰지 않음.
// 방법: 모양을 b 만큼 안으로 줄인 뒤(줄인 모양 E), E 로 만든 판 둘레에 반지름 b 인 공을 굴린 면을 씌움.
// 꼭짓점은 공의 일부가 되어 둥글게 닫히고, 노멀은 공의 방향을 그대로 써서 이음매가 없음
import * as THREE from 'three'

type P = [number, number]
type Ring = P[]

const area = (r: Ring) => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1] } return a / 2 }
const perim = (r: Ring) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]) }, 0)

/** 겹친 점을 지우고 도는 방향을 맞춤(바깥은 반시계, 구멍은 시계). 재료가 늘 왼쪽에 옴 */
function clean(r: Ring, ccw: boolean, eps: number): Ring {
  const o: Ring = []
  for (const p of r) if (!o.length || Math.hypot(p[0] - o[o.length - 1][0], p[1] - o[o.length - 1][1]) > eps) o.push([p[0], p[1]])
  while (o.length > 1 && Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) <= eps) o.pop()
  return area(o) > 0 === ccw ? o : o.reverse()
}

/** 변마다 바깥쪽 단위 벡터 */
const normals = (r: Ring): P[] => r.map((p, i) => { const q = r[(i + 1) % r.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, (p[0] - q[0]) / l] })
const turnOf = (a: P, b: P) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])
const spin = (n: P, t: number): P => [n[0] * Math.cos(t) - n[1] * Math.sin(t), n[0] * Math.sin(t) + n[1] * Math.cos(t)]

const inside = (x: number, y: number, rings: Ring[]) => {
  let c = false
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const p = r[i], q = r[j]
    if (p[1] > y !== q[1] > y && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]) c = !c
  }
  return c
}

interface Field { x: number; y: number; c: number; nx: number; ny: number; v: Float64Array }

/** 둘레까지의 거리(안쪽이 +)를 격자로 잼. 다각형끼리 빼는 계산은 촘촘한 곡선에서 오류가 나 쓰지 않음 */
function field(rings: Ring[]): Field {
  const xs = rings[0].map((p) => p[0]), ys = rings[0].map((p) => p[1])
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0
  const c = Math.max(w, h) / 150, x = x0 - c * 1.37, y = y0 - c * 1.41, nx = Math.ceil(w / c) + 4, ny = Math.ceil(h / c) + 4
  const v = new Float64Array(nx * ny)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const px = x + i * c, py = y + j * c
    let d = Infinity
    for (const r of rings) for (let k = 0, m = r.length - 1; k < r.length; m = k++) {
      const a = r[m], e = r[k], dx = e[0] - a[0], dy = e[1] - a[1]
      const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1)))
      const ux = px - a[0] - t * dx, uy = py - a[1] - t * dy
      d = Math.min(d, ux * ux + uy * uy)
    }
    v[j * nx + i] = Math.sqrt(d) * (inside(px, py, rings) ? 1 : -1)
  }
  return { x, y, c, nx, ny, v }
}

/** 둘레에서 안으로 b 만큼 들어간 등고선(재료가 왼쪽). 바깥 고리는 넓이가 +, 구멍은 - */
function inset(f: Field, b: number): Ring[] {
  const { nx, ny, v, c } = f, next = new Map<number, number>(), at = new Map<number, P>()
  const val = (i: number, j: number) => v[j * nx + i] - b
  // 칸의 변마다 번호: 가로변 2n, 세로변 2n+1
  const cross = (i: number, j: number, vert: boolean) => {
    const id = 2 * (j * nx + i) + (vert ? 1 : 0)
    if (!at.has(id)) {
      const p = val(i, j), q = vert ? val(i, j + 1) : val(i + 1, j), t = p / (p - q)
      at.set(id, [f.x + (i + (vert ? 0 : t)) * c, f.y + (j + (vert ? t : 0)) * c])
    }
    return id
  }
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = [val(i, j), val(i + 1, j), val(i + 1, j + 1), val(i, j + 1)].map((z) => z > 0)
    if (q.every(Boolean) || !q.some(Boolean)) continue
    const E = [() => cross(i, j, false), () => cross(i + 1, j, true), () => cross(i, j + 1, false), () => cross(i, j, true)]
    // 반시계로 돌며 안에서 밖으로 나가는 변에서 시작해, 밖에서 안으로 들어오는 변으로 이음
    const out = [0, 1, 2, 3].filter((k) => q[k] && !q[(k + 1) % 4]), into = [0, 1, 2, 3].filter((k) => !q[k] && q[(k + 1) % 4])
    const mid = val(i, j) + val(i + 1, j) + val(i + 1, j + 1) + val(i, j + 1) > 0
    for (const o of out) {
      const order = into.map((k) => ({ k, d: (k - o + 4) % 4 })).sort((l, r) => l.d - r.d)
      next.set(E[o](), E[(out.length > 1 && !mid ? order[order.length - 1] : order[0]).k]())
    }
  }
  const rings: Ring[] = []
  while (next.size) {
    const first = next.keys().next().value as number, r: Ring = []
    for (let k: number | undefined = first; k !== undefined && next.has(k);) { r.push(at.get(k)!); const n: number = next.get(k)!; next.delete(k); k = n }
    rings.push(r)
  }
  return rings
}

const sides = (r: Ring) => { const x = r.map((p) => p[0]), y = r.map((p) => p[1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] }

interface Body { rings: Ring[]; b: number }

/** 모양이 끊기거나 눈에 띄게 줄지 않는 가장 큰 둥글기를 찾음 */
function bodyOf(rings: Ring[], want: number): Body | null {
  const full = rings.reduce((s, r) => s + area(r), 0)
  const f = field(rings)
  for (let b = want, i = 0; i < 12; i++, b *= 0.8) {
    // 점이 너무 붙어 있으면 방향이 흔들리므로 격자 반 칸보다 가까운 점은 지움
    const poly = inset(f, b).map((r) => clean(r, area(r) > 0, f.c * 0.5)).filter((r) => r.length > 5).sort((l, r) => area(r) - area(l))
    if (poly.length !== rings.length || poly.filter((r) => area(r) > 0).length !== 1) continue
    // 뾰족한 끝이 짧아지는 양도 한도를 둠(톱니처럼 끝이 많은 모양이 뭉툭해지지 않게)
    if (sides(rings[0]).some((z, k) => (k < 2 ? 1 : -1) * (sides(poly[0])[k] - z) - b > 0.055)) continue
    // 줄였다가 공으로 되돌린 넓이(슈타이너 공식). 뾰족한 끝이 둥글어지며 잃는 만큼만 허용
    const back = poly.reduce((s, r, j) => s + area(r) + perim(r) * b + (j ? -1 : 1) * Math.PI * b * b, 0)
    if (back > full * 0.94) return { rings: poly, b }
  }
  return null
}

/** depth 두께, 모서리 둥글기 bevel(모양이 가늘면 알아서 줄임). 만들 수 없는 모양이면 null */
export function softSolid(shape: THREE.Shape, depth: number, bevel: number): THREE.BufferGeometry | null {
  const src = shape.extractPoints(24)
  const rings = [src.shape, ...src.holes].map((r, i) => clean(r.map((p) => [p.x, p.y] as P), i === 0, 1e-4)).filter((r) => r.length > 2)
  if (!rings.length) return null
  const body = bodyOf(rings, Math.min(bevel, depth / 2 - 0.001))
  if (!body) return null
  const { b } = body, h = depth / 2 - b, Q = 10
  const pos: number[] = [], nor: number[] = [], idx: number[] = []
  // 앞뒤 판
  const all = body.rings.flat(), v2 = (r: Ring) => r.map((p) => new THREE.Vector2(...p))
  const tri = THREE.ShapeUtils.triangulateShape(v2(body.rings[0]), body.rings.slice(1).map(v2))
  for (const z of [1, -1]) {
    const o = pos.length / 3
    for (const p of all) { pos.push(p[0], p[1], z * depth / 2); nor.push(0, 0, z) }
    for (const t of tri) z > 0 ? idx.push(o + t[0], o + t[1], o + t[2]) : idx.push(o + t[0], o + t[2], o + t[1])
  }
  // 둘레: 앞에서 뒤로 넘어가는 세로줄을 점마다(뾰족한 곳은 부채꼴로 여러 줄) 세움
  for (const r of body.rings) {
    const n = normals(r), L = r.length, col: { p: P; d: P; k: number }[] = []
    for (let i = 0; i < L; i++) {
      const a = n[(i + L - 1) % L], t = turnOf(a, n[i])
      if (t < 0.3) { const d = spin(a, t / 2); col.push({ p: r[i], d, k: 1 / Math.max(0.5, Math.cos(t / 2)) }) } else {
        const m = Math.ceil(t / 0.13)
        for (let j = 0; j <= m; j++) col.push({ p: r[i], d: spin(a, (t * j) / m), k: 1 })
      }
    }
    const o = pos.length / 3, S = 2 * (Q + 1)
    for (const c of col) for (let j = 0; j < S; j++) {
      const back = j > Q, th = (Math.PI / 2) * (back ? -(j - Q - 1) / Q : 1 - j / Q), cs = Math.cos(th), sn = Math.sin(th)
      pos.push(c.p[0] + c.d[0] * b * c.k * cs, c.p[1] + c.d[1] * b * c.k * cs, (back ? -h : h) + b * sn)
      nor.push(c.d[0] * cs, c.d[1] * cs, sn)
    }
    for (let i = 0; i < col.length; i++) for (let j = 0; j < S - 1; j++) {
      const A = o + i * S + j, B = o + ((i + 1) % col.length) * S + j
      idx.push(A, A + 1, B, B, A + 1, B + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  return g
}

/** 두 면이 실제로 겹치는지(상자가 아니라 윤곽으로) */
export function overlaps(a: THREE.Vector2[], b: THREE.Vector2[]): boolean {
  const r = (v: THREE.Vector2[]): Ring[] => [v.map((p) => [p.x, p.y] as P)], A = r(a), B = r(b)
  return A[0].some((p) => inside(p[0], p[1], B)) || B[0].some((p) => inside(p[0], p[1], A))
}
