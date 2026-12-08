import { useState } from 'react'
import {
  AXES,
  BRAND,
  CHECKS,
  MARKS,
  PASSED,
  ALL_RULES,
  ROUNDS,
  SCORE_WITH,
  SCORE_ZERO,
  SWATCH_SETS,
  VARIANTS,
  VERSIONS,
  type Cards,
  type LeftTab,
  type RightTab,
  type Scene,
} from './data'
import { Mark, Mono, Uploaded } from './Symbol'

const ST_LIGHT = '#e8eaf0'

/* ---------- 왼쪽 Marks ---------- */
type CardState = 'ok' | 'draw' | 'wait' | 'fail'
const FAILS: Record<string, string> = { d: '32px 에서 획 사이 2px 미만', f: '획이 스스로 겹침' }

function cardStates(cards: Cards): CardState[] {
  if (cards === 'filling') return ['ok', 'ok', 'ok', 'draw', 'wait', 'wait']
  if (cards === 'partial') return ['ok', 'ok', 'ok', 'fail', 'ok', 'fail']
  return ['ok', 'ok', 'ok', 'ok', 'ok', 'ok']
}

function ProposalCard({ i, st, picked }: { i: number; st: CardState; picked: boolean }) {
  const m = MARKS[i]
  return (
    <li className={`ed-card is-${st} ${picked ? 'is-picked' : ''}`}>
      <button className="ed-card-btn" disabled={st !== 'ok'} aria-pressed={picked} aria-label={`${i + 1}번 안`}>
        <span className="ed-card-no">{String(i + 1).padStart(2, '0')}</span>
        <span className="ed-card-art">
          {st === 'ok' && <Mark strokes={m.strokes} size={64} color={ST_LIGHT} />}
          {st === 'draw' && <Mark strokes={m.strokes} size={64} color={ST_LIGHT} className="ed-drawing" />}
          {st === 'wait' && <i className="ed-shimmer" />}
          {st === 'fail' && (
            <>
              <Mark strokes={m.strokes} size={64} color="#3a4052" />
              <i className="ed-x" aria-hidden />
            </>
          )}
        </span>
        {st === 'ok' && <span className="ed-card-why">{m.reason}</span>}
        {st === 'draw' && <span className="ed-card-why is-muted">획 그리는 중</span>}
        {st === 'wait' && <span className="ed-card-why is-muted">자리 잡는 중</span>}
        {st === 'fail' && <span className="ed-card-why is-fail">{FAILS[m.id]}</span>}
        {picked && <em className="ed-card-now">지금</em>}
      </button>
      {st === 'fail' && <button className="ed-link">이 칸만 다시</button>}
    </li>
  )
}

function Proposals({ cards }: { cards: Cards }) {
  const sts = cardStates(cards)
  const arrived = sts.filter((s) => s === 'ok').length
  const head =
    cards === 'blank'
      ? '제안 전'
      : cards === 'filling'
        ? `제안 중 ${arrived} / 6`
        : cards === 'partial'
          ? `${arrived}안 도착 · ${sts.filter((s) => s === 'fail').length}안 탈락`
          : '6안 도착'
  return (
    <>
      <div className="ed-lhead">
        <b>{head}</b>
        {cards === 'filling' && <button className="ed-btn is-sm">멈추기</button>}
      </div>
      {cards === 'blank' ? (
        <ul className="ed-cards">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="ed-card is-empty">
              <span className="ed-card-no">{String(i + 1).padStart(2, '0')}</span>
              <span className="ed-card-art" />
            </li>
          ))}
        </ul>
      ) : (
        <ul className={`ed-cards ${cards === 'vary' ? 'is-compact' : ''}`}>
          {sts.map((s, i) => (
            <ProposalCard key={i} i={i} st={s} picked={i === 0 && s === 'ok'} />
          ))}
        </ul>
      )}
      {cards === 'blank' && (
        <p className="ed-hint">아래 문장으로 제안을 받으면 평면 심볼 6안이 이 칸에 차오름. 안마다 이유 한 줄이 붙음</p>
      )}
      {cards === 'partial' && <p className="ed-hint">검사에서 탈락한 칸은 이유만 남김. 6개 모두 탈락하면 문장을 고쳐 다시 제안</p>}
      {cards === 'vary' && <Variants />}
    </>
  )
}

