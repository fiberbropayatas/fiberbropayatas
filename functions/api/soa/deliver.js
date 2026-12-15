import { PAGE_ID, billingDates, planSend, soaMessage, tokenShapeOk } from "./rules.js";
import { clean, rpc } from "./http.js";

var GRAPH = "https://graph.facebook.com/v23.0/";

function pageToken(env) {
  return String(env && env.FACEBOOK_PAGE_TOKEN || "");
}

// TODO(meta): utility templates need page_utility_messaging, which this
// token does not have. Do not add message tags. RESPONSE is valid only
// inside 24 hours of the customer's last inbound message.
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
  if (response.ok) return { ok: true };
  var err = body && body.error || {};
  return { ok: false, code: err.code ? String(err.code) : "", message: clean(err.message || "Messenger did not send the bill.", token) };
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
  if (!plan.callGraph) {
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
  var claimed = await rpc(access, "soa_begin_send", {
    p_invoice: row.id,
    p_bill: row.bill_number,
    p_psid: row.messenger_psid,
    p_mode: plan.mode,
    p_secret: secret
  });
  if (!claimed.ok || !claimed.body || !claimed.body.ok) return { status: "already_sent" };
  var origin = String(env.SOA_PUBLIC_ORIGIN || "https://fiberbro.pages.dev").replace(/\/$/, "");
  var issued = await rpc(access, "issue_soa_token", { p_invoice: row.id, p_secret: secret });
  if (!issued.ok || !tokenShapeOk(issued.body)) {
    await rpc(access, "soa_finish_send", {
      p_id: claimed.body.id,
      p_status: "graph_error",
      p_code: "",
      p_message: "Could not create the statement link.",
      p_secret: secret
    });
    return { status: "graph_error" };
  }
  var text = soaMessage({
    name: row.name,
    billNumber: row.bill_number,
    amount: row.amount,
    dates: dates,
    link: origin + "/soa/" + issued.body
  });
  var sent = await graphSend(env, row.messenger_psid, text);
  await rpc(access, "soa_finish_send", {
    p_id: claimed.body.id,
    p_status: sent.ok ? "sent" : "graph_error",
    p_code: sent.code || "",
    p_message: sent.message || "",
    p_secret: secret
  });
  return { status: sent.ok ? "sent" : "graph_error" };
}

export { deliverInvoice, lastInbound, graphSend };
