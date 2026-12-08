# TARGET — monokappa

> One product, one config, one binary. This file states where the work is
> **at** right now, where it **wants** to be, and what sits between.

## 1. The intent (monokappa)

From [`scripts/monokappa-build.ts`](scripts/monokappa-build.ts):

> **monokappa — unified build for the kappa monorepo.**
> Single command that builds everything:
> 1. All TypeScript packages via Bun (workspace build)
> 2. The kappa CLI binary (compiled single binary for host platform)

So the intent is: **one repository, one build, one binary, one config** — kappa
is the product; tau and kilo are inputs, not destinations.

## 2. Where we are AT

| Thing | Path | State |
| --- | --- | --- |
| This session's worktree | `products/tau/.build-worktrees/monotau-port` | branch `port/monotau-merge` — the tau port, **not** kappa |
| Reflex product | `products/reflex/` | shims + graders + pseudoembedding, green (`reflex doctor: holds`) |
| Kilo config edited | `~/.config/kilo/kilo.jsonc` | **v1** kilo-bin 7.8.18; V1 `permission` object; `tool_output` 50k/2MB |
| Kappa outer folder | `product/kappa/` | wrapper: `scripts/`, `docs/`, a **stub** `package.json` + `bin/kappa` importing `../src/main.ts` — `src/` is **empty**, dep `@kappacode/cli-linux-x64` is **404 on npm** → `kappa` does not run |
| Kappa real code | `product/kappa/kappa-code/` | the monorepo: `kappa` 0.1.0, `@kappacode/cli` **7.8.10**, branch `main`, remotes `origin=toxicwind/kappa-engine`, `kilo=Kilo-Org/kilo-cli`, `upstream=sst/opencode` |
| Kappa lineage | `kappa-code/packages/cli/src/config/v2-compat.ts` | **v1 code with a v2 compatibility layer** — it *reads* V2 config, it is not the V2 host |
| Kappa config | `~/.config/kappa/kappa.jsonc` | V1 `permission`; bash rules **deny** `\|`, `head`, `tail`, `grep`, `sed`, `awk`, `cut`, `xargs`, `find`, `pgrep` — the reflex treated as a crime instead of a shim target |
| V2 binary available | `/tmp/kilo/v2/kilo` (v7.8.43 prerelease) | **accepts V2 `permissions`/`policies`** (verified rc=0); v2 GA is 8.0.0, not released |

The confusion, named: three "kilo" configs exist (`~/.config/kilo` for the v1
CLI, `~/.config/kappa` for kappa, `products/tau/.kilo` for tau), and the folder
we are standing in is tau's, while the product we want is kappa's.

## 3. Where we WANT to be

1. **One product**: the whole monorepo — engine (`kappa-code`) *and* the clients
   (`kappa-vscode`, `kappa-jetbrains`, `kappa-console`, `kappa-docs`,
   `kappa-web-ui`, `tui`) — with `kappa-vscode` carried over from `kilo-vscode`.
   tau and kilo are upstreams.
2. **One version line**: kappa on the **v2** host (V2 `permissions` + `policies`
   + `tool_output`), not v1-with-compat.
3. **One config**: `~/.config/kappa/kappa.jsonc` carries the Reflex contract —
   no bash-deny hack, shims do the work.
