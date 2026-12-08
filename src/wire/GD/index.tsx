import type { CSSProperties, ReactNode } from 'react'
import type { WireScreen } from '../registry'
import { LIVERY_MARK, EXAMPLES, Mark, contrast } from '../_hsg/kit'
import './gd.css'

export const GD_STATES = [{ key: 'default', label: 'F10-1 가이드 (읽기 화면, 인쇄하면 PDF)' }]

// 가상의 예시 브랜드. 가이드는 Brand 한 건에서 그대로 만들어짐.
const B = EXAMPLES[0]!
const SPEC = { head: 'Pretendard ExtraBold', body: 'Pretendard Regular' }

const ROLES = [
  { role: '주색', hex: B.primary, use: '심볼 · 버튼 · 강조', share: 25 },
  { role: '보조색', hex: B.secondary, use: '작은 포인트, 알림 점', share: 5 },
  { role: '글자', hex: B.ink, use: '제목 · 본문', share: 10 },
  { role: '바탕', hex: B.paper, use: '화면 · 문서 바탕', share: 60 },
]

function grade(r: number): string {
  return r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'AA 큰 글자' : '미달'
}

function Sec({ n, title, note, children }: { n: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section className="gd-sec" aria-labelledby={`gd-${n}`}>
      <header className="gd-sec-h">
        <span className="gd-n">{n}</span>
        <h2 id={`gd-${n}`}>{title}</h2>
        {note && <p>{note}</p>}
      </header>
      {children}
    </section>
  )
}

function Logo({ dir, color = B.ink, mark = B.primary }: { dir: 'row' | 'col'; color?: string; mark?: string }) {
  return (
    <div className={`gd-logo ${dir}`} style={{ color }}>
      <Mark strokes={B.strokes} size={dir === 'row' ? 44 : 64} color={mark} />
      <span>{B.name}</span>
    </div>
  )
}

const DONTS: { cap: string; node: ReactNode }[] = [
  {
    cap: '가로·세로 비율 늘리기',
    node: <Mark strokes={B.strokes} size={84} color={B.primary} style={{ transform: 'scaleX(1.55)' }} />,
  },
  { cap: '정해진 색 밖의 색 입히기', node: <Mark strokes={B.strokes} size={84} color="#d23fb4" /> },
  { cap: '획 굵기 바꾸기', node: <Mark strokes={B.strokes} size={84} color={B.primary} width={2} /> },
  {
    cap: '바탕과 비슷한 색 위에 올리기',
    node: <Mark strokes={B.strokes} size={84} color="#3d7a5e" />,
  },
]
const DONT_BG = [B.paper, B.paper, B.paper, '#2f6a4f']

