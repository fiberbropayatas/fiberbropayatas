import { onRequestPost } from "../functions/api/receipt-send.js";
import { receiptReplyText } from "../functions/api/messenger/webhook-rule.js";

var failed = 0;

function check(name, actual, expected) {
  var ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + JSON.stringify(actual) + "\n  want " + JSON.stringify(expected));
  } else console.log("ok " + name);
}

var receiptId = "22222222-2222-4222-8222-222222222222";
var invoiceId = "11111111-1111-4111-8111-111111111111";
var originalFetch = globalThis.fetch;
var graphSends = [];
var baseReceipt = {
  status: "ok",
  id: receiptId,
  invoice_id: invoiceId,
  receipt_no: "R-100",
  amount: 500,
  created_at: "2026-12-23T01:00:00.000Z",
  account: "FBRO1001",
  messenger_psid: "24103220085954919",
  messenger_last_interaction_at: new Date().toISOString()
};
var receiptRow = Object.assign({}, baseReceipt);

globalThis.fetch = async function (url, opts) {
  var href = String(url);
  if (href.indexOf("/rpc/is_admin") !== -1) return { ok: true, status: 200, json: async function () { return true; } };
  if (href.indexOf("/rpc/receipt_for_send") !== -1) return { ok: true, status: 200, json: async function () { return receiptRow; } };
  if (href.indexOf("/rpc/ensure_payment_receipt") !== -1) return { ok: true, status: 200, json: async function () { return { id: receiptId, receipt_no: receiptRow.receipt_no }; } };
  if (href.indexOf("/rest/v1/payments") !== -1) return { ok: true, status: 200, json: async function () { return []; } };
  if (href.indexOf("/rpc/issue_receipt_token") !== -1) return { ok: true, status: 200, json: async function () { return "b".repeat(64); } };
  if (href.indexOf("/messages") !== -1) {
    var payload = opts && opts.body && typeof opts.body === "string" ? JSON.parse(opts.body) : { attachment: true };
    graphSends.push(payload);
    return { ok: true, status: 200, json: async function () { return { message_id: "mid.2", attachment_id: "att.2" }; } };
  }
  return { ok: true, status: 200, json: async function () { return {}; } };
};

var unsigned = await onRequestPost({
  request: new Request("https://fiberbro.pages.dev/api/receipt-send", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ receiptId: receiptId })
  }),
  env: { SOA_SEND_MODE: "allowlist", SOA_SEND_ALLOWLIST: "24103220085954919", FACEBOOK_PAGE_TOKEN: "page-token" }
});
check("receipt send requires admin sign-in", unsigned.status, 401);

async function sendReceipt(env, row) {
  receiptRow = row;
  graphSends = [];
  var response = await onRequestPost({
    request: new Request("https://fiberbro.pages.dev/api/receipt-send", {
      method: "POST",
      headers: { Authorization: "Bearer admin-token", "content-type": "application/json" },
      body: JSON.stringify({ receiptId: receiptId })
    }),
    env: env
  });
  return { status: response.status, body: await response.json(), sends: graphSends.slice() };
}

var allowEnv = { SOA_SEND_MODE: "allowlist", SOA_SEND_ALLOWLIST: "24103220085954919", FACEBOOK_PAGE_TOKEN: "page-token" };
var sent = await sendReceipt(allowEnv, Object.assign({}, baseReceipt, { messenger_last_interaction_at: new Date().toISOString() }));
check("staff receipt send inside 24h is sent", sent.body.status, "sent");
check("receipt reply uses RESPONSE", sent.sends[0] && sent.sends[0].messaging_type, "RESPONSE");
check("receipt reply includes the private receipt link", sent.sends[0] && sent.sends[0].message.text.indexOf("/receipt/" + "b".repeat(64)) !== -1, true);
check("receipt send also attaches the receipt PDF", sent.sends.length, 2);

var blocked = await sendReceipt(allowEnv, Object.assign({}, baseReceipt, { messenger_psid: "", messenger_last_interaction_at: new Date().toISOString() }));
check("receipt send without a linked Messenger is blocked", blocked.body.status, "no_match");
check("receipt send without a linked Messenger messages nobody", blocked.sends.length, 0);

var outside = await sendReceipt(allowEnv, Object.assign({}, baseReceipt, { messenger_last_interaction_at: "2026-12-01T00:00:00.000Z" }));
check("receipt send outside 24h is blocked", outside.body.status, "outside_24h_window");
check("outside 24h receipt send messages nobody", outside.sends.length, 0);

var off = await sendReceipt(Object.assign({}, allowEnv, { SOA_SEND_MODE: "off" }), Object.assign({}, baseReceipt, { messenger_last_interaction_at: new Date().toISOString() }));
check("staff receipt send works even when automatic send mode is off", off.body.status, "sent");
check("staff receipt send still messages the customer", off.sends.length, 2);

check("receipt reply stays in English", receiptReplyText({ receiptNo: "R-100", account: "FBRO1001", amount: "₱500.00", date: "2026-12-23" }, "https://fiberbro.pages.dev/receipt/abc").indexOf("Receipt: R-100") !== -1, true);

globalThis.fetch = originalFetch;

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
