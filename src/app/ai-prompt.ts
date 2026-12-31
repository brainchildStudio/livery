// AI 에게 보내는 글(프롬프트)과 답에서 획 JSON 을 뽑는 코드. 좋은 예는 우리 심볼만(엔진 샘플 + 하네스 v2 MARKS)
import { SAMPLES } from '../engine/brand.ts'
import { asShapes, isV2Mark, type AnyMark, type ShapesSrc } from '../engine/mark.ts'
import { parseMark, type Mark } from '../engine/stroke.ts'
import { parseMarkV2 } from '../engine/stroke-v2.ts'
import { FIXED_V2 } from './ai-samples.ts'
import type { Brief } from './ai.ts'

export const AXES = ['weight', 'cap', 'slant', 'close'] as const
export type Axis = (typeof AXES)[number]
const AXIS_TEXT: Record<Axis, string> = {
  weight: 'weight: look bolder (bigger shapes, wider counters; the line width stays 6)',
  cap: 'cap: change how the strokes end (shorter or longer final strokes, different stopping points)',
  slant: 'slant: lean or skew the whole mark for speed',
  close: 'close: close an open shape back to its start, or open a closed one',
}

// 하네스 v2 MARKS 의 a(고삐) · d(맞물림)를 JSON 으로 옮긴 것. 우리 작업물
const HARNESS_EXAMPLES: { reason: string; strokes: unknown }[] = [
  { reason: 'two parallel lines bend together around one centre', strokes: [
    { start: [0, 3], ops: [['L', 28, 3], ['A', 28, 28, 25, -90, 0], ['L', 53, 56]] },
    { start: [0, 19], ops: [['L', 28, 19], ['A', 28, 28, 9, -90, 0], ['L', 37, 56]], lit: [0, 27, 0, 40] }] },
  { reason: 'two arches interlock, each inside the other', strokes: [
    { start: [3, 56], ops: [['L', 3, 20], ['A', 20, 20, 17, 180, 360], ['L', 37, 40]] },
    { start: [53, 0], ops: [['L', 53, 36], ['A', 36, 36, 17, 0, 180], ['L', 19, 16]], lit: [33, 0, 21, 0] }] },
]
const EXAMPLES = [
  ...SAMPLES.map((s) => ({ reason: s.mark.reason, strokes: s.mark.strokes })),
  ...HARNESS_EXAMPLES,
]

const RULES_V1 = `You design a brand symbol as stroke code on a 56 x 56 grid (x right, y DOWN, units are grid units).
Format of one mark: {"reason": "...", "strokes": [Stroke, ...]}
Stroke = {"start": [x, y], "ops": [Op, ...], "lit": [x0, y0, x1, y1] (optional)}
Op = ["L", x, y]  straight line to (x, y)
   | ["A", cx, cy, r, a0, a1]  circular arc around centre (cx, cy), radius r, from angle a0 to a1 in degrees (y down, so 0 = right, 90 = down, 180 = left, 270 or -90 = up). The arc must START exactly at the current point: current point = (cx + r*cos(a0), cy + r*sin(a0)).
"lit" is optional: between those two points the stroke body colour fades into the accent colour (use it on at most one stroke).
Hard rules (a checker rejects marks that break them):
- 1 to 4 strokes. Every point and arc inside the grid 0..56. Line width is fixed at 6, ends are square.
- A stroke must not cross itself. Keep at least 4 units of clear gap between different strokes (centre lines at least 10 apart), otherwise it smears at 32px.
- Only straight lines and circular arcs. No text, no letters drawn with fills, no gradients.
- Fill the grid well (about 40 to 54 units across), simple enough to read at 16px.
- Each mark needs a different idea. "reason" is ONE short Korean sentence (under 40 characters) saying what the shape means.
Originality (the most common failure is a stock icon):
- Do NOT draw common UI icons, emoji or clip-art shapes: power button, play, home, gear, bell, heart, star, lightbulb, magnifier, cloud, leaf, checkmark, plain arrows, speech bubble, padlock, wifi or signal waves (concentric arcs fanning out from a corner or point), staircase.
- Even when the brand field suggests one (a smart-home brand = house or power button), do not draw that literal object. Take a shape from the brand name itself (its letters, its sound, its word) or from the one-line meaning, and push it into something nobody else would draw.
- Several marks in one answer must go in clearly different directions (for example: built from a letter, pure abstract rhythm, a metaphor). Never two variations of the same idea.
Good examples (all original symbols, notice none of them is a stock icon):
${EXAMPLES.map((e) => JSON.stringify(e)).join('\n')}
Reply with JSON only: {"marks": [ ... ]}. No code fence, no commentary.`

