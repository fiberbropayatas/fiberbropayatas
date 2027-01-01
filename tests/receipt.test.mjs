import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

var require = createRequire(import.meta.url);
var receipt = require("../assets/js/receipt.js");
var failed = 0;

function check(name, actual, expected) {
  var ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failed += 1;
    console.error("FAIL " + name + "\n  got " + JSON.stringify(actual) + "\n  want " + JSON.stringify(expected));
  } else console.log("ok " + name);
}

check("receipt numbers stay six digits", receipt.formatReceiptNo(6), "FB-RCPT-000006");
check("the next number continues past FB-RCPT-000005", receipt.nextReceiptNo([
  "FB-RCPT-000001", "FB-RCPT-000005", "SOA-9"
]), "FB-RCPT-000006");
check("the first receipt number is FB-RCPT-000001", receipt.nextReceiptNo([]), "FB-RCPT-000001");
check("payment channel is GCash", receipt.paymentChannel(), "GCash");
check("a paid invoice has no remaining balance", receipt.thisMonthBalance(
  { id: "inv", amount: 1000, status: "paid" },
  [{ invoice_id: "inv", status: "confirmed", amount: 1000 }]
), 0);
check("an open invoice keeps the unpaid part", receipt.thisMonthBalance(
  { id: "inv", amount: 1000, status: "unpaid" },
  [{ invoice_id: "inv", status: "confirmed", amount: 400 }]
), 600);

var proof = "data:image/png;base64,iVBORw0KGgo=";
var model = receipt.buildModel({
  receiptNo: "FB-RCPT-000006",
  date: "2026-12-15",
  customerName: "Juan Dela Cruz",
  accountNumber: "FB-1020",
  plan: "50 Mbps",
  billPeriod: "2026-12",
  amountPaid: 1000,
  referenceNo: "1234567890-I",
  invoice: { id: "inv", amount: 1000, status: "paid" },
  payments: [{ invoice_id: "inv", status: "confirmed", amount: 1000 }],
  proofSrc: proof,
  logoUrl: "/assets/img/fiberbro-logo.png"
});
var page = receipt.html(model);
var text = receipt.lines(model).join("\n");
check("the receipt uses the official logo", page.indexOf("/assets/img/fiberbro-logo.png") !== -1, true);
check("the receipt number is shown", text.indexOf("Receipt Number: FB-RCPT-000006") !== -1, true);
check("the date is shown", text.indexOf("Date: December 15, 2026") !== -1, true);
check("the customer name is shown", text.indexOf("Customer Name: Juan Dela Cruz") !== -1, true);
check("the account number is shown", text.indexOf("Account Number: FB-1020") !== -1, true);
check("the plan is shown", text.indexOf("Plan: 50 Mbps") !== -1, true);
check("the bill period is shown", text.indexOf("Bill Period: December 2026") !== -1, true);
check("the amount paid is shown", text.indexOf("Amount Paid: ₱1,000.00") !== -1, true);
check("the reference keeps digits only", text.indexOf("Reference Number: 1234567890") !== -1, true);
check("the payment channel is GCash only", text.indexOf("Payment Channel: GCash") !== -1, true);
check("the remaining balance is labeled This Month Balance", text.indexOf("This Month Balance: ₱0.00") !== -1, true);
check("the status is verified and processed", text.indexOf("VERIFIED AND PROCESSED") !== -1, true);
check("the proof panel is present", page.indexOf("Proof of Payment") !== -1 && page.indexOf(proof) !== -1, true);
check("the receipt does not show an internal -I marker", page.indexOf("-I") === -1 && text.indexOf("-I") === -1, true);
check("the receipt does not show a GCash account name", page.indexOf("GCash account") === -1 && page.indexOf("gcash_name") === -1, true);
check("svg proof is rejected", receipt.safeProof("data:image/svg+xml;base64,PHN2Zy8+"), "");
var proofMigration = readFileSync(new URL("../supabase/migrations/20270101a_receipt_proof_path.sql", import.meta.url), "utf8");
check("receipt lookup returns the payment proof path", proofMigration.indexOf("'proof_path', v_proof") !== -1 && proofMigration.indexOf("proof-file:") !== -1, true);
check("a missing screenshot uses the fallback", receipt.html(receipt.buildModel({
  receiptNo: "FB-RCPT-000006",
  date: "2026-12-15",
  customerName: "Juan Dela Cruz",
  amountPaid: 1000,
  referenceNo: "123",
  invoice: { id: "inv", amount: 1000, status: "paid" },
  payments: []
})).indexOf("No screenshot attached") !== -1, true);

var sql = readFileSync(new URL("../supabase/migrations/20261217b_auto_receipt_docs.sql", import.meta.url), "utf8");
var lookup = sql.indexOf("and l.customer_id is null;");
var guard = sql.indexOf("if rowlog.status = 'processed' then", lookup);
check("the recursion guard sits after the customer lookup", guard > lookup, true);
check("a processed row returns immediately", sql.indexOf("return 'processed';") !== -1, true);
check("the receipt insert is idempotent", sql.indexOf("on conflict (logbook_id) where logbook_id is not null do nothing") !== -1, true);
check("the receipt number uses the FB-RCPT sequence", sql.indexOf("'FB-RCPT-' || lpad(nextval('public.receipt_no_seq')::text, 6, '0')") !== -1, true);
check("existing receipt rows are not deleted", sql.indexOf("delete from public.receipt_docs") === -1, true);

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("all passed");
