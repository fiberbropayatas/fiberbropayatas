var WEEKDAYS = {
  sunday: 0, sun: 0, linggo: 0,
  monday: 1, mon: 1, lunes: 1,
  tuesday: 2, tue: 2, tues: 2, martes: 2,
  wednesday: 3, wed: 3, miyerkules: 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4, huwebes: 4,
  friday: 5, fri: 5, biyernes: 5,
  saturday: 6, sat: 6, sabado: 6
};
var MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
};

function manilaParts(iso) {
  var fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short"
  });
  var map = {};
  fmt.formatToParts(new Date(iso)).forEach(function (part) { map[part.type] = part.value; });
  return { year: Number(map.year), month: Number(map.month), day: Number(map.day), weekday: map.weekday };
}

function isoDate(year, month, day) {
  var m = month < 10 ? "0" + month : String(month);
  var d = day < 10 ? "0" + day : String(day);
  return year + "-" + m + "-" + d;
}

function addCalendarDays(year, month, day, count) {
  var date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + count);
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() };
}

function weekdayIndex(name) {
  var key = String(name || "").toLowerCase();
  return WEEKDAYS[key] == null ? null : WEEKDAYS[key];
}

function messageWeekday(parts) {
  var names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return names.indexOf(parts.weekday);
}

function nextWeekday(parts, target) {
  var current = messageWeekday(parts);
  if (current < 0 || target == null) return "";
  var delta = (target - current + 7) % 7;
  var next = addCalendarDays(parts.year, parts.month, parts.day, delta);
  return isoDate(next.year, next.month, next.day);
}

function nextPayday(parts) {
  if (parts.day < 15) return isoDate(parts.year, parts.month, 15);
  if (parts.month !== 2 && parts.day < 30) return isoDate(parts.year, parts.month, 30);
  var month = parts.month === 12 ? 1 : parts.month + 1;
  var year = parts.month === 12 ? parts.year + 1 : parts.year;
  return isoDate(year, month, 15);
}

function onOrAfterMessage(parts, year, month, day) {
  var candidate = isoDate(year, month, day);
  var spoken = isoDate(parts.year, parts.month, parts.day);
  if (candidate < spoken) return isoDate(year + 1, month, day);
  return candidate;
}

function snippet(text) {
  var value = String(text || "").replace(/\s+/g, " ").trim();
  if (value.length > 120) return value.slice(0, 117) + "...";
  return value;
}

function isPromiseText(text) {
  var value = String(text || "").toLowerCase();
  var words = ["promise", "promissory", "babayaran", "magbabayad", "bayad ko", "sa sahod", "bukas", "next week"];
  var i;
  for (i = 0; i < words.length; i++) if (value.indexOf(words[i]) !== -1) return true;
  if (/\bsa\s+(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat|linggo|lunes|martes|miyerkules|huwebes|biyernes|sabado)\b/.test(value)) return true;
  if (/\bsa\s+\d{1,2}\b/.test(value)) return true;
  if (/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b/.test(value)) return true;
  return false;
}

function parsePromise(text, at) {
  if (!isPromiseText(text) || !at) return null;
  var value = String(text || "");
  var lower = value.toLowerCase();
  var parts = manilaParts(at);
  var date = "";
  var estimated = false;
  var monthHit = lower.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})\b/);
  var dayHit = lower.match(/\bsa\s+(\d{1,2})\b/);
  var weekHit = lower.match(/\b(?:sa\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat|linggo|lunes|martes|miyerkules|huwebes|biyernes|sabado)\b/);
  if (monthHit && MONTHS[monthHit[1]] && Number(monthHit[2]) >= 1 && Number(monthHit[2]) <= 31) {
    date = onOrAfterMessage(parts, parts.year, MONTHS[monthHit[1]], Number(monthHit[2]));
  } else if (lower.indexOf("bukas") !== -1) {
    var tomorrow = addCalendarDays(parts.year, parts.month, parts.day, 1);
    date = isoDate(tomorrow.year, tomorrow.month, tomorrow.day);
  } else if (lower.indexOf("next week") !== -1) {
    var week = addCalendarDays(parts.year, parts.month, parts.day, 7);
    date = isoDate(week.year, week.month, week.day);
  } else if (lower.indexOf("sa sahod") !== -1) {
    date = nextPayday(parts);
  } else if (weekHit && weekdayIndex(weekHit[1]) != null) {
    date = nextWeekday(parts, weekdayIndex(weekHit[1]));
  } else if (dayHit && Number(dayHit[1]) >= 1 && Number(dayHit[1]) <= 31) {
    var day = Number(dayHit[1]);
    var month = parts.month;
    var year = parts.year;
    if (day < parts.day) {
      month += 1;
      if (month > 12) { month = 1; year += 1; }
    }
    date = isoDate(year, month, day);
  } else {
    var plus = addCalendarDays(parts.year, parts.month, parts.day, 7);
    date = isoDate(plus.year, plus.month, plus.day);
    estimated = true;
  }
  return { snippet: snippet(value), date: date, estimated: estimated };
}

