(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.FiberBroSoa = api;
})(typeof window === "undefined" ? null : window, function () {
  function pesos(amount) {
    var num = Number(amount);
    if (isNaN(num)) num = 0;
    var sign = num < 0 ? "-" : "";
    return sign + "₱" + Math.abs(num).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function confirmedPaid(payments, invoiceId) {
    var total = 0;
    (payments || []).forEach(function (pay) {
      if (pay.status !== "confirmed") return;
      if (invoiceId && pay.invoice_id !== invoiceId) return;
      total += Number(pay.amount) || 0;
    });
    return total;
  }

  function newestOpenId(invoices) {
    var best = null;
    (invoices || []).forEach(function (row) {
      if (!row || (row.status !== "unpaid" && row.status !== "pending")) return;
      if (!best || String(row.period || "") > String(best.period || "")) best = row;
    });
    return best ? best.id : "";
  }

  function dueFor(invoice, payments, newestId) {
    if (!invoice || invoice.status === "void") return 0;
    var amount = Number(invoice.amount) || 0;
    var old = newestId && invoice.id === newestId ? (Number(invoice.previous_balance) || 0) : 0;
    return amount + old - confirmedPaid(payments, invoice.id);
  }

  function periodRange(period) {
    var match = String(period || "").match(/^(\d{4})-(\d{2})/);
    if (!match) return { start: period || "—", end: "—" };
    var start = new Date(Number(match[1]), Number(match[2]) - 1, 1);
    var end = new Date(Number(match[1]), Number(match[2]), 0);
    var fmt = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", year: "numeric" });
    return { start: fmt.format(start), end: fmt.format(end) };
  }

  function longDate(value, fallback) {
    if (!value) return fallback || "—";
    var date = new Date(value);
    if (isNaN(date.getTime())) {
      var day = String(value).slice(0, 10);
      date = new Date(day + "T00:00:00");
    }
    if (isNaN(date.getTime())) return String(value);
    return new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", year: "numeric" }).format(date);
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function priorInvoice(invoices, current) {
    var list = (invoices || []).filter(function (row) {
      return row && row.id !== current.id && row.status !== "void" && String(row.period || "") < String(current.period || "");
    });
    list.sort(function (a, b) { return String(b.period || "").localeCompare(String(a.period || "")); });
    return list[0] || null;
  }

  function build(customer, invoice, invoices, payments) {
    var newest = newestOpenId(invoices);
    var prior = priorInvoice(invoices, invoice);
    var previousBill = prior ? (Number(prior.amount) || 0) : (Number(invoice.previous_balance) || 0);
    var previousPaid = prior ? confirmedPaid(payments, prior.id) : 0;
    var countedOld = newest && invoice.id === newest ? (Number(invoice.previous_balance) || 0) : 0;
    var current = Number(invoice.amount) || 0;
    var paidHere = confirmedPaid(payments, invoice.id);
    var total = invoice.status === "void" ? 0 : current + countedOld - paidHere;
    var range = periodRange(invoice.period);
    var speed = customer.plan_speed || customer.plan || "";
    var plan = speed ? String(speed).replace(/–/g, " - ") + " " + pesos(current) : pesos(current);
    return {
      kind: "soa",
      name: customer.name || "Customer",
      address: [customer.address, customer.area].filter(Boolean).join(", ") || "—",
      accountNumber: customer.account_number || "—",
      invoiceNumber: invoice.bill_number || "—",
      plan: plan,
      periodStart: range.start,
      periodEnd: range.end,
      invoiceDate: longDate(invoice.created_at, range.start),
      dueDate: longDate(invoice.due_date, "—"),
      previousBill: previousBill,
      paymentsReceived: previousPaid,
      previousBalance: countedOld,
      currentCharges: current,
      paidOnInvoice: paidHere,
      totalDue: total
    };
  }

  function html(model) {
    var title = model.kind === "receipt" ? "OFFICIAL RECEIPT" : "SERVICE INVOICE";
    var origin = model.origin || "";
    var logo = model.logoUrl || (origin + "/assets/img/soa-logo.png");
    var qr = model.qrUrl || (origin + "/assets/img/soa-instapay-qr.png");
    return "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>FiberBro " + esc(title) + "</title><style>" +
      "@page{size:A4;margin:0}html,body{margin:0;background:#fff;color:#1c1c1c;font-family:Segoe UI,Arial,sans-serif}" +
      ".sheet{width:210mm;min-height:297mm;margin:0 auto;position:relative;overflow:hidden;background:#fff;box-sizing:border-box;padding:16mm 14mm 14mm}" +
      ".swoosh{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}" +
      ".body{position:relative;z-index:1}" +
      ".top,.meta,.foot{display:flex;justify-content:space-between;gap:16px}" +
      ".logo{height:78px;width:auto;display:block}" +
      ".who p,.meta p{margin:0 0 4px;font-size:13px}" +
      ".due{background:#fde8ea;padding:12px 16px;min-width:200px;text-align:right}" +
      ".due span{display:block;font-size:11px;font-weight:700;letter-spacing:.04em}" +
      ".due strong{display:inline-block;margin-top:6px;font-size:28px;color:#e31b23;border-bottom:2px solid #1c1c1c}" +
      "h1{text-align:center;color:#e31b23;letter-spacing:.14em;font-size:22px;margin:22px 0 12px}" +
      "table{width:100%;border-collapse:collapse;font-size:13px}" +
      "th{color:#e31b23;font-weight:700;text-align:left;border-top:2px solid #111;border-bottom:2px solid #111;padding:7px 0}" +
      "td{padding:3px 0}td.amt,th.amt{text-align:right}" +
      ".sub{color:#e31b23;font-weight:700;padding-top:12px}" +
      ".rule td{border-top:2px solid #111;padding-top:8px}" +
      ".grand td{font-weight:800;padding-top:10px;font-size:15px}" +
      ".foot{align-items:flex-end;margin-top:28px}" +
      ".qr img{width:128px;height:128px;display:block}" +
      ".qr p{margin:6px 0 0;font-size:12px;font-weight:700;max-width:140px}" +
      ".remind{background:#e31b23;color:#fff;padding:12px 14px;max-width:92mm}" +
      ".remind h2{margin:0 0 6px;font-size:14px;letter-spacing:.04em}" +
      ".remind p{margin:0;font-size:12px;line-height:1.45}" +
      "@media print{.sheet{margin:0}}" +
      "</style></head><body><article class=\"sheet\">" +
      "<svg class=\"swoosh\" viewBox=\"0 0 794 1123\" preserveAspectRatio=\"none\" aria-hidden=\"true\">" +
      "<defs><linearGradient id=\"redfade\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\"><stop offset=\"0\" stop-color=\"#ff4d55\"/><stop offset=\"1\" stop-color=\"#e31b23\"/></linearGradient></defs>" +
      "<polygon points=\"470,0 794,0 794,210\" fill=\"url(#redfade)\"/>" +
      "<polygon points=\"620,0 794,0 794,120\" fill=\"#1a1a1a\"/>" +
      "<line x1=\"430\" y1=\"0\" x2=\"794\" y2=\"250\" stroke=\"#1a1a1a\" stroke-width=\"4\"/>" +
      "<line x1=\"520\" y1=\"0\" x2=\"794\" y2=\"170\" stroke=\"#e31b23\" stroke-width=\"10\"/>" +
      "<polygon points=\"0,930 0,1123 240,1123\" fill=\"url(#redfade)\"/>" +
      "<polygon points=\"0,1000 0,1123 150,1123\" fill=\"#1a1a1a\"/>" +
      "<line x1=\"0\" y1=\"860\" x2=\"280\" y2=\"1123\" stroke=\"#1a1a1a\" stroke-width=\"4\"/>" +
      "<line x1=\"0\" y1=\"940\" x2=\"180\" y2=\"1123\" stroke=\"#e31b23\" stroke-width=\"8\"/>" +
      "</svg><div class=\"body\">" +
      "<div class=\"top\"><img class=\"logo\" src=\"" + esc(logo) + "\" alt=\"FiberBro\">" +
      "<div class=\"due\"><span>TOTAL DUE AMOUNT:</span><strong>" + esc(pesos(model.totalDue)) + "</strong></div></div>" +
      "<div class=\"who\" style=\"margin-top:14px\"><p><strong>Name:</strong> " + esc(model.name) + "</p>" +
      "<p><strong>Address:</strong> " + esc(model.address) + "</p></div>" +
      "<div class=\"meta\" style=\"margin-top:16px\"><div>" +
      "<p><strong>Invoice Period:</strong> " + esc(model.periodStart) + " to " + esc(model.periodEnd) + "</p>" +
      "<p><strong>Invoice Date:</strong> " + esc(model.invoiceDate) + "</p></div><div>" +
      "<p><strong>Account number:</strong> " + esc(model.accountNumber) + "</p>" +
      "<p><strong>Invoice number:</strong> " + esc(model.invoiceNumber) + "</p>" +
      "<p><strong>Plan:</strong> " + esc(model.plan) + "</p></div></div>" +
      "<h1>" + esc(title) + "</h1>" +
      "<table><thead><tr><th>BILL SUMMARY</th><th class=\"amt\">AMOUNT</th></tr></thead><tbody>" +
      "<tr><td class=\"sub\" colspan=\"2\">PREVIOUS CHARGES</td></tr>" +
      "<tr><td>Your Previous Bill</td><td class=\"amt\">" + esc(pesos(model.previousBill)) + "</td></tr>" +
      "<tr><td>Total Payment Received - Thank You!</td><td class=\"amt\">(" + esc(pesos(model.paymentsReceived)) + ")</td></tr>" +
      "<tr><td>Previous Balance (Due Immediately)</td><td class=\"amt\">" + esc(pesos(model.previousBalance)) + "</td></tr>" +
      "<tr class=\"rule\"><td colspan=\"2\"></td></tr>" +
      "<tr><td class=\"sub\" colspan=\"2\">CURRENT CHARGES</td></tr>" +
      "<tr><td>TOTAL CURRENT CHARGES</td><td class=\"amt\">" + esc(pesos(model.currentCharges)) + "</td></tr>" +
      "<tr><td>Please pay on or before " + esc(model.dueDate) + "</td><td></td></tr>" +
      (model.paidOnInvoice ? "<tr><td>Payment received on this invoice</td><td class=\"amt\">(" + esc(pesos(model.paidOnInvoice)) + ")</td></tr>" : "") +
      "<tr class=\"grand\"><td>TOTAL DUE (OVERDUE + CURRENT)</td><td class=\"amt\">" + esc(pesos(model.totalDue)) + "</td></tr>" +
      "</tbody></table>" +
      "<div class=\"foot\"><div class=\"qr\"><img src=\"" + esc(qr) + "\" alt=\"InstaPay QR code\"><p>Scan to pay via InstaPay / GCash</p></div>" +
      "<div class=\"remind\"><h2>IMPORTANT REMINDERS</h2><p>Please make sure to pay the full balance on or before " + esc(model.dueDate) +
      " to avoid service disconnection. Check the charges in this invoice and message us on our Facebook Page about any discrepancies within 15 days of the invoice date. If no issue is raised, the charges in this invoice will be considered correct.</p></div></div>" +
      "</div></article></body></html>";
  }

  function open(model) {
    var page = window.open("", "_blank");
    if (!page) return false;
    page.document.open();
    page.document.write(html(model));
    page.document.close();
    return true;
  }

  return {
    pesos: pesos,
    confirmedPaid: confirmedPaid,
    newestOpenId: newestOpenId,
    dueFor: dueFor,
    build: build,
    html: html,
    open: open
  };
});
