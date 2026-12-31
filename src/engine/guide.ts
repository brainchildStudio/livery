// 브랜드 가이드 웹 페이지(plan 6절 순서). 한 장이 1200x800 화면 한 쪽이고 인쇄하면 PDF 가 됨
import { contrast, DARK, FONTS, onColor, type Brand } from './brand.ts'
import { esc } from './svg.ts'

export interface GuideAssets {
  symbol: string // 색 심볼 SVG 문자열
  symbolWhite: string
  lockupLight: string
  lockupDark: string
  icon3d: string // data URI
  iconFlat: string // data URI
  favicon: string // data URI (32px)
  og: string // data URI
  fontCss: string // 글꼴 불러오기 CSS(링크 또는 @font-face)
  card?: { front: string; back: string } // data URI, 자리표시 글로 그린 명함 앞·뒤
}

export const FONT_LINKS = `@import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css');
@import url('https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap');`

const level = (r: number) => (r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? '큰 글자만' : '쓰지 않음')

export function contrastRows(b: Brand): { pair: string; fg: string; bg: string; ratio: number; level: string }[] {
  const c = b.colors
  const pairs: [string, string, string][] = [
    ['글자색 / 밝은 바탕', c.ink, c.paper],
    ['주색 / 어두운 바탕', c.primary, DARK],
    ['주색 / 밝은 바탕', c.primary, c.paper],
    ['강조색 / 어두운 바탕', c.secondary, DARK],
  ]
  return pairs.map(([pair, fg, bg]) => { const ratio = Math.round(contrast(fg, bg) * 10) / 10; return { pair, fg, bg, ratio, level: level(ratio) } })
}

