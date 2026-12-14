# kappa — toxicwind monorepo (kappa-code engine + kappa-cli + kappa-ble)

<div align="center">

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)](https://github.com/toxicwind/kappa-code/blob/main/LICENSE)
[![Version](https://img.shields.io/badge/engine-7.8.10-informational?style=for-the-badge)](kappa-code/package.json)
[![Fork](https://img.shields.io/badge/fork-toxicwind%2Fkappa-7c6cff?style=for-the-badge)](https://github.com/toxicwind/kappa)
[![Engine](https://img.shields.io/badge/engine-toxicwind%2Fkappa--code-4cc2ff?style=for-the-badge)](https://github.com/toxicwind/kappa-code)

</div>

---

## The kappa monorepo — one checkout, three submodules, flail-gated engine

<p align="center">
  <a href="docs/">Explore the docs »</a> ·
  <a href="https://github.com/toxicwind/kappa/issues/new?labels=bug">Report Bug</a> ·
  <a href="https://github.com/toxicwind/kappa/issues/new?labels=enhancement">Request Feature</a>
</p>

> **Fork banner (docs-audit 2026-12-14, marquee template).** This repo is the
> kappa monorepo home — **not** a standalone clone of the engine repo:
>
> | Fact | Value |
> | --- | --- |
> | This repo (`origin`, branch `main`) | https://github.com/toxicwind/kappa.git |
> | Engine submodule `kappa-code/` | https://github.com/toxicwind/kappa-code.git (`@kappacode/kappa` 7.8.10) |
> | CLI mirror submodule `kappa-cli/` | https://github.com/toxicwind/kappa-cli.git |
> | Shell submodule `kappa-ble/` | https://github.com/toxicwind/kappa-ble.git |
> | Upstream | https://github.com/Kilo-Org/kilocode.git (`upstream` remote; `kilo` remote = toxicwind/kilo) |
> | Canonical home | pens `~/pens/olympus/product/kappa` (Windows: `P:/olympus/product/kappa`) |
> | Doctrine | [`kappa-code/AGENTS.md`](kappa-code/AGENTS.md) · [`kappa-cli/AGENTS.md`](kappa-cli/AGENTS.md) (no root `AGENTS.md`) |
>
> **Build/run HERE (probed 2026-12-14):**
>
> ```bash
> git submodule update --init
> cd kappa-code && bun install && cd ..
> bun bin/kappa                  # monorepo wrapper → kappa-code/packages/cli/src/index.ts
> # engine dev/build (from kappa-code/):
> #   bun run dev                # KAPPA_CLIENT=cli bun run --cwd packages/cli --conditions=node src/index.ts
> #   bun run build              # bash bin/kmake build
> #   bun run make:nativelink    # mise :25148 remote-cache build
> ```
>
> **Dated corrections to the body below:** (1) Quick start says "clone
> kappa-code" as a separate repo — here the engine is the `kappa-code/`
> submodule; use the commands above. (2) Root `package.json` `dev`/`build`
> scripts reference a missing root `src/index.ts` (probed absent 2026-12-14)
> and its `bin` points at `./bin/kappa.ts` (actual file: `bin/kappa`) — both
> stale; the wrapper + `kappa-code/` scripts are authoritative. (3) Body
> links to `toxicwind/kappa-code|kappa-cli|kappa-ble` remain valid as the
> submodule remotes, but the canonical checkout is this monorepo.

## Features

- **Flail gate** — framing-aware endpoint discovery, narration guard, semantic brake, reasoning replay ledger (full detail in body below).
- **Browser-fingerprint transport** — Chrome-aligned headers past `403 1010` provider walls.
- **Task-result contract** — never-empty subagent results; reasoning-starved completions surface resumable diagnostics.
- **Monorepo wrapper** — `bin/kappa` boots the engine submodule directly; secrets via OS keyring (`@kappacode/secretsmith`), never config.

## Getting Started

### Prerequisites

- Bun (engine pins `bun@1.4.2` in `kappa-code/package.json`)
- Git submodules initialized (`git submodule update --init`)

### Install

```bash
git clone https://github.com/toxicwind/kappa.git && cd kappa
git submodule update --init
cd kappa-code && bun install && cd ..
bun bin/kappa
```

## Usage

```bash
bun bin/kappa                      # TUI via monorepo wrapper
bun run --cwd kappa-code dev       # engine dev entry (packages/cli)
```

See [`docs/kappa-model-settings.md`](docs/kappa-model-settings.md) and the body below for provider/fingerprint config.

## Built With

- [Bun](https://bun.sh) — runtime + workspaces (engine `bun@1.4.2`)
- [TypeScript](https://www.typescriptlang.org) · [Turbo](https://turbo.build) · [Biome](https://biomejs.dev) (root lint)

## Roadmap

- [x] Monorepo assembled: engine + CLI mirror + ble.sh as submodules (`dcaa12cbec`, 2026-12-14)
- [ ] Ongoing: absorb Kilo-Org upstream via `upstream` remote; keep kappa deltas in `kappacode/`-named paths

See the [open issues](https://github.com/toxicwind/kappa/issues) for full roadmap and proposed features.

## Contributing

Edits to shared upstream files carry `kappacode_change` markers; kappa-specific code lives in `kappacode/`-named paths. See [`kappa-code/AGENTS.md`](kappa-code/AGENTS.md). Never commit secrets — keys use `{env:…}` or the keyring.

## License

Distributed under the MIT License (engine repo). See [LICENSE](https://github.com/toxicwind/kappa-code/blob/main/LICENSE) for more information.

## Contact & Acknowledgments

Maintainer: @toxicwind — open a [discussion](https://github.com/toxicwind/kappa/issues).

Borrowed from / inspired by:

- Kilo-Org/kilocode — upstream (fork of anomalyco/opencode)
- anomalyco/opencode — upstream of upstream

---

> Don't forget to give the project a star! ⭐ Thanks again!

---

<!-- Fork README body preserved below (2026-12-14 audit). Fork corrections are dated in the banner above. -->

<div align="center">

<img src="docs/hero.webp" alt="kappa — the open source AI coding agent" width="100%"/>

[![License: MIT](https://img.shields.io/badge/license-MIT-green?style=for-the-badge)](#license)
[![Bun](https://img.shields.io/badge/bun-latest-blue?style=for-the-badge)](https://bun.sh)
[![TypeScript](https://img.shields.io/badge/typescript-latest-blue?style=for-the-badge)](https://typescriptlang.org)
[![Engine](https://img.shields.io/badge/engine-kappa--code-7c6cff?style=for-the-badge)](https://github.com/toxicwind/kappa-code)
[![Models](https://img.shields.io/badge/models-500%2B-4cc2ff?style=for-the-badge)](https://github.com/toxicwind/kappa-code)

</div>

# kappa (κ)

**The open source AI coding agent that meets you everywhere — VS Code, JetBrains, and the terminal — with model resilience the big forks don't have.**

Kappa is a fork of [Kilo Code](https://github.com/Kilo-Org/kilocode) (itself a
fork of [opencode](https://github.com/anomalyco/opencode)), rebuilt as a clean
Bun-workspaces monorepo. What it adds is a simple idea the upstream refuses to
ship: **never trust what a provider claims — measure what the endpoint actually
does.**

> | Repo                                                      | What it is                                                             |
> | --------------------------------------------------------- | ---------------------------------------------------------------------- |
> | **[kappa-code](https://github.com/toxicwind/kappa-code)** | The engine: CLI/TUI runtime, editor extensions, gateway, build tooling |
> | **[kappa-cli](https://github.com/toxicwind/kappa-cli)**   | CLI tooling mirror, pinned                                             |
> | **[kappa-ble](https://github.com/toxicwind/kappa-ble)**   | ble.sh shell integration                                               |
>
> This repo is the monorepo home: subprojects, feature docs, and the build of the main `kappa` binary.

## Why you should care

- **500+ models, any provider** — OpenAI-compatible, NVIDIA NIM, OpenRouter, Google, local llama.cpp; model routing and auth in one gateway.
- **Works behind Cloudflare** — a browser-fingerprint HTTP transport forwards with Chrome-aligned headers, reaching providers that 403 default library user agents (`403 1010`).
- **Doesn't flail** — the Flail Gate detects tool-call loops, narration-instead-of-action, and reasoning re-derivation at runtime, and brakes out of them — for _any_ model, not just the ones with vendor promises.
- **First-class everywhere** — VS Code extension, JetBrains plugin, terminal TUI, and a ble.sh prompt unit, all driven by one runtime.
- **Secrets never in config** — provider keys load from the OS keyring (`@kappacode/secretsmith`).

## The flail gate — the headline feature

Agents fail quietly: the same tool call repeated, "on it, running that now…"
with zero tool calls, the same reasoning re-derived for six turns. The flail
gate makes that observable and stoppable, model-agnostic:

- **Framing-aware discovery** — probes `GET /v1/models` and classifies the response `Buffered | SseCorrupted | Sse | Absent` before trusting the catalog; an SSE stream on a JSON endpoint is corruption, not discovery.
- **Run-scoped narration guard** — action-promise keywords + zero tool calls across a run ⇒ violation, WARN → CRITICAL, cleared on success.
- **Semantic brake** — five detectors (semantic, action-promise, n-gram, edit distance, compression) watch the reasoning channel _and_ tool-call JSON; on repetition, force an orthogonal restart and re-rank toward cold tools.
- **Reasoning replay ledger** — persists `reasoning_content` when the endpoint honors it and re-injects a compacted `{turn, claim, evidence, next}` ledger across turns.

Config: `~/.config/kappa/flail-gate/gate.json` · probe ledger:
`~/.config/kappa/flail-gate/notebook.json` · doctrine:
[`RACE-GATE.md`](https://github.com/toxicwind/kappa-code/blob/main/RACE-GATE.md) (RG-1…RG-7) ·
sample probe report: [`FLAIL-REPORT.md`](FLAIL-REPORT.md)

## Architecture

```mermaid
flowchart TB
    subgraph surfaces["🖥️ Surfaces"]
        VSC["📝 VS Code\n@kappacode/vscode"]
        JB["🎨 JetBrains\n@kappacode/jetbrains"]
        CLI["⌨️ CLI / TUI\n@kappacode/cli"]
    end
    subgraph runtime["⚙️ Runtime"]
        CORE["@kappacode/core\nproviders · plugins · config\nsessions · models · MCP"]
        GATE["@kappacode/kappa-gateway\nmodel routing · provider auth"]
    end
    VSC --> CORE
    JB --> CORE
    CLI --> CORE
    CORE --> GATE
```

## Quick start

```bash
# clone the engine and build the binary
git clone https://github.com/toxicwind/kappa-code.git && cd kappa-code
bun install
KAPPA_SKIP_BUNDLED_BWRAP=1 bun run --cwd packages/cli script/build.ts --single --skip-install

# run it
./packages/cli/dist/@kappacode/cli-linux-x64/bin/kappa
```

Or point an existing provider at the fingerprint transport:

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

## Implementation map

All links into [kappa-code](https://github.com/toxicwind/kappa-code):

**Browser-fingerprint transport**
[`options.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/llm/src/schema/options.ts) (`HttpOptions.fingerprint`) →
[`http.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/llm/src/route/transport/http.ts) (`x-kappa-fingerprint` tag) →
[`executor.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/llm/src/route/executor.ts) (Chrome-header injection) ·
tests: [`executor.test.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/llm/test/executor.test.ts)

**Flail gate**
[`flail-gate.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/cli/src/kappacode/flail-gate.ts) (orchestrator) ·
[`run-loop.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/cli/src/session/run-loop.ts) (run loop) ·
[`gate.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/core/src/config/gate.ts) + [`narration-guard.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/core/src/narration-guard.ts) ·
[`kappa_anti_flail.sh`](https://github.com/toxicwind/kappa-code/blob/main/scripts/kappa_anti_flail.sh) / [`kappa_sse_recon.sh`](https://github.com/toxicwind/kappa-code/blob/main/scripts/kappa_sse_recon.sh) (probe CLIs) ·
16 [`anomaly-*.test.ts`](https://github.com/toxicwind/kappa-code/tree/main/packages/llm/test) capability-contract tests

**Task-result contract (never-empty)**
[`task-result.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/cli/src/kappacode/tool/task-result.ts) (walk-back extraction + fail-loud resumable diagnostic) →
[`task.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/cli/src/tool/task.ts) (task tool boundary) ·
tests: [`task-result.test.ts`](https://github.com/toxicwind/kappa-code/blob/main/packages/cli/test/kappacode/tool/task-result.test.ts) —
a subagent that completes without text (reasoning-budget starvation) surfaces a
resumable `task_id` diagnostic instead of a blind empty `<task_result>`.

**KHSR speculative race (kairos)**
[`kairos`](https://github.com/toxicwind/kairos) — `kairos run --max-time 10 --deadline 90 <cmd>`:
breach detaches the original (never kills), hephaistos races a cheaper-verified
faster candidate, first-to-correct wins, ledger learns `no-speculate` shapes.
Doctrine + papers: [`pens/wtf/docs/khsr-speculative-race.md`](https://github.com/toxicwind/wtf/blob/main/docs/khsr-speculative-race.md)

## Contributing

- Edits touching shared upstream (Kilo/opencode) files carry `kappacode_change`
  markers; kappa-specific code lives in `kappacode/`-named paths to keep upstream
  merges clean. See [`kappa-code/AGENTS.md`](https://github.com/toxicwind/kappa-code/blob/main/AGENTS.md).
- Never commit secrets — provider keys use `{env:…}` options or the keyring.

## License

MIT — see the engine repo's [LICENSE](https://github.com/toxicwind/kappa-code/blob/main/LICENSE).

## Security

Provider keys are read from the OS keyring at runtime and never written to
config or logs. If you find a secret-handling or prompt-injection issue, open a
security advisory on the [kappa-code repo](https://github.com/toxicwind/kappa-code/security/advisories).
