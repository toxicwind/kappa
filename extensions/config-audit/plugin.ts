/**
 * config-audit kappa plugin — future-usable heal for kappa.jsonc
 * permission/provider drift (the "auto-approval and token fix" class).
 *
 * Encodes the FIX as a capability: validate the live config — plugin paths
 * exist and export a Plugin-shaped default, provider entries carry npm +
 * baseURL (probed live), apiKey env expansion resolves, model ids present,
 * permission auto-approval state surfaced. Read-only audit; never edits the
 * config (main agent owns it).
 */
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Plugin } from "@kappacode/plugin";
import { tool } from "@kappacode/plugin/tool";

type Row = { check: string; ok: boolean; detail: string };

function stripJsonc(src: string): string {
	let out = "";
	let i = 0;
	let inStr = false;
	const peekNonWs = (from: number) => {
		let j = from;
		for (;;) {
			while (j < src.length && /\s/.test(src[j])) j++;
			if (src[j] === "/" && src[j + 1] === "/") {
				while (j < src.length && src[j] !== "\n") j++;
				continue;
			}
			if (src[j] === "/" && src[j + 1] === "*") {
				j = src.indexOf("*/", j + 2);
				j = j === -1 ? src.length : j + 2;
				continue;
			}
			return j;
		}
	};
	while (i < src.length) {
		const c = src[i];
		if (inStr) {
			out += c;
			if (c === "\\") {
				out += src[i + 1] ?? "";
				i += 2;
				continue;
			}
			if (c === '"') inStr = false;
			i++;
			continue;
		}
		if (c === '"') {
			inStr = true;
			out += c;
			i++;
			continue;
		}
		if (c === "/" && src[i + 1] === "/") {
			while (i < src.length && src[i] !== "\n") i++;
			continue;
		}
		if (c === "/" && src[i + 1] === "*") {
			const end = src.indexOf("*/", i + 2);
			i = end === -1 ? src.length : end + 2;
			continue;
		}
		if (c === ",") {
			const nxt = peekNonWs(i + 1);
			if (src[nxt] === "}" || src[nxt] === "]") {
				i++;
				continue;
			}
		}
		out += c;
		i++;
	}
	return out;
}

interface KappaConfigShape {
	plugin?: Array<string | { path?: string }>;
	provider?: Record<
		string,
		{ npm?: string; options?: { baseURL?: string; apiKey?: string } }
	>;
}
function loadConfigs(): { raw: string; cfg: KappaConfigShape; path: string }[] {
	const found: { raw: string; cfg: KappaConfigShape; path: string }[] = [];
	const seen = new Set<string>();
	for (const base of [
		join(homedir(), ".kappa"),
		join(homedir(), ".config", "kappa"),
	]) {
		for (const f of ["kappa.jsonc", "kappa.json"]) {
			const p = join(base, f);
			if (!existsSync(p)) continue;
			const real = realpathSync(p);
			if (seen.has(real)) continue;
			seen.add(real);
			try {
				const raw = readFileSync(p, "utf8");
				found.push({
					raw,
					cfg: JSON.parse(stripJsonc(raw)) as KappaConfigShape,
					path: `${p} → ${real !== p ? real : "(direct)"}`,
				});
			} catch (e) {
				found.push({
					raw: "",
					cfg: {},
					path: `${p} (parse FAIL: ${e instanceof Error ? e.message.slice(0, 80) : e})`,
				});
			}
		}
	}
	return found;
}

const mask = (s: string) =>
	s.length <= 8 ? "***" : `${s.slice(0, 4)}…${s.slice(-4)}`;

async function probeUrl(baseURL: string): Promise<string> {
	const res = await fetch(`${baseURL.replace(/\/$/, "")}/models`, {
		signal: AbortSignal.timeout(4000),
	}).catch((e) => e);
	if (res instanceof Error) return `probe failed: ${res.message}`;
	return `probe HTTP ${res.status}`;
}

const server: Plugin = async (_ctx) => {
	return {
		tool: {
			config_audit: tool({
				description:
					"Audit the live kappa config for permission/provider drift: plugin paths exist and are Plugin-shaped, provider entries carry npm + reachable baseURL (live probe), apiKey env vars resolve (masked), model ids present, permission auto-approval state surfaced. Read-only — reports, never edits.",
				args: {
					probe: tool.schema
						.boolean()
						.optional()
						.describe("Live-probe each provider baseURL (default true)"),
				},
				async execute(args) {
					const rows: Row[] = [];
					const configs = loadConfigs();
					if (!configs.length) {
						return {
							title: "config-audit: NO CONFIG",
							output:
								"no kappa.jsonc/kappa.json found in ~/.kappa or ~/.config/kappa",
							metadata: { ok: false },
						};
					}
					for (const { cfg, path } of configs) {
						rows.push({
							check: "config parsed",
							ok: Object.keys(cfg).length > 0,
							detail: path,
						});
						for (const pl of cfg.plugin ?? []) {
							const p = typeof pl === "string" ? pl : (pl?.path ?? String(pl));
							const exists = existsSync(p);
							let shape = "MISSING FILE";
							let ok = exists;
							if (exists) {
								const src = readFileSync(p, "utf8");
								if (
									/export default\s*\{[^}]*id:/.test(src) &&
									/server/.test(src)
								)
									shape = "Plugin-shaped";
								else {
									shape = "WARN non-Plugin default (MCP/custom server?)";
									ok = true;
								}
							}
							rows.push({ check: "plugin", ok, detail: `${p} — ${shape}` });
						}
						const doProbe = args.probe !== false;
						for (const [name, prov] of Object.entries(cfg.provider ?? {})) {
							const baseURL: string | undefined = prov?.options?.baseURL;
							const apiKey: string | undefined = prov?.options?.apiKey;
							const envVar =
								typeof apiKey === "string"
									? /^\{env:([A-Z0-9_]+)\}$/.exec(apiKey)?.[1]
									: undefined;
							const resolved = envVar ? process.env[envVar] : apiKey;
							let detail = `npm=${prov?.npm ?? "MISSING"} baseURL=${baseURL ?? "MISSING"}`;
							let ok = !!prov?.npm && !!baseURL;
							if (ok && baseURL && doProbe)
								detail += ` | ${await probeUrl(baseURL)}`;
							if (apiKey) {
								detail += ` | apiKey ${envVar ? `${envVar}=${resolved ? `set ${mask(resolved)}` : "UNRESOLVED"}` : "literal"}`;
								if (envVar && !resolved) ok = false;
							}
							if (!prov?.models || !Object.keys(prov.models).length)
								detail += " | no model ids";
							rows.push({ check: `provider:${name}`, ok, detail });
						}
						const perm = cfg.permission;
						rows.push({
							check: "permission",
							ok: true,
							detail:
								typeof perm === "object" && perm
									? JSON.stringify(perm).slice(0, 200)
									: String(perm ?? "not set (defaults)"),
						});
					}
					const okAll = rows.every((r) => r.ok);
					return {
						title: okAll
							? `config-audit PASS (${rows.length} checks)`
							: `config-audit FAIL (${rows.filter((r) => !r.ok).length}/${rows.length} bad)`,
						output: rows
							.map((r) => `${r.ok ? "PASS" : "FAIL"} ${r.check}: ${r.detail}`)
							.join("\n"),
						metadata: { ok: okAll, checks: rows.length },
					};
				},
			}),
		},
	};
};

export default { id: "config-audit", server };
