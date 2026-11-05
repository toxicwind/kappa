#!/usr/bin/env bun
// apply-kilo-compat.ts — auto-apply the Kilo/OpenCode 3-way backwards-compat
// shim to kappa source. Kappa is a derivative of OpenCode/Kilo. Every
// `KAPPA_*` / `KILO_*` / `OPENCODE_*` env read and exported constant should
// resolve under any of the three names so a Kilo/OpenCode-configured
// environment (or a downstream consumer importing the upstream names) keeps
// working without re-exporting. KAPPA_* wins when multiple are set (kappa's
// own names are canonical).
//
// Usage:
//   bun scripts/apply-kilo-compat.ts [--dry-run] [--dir <root>] [--env] [--constants]
//
// Passes:
//   --env        (default) rewrite `KAPPA_*` env reads to route through the
//                kiloEnv/kiloTruthy/kiloFalsy/kiloNumber shim in flag.ts.
//   --constants  scan exported constants carrying a KAPPA_/KILO_/OPENCODE_
//                prefix and emit the missing alias exports (3-way).
//
// Idempotent: re-running on an already-converted tree is a no-op.

import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs"
import { join } from "node:path"

const args = process.argv.slice(2)
const dryRun = args.includes("--dry-run")
const doEnv = args.includes("--env") || !args.includes("--constants")
const doConstants = args.includes("--constants")
const dirIdx = args.indexOf("--dir")
const ROOT = dirIdx >= 0 ? args[dirIdx + 1] : "/home/toxic/pens/olympus/products/kappa/kappa-code"

if (!dryRun) {
  console.log(`apply-kilo-compat: 3-way shim under ${ROOT} (env=${doEnv}, constants=${doConstants})`)
} else {
  console.log(`apply-kilo-compat: DRY RUN under ${ROOT} (env=${doEnv}, constants=${doConstants})`)
}

// Regexes that match the four read shapes. Group 1 = the KAPPA_* name.
const PATTERNS: Array<{ re: RegExp; rewrite: (name: string) => string }> = [
  {
    // truthy("KAPPA_X") -> kiloTruthy("X")
    re: /truthy\("KAPPA_([A-Z0-9_]+)"\)/g,
    rewrite: (n) => `kiloTruthy("${n}")`,
  },
  {
    // falsy("KAPPA_X") -> kiloFalsy("X")
    re: /falsy\("KAPPA_([A-Z0-9_]+)"\)/g,
    rewrite: (n) => `kiloFalsy("${n}")`,
  },
  {
    // number("KAPPA_X") -> kiloNumber("X")
    re: /number\("KAPPA_([A-Z0-9_]+)"\)/g,
    rewrite: (n) => `kiloNumber("${n}")`,
  },
  {
    // process.env["KAPPA_X"] -> kiloEnv("X")
    re: /process\.env\["KAPPA_([A-Z0-9_]+)"\]/g,
    rewrite: (n) => `kiloEnv("${n}")`,
  },
  {
    // enabledByExperimental("KAPPA_X") -> enabledByExperimental("X")
    re: /enabledByExperimental\("KAPPA_([A-Z0-9_]+)"\)/g,
    rewrite: (n) => `enabledByExperimental("${n}")`,
  },
]

const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "bin", ".artifacts", ".worktrees"])

function walk(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue
    const full = join(dir, entry)
    let st: ReturnType<typeof statSync>
    try {
      st = statSync(full)
    } catch {
      continue
    }
    if (st.isDirectory()) {
      out.push(...walk(full))
    } else if (full.endsWith(".ts") || full.endsWith(".tsx")) {
      out.push(full)
    }
  }
  return out
}

let filesChanged = 0
let editsApplied = 0

// ---- pass 1: env reads ----
if (doEnv) {
  for (const file of walk(ROOT)) {
    let src = readFileSync(file, "utf8")
    let changed = false
    for (const { re, rewrite } of PATTERNS) {
      src = src.replace(re, (_, name: string) => {
        changed = true
        editsApplied++
        return rewrite(name)
      })
    }
    if (!changed) continue
    filesChanged++
    if (dryRun) {
      console.log(`  [dry-run] ${file}`)
    } else {
      writeFileSync(file, src)
      console.log(`  rewrote ${file}`)
    }
  }
}

