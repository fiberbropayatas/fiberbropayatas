import { PAGE_ID } from "./rules.js";

var GRAPH = "https://graph.facebook.com/v23.0/";
var CONVERSATION_PAGE_CAP = 8;

function nextUrl(body) {
  var next = body && body.paging && body.paging.next;
  if (typeof next !== "string" || next.indexOf("https://graph.facebook.com/") !== 0) return "";
  return next;
}

async function listPageConversations(env, fetchImpl) {
  var request = fetchImpl || fetch;
  var token = String(env && env.FACEBOOK_PAGE_TOKEN || "");
  if (!token) return { ok: false, conversations: [], calls: 0, complete: false };
  var conversations = [];
  var url = GRAPH + PAGE_ID + "/conversations?platform=messenger&limit=20&fields=" + encodeURIComponent("participants{id,name},link");
  var calls = 0;
  var complete = false;
  while (url && calls < CONVERSATION_PAGE_CAP) {
    calls += 1;
    var response;
    try {
      response = await request(url, { headers: { Authorization: "Bearer " + token } });
    } catch (err) {
      return { ok: false, conversations: conversations, calls: calls, complete: false };
    }
    var body = await response.json().catch(function () { return {}; });
    if (!response.ok) return { ok: false, conversations: conversations, calls: calls, complete: false };
    conversations = conversations.concat(body.data || []);
    url = nextUrl(body);
    if (!url) complete = true;
  }
  return { ok: true, conversations: conversations, calls: calls, complete: complete };
}

export { CONVERSATION_PAGE_CAP, listPageConversations };
