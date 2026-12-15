import { PAGE_ID, MATCH_CONVERSATION_LIMIT, participantsFromConversations } from "../soa/rules.js";
import { clean, json, requireAdmin, rpc } from "../soa/http.js";

var GRAPH = "https://graph.facebook.com/v23.0/";

function safeCursor(value) {
  return typeof value === "string" && /^[A-Za-z0-9+/_=-]{1,2000}$/.test(value);
}

function nextCursor(payload) {
  var paging = payload && payload.paging;
  var next = paging && paging.next;
  if (typeof next !== "string" || next.indexOf("https://graph.facebook.com/") !== 0) return "";
  var after = paging.cursors && paging.cursors.after;
  if (typeof after !== "string") {
    var match = next.match(/[?&]after=([^&]+)/);
    after = match ? decodeURIComponent(match[1]) : "";
  }
  return safeCursor(after) ? after : "";
}

export async function onRequestPost(context) {
  var admin = await requireAdmin(context.request);
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  var env = context.env || {};
  var body = await context.request.json().catch(function () { return {}; });
  if (body && body.finalize === true) {
    var done = await rpc(admin.access, "soa_finalize_messenger_match", {});
    if (!done.ok || !done.body) return json({ error: "Could not save Messenger matches." }, 502);
    return json({ counts: done.body });
  }
  var token = String(env.FACEBOOK_PAGE_TOKEN || "");
  if (!token) return json({ error: "Messenger is not configured." }, 503);
  var cursor = safeCursor(body && body.cursor) ? body.cursor : "";
  var url = GRAPH + PAGE_ID + "/conversations?platform=messenger&limit=" + MATCH_CONVERSATION_LIMIT +
    "&summary=total_count&fields=" + encodeURIComponent("participants{id,name},link");
  if (cursor) url += "&after=" + encodeURIComponent(cursor);
  var response = await fetch(url, { headers: { Authorization: "Bearer " + token } });
  var payload = await response.json().catch(function () { return {}; });
  if (!response.ok) {
    return json({ error: clean((payload.error && payload.error.message) || "Could not read Messenger.", token) }, 502);
  }
  var people = participantsFromConversations(payload.data || [], PAGE_ID);
  var staged = await rpc(admin.access, "soa_stage_messenger_people", {
    p_rows: people,
    p_reset: !(body && body.cursor)
  });
  if (!staged.ok) return json({ error: "Could not store Messenger names." }, 502);
  var total = payload.summary && Number(payload.summary.total_count);
  return json({
    page_count: (payload.data || []).length,
    total: total > 0 ? total : 0,
    staged: people.length,
    next_cursor: nextCursor(payload)
  });
}
