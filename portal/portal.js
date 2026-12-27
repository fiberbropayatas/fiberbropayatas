(function () {
  "use strict";

  var TOKEN_KEY = "fiberbro_portal_token";
  var statusEl = document.getElementById("portal-status");
  var bodyEl = document.getElementById("portal-body");
  var logoutButton = document.getElementById("logout");
  var clientPromise = null;
  var token = window.localStorage ? localStorage.getItem(TOKEN_KEY) : "";
  var current = null;

  function englishError(error, fallback) {
    var message = (error && error.message) || fallback || "Something went wrong. Try again.";
    if (message.indexOf("Pumili ng uri") !== -1) return "Choose a problem type.";
    if (message.indexOf("Ilagay ang detalye") !== -1) return "Enter the problem details.";
    if (message.indexOf("Hindi magawang mag-login") !== -1) return "Could not log in. Check the account number and PIN.";
    return message;
  }

  function categoryLabel(value) {
    var labels = {
      "Walang internet": "No internet",
      "Mabagal ang connection": "Slow connection",
      "Iba pa": "Something else"
    };
    return labels[value] || value || "";
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function peso(amount) {
    var num = Number(amount);
    if (isNaN(num)) return "";
    return "₱" + num.toLocaleString("en-PH", { maximumFractionDigits: 2 });
  }

  function showStatus(type, message) {
    statusEl.className = "form-status " + (type === "success" ? "is-success" : "is-error");
    statusEl.textContent = message;
    statusEl.hidden = false;
  }

  function clearStatus() {
    statusEl.hidden = true;
    statusEl.className = "form-status";
  }

  function portalSupabaseLib(mod) {
    if (mod && typeof mod.createClient === "function") return mod;
    if (mod && mod.default && typeof mod.default.createClient === "function") return mod.default;
    if (window.supabase && typeof window.supabase.createClient === "function") return window.supabase;
    throw new Error("Supabase library did not expose createClient.");
  }

  function loadPortalSupabase() {
    if (window.supabase && typeof window.supabase.createClient === "function") {
      return Promise.resolve(window.supabase);
    }
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = "/assets/js/vendor/supabase-2.48.1.min.js";
      script.async = true;
      script.onload = function () {
        try { resolve(portalSupabaseLib(window.supabase)); } catch (error) { reject(error); }
      };
      script.onerror = function () { reject(new Error("Local Supabase library failed to load.")); };
      document.head.appendChild(script);
    }).catch(function () {
      return import("https://esm.sh/@supabase/supabase-js@2.48.1").then(portalSupabaseLib);
    }).catch(function () {
      return import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.48.1/+esm").then(portalSupabaseLib);
    });
  }

  function getClient() {
    if (clientPromise) return clientPromise;
    var cfg = window.FIBERBRO_SUPABASE;
    if (!cfg || typeof cfg.isConfigured !== "function" || !cfg.isConfigured()) {
      clientPromise = Promise.resolve(null);
      return clientPromise;
    }
    clientPromise = loadPortalSupabase().then(function (mod) {
      return mod.createClient(cfg.url, cfg.anonKey, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, lock: function (name, acquireTimeout, fn) { return fn(); } }
      });
    });
    return clientPromise;
  }

  function leave() {
    if (window.localStorage) localStorage.removeItem(TOKEN_KEY);
    location.replace("/login/");
  }

  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, 1600 / Math.max(img.width, img.height));
        var canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob(function (blob) {
          if (!blob) reject(new Error("Could not compress the photo."));
          else resolve(blob);
        }, "image/jpeg", 0.8);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("Could not read the photo. Choose a JPG or PNG."));
      };
      img.src = url;
    });
  }

  function proofPath() {
    var alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
    var rand = "";
    var bytes = new Uint8Array(12);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    for (var i = 0; i < bytes.length; i++) rand += alphabet.charAt(bytes[i] % alphabet.length);
    return "proofs/" + rand + ".jpg";
  }

  function openBills(invoices) {
    return (invoices || []).filter(function (bill) {
      return bill.status === "unpaid" || bill.status === "pending";
    });
  }

  function billDue(bill, invoices, payments) {
    if (!window.FiberBroSoa) return Number(bill.amount) || 0;
    var due = FiberBroSoa.dueFor(bill, payments, FiberBroSoa.newestOpenId(invoices));
    return due > 0 ? due : 0;
  }

  function render(data, settings) {
    var account = data.account || {};
    var invoices = data.invoices || [];
    var payments = data.payments || [];
    var tickets = data.tickets || [];
    var bills = openBills(invoices);
    var qrUrl = (settings.gcash_qr_url || "").trim();
    var gcashBody = qrUrl
      ? "<img src=\"" + esc(qrUrl) + "\" alt=\"GCash QR\">"
      : "<p>Number: " + esc(settings.gcash_number || "Not set yet") + "<br>Name: " + esc(settings.gcash_name || "") + "</p>";
    var payForm = "";
    if (!bills.length) {
      payForm = "<p>You have no balance right now.</p>";
    } else {
      var list = bills.map(function (bill, index) {
        return "<button type=\"button\" class=\"bill-choice" + (index === 0 ? " is-selected" : "") + "\" data-id=\"" + esc(bill.id) + "\">" +
          "<span><strong>" + esc(bill.period) + "</strong><br><span class=\"pay-note\">Due " + esc(bill.due_date || "—") + " · old balance " + esc(peso(bill.previous_balance || 0)) + "</span></span>" +
          "<strong>" + esc(peso(billDue(bill, invoices, payments))) + "</strong></button>";
      }).join("");
      payForm = "<div class=\"bill-list\">" + list + "</div>" +
        "<div class=\"gcash-box\"><strong>GCash</strong>" + gcashBody +
        (settings.payment_note ? "<p class=\"pay-note\">" + esc(settings.payment_note) + "</p>" : "") +
        "</div>" +
        "<form id=\"pay-form\" class=\"form-grid\">" +
        "<div class=\"field\"><label for=\"pay-method\">Method</label><select id=\"pay-method\"><option value=\"gcash\">GCash</option><option value=\"bank\">Bank</option></select></div>" +
        "<div class=\"field\"><label for=\"amount\">Amount</label><input id=\"amount\" type=\"number\" min=\"0.01\" step=\"0.01\" required value=\"" + esc(billDue(bills[0], invoices, payments)) + "\"></div>" +
        "<div class=\"field\"><label for=\"reference\">Reference number</label><input id=\"reference\" required placeholder=\"GCash or bank reference\"></div>" +
        "<div class=\"field\"><label for=\"payer\">Name of payer <span class=\"hint\">(optional)</span></label><input id=\"payer\"></div>" +
        "<div class=\"field\"><label for=\"proof\">Receipt screenshot <span class=\"hint\">(JPG/PNG/WebP, max 2 MB)</span></label><input id=\"proof\" type=\"file\" accept=\"image/jpeg,image/png,image/webp\"></div>" +
        "<button class=\"btn btn-primary\" type=\"submit\">Send payment</button></form>";
      current = { invoiceId: bills[0].id, bills: bills, invoices: invoices, payments: payments };
    }
    var invoiceRows = invoices.map(function (bill) {
      return "<li>" + esc(bill.period) + " · monthly " + esc(peso(bill.amount)) + " · old balance " + esc(peso(bill.previous_balance || 0)) +
        " · total due " + esc(peso(billDue(bill, invoices, payments))) + " · " + esc(bill.status) + "</li>";
    }).join("") || "<li>No bills yet.</li>";
    function payLabel(status) {
      if (status === "pending") return "Pending";
      if (status === "confirmed") return "Confirmed";
      if (status === "rejected") return "Rejected";
      return status || "";
    }
    var paymentRows = payments.map(function (pay) {
      return "<li>" + esc(peso(pay.amount)) + " · " + esc(pay.method) + " · " + esc(payLabel(pay.status)) + " · " + esc(pay.reference_no || "") +
        (pay.reject_reason ? "<br><span class=\"pay-note\">" + esc(pay.reject_reason) + "</span>" : "") + "</li>";
    }).join("") || "<li>No payments yet.</li>";
    var history = ledger(invoices, payments);
    var historyRows = history.events.map(function (event) {
      return "<li>" + esc(event.kind) + " " + esc(event.label) + " · " + esc(peso(event.charge || event.credit)) + " · balance " + esc(peso(event.balance)) + "</li>";
    }).join("") || "<li>No transactions yet.</li>";
    var receipts = data.receipts || [];
    var receiptRows = receipts.map(function (row) {
      return "<li>" + esc(row.date || "") + " · " + esc(row.reference || "") + " · " + esc(peso(row.amount)) +
        " · " + esc(row.cutoff || "") + " <button type=\"button\" class=\"btn btn-secondary\" data-receipt=\"" + esc(row.id) + "\">Download receipt</button></li>";
    }).join("") || "<li>No acknowledgement receipt yet.</li>";
    var soaRows = invoices.filter(function (bill) {
      if (!bill.due_date || (bill.status !== "unpaid" && bill.status !== "pending")) return false;
      var due = new Date(String(bill.due_date).slice(0, 10) + "T00:00:00");
      var start = new Date();
      start.setHours(0, 0, 0, 0);
      var end = new Date(start.getTime());
      end.setDate(end.getDate() + 10);
      return due >= start && due <= end;
    }).map(function (bill) {
      return "<li>" + esc(bill.period_label || bill.period) + " · " + esc(bill.bill_number || "") +
        " <button type=\"button\" class=\"btn btn-secondary\" data-soa=\"" + esc(bill.id) + "\">Download SOA</button>" +
        " <button type=\"button\" class=\"btn btn-secondary\" data-soa-rcpt=\"" + esc(bill.id) + "\">Receipt</button></li>";
    }).join("");
    var ticketRows = tickets.map(function (ticket) {
      return "<li><strong>" + esc(categoryLabel(ticket.title)) + "</strong> · " + esc(ticket.status) + "<br>" + esc(ticket.description || "") + "</li>";
    }).join("") || "<li>No repair request yet.</li>";
    bodyEl.innerHTML =
      "<section class=\"portal-block\"><h2>Account</h2>" +
      "<p><strong>" + esc(account.name || "Customer") + "</strong><br>Account " + esc(account.account_number || "—") +
      (account.plan ? "<br>" + esc(account.plan) : "") +
      (account.address ? "<br>" + esc(account.address) : "") +
      (account.area ? " · " + esc(account.area) : "") +
      (account.mobile ? "<br>" + esc(account.mobile) : "") + "</p></section>" +
      "<section class=\"portal-block\"><h2>Bills</h2><ul>" + invoiceRows + "</ul>" +
      (soaRows ? "<h3>SOA ready</h3><ul>" + soaRows + "</ul>" : "") + "</section>" +
      "<section class=\"portal-block\"><h2>Receipts</h2><ul>" + receiptRows + "</ul></section>" +
      "<section class=\"portal-block\"><h2>Pay</h2>" + payForm + "</section>" +
      "<section class=\"portal-block\"><h2>Payments</h2><ul>" + paymentRows + "</ul></section>" +
      "<section class=\"portal-block\" id=\"payment-verification\"><h2>Payment Verification Status</h2><p class=\"pay-note\">Loading submitted payments…</p></section>" +
      "<section class=\"portal-block\"><h2>Transaction history</h2><p class=\"pay-note\">Wallet credit: " + esc(peso(history.credit)) + "</p><ul>" + historyRows + "</ul></section>" +
      "<section class=\"portal-block\"><h2>Technical inquiry</h2>" +
      "<p class=\"pay-note\">This is shown to FiberBro repairs.</p>" +
      "<form id=\"ticket-form\" class=\"form-grid\">" +
      "<div class=\"field\"><label for=\"category\">Problem type</label><select id=\"category\" required>" +
      "<option value=\"\">Choose</option><option value=\"Walang internet\">No internet</option><option value=\"Mabagal ang connection\">Slow connection</option><option value=\"Modem\">Modem</option><option value=\"Iba pa\">Something else</option>" +
      "</select></div>" +
      "<div class=\"field\"><label for=\"description\">Details</label><textarea id=\"description\" required></textarea></div>" +
      "<button class=\"btn btn-primary\" type=\"submit\">Send</button></form>" +
      "<ul>" + ticketRows + "</ul></section>";
    wirePay();
    document.getElementById("ticket-form").onsubmit = submitTicket;
    bodyEl.querySelectorAll("[data-receipt]").forEach(function (button) {
      button.onclick = function () { downloadPortalReceipt(button.getAttribute("data-receipt")); };
    });
    bodyEl.querySelectorAll("[data-soa]").forEach(function (button) {
      button.onclick = function () { downloadPortalSoa(button.getAttribute("data-soa"), data, "soa"); };
    });
    bodyEl.querySelectorAll("[data-soa-rcpt]").forEach(function (button) {
      button.onclick = function () { downloadPortalSoa(button.getAttribute("data-soa-rcpt"), data, "receipt"); };
    });
  }

  function wirePay() {
    var form = document.getElementById("pay-form");
    if (!form || !current) return;
    bodyEl.querySelectorAll(".bill-choice").forEach(function (button) {
      button.onclick = function () {
        bodyEl.querySelectorAll(".bill-choice").forEach(function (el) { el.classList.remove("is-selected"); });
        button.classList.add("is-selected");
        current.invoiceId = button.getAttribute("data-id");
        var bill = current.bills.filter(function (item) { return item.id === current.invoiceId; })[0];
        if (bill) document.getElementById("amount").value = billDue(bill, current.invoices || current.bills, current.payments || []);
      };
    });
    form.onsubmit = submitPayment;
  }

  function ledger(invoices, payments) {
    var events = [];
    var holder = null;
    (invoices || []).forEach(function (inv) {
      if (inv.status === "void") return;
      if (!holder || String(inv.period || "") > String(holder.period || "")) holder = inv;
    });
    (invoices || []).forEach(function (inv) {
      if (inv.status === "void") return;
      var charge = Number(inv.amount) || 0;
      if (holder && holder.id === inv.id) charge += Number(inv.previous_balance) || 0;
      events.push({ at: inv.created_at || inv.due_date || inv.period || "", kind: "Bill", label: inv.period || "", charge: charge, credit: 0 });
    });
    (payments || []).forEach(function (pay) {
      events.push({
        at: pay.confirmed_at || pay.submitted_at || "",
        kind: "Payment",
        label: pay.reference_no || pay.method || "",
        charge: 0,
        credit: pay.status === "confirmed" ? (Number(pay.amount) || 0) : 0
      });
    });
    events.sort(function (a, b) { return String(a.at).localeCompare(String(b.at)); });
    var running = 0;
    events.forEach(function (event) {
      running += event.charge - event.credit;
      event.balance = running;
    });
    return { events: events, credit: events.length ? Math.max(0, -events[events.length - 1].balance) : 0 };
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var text = String(reader.result || "");
        var comma = text.indexOf(",");
        resolve(comma >= 0 ? text.slice(comma + 1) : text);
      };
      reader.onerror = function () { reject(new Error("Could not read the photo.")); };
      reader.readAsDataURL(blob);
    });
  }

  function submitPayment(event) {
    event.preventDefault();
    clearStatus();
    var amount = Number(document.getElementById("amount").value);
    var reference = document.getElementById("reference").value.trim();
    var payer = document.getElementById("payer").value.trim();
    var method = document.getElementById("pay-method").value;
    var file = document.getElementById("proof").files[0];
    var button = document.querySelector("#pay-form button");
    if (!reference) return showStatus("error", "A reference number is required.");
    button.disabled = true;
    button.textContent = "Sending…";
    getClient().then(function (client) {
      if (!client) throw new Error("Cannot connect right now. Try again.");
      if (!file) {
        return client.rpc("portal_submit_payment", {
          token: token,
          p_invoice: current.invoiceId,
          p_amount: amount,
          p_method: method,
          p_reference: reference,
          p_payer: payer,
          p_proof: null
        });
      }
      if (file.size > 8 * 1024 * 1024) throw new Error("The photo is too large. Choose a smaller one.");
      return compressImage(file).then(function (blob) {
        if (blob.size > 2 * 1024 * 1024) throw new Error("The screenshot must be 2 MB or smaller.");
        return blobToBase64(blob).then(function (image) {
          return client.rpc("portal_submit_proof", {
            token: token,
            p_invoice: current.invoiceId,
            p_amount: amount,
            p_method: method,
            p_reference: reference,
            p_payer: payer,
            p_image_base64: image,
            p_mime: "image/jpeg"
          });
        });
      });
    }).then(function (result) {
      if (result.error) throw new Error(englishError(result.error, "The payment was not sent."));
      if (!result.data || result.data.ok !== true) throw new Error("The payment was not sent.");
      showStatus("success", "Thank you! We received your payment. Please wait for confirmation.");
      getClient().then(function (client) {
        if (!client) return null;
        return client.rpc("portal_record_submission", {
          token: token,
          p_invoice: current.invoiceId,
          p_amount: amount,
          p_reference: reference,
          p_proof: result.data && result.data.id ? "proof-file:" + result.data.id : null,
          p_key: "portal-" + String(current.invoiceId || "") + "-" + reference
        });
      }).catch(function () { return null; }).then(function () { load(); });
    }).catch(function (err) {
      if (err.message && err.message.indexOf("login expired") !== -1) return leave();
      showStatus("error", englishError(err, "Something went wrong. Try again."));
      if (button) {
        button.disabled = false;
        button.textContent = "Send payment";
      }
    });
  }

  function loadPortalScript(src) {
    return new Promise(function (resolve, reject) {
      if (window.jspdf) return resolve();
      var script = document.createElement("script");
      script.src = src;
      script.onload = function () { resolve(); };
      script.onerror = function () { reject(new Error("Could not load the PDF.")); };
      document.head.appendChild(script);
    });
  }

  function downloadPortalReceipt(id) {
    getClient().then(function (client) {
      if (!client) throw new Error("Cannot connect.");
      return Promise.all([
        client.rpc("portal_receipt", { token: token, p_logbook: id }),
        loadPortalScript("https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js")
      ]);
    }).then(function (parts) {
      var result = parts[0];
      if (result.error) throw new Error(englishError(result.error, "Could not open the receipt."));
      var row = result.data || {};
      var JsPDF = window.jspdf && window.jspdf.jsPDF;
      if (!JsPDF) throw new Error("Could not open the PDF.");
      var doc = new JsPDF();
      doc.setTextColor(255, 0, 0);
      doc.setFontSize(16);
      doc.text("FiberBro", 14, 18);
      doc.setTextColor(30);
      doc.setFontSize(11);
      doc.text("Internet Communication Services Corp.", 14, 26);
      doc.text("Payatas, Quezon City", 14, 32);
      doc.setFontSize(13);
      doc.text("ACKNOWLEDGEMENT RECEIPT", 14, 44);
      doc.setFontSize(11);
      var lines = [
        "Name: " + (row.name || ""),
        "Date: " + (row.date || ""),
        "Reference number: " + (row.reference || ""),
        "Month payment: " + (row.month || ""),
        "Amount: " + peso(row.amount),
        "This month balance: " + peso(row.balance),
        "Balance status: " + (Number(row.balance) > 0 ? "With balance" : "Cleared"),
        "Cut-off: " + (row.cutoff || ""),
        "Payment Received - Thank You!"
      ];
      lines.forEach(function (line, index) { doc.text(String(line), 14, 56 + index * 7); });
      if (row.image_base64) {
        try { doc.addImage("data:" + (row.content_type || "image/jpeg") + ";base64," + row.image_base64, "JPEG", 120, 40, 75, 100); } catch (err) {}
      }
      doc.save("FiberBro-receipt.pdf");
    }).catch(function (err) { showStatus("error", englishError(err, "Could not open the receipt.")); });
  }

  function downloadPortalSoa(invoiceId, data, kind) {
    var account = data.account || {};
    var invoices = data.invoices || [];
    var bill = invoices.filter(function (row) { return row.id === invoiceId; })[0];
    var docKind = kind === "receipt" ? "receipt" : "soa";
    if (!bill || !window.FiberBroSoa) return showStatus("error", "Could not open the SOA.");
    getClient().then(function (client) {
      if (!client) throw new Error("Cannot connect right now.");
      return client.rpc("portal_receipt_doc", { token: token, p_invoice: invoiceId, p_kind: docKind });
    }).then(function (result) {
      if (result.error) throw new Error(englishError(result.error, "Could not open the SOA."));
      var model = FiberBroSoa.build(account, bill, invoices, data.payments || []);
      model.kind = docKind;
      model.origin = location.origin;
      if (!FiberBroSoa.open(model)) showStatus("error", "Allow pop-ups to open the bill, then use Print to save the PDF.");
    }).catch(function (err) { showStatus("error", englishError(err, "Could not open the SOA.")); });
  }

  function submitTicket(event) {
    event.preventDefault();
    clearStatus();
    var button = document.querySelector("#ticket-form button");
    button.disabled = true;
    button.textContent = "Sending…";
    getClient().then(function (client) {
      if (!client) throw new Error("Cannot connect right now. Try again.");
      return client.rpc("portal_submit_ticket", {
        token: token,
        category: document.getElementById("category").value,
        description: document.getElementById("description").value.trim()
      });
    }).then(function (result) {
      if (result.error) throw new Error(englishError(result.error, "The inquiry was not sent."));
      if (!result.data || result.data.ok !== true) throw new Error("The inquiry was not sent.");
      showStatus("success", "Inquiry sent. FiberBro will review it.");
      load();
    }).catch(function (err) {
      if (err.message && err.message.indexOf("login expired") !== -1) return leave();
      showStatus("error", englishError(err, "Something went wrong. Try again."));
      button.disabled = false;
      button.textContent = "Send";
    });
  }

  function statusLabel(value) {
    var labels = {
      submitted: "Submitted",
      ocr_processing: "For Review",
      for_review: "For Review",
      pending_clarification: "For Review",
      approved: "Approved",
      rejected: "Rejected",
      duplicate_flagged: "For Review",
      cancelled: "Rejected"
    };
    return labels[value] || "Submitted";
  }

  function loadPaymentStatus() {
    var box = document.getElementById("payment-verification");
    if (!box) return;
    getClient().then(function (client) {
      if (!client) return null;
      return client.rpc("portal_payment_submissions", { token: token });
    }).then(function (result) {
      if (!box) return;
      if (!result || result.error) {
        box.innerHTML = "<h2>Payment Verification Status</h2><p class=\"pay-note\">Payment verification status is not ready yet.</p>";
        return;
      }
      var rows = (result.data || []).map(function (row) {
        return "<li><strong>" + esc(statusLabel(row.status)) + "</strong> · " + esc(peso(row.submitted_amount)) +
          (row.submitted_ref ? "<br>Reference " + esc(row.submitted_ref) : "") + "</li>";
      }).join("") || "<li>No portal payment submission yet.</li>";
      box.innerHTML = "<h2>Payment Verification Status</h2><ul>" + rows + "</ul>";
    }).catch(function () {
      if (box) box.innerHTML = "<h2>Payment Verification Status</h2><p class=\"pay-note\">Payment verification status is not ready yet.</p>";
    });
  }

  function load() {
    getClient().then(function (client) {
      if (!client) throw new Error("The portal is not connected yet.");
      return Promise.all([
        client.rpc("portal_me", { token: token }),
        client.from("app_settings").select("key, value").in("key", ["gcash_number", "gcash_name", "gcash_qr_url", "payment_note"])
      ]);
    }).then(function (parts) {
      var me = parts[0];
      if (me.error || !me.data || !me.data.account) return leave();
      var settings = {};
      (parts[1].data || []).forEach(function (row) { settings[row.key] = row.value; });
      render(me.data, settings);
      loadPaymentStatus();
    }).catch(function () { leave(); });
  }

  if (!token) {
    leave();
    return;
  }

  logoutButton.onclick = function () {
    logoutButton.disabled = true;
    getClient().then(function (client) {
      if (!client) return null;
      return client.rpc("portal_logout", { token: token });
    }).catch(function () { return null; }).then(function () { leave(); });
  };

  load();
})();
