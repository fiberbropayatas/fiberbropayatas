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

  function statusKey(status) {
    return String(status || "").toLowerCase();
  }

  function isClosedBill(invoice) {
    var key = statusKey(invoice && invoice.status);
    return key === "paid" || key === "void";
  }

  function newestOpenId(invoices, customerId) {
    var best = null;
    var want = customerId == null || customerId === "" ? "" : String(customerId);
    (invoices || []).forEach(function (row) {
      if (!row) return;
      var key = statusKey(row.status);
      if (key !== "unpaid" && key !== "pending") return;
      if (want && String(row.customer_id || "") !== want) return;
      if (!best || String(row.period || "") > String(best.period || "")) best = row;
    });
    return best ? best.id : "";
  }

  function dueFor(invoice, payments, newestId) {
    if (!invoice || isClosedBill(invoice)) return 0;
    var amount = Number(invoice.amount) || 0;
    var old = newestId && invoice.id === newestId ? (Number(invoice.previous_balance) || 0) : 0;
    return Math.max(0, amount + old - confirmedPaid(payments, invoice.id));
  }

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var GRACE_DAYS = 14;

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
      } else {
        day = dueParts.day;
      }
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
    var newest = newestOpenId(invoices, invoice && invoice.customer_id);
    var prior = priorInvoice(invoices, invoice);
    var previousBill = prior ? (Number(prior.amount) || 0) : (Number(invoice.previous_balance) || 0);
    var previousPaid = prior ? confirmedPaid(payments, prior.id) : 0;
    var closed = isClosedBill(invoice);
    var countedOld = !closed && newest && invoice.id === newest ? (Number(invoice.previous_balance) || 0) : 0;
    var current = Number(invoice.amount) || 0;
    var paidHere = confirmedPaid(payments, invoice.id);
    var total = closed ? 0 : Math.max(0, current + countedOld - paidHere);
    var dates = billingDates(invoice, customer) || {};
    var speed = customer.plan_speed || customer.plan || "";
    var plan = speed ? String(speed).replace(/–/g, " - ") + " " + pesos(current) : pesos(current);
    return {
      kind: "soa",
      name: customer.name || "Customer",
      address: [customer.address, customer.area].filter(Boolean).join(", ") || "—",
      accountNumber: customer.account_number || "—",
      invoiceNumber: invoice.bill_number || "—",
      plan: plan,
      periodStart: dates.periodStartLabel || "—",
      periodEnd: dates.periodEndLabel || "—",
      invoiceDate: dates.invoiceDateLabel || "—",
      dueDate: dates.dueLabel || "—",
      graceEnd: dates.graceEndLabel || "—",
      graceDays: dates.graceDays || GRACE_DAYS,
      periodStartIso: dates.periodStartIso || "",
      periodEndIso: dates.periodEndIso || "",
      invoiceDateIso: dates.invoiceDateIso || "",
      dueDateIso: dates.dueIso || "",
      graceEndIso: dates.graceEndIso || "",
      previousBill: previousBill,
      paymentsReceived: previousPaid,
      previousBalance: countedOld,
      currentCharges: current,
      paidOnInvoice: paidHere,
      status: invoice.status || "",
      paid: closed && statusKey(invoice.status) === "paid",
      totalDue: total
    };
  }

  function html(model) {
    var title = model.kind === "receipt" ? "OFFICIAL RECEIPT" : "STATEMENT OF ACCOUNT";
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
      "<p><strong>Billing Period:</strong> " + esc(model.periodStart) + " to " + esc(model.periodEnd) + "</p>" +
      "<p><strong>Bill Date:</strong> " + esc(model.invoiceDate) + "</p></div><div>" +
      "<p><strong>Account number:</strong> " + esc(model.accountNumber) + "</p>" +
      "<p><strong>Bill number:</strong> " + esc(model.invoiceNumber) + "</p>" +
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
      (model.paidOnInvoice ? "<tr><td>Less: Payments</td><td class=\"amt\">(" + esc(pesos(model.paidOnInvoice)) + ")</td></tr>" : "") +
      "<tr class=\"grand\"><td>TOTAL DUE (OVERDUE + CURRENT)</td><td class=\"amt\">" + esc(pesos(model.totalDue)) + (model.paid ? " Paid" : "") + "</td></tr>" +
      "</tbody></table>" +
      "<div class=\"foot\"><div class=\"qr\"><img src=\"" + esc(qr) + "\" alt=\"InstaPay QR code\"><p>Scan to pay via InstaPay / GCash</p></div>" +
      "<div class=\"remind\"><h2>IMPORTANT REMINDERS</h2><p>Please pay the full balance on or before " + esc(model.dueDate) +
      ". A 14-day grace period runs until " + esc(model.graceEnd) +
      ". After that, service is temporarily disconnected if there is no payment and no promissory note. Check the charges in this invoice and message us on our Facebook Page about any discrepancies within 15 days of the invoice date. If no issue is raised, the charges in this invoice will be considered correct.</p></div></div>" +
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
    isClosedBill: isClosedBill,
    billingDates: billingDates,
    build: build,
    html: html,
    open: open
  };
});
