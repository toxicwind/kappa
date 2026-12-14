/**
 * browser-eval-guard kappa plugin — future-usable heal for the browser/CDP
 * eval-hang failure class (a heavy page eval stalls the ws handshake and
 * kills the whole shell at the harness timeout).
 *
 * Encodes the FIX as a capability: run any eval/exec command under a HARD
 * budget that never outlives the caller, gracefully kill on breach, retry
 * once with a reduced budget + skip-wait hint, and return a structured
 * diagnosis (timed-out vs completed) with partial output preserved.
 */
import { spawnSync } from "node:child_process";
import type { Plugin } from "@kappacode/plugin";
import { tool } from "@kappacode/plugin/tool";

type Run = {
	ok: boolean;
	output: string;
	timedOut: boolean;
	budgetSec: number;
};

function boundedRun(cmd: string, budgetSec: number): Run {
	const r = spawnSync("bash", ["-lc", cmd], {
		timeout: budgetSec * 1000,
		encoding: "utf8",
		maxBuffer: 8 * 1024 * 1024,
	});
	const output = [r.stdout, r.stderr].filter(Boolean).join("\n").trim();
	if (r.error?.message?.includes("ETIMEDOUT") || r.signal === "SIGTERM") {
		return { ok: false, output, timedOut: true, budgetSec };
	}
	return { ok: r.status === 0, output, timedOut: false, budgetSec };
}

const server: Plugin = async (_ctx) => {
	return {
		tool: {
			browser_eval_guard: tool({
				description:
					"Run a browser/CDP eval (or any flaky exec) under a hard budget that can never outlive the calling shell: bounded spawn with SIGTERM kill, one reduced-budget retry (BROWSER_EVAL_SKIP_WAIT=1 hint exported), structured timed-out-vs-completed diagnosis with partial output. Fixes the heavy-page eval-hang class.",
				args: {
					command: tool.schema
						.string()
						.describe("The eval/exec command (e.g. a CDP eval script call)"),
					budgetSeconds: tool.schema
						.number()
						.optional()
						.describe(
							"Hard budget for the first attempt (default 30, max 110 — must stay under the 120s harness kill)",
						),
				},
				async execute(args) {
					const budget = Math.min(Math.max(args.budgetSeconds ?? 30, 3), 110);
					const first = boundedRun(args.command, budget);
					if (first.ok) {
						return {
							title: `browser-eval ok (${budget}s budget)`,
							output: first.output || "(completed, empty output)",
							metadata: { ok: true, timedOut: false, attempts: 1 },
						};
					}
					if (!first.timedOut) {
						return {
							title: "browser-eval failed (non-timeout)",
							output: `FAIL (rc!=0, no hang):\n${first.output.slice(0, 2000)}`,
							metadata: { ok: false, timedOut: false, attempts: 1 },
						};
					}
					const retryBudget = Math.max(3, Math.floor(budget / 2));
					const second = boundedRun(
						`BROWSER_EVAL_SKIP_WAIT=1 ${args.command}`,
						retryBudget,
					);
					return {
						title: second.ok
							? `browser-eval ok on retry (${retryBudget}s, skip-wait)`
							: `browser-eval TIMED OUT ${budget}s + ${retryBudget}s`,
						output: second.ok
							? second.output || "(completed, empty output)"
							: `FAIL: eval hung twice (budgets ${budget}s, ${retryBudget}s). Diagnosis: heavy page or dead ws handshake — reduce the eval to a targeted snapshot, use a persistent keeper tab, or re-auth the browser lane. Partial output of last attempt:\n${second.output.slice(0, 1500)}`,
						metadata: { ok: second.ok, timedOut: !second.ok, attempts: 2 },
					};
				},
			}),
		},
	};
};

export default { id: "browser-eval-guard", server };
