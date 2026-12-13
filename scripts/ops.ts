/**
 * The operator's daily review as a CLI — a thin wrapper around the exact SQL
 * the operator would otherwise run through `cf d1` by hand (no admin UI, by
 * design).
 * Costs nothing beyond the queries themselves: every statement is keyed by a
 * single subject or bounded by the request queue's size.
 *
 *   bun run ops review               # new subjects (48h) + the request queue
 *   bun run ops apply <id>           # apply the pending update request
 *   bun run ops delete <id>          # delete request -> quarantine (step 1)
 *   bun run ops finalize <id>        # quarantined -> removed (after 14 days)
 *   bun run ops restore <id>         # quarantined -> active (objection upheld)
 *   bun run ops counts <id>          # exact per-type totals (operator-only)
 *   bun run ops purge [id]           # removed -> gone: delete the rows for real
 *
 * Targets --env local | development | production. The default is development:
 * touching the production DB is a deliberate act, never a forgotten flag.
 *
 * Which subject and which SQL is decided in ops-plan.ts, where it is tested;
 * this file only runs the result.
 */

import { d1Argv } from "./d1";
import { planFromArgv, UsageError } from "./ops-plan";
import type { Target } from "./ops-plan";

interface RawResult {
	results: { columns: string[]; rows: unknown[][] };
}

/** Runs the statements as one batch and flattens every result set into rows. */
async function execute(statements: readonly string[], target: Target): Promise<object[]> {
	const batch = JSON.stringify(statements.map((sql) => ({ sql })));
	const proc = Bun.spawn(await d1Argv(target, ["raw"], [`--batch=${batch}`]), {
		stdout: "pipe",
		stderr: "pipe",
	});
	const [stdout, stderr, exitCode] = await Promise.all([
		new Response(proc.stdout).text(),
		new Response(proc.stderr).text(),
		proc.exited,
	]);
	if (exitCode !== 0) {
		// Show both streams: a CLI can report its failure on either one.
		throw new Error([stderr, stdout].filter(Boolean).join("\n").trim() || `cf exited ${exitCode}`);
	}
	const parsed = JSON.parse(stdout) as RawResult[];
	return parsed.flatMap(({ results: { columns, rows } }) =>
		rows.map((row) => Object.fromEntries(columns.map((column, index) => [column, row[index]]))),
	);
}

let plan;
try {
	plan = planFromArgv(process.argv.slice(2));
} catch (error) {
	console.error(error instanceof UsageError ? error.message : String(error));
	process.exit(1);
}
console.table(await execute(plan.statements, plan.target));
