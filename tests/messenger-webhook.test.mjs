import { onRequestGet, onRequestPost } from "../functions/api/messenger-webhook.js";
import {
  accountCandidates,
  accountMatch,
  allowlistHas,
  hmacHex,
  inboundEvents,
  isSoaKeyword,
  keywordSendPlan,
  psidDecision,
  receiptSendPlan,
  soaReplyText,
  uniqueFacebookMatch
} from "../functions/api/messenger/webhook-rule.js";

var failed = 0;

function check(name, actual, expected) {
  var ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + JSON.stringify(actual) + "\n  want " + JSON.stringify(expected));
  } else console.log("ok " + name);
}

var verify = "verify-token-value";
var missing = await onRequestGet({
  request: new Request("https://fiberbro.pages.dev/api/messenger-webhook?hub.mode=subscribe&hub.verify_token=verify-token-value&hub.challenge=12345"),
  env: {}
});
check("missing verify token fails closed", missing.status, 503);

var bad = await onRequestGet({
  request: new Request("https://fiberbro.pages.dev/api/messenger-webhook?hub.mode=subscribe&hub.verify_token=wrong-token-value&hub.challenge=12345"),
  env: { META_WEBHOOK_VERIFY_TOKEN: verify }
});
check("wrong verify token is forbidden", bad.status, 403);

var good = await onRequestGet({
  request: new Request("https://fiberbro.pages.dev/api/messenger-webhook?hub.mode=subscribe&hub.verify_token=verify-token-value&hub.challenge=12345"),
  env: { META_WEBHOOK_VERIFY_TOKEN: verify }
});
check("valid verify returns the challenge", good.status, 200);
check("challenge is plain text", await good.text(), "12345");

var body = JSON.stringify({ object: "page", entry: [] });
var noSecret = await onRequestPost({
  request: new Request("https://fiberbro.pages.dev/api/messenger-webhook", { method: "POST", body: body }),
  env: {}
});
check("missing app secret fails closed", noSecret.status, 503);

var unsigned = await onRequestPost({
  request: new Request("https://fiberbro.pages.dev/api/messenger-webhook", { method: "POST", body: body }),
  env: { META_APP_SECRET: "app-secret-value" }
});
check("missing signature is forbidden", unsigned.status, 403);

var badSig = await onRequestPost({
  request: new Request("https://fiberbro.pages.dev/api/messenger-webhook", {
    method: "POST",
    headers: { "X-Hub-Signature-256": "sha256=00" },
    body: body
  }),
  env: { META_APP_SECRET: "app-secret-value" }
});
check("invalid signature is forbidden", badSig.status, 403);

var signature = await hmacHex("app-secret-value", new TextEncoder().encode(body));
var signed = await onRequestPost({
  request: new Request("https://fiberbro.pages.dev/api/messenger-webhook", {
    method: "POST",
    headers: { "X-Hub-Signature-256": "sha256=" + signature },
    body: body
  }),
  env: { META_APP_SECRET: "app-secret-value" }
});
check("valid signature is accepted", signed.status, 200);
check("valid signature returns event received", await signed.text(), "EVENT_RECEIVED");

var customers = [
  { id: "a", stage: "active", account_number: "FBRO1001", facebook_name: "Ana Cruz", messenger_psid: "" },
  { id: "b", stage: "active", account_number: "FBRO1002", facebook_name: "Shared Face", messenger_psid: "111" },
  { id: "c", stage: "active", account_number: "100200", facebook_name: "Shared Face", messenger_psid: "" },
  { id: "d", stage: "archived", account_number: "FBRO1003", facebook_name: "Old Face", messenger_psid: "" }
];
check("account number is read from the message", accountCandidates("my account fbro1001 thanks", ""), ["FBRO1001"]);
check("referral ref is an account number", accountCandidates("", "FBRO1001"), ["FBRO1001"]);
check("account match finds one customer", accountMatch(customers, ["FBRO1001"]).customer.id, "a");
check("unique facebook name matches", uniqueFacebookMatch(customers, "Ana Cruz").customer.id, "a");
check("duplicate facebook name does not match", uniqueFacebookMatch(customers, "Shared Face").status, "ambiguous");
check("archived facebook name does not match", uniqueFacebookMatch(customers, "Old Face").status, "no_match");
check("empty psid can be saved", psidDecision("", "999"), "save");
check("same psid is kept", psidDecision("999", "999"), "same");
check("different psid is a conflict", psidDecision("111", "999"), "conflict");
check("demo allowlist accepts Jackie", allowlistHas("", "24103220085954919"), true);
check("other psid is not allowlisted", allowlistHas("", "999"), false);
check("soa keyword is exact", isSoaKeyword(" soa "), true);
check("soa inside a sentence is not the keyword", isSoaKeyword("please send soa"), false);
check("get soa postback is the keyword", isSoaKeyword("GET_SOA"), true);
check("missing send mode defaults to allowlist", keywordSendPlan("", "", "24103220085954919").send, true);
check("off mode does not send the keyword reply", keywordSendPlan("off", "24103220085954919", "24103220085954919").status, "off");
check("allowlist mode sends only Jackie", keywordSendPlan("allowlist", "24103220085954919", "24103220085954919").send, true);
check("allowlist mode blocks another psid", keywordSendPlan("allowlist", "24103220085954919", "999").status, "not_allowlisted");
check("live mode still blocks a non-allowlisted psid", keywordSendPlan("live", "24103220085954919", "999").status, "not_allowlisted");
check("receipt send outside 24h is blocked", receiptSendPlan("allowlist", "24103220085954919", "24103220085954919", "2026-12-20T00:00:00.000Z", new Date("2026-12-23T00:00:00.000Z")).status, "outside_24h_window");
check("receipt send inside 24h is allowed for Jackie", receiptSendPlan("allowlist", "24103220085954919", "24103220085954919", "2026-12-22T23:00:00.000Z", new Date("2026-12-23T00:00:00.000Z")).send, true);
check("soa reply stays in English", soaReplyText({ account: "FBRO1001", period: "2026-12", amount: "₱500.00", due: "2026-12-15" }, "https://fiberbro.pages.dev/soa/abc").indexOf("Account: FBRO1001") !== -1, true);

