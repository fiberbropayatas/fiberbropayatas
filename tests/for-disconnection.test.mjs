import { parsePromise, classifyAccount, latestBillPeriod, latestBillDue, alreadyDisconnected, dueCutoff, sortDisconnectRows, createFetchBudget, NO_CONVERSATION_NOTE, FETCH_CAP } from "../functions/api/admin/promise-rule.js";

var failed = 0;
function check(name, actual, expected) {
  var ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + JSON.stringify(actual) + "\n  want " + JSON.stringify(expected));
  } else console.log("ok " + name);
}

var at = "2026-12-08T02:00:00+00:00";
check("Dec 15 is parsed", parsePromise("babayaran ko Dec 15", at).date, "2026-12-15");
check("Dec 15 is not estimated", parsePromise("babayaran ko Dec 15", at).estimated, false);
check("bukas is the next day", parsePromise("bukas na babayaran", at).date, "2026-12-09");
check("sa sahod before the 15th", parsePromise("sa sahod ako magbabayad", at).date, "2026-12-15");
check("sa sahod after the 15th", parsePromise("sa sahod ako magbabayad", "2026-12-16T02:00:00+00:00").date, "2026-12-30");
check("bare promise is estimated", parsePromise("I promise", at).estimated, true);
check("bare promise is 7 days", parsePromise("I promise", at).date, "2026-12-15");
check("Friday from Tuesday", parsePromise("sa Friday babayaran", "2026-12-08T02:00:00+00:00").date, "2026-12-11");
check("not a promise", parsePromise("hello po", at), null);

var quiet = classifyAccount({ due: "2026-11-01", today: "2026-12-08", hasConversation: false });
check("no conversation is group 1", quiet && quiet.group, "No reply in 14 days");
check("no conversation note", quiet && quiet.note, NO_CONVERSATION_NOTE);
check("cutoff is 14 days earlier", dueCutoff("2026-12-08"), "2026-11-24");
check("latest bill period is November 2026", latestBillPeriod("2026-12-08"), "2026-11");
check("only the latest period bill qualifies", latestBillDue([
  { period: "2026-03", sheet_status: "unpaid", due_date: "2026-03-15" },
  { period: "2025-12", sheet_status: "unpaid", due_date: "2025-12-15" },
  { period: "2026-11", sheet_status: "paid", due_date: "2026-11-05" },
  { period: "2026-11", sheet_status: "unpaid", due_date: "2026-12-05" },
  { period: "2026-12", sheet_status: "unpaid", due_date: "2026-03-15" },
  { period: "2026-11", sheet_status: "unpaid", due_date: "2026-11-10" }
], "2026-11", "2026-12-08"), "2026-11-10");
check("pending latest bill counts", latestBillDue([{ period: "2026-11", status: "pending", due_date: "2026-11-01" }], "2026-11", "2026-12-08"), "2026-11-01");
check("paid latest bill does not qualify", latestBillDue([{ period: "2026-11", sheet_status: "paid", due_date: "2026-11-01" }], "2026-11", "2026-12-08"), "");
check("disconnected account is excluded", alreadyDisconnected("Disconnected"), true);
check("disconnected account ignores case and spaces", alreadyDisconnected("  DISCONNECTED "), true);
check("active account stays", alreadyDisconnected("Active"), false);
var ordered = sortDisconnectRows([
  { due: "2026-11-20", note: "", group: "No reply in 14 days" },
  { due: "2026-10-01", note: NO_CONVERSATION_NOTE, group: "No reply in 14 days" },
  { due: "2026-11-01", note: "", group: "No reply in 14 days" },
  { due: "2026-09-01", note: "", group: "Promise not fulfilled" }
]);
check("confirmed rows stay ahead of missing conversations", ordered.map(function (row) { return row.due; }), ["2026-09-01", "2026-11-01", "2026-11-20", "2026-10-01"]);
var budget = createFetchBudget();
var taken = 0;
while (budget.take()) taken += 1;
check("fetch cap is 45", taken, FETCH_CAP);
check("fetch cap blocks the next call", budget.take(), false);
check("recent due is skipped", classifyAccount({ due: "2026-12-01", today: "2026-12-08", hasConversation: false }), null);

var broken = classifyAccount({
  due: "2026-11-01",
  today: "2026-12-08",
  hasConversation: true,
  customerReplied: true,
  promise: { snippet: "babayaran Dec 1", date: "2026-12-01", estimated: false },
  shotAfterPromise: false,
  receiptAfterPromise: false
});
check("passed promise is group 2", broken && broken.group, "Promise not fulfilled");

var paid = classifyAccount({
  due: "2026-11-01",
  today: "2026-12-08",
  hasConversation: true,
  customerReplied: true,
  promise: { snippet: "babayaran", date: "2026-12-01", estimated: false },
  shotAfterPromise: true,
  receiptAfterPromise: false
});
check("screenshot after the promise is not group 2", paid, null);

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
