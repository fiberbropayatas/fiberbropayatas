import { onRequestPost } from "../functions/api/cron/soa-daily.js";
import {
  CRON_MAX_PASSES,
  CRON_PAGE_LIMIT,
  CRON_SUBREQUEST_CAP,
  cronAttemptCost,
  cronContinuation,
  cronPage,
  cronSkipsInvoice,
  readCronStep
} from "../functions/api/soa/rules.js";
import { runDaily } from "../workers/soa-daily/src/index.js";

var failed = 0;

function check(name, actual, expected) {
  var ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + JSON.stringify(actual) + "\n  want " + JSON.stringify(expected));
  } else console.log("ok " + name);
}

function bill(n, extra) {
  return Object.assign({
    id: "00000000-0000-4000-8000-" + String(n).padStart(12, "0"),
    bill_number: "20261215" + String(n).padStart(6, "0"),
    amount: 1000,
    due_date: "2026-12-20",
    period: "2026-12",
    previous_balance: 0,
    status: "unpaid",
    name: "Juan Dela Cruz",
    due_date_number: 20,
    messenger_psid: "",
    messenger_match: "unmatched"
  }, extra || {});
}

function bills(count, extra) {
  var rows = [];
  var n;
  for (n = 1; n <= count; n++) rows.push(bill(n, extra));
  return rows;
}

var today = "2026-12-15";
check("a bill with no attempt is not skipped", cronSkipsInvoice([], today), false);
check("sent is skipped on a later day", cronSkipsInvoice([{ status: "sent", sent_on: "2026-12-14" }], today), true);
check("sending is skipped", cronSkipsInvoice([{ status: "sending", sent_on: "2026-12-14" }], today), true);
check("not allowlisted today is skipped", cronSkipsInvoice([{ status: "not_allowlisted", sent_on: today }], today), true);
check("no match today is skipped", cronSkipsInvoice([{ status: "no_match", sent_on: today }], today), true);
check("outside 24h today is skipped", cronSkipsInvoice([{ status: "outside_24h", sent_on: today }], today), true);
check("a failed send today is skipped", cronSkipsInvoice([{ status: "graph_error", sent_on: today }], today), true);
check("a failed send from yesterday is not a same-day skip", cronSkipsInvoice([{ status: "graph_error", sent_on: "2026-12-14" }], today), false);

var unmatched = bills(123);
var listed = unmatched.filter(function (row) { return !cronSkipsInvoice([], today); });
check("every unattempted bill stays in the automatic list", listed.length, 123);
var attempted = unmatched.filter(function (row, index) {
  var sends = index < 8 ? [{ status: "not_allowlisted", sent_on: today }] : [];
  return !cronSkipsInvoice(sends, today);
});
check("the first eight attempted today are not selected again", attempted.length, 115);
check("the next bill is the ninth", attempted[0].bill_number, "20261215000009");

check("an unmatched bill costs one log", cronAttemptCost(bill(1), "allowlist", "psid-1"), 1);
check("a matched bill outside the allowlist costs one log", cronAttemptCost(bill(1, {
  messenger_psid: "psid-9",
  messenger_match: "matched"
}), "allowlist", "psid-1"), 1);
check("a live matched bill reserves a full send", cronAttemptCost(bill(1, {
  messenger_psid: "psid-1",
  messenger_match: "matched"
}), "live", ""), 5);
check("a Facebook name match reserves a full send", cronAttemptCost(bill(1, {
  messenger_psid: "psid-1",
  messenger_match: "facebook_name"
}), "allowlist", "psid-1"), 5);
check("a duplicate Facebook name does not reserve a send", cronAttemptCost(bill(1, {
  messenger_psid: "psid-1",
  messenger_match: "ambiguous"
}), "allowlist", "psid-1"), 1);

var expensive = bills(40, { messenger_psid: "psid-1", messenger_match: "matched" });
var firstPage = cronPage(expensive, "live", "", 2);
check("a full send page stays under the subrequest cap", firstPage.used <= CRON_SUBREQUEST_CAP, true);
check("eight full sends fit after generate and list", firstPage.taken.length, 8);
check("the ninth full send would pass the cap", 2 + 9 * 5 > CRON_SUBREQUEST_CAP, true);

var cheap = cronPage(unmatched.slice(0, CRON_PAGE_LIMIT), "allowlist", "", 2);
check("a cheap page takes the whole list", cheap.taken.length, CRON_PAGE_LIMIT);
check("a cheap page stays under the cap", cheap.used <= CRON_SUBREQUEST_CAP, true);

