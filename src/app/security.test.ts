// 백업 가져오기 저장형 XSS 세 길(SVG 마크, 색 속성 탈출, 제안 좌표)이 막히는지
import { describe, expect, it } from 'vitest'
import { parseBackup } from './backup.ts'
import { normSnapshot, toEngine, type BrandRec } from './model.ts'
import { iconFlatSVG } from '../engine/svg.ts'
import { markSVG } from '../engine/mark-svg.ts'
import { readMark, srcOf } from '../engine/mark.ts'
import { cleanSvg, svgParts } from '../engine/svg-clean.ts'

const PAYLOAD = '<img src=x onerror=alert(document.domain)>'
const GOOD = { primary: '#111111', secondary: '#222222', ink: '#000000', paper: '#ffffff' }
const brand = (id: string, mark: unknown, colors: unknown = GOOD) => ({
  id, name: id, line: '', field: '', mood: [], versionId: null, createdAt: 0, updatedAt: 0,
  type: { head: 'Geist', body: 'Geist' }, finish: 'clay', bg: { kind: 'solid', grad: 'linear', angle: 135 }, colors, mark,
})
const backup = (o: Record<string, unknown>) => JSON.stringify({ app: 'livery', version: 1, exportedAt: 0, brands: [], proposals: [], versions: [], ...o })
const OKSVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0L10 10" fill="currentColor"/></svg>'

describe('백업 가져오기 방어', () => {
  it('올린 SVG 마크: 스크립트·img 가 든 날것 SVG 는 정리를 다시 거쳐 사라짐', () => {
    const b = parseBackup(backup({ brands: [brand('b1', { kind: 'svg', name: 'x.svg', svg: '<svg viewBox="0 0 10 10"><path d="M0 0L9 9"/>' + PAYLOAD + '<script>alert(1)</script></svg>' })] }))
    const rec = b.brands[0] as BrandRec
    expect(rec.mark?.kind).toBe('svg')
    const out = iconFlatSVG(toEngine(rec)!, 72)
    expect(out).not.toContain('<img')
    expect(out).not.toContain('onerror')
    expect(out).not.toContain('<script')
  })
  it('올린 SVG 마크: 정리 불가능한 SVG 는 마크가 비워짐', () => {
    expect(readMark({ kind: 'svg', name: 'x', svg: '<html>' + PAYLOAD })).toBeNull()
  })
  it('날것 SVG 를 markSVG 에 직접 넘겨도 던짐(svgParts 가 정리된 꼴만 받음)', () => {
    expect(() => markSVG({ kind: 'svg', name: 'x', svg: '<svg viewBox="0 0 10 10">' + PAYLOAD + '</svg>' }, { color: '#fff' })).toThrow()
    expect(() => svgParts('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0" onload="x"/></svg>')).toThrow()
  })
  it('정리된 SVG 는 다시 정리해도 같음', () => {
    const once = cleanSvg('<svg viewBox="0 0 10 10"><g transform="translate(1 1)"><path d="M0 0L9 9" stroke="red" fill="none"/></g></svg>').svg
    expect(cleanSvg(once).svg).toBe(once)
    expect(readMark({ kind: 'svg', name: 'a', svg: once })).toMatchObject({ kind: 'svg', svg: once })
  })
  it('색 속성 탈출: #rrggbb 가 아닌 색이 든 백업은 거절', () => {
    const colors = { ...GOOD, primary: '"/>' + PAYLOAD + '<x a="' }
    expect(() => parseBackup(backup({ brands: [brand('b2', { kind: 'svg', name: 'ok.svg', svg: OKSVG }, colors)] }))).toThrow('색')
    const v = { id: 'v', brandId: 'b', by: 'me', note: '', at: 0, snapshot: { mark: null, colors, type: { head: 'Geist', body: 'Geist' }, finish: 'clay' } }
    expect(() => parseBackup(backup({ versions: [v] }))).toThrow('색')
  })
  it('색 속성 탈출: 저장소에서 읽을 때도 기본색으로 바뀌고, 엔진 SVG 에서도 이스케이프', () => {
    const bad = brand('b3', { kind: 'svg', name: 'ok.svg', svg: OKSVG }, { ...GOOD, primary: '"/>' + PAYLOAD + '<x a="' }) as unknown as BrandRec
    const rec = normSnapshot(bad)
    expect(rec.colors.primary).toMatch(/^#[0-9a-f]{6}$/)
    expect(iconFlatSVG(toEngine(rec)!, 72)).not.toContain(PAYLOAD)
    const raw = markSVG(rec.mark!, { color: '"/>' + PAYLOAD + '<x a="', size: 72 })
    expect(raw).not.toContain(PAYLOAD)
    expect(raw).not.toContain('<img')
  })
  it('제안 좌표: 숫자가 아닌 좌표가 든 제안은 거절', () => {
    const mark = { id: 'm', reason: '', strokes: [{ start: ['0"/>' + PAYLOAD + '<x a="', 0], ops: [['L', 10, 10]] }] }
    expect(() => parseBackup(backup({ proposals: [{ id: 'p1', brandId: 'b1', batch: 0, reason: '', errors: [], mark }] }))).toThrow('제안')
    const inf = { id: 'm', reason: '', strokes: [{ start: [0, 0], ops: [['L', null, 10]] }] }
    expect(() => parseBackup(backup({ proposals: [{ id: 'p1', brandId: 'b1', batch: 0, reason: '', errors: [], mark: inf }] }))).toThrow('제안')
    expect(readMark({ kind: 'strokes', id: 'x', reason: '', strokes: [{ start: [0, 0], ops: [['L', Infinity, 1]] }] })).toBeNull()
  })
  it('제안 좌표: 면 마크의 cap 값에 문자열을 넣으면 거절', () => {
    const v2 = { version: 2, id: 'm', reason: '', strokes: [{ start: [0, 0], ops: [['L', 5, 5]], cap: '"/>' + PAYLOAD }] }
    expect(readMark(v2)).toBeNull()
  })
  it('정상 제안은 그대로 통과', () => {
    const mark = { id: 'm', reason: 'r', strokes: [{ start: [0, 0], ops: [['L', 10, 10]], lit: [0, 0, 5, 5] }] }
    const b = parseBackup(backup({ proposals: [{ id: 'p1', brandId: 'b1', batch: 0, reason: '', errors: [], mark }] }))
    const out = markSVG(srcOf(b.proposals[0].mark), { color: '#ffffff', size: 40 })
    expect(out).toContain('M0 0L10 10')
  })
})
