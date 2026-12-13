import path from "node:path";

import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

import { compatibilityDate } from "./cloudflare.config.ts";

const migrations = await readD1Migrations(path.join(import.meta.dirname, "migrations"));

export default defineConfig({
	plugins: [
		// Bindings are declared directly instead of loading cloudflare.config.ts
		// (`config: true`): tests pin their own site identity and Turnstile keys,
		// run without the ratelimit bindings the app treats as optional, and must
		// not boot the React Router Worker entrypoint.
		cloudflareTest({
			miniflare: {
				compatibilityDate,
				d1Databases: ["DB"],
				bindings: {
					SITE_DOMAIN: "negirau.test",
					CONTACT_EMAIL: "test@negirau.test",
					REACTIONS_ENABLED: "true",
					TURNSTILE_SITE_KEY: "test-site-key",
					TURNSTILE_SECRET_KEY: "test-secret-key",
					TEST_MIGRATIONS: migrations,
				},
			},
		}),
	],
	resolve: {
		// Tests run without the app's vite plugins, so the ~ alias is mapped by hand.
		alias: { "~": path.resolve(import.meta.dirname, "app") },
	},
	test: {
		include: ["tests/**/*.test.ts"],
		setupFiles: ["tests/apply-migrations.ts"],
	},
});
