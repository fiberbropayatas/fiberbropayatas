var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
var GRACE_DAYS = 14;
var PAGE_ID = "721922910999905";

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function clampDue(year, month, day) {
  var last = daysInMonth(year, month);
  var use = Math.min(Math.max(Number(day) || 1, 1), last);
  return new Date(year, month - 1, use);
}

function addDays(date, count) {
  var next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + count);
  return next;
}

function isoDate(date) {
  var month = date.getMonth() + 1;
  var day = date.getDate();
  return date.getFullYear() + "-" + (month < 10 ? "0" : "") + month + "-" + (day < 10 ? "0" : "") + day;
}

function formatLong(date) {
  return MONTHS[date.getMonth()] + " " + date.getDate() + ", " + date.getFullYear();
}

function parseIsoDate(value) {
  var match = String(value || "").slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function customerDueDay(customer) {
  if (!customer || customer.due_date_number == null || customer.due_date_number === "") return null;
  var day = Number(customer.due_date_number);
  if (isNaN(day) || day < 1) return null;
  return day;
}

function billingDates(invoice, customer) {
  var dueParts = parseIsoDate(invoice && invoice.due_date);
  var period = String(invoice && invoice.period || "").match(/^(\d{4})-(\d{2})/);
  var preferred = customerDueDay(customer);
  var due = null;
  var day = preferred;
  if (dueParts) {
    due = new Date(dueParts.year, dueParts.month - 1, dueParts.day);
    if (preferred) {
      var clamped = clampDue(dueParts.year, dueParts.month, preferred);
      day = clamped.getTime() === due.getTime() ? preferred : dueParts.day;
    } else day = dueParts.day;
  } else if (period && preferred) {
    due = clampDue(Number(period[1]), Number(period[2]), preferred);
    day = preferred;
  }
  if (!due || !day) return null;
  var year = due.getFullYear();
  var month = due.getMonth() + 1;
  var previousDue = clampDue(month === 1 ? year - 1 : year, month === 1 ? 12 : month - 1, day);
  var periodStart = addDays(previousDue, 1);
  var invoiceDate = addDays(due, -10);
  var graceEnd = addDays(due, GRACE_DAYS);
  return {
    dueIso: isoDate(due),
    periodStartIso: isoDate(periodStart),
    periodEndIso: isoDate(due),
    invoiceDateIso: isoDate(invoiceDate),
    graceEndIso: isoDate(graceEnd),
    dueLabel: formatLong(due),
    periodStartLabel: formatLong(periodStart),
    periodEndLabel: formatLong(due),
    invoiceDateLabel: formatLong(invoiceDate),
    graceEndLabel: formatLong(graceEnd),
    graceDays: GRACE_DAYS
  };
}

function formatBillNumber(invoiceDate, sequence) {
  var parts = parseIsoDate(invoiceDate);
  if (!parts) return "";
  var n = Number(sequence);
  if (!isFinite(n) || n < 1 || Math.floor(n) !== n) return "";
  var date = isoDate(new Date(parts.year, parts.month - 1, parts.day)).replace(/-/g, "");
  var tail = String(n);
  if (tail.length > 6) return "";
  while (tail.length < 6) tail = "0" + tail;
  return date + tail;
}

function threadKeyFromText(value) {
  var text = String(value || "");
  var selected = text.match(/[?&]selected_item_id=(\d+)/);
  if (selected) return selected[1];
  var inbox = text.match(/\/inbox\/(\d+)/);
  if (inbox) return inbox[1];
  return "";
}

function customerPsid(conversation, pageId) {
  var people = ((conversation && conversation.participants && conversation.participants.data) || []).filter(function (person) {
    return person && person.id && String(person.id) !== String(pageId);
  });
  if (people.length !== 1) return "";
  return String(people[0].id);
}

function foldName(value) {
  var text = String(value || "").trim().toLowerCase();
  try { text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); } catch (err) {}
  return text.replace(/\s+/g, " ");
}

