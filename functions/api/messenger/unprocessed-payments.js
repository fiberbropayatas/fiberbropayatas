import { openScreenshot, stillUnprocessed } from "./payment-rule.js";

var SUPABASE_URL = "https://lrzfaxhaujrrxivvphls.supabase.co";
var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxyemZheGhhdWpycnhpdnZwaGxzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5NDUwNjksImV4cCI6MjEwOTUyMTA2OX0.xU2bFJrz0PM_CY3z5N0otOCog4lwoP6Jg4Quwv3sXp0";
var DEFAULT_PAGE_ID = "721922910999905";
var GRAPH_FIELDS = "participants,link,messages.limit(8){id,created_time,from,message,tags,sticker,attachments{mime_type,name,type,id,file_url,image_data}}";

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

function participantNames(conversation, pageId) {
  return participants(conversation).filter(function (person) {
    return person && String(person.id) !== String(pageId) && person.name;
  }).map(function (person) { return person.name; });
}

function customerName(conversation, pageId) {
  return participantNames(conversation, pageId).join(", ") || "Facebook user";
}

function messengerInboxLink(pageId) {
  return "https://business.facebook.com/latest/inbox/messenger?asset_id=" + pageId;
}

function foldName(value) {
  var text = String(value || "").trim().toLowerCase();
  try { text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (err) {}
  return text.replace(/\s+/g, " ");
}

function httpMessenger(value) {
  var text = String(value || "").trim();
  return text.toLowerCase().indexOf("http") === 0 ? text : "";
}

function matchReply(name, customers) {
  var key = foldName(name);
  if (!key) return "";
  var fields = ["facebook_name", "fb_account", "name"];
  var f;
  for (f = 0; f < fields.length; f++) {
    var hits = [];
    customers.forEach(function (row) {
      if (foldName(row[fields[f]]) !== key) return;
      var url = httpMessenger(row.messenger);
      if (url && hits.indexOf(url) < 0) hits.push(url);
    });
    if (hits.length === 1) return hits[0];
    if (hits.length > 1) return "";
  }
  return "";
}

function replyFor(conversation, pageId, customers) {
  var found = [];
  participantNames(conversation, pageId).forEach(function (name) {
    var url = matchReply(name, customers);
    if (url && found.indexOf(url) < 0) found.push(url);
  });
  return found.length === 1 ? found[0] : "";
}

function matchedCustomer(conversation, pageId, customers) {
  var url = replyFor(conversation, pageId, customers);
  if (!url) return null;
  var hits = customers.filter(function (row) { return httpMessenger(row.messenger) === url && row.id; });
  return hits.length === 1 ? hits[0] : null;
}

function safeCursor(value) {
  return typeof value === "string" && /^[A-Za-z0-9+/_=-]{1,800}$/.test(value);
}

function readPageCursor(request) {
  var url = new URL(request.url);
  var cursor = url.searchParams.get("page_cursor");
  if (cursor == null || cursor === "") return "";
  if (!safeCursor(cursor)) return null;
  return cursor;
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

function quoteFilter(value) {
  return '"' + String(value).replace(/"/g, '""') + '"';
}

function nameNeedles(name) {
  var raw = String(name || "").trim().replace(/[%*]/g, "");
  if (!raw) return [];
  var folded = foldName(raw);
  var loose = folded.replace(/[aeioun]/g, "_");
  var out = [];
  [raw, folded, loose].forEach(function (item) {
    if (item && out.indexOf(item) < 0) out.push(item);
  });
  return out;
}

function customerMatchUrl(names) {
  var needles = [];
  names.forEach(function (name) {
    nameNeedles(name).forEach(function (needle) {
      if (needles.indexOf(needle) < 0) needles.push(needle);
    });
  });
  if (!needles.length) return "";
  var parts = [];
  ["facebook_name", "fb_account", "name"].forEach(function (field) {
    needles.forEach(function (needle) {
      parts.push(field + ".ilike." + quoteFilter(needle));
    });
  });
  return SUPABASE_URL + "/rest/v1/customers?select=id,facebook_name,fb_account,name,messenger&limit=1000&or=" + encodeURIComponent("(" + parts.join(",") + ")");
}

async function loadCustomerMatches(access, names) {
  var url = customerMatchUrl(names);
  if (!url) return [];
  var response = await fetch(url, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + access,
      Accept: "application/json"
    }
  });
  if (!response.ok) return [];
  var rows = await response.json().catch(function () { return []; });
  return Array.isArray(rows) ? rows : [];
}

function preview(text) {
  var value = String(text || "").replace(/\s+/g, " ").trim();
  if (value.length > 160) return value.slice(0, 157) + "...";
  return value;
}

function stripTokenParams(value) {
  try {
    var url = new URL(value);
    ["access_token", "token", "accessToken"].forEach(function (key) { url.searchParams.delete(key); });
    return url.toString();
  } catch (err) {
    return "";
  }
}

function publicImageUrl(value) {
  var text = stripTokenParams(value);
  if (!text || text.indexOf("https://") !== 0) return "";
  var host = "";
  try { host = new URL(text).hostname.toLowerCase(); } catch (err) { return ""; }
  var ok = host === "facebook.com" || host === "www.facebook.com" || host === "fbcdn.net" || host === "fbsbx.com" ||
    host.slice(-10) === ".fbcdn.net" || host.slice(-10) === ".fbsbx.com" || host.slice(-13) === ".facebook.com";
  return ok ? text : "";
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
  if (!response.ok || body !== true) return { ok: false, status: 403, error: "Only an admin can view unprocessed payments." };
  return { ok: true, access: match[1] };
}

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

async function graphGet(url, token) {
  var last = null;
  var attempt;
  for (attempt = 0; attempt < 2; attempt++) {
    if (attempt) await sleep(500);
    var response = await fetch(url, { headers: { Authorization: "Bearer " + token } });
    var body = await response.json().catch(function () { return {}; });
    if (response.ok) return body;
    var message = body && body.error && body.error.message;
    var code = body && body.error && body.error.code;
    last = new Error(clean(message || "Facebook did not return conversations.", token));
    last.graphCode = code;
  }
  throw last;
}

async function supabaseGet(access, url) {
  var response = await fetch(url, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + access,
      Accept: "application/json"
    }
  });
  var body = await response.json().catch(function () { return []; });
  return { ok: response.ok, status: response.status, body: body };
}

