// AI 자리. IA 6절의 propose·vary·review 모양을 따르는 가짜 어댑터(손으로 쓴 고정 샘플).
// makeLocalAdapter 는 같은 인터페이스로 로컬 브리지(claude·codex CLI)에 묻는 실제 어댑터
import { GRID, strokePoints, validateMark, markBox, type Mark, type Op, type Stroke } from '../engine/stroke.ts'
import { AXES, extractMarks, extractReview, instructPrompt, proposePrompt, reviewPrompt, varyPrompt, type Axis } from './ai-prompt.ts'
import { FIXED_PROPOSALS } from './ai-samples.ts'
import { isV2Mark, type AnyMark } from '../engine/mark.ts'
import { validateMarkV2 } from '../engine/check-v2.ts'
import { variantsV2 } from './ai-v2.ts'

export interface Brief { name: string; line: string; field?: string; mood?: string[] }
/** 받는 즉시 검사한 결과. errors 가 비어 있지 않으면 탈락(이유 표시용) */
export interface Candidate { id: string; mark: AnyMark; reason: string; errors: string[] }
export interface ReviewResult { found: string[]; mark?: AnyMark }

export interface AiAdapter {
  /** onItem 의 index 는 도착한 차례(0부터). 칸 자리는 반환 목록의 순서 */
  propose(brief: Brief, onItem?: (c: Candidate, index: number) => void): Promise<Candidate[]>
  /** axis 가 없으면 굵기·끝·기울기·닫힘 하나씩 4개, 있으면 그 축으로 4개 */
  vary(mark: AnyMark, axis?: Axis): Promise<Candidate[]>
  /** 탈락한 칸 하나만 다시. slot 은 0부터(어느 방향으로 받을지 고르는 데만 씀), avoid 는 피할 탈락 이유 */
  proposeOne(brief: Brief, slot: number, avoid: string[]): Promise<Candidate>
  /** 지시 한 줄(예: 더 둥글게)을 이 마크에 적용한 안 하나 */
  revise(mark: AnyMark, instruction: string): Promise<Candidate>
  /** shots: PNG data URL(1024 와 32px 확대). round 는 0부터, 최대 2번 */
  review(mark: AnyMark, shots: string[], round?: number): Promise<ReviewResult>
}