function facebookNameOf(row) {
  var primary = String(row && row.facebook_name || "").trim();
  if (primary) return primary;
  return String(row && row.fb_account || "").trim();
}

function matchCanSend(match) {
  return match === "matched" || match === "stored_psid" || match === "facebook_name" || match === "customer_name";
}

function messengerStatusLabel(match) {
  if (match === "ambiguous" || match === "duplicate") return "duplicate FB name";
  if (matchCanSend(match)) return "matched";
  return "no match";
}

function participantNames(conversations, pageId) {
  var byName = {};
  (conversations || []).forEach(function (conversation) {
    var people = (conversation && conversation.participants && conversation.participants.data) || [];
    people.forEach(function (person) {
      if (!person || !person.id || String(person.id) === String(pageId)) return;
      var key = foldName(person.name);
      if (!key) return;
      if (!byName[key]) byName[key] = [];
      var psid = String(person.id);
      if (!byName[key].some(function (item) { return item.psid === psid; })) {
        byName[key].push({ psid: psid });
      }
    });
  });
  return byName;
}

function matchPsids(customers, conversations, pageId) {
  var byName = participantNames(conversations, pageId);
  var rows = customers || [];
  var counts = { matched: 0, ambiguous: 0, no_match: 0, stored_psid: 0 };
  var keyCount = {};
  function specFor(row) {
    var facebook = foldName(facebookNameOf(row));
    if (facebook) return { method: "facebook_name", key: facebook };
    var name = foldName(row && row.name);
    if (name) return { method: "customer_name", key: name };
    return null;
  }
  rows.forEach(function (row) {
    if (!row || !row.id) return;
    var spec = specFor(row);
    if (!spec) return;
    var id = spec.method + "\n" + spec.key;
    keyCount[id] = (keyCount[id] || 0) + 1;
  });
  var updates = [];
  rows.forEach(function (row) {
    if (!row || !row.id) return;
    var spec = specFor(row);
    if (spec && spec.method === "facebook_name" && (keyCount[spec.method + "\n" + spec.key] || 0) > 1) {
      updates.push({ customerId: row.id, status: "ambiguous", psid: "", threadKey: "", method: "ambiguous" });
      counts.ambiguous += 1;
      return;
    }
    var stored = String(row.messenger_psid || "").trim();
    if (stored) {
      updates.push({ customerId: row.id, status: "stored_psid", psid: stored, threadKey: String(row.messenger_thread_key || ""), method: "stored_psid" });
      counts.stored_psid += 1;
      counts.matched += 1;
      return;
    }
    if (!spec) {
      updates.push({ customerId: row.id, status: "no_match", psid: "", threadKey: "", method: "no_match" });
      counts.no_match += 1;
      return;
    }
    var people = byName[spec.key] || [];
    var customersWithKey = keyCount[spec.method + "\n" + spec.key] || 0;
    var status = "no_match";
    var psid = "";
    if (customersWithKey === 1 && people.length === 1) {
      status = spec.method;
      psid = people[0].psid;
    } else if (customersWithKey > 1 || people.length > 1) status = "ambiguous";
    updates.push({ customerId: row.id, status: status, psid: psid, threadKey: "", method: status });
    if (matchCanSend(status)) counts.matched += 1;
    else if (status === "ambiguous") counts.ambiguous += 1;
    else counts.no_match += 1;
  });
  return { updates: updates, counts: counts };
}

// One Graph page of conversations. 100 is the largest page this edge accepts.
var MATCH_CONVERSATION_LIMIT = 100;
var MATCH_PAGE_CAP = 100;

