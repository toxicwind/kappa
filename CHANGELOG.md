# Changelog

Auto-backfilled from git history 2026-11-02 (real commits only).

## 2026-11-05
- fix(kappa-code): task tool results are never empty — walk-back extraction over recent messages + fail-loud resumable diagnostic (subagent reasoning-budget starvation surfaced instead of a blind empty <task_result>)
- feat(kappa ssot): subagent defs (general/explore) with full code grants (bash/edit/lsp) + hard non-empty-report contract
- feat(forge): githubCodeSearch/githubRepoSearch blackbird-first via thresher gateway (REST = degraded fallback, blackbird-forward doctrine)
- feat(forge hf): todo-enrich.ts — bge-m3 touches xref for every fleet todo + ambient-env key fix
- feat(kairos): KHSR speculative race Cycles 1-6 — max-time/deadline flags, Tier 1 detach (never kill), Tier 2 race+cheap-verify, viability gate, Tier 3 arbitrate first-to-correct, Tier 4 ledger no-speculate, run-fast renamed kairos canonical (187 tests green)

## 2026-10-30
- docs: session mirror updates (agents doctrine + race-run script) (c4181ef)
- feat(extensions): hephaistos-commands plugin — live hephaistos command catalog + pretask gate for kappa (mirro (d9fca5e)
- chore: kappa-cli pointer (a4003e2)
- chore(eidos): apply bun-scaffold bunfig + infra drop-in env (qdrant/hindsight/kafka/redis) — eidos is the pare (42ab453)

## 2026-10-27
- fix(kappa): update .gitmodules URLs for kappa-cli rename and kappa-ble ssh->https (c0bdf0a)
- chore: kappa-code pointer -> 4a1de92579 (stash fold: kmake pane-index fix) (b023b5d)
- chore: retire stale COMMIT_MESSAGE artifact, fix moon.yml name, sync submodule pointers (3404d62)
- docs: hero + submodule pointer after readme rebuild (8614f5e)
- docs: rebuild README from scratch as the monorepo flagship (57e77ee)
- docs: make README self-contained, no estate context required (7cf5416)
- docs: user-facing flail-gate docs with GitHub deep links (6bbb74e)
- chore(kappa): sync kappa-code pointer (3fcfe7d)
- chore(kappa): sync kappa-code pointer (f7da4bc)
- chore(kappa): bump kappa-code (Effect 4.0.6 NetAddress fix — kappa serve was unstartable) + kappa-cli pointer (10420ad)
- chore(kappa): bump kappa-code for the Effect 4.0.6 NetAddress fix (kappa serve was unstartable) (e1f9f29)

## 2026-10-26
- feat: first-class submodules — kappa-code/kappa-cli/kappa-ble registered in .gitmodules; hook-synced (post-mer (f4c5010)
- docs: fix post-reorg subproject paths + retitle (wrapper stays coordinator; engine at kappa-code/, CLI at kapp (b179235)

## 2026-10-25
- docs(kappa): correct deploy target to ~/.local/bin/kappa (bin contract) (89376e0)
- docs(kappa): document Flail Gate fork feature + freeinference framing probe notebook (bd0839d)

## 2026-10-24
- feat(gate): framing-aware discovery + run-scoped narration guard + semantic brake + anti-flail runtime (d7b0508)
- feat(gate): framing-aware discovery + run-scoped narration guard + semantic brake + anti-flail runtime (18a16bf)

## 2026-10-22
- feat(kappa): add first-class kappa-context and kappa-compact extensions in olympus/products/kappa (53a565e)
- gitignore: de-submoduled kappa-cli/kappa-ble/kappa-code are standalone peer clones (41ea812)
- de-submodule: unlink kappa-cli/kappa-ble/kappa-code gitlinks, keep standalone clones; remove dead .gitmodules (543fd08)

## 2026-10-20
- fix: kilo.ai identity cleanup — own kilo->kappa, revert kappa.ai bug to kilo.ai (ad654ec)

## 2026-10-19
- Merge commit 'de77f4a' (4833c0f)
- docs: update paths from kilo to kappa in AGENTS.md and README.md (de77f4a)

## 2026-10-16
- moon: project scaffold (0139ca4)
- fix(gitmodules): kappa-code -> toxicwind/kappa-code.git (PUBLIC new home) (5b18c34)
- submodule(kappa-code): bump — no-build hotfix (serial typecheck-serial.ts dodges turbo SIGSEGV), push unblocke (e8ee615)
- docs(AGENTS): R-101 refines estate, R-103 remove absolute path + file:// ref, R-501 LF (c74115c)
- submodule(kappa-code): bump AGENTS kappa-vscode fix (63e5c0f)
- docs(AGENTS): kappa rename + kairos guard + vibe meta-todo; remove dead BUN_BUILD_REMOTE_CACHE (add3dc4)
- submodule: update kappa-code mise.toml and .gitignore (fbc0827)
- submodule: update kappa-cli and kappa-ble renames (d13c752)
- submodule: update kappa-code (6236 files renamed kilo→kappa, new monorepo packages) (edb1816)
- rename: kilo -> kappa across all subprojects and monorepo packages (55d1bc3)
- fix: strip -- delimiter from run-fast, replace dead nativelink with forge, add run-fast shim (5e0e779)
- monorepo: record kilo-ble AGENTS + kilo-code docs commits (5bd92a9)
- monorepo: add kilo-ble subproject (Kilo x ble.sh first-class integration) (748e801)
