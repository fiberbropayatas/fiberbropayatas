import { readFileSync } from "node:fs";
import { onRequestPost } from "../functions/api/admin/soa-match.js";
import {
  MATCH_CONVERSATION_LIMIT,
  MATCH_PAGE_CAP,
  matchLoopStep,
  matchMessengerRoster,
  matchProgressNote,
  matchResultNote,
  participantsFromConversations
} from "../functions/api/soa/rules.js";

var failed = 0;
var pageId = "721922910999905";

function check(name, actual, expected) {
  var ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + JSON.stringify(actual) + "\n  want " + JSON.stringify(expected));
  } else console.log("ok " + name);
}

function byId(result, id) {
  return result.updates.filter(function (row) { return row.customerId === id; })[0];
}

var pageTalk = { id: pageId, name: "FiberBro" };
var roster = matchMessengerRoster(
  [
    { id: "ana", stage: "active", name: "Ana Reyes", facebook_name: "Ana  Cruz" },
    { id: "stored", stage: "active", name: "Kept Person", facebook_name: "Shared Face", messenger_psid: "psid-kept", messenger_thread_key: "thread-kept" },
    { id: "other", stage: "active", name: "Other Person", facebook_name: "Shared Face" },
    { id: "blank", stage: "active", name: "Maria Santos", facebook_name: "" },
    { id: "named", stage: "active", name: "Juan Dela Cruz", facebook_name: "Juan On Facebook" },
    { id: "old", stage: "archived", name: "Maria Santos", facebook_name: "" }
  ],
  [
    { psid: "psid-ana", name: "ana cruz", thread_key: "111" },
    { psid: "psid-maria", name: "María Santos", thread_key: "222" },
    { psid: "psid-shared", name: "Shared Face", thread_key: "333" },
    { psid: pageId, name: "FiberBro" },
    { psid: "psid-juan", name: "Juan Dela Cruz" }
  ],
  pageId
);
check("a unique Facebook name matches one participant", byId(roster, "ana"), {
  customerId: "ana", status: "matched", psid: "psid-ana", threadKey: "111", write: true
});
check("a stored PSID is not overwritten", byId(roster, "stored"), {
  customerId: "stored", status: "stored_psid", psid: "psid-kept", threadKey: "thread-kept", write: false
});
check("the other copy of a stored Facebook name is a duplicate", byId(roster, "other").status, "duplicate");
check("the duplicate does not receive a PSID", byId(roster, "other").psid, "");
check("a blank Facebook name uses the customer name", byId(roster, "blank").psid, "psid-maria");
check("a set Facebook name does not use the customer name", byId(roster, "named").status, "unmatched");
check("an archived customer is not matched", byId(roster, "old"), undefined);
check("roster counts name the duplicate and the stored PSID", roster.counts, {
  matched: 2, duplicate: 1, ambiguous: 1, unmatched: 1, no_match: 1, stored_psid: 1
});

var twoPeople = matchMessengerRoster(
  [{ id: "solo", stage: "active", name: "Solo", facebook_name: "Same Name" }],
  [
    { psid: "psid-1", name: "Same Name" },
    { psid: "psid-2", name: "same   name" }
  ],
  pageId
);
check("two participants with one name are a duplicate", byId(twoPeople, "solo").status, "duplicate");

var staged = participantsFromConversations([
  {
    link: "https://www.facebook.com/messages/t/1?selected_item_id=555",
    participants: { data: [pageTalk, { id: "psid-ana", name: "Ana Cruz" }] }
  }
], pageId);
check("a conversation page keeps the participant and skips the Page", staged, [{
  psid: "psid-ana",
  name: "Ana Cruz",
  folded_name: "ana cruz",
  thread_link: "https://www.facebook.com/messages/t/1?selected_item_id=555",
  thread_key: "555"
}]);
check("Graph match pages ask for 100 conversations", MATCH_CONVERSATION_LIMIT, 100);
check("progress shows how many chats are read", matchProgressNote(400, 2519), "Reading chats 400/2519…");
check("the final note shows matched, duplicates, unmatched, and stored", matchResultNote({
  matched: 12, duplicate: 3, unmatched: 40, stored_psid: 8
}), "Matched 12, duplicates 3, unmatched 40, stored 8.");

