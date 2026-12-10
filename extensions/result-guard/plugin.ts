/**
 * result-guard kappa plugin — future-usable heal for the empty-subagent-result
 * failure class (task returns state=completed with an empty task_result).
 *
 * Encodes the FIX as a capability: run a worker command, verify the result is
 * non-empty (and optional must-contain), retry with escalation (increased
 * timeout + appended continuation instruction), and on exhaustion return a
 * structured FAIL with the diagnosis instead of silently passing emptiness
 * upstream.
 */
import { spawnSync } from "node:child_process";
import type { Plugin } from "@kappacode/plugin";
import { tool } from "@kappacode/plugin/tool";

type Attempt = { run: number; escalated: boolean; chars: number; ok: boolean };
type Guard = {
	ok: boolean;
	attempts: Attempt[];
	output: string;
	error?: string;
};

const CONTINUATION =
	"GUARD_RETRY_CONTEXT: previous run returned an empty result; restate your findings explicitly and completely.";

function runOnce(
	cmd: string,
	timeoutSec: number,
): { ok: boolean; output: string } {
	const r = spawnSync("bash", ["-lc", cmd], {
		timeout: timeoutSec * 1000,
		encoding: "utf8",
		maxBuffer: 16 * 1024 * 1024,
	});
	if (r.error) return { ok: false, output: `spawn error: ${r.error.message}` };
	const out = [r.stdout, r.stderr].filter(Boolean).join("\n").trim();
	return { ok: r.status === 0 && out.length > 0, output: out };
}

function guardRun(
	cmd: string,
	timeoutSec: number,
	retries: number,
	mustContain: string,
): Guard {
	const attempts: Attempt[] = [];
	let last = "";
	for (let run = 1; run <= retries + 1; run++) {
		const escalated = run > 1;
		const effTimeout = Math.min(timeoutSec * run, 900);
		const effCmd = escalated ? `${cmd} # ${CONTINUATION}` : cmd;
		const r = runOnce(effCmd, effTimeout);
		last = r.output;
		attempts.push({ run, escalated, chars: r.output.length, ok: r.ok });
		const contains = !mustContain || r.output.includes(mustContain);
		if (r.ok && contains) return { ok: true, attempts, output: r.output };
	}
	return {
		ok: false,
		attempts,
		output: last,
		error: `empty/invalid result after ${attempts.length} attempt(s)`,
	};
}

const server: Plugin = async (_ctx) => {
	return {
		tool: {
			result_guard: tool({
				description:
					"Run a worker command under an empty-result guard: verifies the output is non-empty (and optionally contains a marker), retries with escalation (higher timeout + explicit continuation instruction) up to N times, and returns a structured FAIL diagnosis instead of silently surfacing an empty subagent/task result.",
				args: {
					command: tool.schema
						.string()
						.describe(
							"Shell command to run and guard (e.g. the task/worker invocation)",
						),
					mustContain: tool.schema
						.string()
						.optional()
						.describe(
							"Substring the result must include to count as valid (default: any non-empty output)",
						),
					timeoutSeconds: tool.schema
						.number()
						.optional()
						.describe(
							"Base timeout per attempt in seconds (default 120; escalation multiplies per retry, capped 900)",
						),
					retries: tool.schema
						.number()
						.optional()
						.describe("Extra attempts after the first (default 2, max 4)"),
				},
				async execute(args) {
					const timeout = Math.max(5, args.timeoutSeconds ?? 120);
					const retries = Math.min(Math.max(args.retries ?? 2, 0), 4);
					const g = guardRun(
						args.command,
						timeout,
						retries,
						args.mustContain ?? "",
					);
					const attemptLine = g.attempts
						.map(
							(a) =>
								`run${a.run}${a.escalated ? "(esc)" : ""}: chars=${a.chars} ok=${a.ok}`,
						)
						.join(", ");
					return {
						title: g.ok
							? `result-guard PASS (${attemptLine})`
							: `result-guard EMPTY (${attemptLine})`,
						output: g.ok
							? `${attemptLine}\n\n${g.output}`
							: `FAIL: ${g.error} — empty-task-result class. Escalate the worker (different model/lane, narrower prompt, longer timeout) or capture its log directly.\nLast raw output:\n${g.output || "(none)"}`,
						metadata: {
							ok: g.ok,
							attempts: g.attempts,
							chars: g.output.length,
						},
					};
				},
			}),
		},
	};
};

export default { id: "result-guard", server };
