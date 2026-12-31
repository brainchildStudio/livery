// GD 본문 여섯 쪽(plan 6절). 색과 글꼴은 그 브랜드의 것을 따름
import { useState } from 'react'
import { FONTS, onColor, type Brand } from '../../engine/brand.ts'
import { getLang, t } from '../i18n.ts'

export interface GuideFiles { symbol: string; lockupLight: string; lockupDark: string; icon3d: string; iconFlat: string; favicon: string; og: string; card?: { front: string; back: string } }
interface Row { pair: string; fg: string; bg: string; ratio: number; level: string }

const LEVEL_CLASS: Record<string, string> = { AAA: 'ok', AA: 'ok', '큰 글자만': 'mid', '쓰지 않음': 'no' }

function Head({ n, title }: { n: number; title: string }) {
  return (
    <header className="gdr-sh">
      <p className="gdr-k"><span>{String(n).padStart(2, '0')}</span>{title}</p>
    </header>
  )
}
const Pg = ({ n, name }: { n: number; name: string }) => <div className="gdr-pg" aria-hidden="true"><span>{name.toUpperCase()} BRAND GUIDE</span><span>{n} / 6</span></div>

function Swatch({ hex, role, use }: { hex: string; role: string; use: string }) {
  const [done, setDone] = useState(false)
  const copy = () => {
    navigator.clipboard?.writeText(hex).then(() => { setDone(true); setTimeout(() => setDone(false), 1400) }, () => {})
  }
  return (
    <div className="gdr-sw">
      <button type="button" className="gdr-chip" style={{ background: hex, color: onColor(hex) }} onClick={copy} aria-label={`${role} ${hex} ${t('복사')}`}>
        <span>{hex}</span><em>{done ? t('복사됨') : t('복사')}</em>
      </button>
      <b>{role}</b><span>{use}</span>
    </div>
  )
}