var firstStep = matchLoopStep({ read: 0, total: 0 }, { page_count: 100, total: 2519, next_cursor: "page-2" });
check("the first page keeps reading", firstStep.finalize, false);
check("the first page reports progress", firstStep.note, "Reading chats 100/2519…");
var lastStep = matchLoopStep(firstStep, { page_count: 19, total: 2519, next_cursor: "" });
check("an empty cursor finalizes after every page", lastStep, {
  read: 119, total: 2519, pages: 2, cursor: "", note: "Reading chats 119/2519…", finalize: true, capped: false
});
var repeated = matchLoopStep({ read: 200, total: 400, pages: 2, cursor: "cursor-2" }, {
  page_count: 100, total: 400, next_cursor: "cursor-2"
});
check("a repeated cursor stops and finalizes", repeated.finalize, true);
check("a repeated cursor is not requested again", repeated.cursor, "");
var capped = matchLoopStep({ read: 9900, total: 20000, pages: 99, cursor: "page-99" }, {
  page_count: 100, total: 20000, next_cursor: "page-100"
});
check("the page cap stops the loop", capped.finalize, true);
check("the page cap leaves a note", capped.note, "Stopped after 100 pages. Reading chats 10000/20000…");
check("the page cap is 100", MATCH_PAGE_CAP, 100);

function jsonResponse(body, status) {
  return {
    ok: (status || 200) < 300,
    status: status || 200,
    json: async function () { return body; }
  };
}

var calls = [];
var originalFetch = globalThis.fetch;
globalThis.fetch = async function (url, init) {
  var target = String(url);
  var body = init && init.body ? JSON.parse(init.body) : null;
  calls.push({ url: target, body: body });
  if (target.indexOf("/is_admin") !== -1) return jsonResponse(true);
  if (target.indexOf("graph.facebook.com") !== -1) {
    var after = "";
    var match = target.match(/[?&]after=([^&]+)/);
    if (match) after = decodeURIComponent(match[1]);
    if (!after) {
      return jsonResponse({
        data: [{
          link: "https://www.facebook.com/inbox/100",
          participants: { data: [pageTalk, { id: "10001", name: "Ana Cruz" }] }
        }],
        summary: { total_count: 2 },
        paging: {
          cursors: { after: "cursor-2" },
          next: "https://graph.facebook.com/v23.0/721922910999905/conversations?after=cursor-2"
        }
      });
    }
    return jsonResponse({
      data: [{
        link: "https://www.facebook.com/inbox/200",
        participants: { data: [pageTalk, { id: "10002", name: "Maria Santos" }] }
      }],
      summary: { total_count: 2 },
      paging: { cursors: { after: "cursor-stale" } }
    });
  }
  if (target.indexOf("/soa_stage_messenger_people") !== -1) return jsonResponse(1);
  if (target.indexOf("/soa_finalize_messenger_match") !== -1) {
    return jsonResponse({ matched: 2, duplicate: 0, ambiguous: 0, unmatched: 0, no_match: 0, stored_psid: 1 });
  }
  return jsonResponse({ error: "unexpected " + target }, 500);
};

var env = { FACEBOOK_PAGE_TOKEN: "page-token" };
function request(body) {
  return new Request("https://fiberbro.pages.dev/api/admin/soa-match", {
    method: "POST",
    headers: { Authorization: "Bearer admin-token", "content-type": "application/json" },
    body: JSON.stringify(body)
  });
}

