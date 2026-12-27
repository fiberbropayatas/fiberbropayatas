import { createRequire } from "node:module";
import { statementFromRow } from "../functions/api/soa/rules.js";

var require = createRequire(import.meta.url);
var soa = require("../assets/js/soa.js");
var failed = 0;

function check(name, actual, expected) {
  var ok = actual === expected;
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + actual + "\n  want " + expected);
  } else console.log("ok " + name);
}

var december = soa.billingDates(
  { due_date: "2026-12-20", period: "2026-12", created_at: "2026-12-01" },
  { due_date_number: 20 }
);
check("December period starts the day after the previous due date", december.periodStartIso, "2026-11-21");
check("December period ends on the due date", december.periodEndIso, "2026-12-20");
check("December invoice date is 10 days before the due date", december.invoiceDateIso, "2026-12-10");
check("December grace ends 14 days after the due date", december.graceEndIso, "2027-01-03");
check("December labels", december.periodStartLabel + " to " + december.periodEndLabel, "November 21, 2026 to December 20, 2026");

var april = soa.billingDates(
  { due_date: "2026-04-30", period: "2026-04" },
  { due_date_number: 31 }
);
check("30-day month keeps the clamped due date", april.dueIso, "2026-04-30");
check("31st looks back to the 31st of the previous month", april.periodStartIso, "2026-04-01");
check("April invoice date", april.invoiceDateIso, "2026-04-20");
check("April grace end", april.graceEndIso, "2026-05-14");

var march = soa.billingDates(
  { due_date: "2026-03-31", period: "2026-03" },
  { due_date_number: 31 }
);
check("March period starts the day after February's clamped due date", march.periodStartIso, "2026-03-01");
check("March period ends on March 31", march.periodEndIso, "2026-03-31");

var january = soa.billingDates(
  { due_date: "2026-01-05", period: "2026-01" },
  { due_date_number: 5 }
);
check("January period reaches into the previous year", january.periodStartIso, "2025-12-06");
check("January period ends on January 5", january.periodEndIso, "2026-01-05");
check("January invoice date", january.invoiceDateIso, "2025-12-26");
check("January grace end", january.graceEndIso, "2026-01-19");

var fallback = soa.build(
  { name: "Ana Cruz", due_date_number: 20, plan_speed: "50 Mbps" },
  { id: "bill", period: "2026-12", amount: 1000, previous_balance: 0, status: "unpaid", bill_number: "SI-120", created_at: "2026-12-01" },
  [{ id: "bill", period: "2026-12", amount: 1000, previous_balance: 0, status: "unpaid" }],
  []
);
check("missing due date uses the due day and period month", fallback.dueDateIso, "2026-12-20");
check("sample invoice date ignores created_at", fallback.invoiceDateIso, "2026-12-10");
check("sample previous balance stays the stored zero", fallback.previousBalance, 0);
check("sample current charge", fallback.currentCharges, 1000);
check("sample total due", fallback.totalDue, 1000);

var paidBill = soa.build(
  { name: "Ana Cruz", due_date_number: 20 },
  { id: "paid", period: "2026-11", amount: 1400, previous_balance: 400, status: "paid", bill_number: "SI-119" },
  [
    { id: "paid", period: "2026-11", amount: 1400, previous_balance: 400, status: "paid" },
    { id: "open", customer_id: "c1", period: "2026-12", amount: 1000, previous_balance: 0, status: "unpaid" }
  ],
  [{ invoice_id: "paid", amount: 1800, status: "confirmed" }]
);
check("paid bill total due is zero", paidBill.totalDue, 0);
check("paid bill does not print the full amount as due", paidBill.totalDue === 1400, false);
check("paid bill due is never negative", paidBill.totalDue < 0, false);