function participantsFromConversations(conversations, pageId) {
  var byPsid = {};
  (conversations || []).forEach(function (conversation) {
    var link = String(conversation && conversation.link || "");
    var threadKey = threadKeyFromText(link);
    var people = (conversation && conversation.participants && conversation.participants.data) || [];
    people.forEach(function (person) {
      if (!person || !person.id || String(person.id) === String(pageId)) return;
      var psid = String(person.id);
      if (byPsid[psid]) return;
      var name = String(person.name || "");
      byPsid[psid] = {
        psid: psid,
        name: name,
        folded_name: foldName(name),
        thread_link: link,
        thread_key: threadKey
      };
    });
  });
  return Object.keys(byPsid).map(function (psid) { return byPsid[psid]; });
}

// Same decision as soa_finalize_messenger_match. A stored PSID is left
// unchanged. Everyone else is matched only when the folded name is unique
// on both sides. Archived customers are left out. Statuses stay inside
// matched / duplicate / unmatched.
function matchMessengerRoster(customers, people, pageId) {
  var byName = {};
  (people || []).forEach(function (person) {
    if (!person || !person.psid || String(person.psid) === String(pageId)) return;
    var key = person.folded_name != null ? foldName(person.folded_name) : foldName(person.name);
    if (!key) return;
    if (!byName[key]) byName[key] = [];
    var psid = String(person.psid);
    if (!byName[key].some(function (item) { return item.psid === psid; })) {
      byName[key].push({ psid: psid, threadKey: String(person.thread_key || person.threadKey || "") });
    }
  });
  var rows = (customers || []).filter(function (row) {
    return row && row.id && row.stage !== "archived";
  });
  var keyCount = {};
  function specFor(row) {
    var facebook = foldName(facebookNameOf(row));
    if (facebook) return { method: "facebook_name", key: facebook };
    var name = foldName(row && row.name);
    if (name) return { method: "customer_name", key: name };
    return null;
  }
  rows.forEach(function (row) {
    var spec = specFor(row);
    if (!spec) return;
    var id = spec.method + "\n" + spec.key;
    keyCount[id] = (keyCount[id] || 0) + 1;
  });
  var updates = [];
  var counts = { matched: 0, duplicate: 0, ambiguous: 0, unmatched: 0, no_match: 0, stored_psid: 0 };
  rows.forEach(function (row) {
    var stored = String(row.messenger_psid || "").trim();
    if (stored) {
      updates.push({
        customerId: row.id,
        status: "stored_psid",
        psid: stored,
        threadKey: String(row.messenger_thread_key || ""),
        write: false
      });
      counts.stored_psid += 1;
      return;
    }
    var spec = specFor(row);
    var status = "unmatched";
    var psid = "";
    var threadKey = "";
    if (spec) {
      var group = byName[spec.key] || [];
      var customersWithKey = keyCount[spec.method + "\n" + spec.key] || 0;
      if (customersWithKey === 1 && group.length === 1) {
        status = "matched";
        psid = group[0].psid;
        threadKey = group[0].threadKey;
      } else if (customersWithKey > 1 || group.length > 1) status = "duplicate";
    }
    updates.push({ customerId: row.id, status: status, psid: psid, threadKey: threadKey, write: true });
    if (status === "matched") counts.matched += 1;
    else if (status === "duplicate") {
      counts.duplicate += 1;
      counts.ambiguous += 1;
    } else {
      counts.unmatched += 1;
      counts.no_match += 1;
    }
  });
  return { updates: updates, counts: counts };
}

function matchProgressNote(read, total) {
  var seen = Number(read) || 0;
  var all = Number(total) || 0;
  if (all > 0) return "Reading chats " + seen + "/" + all + "…";
  return "Reading chats " + seen + "…";
}

function matchResultNote(counts) {
  var row = counts || {};
  var duplicate = row.duplicate != null ? row.duplicate : row.ambiguous;
  var unmatched = row.unmatched != null ? row.unmatched : row.no_match;
  return "Matched " + (row.matched || 0) + ", duplicates " + (duplicate || 0) + ", unmatched " + (unmatched || 0) + ", stored " + (row.stored_psid || 0) + ".";
}

