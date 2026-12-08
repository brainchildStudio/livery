# livery-bridge

Local bridge for [Livery](https://livery.brainchild.studio). It lets the Livery web app use the `claude` and `codex` CLIs already installed and signed in on your computer. No API key is sent anywhere.

```bash
npx livery-bridge
```

It prints a connection code each time it starts. Paste it into the connection code field in Livery settings.

- Listens on `127.0.0.1:8791` only. Other machines on your network cannot reach it.
- Accepts requests only from `https://app.livery.brainchild.studio`, and only with the connection code (`x-livery-token` header).
- Runs the CLI with an argument list (no shell), passes the prompt on stdin, and deletes its temp folder when done.
- At most 2 jobs at once, 180 s timeout by default.

| Variable | Default | |
|---|---|---|
| `LIVERY_BRIDGE_PORT` | `8791` | Port to listen on |
| `LIVERY_DEV_ORIGINS` | | Extra allowed origins for development, comma separated |

Needs Node.js 18 or later and at least one of `claude` (Claude Code) or `codex` (Codex CLI) on your `PATH`.

---

Livery 웹 앱이 이 컴퓨터에 깔린 `claude`·`codex` CLI 를 쓰게 해 주는 로컬 브리지입니다. `npx livery-bridge` 로 켜고, 창에 나온 연결 코드를 앱 설정의 「연결 코드」 칸에 붙여 넣습니다. 127.0.0.1 에서만 받습니다.

MIT License
