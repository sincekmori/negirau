import { bindings, defineConfig, triggers } from "cf/config";

/**
 * Site identity — the values a self-hosting fork changes, together with the
 * deployments below. Pages live at https://{domain}, the API at
 * https://api.{domain} (derived in app/lib/site.ts). The Worker reads them
 * from env; the build-time generators import this object directly
 * (scripts/site-config.ts), so nothing is defined twice.
 */
export const site = {
	domain: "negirau.com",
	contactEmail: "sincekmori@gmail.com",
	copyrightHolder: "Shinsuke Mori",
};

/**
 * The runtime date every local and deployed Worker runs at; vitest.config.ts
 * imports it, so tests run against the same date.
 */
export const compatibilityDate = "2026-08-08";

/**
 * What differs per deployment. Every mode but `dev` resolves to production —
 * Vite's own `development` (dev server) and `production` (builds) included;
 * local runs use local resources either way.
 */
const deployments = {
	production: {
		name: "negirau",
		// The custom domains are the only public hosts (no workers.dev alias, no
		// preview URLs) and must belong to a zone on the account. Both attach to
		// this one Worker; the versioned API lives at the /v1 path (app/routes.ts),
		// so api.{domain}/v1 is the public base.
		domains: [site.domain, `api.${site.domain}`],
		// Daily-review nudge: 08:00 UTC = 17:00 JST mails the operator when the
		// request queue or the newest-subjects list is non-empty. Sending to a
		// verified Email Routing destination is free on every plan.
		schedules: ["0 8 * * *"],
		database: { name: "negirau", id: "12f4bd92-5dae-41ed-b6aa-43305ef30a4f" },
		rateLimitNamespaces: { ip: "1001", ipSubject: "1002" },
	},
	// The deployed development environment (`bun run deploy:dev`, `--mode dev`):
	// real edge and real D1 at https://dev.{domain}, production untouched. Its
	// canonicals still point at the real site (the worker noindexes the host).
	dev: {
		name: "negirau-dev",
		domains: [`dev.${site.domain}`],
		// No cron: only production may mail the operator. The send binding stays
		// for parity; nothing fires it without a schedule.
		schedules: [],
		database: { name: "negirau-dev", id: "3c11ba2d-00fc-4c73-bf0d-eb5eb1e4fe80" },
		rateLimitNamespaces: { ip: "2001", ipSubject: "2002" },
	},
};

export default defineConfig(({ mode }) => {
	const deployment = mode === "dev" ? deployments.dev : deployments.production;
	return {
		worker: {
			name: deployment.name,
			compatibilityDate,
			compatibilityFlags: ["nodejs_als"],
			// A path rather than a `cf-worker` import: the Bun-run generators import
			// this file, and Bun would evaluate the Worker module itself.
			entrypoint: "./workers/app.ts",
			workersDev: false,
			previewUrls: false,
			domains: deployment.domains,
			triggers: deployment.schedules.map((schedule) => triggers.scheduled({ schedule })),
			env: {
				SITE_DOMAIN: bindings.text(site.domain),
				CONTACT_EMAIL: bindings.text(site.contactEmail),
				COPYRIGHT_HOLDER: bindings.text(site.copyrightHolder),
				// Kill switch: "false" rejects every anonymous write (reactions, subject
				// creation, edit/delete requests) and runs the site read-only.
				REACTIONS_ENABLED: bindings.text<"true" | "false">("true"),
				// The Turnstile key pair is per widget: each deployed Worker holds its
				// own widget's keys as secrets, and local runs read Cloudflare's
				// always-pass test pair from .dev.vars, which can only supply secrets.
				TURNSTILE_SITE_KEY: bindings.secret(),
				TURNSTILE_SECRET_KEY: bindings.secret(),
				DB: bindings.d1(deployment.database),
				NOTIFY_EMAIL: bindings.sendEmail({}),
				// Anti-flood layer 3 (§5.6): coarse IP throttling with
				// Cloudflare-managed volatile counters. Deliberately loose — mobile
				// CGNAT puts whole event crowds behind one IP; precision is
				// Turnstile's job. The bindings may be unavailable on the free plan:
				// app code treats them as optional, and the WAF rule (layer 2,
				// configured in the dashboard) carries the load alone in that case.
				REACT_RATE_LIMIT_IP: bindings.rateLimit({
					namespace: deployment.rateLimitNamespaces.ip,
					simple: { limit: 60, period: 60 },
				}),
				REACT_RATE_LIMIT_IP_SUBJECT: bindings.rateLimit({
					namespace: deployment.rateLimitNamespaces.ipSubject,
					simple: { limit: 20, period: 60 },
				}),
				ASSETS: bindings.assets(),
			},
		},
	};
});
