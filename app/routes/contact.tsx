// The contact page: one mailto for everything — inquiries, reports,
// takedown requests, disclosure requests. The address is the CONTACT_EMAIL
// binding from cloudflare.config.ts — site identity, not app code — and is
// never printed as text: a hand-typed mail would lose the [Negirau] subject
// prefix the operator's inbox filters on.
import { Mail } from "lucide-react";

import { ActionButton } from "~/lib/components/ActionButton";
import { appContext } from "~/lib/context";
import { messages } from "~/lib/i18n";
import { contactMailto } from "~/lib/mailto";

import type { Route } from "./+types/contact";

export function loader({ context }: Route.LoaderArgs) {
	const { env, locale } = context.get(appContext);
	return { locale, contactEmail: env.CONTACT_EMAIL };
}

export { pageHeaders as headers } from "~/lib/server/route-helpers";

export default function Contact({ loaderData }: Route.ComponentProps) {
	const { contactEmail } = loaderData;
	const m = messages(loaderData.locale);
	return (
		<>
			<title>{`${m.contactTitle} | Negirau`}</title>
			<meta name="robots" content="noindex" />
			<h1 className="text-2xl font-semibold">{m.contactTitle}</h1>
			<p className="mbs-4">{m.contactBody}</p>
			<p className="mbs-6 flex justify-end">
				<ActionButton
					href={contactMailto(contactEmail, m.contactMailSubject)}
					size="lg"
					icon={Mail}
				>
					{m.contactCta}
				</ActionButton>
			</p>
		</>
	);
}