4. **One entry point**: `kappa` runs (the outer stub is deleted or made a
   launcher over `kappa-code`'s CLI).
5. **Enforcement, not instruction**: pseudoembedding force-loaded, `whereami`
   printed at start, `reflex doctor` the gate.

## 4. The gap

| # | Gap | Move |
| --- | --- | --- |
| 1 | kappa is v1-lineage (`v2-compat.ts`) | rebase `kappa-code` onto the v2 host (`kilo` remote `main`, 7.8.43+), keep the `@kappacode` rename |
| 2 | outer `product/kappa` is a broken stub | delete `bin/kappa` + stub `package.json`, or make `bin/kappa` exec `kappa-code`'s CLI |
| 3 | kappa config denies the reflex commands | replace denies with `bash: allow` + Reflex shims on PATH |
| 4 | no `tool_output` in kappa config | add 50 000 lines / 2 MB |
| 5 | pseudoembedding not loaded | add to `instructions` (absolute path) |
| 6 | three configs, one product | `~/.config/kilo` becomes legacy; kappa is the only live config |
| 7 | no gate | `reflex doctor` + `whereami` on start |

## 5. Port checklist (the kilo changes, into kappa)

| Change | Kilo value | Kappa destination |
| --- | --- | --- |
| V1→V2 permissions | `permissions` (V2 build only) | `~/.config/kappa/kappa.jsonc` → `permissions` + `policies` once on v2 |
| edit denied | `permission.edit = "deny"` | same, plus hashline edit tools |
| auto-approve killed | `policies: experimental.permission.save deny` | same |
| tool output raised | `tool_output.max_lines 50000`, `max_bytes 2000000` | same |
| pseudoembedding | `instructions += …/reflex/docs/pseudoembedding.md` | same |
| shims | `~/.local/bin/{grep,head,tail,find}` + `lib/reflex.sh` | already global — kappa inherits |
| context | `whereami` printed by the `kilo` wrapper | kappa entry point prints it |

## 6. Verify

```sh
kappa --version                      # must run (today: module-not-found)
reflex doctor                        # must print "holds"
cd kappa-code && bun run typecheck   # must pass
grep -c '"permissions"' ~/.config/kappa/kappa.jsonc   # 1 once on v2
```

## 7. Provenance

- monokappa intent: [`scripts/monokappa-build.ts`](scripts/monokappa-build.ts)
- kappa lineage: `kappa-code` remotes (`origin`, `kilo`, `upstream`)
- v2 acceptance: Kilo-Org/kilocode#16773 (v2 GA migration, v1 fail-closed on V2 permissions), v7.8.43 prerelease verified locally
- reflex: [`products/reflex/docs/composition.md`](../../products/reflex/docs/composition.md)
## 8. monotau vs monokappa (state check)

`monotau` is the same shape as `monokappa` — a unified build for the tau
monorepo ([`product/tau/scripts/monotau-build.ts`](../tau/scripts/monotau-build.ts)):

> 1. tau_natives native addon via Bazel (release) 2. all Rust crates via Cargo
> (release) 3. all TypeScript packages via Bun 4. install the addon

| | tau (monotau) | kappa (monokappa) |
| --- | --- | --- |
| Code | real monorepo, `tau-workspace`, `@tau/tau-cli` | `kappa-code`: `kappa` 0.1.0, `@kappacode/cli` 7.8.10 |
| Build | natives + Rust + TS, one command | TS packages + CLI binary (outer folder is a stub) |
| Lineage | kilo fork, **no v2 layer** | kilo fork **+ `v2-compat.ts`** |
| State | mid-repair on `port/monotau-merge`; tau-shell/tau-vcs/tau-builtins repaired to 0 errors | outer `bin/kappa` broken (empty `src/`, 404 dep) |
| Closer to our goals | **yes** — real code, real build, real CLI | no — v2-compat is a reader, not the host |

Verdict: **monotau is in the better state**, but "better" is not "correct":
neither product is on the v2 host. tau is the one worth carrying forward; kappa's
`v2-compat.ts` is the piece to port onto it, not the other way round.

## 9. The monokappa flaw (corrected)

`kappa-code` is **not** the product. The product is the monorepo, clients
included. The flaw is that monokappa builds none of them:

| Built by `monokappa-build.ts` | Not built (the flaw) |
| --- | --- |
| TS packages (Bun workspace) | `kappa-vscode` → **no VSIX** (this *was* `kilo-vscode`) |
| CLI single binary | `kappa-jetbrains` → no plugin |
| — | `kappa-console`, `kappa-docs`, `kappa-web-ui`, `tui` → no client artifacts |

And there are **two kappa codebases**, not one:

| Tree | Package | Version | Clients |
| --- | --- | --- | --- |
| `kappa-code/` | `@kappacode/cli` | 7.8.10 | **renamed**: `kappa-vscode`, `kappa-jetbrains`, … |
| `kappa-cli/` | `@kappacode/kappa` | 1.0.25 | **unrenamed**: `packages/kilo-vscode`, `sdks/vscode` |
| `product/kappa/` (outer) | `kappa` (stub) | 0.1.0 | none — `src/` empty, dep 404 |

So "one product" fails three ways: two engine trees at different versions, one
outer stub, and a build that stops at the engine. The fix is a monokappa that
builds **engine + every client** from **one** tree, with `kilo-vscode` renamed to
`kappa-vscode` in the surviving tree and the other tree retired.