var postback = inboundEvents({
  object: "page",
  entry: [{
    id: "721922910999905",
    messaging: [{ sender: { id: "24103220085954919" }, timestamp: 1766500000000, postback: { payload: "GET_SOA" } }]
  }]
});
check("postback payload is captured as text", postback[0] && postback[0].text, "GET_SOA");

var originalFetch = globalThis.fetch;
var graphSends = [];
var invoiceId = "11111111-1111-4111-8111-111111111111";
globalThis.fetch = async function (url, opts) {
  var href = String(url);
  if (href.indexOf("/messages") !== -1) {
    graphSends.push(JSON.parse(opts.body));
    return { ok: true, json: async function () { return { message_id: "mid.1" }; } };
  }
  if (href.indexOf("fields=name") !== -1) return { ok: true, json: async function () { return { name: "Jackie" }; } };
  if (href.indexOf("/rpc/messenger_soa_for_psid") !== -1) {
    return { ok: true, json: async function () {
      return { status: "ok", invoice_id: invoiceId, bill_number: "B1", account: "FBRO1001", period: "2026-12", amount: 500, previous_balance: 0, due: "2026-12-15" };
    } };
  }
  if (href.indexOf("/rpc/issue_soa_token") !== -1) return { ok: true, json: async function () { return "a".repeat(64); } };
  return { ok: true, json: async function () { return {}; } };
};

async function signedPost(psid, text, env) {
  var payload = JSON.stringify({
    object: "page",
    entry: [{
      id: "721922910999905",
      messaging: [{ sender: { id: psid }, timestamp: Date.now(), message: { text: text } }]
    }]
  });
  var signature = await hmacHex("app-secret-value", new TextEncoder().encode(payload));
  return onRequestPost({
    request: new Request("https://fiberbro.pages.dev/api/messenger-webhook", {
      method: "POST",
      headers: { "X-Hub-Signature-256": "sha256=" + signature },
      body: payload
    }),
    env: env
  });
}

var allowEnv = {
  META_APP_SECRET: "app-secret-value",
  SOA_CRON_SECRET: "cron-secret-value-16",
  FACEBOOK_PAGE_TOKEN: "page-token",
  SOA_SEND_MODE: "allowlist",
  SOA_SEND_ALLOWLIST: "24103220085954919"
};
graphSends = [];
var jackie = await signedPost("24103220085954919", "SOA", allowEnv);
check("allowlisted soa keyword is accepted", jackie.status, 200);
check("allowlisted soa keyword sends one reply", graphSends.length, 1);
check("keyword reply uses RESPONSE", graphSends[0] && graphSends[0].messaging_type, "RESPONSE");
check("keyword reply includes the private soa link", graphSends[0] && graphSends[0].message.text.indexOf("/soa/" + "a".repeat(64)) !== -1, true);
check("keyword reply includes the account number", graphSends[0] && graphSends[0].message.text.indexOf("Account: FBRO1001") !== -1, true);

graphSends = [];
await signedPost("99999999999999999", "SOA", allowEnv);
check("non-allowlisted soa keyword sends nothing", graphSends.length, 0);

graphSends = [];
await signedPost("24103220085954919", "SOA", Object.assign({}, allowEnv, { SOA_SEND_MODE: "off" }));
check("off mode sends nothing for the soa keyword", graphSends.length, 0);

globalThis.fetch = originalFetch;

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
