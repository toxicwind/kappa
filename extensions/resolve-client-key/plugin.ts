import { createHash } from "node:crypto";
/**
 * resolve-client-key kappa plugin — future-usable heal for the
 * "missing or invalid proxy API key" failure class (rhodochrosite :25193).
 *
 * Encodes the FIX as a capability: gather candidate client keys (env,
 * kappa.jsonc provider apiKey, secretsmith keyring), offline-match them
 * against the router's own digest corral, live-probe /v1/models until 200,
 * cache the winner. Never prints plaintext secrets.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { Plugin } from "@kappacode/plugin";
import { tool } from "@kappacode/plugin/tool";

type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };
const Ok = <T>(value: T): Result<T> => ({ ok: true, value });
const Err = <T = never>(error: string): Result<T> => ({ ok: false, error });

const CACHE = join(homedir(), ".cache", "kappa", "resolve-client-key.json");
const ROUTER_BASES = ["http://127.0.0.1:25193", "http://127.0.0.1:25100"];
const DATA_DIRS = [
	join(homedir(), ".rhodochrosite-data"),
	join(homedir(), "pens/geode/products/rhodochrosite/proxy/data"),
];

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const mask = (s: string) =>
	s.length <= 8 ? "***" : `${s.slice(0, 4)}…${s.slice(-4)}`;

function readJson(path: string): Result<Record<string, unknown>> {
	if (!existsSync(path)) return Err(`missing ${path}`);
	try {
		return Ok(JSON.parse(readFileSync(path, "utf8")));
	} catch (e) {
		return Err(`unparseable ${path}: ${e}`);
	}
}

function expandApiKey(v: unknown): string | undefined {
	if (typeof v !== "string" || !v) return undefined;
	const m = /^\{env:([A-Z0-9_]+)\}$/.exec(v);
	return m ? process.env[m[1]] : v;
}

function collectCandidates(): string[] {
	const seen = new Set<string>();
	const push = (k: string | undefined) => {
		if (k && k.length > 8 && !seen.has(k)) seen.add(k);
	};
	push(process.env.RHODOCHROSITE_API_KEY);
	push(process.env.KAPPA_ROUTER_KEY);
	for (const base of [
		join(homedir(), ".kappa"),
		join(homedir(), ".config", "kappa"),
	]) {
		for (const f of ["kappa.jsonc", "kappa.json"]) {
			const cfg = readJson(join(base, f));
			if (cfg.ok) {
				const providers = (cfg.value.provider ?? {}) as Record<
					string,
					{ options?: { apiKey?: unknown } }
				>;
				for (const prov of Object.values(providers)) {
					push(expandApiKey(prov?.options?.apiKey));
				}
			}
		}
	}
	const r = Bun.spawnSync(["secretsmith", "env", "--app", "kappa"], {
		stdout: "pipe",
		stderr: "ignore",
	});
	if (r.exitCode === 0) {
		for (const line of new TextDecoder().decode(r.stdout).split("\n")) {
			const m = /^([A-Z0-9_]*KEY[A-Z0-9_]*)=(.+)$/.exec(line);
			if (m && /RHODO|ROUTER|PROXY/i.test(m[1])) push(m[2]);
		}
	}
	return [...seen];
}

function routerDigests(): string[] {
	const digests = new Set<string>();
	for (const dir of DATA_DIRS) {
		const corral = join(dir, "client-key.corral");
		if (existsSync(corral)) {
			for (const l of readFileSync(corral, "utf8").split("\n")) {
				const t = l.trim();
				if (/^[0-9a-f]{64}$/.test(t)) digests.add(t);
			}
		}
		const cfg = readJson(join(dir, "config.json"));
		if (cfg.ok) {
			for (const k of cfg.value.client_auth?.keys ?? []) {
				if (typeof k?.secret_sha256 === "string") digests.add(k.secret_sha256);
			}
		}
	}
	return [...digests];
}

async function probe(
	base: string,
	key: string,
): Promise<{ status: number; count?: number }> {
	const res = await fetch(`${base}/v1/models`, {
		headers: { Authorization: `Bearer ${key}` },
		signal: AbortSignal.timeout(4000),
	}).catch(() => undefined);
	if (!res) return { status: 0 };
	if (res.status !== 200) return { status: res.status };
	const body = await res.json().catch(() => undefined);
	return { status: 200, count: body?.data?.length };
}

async function resolveKey(): Promise<{
	lines: string[];
	ok: boolean;
	key?: string;
	base?: string;
}> {
	const lines: string[] = [];
	const cached = readJson(CACHE);
	if (cached.ok && cached.value?.key) {
		const { status } = await probe(cached.value.base, cached.value.key);
		if (status === 200) {
			lines.push(
				`cache hit: ${cached.value.base} key ${mask(cached.value.key)} → 200 (${cached.value.count ?? "?"} models)`,
			);
			return {
				lines,
				ok: true,
				key: cached.value.key,
				base: cached.value.base,
			};
		}
		lines.push(
			`cache stale: ${cached.value.base} key ${mask(cached.value.key)} → ${status}`,
		);
	}
	const candidates = collectCandidates();
	lines.push(
		`candidates: ${candidates.length} (${candidates.map(mask).join(", ") || "none"})`,
	);
	if (!candidates.length) return { lines, ok: false, ...{} };
	const digests = routerDigests();
	const digestSet = new Set(digests);
	lines.push(`router digests: ${digests.length} from ${DATA_DIRS.join(", ")}`);
	const matches = candidates.filter((k) => digestSet.has(sha256(k)));
	if (matches.length)
		lines.push(
			`digest match: ${matches.map(mask).join(", ")} (offline, no probe needed)`,
		);
	for (const base of ROUTER_BASES) {
		for (const key of [
			...matches,
			...candidates.filter((c) => !matches.includes(c)),
		]) {
			const { status, count } = await probe(base, key);
			lines.push(
				`probe ${base} key ${mask(key)} → ${status}${count !== undefined ? ` (${count} models)` : ""}`,
			);
			if (status === 200) {
				mkdirSync(join(homedir(), ".cache", "kappa"), { recursive: true });
				writeFileSync(
					CACHE,
					JSON.stringify({ key, base, count, ts: new Date().toISOString() }),
				);
				return { lines, ok: true, key, base };
			}
		}
	}
	return { lines, ok: false };
}

const server: Plugin = async (_ctx) => {
	return {
		tool: {
			resolve_client_key: tool({
				description:
					"Resolve the working client API key for the Pens router (rhodochrosite). Heals the 'missing or invalid proxy API key' failure: gathers candidates from env, kappa.jsonc and keyring, digest-matches them against the router's own client-key corral, probes /v1/models until 200, caches the winner. Never reveals plaintext keys.",
				args: {
					base: tool.schema
						.string()
						.optional()
						.describe(
							"Router base URL (default: probe 127.0.0.1:25193 then 25100)",
						),
				},
				async execute(_args) {
					const r = await resolveKey();
					return {
						title: r.ok
							? `router key resolved (${mask(r.key ?? "")})`
							: "router key UNRESOLVED",
						output: r.lines.join("\n"),
						metadata: {
							ok: r.ok,
							base: r.base,
							keyMasked: r.key ? mask(r.key) : null,
						},
					};
				},
			}),
		},
	};
};

export default { id: "resolve-client-key", server };
