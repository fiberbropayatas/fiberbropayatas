import { deliverInvoice, lastInbound } from "../soa/deliver.js";
import { json, rpc, secretsMatch } from "../soa/http.js";
import { listPageConversations } from "../soa/conversations.js";
import {
  CRON_PAGE_LIMIT,
  PAGE_ID,
  applyResolvedMatch,
  cleanCursor,
  cronAttemptCost,
  cronContinuation,
  cronPage,
  matchCanSend,
  matchPsids,
  normalizeMode
} from "../soa/rules.js";

export async function onRequestPost(context) {
  var env = context.env || {};
  var secret = context.request.headers.get("x-soa-cron-secret") || "";
  if (!secretsMatch(secret, env.SOA_CRON_SECRET || "")) return json({ error: "Not allowed." }, 401);
  var payload = await context.request.json().catch(function () { return {}; });
  var cursor = cleanCursor(payload && payload.cursor);
  var generated = null;
  var used = 0;
  if (!cursor) {
    var created = await rpc("", "soa_guarded_generate", { p_secret: secret });
    used += 1;
    if (!created.ok) return json({ error: "Could not generate bills." }, 502);
    generated = created.body;
  }
  var roster = await rpc("", "soa_customers_for_match", { p_secret: secret });
  used += 1;
  var updates = [];
  var complete = false;
  if (roster.ok && Array.isArray(roster.body)) {
    var pages = await listPageConversations(env);
    used += pages.calls;
    var matched = matchPsids(roster.body, pages.conversations, PAGE_ID);
    updates = pages.complete ? matched.updates : matched.updates.filter(function (item) {
      return item.status === "ambiguous" || matchCanSend(item.status);
    });
    complete = pages.complete;
    if (updates.length) {
      await rpc("", "soa_save_matches", { p_secret: secret, p_rows: updates });
      used += 1;
    }
  }
  var due = await rpc("", "soa_due_today", {
    p_secret: secret,
    p_limit: CRON_PAGE_LIMIT,
    p_after: cursor
  });
  used += 1;
  if (!due.ok || !Array.isArray(due.body)) return json({ error: "Could not list today's bills." }, 502);
  var rows = due.body.map(function (row) {
    return applyResolvedMatch(row, updates, !complete);
  });
  var mode = normalizeMode(env.SOA_SEND_MODE);
  var page = cronPage(rows, mode, env.SOA_SEND_ALLOWLIST, used);
  var results = [];
  var i;
  for (i = 0; i < page.taken.length; i++) {
    var row = page.taken[i];
    var inbound = "";
    if (cronAttemptCost(row, mode, env.SOA_SEND_ALLOWLIST) === 5) {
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
  var last = page.taken.length ? page.taken[page.taken.length - 1].bill_number : "";
  var step = cronContinuation(due.body.length, page.taken.length, page.stoppedEarly, last, CRON_PAGE_LIMIT);
  return json({
    generated: generated,
    results: results,
    next_cursor: step.nextCursor,
    done: step.done
  });
}