const V2_EXAMPLES = FIXED_V2.map((m) => { const { kind: _k, ...v } = m; return JSON.stringify(v) })

/** 제안용 규칙: 채운 면(v2)을 기본으로, 선 마크(v1)도 몇 개 허용 */
const RULES = `You design a brand symbol on a 56 x 56 grid (x right, y DOWN, units are grid units). Most marks must be SOLID FILLED SHAPES (format v2). One or two of the six may instead be a line mark (format v1, described at the end).
v2 format: {"version": 2, "reason": "...", "fills": [Fill, ...], "strokes": [Stroke, ...] (optional), "repeat": Repeat (optional), "mirror": "x"|"y"|"xy" (optional)}
Fill = a Shape plus optional "ink", "alpha", "repeat", "mirror", and boolean lists "minus" / "holes" (cut out), "plus" (add), "and" (keep only the overlap), each a list of Shapes.
Shape = a ready module {"mod": M, "at": [x, y], "s": size, "rot": degrees (optional)} where the module sits in the square from (x, y) to (x+s, y+s), M is one of circle, square, quarter (right angle at top-left), semi (upper half disc), tri (right angle at top-left), hex, leaf (pointed at top-right and bottom-left), diamond, star4 (concave four-point star), arch, drop (point at top)
      or a closed path {"start": [x, y], "ops": [Op, ...]}, Op = ["L", x, y] | ["A", cx, cy, r, a0, a1] (circular arc around the centre from angle a0 to a1 in degrees, y down so 0 = right, 90 = down; it must START exactly at the current point) | ["C", x1, y1, x2, y2, x, y] (cubic curve). A full circle = two half arcs.
Colour is a ROLE, not a hex: "ink": "primary" (default) | "secondary" | "accent" | "ink". Use accent in ONE small place only. An accent shape must never touch or overlap a secondary shape (the two can be the same colour). Same-role fills merge into one shape.
"repeat": {"n": count, "cx": 28, "cy": 28, "rot": degrees (default 360/n)} copies a fill around the centre; add "dx"/"dy" for a shift per copy. "mirror" copies across the centre line. Use repeat and mirror instead of writing coordinates twice.
Stroke (use at most one or two, never the main idea) = {"start": [x, y], "ops": [...], "w": 6 or [thin, thick], "cap": "round", "ink": role}. A tapered curve with "w": [3, 9] and a round cap reads well.
Hard rules (a checker rejects marks that break them):
- 1 to 24 fills and strokes in total, every point inside 0..56, nothing crossing itself.
- Two separate pieces need a gap of at least 3.5 units or must touch/overlap (gap 0). Holes at least 3.5 units wide. At most 5 separate blobs, so it reads at 32px and 16px.
- Fill the grid well (about 40 to 54 units across). Build one big form first, then cut (minus) or add (plus) to it.
- Each mark needs a different idea. "reason" is ONE short Korean sentence (under 40 characters) saying what the shape means.
Originality (the most common failure is a stock icon):
- Do NOT draw common UI icons, emoji or clip-art: power button, play, home, gear, bell, heart, star, lightbulb, magnifier, cloud, plain leaf, checkmark, arrows, speech bubble, padlock, wifi.
- Even when the brand field suggests one, do not draw that literal object. Take a shape from the brand name (letters, sound, word) or from the one-line meaning, and push it into something nobody else would draw. Several marks must go in clearly different directions.
Good v2 examples (original, none is a stock icon):
${V2_EXAMPLES.join('\n')}
Line mark (v1), allowed for one or two marks: {"reason": "...", "strokes": [{"start": [x, y], "ops": [["L", x, y] | ["A", cx, cy, r, a0, a1], ...]}]}. Width is fixed at 6, square ends, 1 to 4 strokes, at least 4 units of gap between strokes. Example:
${[EXAMPLES[0], HARNESS_EXAMPLES[0]].map((e) => JSON.stringify(e)).join('\n')}
Reply with JSON only: {"marks": [ ... ]}. No code fence, no commentary.`