function Page() {
  const vars = {
    '--pri': B.primary,
    '--sec': B.secondary,
    '--ink': B.ink,
    '--paper': B.paper,
  } as CSSProperties
  const ratios = [
    { a: '글자', b: '바탕', r: contrast(B.ink, B.paper) },
    { a: '바탕', b: '주색', r: contrast(B.paper, B.primary) },
    { a: '글자', b: '보조색', r: contrast(B.ink, B.secondary) },
  ]

  return (
    <div className="gd" style={vars}>
      <header className="gd-bar">
        <div className="gd-bar-l">
          <a href="/wire/HM" className="gd-logo-bar">
            <Mark strokes={LIVERY_MARK} size={22} color="#7488ff" width={7} />
            Livery
          </a>
          <span aria-hidden>/</span>
          <span>{B.name}</span>
          <span aria-hidden>/</span>
          <span className="cur">가이드</span>
        </div>
        <div className="gd-bar-r">
          <a href="/wire/ED" className="gd-btn ghost">편집기로</a>
          <button type="button" className="gd-btn" onClick={() => window.print()}>
            인쇄 · PDF 저장
          </button>
        </div>
      </header>

      <main className="gd-doc">
        <header className="gd-cover">
          <div className="gd-cover-top">
            <span>브랜드 가이드</span>
            <span>v3 · 12월 7일</span>
          </div>
          <Mark strokes={B.strokes} size={150} color={B.paper} />
          <div className="gd-cover-name">
            <h1>{B.name}</h1>
            <p>{B.line}</p>
          </div>
        </header>

        <Sec n="01" title="한 줄" note="이 브랜드가 하는 일과 느낌">
          <p className="gd-statement">갓 구운 빵, 매주 같은 시간에 문 앞으로</p>
          <ul className="gd-moods" aria-label="느낌">
            {B.mood.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Sec>

        <Sec n="02" title="심볼 · 로고" note="56 격자 위의 획 셋, 굵기 6 고정">
          <div className="gd-grid3">
            <figure className="gd-fig">
              <div className="gd-tile" style={{ background: B.paper, border: '1px solid #d6dbd6' }}>
                <Mark strokes={B.strokes} size={96} color={B.primary} label={`${B.name} 심볼, 밝은 바탕`} />
              </div>
              <figcaption>밝은 바탕</figcaption>
            </figure>
            <figure className="gd-fig">
              <div className="gd-tile" style={{ background: B.ink }}>
                <Mark strokes={B.strokes} size={96} color={B.paper} label={`${B.name} 심볼, 어두운 바탕`} />
              </div>
              <figcaption>어두운 바탕</figcaption>
            </figure>
            <figure className="gd-fig">
              <div className="gd-tile" style={{ background: B.primary }}>
                <Mark strokes={B.strokes} size={96} color={B.paper} label={`${B.name} 심볼, 주색 바탕`} />
              </div>
              <figcaption>주색 바탕</figcaption>
            </figure>
          </div>

          <div className="gd-grid2">
            <figure className="gd-fig">
              <div className="gd-tile wide" style={{ background: '#fff', border: '1px solid #d6dbd6' }}>
                <Logo dir="row" />
              </div>
              <figcaption>로고 가로</figcaption>
            </figure>
            <figure className="gd-fig">
              <div className="gd-tile wide" style={{ background: '#fff', border: '1px solid #d6dbd6' }}>
                <Logo dir="col" />
              </div>
              <figcaption>로고 세로</figcaption>
            </figure>
          </div>

          <div className="gd-grid3 specs">
            <figure className="gd-fig">
              <div className="gd-tile gridbg" style={{ border: '1px solid #d6dbd6' }}>
                <Mark strokes={B.strokes} size="100%" color={B.primary} style={{ opacity: 0.9 }} />
              </div>
              <figcaption>격자 56, 획 굵기 6, 끝은 둥글게</figcaption>
            </figure>
            <figure className="gd-fig">
              <div className="gd-tile clear" style={{ border: '1px solid #d6dbd6' }}>
                <div className="gd-clear">
                  <Mark strokes={B.strokes} size={64} color={B.primary} />
                  <i className="x t" />
                  <i className="x b" />
                  <i className="x l" />
                  <i className="x r" />
                </div>
              </div>
              <figcaption>여백 x = 심볼 폭의 절반</figcaption>
            </figure>
            <figure className="gd-fig">
              <div className="gd-tile mins" style={{ border: '1px solid #d6dbd6' }}>
                {[16, 32, 64].map((px) => (
                  <span key={px}>
                    <Mark strokes={B.strokes} size={px} color={B.primary} />
                    <small>{px}px</small>
                  </span>
                ))}
              </div>
              <figcaption>최소 크기 16px</figcaption>
            </figure>
          </div>
        </Sec>

        <Sec n="03" title="색" note="역할 넷. 이름으로 부르고 값은 한 곳에서만 정함">
          <div className="gd-swatches">
            {ROLES.map((c) => (
              <div
                key={c.role}
                className="gd-sw"
                style={{
                  background: c.hex,
                  color: contrast(c.hex, '#ffffff') > 3.5 ? '#fff' : B.ink,
                  flexGrow: c.role === '주색' || c.role === '바탕' ? 2 : 1,
                  border: c.role === '바탕' ? '1px solid #d6dbd6' : undefined,
                }}
              >
                <b>{c.role}</b>
                <code>{c.hex.toUpperCase()}</code>
                <span>{c.use}</span>
              </div>
            ))}
          </div>
          <div className="gd-share" aria-label="사용 비율">
            {[...ROLES]
              .sort((a, b) => b.share - a.share)
              .map((c) => (
                <i
                  key={c.role}
                  style={{ width: `${c.share}%`, background: c.hex, border: c.role === '바탕' ? '1px solid #d6dbd6' : undefined }}
                  title={`${c.role} ${c.share}%`}
                />
              ))}
          </div>
          <p className="gd-cap">사용 비율 바탕 60 · 주색 25 · 글자 10 · 보조색 5</p>
          <ul className="gd-contrast">
            {ratios.map((x) => (
              <li key={x.a + x.b}>
                <span>
                  {x.a} 위 {x.b}
                </span>
                <b>{x.r.toFixed(1)} : 1</b>
                <em className={x.r >= 4.5 ? 'ok' : 'low'}>{grade(x.r)}</em>
              </li>
            ))}
          </ul>
        </Sec>

        <Sec n="04" title="글꼴" note="제목·본문 한 쌍">
          <div className="gd-type">
            <div className="gd-type-head">
              <small>제목 · {SPEC.head}</small>
              <p className="aa">Aa</p>
              <p className="sample">갓 구운 하루, 문 앞까지</p>
            </div>
            <div className="gd-type-body">
              <small>본문 · {SPEC.body}</small>
              <p>
                매주 같은 요일, 같은 시간에 도착하는 빵. 주문은 한 번, 받는 날은 바꾸고 싶을 때만 바꿈. 작은 글자에서도 또렷한 획을
                기준으로 한 글꼴 선택.
              </p>
            </div>
          </div>
          <table className="gd-scale">
            <thead>
              <tr>
                <th scope="col">단계</th>
                <th scope="col">크기 / 줄 높이</th>
                <th scope="col">보기</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>제목</td>
                <td>40 / 48</td>
                <td style={{ font: '800 28px/1.2 var(--font)' }}>따뜻하고 단단한</td>
              </tr>
              <tr>
                <td>소제목</td>
                <td>24 / 32</td>
                <td style={{ font: '700 20px/1.3 var(--font)' }}>이번 주 도착 목록</td>
              </tr>
              <tr>
                <td>본문</td>
                <td>16 / 26</td>
                <td style={{ font: '400 16px/1.6 var(--font)' }}>받는 날을 바꾸려면 하루 전까지 알려 주세요</td>
              </tr>
              <tr>
                <td>캡션</td>
                <td>12 / 18</td>
                <td style={{ font: '400 12px/1.5 var(--font)' }}>도착 예정 오전 7시</td>
              </tr>
            </tbody>
          </table>
          <p className="gd-cap">글꼴 라이선스 SIL OFL 1.1 (Pretendard)</p>
        </Sec>

        <Sec n="05" title="적용 예" note="앱 아이콘 · 탭 · 공유 카드">
          <div className="gd-apply">
            <figure className="gd-fig">
              <div className="gd-phone" aria-hidden>
                {Array.from({ length: 16 }).map((_, i) =>
                  i === 6 ? (
                    <span key={i} className="app ours">
                      <Mark strokes={B.strokes} size="58%" color={B.paper} />
                    </span>
                  ) : (
                    <span key={i} className="app" style={{ opacity: 0.35 + ((i * 7) % 5) * 0.1 }} />
                  ),
                )}
              </div>
              <figcaption>홈 화면 격자</figcaption>
            </figure>
            <div className="gd-apply-r">
              <figure className="gd-fig">
                <div className="gd-browser" aria-hidden>
                  <div className="tab">
                    <Mark strokes={B.strokes} size={16} color={B.primary} />
                    <span>{B.name} · 정기배송</span>
                  </div>
                  <div className="url">mossgrain.example</div>
                </div>
                <figcaption>브라우저 탭 16px</figcaption>
              </figure>
              <figure className="gd-fig">
                <div className="gd-og" aria-hidden>
                  <Mark strokes={B.strokes} size="46%" color={B.paper} style={{ opacity: 0.16, position: 'absolute', right: '-6%', bottom: '-14%' }} />
                  <Mark strokes={B.strokes} size={36} color={B.paper} />
                  <b>{B.name}</b>
                  <span>갓 구운 빵, 매주 같은 시간에</span>
                </div>
                <figcaption>공유 카드 1200 × 630</figcaption>
              </figure>
            </div>
          </div>
        </Sec>

        <Sec n="06" title="쓰지 마세요" note="알아보기 어려워지는 네 가지">
          <div className="gd-donts">
            {DONTS.map((d, i) => (
              <figure key={d.cap} className="gd-fig dont">
                <div className="gd-tile" style={{ background: DONT_BG[i], border: i === 3 ? undefined : '1px solid #d6dbd6' }}>
                  {d.node}
                  <i className="x" aria-label="금지" role="img">
                    ×
                  </i>
                </div>
                <figcaption>{d.cap}</figcaption>
              </figure>
            ))}
          </div>
        </Sec>

        <footer className="gd-foot">
          <span>Livery 로 이 기기에서 생성</span>
          <span>인쇄하면 PDF, 같은 파일이 킷의 guide/ 에도 포함</span>
        </footer>
      </main>
    </div>
  )
}

export const screen: WireScreen = { id: 'GD', title: 'GD 가이드', states: GD_STATES, Page }
