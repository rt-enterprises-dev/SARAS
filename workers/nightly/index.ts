// A tiny separate Worker, because Cloudflare Pages cannot run timers itself.
// Every night, just after midnight in Nepal, it asks the website to mark finished subscriptions.
interface Env {
  SITE_ORIGIN: string;
  CRON_SECRET: string;
}

export default {
  async scheduled(_event: unknown, env: Env): Promise<void> {
    const res = await fetch(`${env.SITE_ORIGIN}/api/cron/daily`, { method: "POST", headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
    const body = await res.text();
    // Throwing makes the failure visible in the Cloudflare dashboard.
    if (!res.ok) throw new Error(`Nightly job failed with ${res.status}: ${body.slice(0, 200)}`);
    console.log("Nightly job:", body);
  },
};