function Variants() {
  const [axis, setAxis] = useState(0)
  return (
    <section className="ed-vary" aria-label="변형">
      <div className="ed-lhead">
        <b>변형 4</b>
        <span className="ed-muted">1번 안</span>
        <span className="ed-badge-ai">AI</span>
      </div>
      <div className="ed-seg is-block" role="group" aria-label="축">
        {AXES.map((a, i) => (
          <button key={a} className={axis === i ? 'is-on' : ''} onClick={() => setAxis(i)}>
            {a}
          </button>
        ))}
      </div>
      <ul className="ed-vtiles">
        {VARIANTS.map((v) => (
          <li key={v.label}>
            <button className="ed-vtile" aria-label={v.label}>
              <Mark strokes={MARKS[0].strokes} size={44} width={v.width} color={ST_LIGHT} />
              <span>{v.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function LettersTab() {
  const opts = [
    { k: '모노그램', sub: '첫 글자', node: <Mono size={64} text="P" color={ST_LIGHT} />, on: true },
    { k: '엠블럼', sub: '세 글자까지', node: <Mono size={64} text="PEL" color={ST_LIGHT} />, on: false },
    { k: '워드마크', sub: '이름 전체', node: <span className="ed-wordmark">Pellam</span>, on: false },
  ]
  return (
    <>
      <div className="ed-lhead">
        <b>글자로 시작</b>
        <span className="ed-muted">AI 없이</span>
      </div>
      <label className="ed-field">
        <span>글자</span>
        <div className="ed-input is-typed">{BRAND.name}</div>
      </label>
      <label className="ed-field">
        <span>글꼴</span>
        <div className="ed-input ed-select">
          {BRAND.head}
          <i className="ed-caret" />
        </div>
      </label>
      <ul className="ed-cards is-one">
        {opts.map((o) => (
          <li key={o.k} className={`ed-card is-wide ${o.on ? 'is-picked' : ''}`}>
            <button className="ed-card-btn" aria-pressed={o.on}>
              <span className="ed-card-art">{o.node}</span>
              <span className="ed-card-meta">
                <b>{o.k}</b>
                <em>{o.sub}</em>
              </span>
              {o.on && <em className="ed-card-now">지금</em>}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

function UploadTab() {
  return (
    <>
      <div className="ed-lhead">
        <b>SVG 올리기</b>
        <span className="ed-muted">AI 없이</span>
      </div>
      <div className="ed-drop">
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
          <path d="M12 16V5M7 10l5-5 5 5M5 19h14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <b>끌어 놓기 또는 파일 고르기</b>
        <span>SVG 하나. 올리면 크기와 경로 수를 검사</span>
      </div>
      <div className="ed-file is-ok">
        <span className="ed-file-art">
          <Uploaded size={44} color={ST_LIGHT} />
        </span>
        <div>
          <b>pellam-mark.svg</b>
          <ul className="ed-checklist">
            <li className="is-ok">크기 2.1KB</li>
            <li className="is-ok">경로 3개</li>
          </ul>
        </div>
        <em className="ed-card-now">지금</em>
      </div>
      <div className="ed-file is-fail">
        <span className="ed-file-art">
          <i className="ed-x" aria-hidden />
        </span>
        <div>
          <b>old-logo.svg</b>
          <p className="ed-fail-why">읽히지 않음: 경로가 없고 그림 파일만 들어 있음</p>
          <span className="ed-muted">판은 만들지 않음</span>
        </div>
      </div>
    </>
  )
}

export function LeftPanel({ scene }: { scene: Scene }) {
  const [tab, setTab] = useState<LeftTab>(scene.left)
  const blank = scene.cards === 'blank'
  const busy = scene.cards === 'filling'
  const tabs: { id: LeftTab; label: string }[] = [
    { id: 'ai', label: 'AI 제안' },
    { id: 'letters', label: '글자' },
    { id: 'upload', label: '올리기' },
  ]
  return (
    <aside className="ed-left" aria-label="Marks">
      <header className="ed-ph">
        <h2>Marks</h2>
        <span className="ed-aside">{blank ? '0' : scene.cards === 'filling' ? '3' : scene.cards === 'partial' ? '4' : '6'}</span>
        <span className="ed-grow" />
        <span className="ed-chip">이 기기</span>
      </header>
      <div className="ed-tabs" role="tablist">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => setTab(t.id)}>
            {t.label}
            {t.id === 'ai' && <em className="ed-badge-ai">AI</em>}
          </button>
        ))}
      </div>
      <div className="ed-lbody">
        {tab === 'ai' && <Proposals cards={scene.cards} />}
        {tab === 'letters' && <LettersTab />}
        {tab === 'upload' && <UploadTab />}
      </div>
      <footer className="ed-lfoot">
        <div className="ed-lhead">
          <b>{blank ? '문장으로 제안 받기' : '다시 제안'}</b>
          <span className="ed-badge-ai">AI</span>
        </div>
        <div className="ed-input ed-textarea is-typed">{BRAND.sentence}</div>
        <div className="ed-chips" aria-label="느낌">
          {BRAND.mood.map((m) => (
            <span key={m} className="ed-chip is-on">
              {m}
            </span>
          ))}
          <span className="ed-chip is-add">+ 느낌</span>
        </div>
        <button className={`ed-btn is-primary is-block ${busy ? 'is-off' : ''}`} disabled={busy}>
          {busy ? '제안 중' : blank ? '제안 받기' : '다시 제안'}
        </button>
      </footer>
    </aside>
  )
}

/* ---------- 오른쪽 Refine ---------- */
function Seg({ items, on }: { items: string[]; on: number }) {
  return (
    <div className="ed-seg is-block" role="group">
      {items.map((s, i) => (
        <button key={s} className={i === on ? 'is-on' : ''}>
          {s}
        </button>
      ))}
    </div>
  )
}

function Section({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) {
  return (
    <section className="ed-sec">
      <h3>
        <i className="ed-caret is-open" />
        {title}
        {aside && <span className="ed-muted">{aside}</span>}
      </h3>
      {children}
    </section>
  )
}

function Props({ dim }: { dim: boolean }) {
  const c = BRAND.colors
  const roles = [
    ['주', c.primary],
    ['보조', c.secondary],
    ['글자', c.ink],
    ['바탕', c.paper],
  ] as const
  return (
    <div className={`ed-props ${dim ? 'is-dim' : ''}`}>
      {dim && <p className="ed-dimnote">마크가 생기면 켜짐</p>}
      <Section title="획">
        <div className="ed-row">
          <span>굵기</span>
          <div className="ed-stepper">
            <button aria-label="줄이기">−</button>
            <b className="tab">6</b>
            <button aria-label="늘리기">+</button>
          </div>
        </div>
        <span className="ed-sub">끝 모양</span>
        <Seg items={['둥근', '평평한']} on={0} />
        <span className="ed-sub">모서리</span>
        <Seg items={['둥근', '뾰족한']} on={0} />
      </Section>
      <Section title="색" aside="역할 넷">
        <ul className="ed-roles">
          {roles.map(([n, hex], i) => (
            <li key={n} className={i === 0 ? 'is-on' : ''}>
              <i style={{ background: hex }} />
              <b>{n}</b>
              <span className="ed-mono">{hex}</span>
            </li>
          ))}
        </ul>
        <span className="ed-sub">추천 짝 8</span>
        <ul className="ed-swatches">
          {SWATCH_SETS.map((hex, i) => (
            <li key={hex}>
              <button aria-label={`추천 짝 ${i + 1}`} className={i === 0 ? 'is-on' : ''} style={{ background: hex }} />
            </li>
          ))}
        </ul>
      </Section>
      <Section title="글꼴" aside="제목 · 본문 짝">
        <div className="ed-fontpair">
          <div>
            <span className="ed-sub">제목</span>
            <b style={{ fontFamily: 'var(--ed-font)' }}>{BRAND.head}</b>
          </div>
          <div>
            <span className="ed-sub">본문</span>
            <span>{BRAND.body}</span>
          </div>
        </div>
      </Section>
      <Section title="재질">
        <Seg items={['유리', '유약', '사틴', '클레이']} on={1} />
      </Section>
      <Section title="바탕">
        <Seg items={['단색', '그라데이션']} on={0} />
      </Section>
      <Section title="각도">
        <div className="ed-angle">
          {[
            ['Y', 35],
            ['X', 8],
            ['Z', 0],
          ].map(([a, v]) => (
            <label key={a}>
              <span>{a}</span>
              <b className="tab">{v}</b>
            </label>
          ))}
        </div>
        <Seg items={['정면', '3/4', '옆', '뒤', '위']} on={1} />
      </Section>
      <Section title="빛">
        <Seg items={['부드러운', '스튜디오', '림']} on={0} />
      </Section>
    </div>
  )
}

export function Checks({ zero }: { zero: boolean }) {
  const [open, setOpen] = useState(!zero)
  const safe = CHECKS.filter((c) => c.fix === 'safe').length
  return (
    <div className="ed-checks">
      <div className="ed-sum">
        <b className="ed-score tab">{zero ? SCORE_ZERO : SCORE_WITH}</b>
        <dl>
          <div>
            <dt>남은 점검</dt>
            <dd className="tab">{zero ? 0 : CHECKS.length}</dd>
          </div>
          <div>
            <dt>통과</dt>
            <dd className="tab">{zero ? ALL_RULES.length : PASSED.length}</dd>
          </div>
        </dl>
      </div>
      {zero ? (
        <div className="ed-zero">
          <b>남은 점검 없음</b>
          <p>다섯 가지 모두 통과. 이대로 킷을 받을 수 있음</p>
        </div>
      ) : (
        <ul className="ed-checklist-main">
          {CHECKS.map((c) => (
            <li key={c.id} className="ed-ck">
              <span className={`ed-sev is-${c.sev}`} aria-label={c.sev === 'err' ? '오류' : '경고'} />
              <div className="ed-ck-body">
                <b>{c.title}</b>
                <p>{c.where}</p>
                <div className="ed-ck-thumbs" aria-label={`${c.px}px 에서 보이는 위치`}>
                  <span className={`ed-ck-thumb is-${c.sev}`}>
                    <Mark strokes={MARKS[0].strokes} size={c.px} color={ST_LIGHT} />
                  </span>
                  <span className="ed-muted">{c.px}px 에서</span>
                </div>
                <span className={`ed-fixtag ${c.fix === 'safe' ? '' : 'is-ai'}`}>{c.fix === 'safe' ? `안전한 고침 · ${c.fixLabel}` : `${c.fixLabel} · AI 필요`}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <button className="ed-passed" onClick={() => setOpen(!open)} aria-expanded={open}>
        <i className={`ed-caret ${open ? 'is-open' : ''}`} />
        통과 {zero ? ALL_RULES.length : PASSED.length}
      </button>
      {open && (
        <ul className="ed-passlist">
          {(zero ? ALL_RULES : PASSED).map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
      {!zero && (
        <div className="ed-fixbar">
          <button className="ed-btn is-primary is-block">안전한 것 고치기 {safe}</button>
          <p className="ed-hint">AI 연결 없이 됨. 고친 결과는 「고침」 판으로 남음</p>
        </div>
      )}
    </div>
  )
}

function AiLog() {
  return (
    <div className="ed-ailog">
      <div className="ed-field">
        <span>
          지시 한 줄<em className="ed-badge-ai">AI</em>
        </span>
        <div className="ed-input is-typed">끝을 더 부드럽게, 16px 에서도 읽히게</div>
        <button className="ed-btn is-accent is-block">AI 고치기</button>
      </div>
      <div className="ed-lhead">
        <b>AI 가 본 렌더와 고친 기록</b>
      </div>
      <ol className="ed-rounds">
        {ROUNDS.map((r, i) => (
          <li key={r.name} className={i === ROUNDS.length - 1 ? 'is-final' : ''}>
            <div className="ed-round-head">
              <b>{r.name}</b>
              <span className="ed-muted">{r.note}</span>
              {i === ROUNDS.length - 1 && <span className="ed-chip is-on">지금 판</span>}
            </div>
            <div className="ed-round-shots">
              <span className="ed-shot">
                <Mark strokes={MARKS[0].strokes} size={32} width={r.width} cap={r.cap} color={ST_LIGHT} />
                <em>32px</em>
              </span>
              <span className="ed-shot is-big">
                <Mark strokes={MARKS[0].strokes} size={72} width={r.width} cap={r.cap} color={ST_LIGHT} />
                <em>1024px</em>
              </span>
            </div>
            {r.found.length > 0 && (
              <ul className="ed-found">
                {r.found.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
      <p className="ed-hint">최대 두 번까지 고침. 마음에 안 들면 판 탭에서 되돌림 · Claude Code · 4.8초</p>
    </div>
  )
}

function Versions({ preview }: { preview: boolean }) {
  return (
    <div className="ed-versions">
      <ul>
        {VERSIONS.map((v) => {
          const cur = v.n === 5
          const pv = preview && v.n === 3
          return (
            <li key={v.n} className={`${cur ? 'is-cur' : ''} ${pv ? 'is-preview' : ''}`}>
              <span className="ed-vthumb">
                <Mark strokes={MARKS[0].strokes} size={30} width={v.width} cap={v.cap} color={ST_LIGHT} />
              </span>
              <div className="ed-vinfo">
                <b>
                  판 {v.n}
                  <span className={`ed-by is-${v.by === 'AI' ? 'ai' : v.by === '나' ? 'me' : 'fix'}`}>{v.by}</span>
                  {cur && <span className="ed-chip is-on">지금</span>}
                  {pv && <span className="ed-chip">미리보기</span>}
                </b>
                <span>{v.note}</span>
                <em>{v.at}</em>
              </div>
              {pv && <button className="ed-btn is-sm is-accent">이 판으로</button>}
            </li>
          )
        })}
      </ul>
      <p className="ed-hint">판은 지우지 않음. 「이 판으로」는 고른 판을 새 판으로 복사</p>
    </div>
  )
}

export function RightPanel({ scene }: { scene: Scene }) {
  const [tab, setTab] = useState<RightTab>(scene.right)
  const blank = scene.cards === 'blank'
  const nChecks = scene.zero ? 0 : CHECKS.length
  const tabs: { id: RightTab; label: string; n?: number }[] = [
    { id: 'props', label: '속성' },
    { id: 'checks', label: '점검', n: blank ? undefined : nChecks },
    { id: 'ai', label: 'AI' },
    { id: 'versions', label: '판' },
  ]
  return (
    <aside className="ed-right" aria-label="Refine">
      <header className="ed-ph">
        <h2>Refine</h2>
        <span className="ed-grow" />
        <div className="ed-tabs is-inline" role="tablist">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => setTab(t.id)}>
              {t.label}
              {t.n !== undefined && <em className={`ed-count ${t.n === 0 ? 'is-zero' : ''}`}>{t.n}</em>}
            </button>
          ))}
        </div>
      </header>
      <div className="ed-rbody">
        {tab === 'props' && <Props dim={blank} />}
        {tab === 'checks' && (blank ? <p className="ed-empty">마크가 생기면 점검이 돌아감</p> : <Checks zero={!!scene.zero} />)}
        {tab === 'ai' && <AiLog />}
        {tab === 'versions' && <Versions preview={!!scene.preview} />}
      </div>
    </aside>
  )
}
