import { deliverInvoice, lastInbound } from "../soa/deliver.js";
import { json, requireAdmin, rpc } from "../soa/http.js";
import { listPageConversations } from "../soa/conversations.js";
import {
  PAGE_ID,
  applyResolvedMatch,
  matchCanSend,
  matchPsids,
  normalizeMode
} from "../soa/rules.js";

export async function onRequestPost(context) {
  var admin = await requireAdmin(context.request);
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  var body = await context.request.json().catch(function () { return {}; });
  var invoiceId = String(body.invoice_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(invoiceId)) return json({ error: "Bill not found." }, 400);
  var loaded = await rpc(admin.access, "soa_invoice_for_send", { p_invoice: invoiceId });
  if (!loaded.ok || !loaded.body || !loaded.body.id) return json({ status: "no_match", error: "Bill not found." }, 404);
  var row = await resolveInvoice(context.env || {}, admin.access, loaded.body);
  var mode = normalizeMode(context.env && context.env.SOA_SEND_MODE);
  var inbound = "";
  if ((mode === "live" || mode === "allowlist") && matchCanSend(row.messenger_match) && row.messenger_psid) {
    inbound = await lastInbound(context.env || {}, row.messenger_psid);
  }
  var result = await deliverInvoice({
    invoice: row,
    env: context.env || {},
    access: admin.access,
    lastInbound: inbound,
    alreadySent: !!row.already_sent
  });
  return json({ status: result.status });
}

async function resolveInvoice(env, access, row) {
  var people = await rpc(access, "soa_match_customers", {});
  if (!people.ok || !Array.isArray(people.body)) return row;
  var pages = await listPageConversations(env);
  var matched = matchPsids(people.body, pages.conversations, PAGE_ID);
  var updates = pages.complete ? matched.updates : matched.updates.filter(function (item) {
    return item.status === "ambiguous" || matchCanSend(item.status);
  });
  var next = applyResolvedMatch(row, updates, !pages.complete);
  var found = updates.filter(function (item) {
    return String(item.customerId) === String(row.customer_id || "");
  })[0];
  if (found) {
    await rpc(access, "soa_save_match", {
      p_customer: found.customerId,
      p_psid: next.messenger_psid || "",
      p_thread: found.threadKey || "",
      p_status: next.messenger_match
    });
  }
  return next;
}
