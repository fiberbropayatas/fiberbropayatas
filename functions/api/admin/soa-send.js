import { deliverInvoice, lastInbound } from "../soa/deliver.js";
import { json, requireAdmin, rpc } from "../soa/http.js";
import { matchCanSend, normalizeMode } from "../soa/rules.js";

export async function onRequestPost(context) {
  var admin = await requireAdmin(context.request);
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  var body = await context.request.json().catch(function () { return {}; });
  var invoiceId = String(body.invoice_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(invoiceId)) return json({ error: "Bill not found." }, 400);
  var loaded = await rpc(admin.access, "soa_invoice_for_send", { p_invoice: invoiceId });
  if (!loaded.ok || !loaded.body || !loaded.body.id) return json({ status: "no_match", error: "Bill not found." }, 404);
  var row = loaded.body;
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
