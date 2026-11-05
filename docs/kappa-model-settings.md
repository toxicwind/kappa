# Kappa model-specific settings

> Catalog of every kappa model setting, its source, and its resolved value.
> Companion doc: `pens/olympus/products/tau/docs/tau-model-settings.md` (tau's
> mirror — **BE TAU-AWARE AND KAPPA-AWARE**: a change in only one agent is half
> a change; keep both in sync).
>
> **Kappa's model identity chain** (anomaly #3): the model that executes is NOT
> the CLI tag. It resolves through: provider catalog (`kappa-models.json`,
> pinax-generated) → `kappa.jsonc` provider config → config `model` field →
> recent-model storage → agent frontmatter `model` → parent message model.
> The roster's resolved model is ground truth.
>
> **Declared ≠ Observed** (anomaly #2): never trust a catalog field as
> behavioral fact. Verify with a live probe before relying on it.

## 1. The resolution chain (how a model is chosen)

```
provider catalog (kappa-models.json, pinax-generated from mimetite src/data.ts)
  → kappa.jsonc provider config (freeinference / freeinference-direct / nvidia)
  → config top-level `model` field (if set)
  → recent model (~/.local/share/kappa/storage/model.json)
  → first provider's first model (sorted by priority)
  → task subagent: agent frontmatter `model` → parent message model
```

Resolution code: `packages/opencode/src/provider/provider.ts`
(`Provider.defaultModel()`, `Provider.parseModel()`). Task subagent model
selection: `packages/opencode/src/tool/task.ts` (`agent.model ?? parent model`).

## 2. Provider config (kappa.jsonc)

Source: `~/.config/kappa/kappa.jsonc` — the SSOT, symlinked to
`pens/olympus/ssot/kappa`. (The `~/.kappa/kappa.jsonc` home fallback is
superseded; edit the SSOT only.)

Three providers, all via the Vercel AI SDK (`@ai-sdk/openai-compatible`):

### freeinference (chat/tools — via rhodochrosite :25193)

- `baseURL: http://127.0.0.1:25193/v1`, `apiKey: {file:/home/toxic/.tau/router.key}`
- The estate PRIMARY entrypoint rhodochrosite (keyed lanes, 429 rotation,
  per-model strikes).
- Models:
  | Key | Wire id | Capabilities | Limits |
  |---|---|---|---|
  | `qwen3.6-35b` | `qwen3.6-35b` | tool_call, reasoning | ctx 262144, out 8192 |
  | `qwen3.6-35b-vision` | `qwen3.6-35b` | attachment, input text/image/video | ctx 262144, out 8192 |
  | `qwen3.6-35b-structured` | `qwen3.6-35b` | tool_call, reasoning, json_object | ctx 262144, out 8192 |
  | `deepseek-v4-flash` | `deepseek-v4-flash` | — | ctx 1000000, out 8192 |
  | `glm-5.3-flash` | `glm-5.3-flash` | — | ctx 1000000, out 8192 |
  | `minimax-m3` | `minimax-m3` | — | ctx 1000000, out 8192 |
  | `diffusiongemma` | `diffusiongemma` | — | ctx 262144, out 8192 |

### freeinference-direct (embeddings — direct lane)

- `baseURL: https://freeinference.org/v1`, `apiKey: {file:/home/toxic/.tau/freeinference.key}`
- bge-m3 embeddings keep the DIRECT lane (the router does not proxy embeddings).
- Models: `bge-m3` (ctx 8192, out 1, temperature 0).

### nvidia (NIM — via rhodochrosite :25193)

- `baseURL: http://127.0.0.1:25193/v1`, `apiKey: {file:/home/toxic/.tau/router.key}`
- Models (nvidia-prefixed wire ids): `nemotron-3.5-lightning`,
  `nemotron-3-super`, `nemotron-3-ultra`, `nemotron-3-nano-omni`, `glm-5.3`,
  `gpt-oss-20b`.

## 3. Config `model` field

Source: `kappa.jsonc` top-level `model` (NOT currently set). If set, it wins
over everything (`Provider.defaultModel()` checks `cfg.model` first). Format:
`providerID/modelID` (parsed by `Provider.parseModel`).

## 4. Recent-model storage

Source: `~/.local/share/kappa/storage/model.json` (`{ recent: [{providerID,
modelID}] }`). `defaultModel()` walks the recent list and returns the first
entry whose provider+model still exists. Empty/absent → falls through to the
first provider.

## 5. Agent frontmatter `model`

Source: agent `.md` frontmatter (e.g. `~/.config/kappa/agent/explore.md`,
`general.md`). A `model:` field in frontmatter pins that agent's model. The
current `explore`/`general` agents have NO `model` field — task subagents
inherit the parent session's message model (`tool/task.ts`:
`agent.model ?? { modelID: msg.info.modelID, providerID: msg.info.providerID }`).

## 6. Model catalog (kappa-models.json)

Source: `~/.config/kappa/kappa-models.json` — **pinax-generated** from mimetite
`pens/geode/products/mimetite/src/data.ts`, contract `estate-pinax/kappa-catalog/v1`.
DO NOT EDIT BY HAND. Contains `deadIds` (models to exclude), `aliases` (short
names → provider/model pairs), `seeds`, and the provider list.

## 7. Embeddings

- `bge-m3` via the `freeinference-direct` provider (direct lane, not proxied).
- Used for code indexing / semantic search (`indexing.enabled: true` in kappa.jsonc).

## 8. Live-verified caveats (2026-11-05)

- `deepseek-v4-flash` advertises image input (`input_modalities`) but **400s on
  vision requests** — do not route vision through it.
- `nvidia/nemotron-3.5-lightning-30b-a3b` is **text-only** on the NVIDIA
  endpoint (400 "multimodal processing not enabled") — not a vision fallback.
  Use `nvidia/nemotron-3.5-super-vl-120b-a12b` for NVIDIA vision (content-safety
  gated). Note: kappa's nvidia provider lists `nemotron-3.5-lightning` — it
  will NOT handle image attachments.
- The three qwen attempts in rhodochrosite are suspect (architect 2026-11-05) —
  treat the rhodochrosite qwen provider config as unverified until live-tested.
  Kappa's freeinference provider routes through rhodochrosite :25193, so this
  caveat applies to kappa's qwen lane too.