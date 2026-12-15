import { deliverInvoice, lastInbound } from "../soa/deliver.js";
import { json, rpc, secretsMatch } from "../soa/http.js";
import { matchCanSend, normalizeMode } from "../soa/rules.js";

export async function onRequestPost(context) {
  var env = context.env || {};
  var secret = context.request.headers.get("x-soa-cron-secret") || "";
  if (!secretsMatch(secret, env.SOA_CRON_SECRET || "")) return json({ error: "Not allowed." }, 401);
  var generated = await rpc("", "soa_guarded_generate", { p_secret: secret });
  if (!generated.ok) return json({ error: "Could not generate bills." }, 502);
  var due = await rpc("", "soa_due_today", { p_secret: secret });
  if (!due.ok || !Array.isArray(due.body)) return json({ error: "Could not list today's bills." }, 502);
  var mode = normalizeMode(env.SOA_SEND_MODE);
  var results = [];
  var i;
  for (i = 0; i < due.body.length && i < 8; i++) {
    var row = due.body[i];
    var inbound = "";
    if ((mode === "live" || mode === "allowlist") && matchCanSend(row.messenger_match) && row.messenger_psid) {
      inbound = await lastInbound(env, row.messenger_psid);
    }
    var result = await deliverInvoice({
      invoice: row,
      env: env,
      secret: secret,
      lastInbound: inbound
    });
    results.push({ id: row.id, status: result.status });
  }
  return json({ generated: generated.body, results: results });
}
