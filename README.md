# Livery

Your AI draws the mark. Livery makes the kit.

Livery turns a brand name into a launch-ready brand kit: symbol, app icon (3D), logo lockups, favicons, share card, business card, color and type, and a guide. The symbol is proposed by an AI as stroke code (lines and arcs), checked by the engine, and rendered in the browser with three.js. No account, no API key, no server of ours. Data stays in your browser (IndexedDB).

Live app: https://app.livery.brainchild.studio

브랜드 이름을 넣으면 심볼, 앱 아이콘(3D), 로고 짝, 파비콘, 공유 카드, 명함, 색과 글꼴, 가이드까지 한 벌로 내려 주는 도구입니다. 심볼은 내 컴퓨터의 Claude Code 나 Codex 가 선과 호 좌표로 제안하고, 엔진이 검사한 뒤 브라우저에서 그립니다.

## Run

```bash
pnpm install
pnpm dev        # http://localhost:5173
pnpm test       # unit tests
pnpm build      # type check + production build
```

## Connect an AI (local bridge)

The app talks to Claude Code or Codex installed on your own computer through a small local bridge. Nothing leaves your machine except what those CLIs send themselves.

```bash
npx livery-bridge
```

Needs Node.js 18 or later. The npm package is the `bridge/` folder of this repo, with no dependencies. From a clone, `node bridge/index.mjs` does the same.

The bridge prints a connection code each time it starts. Paste it into Settings, in the "연결 코드" field. It listens on `127.0.0.1:8791` only, and every request needs the code. For a local dev server, start it with `LIVERY_DEV_ORIGINS=http://localhost:5173 pnpm bridge`.

## Layout

- `src/engine/`: stroke checks, SVG, three.js rendering, kit and guide builders
- `src/app/`: screens, storage, backup
- `bridge/`: the local bridge (plain Node, no dependencies)
- `landing/`: static landing page
- `docs/design/`: design notes

## License

MIT. Fonts bundled with the kit builder (Geist, Pretendard) are SIL OFL 1.1.