// ---- pass 2: exported-constant 3-way aliases ----
// Two sub-cases:
//  (a) value constants: `export const X_KAPPA_Y = <value>` where <value> is not
//      the constant's own name. Emit `X_KILO_Y` and `X_OPENCODE_Y` aliases so a
//      downstream consumer importing either upstream name keeps resolving.
//  (b) env-key constants: `export const X_KAPPA_Y = "X_KAPPA_Y"` where the
//      value IS the constant's own name (it names an env var). These are used
//      as `process.env[KAPPA_RUN_ID]`; aliasing the value is wrong because the
//      env var name itself must resolve 3-way. Convert them to a 3-way
//      resolving form: `export const X_KAPPA_Y = () => kiloEnv("Y") ?? "X_KAPPA_Y"`
//      (a function returning the resolved env var name, kappa-canonical default).
if (doConstants) {
  const NAMES = ["KAPPA", "KILO", "OPENCODE"]
  for (const file of walk(ROOT)) {
    let src = readFileSync(file, "utf8")
    // find `export const <NAME>_<REST> = <value>;` single-line
    const exportRe = /export\s+const\s+((?:KAPPA|KILO|OPENCODE)_[A-Z0-9_]+)\s*=\s*("[^"]*"|'[^']*'|[^;\n]+);?/g
    const found: Array<{ canonical: string; rest: string; value: string }> = []
    let m: RegExpExecArray | null
    while ((m = exportRe.exec(src)) !== null) {
      const full = m[1]
      const value = m[2].trim()
      const prefix = NAMES.find((n) => full.startsWith(n + "_"))!
      const rest = full.slice(prefix.length + 1)
      found.push({ canonical: full, rest, value })
    }
    if (found.length === 0) continue
    let changed = false
    for (const { canonical, rest, value } of found) {
      const isEnvKey = value === `"${canonical}"` || value === `'${canonical}'`
      if (isEnvKey) {
        // env-key constant: rewrite to a 3-way-resolving function.
        const fnRe = new RegExp(
          `export\\s+const\\s+${canonical}\\s*=\\s*(?:"[^"]*"|'[^']*');?`,
        )
        const replacement = `export const ${canonical}: () => string = () => kiloEnv(\"${rest}\") ?? \"${canonical}\"`
        if (!fnRe.test(src)) continue
        src = src.replace(fnRe, replacement)
        changed = true
        editsApplied++
        continue
      }
      // value constant: emit missing KILO_/OPENCODE_ aliases.
      for (const n of NAMES) {
        const alias = `${n}_${rest}`
        if (alias === canonical) continue
        const aliasDeclRe = new RegExp(`export\\s+const\\s+${alias}\\s*=`)
        if (aliasDeclRe.test(src)) continue
        const insertAfter = `export const ${canonical}`
        const idx = src.indexOf(insertAfter)
        if (idx < 0) continue
        const lineEnd = src.indexOf("\n", idx)
        const nl = lineEnd >= 0 ? "\n" : ""
        src =
          src.slice(0, lineEnd + 1) +
          `export const ${alias}: typeof ${canonical} = ${canonical}${nl}` +
          src.slice(lineEnd + 1)
        changed = true
        editsApplied++
      }
    }
    if (!changed) continue
    filesChanged++
    if (dryRun) {
      console.log(`  [dry-run][constants] ${file}`)
    } else {
      writeFileSync(file, src)
      console.log(`  [constants] rewrote ${file}`)
    }
  }
}

console.log(`\napply-kilo-compat: ${filesChanged} file(s), ${editsApplied} edit(s)${dryRun ? " (dry run, no writes)" : ""}`)

// The shim helpers must exist in flag.ts for the rewritten code to compile.
const FLAG = join(ROOT, "packages/core/src/flag/flag.ts")
const flagSrc = readFileSync(FLAG, "utf8")
const hasHelpers =
  flagSrc.includes("function kiloEnv") &&
  flagSrc.includes("function kiloTruthy") &&
  flagSrc.includes("function kiloFalsy") &&
  flagSrc.includes("function kiloNumber")
if (!hasHelpers) {
  console.error(
    `\nWARN: kilo shim helpers missing in ${FLAG}. Add kiloEnv/kiloTruthy/kiloFalsy/kiloNumber ` +
      `(see the kappacode_change block) or the rewritten reads will not compile.`,
  )
  process.exit(1)
}

console.log("apply-kilo-compat: kilo shim helpers present in flag.ts ✓")