var partial = soa.build(
  { name: "Ana Cruz", due_date_number: 20 },
  { id: "open", customer_id: "c1", period: "2026-12", amount: 1000, previous_balance: 200, status: "unpaid", bill_number: "SI-120", due_date: "2026-12-20" },
  [{ id: "open", customer_id: "c1", period: "2026-12", amount: 1000, previous_balance: 200, status: "unpaid" }],
  [{ invoice_id: "open", amount: 300, status: "confirmed" }]
);
check("partial payment subtracts from amount plus previous balance", partial.totalDue, 900);
check("partial payment is listed on the statement", soa.html(partial).indexOf("Less: Payments") !== -1, true);

var older = soa.dueFor(
  { id: "old", customer_id: "c1", period: "2026-11", amount: 1000, previous_balance: 250, status: "unpaid" },
  [],
  soa.newestOpenId([
    { id: "old", customer_id: "c1", period: "2026-11", amount: 1000, previous_balance: 250, status: "unpaid" },
    { id: "new", customer_id: "c1", period: "2026-12", amount: 1000, previous_balance: 250, status: "unpaid" }
  ], "c1")
);
check("older open bill does not double-count previous balance", older, 1000);

check("newest open id is per customer", soa.newestOpenId([
  { id: "a-old", customer_id: "a", period: "2026-11", status: "unpaid" },
  { id: "a-new", customer_id: "a", period: "2026-12", status: "unpaid" },
  { id: "b-new", customer_id: "b", period: "2026-12", status: "pending" },
  { id: "b-paid", customer_id: "b", period: "2027-01", status: "paid" }
], "a"), "a-new");
check("newest open id for the other customer stays on that customer", soa.newestOpenId([
  { id: "a-new", customer_id: "a", period: "2026-12", status: "unpaid" },
  { id: "b-new", customer_id: "b", period: "2026-11", status: "pending" }
], "b"), "b-new");

var paidRow = statementFromRow({
  name: "Ana Cruz",
  due_date_number: 20,
  due_date: "2026-12-20",
  period: "2026-12",
  amount: 1400,
  previous_balance: 400,
  status: "PAID",
  bill_number: "20261215001411",
  paidAmount: 1800
});
check("statement paid bill total due is zero", paidRow.totalDue, 0);

var partialRow = statementFromRow({
  name: "Ana Cruz",
  due_date_number: 20,
  due_date: "2026-12-20",
  period: "2026-12",
  amount: 1000,
  previous_balance: 200,
  status: "unpaid",
  bill_number: "20261215001411",
  paidAmount: 300,
  isNewestOpen: true
});
check("statement partial payment uses amount plus previous balance minus paid", partialRow.totalDue, 900);

var olderRow = statementFromRow({
  name: "Ana Cruz",
  due_date_number: 20,
  due_date: "2026-11-20",
  period: "2026-11",
  amount: 1000,
  previous_balance: 250,
  status: "unpaid",
  bill_number: "20261115001411",
  isNewestOpen: false
});
check("statement older open bill drops previous balance", olderRow.totalDue, 1000);

var page = soa.html(fallback);
check("statement heading is STATEMENT OF ACCOUNT", page.indexOf("STATEMENT OF ACCOUNT") !== -1, true);
check("statement does not say SERVICE INVOICE", page.indexOf("SERVICE INVOICE") === -1, true);
var receipt = soa.html(Object.assign({}, fallback, { kind: "receipt" }));
check("receipt heading stays OFFICIAL RECEIPT", receipt.indexOf("OFFICIAL RECEIPT") !== -1, true);
check("statement says Bill number", page.indexOf("Bill number:") !== -1, true);
check("statement does not say Invoice number", page.indexOf("Invoice number") === -1, true);
check("statement says Billing Period", page.indexOf("Billing Period:") !== -1, true);
check("statement says Bill Date", page.indexOf("Bill Date:") !== -1, true);
check("statement does not say Invoice Period", page.indexOf("Invoice Period") === -1, true);
check("statement does not say Invoice Date", page.indexOf("Invoice Date") === -1, true);
check("reminder states 14 days", page.indexOf("14-day grace period") !== -1, true);
check("reminder names the grace end", page.indexOf("January 3, 2027") !== -1, true);
check("reminder mentions a promissory note", page.indexOf("promissory note") !== -1, true);

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
