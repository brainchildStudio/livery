// 자체 심볼 모음 생성기(굵고 덩어리감 있는 선 결). 좌표 계산 도우미로 손으로 설계한 것을 검사하고 src/library/marks/<분류>.json 에 씀.
// 실행: node scripts/library-gen.mjs  (탈락한 후보는 이름과 이유를 출력하고 저장하지 않음)
import { writeFileSync } from 'node:fs'
import { validateMark } from '../src/engine/stroke.ts'

const D = Math.PI / 180
const r3 = (n) => +n.toFixed(3)
const P = (cx, cy, r, a) => [r3(cx + r * Math.cos(a * D)), r3(cy + r * Math.sin(a * D))]
const A = (cx, cy, r, a0, a1) => ['A', cx, cy, r, a0, a1]
const L = (x, y) => ['L', x, y]
/** 획: 첫 조각이 원호면 시작점은 그 원호의 시작각, 아니면 [x,y] 로 지정 */
const S = (...segs) => {
  if (Array.isArray(segs[0]) && typeof segs[0][0] === 'number') return { start: segs[0].map(r3), ops: segs.slice(1) }
  const a = segs[0]; return { start: P(a[1], a[2], a[3], a[4]), ops: segs }
}
const ring = (cx, cy, r, a0 = 0) => S(A(cx, cy, r, a0, a0 + 360))
const arc = (cx, cy, r, a0, a1) => S(A(cx, cy, r, a0, a1))
const poly = (...p) => S(p[0], ...p.slice(1).map(([x, y]) => L(x, y)))
const lens = (x, yT, yB, b) => { // 위아래 뾰족한 눈 모양 두 획
  const h = (yB - yT) / 2, r = (h * h + b * b) / (2 * b), d = r - b, cy = (yT + yB) / 2, t = Math.atan2(h, d) / D
  return [arc(x - d, cy, r, -t, t), arc(x + d, cy, r, 180 - t, 180 + t)]
}

const M = []
const add = (id, cat, en, ko, look, desc, strokes) => M.push({ id, cat, name: { en, ko }, look, by: 'hand', at: '2026-12-08', desc, strokes })

// 기하
add('geo-01', 'geometry', 'Echo', '메아리', ['mono', 'radial'], '틈을 돌려 가며 겹친 세 고리. 가운데로 모이는 울림',
  [arc(28, 28, 28, 20, 300), arc(28, 28, 17.5, 140, 420), arc(28, 28, 7, 255, 525)])
add('geo-02', 'geometry', 'Triple gate', '삼중 문', ['arch', 'mono'], '촘촘히 겹친 세 아치. 안으로 깊어지는 입구',
  [S([3, 50], L(3, 28), A(28, 28, 25, 180, 360), L(53, 50)), S([13, 50], L(13, 28), A(28, 28, 15, 180, 360), L(43, 50)), S([23, 50], L(23, 28), A(28, 28, 5, 180, 360), L(33, 50))])
add('geo-03', 'geometry', 'Quad rings', '네 고리', ['interlock'], '굵은 고리 네 개를 격자에 앉힘. 하나만 열려 있음',
  [arc(14, 14, 8, 40, 320), arc(42, 14, 8, 130, 410), arc(14, 42, 8, -50, 230), arc(42, 42, 8, 220, 500)])
add('geo-04', 'geometry', 'Quarter nest', '사분 둥지', ['mono'], '모서리를 번갈아 연 세 겹 네모',
  [poly([4, 4], [52, 4], [52, 52], [4, 52], [4, 14]), poly([14.5, 41], [14.5, 14.5], [41.5, 14.5], [41.5, 41])])
add('geo-05', 'geometry', 'Pill ring', '알약 고리', ['mono', 'interlock'], '바깥 알약과 안쪽 알약. 오른쪽을 열어 겹 사이로 흐름',
  [S([40, 12.5], L(16, 12.5), A(16, 28, 15.5, 270, 90), L(40, 43.5), A(40, 28, 15.5, 90, 20)), S([34, 23], L(22, 23), A(22, 28, 5, 270, 90), L(34, 33))])
add('geo-06', 'geometry', 'Link', '이음', ['interlock'], '서로 걸린 두 갈고리. 닫히지 않는 이음',
  [S([40, 6], L(20, 6), A(20, 20, 14, 270, 90), L(40, 34)), S([16, 20], L(36, 20), A(36, 34, 14, 270, 450), L(16, 48))].map((s, i) => i ? S([18, 22], L(36, 22), A(36, 36, 14, 270, 450), L(18, 50)) : s))
add('geo-07', 'geometry', 'Meander', '미로 말림', ['mono'], '네모로 말려 들어가는 한 줄. 촘촘한 간격',
  [poly([4, 4], [52, 4], [52, 52], [4, 52], [4, 14], [42, 14], [42, 42], [14, 42], [14, 24])])
add('geo-08', 'geometry', 'Cut moon pair', '반쪽 짝', ['interlock'], '엇갈려 놓인 위 반원, 아래 반원',
  [arc(18, 22, 12, 180, 360), arc(38, 34, 12, 0, 180)])

