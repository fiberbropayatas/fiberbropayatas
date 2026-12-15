export default {
  async scheduled(event, env, ctx) {
    var url = String(env.SOA_CRON_URL || "").replace(/\/$/, "") + "/api/cron/soa-daily";
    ctx.waitUntil(fetch(url, {
      method: "POST",
      headers: { "x-soa-cron-secret": env.SOA_CRON_SECRET || "" }
    }));
  }
};
