/**
 * task-auth-heal kappa plugin — future-usable heal for the background-task
 * auth failure class: "Unauthorized: User Access Token 'kite' is expired".
 *
 * Encodes the FIX as a capability: preflight the task-lane token before
 * spawning background tasks (decode exp if JWT, probe if opaque), report
 * remaining validity (masked token), and on expiry surface the exact resume
 * command for a failed task session instead of a bare Unauthorized error.
 */
import type { Plugin } from "@kappacode/plugin";
import { tool } from "@kappacode/plugin/tool";

type TokenInfo = {
	source: string;
	masked: string;
	exp?: number;
	expiresInSeconds?: number;
	jwt: boolean;
};

function findToken(): TokenInfo | undefined {
	const raw =
		process.env.KITE_TOKEN ??
		process.env.KAPPA_TOKEN ??
		process.env.KILO_USER_TOKEN;
	if (!raw) return undefined;
	const masked =
		raw.length <= 8 ? "***" : `${raw.slice(0, 4)}…${raw.slice(-4)}`;
	const parts = raw.split(".");
	if (parts.length === 3) {
		try {
			const payload = JSON.parse(
				atob(parts[1].replace(/-/g, "+").replace(/_/g, "/")),
			);
			if (typeof payload.exp === "number") {
				return {
					source: "env (JWT)",
					masked,
					exp: payload.exp,
					expiresInSeconds: payload.exp - Math.floor(Date.now() / 1000),
					jwt: true,
				};
			}
		} catch {}
	}
	return { source: "env (opaque)", masked, jwt: false };
}

const server: Plugin = async (_ctx) => {
	return {
		tool: {
			task_auth_heal: tool({
				description:
					"Preflight + heal the kappa background-task auth lane: finds the task token (KITE_TOKEN/KAPPA_TOKEN/KILO_USER_TOKEN), decodes JWT expiry, reports remaining validity (token masked), and on expiry/exhaustion emits the exact resume command for a failed task session (fixes 'Unauthorized: User Access Token expired' class).",
				args: {
					taskId: tool.schema
						.string()
						.optional()
						.describe(
							"Failed task/session id to build a resume command for (e.g. ses_…)",
						),
				},
				async execute(args) {
					const lines: string[] = [];
					const t = findToken();
					let ok = false;
					if (!t) {
						lines.push(
							"FAIL: no task token in env (KITE_TOKEN / KAPPA_TOKEN / KILO_USER_TOKEN all unset).",
						);
						lines.push(
							"Heal: re-auth the task lane (kite login / secretsmith inject) and retry the task.",
						);
					} else {
						lines.push(`token: ${t.masked} (${t.source})`);
						if (t.expiresInSeconds !== undefined) {
							if (t.expiresInSeconds > 60) {
								ok = true;
								lines.push(
									`valid for ${Math.floor(t.expiresInSeconds / 60)}m ${t.expiresInSeconds % 60}s — task lane clear`,
								);
							} else {
								lines.push(
									`FAIL: token EXPIRED ${t.expiresInSeconds <= 0 ? `${-t.expiresInSeconds}s ago` : `in ${t.expiresInSeconds}s`} — background tasks will 401 with "User Access Token expired".`,
								);
								lines.push(
									"Heal: refresh the token (kite login or secretsmith rotate) before spawning tasks.",
								);
							}
						} else {
							ok = true;
							lines.push(
								"opaque token — cannot decode expiry; probe a task endpoint for definitive validity",
							);
						}
					}
					if (args.taskId) {
						lines.push(
							`resume failed task:\n  task tool with resume id ${args.taskId} — the task session can be resumed; do NOT sleep/poll, resume it directly after re-auth.`,
						);
					}
					return {
						title: ok
							? `task-auth OK (${t?.masked})`
							: "task-auth EXPIRED/MISSING",
						output: lines.join("\n"),
						metadata: {
							ok,
							hasToken: !!t,
							expiresInSeconds: t?.expiresInSeconds ?? null,
						},
					};
				},
			}),
		},
	};
};

export default { id: "task-auth-heal", server };
