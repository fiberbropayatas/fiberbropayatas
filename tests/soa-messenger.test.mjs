import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { onRequestPost as sendSoa } from "../functions/api/admin/soa-send.js";
import {
  applyResolvedMatch,
  billingDates,
  formatBillNumber,
  matchPsids,
  messengerStatusLabel,
  planSend,
  within24h,
  soaMessage,
  renderSoaPage,
  tokenShapeOk
} from "../functions/api/soa/rules.js";

var require = createRequire(import.meta.url);
var soa = require("../assets/js/soa.js");
var failed = 0;

function check(name, actual, expected) {
  var ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + JSON.stringify(actual) + "\n  want " + JSON.stringify(expected));
  } else console.log("ok " + name);
}

var pageId = "721922910999905";
var december = { due_date: "2026-12-20", period: "2026-12" };
var customer = { due_date_number: 20 };
check("bill number keeps the running sequence", formatBillNumber("2026-12-15", 1411), "20261215001411");
check("soa dates match the statement builder", billingDates(december, customer), soa.billingDates(december, customer));

function byId(result, id) {
  return result.updates.filter(function (row) { return row.customerId === id; })[0];
}
var pageTalk = { id: pageId, name: "FiberBro" };
var unique = matchPsids(
  [
    { id: "ana", name: "Ana Reyes", facebook_name: "Ana  Cruz" },
    { id: "stored", name: "Other Person", facebook_name: "Kept Name", messenger_psid: "psid-kept" },
    { id: "blank", name: "Maria Santos", facebook_name: "" },
    { id: "dup-a", name: "Real Name A", facebook_name: "Shared Face" },
    { id: "dup-b", name: "Real Name B", fb_account: "shared   face" },
    { id: "named", name: "Juan Dela Cruz", facebook_name: "Juan On Facebook" }
  ],
  [
    { participants: { data: [pageTalk, { id: "psid-ana", name: "ana cruz" }] } },
    { participants: { data: [pageTalk, { id: "psid-maria", name: "María Santos" }] } },
    { participants: { data: [pageTalk, { id: "psid-shared-1", name: "Shared Face" }, { id: "psid-juan", name: "Juan Dela Cruz" }] } },
    { participants: { data: [pageTalk, { id: "psid-shared-2", name: "Shared Face" }] } }
  ],
  pageId
);
check("unique Facebook name matches the participant", byId(unique, "ana"), {
  customerId: "ana", status: "facebook_name", psid: "psid-ana", threadKey: "", method: "facebook_name"
});
check("accents and extra spaces still match", byId(unique, "blank").status, "customer_name");
check("blank Facebook name falls back to a unique customer name", byId(unique, "blank").psid, "psid-maria");
check("a stored PSID is kept first", byId(unique, "stored"), {
  customerId: "stored", status: "stored_psid", psid: "psid-kept", threadKey: "", method: "stored_psid"
});
check("duplicate Facebook names are ambiguous", byId(unique, "dup-a").status, "ambiguous");
check("the other duplicate Facebook name is not guessed", byId(unique, "dup-b").psid, "");
check("customer name does not win when a Facebook name is set", byId(unique, "named").status, "no_match");
var storedDuplicate = matchPsids(
  [
    { id: "dup-kept", name: "A", facebook_name: "Shared Face", messenger_psid: "psid-kept" },
    { id: "dup-other", name: "B", facebook_name: "Shared Face" }
  ],
  [{ participants: { data: [pageTalk, { id: "psid-shared", name: "Shared Face" }] } }],
  pageId
);
check("a stored PSID does not send a duplicate Facebook name", byId(storedDuplicate, "dup-kept"), {
  customerId: "dup-kept", status: "ambiguous", psid: "", threadKey: "", method: "ambiguous"
});
check("duplicate Facebook name label", messengerStatusLabel("ambiguous"), "duplicate FB name");
check("matched Facebook name label", messengerStatusLabel("facebook_name"), "matched");
check("missing match label", messengerStatusLabel(""), "no match");
var blocked = applyResolvedMatch({
  customer_id: "dup-kept",
  messenger_psid: "psid-kept",
  messenger_match: "stored_psid"
}, storedDuplicate.updates, false);
check("send resolution clears a duplicate Facebook name", blocked.messenger_psid, "");
check("a duplicate Facebook name is not sent", planSend({
  mode: "allowlist",
  allowlist: "psid-kept",
  psid: blocked.messenger_psid,
  match: blocked.messenger_match,
  lastInbound: "2026-12-15T10:00:00Z",
  now: new Date("2026-12-15T12:00:00Z")
}).callGraph, false);
var allow = planSend({
  mode: "allowlist",
  allowlist: "",
  psid: "psid-ana",
  match: "facebook_name",
  lastInbound: "2026-12-15T10:00:00Z",
  now: new Date("2026-12-15T12:00:00Z")
});
check("an empty allowlist does not send a Facebook name match", allow.callGraph, false);

var now = new Date("2026-12-15T12:00:00Z");
check("inside 24 hours", within24h("2026-12-15T00:30:00Z", now), true);
check("outside 24 hours", within24h("2026-12-14T11:00:00Z", now), false);

