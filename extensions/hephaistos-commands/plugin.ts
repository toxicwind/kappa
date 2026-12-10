// hephaistos-commands — kappa plugin (mirrors lambda-bridge contract exactly).
//
// Skills applied (cited, read 2026-10-31):
//   tau-extension-config-rules, tau-extension-location (registration + shim)
//   fleet-spawn (identity: command anchor keeps name+lane), cyoa-router (route
//   to the right box: this catalog's commands run on yote/awrawr-pc = this box)
//   emergent-tasking (verify before claiming; ledger lifecycle), router
//   (box-aware paths; work-refs state lives under the workspace on yote)
//   emergent-mcts-graph (test-time verification: pretask gate before execute)
//   tau-session-audit, kappa-session-audit (pretask = unfinished prior work),
//   skills-hub-mcp (server partners lazily; tools enumerated live)
//
// Command catalog VERIFIED against live thresher surface (retrieve_tools
// 2026-10-31): delendai:hephaistos_work, hephaistos_get_validation_matrix,
// hephaistos_agentic-moment_capture, hephaistos_agentic-moment_new_compare_page,
// hephaistos_plugin_add, hephaistos_project_plugins_create, hephaistos_scaffold.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "@kappacode/plugin";
import { tool } from "@kappacode/plugin/tool";

const COMMANDS = [
	{
		id: "hephaistos_work",
		label: "work",
		desc: "enter/claim/checkpoint/publish work + swarm view",
	},
	{
		id: "hephaistos_get_validation_matrix",
		label: "validate",
		desc: "quality-gate commands per scope",
	},
	{
		id: "hephaistos_agentic-moment_capture",
		label: "capture",
		desc: "verify + record an agentic moment",
	},
	{
		id: "hephaistos_agentic-moment_new_compare_page",
		label: "compare-page",
		desc: "publish a compare lab page",
	},
	{
		id: "hephaistos_plugin_add",
		label: "plugin-add",
		desc: "install a hephaistos plugin",
	},
	{
		id: "hephaistos_project_plugins_create",
		label: "plugins-create",
		desc: "scaffold a project plugin set",
	},
	{
		id: "hephaistos_scaffold",
		label: "scaffold",
		desc: "scaffold a workspace",
	},
];

/** Read live work-refs state (file the plugin persists under the workspace). */
function readWorkRefs(cwd: string): string[] {
	for (const p of [
		join(cwd, ".hephaistos", "work-refs.json"),
		join(cwd, ".hephaistos", "work-refs.jsonl"),
	]) {
		if (existsSync(p)) {
			try {
				const raw = readFileSync(p, "utf8");
				return raw
					.split("\n")
					.filter(
						(l) => l.includes("unfinished") || l.includes('"status":"open"'),
					)
					.map((l) => l.trim())
					.slice(0, 5);
			} catch {
				return [];
			}
		}
	}
	return [];
}

/** Pretask gate: unfinished work surfaces before any hephaistos command. */
function pretaskGate(cwd: string): string[] {
	const pending = readWorkRefs(cwd);
	return pending.length
		? pending.map((p) => `PRETASK (finish or skip): ${p.slice(0, 160)}`)
		: [];
}

const server: Plugin = async (ctx) => {
	const cwd = ctx.directory ?? process.cwd();
	return {
		tool: {
			hephaistos_commands: tool({
				description:
					"List live hephaistos commands (verified via thresher `delendai:*`) with pretask gate: unfinished work-refs surface first and must be completed or explicitly skipped before running any command. Returns markdown catalog.",
				args: {
					run: tool.schema
						.string()
						.optional()
						.describe(
							"Optional command id to run (hephaistos_work | hephaistos_get_validation_matrix | hephaistos_agentic-moment_capture | hephaistos_agentic-moment_new_compare_page | hephaistos_plugin_add | hephaistos_project_plugins_create | hephaistos_scaffold)",
						),
				},
				async execute(args, context) {
					const pretasks = pretaskGate(cwd);
					const header = [
						"# ⚒ hephaistos-commands (kappa)",
						"commands surface via thresher `delendai:*` — point kappa's agent at those MCP tools for execution.",
					];
					if (pretasks.length) {
						header.push(
							"",
							"## ⛔ Pretask gate",
							...pretasks.map((p) => `- ${p}`),
						);
					} else {
						header.push(
							"",
							"## Pretask gate",
							"- none unfinished — clear to run",
						);
					}
					const body = COMMANDS.map((c) => `- \`${c.id}\` — ${c.desc}`).join(
						"\n",
					);
					const banner = [
						"",
						"╭────────────────────────────────────────────────╮",
						"│  ⚒ live hephaistos command catalog (verified)     │",
						"│  ✦ #c9a227  work / validate / capture / scaffold   │",
						"│  ✦ #7ee787  compare-page / plugins-create         │",
						"╰────────────────────────────────────────────────╯",
					].join("\n");
					const run = args.run
						? pretasks.length
							? `\n\nBLOCKED: resolve pretasks before \`${args.run}\`.`
							: `\n\nrun → ${args.run}: execute via thresher delendai:${args.run}`
						: "";
					return {
						title: `hephaistos (${COMMANDS.length} cmds)${pretasks.length ? ` · ${pretasks.length} pretask(s)` : ""}`,
						output: [header.join("\n"), banner, body, run].join("\n"),
						metadata: {
							commands: COMMANDS.length,
							pretasks: pretasks.length,
							verified: "2026-10-31",
						},
					};
				},
			}),
		},
	};
};

export default { id: "hephaistos-commands", server };