function matchLoopStep(state, payload) {
  var prior = state || {};
  var body = payload || {};
  var read = (Number(prior.read) || 0) + (Number(body.page_count) || 0);
  var total = Number(body.total) > 0 ? Number(body.total) : (Number(prior.total) || 0);
  var pages = (Number(prior.pages) || 0) + 1;
  var previous = String(prior.cursor || "");
  var next = typeof body.next_cursor === "string" ? body.next_cursor : "";
  var repeated = !!next && next === previous;
  var capped = pages >= MATCH_PAGE_CAP && !!next && !repeated;
  var finalize = !next || repeated || capped;
  var note = matchProgressNote(read, total);
  if (capped) note = "Stopped after " + MATCH_PAGE_CAP + " pages. " + note;
  return {
    read: read,
    total: total,
    pages: pages,
    cursor: finalize ? "" : next,
    note: note,
    finalize: finalize,
    capped: capped
  };
}

function lastInboundAt(messages, pageId) {
  var best = "";
  (messages || []).forEach(function (row) {
    if (!row || !row.created_time || !row.from || String(row.from.id) === String(pageId)) return;
    if (String(row.created_time) > best) best = String(row.created_time);
  });
  return best;
}

function within24h(lastInbound, now) {
  var then = new Date(lastInbound).getTime();
  var current = now instanceof Date ? now.getTime() : new Date(now).getTime();
  if (!lastInbound || isNaN(then) || isNaN(current)) return false;
  var elapsed = current - then;
  return elapsed >= 0 && elapsed <= 24 * 60 * 60 * 1000;
}

function normalizeMode(mode) {
  var value = String(mode || "off").trim().toLowerCase();
  if (value === "dry_run" || value === "allowlist" || value === "live") return value;
  return "off";
}

function allowlistHas(list, psid) {
  var items = String(list || "").split(",").map(function (item) { return item.trim(); }).filter(Boolean);
  return items.indexOf(String(psid || "")) !== -1;
}

function planSend(input) {
  var mode = normalizeMode(input && input.mode);
  if (input && input.alreadySent) return { status: "already_sent", callGraph: false, mode: mode };
  if (!input || !input.psid || !matchCanSend(input.match)) return { status: "no_match", callGraph: false, mode: mode };
  if (mode === "off") return { status: "off", callGraph: false, mode: mode };
  if (mode === "dry_run") return { status: "dry_run", callGraph: false, mode: mode };
  if (mode === "allowlist" && !allowlistHas(input.allowlist, input.psid)) return { status: "not_allowlisted", callGraph: false, mode: mode };
  if (!within24h(input.lastInbound, input.now || new Date())) return { status: "outside_24h", callGraph: false, mode: mode };
  return { status: "sent", callGraph: true, mode: mode };
}