var page = await onRequestPost({ env: env, request: request({ cursor: "", reset: true }) });
var pageBody = await page.json();
check("the first page returns the next cursor", pageBody.next_cursor, "cursor-2");
check("the first page reports the conversation total", pageBody.total, 2);
check("the first page stores participants once", calls.filter(function (call) {
  return call.url.indexOf("/soa_stage_messenger_people") !== -1;
}).length, 1);
check("the first page clears the staging table", calls.filter(function (call) {
  return call.url.indexOf("/soa_stage_messenger_people") !== -1;
})[0].body.p_reset, true);
check("the first page does not save each customer", calls.some(function (call) {
  return call.url.indexOf("/soa_save_match") !== -1 || call.url.indexOf("/soa_match_customers") !== -1;
}), false);
check("the Graph page asks for 100 conversations", calls.filter(function (call) {
  return call.url.indexOf("graph.facebook.com") !== -1;
})[0].url.indexOf("limit=100") !== -1, true);

calls.length = 0;
var second = await onRequestPost({ env: env, request: request({ cursor: "cursor-2" }) });
var secondBody = await second.json();
check("a last page with cursors.after and no next finalizes", secondBody.next_cursor, "");
check("a later page appends without clearing", calls.filter(function (call) {
  return call.url.indexOf("/soa_stage_messenger_people") !== -1;
})[0].body.p_reset, false);
check("each page is one staging call", calls.filter(function (call) {
  return call.url.indexOf("/soa_stage_messenger_people") !== -1;
}).length, 1);

calls.length = 0;
var finalPage = await onRequestPost({ env: env, request: request({ finalize: true }) });
var finalBody = await finalPage.json();
check("finalize returns the match counts", finalBody.counts.stored_psid, 1);
check("finalize does not call Graph", calls.some(function (call) {
  return call.url.indexOf("graph.facebook.com") !== -1;
}), false);
check("finalize is one database call", calls.filter(function (call) {
  return call.url.indexOf("/soa_finalize_messenger_match") !== -1;
}).length, 1);

var walked = { read: 0, total: 0, cursor: "" };
var guard = 0;
while (guard < 5) {
  guard += 1;
  var response = await onRequestPost({
    env: env,
    request: request({ cursor: walked.cursor, reset: walked.cursor === "" })
  });
  var payload = await response.json();
  walked = matchLoopStep(walked, payload);
  if (walked.finalize) break;
}
check("the loop reads every page before it finalizes", walked, {
  read: 2, total: 2, pages: 2, cursor: "", note: "Reading chats 2/2…", finalize: true, capped: false
});

globalThis.fetch = originalFetch;

var admin = readFileSync(new URL("../admin/admin.js", import.meta.url), "utf8");
var html = readFileSync(new URL("../admin/index.html", import.meta.url), "utf8");
check("the billing button follows next_cursor and then finalizes", admin.indexOf("next_cursor") !== -1 && admin.indexOf("finalize: true") !== -1 && admin.indexOf("next === sent") !== -1 && admin.indexOf("pages >= 100") !== -1, true);
check("admin.js cache is 20270101c", html.indexOf("/admin/admin.js?v=20270101c") !== -1, true);
check("soa.js cache is 20261227c", html.indexOf("/assets/js/soa.js?v=20261227c") !== -1, true);
check("admin.css cache is 20270101c", html.indexOf("/admin/admin.css?v=20270101c") !== -1, true);
check("network map module cache is 20261228f", html.indexOf("/admin/network-map.js?v=20261228f") !== -1, true);
check("admin boots the self-hosted Supabase bundle before admin.js", html.indexOf("/assets/js/vendor/supabase-2.48.1.min.js") !== -1 && html.indexOf("/assets/js/vendor/supabase-2.48.1.min.js") < html.indexOf("/admin/admin.js?v=20270101c"), true);
check("the logbook review opens in a modal that can close", admin.indexOf("modal log-review") !== -1 && admin.indexOf("log-detail-close") !== -1 && admin.indexOf("function closeLogReview") !== -1 && admin.indexOf("event.key === \"Escape\") closeLogReview()") !== -1, true);
var migration = readFileSync(new URL("../supabase/migrations/20261217_soa_match_staging.sql", import.meta.url), "utf8");
check("the final write uses only the existing match values", migration.indexOf("then 'matched'") !== -1 && migration.indexOf("then 'duplicate'") !== -1 && migration.indexOf("then 'unmatched'") !== -1 && migration.indexOf("d.status <> 'stored_psid'") !== -1, true);

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
