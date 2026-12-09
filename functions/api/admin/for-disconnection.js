import { isRealPhoto, isReceiptMessage } from "../messenger/payment-rule.js";
import { parsePromise, classifyAccount, daysPast, latestBillPeriod, latestBillDue, alreadyDisconnected, sortDisconnectRows, createFetchBudget } from "./promise-rule.js";

var SUPABASE_URL = "https://lrzfaxhaujrrxivvphls.supabase.co";
var SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxyemZheGhhdWpycnhpdnZwaGxzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5NDUwNjksImV4cCI6MjEwOTUyMTA2OX0.xU2bFJrz0PM_CY3z5N0otOCog4lwoP6Jg4Quwv3sXp0";
var DEFAULT_PAGE_ID = "721922910999905";
var GRAPH_FIELDS = "participants,link,messages.limit(15){id,created_time,from,message,tags,sticker,attachments{mime_type,name,type,id,file_url,image_data}}";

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
    month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit"
  }).format(date);
}

function manilaDay(date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(date || new Date());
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

function participants(conversation) {
  return (conversation.participants && conversation.participants.data) || [];
}

function participantNames(conversation, pageId) {
  return participants(conversation).filter(function (person) {
    return person && String(person.id) !== String(pageId) && person.name;
  }).map(function (person) { return person.name; });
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

function attachmentList(message) {
  var raw = message && message.attachments;
  var list = Array.isArray(raw) ? raw : (raw && raw.data) || [];
  return list.filter(Boolean);
}

function hasRealPhoto(message) {
  return attachmentList(message).some(function (att) { return isRealPhoto(att); });
}

function sleep(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

function capError() {
  var err = new Error("cap");
  err.cap = true;
  return err;
}

async function budgetFetch(budget, url, options) {
  if (!budget.take()) throw capError();
  return fetch(url, options);
}

async function graphGet(url, token, budget) {
  var last = null;
  var attempt;
  for (attempt = 0; attempt < 2; attempt++) {
    if (attempt) await sleep(500);
    var response = await budgetFetch(budget, url, { headers: { Authorization: "Bearer " + token } });
    var body = await response.json().catch(function () { return {}; });
    if (response.ok) return body;
    last = new Error(clean((body && body.error && body.error.message) || "Facebook did not return conversations.", token));
    last.graphCode = body && body.error && body.error.code;
  }
  throw last;
}

async function requireAdmin(request, budget) {
  var header = request.headers.get("Authorization") || "";
  var match = header.match(/^Bearer\s+(\S+)$/i);
  if (!match) return { ok: false, status: 401, error: "Sign in required." };
  var response = await budgetFetch(budget, SUPABASE_URL + "/rest/v1/rpc/is_admin", {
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
  if (!response.ok || body !== true) return { ok: false, status: 403, error: "Only an admin can view For Disconnection." };
  return { ok: true, access: match[1] };
}

async function pagedGet(access, path, budget) {
  var rows = [];
  var from = 0;
  var capped = false;
  while (from < 20000) {
    if (!budget.can()) { capped = true; break; }
    var response = await budgetFetch(budget, SUPABASE_URL + path, {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: "Bearer " + access,
        Accept: "application/json",
        Range: from + "-" + (from + 999)
      }
    });
    if (!response.ok) return { ok: false, rows: rows, capped: capped };
    var chunk = await response.json().catch(function () { return []; });
    if (!Array.isArray(chunk)) return { ok: false, rows: rows, capped: capped };
    rows = rows.concat(chunk);
    if (chunk.length < 1000) return { ok: true, rows: rows, capped: capped };
    from += 1000;
  }
  return { ok: true, rows: rows, capped: capped };
}

function safeCursor(value) {
  return typeof value === "string" && /^[A-Za-z0-9+/_=-]{1,800}$/.test(value);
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

async function moreMessages(conversation, token, budget) {
  var messages = ((conversation.messages && conversation.messages.data) || []).slice();
  var next = conversation.messages && conversation.messages.paging && conversation.messages.paging.next;
  var left = 2;
  var capped = false;
  while (next && left > 0 && String(next).indexOf("https://graph.facebook.com/") === 0) {
    if (!budget.can()) { capped = true; break; }
    var payload;
    try { payload = await graphGet(next, token, budget); }
    catch (err) { capped = true; break; }
    messages = messages.concat(payload.data || []);
    next = payload.paging && payload.paging.next;
    left -= 1;
  }
  return { messages: messages, capped: capped };
}

function scan(messages, pageId, due) {
  var dueIso = due + "T00:00:00+08:00";
  var lastCustomerAt = "";
  var lastShotAt = "";
  var lastReceiptAt = "";
  var customerReplied = false;
  var best = null;
  (messages || []).forEach(function (row) {
    if (!row || !row.from || !row.created_time || isAutomatic(row)) return;
    if (String(row.created_time) < dueIso) return;
    var fromPage = String(row.from.id) === String(pageId);
    if (fromPage) {
      if (isReceiptMessage(row, pageId) && String(row.created_time) >= lastReceiptAt) lastReceiptAt = row.created_time;
      return;
    }
    customerReplied = true;
    if (String(row.created_time) >= lastCustomerAt) lastCustomerAt = row.created_time;
    if (hasRealPhoto(row) && String(row.created_time) >= lastShotAt) lastShotAt = row.created_time;
    var promise = parsePromise(row.message, row.created_time);
    if (promise && (!best || String(row.created_time) > String(best.at))) best = { at: row.created_time, promise: promise };
  });
  var shotAfter = !!(best && lastShotAt && String(lastShotAt) > String(best.at));
  var receiptAfter = !!(best && lastReceiptAt && String(lastReceiptAt) > String(best.at));
  return {
    customerReplied: customerReplied,
    lastCustomerAt: lastCustomerAt,
    lastShotAt: lastShotAt,
    lastReceiptAt: lastReceiptAt,
    promise: best ? best.promise : null,
    shotAfterPromise: shotAfter,
    receiptAfterPromise: receiptAfter
  };
}

export async function onRequestGet(context) {
  var env = context.env || {};
  var token = env.FACEBOOK_PAGE_TOKEN || "";
  var pageId = String(env.FACEBOOK_PAGE_ID || DEFAULT_PAGE_ID).trim();
  if (!/^\d+$/.test(pageId)) return json({ error: "Page id is not valid." }, 500);
  var cursor = "";
  var rows = [];
  try {
    var budget = createFetchBudget();
    var admin = await requireAdmin(context.request, budget);
    if (!admin.ok) return json({ error: admin.error }, admin.status);
    if (!token) return json({ error: "Messenger is not configured." }, 503);
    var today = manilaDay(new Date());
    var period = latestBillPeriod(today);
    var people = await pagedGet(admin.access, "/rest/v1/customers?select=id,name,account_number,stage,account_status,referral_account,facebook_name,fb_account,messenger&stage=eq.active&order=id", budget);
    var bills = await pagedGet(admin.access, "/rest/v1/billing_history?select=customer_id,period,due_date,sheet_status&period=eq." + encodeURIComponent(period) + "&sheet_status=in.(unpaid,pending)&order=customer_id", budget);
    if (!people.ok) return json({ error: "Could not load customers." }, 502);
    if (!bills.ok) return json({ error: "Could not load billing history." }, 502);
    var byBill = {};
    (bills.rows || []).forEach(function (bill) {
      if (!bill.customer_id) return;
      if (!byBill[bill.customer_id]) byBill[bill.customer_id] = [];
      byBill[bill.customer_id].push(bill);
    });
    var dueCustomers = (people.rows || []).filter(function (row) { return row.stage === "active" && !alreadyDisconnected(row.account_status); }).map(function (row) {
      return { row: row, due: latestBillDue(byBill[row.id], period, today) };
    }).filter(function (item) { return item.due && daysPast(item.due, today) >= 14; });
    var partial = !!(people.capped || bills.capped);
    var conversations = [];
    var pageCursor = "";
    if (!budget.can()) partial = true;
    while (budget.can()) {
      var graph = "https://graph.facebook.com/v23.0/" + pageId + "/conversations?platform=messenger&limit=20&fields=" + encodeURIComponent(GRAPH_FIELDS);
      if (pageCursor) graph += "&after=" + encodeURIComponent(pageCursor);
      cursor = pageCursor;
      var payload;
      try { payload = await graphGet(graph, token, budget); }
      catch (err) {
        if (err && err.cap) { partial = true; break; }
        if (conversations.length) { partial = true; break; }
        throw err;
      }
      conversations = conversations.concat(payload.data || []);
      pageCursor = nextCursor(payload);
      if (!pageCursor) break;
      if (!budget.can()) { partial = true; break; }
    }
    if (pageCursor) partial = true;
    var byCustomer = {};
    conversations.forEach(function (conversation) {
      var person = matchedCustomer(conversation, pageId, dueCustomers.map(function (item) { return item.row; }));
      if (!person || byCustomer[person.id]) return;
      byCustomer[person.id] = conversation;
    });
    for (var i = 0; i < dueCustomers.length; i++) {
      var item = dueCustomers[i];
      var conversation = byCustomer[item.row.id];
      var facts = { hasConversation: false, customerReplied: false, lastCustomerAt: "", lastShotAt: "", lastReceiptAt: "", promise: null, shotAfterPromise: false, receiptAfterPromise: false };
      if (conversation) {
        var loadedMessages = await moreMessages(conversation, token, budget);
        if (loadedMessages.capped) partial = true;
        var messages = loadedMessages.messages;
        var scanned = scan(messages, pageId, item.due);
        facts = {
          hasConversation: true,
          customerReplied: scanned.customerReplied,
          lastCustomerAt: scanned.lastCustomerAt,
          lastShotAt: scanned.lastShotAt,
          lastReceiptAt: scanned.lastReceiptAt,
          promise: scanned.promise,
          shotAfterPromise: scanned.shotAfterPromise,
          receiptAfterPromise: scanned.receiptAfterPromise
        };
      }
      var grouped = classifyAccount({
        due: item.due,
        today: today,
        hasConversation: !!conversation,
        customerReplied: facts.customerReplied,
        lastShotAt: facts.lastShotAt,
        lastReceiptAt: facts.lastReceiptAt,
        promise: facts.promise,
        shotAfterPromise: facts.shotAfterPromise,
        receiptAfterPromise: facts.receiptAfterPromise
      });
      if (!grouped) continue;
      rows.push({
        id: item.row.id,
        name: item.row.name || "Unnamed",
        account_number: item.row.account_number || "",
        referral_account: String(item.row.referral_account || "").trim(),
        group: grouped.group,
        note: grouped.note || "",
        due: item.due,
        days_past_due: daysPast(item.due, today),
        promise: grouped.promise,
        last_customer_at: facts.lastCustomerAt ? manila(facts.lastCustomerAt) : "",
        last_screenshot_at: facts.lastShotAt ? manila(facts.lastShotAt) : "",
        last_receipt_at: facts.lastReceiptAt ? manila(facts.lastReceiptAt) : ""
      });
    }
    rows = sortDisconnectRows(rows);
    return json({ rows: rows, partial: partial });
  } catch (error) {
    if (error && error.cap) return json({ rows: sortDisconnectRows(rows), partial: true });
    var text = clean(error && error.message, token);
    if ((error && (error.graphCode === 10 || error.graphCode === 200 || error.graphCode === 230)) || /permission/i.test(text)) {
      return json({ error: "Messenger attachments are not available with the current Page token." }, 502);
    }
    if (cursor) return json({ rows: [], partial: true });
    return json({ error: "Could not load For Disconnection. Try Refresh." }, 502);
  }
}
