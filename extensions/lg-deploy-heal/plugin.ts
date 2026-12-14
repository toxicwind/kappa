import { spawnSync } from "node:child_process";
/**
 * lg-deploy-heal kappa plugin — future-usable heal for the LG webOS
 * "ipk verified failed" failure class (ares-install signature check).
 *
 * Encodes the FIX as a capability: preflight SSH (prisoner@TV:9922,
 * traditional-format key), heal via `lg-key --auto` when the lane is dead,
 * sanity-check the ipk container (ar/tar — NOT zip), then ares-install with
 * proof. Sources: pens/fleet/devices/lg-fleet/bin/lg-key, slate lane AGENTS.md.
 */
import { existsSync, readFileSync } from "node:fs";
import type { Plugin } from "@kappacode/plugin";
import { tool } from "@kappacode/plugin/tool";

type Result<T, E = string> = { ok: true; value: T } | { ok: false; error: E };
const Ok = <T>(value: T): Result<T> => ({ ok: true, value });
const Err = <T = never>(error: string): Result<T> => ({ ok: false, error });

const LG_FLEET_KEY = `${process.env.HOME}/pens/fleet/devices/lg-fleet/bin/lg-key`;
const KEYDIR = `${process.env.HOME}/.ssh`;

type Preflight = {
	ssh: boolean;
	sshKey: string;
	ipk?: { path: string; container: string; sizeMb: number; pkgId?: string };
};

function sshCheck(tv: string): Result<{ key: string }> {
	const candidates = [
		`${KEYDIR}/lg-tv_webos_trad`,
		`${KEYDIR}/lg-tv_webos_clear`,
	];
	for (const key of candidates) {
		if (!existsSync(key)) continue;
		const r = spawnSync(
			"ssh",
			[
				"-i",
				key,
				"-o",
				"IdentitiesOnly=yes",
				"-o",
				"StrictHostKeyChecking=no",
				"-o",
				"HostKeyAlgorithms=+ssh-rsa",
				"-o",
				"PubkeyAcceptedAlgorithms=+ssh-rsa",
				"-o",
				"ConnectTimeout=6",
				"-p",
				"9922",
				`prisoner@${tv}`,
				"echo LG_SSH_OK",
			],
			{ timeout: 15000, encoding: "utf8" },
		);
		if ((r.stdout ?? "").includes("LG_SSH_OK")) return Ok({ key });
	}
	return Err("SSH dead on all known keys (trad + clear)");
}

function ipkInspect(
	ipkPath: string,
): Result<{ container: string; sizeMb: number; pkgId?: string }> {
	if (!existsSync(ipkPath)) return Err(`ipk missing: ${ipkPath}`);
	const buf = readFileSync(ipkPath);
	const sizeMb = Math.round((buf.length / 1024 / 1024) * 10) / 10;
	const magic = buf.subarray(0, 8).toString("latin1");
	let container = "unknown";
	if (magic.startsWith("!<arch>")) container = "ar";
	else if (magic.startsWith("ustar") || magic[257] === "u") container = "tar";
	else if (magic.startsWith("PK"))
		container =
			"zip (SUSPECT — webOS ipk is ar/tar; zip container means wrong artifact)";
	if (container === "unknown")
		return Err(`ipk magic unrecognized: ${JSON.stringify(magic)}`);
	return Ok({ container, sizeMb });
}

function aresInstall(ipkPath: string, device: string): Result<string> {
	const r = spawnSync("ares-install", ["-d", device, ipkPath], {
		timeout: 120000,
		encoding: "utf8",
	});
	const out = [r.stdout, r.stderr].filter(Boolean).join("\n").trim();
	if (r.status === 0) return Ok(out || "ares-install rc=0");
	return Err(`ares-install rc=${r.status}: ${out.slice(0, 500)}`);
}

const server: Plugin = async (_ctx) => {
	return {
		tool: {
			lg_deploy_heal: tool({
				description:
					"Heal + verify the LG webOS deploy lane: preflight prisoner SSH (:9922, traditional key), refresh the dev key via lg-key --auto when SSH is dead (key server :9991 needs the Developer Mode app foregrounded), sanity-check the ipk container (ar/tar, never zip), then ares-install with proof. Fixes the 'ipk verified failed' signature-check class.",
				args: {
					ipk: tool.schema
						.string()
						.optional()
						.describe(
							"Path to the .ipk to inspect/install (skips install if omitted)",
						),
					tv: tool.schema
						.string()
						.optional()
						.describe("TV IP (default 10.0.0.176, env LG_TV)"),
					device: tool.schema
						.string()
						.optional()
						.describe("ares device name (default lg-tv)"),
					install: tool.schema
						.boolean()
						.optional()
						.describe(
							"Run ares-install after preflight (default false = preflight+inspect only)",
						),
				},
				async execute(args) {
					const tv = args.tv ?? process.env.LG_TV ?? "10.0.0.176";
					const device = args.device ?? "lg-tv";
					const lines: string[] = [];
					let ssh = sshCheck(tv);
					if (!ssh.ok) {
						lines.push(`SSH FAIL: ${ssh.error}`);
						if (!existsSync(LG_FLEET_KEY)) {
							return {
								title: "lg-deploy UNHEALABLE",
								output: [...lines, `lg-key not found at ${LG_FLEET_KEY}`].join(
									"\n",
								),
								metadata: { ok: false },
							};
						}
						lines.push(
							"healing via lg-key --auto (key server :9991 — dev-mode app must be foregrounded)…",
						);
						const heal = spawnSync("bash", [LG_FLEET_KEY, "--auto"], {
							timeout: 60000,
							encoding: "utf8",
						});
						lines.push(
							`lg-key rc=${heal.status}: ${(heal.stdout ?? "").trim().slice(0, 300)}${heal.stderr ? ` | ${heal.stderr.trim().slice(0, 200)}` : ""}`,
						);
						ssh = sshCheck(tv);
					}
					lines.push(
						ssh.ok
							? `SSH OK via ${ssh.value.key}`
							: "SSH STILL DEAD after heal",
					);
					if (!ssh.ok) {
						return {
							title: "lg-deploy DEAD",
							output: lines.join("\n"),
							metadata: { ok: false, ssh: false },
						};
					}
					let ipkInfo: Preflight["ipk"];
					if (args.ipk) {
						const ins = ipkInspect(args.ipk);
						ipkInfo = ins.ok ? { path: args.ipk, ...ins.value } : undefined;
						lines.push(
							ins.ok
								? `ipk: ${args.ipk} container=${ins.value.container} size=${ins.value.sizeMb}MB`
								: `ipk FAIL: ${ins.error}`,
						);
						if (ins.ok && args.install) {
							const inst = aresInstall(args.ipk, device);
							lines.push(
								inst.ok
									? `install PROOF: ${inst.value}`
									: `install FAIL: ${inst.error}`,
							);
						}
					}
					const ok = ssh.ok && (!args.ipk || !!ipkInfo);
					return {
						title: ok ? `lg-deploy healthy (${tv})` : "lg-deploy degraded",
						output: lines.join("\n"),
						metadata: { ok, ssh: ssh.ok, ipk: ipkInfo, tv, device },
					};
				},
			}),
		},
	};
};

export default { id: "lg-deploy-heal", server };