const briefText = (b: Brief) =>
  `Brand name: ${b.name}\nOne line: ${b.line || '(none)'}\nField: ${b.field || '(none)'}\nMood: ${(b.mood ?? []).join(', ') || '(none)'}`

export function proposePrompt(brief: Brief, count: number, angle: string, avoid: string[] = []): string {
  return `${RULES}\n\nTask: design ${count} different symbols for this brand.\n${briefText(brief)}\nDirection: ${angle}\n${avoid.length ? `Previous attempt problems, do not repeat them:\n- ${avoid.join('\n- ')}\n` : ''}Return exactly ${count} marks.`
}

const SHAPES_ONLY = `\n\nIMPORTANT for this task: every mark you return must be a v2 solid-shape mark (with "version": 2 and "fills"), obeying all v2 hard rules. Never return line marks (v1).`
const rulesFor = (mark: AnyMark) => (isV2Mark(mark) ? RULES + SHAPES_ONLY : RULES_V1)
/** 지금 마크를 AI 에게 보여 줄 JSON(v2 는 종류·id 표시를 뺌) */
const curJson = (mark: AnyMark) => {
  if (!isV2Mark(mark)) return JSON.stringify({ reason: mark.reason, strokes: mark.strokes })
  const { kind: _k, id: _i, ...v } = mark
  return JSON.stringify(v)
}
const AXIS_TEXT_V2: Record<Axis, string> = {
  weight: 'weight: look bolder or lighter (change shape sizes, hole sizes, stroke widths)',
  cap: 'cap: change how the forms end (swap modules, round or sharpen corners, change where pieces stop)',
  slant: 'slant: rotate, lean or re-arrange the forms for a different rhythm (use repeat, mirror or rot)',
  close: 'close: close an open gap or open a closed form (change holes and cuts)',
}

export function varyPrompt(mark: AnyMark, axis: Axis | undefined): string {
  const texts = isV2Mark(mark) ? AXIS_TEXT_V2 : AXIS_TEXT
  const task = axis
    ? `Make 4 variations of this mark, all along this one axis, each clearly different:\n${texts[axis]}`
    : `Make exactly 4 variations of this mark, one per axis, in this order:\n${AXES.map((a) => texts[a]).join('\n')}`
  return `${rulesFor(mark)}\n\n${task}\nKeep the core idea recognisable.\nCurrent mark: ${curJson(mark)}\nReturn exactly 4 marks. "reason" says what changed.`
}

/** 사용자의 지시 한 줄(예: 더 둥글게)을 지금 마크에 적용. 나머지는 그대로 두게 함 */
export function instructPrompt(mark: AnyMark, instruction: string): string {
  return `${rulesFor(mark)}

Task: change the mark below exactly as the user says, and keep everything else as it is.
User instruction (may be Korean): ${JSON.stringify(instruction)}
Current mark: ${curJson(mark)}
Return exactly 1 mark. "reason" says in one short Korean sentence what changed.`
}

export function reviewPrompt(mark: AnyMark, round: number): string {
  const v2 = isV2Mark(mark)
  return `${rulesFor(mark)}

You are reviewing a mark that was drawn by the Livery engine from the ${v2 ? 'v2 shape' : 'stroke'} code below. Two images follow: (1) the mark at 1024px, (2) the same mark at its real 32px size, enlarged 8x with nearest-neighbour so you can see the actual pixels.
Look for: ${v2 ? 'pieces that merge or smear at 32px, holes that close up, uneven gaps, a shape that is unclear, weak balance in the grid' : 'strokes that merge or smear at 32px, uneven gaps, a shape that is unclear, ends that collide, weak balance in the grid'}.
Review round ${round + 1} of 2. Current mark: ${curJson(mark)}
Reply with JSON only: {"found": ["short Korean problem", ...], ${v2 ? '"mark": {fixed v2 mark}' : '"strokes": [fixed strokes]'} }
- "found" lists what you saw (empty array if the mark is already good).
- Include ${v2 ? '"mark"' : '"strokes"'} ONLY when you fixed something; it is the complete replacement ${v2 ? 'mark' : 'stroke list'} obeying all the hard rules. Omit it when nothing needs fixing.`
}

