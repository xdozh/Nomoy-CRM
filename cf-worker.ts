// Cloudflare entry: the OpenNext app plus a cron trigger for the Gmail check.
// @ts-expect-error generated at build time
import handler from "./.open-next/worker.js";

type Env = { CRON_SECRET?: string; NEXT_PUBLIC_APP_URL?: string };

export default {
  fetch: handler.fetch,
  async scheduled(_event: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    const base = env.NEXT_PUBLIC_APP_URL || "https://crm.nomoy.co";
    const req = new Request(`${base}/api/cron/gmail`, { headers: { authorization: `Bearer ${env.CRON_SECRET ?? ""}` } });
    ctx.waitUntil(handler.fetch(req, env, ctx));
  },
};
