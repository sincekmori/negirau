/**
 * D1 through the cf CLI. cf addresses a database by id, so each target's id
 * is read from cloudflare.config.ts as evaluated in the mode that uses it —
 * the one file a fork edits. Local commands run against the simulation that
 * the dev server and preview share (.cloudflare/state).
 */

import config from "../cloudflare.config.ts";

/**
 * local is the simulation behind `bun run dev` and `preview` (e2e, a11y);
 * development is the deployed dev environment; production is the live site.
 */
export type D1Target = "local" | "development" | "production";

const MODES: Record<D1Target, string> = {
	// Vite's dev-server mode; preview builds resolve to the same database.
	local: "development",
	development: "dev",
	production: "production",
};

/**
 * The argv of `cf d1 <command> <database-id> [--local] ...args`. Values go
 * in as `--flag=value`: SQL that opens with a `--` comment would otherwise
 * parse as a flag.
 */
export async function d1Argv(
	target: D1Target,
	command: readonly string[],
	args: readonly string[] = [],
): Promise<string[]> {
	const mode = MODES[target];
	const { worker } = await config({ mode, isPreview: false });
	const { id } = worker.env.DB;
	if (id === undefined) {
		throw new Error(`cloudflare.config.ts declares no DB id in mode ${mode}`);
	}
	const location = target === "local" ? ["--local"] : [];
	return ["bunx", "cf", "d1", ...command, id, ...location, ...args];
}
