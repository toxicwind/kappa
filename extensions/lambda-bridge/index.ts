#!/usr/bin/env bun
/**
 * lambda-bridge — Kappa extension exposing the lambda agent runtime
 * (kimi-code 2.4.0, product: pens/olympus/products/lambda) to kappa sessions.
 *
 * kappa (κ) = interactive TUI pair; lambda (λ) = delegated worker lane between
 * kappa and tau. This bridge gives kappa a `lambda_run` stdio-MCP tool that
 * runs a headless one-shot kimi-code prompt in a target directory.
 *
 * Usage:
 *   lambda-bridge mcp              (stdio MCP server: lambda_run tool)
 *   lambda-bridge run "<prompt>" [cwd] [--model <alias>]
 */
import { execFile } from "node:child_process";
import { homedir } from "node:os";

const LAMBDA_BIN = `${homedir()}/pens/olympus/products/lambda/bin/lambda`;

export const extensionManifest = {
	id: "lambda-bridge",
	version: "1.0.0",
	type: "tool" as const,
	entry:
		"/home/toxic/pens/olympus/products/kappa/extensions/lambda-bridge/index.ts",
	manifest: {
		description:
			"lambda (kimi-code) delegated worker lane: headless one-shot agent runs via lambda_run MCP tool",
		commands: ["mcp", "run"],
	},
};

interface LambdaRunArgs {
	prompt: string;
	cwd?: string;
	model?: string;
	timeoutSeconds?: number;
}

export function runLambda(
	args: LambdaRunArgs,
): Promise<{ ok: boolean; output: string }> {
	const {
		prompt,
		cwd = process.cwd(),
		model = "lambda-local",
		timeoutSeconds = 240,
	} = args;
	const capped = Math.min(Math.max(timeoutSeconds, 5), 600);
	return new Promise((resolve) => {
		execFile(
			LAMBDA_BIN,
			["-m", model, "--auto", "-p", prompt],
			{
				cwd,
				timeout: capped * 1000,
				maxBuffer: 8 * 1024 * 1024,
				env: { ...process.env },
			},
			(err, stdout, stderr) => {
				const out = [stdout, stderr].filter(Boolean).join("\n").trim();
				if (err && !out) {
					resolve({ ok: false, output: `lambda failed: ${err.message}` });
					return;
				}
				resolve({ ok: !err, output: out || "lambda exited with no output" });
			},
		);
	});
}

async function runMcp(): Promise<void> {
	const decoder = new TextDecoder();
	let buf = "";
	for await (const chunk of Bun.stdin.stream()) {
		buf += decoder.decode(chunk);
		const lines = buf.split("\n");
		buf = lines.pop() ?? "";
		for (const line of lines) {
			if (!line.trim()) continue;
			try {
				const req = JSON.parse(line);
				const id = req.id;
				if (req.method === "initialize") {
					process.stdout.write(
						`${JSON.stringify({
							jsonrpc: "2.0",
							id,
							result: {
								protocolVersion: "2024-11-05",
								capabilities: { tools: {} },
								serverInfo: { name: "lambda-bridge", version: "1.0.0" },
							},
						})}\n`,
					);
				} else if (req.method === "tools/list") {
					process.stdout.write(
						`${JSON.stringify({
							jsonrpc: "2.0",
							id,
							result: {
								tools: [
									{
										name: "lambda_run",
										description:
											"Delegate a one-shot coding task to the lambda agent (kimi-code) headlessly in a directory; returns the transcript output.",
										inputSchema: {
											type: "object",
											properties: {
												prompt: { type: "string" },
												cwd: { type: "string" },
												model: { type: "string" },
												timeoutSeconds: { type: "number" },
											},
											required: ["prompt"],
										},
									},
								],
							},
						})}\n`,
					);
				} else if (req.method === "tools/call") {
					const payload = await runLambda(req.params?.arguments ?? {});
					process.stdout.write(
						`${JSON.stringify({
							jsonrpc: "2.0",
							id,
							result: { content: [{ type: "text", text: payload.output }] },
						})}\n`,
					);
				}
			} catch {}
		}
	}
}

if (import.meta.main) {
	const [cmd, arg1, ...rest] = process.argv.slice(2);
	if (cmd === "mcp") {
		await runMcp();
	} else if (cmd === "run" && arg1) {
		const modelIdx = rest.indexOf("--model");
		const model = modelIdx >= 0 ? rest[modelIdx + 1] : undefined;
		const cwd = rest.find(
			(x, i) =>
				x !== "--model" &&
				i !== modelIdx + 1 &&
				!x.startsWith("--") &&
				i !== modelIdx,
		);
		const res = await runLambda({
			prompt: arg1,
			cwd: cwd as string | undefined,
			model,
		});
		console.log(res.ok ? res.output : `FAIL: ${res.output}`);
		process.exitCode = res.ok ? 0 : 1;
	} else {
		console.log(
			'Usage: lambda-bridge <mcp | run "<prompt>" [cwd] [--model <alias>]>',
		);
	}
}
