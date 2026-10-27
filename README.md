# Kappa

Kappa is a fork line of [Kilo Code](https://github.com/Kilo-Org/kilo-code)
(itself a fork of opencode): an open-source AI coding agent that runs in your
terminal as a CLI/TUI. This repo is the master project holding the kappa forks
and the glue between them.

- **Engine:** [`kappa-code`](https://github.com/toxicwind/kappa-code) — the CLI/TUI/agent runtime, a monorepo with 20+ packages
- **CLI tooling:** [`kappa-cli`](https://github.com/toxicwind/kappa-cli) — full mirror of the CLI repo, pinned `6f08110d4`
- **Shell integration:** `kappa-ble/` — first-class kappa integration for [ble.sh](https://github.com/akinomyoga/ble.sh) (bash line editor): env-sanity fix, a `\q{contrib/kappa-info}` prompt unit, `Ctrl-x k` launch

Both kappa-code and kappa-cli are registered here as git submodules bound to the
local working forks, so this repo can be cloned alone and still point at them.

## What the fork adds

Two model-resilience features on top of upstream, both serving the same idea:
**never trust what a provider claims — measure what the endpoint actually does.**

### 1. Browser-fingerprint HTTP transport

Some inference providers sit behind Cloudflare and reject non-browser client
signatures (e.g. `freeinference.org` answers Cloudflare `403 1010` for default
library user agents). Kappa Code can forward requests with a Chrome-aligned
header set instead. Opt a provider in with a `fingerprint` on its HTTP options:

```jsonc
{
  "provider": {
    "freeinference": {
      "type": "openai_compatible",
      "options": { "baseURL": "https://freeinference.org/v1" },
      "http": { "fingerprint": "chrome" },
    },
  },
}
```

When set, kappa forwards with Chrome-aligned headers and a browser HTTP
signature (`sec-ch-ua`, `accept-language`, `sec-ch-ua-platform`, …) instead of
the runtime default. On Bun the native fetch already passes common Cloudflare
guards; this option guarantees the Chrome signature and is the mount point for
a stricter raw-TLS impersonator.

Implementation (all links into
[kappa-code](https://github.com/toxicwind/kappa-code)):

- [`packages/llm/src/schema/options.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/llm/src/schema/options.ts) — `HttpOptions.fingerprint` (option + merge)
- [`packages/llm/src/route/transport/http.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/llm/src/route/transport/http.ts) — tags `x-kappa-fingerprint` on prepare
- [`packages/llm/src/route/executor.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/llm/src/route/executor.ts) — strips marker, injects Chrome headers (kappacode_change)
- [`packages/llm/test/executor.test.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/llm/test/executor.test.ts) — fixture-first coverage of the fingerprint path

### 2. Flail Gate — model-agnostic loop/narration resilience

The flail gate stops agents from silently flailing — repeating the same tool
call, narrating ("on it, running that now…") instead of acting, or re-deriving
the same reasoning — regardless of which provider/model is served (OpenAI
compatible, minimax-m3, qwen3.6-35b, argon, nemotron, kimi-k3, …).

Four self-contained pieces, integrated into the runtime:

- **Framing-aware discovery** — before trusting a provider's model catalog,
  kappa probes `GET /v1/models` and classifies the response as
  `Buffered | SseCorrupted | Sse | Absent`. An SSE (stream) response on a
  models-list endpoint is recorded as `SseCorrupted`, not a discovery win —
  the endpoint is misrouting JSON as a stream.
- **Run-scoped narration guard** — if the model emits action-promise keywords
  ("on it", "running that now", …) while making zero tool calls across a run,
  that is a violation; the guard escalates WARN → CRITICAL and clears on
  success.
- **Semantic brake** — five detectors (semantic similarity, action promises,
  n-gram overlap, edit distance, compression ratio) watch both the reasoning
  channel _and_ outgoing tool-call JSON; on repetition the gate forces an
  orthogonal restart and re-ranks toward tools not used recently.
- **Reasoning Replay Ledger** — when the endpoint honors `reasoning_content`,
  the gate persists it and re-injects a compacted
  `{turn, claim, evidence, next}` ledger so reasoning survives across turns.

Thresholds live in `~/.config/kappa/flail-gate/gate.json` (seeded from
[`config/gate.json`](https://github.com/toxicwind/kappa-code/blob/main/config/gate.json))
and the probe ledger in `~/.config/kappa/flail-gate/notebook.json` (measured
from live probes, never a vendor name). The design doctrine is
[`RACE-GATE.md`](https://github.com/toxicwind/kappa-code/blob/main/RACE-GATE.md)
(rules RG-1 through RG-7). Integration points:

- [`packages/cli/src/kappacode/flail-gate.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/cli/src/kappacode/flail-gate.ts) — gate orchestrator
- [`packages/cli/src/session/run-loop.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/cli/src/session/run-loop.ts) — run loop with the gate wired in
- [`packages/core/src/config/gate.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/core/src/config/gate.ts) + [`packages/core/src/narration-guard.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/core/src/narration-guard.ts)
- [`scripts/kappa_anti_flail.sh`](https://github.com/toxicwind/kappa-code/blob/main/scripts/kappa_anti_flail.sh), [`scripts/kappa_sse_recon.sh`](https://github.com/toxicwind/kappa-code/blob/main/scripts/kappa_sse_recon.sh) — probe/recon CLIs
- [`packages/llm/test/`](https://github.com/toxicwind/kappa-code/tree/main/packages/llm/test) — 16 `anomaly-*.test.ts` capability-contract tests, one per documented provider-behavior anomaly

A sample probe run is documented in [`FLAIL-REPORT.md`](FLAIL-REPORT.md).

## Building the main `kappa` binary

From the [kappa-code](https://github.com/toxicwind/kappa-code) monorepo root:

```bash
bun install          # first time / after dep changes (long)
KAPPA_SKIP_BUNDLED_BWRAP=1 bun run --cwd packages/cli script/build.ts --single --skip-install  # omit the flag to bundle + pin-hash the sandbox bwrap (release-grade)
```

Output: `packages/cli/dist/@kappacode/cli-linux-x64/bin/kappa`.

## Kappa-code package layout

```
packages/
├── core/              # Runtime: providers, plugins, config, sessions, models
├── cli/               # @kappacode/cli — the standalone CLI binary (`kappa`)
├── gateway/           # @kappacode/kappa-gateway — HTTP API gateway
├── vscode/            # @kappacode/vscode — VS Code extension
├── jetbrains/         # @kappacode/jetbrains — JetBrains plugin
├── console/           # @kappacode/kappa-console — settings UI
├── ui/                # @kappacode/ui — shared components
├── forge/             # Build daemon integration
├── nativelink/        # Remote build cache (Nativelink RE API)
├── secretsmith/       # Secret management
├── shims/             # System shims (git hooks, env fix, prompt units)
└── config/            # Configuration schemas & validation
```

## Contributing

- Edits that touch shared upstream (Kilo/opencode) files carry `kappacode_change`
  markers (see [`kappa-code/AGENTS.md`](https://github.com/toxicwind/kappa-code/blob/main/AGENTS.md));
  kappa-specific code lives in `packages/opencode/src/kappacode/` to keep
  upstream merges clean.
- Secrets never get committed — load them from a secret manager (keyring), not
  from files in the repo.