export function check(id: string, mark: AnyMark, reason: string): Candidate {
  if (isV2Mark(mark)) {
    const { kind: _k, ...v2 } = mark
    return { id, mark, reason, errors: validateMarkV2(v2).errors.map((e) => e.message) }
  }
  const r = validateMark(mark.strokes)
  return { id, mark, reason, errors: r.errors.map((e) => e.message) }
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const D = (n: number) => +n.toFixed(2)

/** 격자 안에 들어오게 한 번 더 맞춤(너무 크면 줄이고 가운데로) */
function fit(strokes: Stroke[]): Stroke[] {
  const [x0, y0, x1, y1] = markBox(strokes)
  const ext = Math.max(x1 - x0, y1 - y0)
  const k = ext > 50 ? 50 / ext : 1
  const ox = GRID / 2 - ((x0 + x1) / 2) * k, oy = GRID / 2 - ((y0 + y1) / 2) * k
  return mapStrokes(strokes, (x, y) => [D(x * k + ox), D(y * k + oy)], k)
}
function mapStrokes(strokes: Stroke[], f: (x: number, y: number) => [number, number], rk = 1): Stroke[] {
  return strokes.map((s) => {
    const ops = s.ops.map((op): Op => {
      if (op[0] === 'L') { const [x, y] = f(op[1], op[2]); return ['L', x, y] }
      const [cx, cy] = f(op[1], op[2]); return ['A', cx, cy, D(op[3] * rk), op[4], op[5]]
    })
    const [sx, sy] = f(s.start[0], s.start[1])
    const out: Stroke = { start: [sx, sy], ops }
    if (s.lit) { const [a, b] = f(s.lit[0], s.lit[1]), [c, d] = f(s.lit[2], s.lit[3]); out.lit = [a, b, c, d] }
    return out
  })
}
/** 원호를 짧은 직선들로 풀어 비틀기에 쓸 수 있게 함 */
const flatten = (strokes: Stroke[]): Stroke[] =>
  strokes.map((s) => {
    const p = strokePoints(s)
    return { start: p[0], ops: p.slice(1).map(([x, y]): Op => ['L', D(x), D(y)]), lit: s.lit }
  })

/** 굵기·끝·기울기·닫힘 변형 4개를 코드로 만듦(엔진의 선 굵기는 6 으로 고정이라 굵기는 그림을 줄여 상대적으로 굵게) */
export function variants(mark: Mark): { axis: string; mark: Mark; reason: string }[] {
  const bold = fit(mapStrokes(mark.strokes, (x, y) => [28 + (x - 28) * 0.8, 28 + (y - 28) * 0.8], 0.8))
  const short = mark.strokes.map((s, i, all): Stroke => {
    if (i !== all.length - 1) return s
    const ops = s.ops.slice(), last = ops[ops.length - 1]
    if (last[0] === 'A') ops[ops.length - 1] = ['A', last[1], last[2], last[3], last[4], D(last[5] - Math.sign(last[5] - last[4]) * 20)]
    else {
      const prev = ops.length > 1 ? ops[ops.length - 2] : null
      const from: [number, number] = prev ? (prev[0] === 'L' ? [prev[1], prev[2]] : s.start) : s.start
      const len = Math.hypot(last[1] - from[0], last[2] - from[1]) || 1, cut = Math.min(8, len * 0.4)
      ops[ops.length - 1] = ['L', D(last[1] + ((from[0] - last[1]) / len) * cut), D(last[2] + ((from[1] - last[2]) / len) * cut)]
    }
    return { ...s, ops }
  })
  const slant = fit(mapStrokes(flatten(mark.strokes), (x, y) => [x + (y - 28) * 0.18, y]))
  const close = mark.strokes.map((s, i): Stroke => (i === 0 ? { ...s, ops: [...s.ops, ['L', s.start[0], s.start[1]]] } : s))
  return [
    { axis: 'weight', mark: { id: `${mark.id}-bold`, reason: '', strokes: bold }, reason: '굵게. 선은 그대로 두고 그림을 줄임' },
    { axis: 'cap', mark: { id: `${mark.id}-short`, reason: '', strokes: short }, reason: '끝을 짧게. 마지막 획이 덜 길게 뻗음' },
    { axis: 'slant', mark: { id: `${mark.id}-slant`, reason: '', strokes: slant }, reason: '기울여 속도감을 줌' },
    { axis: 'close', mark: { id: `${mark.id}-close`, reason: '', strokes: close }, reason: '끝을 시작점으로 이어 닫음' },
  ]
}

export function makeFakeAdapter(opts: { delayMs?: number } = {}): AiAdapter {
  const delay = opts.delayMs ?? 400
  return {
    async propose(_brief, onItem) {
      const out: Candidate[] = []
      for (const [i, m] of FIXED_PROPOSALS.entries()) {
        await sleep(delay)
        const c = check(m.id, m, m.reason)
        out.push(c)
        onItem?.(c, i)
      }
      return out
    },
    async proposeOne(_brief, slot, _avoid) {
      await sleep(delay)
      const m = FIXED_PROPOSALS[slot % 5] // 가짜는 검사를 통과하는 안으로 채움
      return check(`${m.id}-again`, m, m.reason)
    },
    async revise(mark, instruction) {
      await sleep(delay)
      const v = isV2Mark(mark) ? variantsV2(mark)[0] : variants(mark)[0]
      return check(v.mark.id, v.mark, `지시 「${instruction}」 적용`)
    },
    async vary(mark, _axis) {
      await sleep(delay)
      return (isV2Mark(mark) ? variantsV2(mark) : variants(mark)).map((v) => check(v.mark.id, v.mark, v.reason))
    },
    async review(_mark, _shots) {
      await sleep(delay)
      return { found: [] } // 가짜 어댑터는 고칠 것을 찾지 않음
    },
  }
}

export const PROPOSE_COUNT = 6
export const MAX_PROPOSE_RETRY = 1 // 6칸이 안 차면 모자란 만큼만 이만큼 더 요청
/** 두 번 나눠 부르면 더 빨리 오고 서로 다른 방향이 나옴 */
const ANGLES = [
  'letter-based and abstract: one mark built from the first letter or a letter pair of the name, one pure geometric rhythm of lines and arcs, one more that mixes both. No stock icons',
  'metaphor: three marks that each take a different unexpected image from the name or the one-line meaning (a movement, a relation, a material, a gesture), never the literal object of the field. No stock icons',
]

export type AskFn = (req: { prompt: string; images?: string[] }) => Promise<string>

/** 로컬 브리지 어댑터. ask 는 브리지(askBridge)나 시험용 가짜 */
/** 변형·지시는 원래 마크와 같은 종류(획·면)의 답만 받음 */
const sameKind = (mark: AnyMark, marks: AnyMark[]) => marks.filter((m) => isV2Mark(m) === isV2Mark(mark))

export function makeLocalAdapter(ask: AskFn): AiAdapter {
  const toCand = (m: AnyMark): Candidate => check(m.id, m, m.reason)
  return {
    async propose(brief, onItem) {
      const slots: (Candidate | undefined)[] = Array.from({ length: PROPOSE_COUNT }, () => undefined)
      let arrived = 0
      const call = async (start: number, count: number, angle: string, avoid: string[]) => {
        const marks = extractMarks(await ask({ prompt: proposePrompt(brief, count, angle, avoid) })).slice(0, count)
        // 칸 start 부터, 이미 찬 칸은 건너뛰고 빈 칸에만 채움
        let k = start
        for (const m of marks) {
          while (k < PROPOSE_COUNT && slots[k]) k++
          if (k >= PROPOSE_COUNT) break
          const c = toCand(m)
          slots[k++] = c
          onItem?.(c, arrived++)
        }
      }
      const half = PROPOSE_COUNT / 2
      const first = await Promise.allSettled([call(0, half, ANGLES[0], []), call(half, half, ANGLES[1], [])])
      const failures = first.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
      if (failures.length === first.length) throw failures[0].reason
      for (let retry = 0; retry < MAX_PROPOSE_RETRY; retry++) {
        const missing = slots.filter((x) => !x).length
        if (!missing) break
        const avoid = slots.flatMap((c) => (c?.errors.length ? [c.errors[0]] : []))
        try { await call(0, missing, ANGLES[retry % 2], avoid) } catch (e) { if (arrived === 0) throw e }
      }
      return slots.filter((c): c is Candidate => !!c)
    },
    async proposeOne(brief, slot, avoid) {
      const [m] = extractMarks(await ask({ prompt: proposePrompt(brief, 1, ANGLES[slot % 2], avoid) }))
      if (!m) throw new Error('AI 답에서 안을 읽지 못함')
      return toCand(m)
    },
    async revise(mark, instruction) {
      const [m] = sameKind(mark, extractMarks(await ask({ prompt: instructPrompt(mark, instruction) })))
      if (!m) throw new Error('AI 답에서 고친 안을 읽지 못함')
      return toCand({ ...m, id: `${mark.id}-i${Date.now().toString(36)}` })
    },
    async vary(mark, axis) {
      const marks = sameKind(mark, extractMarks(await ask({ prompt: varyPrompt(mark, axis) }))).slice(0, 4)
      if (!marks.length) throw new Error('AI 답에서 변형을 읽지 못함')
      return marks.map((m, i) => toCand({ ...m, id: `${mark.id}-${axis ?? AXES[i] ?? i}-${i}` }))
    },
    async review(mark, shots, round = 0) {
      const r = extractReview(await ask({ prompt: reviewPrompt(mark, round), images: shots }))
      if (!r) throw new Error('AI 답에서 검토 결과를 읽지 못함')
      const id = `${mark.id}-r${round + 1}`
      if (isV2Mark(mark)) return { found: r.found, mark: r.mark ? { ...r.mark, id, reason: mark.reason } : undefined }
      return { found: r.found, mark: r.strokes ? { id, reason: mark.reason, strokes: r.strokes } : undefined }
    },
  }
}