/** 글에서 JSON 값 후보를 뽑음: 코드 펜스 안, 그리고 괄호 균형이 맞는 {..}·[..] 덩어리들 */
export function jsonCandidates(text: string): unknown[] {
  const out: unknown[] = []
  const tryParse = (s: string) => { try { out.push(JSON.parse(s)) } catch { /* 후보가 아님 */ } }
  for (const m of text.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)) tryParse(m[1].trim())
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (c !== '{' && c !== '[') continue
    let depth = 0, inStr = false, esc = false
    for (let j = i; j < text.length; j++) {
      const ch = text[j]
      if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue }
      if (ch === '"') inStr = true
      else if (ch === '{' || ch === '[') depth++
      else if (ch === '}' || ch === ']') { depth--; if (depth === 0) { tryParse(text.slice(i, j + 1)); i = j; break } }
    }
  }
  return out
}

let seq = 0
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v)
/** 좌표·반지름이 모두 유한한 숫자인지(parseMark 는 모양만 봄) */
const numeric = (strokes: Mark['strokes']) =>
  strokes.every((s) => s.start.every(num) && s.ops.every((o) => o.slice(1).every(num)) && (!s.lit || (s.lit.length === 4 && s.lit.every(num))))
/** v2 안의 숫자 확인은 parseMarkV2 가 함. 모양이 v2 로 보이는지 */
const looksV2 = (o: { version?: unknown; fills?: unknown }) => o?.version === 2 || Array.isArray(o?.fills)
/** 답에서 마크들을 꺼냄. {marks:[..]} · [..] · 단일 마크 모두 받음. 획(v1)과 면(v2)을 함께. 모양이 맞는 것만 */
export function extractMarks(text: string, idPrefix = 'ai'): AnyMark[] {
  for (const cand of jsonCandidates(text)) {
    const raw = Array.isArray(cand) ? cand : (cand as { marks?: unknown })?.marks ?? [cand]
    if (!Array.isArray(raw)) continue
    const marks: AnyMark[] = []
    const id = () => `${idPrefix}-${Date.now().toString(36)}-${++seq}`
    for (const r of raw) {
      const o = r as { id?: unknown; reason?: unknown; strokes?: unknown; version?: unknown; fills?: unknown }
      if (looksV2(o)) {
        const v = parseMarkV2({ ...o, version: 2, id: 'x' })
        if (v) marks.push(asShapes({ ...v, id: id() }))
        continue
      }
      const m = parseMark({ id: 'x', reason: o?.reason, strokes: o?.strokes })
      if (m && numeric(m.strokes)) marks.push({ ...m, id: id() })
    }
    if (marks.length) return marks
  }
  return []
}

/** 검토 답: found 글 목록과 (있으면) 고친 획(v1) 또는 고친 면 마크(v2) */
export function extractReview(text: string): { found: string[]; strokes?: Mark['strokes']; mark?: ShapesSrc } | null {
  for (const cand of jsonCandidates(text)) {
    const o = cand as { found?: unknown; strokes?: unknown; mark?: unknown }
    if (!o || Array.isArray(o) || !Array.isArray(o.found)) continue
    const found = o.found.map(String).filter(Boolean)
    if (o.mark !== undefined) {
      const v = parseMarkV2({ ...(o.mark as object), version: 2, id: 'x' })
      return v ? { found, mark: asShapes(v) } : { found }
    }
    if (o.strokes === undefined) return { found }
    const m = parseMark({ id: 'x', reason: '', strokes: o.strokes })
    return m && numeric(m.strokes) ? { found, strokes: m.strokes } : { found }
  }
  return null
}

/** AI 연결 없이 쓰는 사람이 자기 AI(챗·CLI)에 붙여 넣는 글. 6안을 한 번에 */
export const manualPrompt = (brief: Brief) => proposePrompt(brief, 6, 'a mix of clearly different directions: letter-based, pure abstract, and metaphor. No stock icons')
