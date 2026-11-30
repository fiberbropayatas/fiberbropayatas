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

function lastHuman(messages) {
  var list = (messages && messages.data) || [];
  var sorted = list.filter(function (row) { return row && row.from && row.from.id && row.created_time; });
  sorted.sort(function (a, b) { return String(b.created_time).localeCompare(String(a.created_time)); });
  return sorted[0] || null;
}

function customerName(conversation, pageId) {
  var people = (conversation.participants && conversation.participants.data) || [];
  var names = people.filter(function (person) { return person && String(person.id) !== String(pageId) && person.name; }).map(function (person) { return person.name; });
  return names.join(", ") || "Facebook user";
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
    var fields = "participants,updated_time,link,messages.limit(5){id,created_time,from,message}";
    var next = "https://graph.facebook.com/v23.0/" + pageId + "/conversations?platform=messenger&limit=50&fields=" + encodeURIComponent(fields);
    var threads = [];
    var pages = 0;
    while (next && pages < 3) {
      var payload = await graphGet(next, token);
      var rows = payload.data || [];
      rows.forEach(function (conversation) {
        var last = lastHuman(conversation.messages);
        if (!last || String(last.from.id) === pageId) return;
        var link = typeof conversation.link === "string" && /^https:\/\//.test(conversation.link) ? conversation.link : null;
        threads.push({
          name: customerName(conversation, pageId),
          preview: preview(last.message),
          time: manila(last.created_time),
          at: last.created_time,
          link: link
        });
      });
      next = payload.paging && payload.paging.next ? payload.paging.next : "";
      if (next && next.indexOf("https://graph.facebook.com/") !== 0) next = "";
      pages += 1;
    }
    threads.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
    return json({
      threads: threads.map(function (row) {
        return { name: row.name, preview: row.preview, time: row.time, link: row.link };
      })
    });
  } catch (error) {
    return json({ error: clean(error && error.message, token) }, 502);
  }
}
