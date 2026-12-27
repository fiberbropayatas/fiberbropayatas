import { PAGE_ID, billingDates, planSend, soaMessage, statementFromRow } from "./rules.js";
import { clean, enrichSoaBalance, rpc } from "./http.js";
import { buildSoaPdf } from "./pdf.js";

var GRAPH = "https://graph.facebook.com/v23.0/";

function pageToken(env) {
  return String(env && env.FACEBOOK_PAGE_TOKEN || "");
}

// TODO(meta): utility templates need page_utility_messaging, which this
// token does not have. Do not add message tags. RESPONSE is valid only
// inside 24 hours of the customer's last inbound message.
function graphResult(response, body, token) {
  if (response.ok) {
    return {
      ok: true,
      messageId: body && body.message_id ? String(body.message_id) : "",
      attachmentId: body && body.attachment_id ? String(body.attachment_id) : ""
    };
  }
  var err = body && body.error || {};
  return { ok: false, code: err.code ? String(err.code) : "", message: clean(err.message || "Messenger did not send the bill.", token) };
}

async function graphSend(env, psid, text) {
  var token = pageToken(env);
  var response = await fetch(GRAPH + PAGE_ID + "/messages", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({
      recipient: { id: psid },
      messaging_type: "RESPONSE",
      message: { text: text }
    })
  });
  var body = await response.json().catch(function () { return {}; });
  return graphResult(response, body, token);
}

async function graphSendFile(env, psid, fileName, bytes) {
  var token = pageToken(env);
  var form = new FormData();
  form.append("recipient", JSON.stringify({ id: psid }));
  form.append("messaging_type", "RESPONSE");
  form.append("message", JSON.stringify({ attachment: { type: "file", payload: { is_reusable: false } } }));
  form.append("filedata", new Blob([bytes], { type: "application/pdf" }), fileName);
  var response = await fetch(GRAPH + PAGE_ID + "/messages", {
    method: "POST",
    headers: { Authorization: "Bearer " + token },
    body: form
  });
  var body = await response.json().catch(function () { return {}; });
  return graphResult(response, body, token);
}

async function lastInbound(env, psid) {
  var token = pageToken(env);
  var url = GRAPH + PAGE_ID + "/conversations?user_id=" + encodeURIComponent(psid) +
    "&fields=" + encodeURIComponent("messages.limit(8){from,created_time}") + "&limit=1";
  var response = await fetch(url, { headers: { Authorization: "Bearer " + token } });
  var body = await response.json().catch(function () { return {}; });
  if (!response.ok) return "";
  var messages = (((body.data || [])[0] || {}).messages || {}).data || [];
  var best = "";
  messages.forEach(function (row) {
    if (!row || !row.created_time || !row.from || String(row.from.id) === PAGE_ID) return;
    if (String(row.created_time) > best) best = String(row.created_time);
  });
  return best;
}

async function deliverInvoice(options) {
  var row = options.invoice;
  var env = options.env || {};
  var access = options.access || "";
  var secret = options.secret || null;
  var dates = billingDates({
    due_date: row.due_date,
    period: row.period
  }, { due_date_number: row.due_date_number });
  if (!dates) return { status: "no_match" };
  var plan = planSend({
    mode: env.SOA_SEND_MODE,
    allowlist: env.SOA_SEND_ALLOWLIST,
    psid: row.messenger_psid,
    match: row.messenger_match,
    lastInbound: options.lastInbound,
    now: options.now || new Date(),
    alreadySent: !!options.alreadySent
  });
  var note = "";
  if (plan.status === "dry_run" || plan.callGraph) {
    var pdf = await buildSoaPdf(statementFromRow(await enrichSoaBalance(access, row)) || Object.assign({}, row, { dates: dates }));
    if (!pdf) return { status: "no_match" };
    note = "pdf_bytes=" + pdf.bytes.length;
    if (plan.status === "dry_run") {
      await rpc(access, "soa_log_attempt", {
        p_invoice: row.id,
        p_bill: row.bill_number,
        p_psid: row.messenger_psid || "",
        p_mode: plan.mode,
        p_status: "dry_run",
        p_message: note,
        p_secret: secret
      });
      return { status: "dry_run", pdfBytes: pdf.bytes.length };
    }
    var claimed = await rpc(access, "soa_begin_send", {
      p_invoice: row.id,
      p_bill: row.bill_number,
      p_psid: row.messenger_psid,
      p_mode: plan.mode,
      p_secret: secret
    });
    if (!claimed.ok || !claimed.body || !claimed.body.ok) return { status: "already_sent" };
    var text = soaMessage({
      name: row.name,
      billNumber: row.bill_number,
      amount: row.amount,
      dates: dates
    });
    var sent = await graphSend(env, row.messenger_psid, text);
    var file = sent.ok ? await graphSendFile(env, row.messenger_psid, pdf.fileName, pdf.bytes) : { ok: false };
    var ok = sent.ok && file.ok;
    var detail = note;
    if (sent.messageId) detail += " message_id=" + sent.messageId;
    if (file.messageId) detail += " file_message_id=" + file.messageId;
    if (file.attachmentId) detail += " attachment_id=" + file.attachmentId;
    if (!ok) detail += " " + (file.message || sent.message || "");
    await rpc(access, "soa_finish_send", {
      p_id: claimed.body.id,
      p_status: ok ? "sent" : "graph_error",
      p_code: (file.code || sent.code || ""),
      p_message: detail.slice(0, 300),
      p_secret: secret
    });
    return { status: ok ? "sent" : "graph_error" };
  }
  if (plan.status !== "already_sent") {
    await rpc(access, "soa_log_attempt", {
      p_invoice: row.id,
      p_bill: row.bill_number,
      p_psid: row.messenger_psid || "",
      p_mode: plan.mode,
      p_status: plan.status,
      p_message: "",
      p_secret: secret
    });
  }
  return { status: plan.status };
}

export { deliverInvoice, lastInbound, graphSend, graphSendFile };