function walk(rows, mode) {
  var cursor = "";
  var seen = [];
  var pass = 0;
  while (pass < CRON_MAX_PASSES) {
    pass += 1;
    var rest = rows.filter(function (row) { return !cursor || row.bill_number > cursor; });
    var fetched = rest.slice(0, CRON_PAGE_LIMIT);
    var used = cursor ? 1 : 2;
    var page = cronPage(fetched, mode, "", used);
    page.taken.forEach(function (row) { seen.push(row.bill_number); });
    var last = page.taken.length ? page.taken[page.taken.length - 1].bill_number : "";
    var step = cronContinuation(fetched.length, page.taken.length, page.stoppedEarly, last, CRON_PAGE_LIMIT);
    var loop = readCronStep(true, { done: step.done, next_cursor: step.nextCursor }, cursor);
    if (loop.stop) return { pass: pass, seen: seen, done: step.done };
    cursor = loop.cursor;
  }
  return { pass: pass, seen: seen, done: false };
}

var allCheap = walk(unmatched, "allowlist");
check("123 cheap bills finish", allCheap.done, true);
check("123 cheap bills are each visited once", allCheap.seen.length, 123);
check("cheap bills finish in a handful of passes", allCheap.pass, 4);
check("the last cheap bill is the 123rd", allCheap.seen[122], "20261215000123");

var allLive = walk(expensive.concat(bills(83, { messenger_psid: "psid-1", messenger_match: "matched" }).map(function (row, index) {
  row.bill_number = "20261215" + String(index + 41).padStart(6, "0");
  return row;
})), "live");
check("123 live bills finish", allLive.done, true);
check("123 live bills are each visited once", allLive.seen.length, 123);
check("live bills stay within the pass limit", allLive.pass <= CRON_MAX_PASSES, true);
check("the same bill is not repeated", new Set(allLive.seen).size, 123);

check("a stuck cursor stops the loop", readCronStep(true, { done: false, next_cursor: "20261215000008" }, "20261215000008").stop, true);
check("a failed response stops the loop", readCronStep(false, { done: false, next_cursor: "20261215000008" }, "").stop, true);

function jsonResponse(body, status) {
  return {
    ok: (status || 200) < 300,
    status: status || 200,
    json: async function () { return body; }
  };
}

var originalFetch = globalThis.fetch;
var calls = [];
globalThis.fetch = async function (url, init) {
  var target = String(url);
  calls.push({ url: target, body: init && init.body ? JSON.parse(init.body) : null });
  if (target.indexOf("/soa_guarded_generate") !== -1) return jsonResponse(12);
  if (target.indexOf("/soa_customers_for_match") !== -1) return jsonResponse([]);
  if (target.indexOf("/soa_save_matches") !== -1) return jsonResponse(null);
  if (target.indexOf("/soa_due_today") !== -1) {
    var after = calls[calls.length - 1].body.p_after || "";
    var page = unmatched.filter(function (row) { return !after || row.bill_number > after; }).slice(0, CRON_PAGE_LIMIT);
    return jsonResponse(page);
  }
  if (target.indexOf("/soa_log_attempt") !== -1) return jsonResponse(null);
  if (target.indexOf("graph.facebook.com") !== -1) return jsonResponse({ data: [] });
  return jsonResponse({ error: "unexpected" }, 500);
};

var secret = "cron-secret-value";
var env = { SOA_CRON_SECRET: secret, SOA_SEND_MODE: "allowlist", SOA_SEND_ALLOWLIST: "psid-1" };

var first = await onRequestPost({
  env: env,
  request: new Request("https://fiberbro.pages.dev/api/cron/soa-daily", {
    method: "POST",
    headers: { "x-soa-cron-secret": secret, "content-type": "application/json" },
    body: JSON.stringify({ cursor: "" })
  })
});
var firstBody = await first.json();
check("first pass generates bills", calls.some(function (call) { return call.url.indexOf("soa_guarded_generate") !== -1; }), true);
check("first pass asks for a page after the start", calls.filter(function (call) { return call.url.indexOf("soa_due_today") !== -1; })[0].body.p_after, "");
check("first pass returns forty results", firstBody.results.length, 40);
check("first pass is not done", firstBody.done, false);
check("first cursor is the fortieth bill", firstBody.next_cursor, "20261215000040");
check("allowlist misses do not call Graph", calls.some(function (call) { return call.url.indexOf("graph.facebook.com") !== -1; }), false);

