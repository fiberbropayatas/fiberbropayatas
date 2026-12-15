import { createRequire } from "node:module";
import {
  billingDates,
  formatBillNumber,
  matchPsids,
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
check("public statement shows the due-day period", html.indexOf("November 21, 2026 to December 20, 2026") !== -1, true);
check("public statement shows the invoice date", html.indexOf("December 10, 2026") !== -1, true);
check("public statement shows the grace end", html.indexOf("January 3, 2027") !== -1, true);
check("public statement does not include another customer", html.indexOf("Maria Santos") === -1, true);
check("short tokens are rejected", tokenShapeOk("abc"), false);
check("a 64 character token is accepted", tokenShapeOk("a".repeat(64)), true);

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
