// 자체 심볼 모음 전체 검사. 탈락 목록을 출력하고 하나라도 있으면 종료코드 1. node scripts/library-check.mjs
import { readFileSync, readdirSync } from 'node:fs'
import { validateMark } from '../src/engine/stroke.ts'
const dir = new URL('../src/library/marks/', import.meta.url)
let total = 0; const bad = []; const ids = new Set()
for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
  for (const m of JSON.parse(readFileSync(new URL(f, dir), 'utf8'))) {
    total++
    if (ids.has(m.id)) bad.push(`${m.id}: id 겹침`); ids.add(m.id)
    const r = validateMark(m.strokes)
    if (!r.ok) bad.push(`${m.id} ${m.name.en}: ${r.errors.map((e) => e.message).join(' / ')}`)
  }
}
console.log(`전체 ${total}개, 탈락 ${bad.length}개`)
bad.forEach((b) => console.log('  ' + b))
process.exit(bad.length ? 1 : 0)