// 리듬·반복
const spokes = (n, r0, r1, rot = 0) => Array.from({ length: n }, (_, i) => poly(P(28, 28, r0, rot + (360 / n) * i), P(28, 28, r1, rot + (360 / n) * i)))
const sun = (n, ro, ri, rot = -90) => { const pts = []; for (let i = 0; i < n * 2; i++) pts.push(P(28, 28, i % 2 ? ri : ro, rot + (180 / n) * i)); return poly(...pts, pts[0]) }
add('rhy-01', 'rhythm', 'Spark', '불꽃 바퀴', ['radial'], '뾰족한 여덟 꼭지가 닫힌 한 줄로 이어진 방사',
  [sun(6, 27, 17)])
add('rhy-02', 'rhythm', 'Trefoil burst', '세 갈래 터짐', ['radial'], '가운데 비운 채 뻗는 굵은 세 줄',
  spokes(3, 7, 26, -90))
add('rhy-03', 'rhythm', 'Whorl', '소용돌이', ['radial', 'wave'], '반원을 이어 감아 도는 한 줄. 간격이 일정함', (() => {
  const st = 5.25, sx = 3 + 6 * st, ops = []; let x = sx
  for (let k = 1; k <= 5; k++) { const r = st * k; if (k % 2) { ops.push(A(x - r, 28, r, 0, -180)); x -= 2 * r } else { ops.push(A(x + r, 28, r, 180, 0)); x += 2 * r } }
  return [{ start: [sx, 28], ops }]
})())
add('rhy-04', 'rhythm', 'Three dashes', '세 도막', ['radial', 'mono'], '고리를 세 도막으로 끊어 돌림',
  [0, 1, 2].map((i) => arc(28, 28, 22, -90 + 120 * i + 8, -90 + 120 * i + 100)))
add('rhy-05', 'rhythm', 'Striped disc', '줄무늬 원반', ['mono'], '원 안에 쌓은 굵은 네 줄. 해가 지는 결',
  [-18, -6, 6, 18].map((d) => { const w = Math.sqrt(26 * 26 - d * d) - 3; return poly([28 - w, 28 + d], [28 + w, 28 + d]) }))
add('rhy-06', 'rhythm', 'Scales', '비늘', ['wave', 'radial'], '엇갈려 쌓은 세 줄 비늘. 한 면처럼 읽힘',
  [[4, 4, 10], [10, 3, 26.5], [4, 4, 43]].map(([x0, n, y]) => S(...Array.from({ length: n }, (_, i) => A(x0 + 6 + 12 * i, y, 6, 180, 360)))))

// 자연
add('nat-01', 'nature', 'Seed', '씨앗', ['mono', 'interlock'], '뾰족한 눈 모양 안에 작은 눈 하나',
  [...lens(28, 3, 53, 19), ...lens(28, 17, 39, 7)].slice(0, 4))
add('nat-02', 'nature', 'Eclipse', '식', ['interlock'], '초승달과 그 틈에 앉은 고리 하나', (() => {
  const o = [arc(26, 28, 22, 60, 300)]
  const t0 = P(26, 28, 22, 60), t1 = P(26, 28, 22, 300), c = 46, r = Math.hypot(t0[0] - c, t0[1] - 28)
  const a0 = Math.atan2(t0[1] - 28, t0[0] - c) / D, a1 = Math.atan2(t1[1] - 28, t1[0] - c) / D
  o.push(S(A(c, 28, r, a0, 360 + a1 > a0 ? a1 + (a1 < a0 ? 360 : 0) : a1)))
  o.push(arc(47, 28, 9, 135, 405))
  return o
})())
add('nat-03', 'nature', 'Cairn', '돌탑', ['mono'], '크고 작은 고리를 위아래로 쌓음',
  [arc(28, 39, 12, 50, 310), arc(28, 10, 6, -45, 195)])
add('nat-04', 'nature', 'Daybreak', '동틀 녘', ['wave'], '낮아지는 두 언덕과 떠오르는 고리',
  [S(A(22, 46, 18, 180, 360), L(52, 46)), arc(45, 22, 6, 100, 355)])
add('nat-05', 'nature', 'Planet', '떠돌이 별', ['radial'], '열린 궤도와 굵은 점 하나',
  [arc(28, 28, 22, 80, 340), arc(P(28, 28, 22, 30)[0], P(28, 28, 22, 30)[1], 6, -60, 195)])
add('nat-06', 'nature', 'Swell', '너울', ['wave'], '하나의 S 로 이어지는 큰 너울',
  [S(A(28, 16, 12, 330, 90), A(28, 40, 12, 270, 510))])

