import { onRequestGet, onRequestPost } from "../functions/api/messenger-webhook.js";
import {
  accountCandidates,
  accountMatch,
  allowlistHas,
  hmacHex,
  isSoaKeyword,
  psidDecision,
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

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