async function loadDone(access) {
  var rows = [];
  var from = 0;
  while (from < 5000) {
    var response = await fetch(SUPABASE_URL + "/rest/v1/messenger_payment_done?select=thread_key,message_id&order=done_at.desc", {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + access,
        Accept: "application/json",
        Range: from + "-" + (from + 999)
      }
    });
    if (!response.ok) return { ready: false, keys: {} };
    var chunk = await response.json().catch(function () { return []; });
    if (!Array.isArray(chunk)) return { ready: false, keys: {} };
    chunk.forEach(function (row) { rows.push(row); });
    if (chunk.length < 1000) break;
    from += 1000;
  }
  var keys = {};
  rows.forEach(function (row) {
    if (row.thread_key && row.message_id) keys[row.thread_key + "\n" + row.message_id] = true;
  });
  return { ready: true, keys: keys };
}

async function loadLogbook(access, ids, since) {
  if (!ids.length || !since) return [];
  var filter = "customer_id=in.(" + ids.join(",") + ")&created_at=gte." + encodeURIComponent(since);
  var response = await supabaseGet(access, SUPABASE_URL + "/rest/v1/virtual_logbook?select=customer_id,created_at&" + filter + "&order=created_at.asc&limit=1000");
  if (!response.ok || !Array.isArray(response.body)) return [];
  return response.body;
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
    var cursor = readPageCursor(context.request);
    if (cursor == null) return json({ error: "Page cursor is not valid." }, 400);
    var graph = "https://graph.facebook.com/v23.0/" + pageId + "/conversations?platform=messenger&limit=20&fields=" + encodeURIComponent(GRAPH_FIELDS);
    if (cursor) graph += "&after=" + encodeURIComponent(cursor);
    var payload = await graphGet(graph, token);
    var rows = payload.data || [];
    var found = [];
    var names = [];
    rows.forEach(function (conversation) {
      var shot = openScreenshot((conversation.messages && conversation.messages.data) || [], pageId);
      if (!shot) return;
      var inbox = inboxLink(conversation.link, pageId);
      participantNames(conversation, pageId).forEach(function (name) {
        if (names.indexOf(name) < 0) names.push(name);
      });
      found.push({
        conversation: conversation,
        fbName: customerName(conversation, pageId),
        shot: shot,
        threadKey: inbox ? inbox.threadKey : "",
        link: messengerInboxLink(pageId)
      });
    });
    var customers = await loadCustomerMatches(admin.access, names);
    var ids = [];
    var since = "";
    found.forEach(function (row) {
      row.customer = matchedCustomer(row.conversation, pageId, customers);
      if (row.customer && row.customer.id && ids.indexOf(row.customer.id) < 0) ids.push(row.customer.id);
      if (!since || String(row.shot.at) < since) since = row.shot.at;
    });
    var done = await loadDone(admin.access);
    var logbook = await loadLogbook(admin.access, ids, since);
    var threads = [];
    found.forEach(function (row) {
      var shot = row.shot;
      var doneKey = row.threadKey && shot.messageId && done.keys[row.threadKey + "\n" + shot.messageId];
      var logAt = "";
      if (row.customer && row.customer.id) {
        logbook.forEach(function (entry) {
          if (entry.customer_id !== row.customer.id) return;
          if (String(entry.created_at) >= String(shot.at) && (!logAt || String(entry.created_at) < logAt)) logAt = entry.created_at;
        });
      }
      if (!stillUnprocessed(shot, !!doneKey, logAt)) return;
      var display = row.customer && row.customer.name ? row.customer.name : row.fbName;
      threads.push({
        name: display,
        preview: preview(shot.preview) || "Payment screenshot",
        time: manila(shot.at),
        at: shot.at,
        thread_key: row.threadKey,
        message_id: shot.messageId,
        link: row.link,
        reply_url: replyFor(row.conversation, pageId, customers) || null,
        image_url: publicImageUrl(shot.imageUrl) || null
      });
    });
    threads.sort(function (a, b) { return String(a.at || "").localeCompare(String(b.at || "")); });
    return json({
      threads: threads,
      next_cursor: nextCursor(payload) || null,
      done_ready: done.ready
    });
  } catch (error) {
    if (cursor) return json({ threads: [], next_cursor: null, partial: true, done_ready: true });
    var code = error && error.graphCode;
    var text = clean(error && error.message, token);
    if (code === 10 || code === 200 || code === 230 || /permission/i.test(text)) {
      return json({ error: "Messenger attachments are not available with the current Page token." }, 502);
    }
    return json({ error: "Could not load conversations. Try Refresh." }, 502);
  }
}
