#!/usr/bin/env bun
/**
 * Walks the working tree (tracked and untracked alike — tracking state is
 * irrelevant here) for CRLF line endings, skipping .git, node_modules, and
 * vendor. Default mode reports (exit 1 if any CRLF found — wire into check);
 * `--write` rewrites CRLF -> LF in place. Binary files are skipped
 * (extension denylist + NUL sniff). Companion: repo-root `.gitattributes`
 * (`* text=auto eol=lf`) stops git from reintroducing CRLF on checkout;
 * this tool catches what editors and transit (ssh/scp/rsh pipes) smuggle in.
 *
 * Usage:
 *   bun tools/fork/crlf-fix.ts [--check]   # report only (default in check)
 *   bun tools/fork/crlf-fix.ts --write     # rewrite CRLF -> LF
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const REPO = resolve(import.meta.dir, "../..");
const write = process.argv.includes("--write");

const BINARY_EXT = new Set([
	".png",
	".jpg",
	".jpeg",
	".gif",
	".webp",
	".ico",
	".pdf",
	".zip",
	".gz",
	".tgz",
	".bz2",
	".xz",
	".7z",
	".rar",
	".woff",
	".woff2",
	".ttf",
	".otf",
	".eot",
	".mp3",
	".mp4",
	".wav",
	".ogg",
	".bin",
	".exe",
	".dll",
	".so",
	".dylib",
	".node",
	".wasm",
	".dat",
	".db",
	".sqlite",
	// Windows batch files legitimately require CRLF; never rewritten.
	".bat",
	".cmd",
]);

const SKIP_DIRS = new Set([
	".git",
	"node_modules",
	"vendor",
	"dist",
	"target",
	".turbo",
	".worktrees",
	".wt",
	".omp",
	"out",
	"build",
	".next",
	".nuxt",
	"coverage",
	".gradle",
]);

function walk(dir: string, out: string[]): void {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		if (entry.name.startsWith("bazel-")) continue;
		if (entry.isDirectory()) {
			if (!SKIP_DIRS.has(entry.name)) walk(join(dir, entry.name), out);
		} else if (entry.isFile()) {
			out.push(relative(REPO, join(dir, entry.name)));
		}
	}
}

const files: string[] = [];
walk(REPO, files);
let dirty = 0;
for (const rel of files) {
	const ext = rel.slice(rel.lastIndexOf(".")).toLowerCase();
	if (BINARY_EXT.has(ext)) continue;
	const abs = join(REPO, rel);
	let buf: Buffer;
	try {
		buf = readFileSync(abs);
	} catch {
		continue;
	}
	if (buf.includes(0)) continue; // binary sniff
	const text = buf.toString("utf8");
	if (!text.includes("\r\n")) continue;
	dirty++;
	console.log(`CRLF ${rel}`);
	if (write) writeFileSync(abs, text.replace(/\r\n/g, "\n"));
}
console.log(`crlf-fix: ${dirty} file(s) with CRLF${write ? " rewritten" : ""} (${files.length} scanned)`);
process.exit(!write && dirty > 0 ? 1 : 0);
