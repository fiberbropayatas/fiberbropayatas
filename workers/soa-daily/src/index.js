import { CRON_MAX_PASSES, readCronStep } from "../../../functions/api/soa/rules.js";

async function runDaily(env, fetchImpl) {
  var request = fetchImpl || fetch;
  var url = String(env.SOA_CRON_URL || "").replace(/\/$/, "") + "/api/cron/soa-daily";
  var cursor = "";
  var pass = 0;
  while (pass < CRON_MAX_PASSES) {
    pass += 1;
    var response;
    try {
      response = await request(url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-soa-cron-secret": env.SOA_CRON_SECRET || ""
        },
        body: JSON.stringify({ cursor: cursor })
      });
    } catch (error) {
      console.error(JSON.stringify({
        message: "soa daily request failed",
        pass: pass,
        error: String(error && error.message || error)
      }));
      return { passes: pass, done: false };
    }
    var body = await response.json().catch(function () { return null; });
    var step = readCronStep(response.ok, body, cursor);
    console.log(JSON.stringify({
      message: "soa daily batch",
      pass: pass,
      ok: !!response.ok,
      done: step.stop,
      results: body && body.results ? body.results.length : 0
    }));
    if (step.stop) return { passes: pass, done: !!(response.ok && body && body.done) };
    cursor = step.cursor;
  }
  return { passes: pass, done: false };
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runDaily(env));
  }
};

export { runDaily };