calls.length = 0;
var second = await onRequestPost({
  env: env,
  request: new Request("https://fiberbro.pages.dev/api/cron/soa-daily", {
    method: "POST",
    headers: { "x-soa-cron-secret": secret, "content-type": "application/json" },
    body: JSON.stringify({ cursor: firstBody.next_cursor })
  })
});
var secondBody = await second.json();
check("later pass does not generate again", calls.some(function (call) { return call.url.indexOf("soa_guarded_generate") !== -1; }), false);
check("later pass continues after the cursor", calls.filter(function (call) { return call.url.indexOf("soa_due_today") !== -1; })[0].body.p_after, "20261215000040");
check("second pass returns the next forty", secondBody.results[0].id, bill(41).id);
check("second pass continues", secondBody.done, false);

var workerCalls = [];
var workerSecret = "";
var worker = await runDaily({
  SOA_CRON_URL: "https://fiberbro.pages.dev/",
  SOA_CRON_SECRET: secret
}, async function (url, init) {
  var body = JSON.parse(init.body);
  workerCalls.push({ url: String(url), cursor: body.cursor });
  workerSecret = init.headers["x-soa-cron-secret"];
  var after = body.cursor || "";
  var page = unmatched.filter(function (row) { return !after || row.bill_number > after; }).slice(0, 40);
  var last = page.length ? page[page.length - 1].bill_number : "";
  var done = page.length < 40;
  return jsonResponse({
    done: done,
    next_cursor: done ? "" : last,
    results: page.map(function (row) { return { id: row.id, status: "not_allowlisted" }; })
  });
});
check("the worker calls the cron endpoint", workerCalls[0].url, "https://fiberbro.pages.dev/api/cron/soa-daily");
check("the worker starts without a cursor", workerCalls[0].cursor, "");
check("the worker follows the cursor", workerCalls[1].cursor, "20261215000040");
check("the worker finishes every page", worker.done, true);
check("the worker uses four passes for 123 bills", worker.passes, 4);
check("the worker stops at the pass limit", worker.passes <= CRON_MAX_PASSES, true);
check("the worker posts the cron secret", workerSecret, secret);

var duplicateCalls = [];
globalThis.fetch = async function (url, init) {
  var target = String(url);
  var body = init && init.body ? JSON.parse(init.body) : null;
  duplicateCalls.push({ url: target, body: body });
  if (target.indexOf("/soa_guarded_generate") !== -1) return jsonResponse(1);
  if (target.indexOf("/soa_customers_for_match") !== -1) {
    return jsonResponse([
      { id: "cust-1", name: "Ana", facebook_name: "Shared Face", messenger_psid: "psid-1" },
      { id: "cust-2", name: "Ben", facebook_name: "Shared Face", messenger_psid: "" }
    ]);
  }
  if (target.indexOf("/soa_save_matches") !== -1) return jsonResponse(null);
  if (target.indexOf("/soa_due_today") !== -1) {
    return jsonResponse([bill(1, {
      customer_id: "cust-1",
      facebook_name: "Shared Face",
      messenger_psid: "psid-1",
      messenger_match: "stored_psid"
    })]);
  }
  if (target.indexOf("/soa_log_attempt") !== -1) return jsonResponse(null);
  if (target.indexOf("graph.facebook.com") !== -1) return jsonResponse({ data: [] });
  return jsonResponse({ error: "unexpected" }, 500);
};
var skipped = await onRequestPost({
  env: { SOA_CRON_SECRET: secret, SOA_SEND_MODE: "allowlist", SOA_SEND_ALLOWLIST: "psid-1" },
  request: new Request("https://fiberbro.pages.dev/api/cron/soa-daily", {
    method: "POST",
    headers: { "x-soa-cron-secret": secret, "content-type": "application/json" },
    body: JSON.stringify({ cursor: "" })
  })
});
var skippedBody = await skipped.json();
check("daily cron skips a duplicate Facebook name", skippedBody.results[0].status, "no_match");
check("daily cron does not message a duplicate Facebook name", duplicateCalls.some(function (call) {
  return call.url.indexOf("graph.facebook.com") !== -1;
}), false);
check("daily cron records the duplicate Facebook name", duplicateCalls.some(function (call) {
  return call.url.indexOf("soa_save_matches") !== -1 &&
    call.body.p_rows.some(function (row) { return row.customerId === "cust-1" && row.status === "ambiguous" && row.psid === ""; });
}), true);

globalThis.fetch = originalFetch;

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