function peso(amount) {
  var num = Number(amount);
  if (isNaN(num)) num = 0;
  return "₱" + num.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function firstName(name) {
  var text = String(name || "").trim();
  if (!text) return "customer";
  return text.split(/\s+/)[0];
}

function soaMessage(row) {
  var dates = row.dates;
  return "Hi " + firstName(row.name) + ", here is your FiberBro statement for bill " + row.billNumber +
    ": " + peso(row.amount) + " due " + dates.dueLabel +
    ". 14-day grace until " + dates.graceEndLabel +
    ". Please pay via GCash and send your reference number. Thank you!";
}

function statementFromRow(row) {
  var customer = {
    name: row.name,
    address: row.address,
    area: row.area,
    account_number: row.account_number,
    plan_speed: row.plan_speed || row.plan,
    plan: row.plan,
    due_date_number: row.due_date_number
  };
  var invoice = {
    id: row.id || "bill",
    due_date: row.due_date,
    period: row.period,
    amount: row.amount,
    previous_balance: row.previous_balance,
    bill_number: row.bill_number,
    status: row.status || "unpaid"
  };
  var dates = billingDates(invoice, customer);
  if (!dates) return null;
  var current = Number(invoice.amount) || 0;
  var status = String(invoice.status || "").toLowerCase();
  var closed = status === "paid" || status === "void";
  var newestFlag = row.isNewestOpen;
  if (newestFlag == null) newestFlag = row.is_newest_open;
  var previousBalance = !closed && newestFlag !== false ? (Number(invoice.previous_balance) || 0) : 0;
  var paymentsReceived = Number(row.payments_received) || 0;
  var paidOnInvoice = Number(row.paidAmount != null ? row.paidAmount : row.paid_on_invoice) || 0;
  var previousBill = row.previous_bill == null ? previousBalance : Number(row.previous_bill) || 0;
  var total = closed ? 0 : Math.max(0, current + previousBalance - paidOnInvoice);
  var speed = customer.plan_speed || customer.plan || "";
  return {
    kind: "soa",
    name: customer.name || "Customer",
    address: [customer.address, customer.area].filter(Boolean).join(", ") || "—",
    accountNumber: customer.account_number || "—",
    invoiceNumber: invoice.bill_number || "—",
    plan: speed ? String(speed).replace(/–/g, " - ") + " " + peso(current) : peso(current),
    periodStart: dates.periodStartLabel,
    periodEnd: dates.periodEndLabel,
    invoiceDate: dates.invoiceDateLabel,
    dueDate: dates.dueLabel,
    graceEnd: dates.graceEndLabel,
    previousBill: previousBill,
    paymentsReceived: paymentsReceived,
    previousBalance: previousBalance,
    currentCharges: current,
    paidOnInvoice: paidOnInvoice,
    status: invoice.status || "",
    paid: status === "paid",
    totalDue: total
  };
}

function soaFileName(billNumber) {
  var safe = String(billNumber || "statement").replace(/[^A-Za-z0-9-]/g, "");
  return "SOA-" + (safe || "statement") + ".pdf";
}

function tokenShapeOk(token) {
  return /^[a-f0-9]{64}$/.test(String(token || ""));
}

// One Pages invocation stays under the Workers free-plan cap of 50
// subrequests. 45 leaves room for the list call and, on the first pass,
// bill generation. A live send is 5 calls: inbound lookup, claim, text,
// PDF upload, and the finish write. Any other automatic result is 1 log.
var CRON_SUBREQUEST_CAP = 45;
var CRON_PAGE_LIMIT = 40;
var CRON_MAX_PASSES = 30;

function cleanCursor(value) {
  var text = String(value || "").trim();
  if (!text) return "";
  if (!/^[A-Za-z0-9-]{1,40}$/.test(text)) return "";
  return text;
}

function applyResolvedMatch(row, updates, keepSendable) {
  var found = (updates || []).filter(function (item) {
    return String(item && item.customerId || "") === String(row && row.customer_id || "");
  })[0];
  if (!found) return row;
  if (found.status === "ambiguous") {
    return Object.assign({}, row, { messenger_psid: "", messenger_match: "ambiguous" });
  }
  if (keepSendable && matchCanSend(row.messenger_match) && row.messenger_psid && !matchCanSend(found.status)) return row;
  return Object.assign({}, row, {
    messenger_psid: found.psid || "",
    messenger_match: found.status || "no_match"
  });
}

function cronAttemptCost(row, mode, allowlist) {
  var normalized = normalizeMode(mode);
  if (!row || !row.messenger_psid || !matchCanSend(row.messenger_match)) return 1;
  if (normalized === "off" || normalized === "dry_run") return 1;
  if (normalized === "allowlist" && !allowlistHas(allowlist, row.messenger_psid)) return 1;
  return 5;
}

function cronPage(rows, mode, allowlist, alreadyUsed) {
  var used = Number(alreadyUsed) || 0;
  var taken = [];
  var i;
  for (i = 0; i < (rows || []).length; i++) {
    var cost = cronAttemptCost(rows[i], mode, allowlist);
    if (used + cost > CRON_SUBREQUEST_CAP) break;
    used += cost;
    taken.push(rows[i]);
  }
  return { taken: taken, used: used, stoppedEarly: taken.length < (rows || []).length };
}

function cronContinuation(fetched, taken, stoppedEarly, lastBill, pageLimit) {
  var limit = pageLimit || CRON_PAGE_LIMIT;
  if (!fetched || !taken || !lastBill) return { done: true, nextCursor: "" };
  if (stoppedEarly || fetched >= limit) return { done: false, nextCursor: String(lastBill) };
  return { done: true, nextCursor: "" };
}

function cronSkipsInvoice(sends, today) {
  var day = String(today || "");
  return (sends || []).some(function (row) {
    if (!row) return false;
    if (row.status === "sent" || row.status === "sending") return true;
    return !!day && String(row.sent_on || "") === day;
  });
}

function readCronStep(ok, body, cursor) {
  if (!ok || !body || body.done || !body.next_cursor) return { stop: true, cursor: String(cursor || "") };
  var next = cleanCursor(body.next_cursor);
  if (!next || next === String(cursor || "")) return { stop: true, cursor: String(cursor || "") };
  return { stop: false, cursor: next };
}

function esc(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderSoaPage(payload) {
  var invoice = payload && payload.invoice || {};
  var customer = payload && payload.customer || {};
  var dates = billingDates(invoice, customer);
  if (!dates) return "";
  var amount = Number(invoice.amount) || 0;
  var previous = Number(invoice.previous_balance) || 0;
  return "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>FiberBro STATEMENT OF ACCOUNT</title></head><body>" +
    "<h1>STATEMENT OF ACCOUNT</h1>" +
    "<p><a href=\"?format=pdf\">Download PDF</a></p>" +
    "<p><strong>Name:</strong> " + esc(customer.name || "Customer") + "</p>" +
    "<p><strong>Account number:</strong> " + esc(customer.account_number || "—") + "</p>" +
    "<p><strong>Bill number:</strong> " + esc(invoice.bill_number || "—") + "</p>" +
    "<p><strong>Billing Period:</strong> " + esc(dates.periodStartLabel) + " to " + esc(dates.periodEndLabel) + "</p>" +
    "<p><strong>Bill Date:</strong> " + esc(dates.invoiceDateLabel) + "</p>" +
    "<p><strong>Due date:</strong> " + esc(dates.dueLabel) + "</p>" +
    "<p><strong>Amount:</strong> " + esc(peso(amount)) + "</p>" +
    "<p><strong>Previous balance:</strong> " + esc(peso(previous)) + "</p>" +
    "<p>A 14-day grace period runs until " + esc(dates.graceEndLabel) + ". After that, service is temporarily disconnected if there is no payment and no promissory note.</p>" +
    "</body></html>";
}

export {
  PAGE_ID,
  billingDates,
  formatBillNumber,
  threadKeyFromText,
  customerPsid,
  foldName,
  facebookNameOf,
  matchCanSend,
  messengerStatusLabel,
  matchPsids,
  applyResolvedMatch,
  MATCH_CONVERSATION_LIMIT,
  MATCH_PAGE_CAP,
  participantsFromConversations,
  matchMessengerRoster,
  matchProgressNote,
  matchResultNote,
  matchLoopStep,
  lastInboundAt,
  within24h,
  normalizeMode,
  planSend,
  soaMessage,
  statementFromRow,
  soaFileName,
  tokenShapeOk,
  renderSoaPage,
  peso,
  CRON_SUBREQUEST_CAP,
  CRON_PAGE_LIMIT,
  CRON_MAX_PASSES,
  cleanCursor,
  cronAttemptCost,
  cronPage,
  cronContinuation,
  cronSkipsInvoice,
  readCronStep
};