var NO_CONVERSATION_NOTE = "No conversation found in recent Messenger history";
var FETCH_CAP = 45;

function daysPast(due, today) {
  var a = Date.UTC(Number(due.slice(0, 4)), Number(due.slice(5, 7)) - 1, Number(due.slice(8, 10)));
  var b = Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)));
  return Math.round((b - a) / 86400000);
}

function unpaidBillStatus(status) {
  var value = String(status || "").toLowerCase();
  return value === "unpaid" || value === "pending";
}

function alreadyDisconnected(status) {
  return String(status || "").trim().toLowerCase() === "disconnected";
}

function latestBillPeriod(today) {
  var year = Number(String(today).slice(0, 4));
  var month = Number(String(today).slice(5, 7)) - 1;
  if (month < 1) {
    month = 12;
    year -= 1;
  }
  return year + "-" + (month < 10 ? "0" + month : String(month));
}

function latestBillDue(bills, period, today) {
  var best = "";
  (bills || []).forEach(function (bill) {
    if (String(bill.period || "") !== String(period || "")) return;
    var status = bill.sheet_status != null ? bill.sheet_status : bill.status;
    var due = String(bill.due_date || "").slice(0, 10);
    if (!unpaidBillStatus(status) || !/^\d{4}-\d{2}-\d{2}$/.test(due)) return;
    if (daysPast(due, today) < 14) return;
    if (!best || due < best) best = due;
  });
  return best;
}

function dueCutoff(today) {
  var back = addCalendarDays(Number(today.slice(0, 4)), Number(today.slice(5, 7)), Number(today.slice(8, 10)), -14);
  return isoDate(back.year, back.month, back.day);
}

function sortDisconnectRows(rows) {
  return (rows || []).slice().sort(function (a, b) {
    var aMiss = a && a.note === NO_CONVERSATION_NOTE ? 1 : 0;
    var bMiss = b && b.note === NO_CONVERSATION_NOTE ? 1 : 0;
    if (aMiss !== bMiss) return aMiss - bMiss;
    return String(a.due || "").localeCompare(String(b.due || ""));
  });
}

function createFetchBudget(cap) {
  var used = 0;
  var limit = cap == null ? FETCH_CAP : cap;
  return {
    can: function () { return used < limit; },
    take: function () {
      if (used >= limit) return false;
      used += 1;
      return true;
    },
    used: function () { return used; }
  };
}

function classifyAccount(input) {
  if (!input || !input.due || !input.today || daysPast(input.due, input.today) < 14) return null;
  if (!input.hasConversation) {
    return {
      group: "No reply in 14 days",
      note: NO_CONVERSATION_NOTE,
      promise: null,
      lastCustomerAt: "",
      lastShotAt: "",
      lastReceiptAt: ""
    };
  }
  var promise = input.promise || null;
  var shotAfter = input.shotAfterPromise;
  var receiptAfter = input.receiptAfterPromise;
  if (promise && promise.date < input.today && !shotAfter && !receiptAfter) {
    return {
      group: "Promise not fulfilled",
      note: "",
      promise: promise,
      lastCustomerAt: input.lastCustomerAt || "",
      lastShotAt: input.lastShotAt || "",
      lastReceiptAt: input.lastReceiptAt || ""
    };
  }
  if (!input.customerReplied && !input.lastShotAt && !input.lastReceiptAt) {
    return {
      group: "No reply in 14 days",
      note: "",
      promise: null,
      lastCustomerAt: "",
      lastShotAt: "",
      lastReceiptAt: ""
    };
  }
  return null;
}

export {
  parsePromise,
  isPromiseText,
  classifyAccount,
  daysPast,
  alreadyDisconnected,
  latestBillPeriod,
  latestBillDue,
  dueCutoff,
  sortDisconnectRows,
  createFetchBudget,
  NO_CONVERSATION_NOTE,
  FETCH_CAP
};
