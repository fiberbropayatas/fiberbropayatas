import { createRequire } from "node:module";
import {
  billingDates,
  formatBillNumber,
  matchPsids,
  within24h,
  planSend,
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

var matched = matchPsids(
  [
    { id: "c1", messenger: "https://business.facebook.com/latest/inbox/all/?asset_id=721922910999905&selected_item_id=555" },
    { id: "c2", messenger: "https://business.facebook.com/latest/inbox/all/?selected_item_id=777" },
    { id: "c3", name: "Same Name", messenger: "" }
  ],
  [
    { link: "https://www.facebook.com/721922910999905/inbox/555", participants: { data: [{ id: pageId, name: "FiberBro" }, { id: "psid-1", name: "Ana" }] } },
    { link: "/721922910999905/inbox/777", participants: { data: [{ id: pageId }, { id: "psid-2" }, { id: "psid-3" }] } },
    { link: "/721922910999905/inbox/999", participants: { data: [{ id: pageId }, { id: "psid-9", name: "Same Name" }] } }
  ],
  pageId
);
check("thread key maps to one PSID", matched.updates.filter(function (row) { return row.customerId === "c1"; })[0], {
  customerId: "c1", status: "matched", psid: "psid-1", threadKey: "555"
});
check("two participants are not guessed", matched.updates.some(function (row) { return row.customerId === "c2" && row.status === "matched"; }), false);
check("a name alone is not a match", matched.updates.some(function (row) { return row.customerId === "c3"; }), false);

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
var message = soaMessage({ name: "Juan Dela Cruz", billNumber: "20261215001411", amount: 1000, dates: dates, link: "https://fiberbro.pages.dev/soa/abc" });
check("message uses the first name and the link", message.indexOf("Hi Juan,") === 0 && message.indexOf("20261215001411") !== -1 && message.indexOf("https://fiberbro.pages.dev/soa/abc") !== -1, true);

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
