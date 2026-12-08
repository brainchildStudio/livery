// opentype.js 2.x 에 타입이 없어 쓰는 부분만 선언
declare module 'opentype.js' {
  export interface Cmd { type: string; x: number; y: number; x1: number; y1: number; x2: number; y2: number }
  export interface Glyph { advanceWidth?: number; path: { commands: Cmd[] } }
  export interface Font { unitsPerEm: number; stringToGlyphs(s: string): Glyph[]; getKerningValue(a: Glyph, b: Glyph): number; charToGlyphIndex(c: string): number }
  export function parse(buf: ArrayBuffer): Font
}
