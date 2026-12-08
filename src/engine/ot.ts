// opentype.js 읽기. 번들러에서는 이름 내보내기, node 스크립트(CJS 로 읽힘)에서는 default 안에 있어 둘 다 받음
import * as ot from 'opentype.js'

export type { Font } from 'opentype.js'
export const parse: typeof ot.parse = ot.parse ?? (ot as unknown as { default: typeof ot }).default.parse