var ready = { psid: "psid-1", match: "matched", lastInbound: "2026-12-15T10:00:00Z", now: now, alreadySent: false };
check("off does not send", planSend(Object.assign({ mode: "off" }, ready)).callGraph, false);
check("dry run does not send", planSend(Object.assign({ mode: "dry_run" }, ready)).status, "dry_run");
check("allowlist blocks other PSIDs", planSend(Object.assign({ mode: "allowlist", allowlist: "other" }, ready)).status, "not_allowlisted");
check("allowlist can send", planSend(Object.assign({ mode: "allowlist", allowlist: "psid-1" }, ready)).callGraph, true);
check("live outside the window does not send", planSend({ mode: "live", psid: "psid-1", match: "matched", lastInbound: "2026-12-13T00:00:00Z", now: now }).status, "outside_24h");
check("a sent invoice is not sent again", planSend(Object.assign({}, ready, { mode: "live", alreadySent: true })), { status: "already_sent", callGraph: false, mode: "live" });

var dates = billingDates(december, customer);
var message = soaMessage({ name: "Juan Dela Cruz", billNumber: "20261215001411", amount: 1000, dates: dates });
check("message names the bill and has no statement link", message.indexOf("Hi Juan,") === 0 && message.indexOf("bill 20261215001411") !== -1 && message.indexOf("/soa/") === -1, true);

var html = renderSoaPage({
  customer: { name: "Juan Dela Cruz", account_number: "FB-1020", due_date_number: 20 },
  invoice: { bill_number: "20261215001411", due_date: "2026-12-20", period: "2026-12", amount: 1000, previous_balance: 0, status: "unpaid" }
});
check("public statement heading is STATEMENT OF ACCOUNT", html.indexOf("STATEMENT OF ACCOUNT") !== -1, true);
check("public statement does not say SERVICE INVOICE", html.indexOf("SERVICE INVOICE") === -1, true);
check("public statement says Bill number", html.indexOf("Bill number:") !== -1, true);
check("public statement does not say Invoice number", html.indexOf("Invoice number") === -1, true);
check("public statement says Billing Period", html.indexOf("Billing Period:") !== -1, true);
check("public statement says Bill Date", html.indexOf("Bill Date:") !== -1, true);
check("public statement does not say Invoice Period", html.indexOf("Invoice Period") === -1, true);
check("public statement does not say Invoice Date", html.indexOf("Invoice Date") === -1, true);
check("public statement shows the due-day period", html.indexOf("November 21, 2026 to December 20, 2026") !== -1, true);
check("public statement shows the invoice date", html.indexOf("December 10, 2026") !== -1, true);
check("public statement shows the grace end", html.indexOf("January 3, 2027") !== -1, true);
check("public statement does not include another customer", html.indexOf("Maria Santos") === -1, true);
check("short tokens are rejected", tokenShapeOk("abc"), false);
check("a 64 character token is accepted", tokenShapeOk("a".repeat(64)), true);

var invoiceId = "00000000-0000-4000-8000-000000000001";
var customerId = "00000000-0000-4000-8000-000000000002";
var otherId = "00000000-0000-4000-8000-000000000003";
var sendCalls = [];
var previousFetch = globalThis.fetch;
globalThis.fetch = async function (url, init) {
  var target = String(url);
  var body = init && init.body ? JSON.parse(init.body) : null;
  sendCalls.push({ url: target, body: body });
  if (target.indexOf("/is_admin") !== -1) return { ok: true, json: async function () { return true; } };
  if (target.indexOf("/soa_invoice_for_send") !== -1) {
    return { ok: true, json: async function () { return {
      id: invoiceId,
      customer_id: customerId,
      bill_number: "20261215000001",
      amount: 1000,
      due_date: "2026-12-20",
      period: "2026-12",
      name: "Ana",
      due_date_number: 20,
      facebook_name: "Shared Face",
      messenger_psid: "psid-kept",
      messenger_match: "stored_psid",
      already_sent: false
    }; } };
  }
  if (target.indexOf("/soa_match_customers") !== -1) {
    return { ok: true, json: async function () { return [
      { id: customerId, name: "Ana", facebook_name: "Shared Face", messenger_psid: "psid-kept" },
      { id: otherId, name: "Ben", facebook_name: "Shared Face" }
    ]; } };
  }
  if (target.indexOf("/soa_save_match") !== -1 || target.indexOf("/soa_log_attempt") !== -1) {
    return { ok: true, json: async function () { return null; } };
  }
  if (target.indexOf("graph.facebook.com") !== -1) return { ok: true, json: async function () { return { data: [] }; } };
  return { ok: false, status: 500, json: async function () { return { error: "unexpected" }; } };
};
var sent = await sendSoa({
  env: { SOA_SEND_MODE: "allowlist", SOA_SEND_ALLOWLIST: "psid-kept" },
  request: new Request("https://fiberbro.pages.dev/api/admin/soa-send", {
    method: "POST",
    headers: { Authorization: "Bearer admin-token", "content-type": "application/json" },
    body: JSON.stringify({ invoice_id: invoiceId })
  })
});
var sentBody = await sent.json();
check("Send SOA skips a duplicate Facebook name", sentBody.status, "no_match");
check("Send SOA does not message a duplicate Facebook name", sendCalls.some(function (call) {
  return call.url.indexOf("graph.facebook.com") !== -1;
}), false);
check("Send SOA stores the duplicate Facebook name", sendCalls.some(function (call) {
  return call.url.indexOf("/soa_save_match") !== -1 && call.body.p_status === "ambiguous" && call.body.p_psid === "";
}), true);
var billing = readFileSync(new URL("../admin/admin.js", import.meta.url), "utf8");
check("billing rows show the Facebook name and match status", billing.indexOf("function messengerStatusLabel") !== -1 && billing.indexOf('return "duplicate FB name"') !== -1 && billing.indexOf('return "matched"') !== -1 && billing.indexOf('return "no match"') !== -1 && billing.indexOf("facebook_name, fb_account, messenger_match") !== -1, true);
globalThis.fetch = previousFetch;

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
