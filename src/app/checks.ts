// 남은 점검: 마크 검사(오류·경고) + 색 대비가 쓰기 어려운 짝 + 이름·강조색이 로고에서 어긋나는 곳
import { accentOf } from '../engine/brand.ts'
import { accentMeetsSecondary } from '../engine/check-v2.ts'
import { clampText, cleanText, graphemes, NAME_MAX } from '../engine/glyph.ts'
import { contrastRows } from '../engine/guide.ts'
import { markReport } from '../engine/mark-check.ts'
import { NoGlyphError } from '../engine/outline.ts'
import { t } from './i18n.ts'
import { toEngine, type BrandRec } from './model.ts'

/** missing: 이름 로고 글꼴에 없는 글자(글꼴을 읽어야 알 수 있어 부르는 쪽이 넘김) */
export function brandChecks(rec: BrandRec, missing: string[] = []): string[] {
  const b = toEngine(rec)
  if (!b) return []
  const r = markReport(b.mark), m = b.mark
  const out = [...r.errors, ...r.warnings].map((s) => t(s))
  for (const row of contrastRows(b)) if (row.level === '쓰지 않음') out.push(`${row.pair} 대비 ${row.ratio} : 1, 읽기 어려움`)
  if (missing.length) out.push(`${t('로고 글꼴에 없는 글자')}: ${missing.join(' ')}`)
  if (graphemes(rec.name).length > NAME_MAX) out.push(t('이름이 40자 초과. 로고와 킷에는 앞 40자만'))
  if (m.kind === 'wordmark') {
    const name = cleanText(rec.name).trim().replace(/\s+/g, ' '), text = clampText('wordmark', m.text)
    if (text !== clampText('wordmark', name)) out.push(`${t('워드마크 글자가 이름과 다름')}: ${text}`)
    else if (text !== name) out.push(`${t('워드마크 글자가 16자에서 잘림')}: ${text}`)
  }
  if (m.kind === 'shapes' && accentOf(b.colors).toLowerCase() === b.colors.secondary.toLowerCase() && accentMeetsSecondary(m)) out.push(t('보조색과 강조색이 같아 겹친 면이 하나로 보임'))
  return out
}

/** 로고·킷을 만들지 못한 이유를 화면 문구로. 그 밖의 오류는 fallback(없으면 오류 글 그대로) */
export function failText(e: unknown, fallback?: string): string {
  if (e instanceof NoGlyphError) return e.chars ? `${t('로고 글꼴로 그릴 글자가 이름에 없음')}: ${e.chars}` : t('로고 글꼴로 그릴 글자가 이름에 없음')
  return fallback ? t(fallback) : String(e)
}
