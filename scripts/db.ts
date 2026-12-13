/**
 * The local database behind `bun run dev` and `preview` (and so e2e and a11y):
 *
 *   bun run db:migrate   # apply migrations/ to the local simulation
 *   bun run db:seed      # load the launch subjects (scripts/seed/dev-seed.sql)
 *
 * Reset by deleting .cloudflare/state and running both again.
 */

import { d1Argv } from "./d1";

const [task] = process.argv.slice(2);
let argv: string[];
if (task === "migrate") {
	argv = await d1Argv("local", ["migrations", "apply"]);
} else if (task === "seed") {
	const seed = await Bun.file(new URL("seed/dev-seed.sql", import.meta.url)).text();
	argv = await d1Argv("local", ["raw"], [`--sql=${seed}`]);
} else {
	console.error("usage: bun run scripts/db.ts <migrate|seed>");
	process.exit(1);
}
const proc = Bun.spawn(argv, { stdout: "inherit", stderr: "inherit" });
process.exit(await proc.exited);
