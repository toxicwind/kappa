/**
 * lambda-bridge kappa plugin — exposes the lambda agent runtime (kimi-code
 * 2.4.0, product: pens/olympus/products/lambda) to kappa sessions as the
 * `lambda_run` tool: headless one-shot agent runs in a target directory.
 *
 * kappa (κ) = interactive pair; lambda (λ) = delegated worker lane between
 * kappa and tau (τ). Registered in ~/.kappa/kappa.jsonc `plugin` array.
 */
import { execFile } from "node:child_process";
import type { Plugin } from "@kappacode/plugin";
import { tool } from "@kappacode/plugin/tool";

const LAMBDA_BIN = `${process.env.HOME || "/home/toxic"}/pens/olympus/products/lambda/bin/lambda`;

const server: Plugin = async (_ctx) => {
	return {
		tool: {
			lambda_run: tool({
				description:
					"Delegate a one-shot coding task to the lambda agent (kimi-code) running headlessly in a directory. " +
					"Use for second opinions, independent implementation attempts, or fan-out worker runs. Returns the final transcript output.",
				args: {
					prompt: tool.schema
						.string()
						.describe("The task prompt to run non-interactively"),
					cwd: tool.schema
						.string()
						.optional()
						.describe(
							"Working directory (absolute path, default: session dir)",
						),
					model: tool.schema
						.string()
						.optional()
						.describe(
							"Model alias from ~/.kimi-code/config.toml (default lambda-local)",
						),
					timeoutSeconds: tool.schema
						.number()
						.optional()
						.describe("Hard cap in seconds (default 240, max 600)"),
				},
				async execute(args, context) {
					const { prompt, cwd, model, timeoutSeconds } = args;
					const capped = Math.min(Math.max(timeoutSeconds ?? 240, 5), 600);
					const result = await new Promise<{ ok: boolean; output: string }>(
						(resolve) => {
							execFile(
								LAMBDA_BIN,
								["-m", model ?? "lambda-local", "--auto", "-p", prompt],
								{
									cwd: cwd ?? context.directory,
									timeout: capped * 1000,
									maxBuffer: 8 * 1024 * 1024,
									signal: context.abort,
								},
								(err, stdout, stderr) => {
									const out = [stdout, stderr]
										.filter(Boolean)
										.join("\n")
										.trim();
									if (err && !out) {
										resolve({
											ok: false,
											output: `lambda failed: ${err.message}`,
										});
										return;
									}
									resolve({
										ok: !err,
										output: out || "lambda exited with no output",
									});
								},
							);
						},
					);
					return {
						title: `lambda (${model ?? "lambda-local"})`,
						output: result.ok ? result.output : `FAIL: ${result.output}`,
						metadata: { ok: result.ok },
					};
				},
			}),
		},
	};
};

export default { id: "lambda-bridge", server };
