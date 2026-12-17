(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.FiberBroReceipt = api;
})(typeof window === "undefined" ? null : window, function () {
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function pesos(amount) {
    var num = Number(amount);
    if (isNaN(num)) num = 0;
    var sign = num < 0 ? "-" : "";
    return sign + "₱" + Math.abs(num).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatReceiptNo(n) {
    var num = Number(n);
    if (!isFinite(num) || num < 1 || Math.floor(num) !== num) return "";
    var text = String(num);
    while (text.length < 6) text = "0" + text;
    return "FB-RCPT-" + text;
  }

  function nextReceiptNo(existing) {
    var max = 0;
    (existing || []).forEach(function (no) {
      var match = String(no || "").match(/^FB-RCPT-(\d+)$/);
      if (!match) return;
      var value = Number(match[1]);
      if (value > max) max = value;
    });
    return formatReceiptNo(max + 1);
  }

  function formatDate(iso) {
    var match = String(iso || "").slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return "—";
    return MONTHS[Number(match[2]) - 1] + " " + Number(match[3]) + ", " + match[1];
  }

  function formatPeriod(period) {
    var match = String(period || "").match(/^(\d{4})-(\d{2})/);
    if (!match) return "—";
    return MONTHS[Number(match[2]) - 1] + " " + match[1];
  }

  function referenceNumber(value) {
    var digits = String(value || "").replace(/\D/g, "");
    return digits || "—";
  }

  function thisMonthBalance(invoice, payments) {
    if (!invoice || invoice.status === "paid" || invoice.status === "void") return 0;
    var amount = Number(invoice.amount) || 0;
    var paid = 0;
    (payments || []).forEach(function (pay) {
      if (!pay || pay.status !== "confirmed") return;
      if (invoice.id && pay.invoice_id && pay.invoice_id !== invoice.id) return;
      paid += Number(pay.amount) || 0;
    });
    var left = amount - paid;
    return left > 0 ? Math.round(left * 100) / 100 : 0;
  }

  function safeProof(src) {
    var value = String(src || "");
    if (!/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return "";
    return value;
  }

  function paymentChannel() {
    return "GCash";
  }

  function buildModel(input) {
    var row = input || {};
    var proof = safeProof(row.proofSrc);
    return {
      receiptNo: String(row.receiptNo || ""),
      date: formatDate(row.date),
      customerName: String(row.customerName || "Customer"),
      accountNumber: String(row.accountNumber || "—"),
      plan: String(row.plan || "—"),
      billPeriod: formatPeriod(row.billPeriod),
      amountPaid: pesos(row.amountPaid),
      referenceNo: referenceNumber(row.referenceNo),
      paymentChannel: paymentChannel(),
      thisMonthBalance: pesos(thisMonthBalance(row.invoice, row.payments)),
      status: "VERIFIED AND PROCESSED",
      proofSrc: proof,
      logoUrl: row.logoUrl || "/assets/img/fiberbro-logo.png"
    };
  }

  function lines(model) {
    return [
      "ACKNOWLEDGEMENT RECEIPT",
      "Receipt Number: " + model.receiptNo,
      "Date: " + model.date,
      "Customer Name: " + model.customerName,
      "Account Number: " + model.accountNumber,
      "Plan: " + model.plan,
      "Bill Period: " + model.billPeriod,
      "Amount Paid: " + model.amountPaid,
      "Reference Number: " + model.referenceNo,
      "Payment Channel: " + model.paymentChannel,
      "This Month Balance: " + model.thisMonthBalance,
      model.status,
      "Proof of Payment"
    ];
  }

  function html(input) {
    var model = input && input.receiptNo && input.paymentChannel ? input : buildModel(input);
    var proof = model.proofSrc
      ? "<img class=\"proof\" src=\"" + esc(model.proofSrc) + "\" alt=\"Proof of payment\">"
      : "<div class=\"empty\">No screenshot attached</div>";
    var rows = [
      ["Receipt Number", model.receiptNo],
      ["Date", model.date],
      ["Customer Name", model.customerName],
      ["Account Number", model.accountNumber],
      ["Plan", model.plan],
      ["Bill Period", model.billPeriod],
      ["Amount Paid", model.amountPaid],
      ["Reference Number", model.referenceNo],
      ["Payment Channel", model.paymentChannel],
      ["This Month Balance", model.thisMonthBalance]
    ].map(function (pair) {
      return "<p><span>" + esc(pair[0]) + "</span><strong>" + esc(pair[1]) + "</strong></p>";
    }).join("");
    return "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>FiberBro " + esc(model.receiptNo) + "</title><style>" +
      "@page{size:A4;margin:12mm}body{margin:0;background:#f6f3f4;color:#1c1c1c;font-family:Segoe UI,Arial,sans-serif}" +
      ".sheet{max-width:980px;margin:16px auto;background:#fff;border:1px solid #eadfe2;border-radius:16px;padding:24px}" +
      ".logo{height:64px;width:auto;display:block}" +
      "h1{margin:16px 0 8px;font-size:22px;letter-spacing:.04em}" +
      ".badge{display:inline-block;background:#157347;color:#fff;font-weight:700;letter-spacing:.04em;padding:6px 10px;border-radius:999px;font-size:12px}" +
      ".panels{display:flex;gap:20px;margin-top:18px}" +
      ".panel{flex:1;border:1px solid #eadfe2;border-radius:12px;padding:16px;min-width:0}" +
      ".panel h2{margin:0 0 12px;font-size:16px}" +
      ".panel p{display:flex;justify-content:space-between;gap:12px;margin:0 0 8px;font-size:14px}" +
      ".panel span{color:#6b5c62}" +
      ".proof{width:100%;max-height:520px;object-fit:contain;background:#f6f3f4;border-radius:8px}" +
      ".empty{min-height:220px;display:flex;align-items:center;justify-content:center;background:#f6f3f4;border-radius:8px;color:#6b5c62}" +
      "@media(max-width:720px){.panels{flex-direction:column}}" +
      "</style></head><body><article class=\"sheet\">" +
      "<img class=\"logo\" src=\"" + esc(model.logoUrl) + "\" alt=\"FiberBro\">" +
      "<h1>ACKNOWLEDGEMENT RECEIPT</h1><p class=\"badge\">" + esc(model.status) + "</p>" +
      "<div class=\"panels\"><section class=\"panel\"><h2>Payment</h2>" + rows + "</section>" +
      "<section class=\"panel\"><h2>Proof of Payment</h2>" + proof + "</section></div>" +
      "</article></body></html>";
  }

  return {
    pesos: pesos,
    formatReceiptNo: formatReceiptNo,
    nextReceiptNo: nextReceiptNo,
    formatDate: formatDate,
    formatPeriod: formatPeriod,
    referenceNumber: referenceNumber,
    thisMonthBalance: thisMonthBalance,
    safeProof: safeProof,
    paymentChannel: paymentChannel,
    buildModel: buildModel,
    lines: lines,
    html: html
  };
});
