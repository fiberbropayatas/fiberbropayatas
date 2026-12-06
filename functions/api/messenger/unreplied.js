var SUPABASE_URL = "https://lrzfaxhaujrrxivvphls.supabase.co";
var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxyemZheGhhdWpycnhpdnZwaGxzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5NDUwNjksImV4cCI6MjEwOTUyMTA2OX0.xU2bFJrz0PM_CY3z5N0otOCog4lwoP6Jg4Quwv3sXp0";
var DEFAULT_PAGE_ID = "721922910999905";

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

function clean(message, token) {
  var text = String(message || "Messenger request failed.");
  if (token) text = text.split(token).join("[redacted]");
  return text.slice(0, 300);
}

function manila(value) {
  var date = new Date(value);
  if (isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(date);
}

function tagNames(tags) {
  var list = Array.isArray(tags) ? tags : (tags && tags.data) || [];
  if (typeof tags === "string") list = tags.split(",");
  return list.map(function (tag) {
    if (typeof tag === "string") return tag.trim();
    return tag && tag.name ? String(tag.name) : "";
  });
}

function isAutomatic(row) {
  var text = String(row && row.message || "").trim();
  var mark = "automatically created a transfer request.";
  if (text.length >= mark.length && text.slice(-mark.length) === mark) return true;
  return tagNames(row && row.tags).indexOf("admin_text") !== -1;
}

function newestReal(messages) {
  var list = ((messages && messages.data) || []).filter(function (row) {
    return row && row.from && row.from.id && row.created_time && !isAutomatic(row);
  });
  list.sort(function (a, b) { return String(b.created_time).localeCompare(String(a.created_time)); });
  return list[0] || null;
}

function inboxLink(link, pageId) {
  if (typeof link !== "string") return null;
  var value = link.trim();
  if (value.indexOf("://") !== -1 || value.indexOf("//") === 0 || value.indexOf("\\") !== -1 || value.indexOf("..") !== -1) return null;
  var match = value.match(new RegExp("^/" + pageId + "/inbox/(\\d+)/(\\?[^#]*)?$"));
  if (!match) return null;
  return { url: "https://www.facebook.com" + value.split("#")[0], threadKey: match[1] };
}

function participants(conversation) {
  return (conversation.participants && conversation.participants.data) || [];
}

function customerName(conversation, pageId) {
  var names = participants(conversation).filter(function (person) {
    return person && String(person.id) !== String(pageId) && person.name;
  }).map(function (person) { return person.name; });
  return names.join(", ") || "Facebook user";
}

function customerPsid(conversation, pageId) {
  var people = participants(conversation);
  var i;
  for (i = 0; i < people.length; i++) {
    var id = people[i] && people[i].id ? String(people[i].id) : "";
    if (id && id !== String(pageId) && /^\d+$/.test(id)) return id;
  }
  return "";
}

function businessReplyLink(pageId, psid) {
  return "https://business.facebook.com/latest/inbox/all?asset_id=" + pageId +
    "&mailbox_id=" + pageId +
    "&selected_item_id=" + psid +
    "&thread_type=FB_MESSAGE";
}

function preview(text) {
  var value = String(text || "").replace(/\s+/g, " ").trim();
  if (value.length > 160) return value.slice(0, 157) + "...";
  return value;
}

async function requireAdmin(request) {
  var header = request.headers.get("Authorization") || "";
  var match = header.match(/^Bearer\s+(\S+)$/i);
  if (!match) return { ok: false, status: 401, error: "Sign in required." };
  var response = await fetch(SUPABASE_URL + "/rest/v1/rpc/is_admin", {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + match[1],
      "content-type": "application/json"
    },
    body: "{}"
  });
  if (response.status === 401 || response.status === 403) return { ok: false, status: 401, error: "Sign in required." };
  var body = await response.json().catch(function () { return null; });
  if (!response.ok || body !== true) return { ok: false, status: 403, error: "Only an admin can view unreplied Messenger conversations." };
  return { ok: true };
}

async function graphGet(url, token) {
  var response = await fetch(url, { headers: { Authorization: "Bearer " + token } });
  var body = await response.json().catch(function () { return {}; });
  if (!response.ok) {
    var message = body && body.error && body.error.message;
    throw new Error(clean(message || "Facebook did not return conversations.", token));
  }
  return body;
}

export async function onRequestGet(context) {
  var env = context.env || {};
  var token = env.FACEBOOK_PAGE_TOKEN || "";
  var pageId = String(env.FACEBOOK_PAGE_ID || DEFAULT_PAGE_ID).trim();
  if (!/^\d+$/.test(pageId)) return json({ error: "Page id is not valid." }, 500);
  try {
    var admin = await requireAdmin(context.request);
    if (!admin.ok) return json({ error: admin.error }, admin.status);
    if (!token) return json({ error: "Messenger is not configured." }, 503);
    var fields = "participants,updated_time,link,messages.limit(20){id,created_time,from,message,tags}";
    var next = "https://graph.facebook.com/v23.0/" + pageId + "/conversations?platform=messenger&limit=50&fields=" + encodeURIComponent(fields);
    var threads = [];
    var pages = 0;
    while (next && pages < 3) {
      var payload = await graphGet(next, token);
      var rows = payload.data || [];
      rows.forEach(function (conversation) {
        var last = newestReal(conversation.messages);
        if (!last || String(last.from.id) === pageId) return;
        var inbox = inboxLink(conversation.link, pageId);
        var psid = customerPsid(conversation, pageId);
        threads.push({
          name: customerName(conversation, pageId),
          preview: preview(last.message),
          time: manila(last.created_time),
          at: last.created_time,
          thread_key: inbox ? inbox.threadKey : "",
          link: psid ? businessReplyLink(pageId, psid) : (inbox ? inbox.url : null)
        });
      });
      next = payload.paging && payload.paging.next ? payload.paging.next : "";
      if (next && next.indexOf("https://graph.facebook.com/") !== 0) next = "";
      pages += 1;
    }
    threads.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
    return json({
      threads: threads.map(function (row) {
        return { name: row.name, preview: row.preview, time: row.time, at: row.at, thread_key: row.thread_key, link: row.link };
      })
    });
  } catch (error) {
    return json({ error: clean(error && error.message, token) }, 502);
  }
}
