import { PAGE_ID, matchPsids } from "../soa/rules.js";
import { clean, json, requireAdmin, rpc } from "../soa/http.js";

var GRAPH = "https://graph.facebook.com/v23.0/";

export async function onRequestPost(context) {
  var admin = await requireAdmin(context.request);
  if (!admin.ok) return json({ error: admin.error }, admin.status);
  var env = context.env || {};
  var token = String(env.FACEBOOK_PAGE_TOKEN || "");
  if (!token) return json({ error: "Messenger is not configured." }, 503);
  var body = await context.request.json().catch(function () { return {}; });
  var cursor = typeof body.cursor === "string" && /^[A-Za-z0-9_=-]{1,800}$/.test(body.cursor) ? body.cursor : "";
  var url = GRAPH + PAGE_ID + "/conversations?platform=messenger&limit=20&fields=" + encodeURIComponent("participants{id,name},link");
  if (cursor) url += "&after=" + encodeURIComponent(cursor);
  var response = await fetch(url, { headers: { Authorization: "Bearer " + token } });
  var payload = await response.json().catch(function () { return {}; });
  if (!response.ok) {
    return json({ error: clean((payload.error && payload.error.message) || "Could not read Messenger.", token) }, 502);
  }
  var people = await rpc(admin.access, "soa_match_customers", {});
  if (!people.ok) return json({ error: "Could not load customers." }, 502);
  var matched = matchPsids(people.body || [], payload.data || [], PAGE_ID);
  var i;
  for (i = 0; i < matched.updates.length; i++) {
    var row = matched.updates[i];
    await rpc(admin.access, "soa_save_match", {
      p_customer: row.customerId,
      p_psid: row.psid,
      p_thread: row.threadKey,
      p_status: row.status
    });
  }
  var after = payload.paging && payload.paging.cursors && payload.paging.cursors.after;
  return json({ counts: matched.counts, next_cursor: typeof after === "string" ? after : "" });
}