// 은유
add('met-01', 'metaphor', 'Fold', '접힘', ['mono'], '촘촘히 접어 쌓은 한 줄. 겹겹이 쌓임', (() => {
  const ops = []
  const x0 = 8, x1 = 48
  ops.push(L(x1, 6)); ops.push(A(x1, 11, 5, -90, 90)); ops.push(L(x0, 16)); ops.push(A(x0, 21, 5, 270, 90)); ops.push(L(x1, 26)); ops.push(A(x1, 31, 5, -90, 90)); ops.push(L(x0, 36)); ops.push(A(x0, 41, 5, 270, 90)); ops.push(L(x1, 46))
  return [{ start: [x0, 6], ops }]
})())
add('met-02', 'metaphor', 'Open S', '열린 S', ['wave', 'mono'], '두 번 꺾어 굵게 흐르는 한 줄',
  [{ start: [46, 8], ops: [L(18, 8), A(18, 18, 10, 270, 90), L(38, 28), A(38, 38, 10, 270, 450), L(10, 48)] }])
add('met-03', 'metaphor', 'Twin gate', '쌍문', ['arch'], '나란한 작은 아치 둘. 여닫는 문',
  [S([7, 50], L(7, 24), A(15, 24, 8, 180, 360), L(23, 50)), S([33, 50], L(33, 24), A(41, 24, 8, 180, 360), L(49, 50))])
add('met-04', 'metaphor', 'Yin wave', '음양 물결', ['arch', 'wave'], '위 반원과 아래 반원을 교대로 쌓은 세 겹',
  [arc(28, 28, 25, 180, 360), arc(28, 28, 15, 0, 180), arc(28, 28, 5, 180, 360)])


// 12-08 사용자 피드백(가는 선 느낌 줄이기): 굵고 덩어리감 있는 것만 남기고 새로 더함
const DROP = new Set(['geo-08', 'rhy-01', 'rhy-02', 'rhy-04', 'rhy-05', 'rhy-06', 'nat-01', 'nat-02', 'nat-03', 'nat-04', 'nat-05', 'nat-06', 'met-04', 'nat-07'])
for (let i = M.length - 1; i >= 0; i--) if (DROP.has(M[i].id)) M.splice(i, 1)

add('geo-09', 'geometry', 'Soft nest', '둥근 둥지', ['mono', 'interlock'], '둥글게 접은 두 겹 네모. 오른쪽 위를 열어 둠',
  [S([32, 4], L(24, 4), A(24, 24, 20, 270, 180), L(4, 32), A(24, 32, 20, 180, 90), L(32, 52), A(32, 32, 20, 90, 0), L(52, 22)),
   S([32, 14.5], L(24, 14.5), A(24, 24, 9.5, 270, 180), L(14.5, 32), A(24, 32, 9.5, 180, 90), L(32, 41.5), A(32, 32, 9.5, 90, 0), L(41.5, 24), A(32, 24, 9.5, 0, -12))])
add('rhy-07', 'rhythm', 'Rotor', '회전자', ['radial', 'mono'], '두 겹 고리를 직각으로 돌려 끊은 네 도막',
  [arc(28, 28, 27, 10, 150), arc(28, 28, 27, 190, 330), arc(28, 28, 16.5, 100, 240), arc(28, 28, 16.5, 280, 420)])
add('rhy-08', 'rhythm', 'Slashed disc', '사선 원반', ['radial', 'mono'], '비스듬히 쌓은 굵은 네 칸. 원 안에서 잘린 결', (() => {
  const t = 35 * D, cs = [-19.5, -6.5, 6.5, 19.5]
  return cs.map((d) => { const h = Math.sqrt(27 * 27 - d * d) - 2, nx = -Math.sin(t) * d, ny = Math.cos(t) * d
    return poly([28 + nx - Math.cos(t) * h, 28 + ny - Math.sin(t) * h], [28 + nx + Math.cos(t) * h, 28 + ny + Math.sin(t) * h]) })
})())
add('met-05', 'metaphor', 'Pipes', '이은 관', ['mono', 'interlock'], '모서리를 감아 도는 세 겹 관. 안으로 흐름',
  [7.5, 18, 28.5].map((r) => S([36 - r, 52], L(36 - r, 36), A(36, 36, r, 180, 270), L(52, 36 - r))))
add('met-06', 'metaphor', 'Double crest', '이중 마루', ['wave', 'arch'], '위 마루 두 겹과 아래 골 두 겹이 엇갈려 어긋난 한 쌍',
  [arc(21, 24, 17.5, 180, 360), arc(21, 24, 7, 180, 360), arc(35, 36, 17.5, 0, 180), arc(35, 36, 7, 0, 180)])

const bad = []
const byCat = {}
for (const m of M) {
  const r = validateMark(m.strokes)
  if (!r.ok) { bad.push(`${m.id} ${m.name.en}: ${r.errors.map((e) => e.message).join(' / ')}`); continue }
  (byCat[m.cat] ??= []).push(m)
}
for (const [c, arr] of Object.entries(byCat)) writeFileSync(new URL(`../src/library/marks/${c}.json`, import.meta.url), JSON.stringify(arr, null, 1) + '\n')
console.log('통과', Object.entries(byCat).map(([c, a]) => `${c} ${a.length}`).join(', '))
console.log('탈락', bad.length ? '\n' + bad.join('\n') : '없음')
