import { parsePromise, classifyAccount } from "../functions/api/admin/promise-rule.js";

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
check("no conversation note", quiet && quiet.note, "No conversation found");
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
