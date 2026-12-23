import { json, requireAdmin, rpc } from "./soa/http.js";
import { graphSend } from "./soa/deliver.js";
import { peso } from "./soa/rules.js";
import { receiptReplyText, receiptSendPlan } from "./messenger/webhook-rule.js";

function uuidOk(value) {
  return /^[0-9a-f-]{36}$/i.test(String(value || ""));
}

export async function onRequestPost(context) {
  var admin = await requireAdmin(context.request);
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  var body = await context.request.json().catch(function () { return {}; });
  var receiptId = String(body.receiptId || body.receipt_id || "");
  var paymentId = String(body.paymentId || body.payment_id || "");
  var invoiceId = String(body.invoiceId || body.invoice_id || "");
  if (!uuidOk(receiptId) && !uuidOk(paymentId) && !uuidOk(invoiceId)) return json({ status: "not_found" }, 400);

  var loaded = await rpc(admin.access, "receipt_for_send", {
    p_receipt: uuidOk(receiptId) ? receiptId : null,
    p_payment: uuidOk(paymentId) ? paymentId : null,
    p_invoice: uuidOk(invoiceId) ? invoiceId : null
  });
  if (!loaded.ok || !loaded.body || !loaded.body.id) return json({ status: "not_found" }, 404);
  var row = loaded.body;
  if (!row.messenger_psid) return json({ status: "no_match" });
  var env = context.env || {};
  var plan = receiptSendPlan(env.SOA_SEND_MODE, env.SOA_SEND_ALLOWLIST, row.messenger_psid, row.messenger_last_interaction_at, new Date());
  if (!plan.send) {
    if (row.invoice_id) {
      await rpc(admin.access, "soa_log_attempt", {
        p_invoice: row.invoice_id,
        p_bill: row.receipt_no || "",
        p_psid: row.messenger_psid || "",
        p_mode: plan.mode || "allowlist",
        p_status: plan.status,
        p_message: "receipt"
      });
    }
    return json({ status: plan.status });
  }
  var token = await rpc(admin.access, "issue_receipt_token", { p_receipt: row.id });
  var raw = token.ok ? String(token.body || "") : "";
  if (!/^[a-f0-9]{64}$/.test(raw)) return json({ status: "no_link" }, 502);
  var origin = new URL(context.request.url).origin;
  var text = receiptReplyText({
    receiptNo: row.receipt_no,
    account: row.account,
    amount: peso(row.amount),
    date: String(row.created_at || "").slice(0, 10)
  }, origin + "/receipt/" + raw);
  var sent = await graphSend(env, row.messenger_psid, text);
  if (row.invoice_id) {
    await rpc(admin.access, "soa_log_attempt", {
      p_invoice: row.invoice_id,
      p_bill: row.receipt_no || "",
      p_psid: row.messenger_psid || "",
      p_mode: plan.mode || "allowlist",
      p_status: sent.ok ? "receipt_sent" : "graph_error",
      p_message: sent.ok ? "receipt" : (sent.message || "receipt")
    });
  }
  return json({ status: sent.ok ? "sent" : "graph_error" });
}
