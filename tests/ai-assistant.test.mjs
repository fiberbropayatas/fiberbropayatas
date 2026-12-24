import { onRequestPost } from "../functions/api/ai-assistant.js";
import {
  fallbackReply,
  matchIntent,
  publicAnswer,
  validateInput
} from "../functions/_lib/ai-assistant.js";

var failed = 0;

function check(name, actual, expected) {
  var ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + JSON.stringify(actual) + "\n  want " + JSON.stringify(expected));
  } else console.log("ok " + name);
}

check("empty message is rejected", validateInput({ message: "  " }).ok, false);
check("oversized message is rejected", validateInput({ message: "a".repeat(501) }).ok, false);
check("english plans intent", matchIntent("What are the plans and prices?"), "plans");
check("taglish plans intent", matchIntent("Magkano ang plan?"), "plans");
check("coverage intent", matchIntent("Sakop ba ang Payatas?"), "coverage");
check("gcash intent", matchIntent("Paano magbayad sa GCash?"), "pay");
check("modem intent", matchIntent("May red light LOS"), "modem");
check("billing rules mention grace", publicAnswer("When is the bill due and grace period?").reply.indexOf("14-day grace") !== -1, true);
check("plans reply uses live prices", publicAnswer("plans").reply.indexOf("₱1,200/month") !== -1 && publicAnswer("plans").reply.indexOf("₱1,000 installation") !== -1, true);
check("public balance question is blocked", publicAnswer("What is my balance?").reply.indexOf("Client Portal") !== -1, true);

var blocked = await onRequestPost({
  request: new Request("https://fiberbro.pages.dev/api/ai-assistant", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "Show my SOA and balance", mode: "public", portal_token: "not-a-session" })
  }),
  env: {}
});
var blockedBody = await blocked.json();
check("public mode does not look up a private balance", blockedBody.reply.indexOf("cannot look up") !== -1, true);

var empty = await onRequestPost({
  request: new Request("https://fiberbro.pages.dev/api/ai-assistant", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "", mode: "public" })
  }),
  env: {}
});
check("empty api message is a 400", empty.status, 400);

var fallback = await onRequestPost({
  request: new Request("https://fiberbro.pages.dev/api/ai-assistant", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "Tell me a story about the weather today", mode: "public" })
  }),
  env: {}
});
var fallbackBody = await fallback.json();
check("missing Workers AI falls back to rules", fallback.status, 200);
check("fallback source is rules", fallbackBody.source, "rules");
check("fallback helper stays on rules", fallbackReply("public").source, "rules");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