export function guideHTML(b: Brand, a: GuideAssets): string {
  const c = b.colors, name = esc(b.name)
  const swatch = (hex: string, role: string, use: string) =>
    `<div class="sw"><div class="chip" style="background:${hex};color:${onColor(hex)}">${hex}</div><b>${role}</b><span>${use}</span></div>`
  const rows = contrastRows(b).map((r) => `<tr><td>${r.pair}</td><td><i style="background:${r.bg};color:${r.fg}">Aa</i></td><td class="m">${r.ratio} : 1</td><td>${r.level}</td></tr>`).join('')
  const head = FONTS[b.type.head], body = FONTS[b.type.body]
  const dont = (label: string, style: string) => `<div class="no"><div class="demo"><div style="${style}">${a.symbol}</div></div><p>${label}</p></div>`
  const pg = (n: number) => `<div class="pg"><span>${name} BRAND GUIDE</span><span>${n} / 6</span></div>`
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=1200"><title>${name} 브랜드 가이드</title>
<style>
${a.fontCss}
:root{--p:${c.primary};--s:${c.secondary};--ink:${c.ink};--paper:${c.paper};--d:${DARK}}
*{box-sizing:border-box;margin:0}
body{background:#0b0a09;color:#f4f1ec;font-family:'Pretendard',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
/* 한 쪽 = 1200x800. 위에 제목, 가운데 본문(남는 높이를 나눠 가짐), 아래 쪽 표시 */
.sec{width:1200px;height:800px;margin:0 auto;padding:60px 80px 0;background:var(--d);position:relative;overflow:hidden;break-after:page;border-bottom:1px solid #2a2623;display:flex;flex-direction:column}
.main{flex:1;display:flex;flex-direction:column;justify-content:space-between;padding-bottom:28px;min-height:0}
.k{font:500 16px 'Geist Mono',monospace;letter-spacing:.08em;color:var(--p);margin-bottom:18px}
h1{font:620 128px/1 'Geist','Pretendard',sans-serif;letter-spacing:-.04em}
h2{font:600 46px/1.15 'Geist','Pretendard',sans-serif;letter-spacing:-.03em;margin-bottom:32px}
.line{font-size:34px;line-height:1.4;color:#d4cec6;margin-top:30px;max-width:540px;letter-spacing:-.015em}
.pg{height:64px;border-top:1px solid #2a2623;display:flex;justify-content:space-between;align-items:center;font:500 14px 'Geist Mono',monospace;color:#9a948c;letter-spacing:.06em;flex:none}
.cover .main{flex-direction:row;align-items:stretch;gap:24px;padding-bottom:0}
.cover .l{flex:1;display:flex;flex-direction:column;justify-content:space-between;padding-bottom:36px}
.cover .r{width:540px;flex:none;display:flex;align-items:center;justify-content:center}
.cover .r img{width:540px;height:540px;display:block}
.moods{display:flex;gap:12px;margin-top:34px}
.moods span{font-size:20px;font-weight:500;padding:9px 20px;border-radius:999px;border:1.5px solid #4a4440;color:#f4f1ec}
.field{font-size:22px;color:#b8b2aa;margin-top:30px}
.field b{color:#f4f1ec;font-weight:600}
.bars{display:flex;height:12px;border-radius:6px;overflow:hidden}
.bars i{display:block;flex:1}
.two{display:grid;grid-template-columns:1fr 1fr;gap:28px}
.tile{border-radius:22px;padding:44px;display:flex;align-items:center;justify-content:center;height:300px}
.tile.l{background:var(--paper);color:var(--ink)}.tile.d{background:var(--d);border:1.5px solid #3a3532}
.tile svg{height:100%;max-width:100%}
.rules{display:grid;grid-template-columns:repeat(3,1fr);gap:32px;font-size:20px;line-height:1.55;color:#d4cec6}
.rules b{display:block;font:600 16px 'Geist Mono',monospace;color:var(--p);margin-bottom:10px;letter-spacing:.04em}
.sws{display:grid;grid-template-columns:repeat(5,1fr);gap:18px}
.sw{display:flex;flex-direction:column;gap:6px;font-size:16px}
.sw .chip{height:136px;border-radius:16px;padding:14px;font:500 16px 'Geist Mono',monospace;display:flex;align-items:flex-end;border:1px solid #3a3532}
.sw b{font-size:18px;margin-top:6px}.sw span{color:#b8b2aa;font-size:15px}
.ratio{display:flex;height:14px;border-radius:7px;overflow:hidden;border:1px solid #3a3532}
.ratio i{display:block}
.rt{font-size:15px;color:#b8b2aa;margin-top:8px}
table{border-collapse:collapse;width:100%;font-size:17px}
td{padding:9px 8px;border-bottom:1px solid #2a2623}td.m{font-family:'Geist Mono',monospace}
tr.h td{color:#b8b2aa;font-size:15px}
td i{font:600 18px 'Geist',sans-serif;font-style:normal;padding:3px 16px;border-radius:8px;display:inline-block}
.type{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:center}
.type .big{font-size:150px;line-height:1;letter-spacing:-.04em;margin-bottom:22px}
.type p{color:#d4cec6;font-size:18px;line-height:1.75}.type a{color:var(--s);word-break:break-all}
.scale div{display:flex;align-items:baseline;gap:20px;border-bottom:1px solid #2a2623;padding:18px 0}
.scale em{font:500 14px 'Geist Mono',monospace;color:#b8b2aa;width:170px;font-style:normal;flex:none}
.apply{display:grid;grid-template-columns:340px 1fr;gap:48px;align-items:center}
.apply img.ic{width:340px;height:340px;display:block}
.apply.wc .og{width:62%}
.cards{display:flex;gap:16px;margin-top:18px}.cards img{width:calc(50% - 8px);border-radius:8px;border:1px solid #3a3532;display:block}
.cap{font-size:15px;color:#b8b2aa;margin-top:12px}
.og{width:100%;border-radius:14px;border:1px solid #3a3532;display:block}
.row{display:flex;align-items:center;gap:22px;margin-top:26px}
.row img.h{width:92px;height:92px;border-radius:21px;flex:none}
.tab{background:var(--d);border:1.5px solid #3a3532;border-radius:12px;padding:12px 18px;display:flex;align-items:center;gap:12px;flex:1;font:500 17px 'Geist','Pretendard',sans-serif}
.tab img{width:24px;height:24px}
.no4{display:grid;grid-template-columns:repeat(4,1fr);gap:22px}
.no .demo{height:300px;border-radius:20px;background:var(--paper);display:flex;align-items:center;justify-content:center;position:relative;overflow:hidden}
.no .demo>div{width:150px;height:150px}.no .demo svg{width:100%;height:100%}
.no .demo:after{content:'';position:absolute;left:16px;right:16px;top:50%;border-top:4px solid #e5484d;transform:rotate(-24deg);opacity:.9}
.no p{font-size:19px;line-height:1.5;margin-top:16px}
.note{font-size:20px;color:#d4cec6;line-height:1.55}.note b{color:var(--p);font:600 16px 'Geist Mono',monospace;letter-spacing:.04em;margin-right:12px}
@page{size:1200px 800px;margin:0}
@media print{body{background:var(--d)}.sec{border:0}}
</style></head><body>
<section class="sec cover"><div class="main"><div class="l"><div class="k">01 브랜드 한 줄</div>
<div><h1>${name}</h1><p class="line">${esc(b.line)}</p><div class="moods">${b.mood.map((m) => `<span>${esc(m)}</span>`).join('')}</div><p class="field"><b>${esc(b.field)}</b></p></div>
<div class="bars"><i style="background:var(--p);flex:3"></i><i style="background:var(--s);flex:1"></i><i style="background:var(--paper);flex:2"></i><i style="background:var(--ink);flex:1;box-shadow:inset 0 0 0 1px #3a3532"></i></div></div>
<div class="r"><img src="${a.icon3d}" alt=""></div></div>${pg(1)}</section>

<section class="sec"><div><div class="k">02 심볼과 로고</div><h2>선 굵기가 일정한 심볼</h2></div><div class="main">
<div class="two"><div class="tile l">${a.lockupLight}</div><div class="tile d">${a.lockupDark}</div></div>
<div class="rules"><div><b>최소 크기</b>심볼 16px 이상, 가로 로고 96px 이상</div><div><b>여백</b>심볼 높이의 4분의 1 이상 비움</div><div><b>다크·라이트</b>어두운 바탕에는 dark 로고, 밝은 바탕에는 light 로고</div></div></div>${pg(2)}</section>

<section class="sec"><div><div class="k">03 색</div><h2>색 다섯, 비율은 바탕이 가장 큼</h2></div><div class="main">
<div class="sws">${swatch(c.primary, '주색', '심볼·버튼·강조')}${swatch(c.secondary, '강조색', '심볼 끝 빛·작은 표시')}${swatch(c.ink, '글자색', '밝은 바탕의 글자')}${swatch(c.paper, '종이색', '밝은 바탕')}${swatch(DARK, '어두운 바탕', '앱·공유 카드 바탕')}</div>
<div><div class="ratio"><i style="width:60%;background:var(--d)"></i><i style="width:20%;background:var(--paper)"></i><i style="width:15%;background:var(--p)"></i><i style="width:5%;background:var(--s)"></i></div><div class="rt">바탕 60 · 종이 20 · 주색 15 · 강조색 5</div></div>
<table><tr class="h"><td>짝</td><td>견본</td><td>대비</td><td>판정</td></tr>${rows}</table></div>${pg(3)}</section>

<section class="sec"><div><div class="k">04 글꼴</div><h2>제목은 ${esc(b.type.head)}, 본문은 ${esc(b.type.body)}</h2></div><div class="main" style="justify-content:center">
<div class="type"><div><div class="big" style="font-family:'${head.family}'">Aa 가</div>
<p>제목 ${esc(head.family)} · ${head.weights}<br>${esc(head.license)} · <a>${esc(head.url)}</a><br>본문 ${esc(body.family)} · ${body.weights}<br>${esc(body.license)} · <a>${esc(body.url)}</a><br>글꼴 파일은 킷에 넣지 않음, 위 주소에서 내려받기</p></div>
<div class="scale"><div><em>제목 48 / 1.15 · 600</em><span style="font:600 48px/1.15 'Geist','Pretendard'">${name}</span></div><div><em>부제 28 / 1.3 · 500</em><span style="font:500 28px/1.3 'Geist','Pretendard'">${esc(b.field)}</span></div><div><em>본문 18 / 1.6 · 400</em><span style="font-size:18px">${esc(b.line)}</span></div><div><em>캡션 14 / 1.5 · 500</em><span style="font:500 14px 'Geist Mono'">${name.toUpperCase()} 2026</span></div></div></div></div>${pg(4)}</section>

<section class="sec"><div><div class="k">05 적용 예</div><h2>아이콘, 탭, 공유 카드, 명함에 그대로 적용</h2></div><div class="main" style="justify-content:center">
<div class="apply${a.card ? ' wc' : ''}"><div><img class="ic" src="${a.icon3d}" alt=""><div class="cap">3D 앱 아이콘</div></div>
<div><img class="og" src="${a.og}" alt=""><div class="cap">공유 카드 1200x630</div>
<div class="row"><img class="h" src="${a.iconFlat}" alt=""><img class="h" src="${a.icon3d}" alt="" style="object-fit:cover"><div class="tab"><img src="${a.favicon}" alt="">${name} · ${esc(b.field)}</div></div>${a.card ? `<div class="cards"><img src="${a.card.front}" alt=""><img src="${a.card.back}" alt=""></div><div class="cap">명함 앞·뒤, 이름과 직함 자리는 비워 둔 예시</div>` : ''}</div></div></div>${pg(5)}</section>

<section class="sec"><div><div class="k">06 이렇게 쓰지 마세요</div><h2>심볼은 이 네 가지로 바꾸지 않음</h2></div><div class="main">
<div class="no4">${dont('가로·세로 비율 바꾸기', 'transform:scaleX(1.7)')}${dont('정해진 색 밖의 색으로 바꾸기', 'filter:hue-rotate(150deg) saturate(1.3)')}${dont('그림자·광택 덧붙이기', 'filter:drop-shadow(6px 8px 5px rgba(0,0,0,.55))')}${dont('돌리거나 뒤집기', 'transform:rotate(28deg)')}</div>
<p class="note"><b>헷갈릴 때</b>symbol 폴더의 파일을 그대로 가져다 쓰기. 다시 그리지 않음</p></div>${pg(6)}</section>
</body></html>`
}