export function GuideBody({ brand: b, files: f, rows }: { brand: Brand; files: GuideFiles; rows: Row[] }) {
  const c = b.colors
  const head = FONTS[b.type.head], body = FONTS[b.type.body]
  const html = (s: string) => ({ __html: s })
  const dont: [string, string][] = [
    ['가로 · 세로 비율 바꾸기', 'transform:scaleX(1.7)'],
    ['정해진 색 밖의 색으로 바꾸기', 'filter:hue-rotate(150deg) saturate(1.3)'],
    ['그림자 · 광택 덧붙이기', 'filter:drop-shadow(6px 8px 5px rgba(0,0,0,.55))'],
    ['돌리거나 뒤집기', 'transform:rotate(28deg)'],
  ]
  const css = (s: string) => Object.fromEntries(s.split(';').filter(Boolean).map((kv) => { const [k, ...v] = kv.split(':'); return [k.replace(/-(\w)/g, (_, x: string) => x.toUpperCase()), v.join(':')] }))
  return (
    <main className="gdr-doc" lang={getLang()}>
      <section id="gdr-1" className="gdr-sec gdr-cover">
        <div className="gdr-cover-l">
          <p className="gdr-k"><span>01</span>{t('브랜드 한 줄')}</p>
          <div>
            <h1>{b.name}</h1>
            <p className="gdr-line">{b.line}</p>
            <ul className="gdr-moods">{b.mood.map((m) => <li key={m}>{m}</li>)}</ul>
            {b.field ? <p className="gdr-field">{b.field}</p> : null}
          </div>
          <div className="gdr-bars" aria-hidden="true"><i style={{ background: c.primary, flex: 3 }} /><i style={{ background: c.secondary, flex: 1 }} /><i style={{ background: c.paper, flex: 2 }} /><i style={{ background: c.ink, flex: 1, boxShadow: 'inset 0 0 0 1px #3a3532' }} /></div>
        </div>
        <div className="gdr-cover-r"><img src={f.icon3d} alt={`${b.name} ${t('3D 앱 아이콘')}`} /></div>
        <Pg n={1} name={b.name} />
      </section>

      <section id="gdr-2" className="gdr-sec">
        <Head n={2} title={t('심볼과 로고')} />
        <h2>{t('선 굵기가 일정한 심볼')}</h2>
        <div className="gdr-body">
          <div className="gdr-two">
            <figure className="gdr-tile l"><div dangerouslySetInnerHTML={html(f.lockupLight)} /><figcaption>{t('밝은 바탕용')}</figcaption></figure>
            <figure className="gdr-tile d"><div dangerouslySetInnerHTML={html(f.lockupDark)} /><figcaption>{t('어두운 바탕용')}</figcaption></figure>
          </div>
          <dl className="gdr-rules">
            <div><dt>{t('최소 크기')}</dt><dd>{t('심볼 16px 이상, 가로 로고 96px 이상')}</dd></div>
            <div><dt>{t('여백')}</dt><dd>{t('심볼 높이의 4분의 1 이상 비움')}</dd></div>
            <div><dt>{t('다크 · 라이트')}</dt><dd>{t('어두운 바탕에는 dark 로고, 밝은 바탕에는 light 로고')}</dd></div>
          </dl>
        </div>
        <Pg n={2} name={b.name} />
      </section>

      <section id="gdr-3" className="gdr-sec">
        <Head n={3} title={t('색')} />
        <h2>{t('색 다섯, 비율은 바탕이 가장 큼')}</h2>
        <div className="gdr-body">
          <div className="gdr-sws">
            <Swatch hex={c.primary} role={t('주색')} use={t('심볼 · 버튼 · 강조')} />
            <Swatch hex={c.secondary} role={t('강조색')} use={t('심볼 끝 빛 · 작은 표시')} />
            <Swatch hex={c.ink} role={t('글자색')} use={t('밝은 바탕의 글자')} />
            <Swatch hex={c.paper} role={t('종이색')} use={t('밝은 바탕')} />
            <Swatch hex="#121110" role={t('어두운 바탕')} use={t('앱 · 공유 카드 바탕')} />
          </div>
          <div className="gdr-ratio-w">
            <div className="gdr-ratio" role="img" aria-label={t('바탕 60, 종이 20, 주색 15, 강조색 5')}>
              <i style={{ width: '60%', background: '#121110' }} /><i style={{ width: '20%', background: c.paper }} /><i style={{ width: '15%', background: c.primary }} /><i style={{ width: '5%', background: c.secondary }} />
            </div>
            <p className="gdr-rt">{t('바탕 60 · 종이 20 · 주색 15 · 강조색 5')}</p>
          </div>
          <div className="gdr-scroll">
            <table className="gdr-table">
              <thead><tr><th>{t('짝')}</th><th>{t('견본')}</th><th>{t('대비')}</th><th>{t('판정')}</th></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.pair}><td>{r.pair}</td><td><i style={{ background: r.bg, color: r.fg }}>Aa</i></td><td className="m">{r.ratio} : 1</td><td><span className={`gdr-lv ${LEVEL_CLASS[r.level] ?? ''}`}>{r.level}</span></td></tr>
              ))}</tbody>
            </table>
          </div>
        </div>
        <Pg n={3} name={b.name} />
      </section>

      <section id="gdr-4" className="gdr-sec">
        <Head n={4} title={t('글꼴')} />
        <h2>{t('제목은')} {b.type.head}{t(', 본문은')} {b.type.body}</h2>
        <div className="gdr-body gdr-center">
          <div className="gdr-type">
            <div>
              <div className="gdr-big" style={{ fontFamily: `'${head.family}', 'Pretendard', sans-serif` }} aria-hidden="true">Aa 가</div>
              <dl className="gdr-fonts">
                <div><dt>{t('제목')}</dt><dd><b>{head.family}</b> · {head.weights}<br /><span>{head.license}</span> · <a href={head.url} target="_blank" rel="noreferrer">{head.url.replace('https://', '')}</a></dd></div>
                <div><dt>{t('본문')}</dt><dd><b>{body.family}</b> · {body.weights}<br /><span>{body.license}</span> · <a href={body.url} target="_blank" rel="noreferrer">{body.url.replace('https://', '')}</a></dd></div>
              </dl>
              <p className="gdr-sub">{t('글꼴 파일은 킷에 넣지 않음, 위 주소에서 내려받기')}</p>
            </div>
            <div className="gdr-scale">
              <div><em>{t('제목')} 48 / 1.15 · 600</em><span style={{ font: '600 48px/1.15 var(--hf)', letterSpacing: '-0.03em' }}>{b.name}</span></div>
              <div><em>{t('부제')} 28 / 1.3 · 500</em><span style={{ font: '500 28px/1.3 var(--hf)' }}>{b.field || b.line}</span></div>
              <div><em>{t('본문')} 18 / 1.6 · 400</em><span style={{ font: '400 18px/1.6 var(--bf)' }}>{b.line}</span></div>
              <div><em>{t('캡션')} 14 / 1.5 · 500</em><span style={{ font: "500 14px 'Geist Mono', monospace" }}>{b.name.toUpperCase()} 2026</span></div>
            </div>
          </div>
        </div>
        <Pg n={4} name={b.name} />
      </section>

      <section id="gdr-5" className="gdr-sec">
        <Head n={5} title={t('적용 예')} />
        <h2>{t('아이콘, 탭, 공유 카드, 명함에 그대로 적용')}</h2>
        <div className="gdr-body gdr-center">
          <div className={`gdr-apply${f.card ? ' gdr-wc' : ''}`}>
            <figure><img className="ic" src={f.icon3d} alt="" /><figcaption>{t('3D 앱 아이콘')}</figcaption></figure>
            <div>
              <figure><img className="og" src={f.og} alt="" /><figcaption>{t('공유 카드 1200x630')}</figcaption></figure>
              <div className="gdr-row">
                <img className="h" src={f.iconFlat} alt="" />
                <img className="h" src={f.icon3d} alt="" />
                <div className="gdr-tab"><img src={f.favicon} alt="" /><span>{b.name} · {b.field || b.line}</span></div>
              </div>
              {f.card ? (
                <>
                  <div className="gdr-cards"><img src={f.card.front} alt="" /><img src={f.card.back} alt="" /></div>
                  <p className="gdr-capline">{t('명함 앞·뒤, 이름과 직함 자리는 비워 둔 예시')}</p>
                </>
              ) : null}
            </div>
          </div>
        </div>
        <Pg n={5} name={b.name} />
      </section>

      <section id="gdr-6" className="gdr-sec">
        <Head n={6} title={t('이렇게 쓰지 마세요')} />
        <h2>{t('심볼은 이 네 가지로 바꾸지 않음')}</h2>
        <div className="gdr-body">
          <ul className="gdr-no4">
            {dont.map(([label, style]) => (
              <li key={label}>
                <div className="gdr-demo"><div style={css(style)} dangerouslySetInnerHTML={html(f.symbol)} /></div>
                <p>{t(label)}</p>
              </li>
            ))}
          </ul>
          <p className="gdr-note"><b>{t('헷갈릴 때')}</b>{t('symbol 폴더의 파일을 그대로 가져다 쓰기. 다시 그리지 않음')}</p>
        </div>
        <Pg n={6} name={b.name} />
      </section>
      <footer className="gdr-foot">{b.name} · {t('Livery로 만든 브랜드 가이드')}</footer>
    </main>
  )
}
