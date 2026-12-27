(function () {
  "use strict";

  var STAGES = [
    { id: "inquiry", label: "Inquiry" },
    { id: "in_progress", label: "In Progress" },
    { id: "encoded", label: "Encoded" },
    { id: "active", label: "Active" }
  ];

  var SECTIONS = [
    { title: "Account", fields: [
      ["account_number", "Account Number", "text"],
      ["account_status", "Account Status", "account_status"],
      ["name", "Name", "text"],
      ["first_name", "First name", "text"],
      ["last_name", "Last name", "text"],
      ["middle_initial", "M.I", "text"],
      ["birth_date", "Date of birth", "date"],
      ["contact_number", "Contact number", "text"],
      ["mobile", "Mobile", "text"],
      ["facebook_name", "Facebook name", "text"],
      ["messenger", "Messenger inbox link", "text"],
      ["email_address", "Email address", "email"],
      ["email", "Inquiry email", "email"]
    ]},
    { title: "Location and Network", fields: [
      ["address", "Address", "textarea"],
      ["area", "Area", "text"],
      ["landmark", "Landmark", "text"],
      ["pin_loc", "PIN LOC", "text"],
      ["sub_area", "SUB AREA", "text"],
      ["lp", "LP", "text"],
      ["nap", "NAP", "text"],
      ["port", "Port", "text"],
      ["pppoe", "PPPoE", "text"],
      ["latitude", "Latitude", "float"],
      ["longitude", "Longitude", "float"]
    ]},
    { title: "Installation", fields: [
      ["investor_id", "Investor", "investor"],
      ["referred_by", "Referred by", "text"],
      ["installed_by", "Activated/Installed by", "text"],
      ["installation_status", "Installation Status", "text"],
      ["installation_date", "Installation date", "date"],
      ["preferred_install_date", "Preferred install date", "date"],
      ["installation_remarks", "Installation remarks", "textarea"],
      ["service_location", "Location", "location"],
      ["referral_source", "Referral source", "text"],
      ["referral_type", "Referral type", "text"],
      ["referral_name", "Referral name", "text"],
      ["privacy_consent", "Data privacy consent", "bool"]
    ]},
    { title: "Plan", fields: [
      ["plan", "Plan", "text"],
      ["plan_type", "Plan Type", "text"],
      ["plan_speed", "Plan Speed", "text"],
      ["price", "Price", "money"],
      ["plan_status", "Plan Status", "text"]
    ]},
    { title: "Billing", fields: [
      ["due_date_number", "Due day of month", "int"],
      ["original_due_date", "Original Due Date", "date"],
      ["monthly_bill", "Monthly Bill", "money"],
      ["current_bill", "Current Bill", "money"],
      ["total_payment", "Total Payment", "money"],
      ["total_balance", "Total Balance", "money"],
      ["balance_status", "Balance Status", "text"],
      ["current_month_year_bill", "Current Month Year Bill", "text"],
      ["prev_month_year_bill", "Prev Month Year Bill", "text"],
      ["previous_month_balance", "Previous month Balance", "money"],
      ["previous_month_payment", "Previous month payment", "money"],
      ["bill_generation", "Bill generation", "date"],
      ["current_due_date", "Current Due Date", "date"],
      ["bill_trigger", "Bill Trigger", "text"]
    ]},
    { title: "Collection", fields: [
      ["assigned_name", "Assigned Name", "text"],
      ["assigned_email", "Assigned Email", "email"],
      ["payment_collection_status", "Payment Collection Status", "text"],
      ["collection_timestamp", "Collection Timestamp", "datetime"],
      ["collection_date", "Collection Date", "date"],
      ["promissory_status", "Promissory Status", "text"],
      ["promissory_clearance", "Promissory Clearance", "text"],
      ["master_collection_timestamp", "Master Collection Timestamp", "datetime"],
      ["gcash", "Gcash", "text"],
      ["for_disconnection", "For Disconnection", "bool"],
      ["reminder", "Reminder", "textarea"],
      ["payment_mode", "Payment Mode", "text"]
    ]},
    { title: "Modem", fields: [
      ["modem_serial", "Modem serial", "text"],
      ["modem_brand", "Modem Brand", "text"],
      ["modem_type", "Modem Type", "text"],
      ["mac_address", "Mac address", "text"],
      ["description", "Description", "textarea"]
    ]},
    { title: "Photos", fields: [
      ["landmark_picture_url", "Landmark Picture", "url"],
      ["modem_picture_front_url", "Modem Picture Front", "url"],
      ["modem_picture_back_url", "Modem Picture Back / GUI", "url"],
      ["lap_nap_picture_url", "LAP/NAP Picture", "url"],
      ["port_picture_url", "Port Picture", "url"],
      ["house_picture_url", "House Picture", "url"],
      ["acknowledgement_slip_url", "Acknowledgement Slip", "url"]
    ]}
  ];

  var FIBER_PLANS = [
    { value: "75–150 Mbps ₱1,000/month", speed: "75–150 Mbps", price: 1000, type: "Basic" },
    { value: "150–200 Mbps ₱1,200/month", speed: "150–200 Mbps", price: 1200, type: "Plus" },
    { value: "200–300 Mbps ₱1,400/month", speed: "200–300 Mbps", price: 1400, type: "Max" }
  ];
  var app = document.getElementById("app");
  if (app) {
    app.addEventListener("click", function (event) {
      var toggle = event.target.closest && event.target.closest(".section-toggle");
      if (!toggle || !app.contains(toggle)) return;
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", open ? "false" : "true");
      var card = toggle.closest(".section-card");
      if (card) card.classList.toggle("is-collapsed", open);
    });
  }
  var who = document.getElementById("who");
  var sideNav = document.getElementById("side-nav");
  var pageTitle = document.getElementById("page-title");
  var navToggle = document.getElementById("nav-toggle");
  var navScrim = document.getElementById("nav-scrim");
  var sidebarEl = document.getElementById("sidebar");
  wireAdminChrome();
  var cfg = window.FIBERBRO_SUPABASE;
  var db = null;
  var sessionEmail = "";
  var allowlisted = false;
  var state = { customers: [], investors: [], technicians: [], tickets: [], admins: [], events: [], changes: [], ticket: null, customer: null };
  var ui = { q: "", stage: "pipeline", area: "", dbStage: "", masterQ: "", masterAgent: "", discQ: "", discAgent: "", disconnectAccount: "", masterInstallSort: "", discInstallSort: "", masterShown: 150, discShown: 150, masterFilters: { status: "", payment: "", balance: "", due: "", plan: "", area: "", name: "", installFrom: "", installTo: "", dc: "", group: "" }, discFilters: { status: "", payment: "", balance: "", due: "", plan: "", area: "", name: "", installFrom: "", installTo: "", dc: "", group: "" } };
  var gcashUi = { account: "", q: "", from: "", to: "", detail: "", add: false, totals: null, books: {}, timer: 0, esc: false, shown: 150 };
  var logUi = { account: "", q: "", from: "", to: "", add: false, totals: null, timer: 0, focusQ: false, shown: 150 };
  var masterDetailId = "";
  var masterProfileTab = "profile";
  var masterEditCustomer = null;
  var masterHist = { id: "" };
  var masterExportRows = [];
  var masterEscBound = false;
  var masterBillIds = null;
  var masterBillPeriod = "";
  var masterBillGen = 0;
  var billingTab = "bills";
  var BILLING_TABS = { bills: "Bills", due: "Due date" };

  function rememberBillingTab(tab) {
    billingTab = BILLING_TABS[tab] ? tab : "bills";
    try { sessionStorage.setItem("fiberbro-billing-tab", billingTab); } catch (err) {}
    return billingTab;
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function stageLabel(id) {
    for (var i = 0; i < STAGES.length; i++) if (STAGES[i].id === id) return STAGES[i].label;
    return id || "";
  }

  function fieldLabel(key) {
    for (var s = 0; s < SECTIONS.length; s++) {
      var fields = SECTIONS[s].fields;
      for (var i = 0; i < fields.length; i++) {
        if (fields[i][0] === key) return fields[i][1];
      }
    }
    if (key === "stage") return "Status";
    if (key === "source") return "Source";
    if (key === "valid_id_path") return "Valid ID photo";
    if (key === "valid_id_type") return "Valid ID type";
    if (key === "valid_id_drive_url") return "Valid ID Drive link";
    if (key === "plan_split") return "Plan Split";
    if (key === "fb_account") return "Facebook account";
    if (key === "portal_enabled") return "Portal access";
    return key || "Field";
  }

  function manilaTime(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleString("en-US", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    });
  }

  function formatShortDate(value) {
    if (value == null || value === "") return "";
    var text = String(value).trim();
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    function fromDay(dayText) {
      var parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dayText);
      if (!parts) return "";
      var monthIndex = Number(parts[2]) - 1;
      var dayNum = Number(parts[3]);
      if (monthIndex < 0 || monthIndex > 11 || dayNum < 1 || dayNum > 31) return "";
      return months[monthIndex] + " " + dayNum + ", " + parts[1];
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return fromDay(text);
    var date = new Date(text);
    if (isNaN(date.getTime())) {
      var sliced = text.slice(0, 10);
      return /^\d{4}-\d{2}-\d{2}$/.test(sliced) ? fromDay(sliced) : "";
    }
    var manilaDay = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(date);
    return fromDay(manilaDay);
  }

  function formatPeriodLabel(period) {
    if (period == null || period === "") return period == null ? "" : String(period);
    var text = String(period).trim();
    var match = /^(\d{4})-(\d{2})$/.exec(text);
    if (!match) return text;
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var monthIndex = Number(match[2]) - 1;
    if (monthIndex < 0 || monthIndex > 11) return text;
    return months[monthIndex] + " " + match[1];
  }

  function historyValue(field, value) {
    if (field === "valid_id_path") {
      if (value == null || String(value).trim() === "") return "(blank)";
      return "ID photo uploaded";
    }
    if (value == null || String(value).trim() === "") return "(blank)";
    var text = String(value);
    if (field === "investor_id") text = investorName(value) || text;
    if (field === "stage") text = stageLabel(value) || text;
    if (field === "for_disconnection") {
      if (text === "true") text = "Yes";
      else if (text === "false") text = "No";
    }
    if (text.length > 120) text = text.slice(0, 117) + "...";
    return text;
  }

  function changeGroups(rows) {
    var groups = [];
    (rows || []).forEach(function (row) {
      var key = String(row.changed_at) + "|" + String(row.changed_by || "");
      var last = groups[groups.length - 1];
      if (!last || last.key !== key) {
        last = { key: key, changed_at: row.changed_at, changed_by: row.changed_by, items: [] };
        groups.push(last);
      }
      last.items.push(row);
    });
    return groups;
  }

  function changeHistoryHtml(rows) {
    var groups = changeGroups(rows);
    if (!groups.length) return "<p class=\"muted\">No changes recorded yet.</p>";
    return "<ul class=\"change-list\">" + groups.map(function (group) {
      var lines = group.items.map(function (row) {
        if (row.action === "created") return "<li>Created the record</li>";
        return "<li>" + esc(fieldLabel(row.field)) + ": " +
          esc(historyValue(row.field, row.old_value)) + " → " +
          esc(historyValue(row.field, row.new_value)) + "</li>";
      }).join("");
      return "<li class=\"change-item\"><div class=\"change-meta\">" +
        esc(manilaTime(group.changed_at)) + " · " + esc(group.changed_by || "website") +
        "</div><ul class=\"change-fields\">" + lines + "</ul></li>";
    }).join("") + "</ul>";
  }

  var flashTimer = null;
  function flash(message, ok) {
    var el = document.getElementById("flash");
    if (!el) return;
    el.className = "flash" + (ok ? " ok" : " bad");
    el.textContent = message;
    el.hidden = false;
    if (flashTimer) clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { el.hidden = true; }, 3200);
  }
  function withBusy(button, work) {
    if (!button || button.disabled) return;
    var old = button.textContent;
    button.disabled = true;
    button.textContent = "Saving…";
    work(function () {
      if (button.isConnected) {
        button.disabled = false;
        button.textContent = old;
      }
    });
  }

  function categoryLabel(value) {
    var labels = {
      "Walang internet": "No internet",
      "Mabagal ang connection": "Slow connection",
      "Iba pa": "Something else"
    };
    return labels[value] || value || "";
  }
  function toneChip(kind, label) {
    return "<span class=\"tone-chip tone-" + kind + "\">" + esc(label) + "</span>";
  }
  function toneLegend(items) {
    return "<p class=\"tone-legend\">" + items.map(function (item) { return toneChip(item[0], item[1]); }).join(" ") + "</p>";
  }
  function ticketTone(row) {
    if (!row) return ["unassigned", "Unassigned"];
    if (row.status === "Closed - Resolved" || row.status === "resolved") return ["resolved", "Resolved"];
    if (row.status === "In Progress" || row.status === "ongoing") return ["progress", "In Progress"];
    if (!row.assigned_to && !row.technician_id) return ["unassigned", "Unassigned"];
    return ["assigned", "Assigned"];
  }
  function customerPayTone(row) {
    if (!row) return null;
    if (row.for_disconnection) return ["disconnected", "Disconnected"];
    var acct = String(row.account_status || "").toLowerCase();
    if (acct.indexOf("disconnect") !== -1) return ["disconnected", row.account_status];
    if (row.stage && row.stage !== "active") return null;
    var cleared = String(row.balance_status || "") === "Cleared";
    var bal = row.total_balance;
    var hasBal = bal != null && bal !== "" && !isNaN(Number(bal));
    if (cleared || (hasBal && Number(bal) <= 0)) return ["paid", "No balance"];
    if ((row.balance_status && !cleared) || (hasBal && Number(bal) > 0)) return ["due", "With balance"];
    return null;
  }
  function errText(error) {
    if (!error) return "Something went wrong.";
    var message = error.message || error.details || "Something went wrong.";
    if (message.indexOf("Pumili ng uri") !== -1) return "Choose a problem type.";
    if (message.indexOf("Ilagay ang detalye") !== -1) return "Enter the problem details.";
    if (message.indexOf("Hindi magawang mag-login") !== -1) return "Could not log in. Check the account number and PIN.";
    return message;
  }

  function loadLib() {
    return import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.48.1/+esm");
  }

  function route() {
    var hash = (location.hash || "#dashboard").replace(/^#\/?/, "");
    var parts = hash.split("/").filter(Boolean);
    return { name: parts[0] || "dashboard", id: parts[1] || "" };
  }

  function go(hash) {
    location.hash = hash;
  }

  var lastAutoPppoe = "";

  function foldLetters(value) {
    var text = String(value || "").replace(/ñ/g, "n").replace(/Ñ/g, "N");
    if (text.normalize) text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return text;
  }

  function titleWord(word) {
    if (!word) return "";
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  }

  function pppoeLastName(raw) {
    var suffixes = { jr: 1, sr: 1, ii: 1, iii: 1, iv: 1 };
    var words = foldLetters(raw).split(/\s+/).map(function (word) {
      return word.replace(/[^A-Za-z]/g, "");
    }).filter(Boolean);
    while (words.length && suffixes[words[words.length - 1].toLowerCase()]) words.pop();
    return words.map(titleWord).join("");
  }

  function pppoeFirstName(raw) {
    var letters = foldLetters(raw).replace(/[^A-Za-z]/g, "");
    if (!letters) return "";
    return titleWord(letters.slice(0, 5));
  }

  function selectedInvestor() {
    var select = document.getElementById("f-investor_id");
    if (!select || !select.value) return null;
    for (var i = 0; i < state.investors.length; i++) {
      if (state.investors[i].id === select.value) return state.investors[i];
    }
    return null;
  }

  function buildPppoe() {
    var inv = selectedInvestor();
    var code = inv && inv.code ? String(inv.code).trim().toUpperCase() : "";
    if (!code) return "";
    var firstEl = document.getElementById("f-first_name");
    var lastEl = document.getElementById("f-last_name");
    var first = pppoeFirstName(firstEl ? firstEl.value : "");
    var last = pppoeLastName(lastEl ? lastEl.value : "");
    if (!first || !last) return "";
    return (code + "-" + last + "-" + first).toUpperCase();
  }

  function applyPppoe(force) {
    var input = document.getElementById("f-pppoe");
    if (!input) return;
    var next = buildPppoe();
    if (!next) return;
    var current = input.value.trim();
    if (!force && current && current.toUpperCase() !== lastAutoPppoe) return;
    input.value = next;
    lastAutoPppoe = next;
  }

  function wirePppoe() {
    var select = document.getElementById("f-investor_id");
    var first = document.getElementById("f-first_name");
    var last = document.getElementById("f-last_name");
    if (select) select.onchange = function () { applyPppoe(true); };
    if (first) first.oninput = function () { applyPppoe(false); };
    if (last) last.oninput = function () { applyPppoe(false); };
  }

  function investorLabel(inv) {
    if (!inv) return "";
    var code = inv.code ? String(inv.code).trim() : "";
    if (code) return code + " — " + (inv.name || "");
    return inv.name || "";
  }

  function compareInvestors(a, b) {
    var ac = a.code ? String(a.code).trim().toUpperCase() : "";
    var bc = b.code ? String(b.code).trim().toUpperCase() : "";
    if (ac !== bc) {
      if (!ac) return 1;
      if (!bc) return -1;
      return ac.localeCompare(bc);
    }
    return String(a.name || "").localeCompare(String(b.name || ""));
  }

  function investorName(id) {
    for (var i = 0; i < state.investors.length; i++) {
      if (state.investors[i].id === id) return investorLabel(state.investors[i]);
    }
    return "";
  }

  function techName(id) {
    for (var i = 0; i < state.technicians.length; i++) {
      if (state.technicians[i].id === id) return state.technicians[i].name;
    }
    return "";
  }

  function sortedInvestors(area, currentId) {
    var needle = (area || "").trim().toLowerCase();
    return state.investors.slice().filter(function (inv) {
      return inv.active || inv.id === currentId;
    }).sort(function (a, b) {
      function rank(inv) {
        var areas = inv.areas || [];
        var match = needle && areas.some(function (item) {
          return String(item).trim().toLowerCase() === needle;
        });
        if (match && inv.active) return 0;
        if (inv.active) return 1;
        return 2;
      }
      var diff = rank(a) - rank(b);
      if (diff) return diff;
      return compareInvestors(a, b);
    });
  }

  var NAV_PERM = {
    dashboard: "reports", exec: "reports", customers: "customers", customer: "customers", masterlist: "customers", disconnected: "customers",
    tickets: "installations", repairs: "tickets", billing: "billing", payments: "payments",
    finance: "billing", gcash: "payments", unprocessed: "payments", verify: "payments", "for-disconnect": "customers", logbook: "payments", ops: "tickets",
    reminders: "billing", receipts: "billing",
    staff: "users", modems: "inventory", map: "network", investors: "investors",
    accounts: "investors", commission: "investors", technicians: "users",
    employees: "payroll_dtr", dtr: "payroll_dtr", adjustments: "payroll_dtr",
    payroll: "payroll_dtr", settings: "settings", admins: "users", roles: "users",
    audit: "reports", inventory: "inventory", dispatch: "tickets"
  };
  var PERM_MODULES = ["customers", "billing", "payments", "tickets", "installations", "payroll_dtr", "investors", "network", "inventory", "reports", "settings", "users"];
  var PERM_ACTIONS = ["view", "create", "edit", "approve", "delete", "export", "print"];
  var NAV_GROUPS = [
    ["", [
      ["dashboard", "Dashboard", "dashboard"],
      ["masterlist", "Masterlist", "customers"],
      ["payments", "Payments", "payments"],
      ["verify", "Payment Verification", "payments"],
      ["gcash", "GCash Ref", "payments"],
      ["logbook", "Virtual Logbook", "tickets"]
    ]],
    ["More", [
      ["billing", "Billing / SOA", "billing"],
      ["receipts", "Receipts", "billing"],
      ["reminders", "Reminders", "billing"],
      ["unprocessed", "Unprocessed Payments", "payments"],
      ["finance", "Finance", "billing"],
      ["customers", "Installation pipeline", "customers"],
      ["disconnected", "Disconnected", "customers"],
      ["for-disconnect", "For Disconnection", "customers"],
      ["repairs", "Service Monitoring", "repairs"],
      ["tickets", "Install tickets", "tickets"],
      ["ops", "Tickets", "tickets"],
      ["dispatch", "Dispatch", "technicians"],
      ["map", "Network Map", "map"],
      ["exec", "Reports & Analytics", "reports"],
      ["audit", "Audit log", "tickets"],
      ["inbox", "Messages", "messages"],
      ["settings", "Settings", "settings"],
      ["admins", "Admins", "admins"],
      ["roles", "Roles", "admins"],
      ["staff", "Staff", "technicians"],
      ["technicians", "Technicians", "technicians"],
      ["employees", "Employees", "technicians"],
      ["dtr", "DTR", "tickets"],
      ["adjustments", "Adjustments", "billing"],
      ["payroll", "Payroll", "payments"],
      ["investors", "Investors", "investors"],
      ["accounts", "Account splits", "investors"],
      ["commission", "Commission", "billing"],
      ["inventory", "Inventory", "repairs"],
      ["modems", "Modems", "repairs"]
    ]]
  ];
  var PAGE_TITLES = {
    dashboard: "Dashboard",
    customers: "Customers",
    masterlist: "Masterlist",
    disconnected: "Disconnected",
    "for-disconnect": "For Disconnection",
    customer: "Customer",
    billing: "Billing / SOA",
    reminders: "Reminders",
    payments: "Payments",
    verify: "Payment Verification",
    finance: "Finance",
    gcash: "GCash Ref",
    unprocessed: "Unprocessed Payments",
    logbook: "Virtual Logbook",
    receipts: "Receipts",
    map: "Map",
    repairs: "Repairs",
    investors: "Investors",
    accounts: "Account splits",
    commission: "Commission",
    technicians: "Technicians",
    tickets: "Install tickets",
    ops: "Tickets",
    inbox: "Unreplied Messenger",
    staff: "Staff",
    modems: "Modems",
    employees: "Employees",
    dtr: "DTR",
    adjustments: "Adjustments",
    payroll: "Payroll",
    settings: "Settings",
    admins: "Admins",
    roles: "Roles",
    audit: "Audit log",
    inventory: "Inventory",
    dispatch: "Dispatch",
    exec: "Executive"
  };
  var ICON_SHAPES = {
    dashboard: "<path d=\"M4 11.5 12 4l8 7.5\"/><path d=\"M6 10.5V20h12v-9.5\"/>",
    customers: "<circle cx=\"9\" cy=\"8\" r=\"3\"/><path d=\"M3.5 19a5.5 5.5 0 0 1 11 0\"/><circle cx=\"17\" cy=\"9\" r=\"2.2\"/><path d=\"M21 19a4 4 0 0 0-4-4\"/>",
    billing: "<path d=\"M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21z\"/><path d=\"M9.5 8h5M9.5 12h5\"/>",
    payments: "<rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M3 10h18\"/>",
    map: "<path d=\"M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11z\"/><circle cx=\"12\" cy=\"10\" r=\"1.6\"/>",
    repairs: "<path d=\"M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17l3 3 5.3-5.3a4 4 0 0 0 5.4-5.4L15 12l-3-3z\"/>",
    investors: "<rect x=\"4\" y=\"7\" width=\"16\" height=\"12\" rx=\"1.5\"/><path d=\"M8 7V5h8v2\"/>",
    technicians: "<path d=\"M12 3 19 6v6c0 4.5-3 6.8-7 7.8C8 18.8 5 16.5 5 12V6z\"/>",
    tickets: "<path d=\"M8 3h8v4H8z\"/><path d=\"M7 7h10v14H7z\"/><path d=\"M9 12h6M9 16h4\"/>",
    settings: "<path d=\"M4 7h16M4 12h16M4 17h16\"/><circle cx=\"8\" cy=\"7\" r=\"1.3\"/><circle cx=\"16\" cy=\"12\" r=\"1.3\"/><circle cx=\"10\" cy=\"17\" r=\"1.3\"/>",
    admins: "<path d=\"M12 3 19 6v6c0 4.2-3 6.5-7 7.6C8 18.5 5 16.2 5 12V6z\"/><path d=\"M9 12l2 2 4-4\"/>",
    messages: "<path d=\"M5 6h14v9H8l-3 3z\"/>",
    reports: "<path d=\"M4 19V5M4 19h16\"/><path d=\"M8 16v-5M12 16V8M16 16v-3\"/>"
  };
  var navPainted = "";
  var lastShellRoute = "";
  var inboxCount = 0;
  var inboxPoll = null;
  var inboxVis = null;
  var inboxChannel = null;
  var unpaidCount = 0;
  var disconnectCount = 0;
  var unpaidPoll = null;
  var unpaidVis = null;
  var unpaidChannel = null;
  var dashPoll = null;
  var dashVis = null;
  var dashPayChannel = null;
  var dashInboxChannel = null;
  var sessionName = "";
  var dashChart = null;
  var dashMap = null;
  var dashModel = null;
  var dashDays = 30;
  var dashMonth = "";
  var recentUi = { q: "", status: "all", sort: "created", dir: "desc" };
  var billingPreset = null;
  var focusAfter = "";
  var clockTimer = null;

  function iconSvg(name, className) {
    return "<svg class=\"" + className + "\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\">" + (ICON_SHAPES[name] || "") + "</svg>";
  }

  function mobileNav() {
    return window.matchMedia("(max-width: 959px)").matches;
  }

  function setNavOpen(open) {
    var show = !!open && mobileNav() && document.body.classList.contains("is-admin");
    document.body.classList.toggle("nav-open", show);
    if (navScrim) navScrim.hidden = !show;
    if (sidebarEl) sidebarEl.inert = !document.body.classList.contains("is-admin") || (mobileNav() && !show);
    syncMenuButton();
    if (show && sideNav) {
      var first = sideNav.querySelector("a");
      if (first) first.focus();
    }
  }

  function syncMenuButton() {
    if (!navToggle) return;
    if (mobileNav()) {
      var open = document.body.classList.contains("nav-open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
      navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      return;
    }
    var collapsed = document.body.classList.contains("sidebar-collapsed");
    navToggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
    navToggle.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
  }

  function rememberUser(user) {
    if (!user) { sessionName = ""; return; }
    var meta = user.user_metadata || {};
    sessionName = String(meta.full_name || meta.name || "").trim();
  }

  function identityInitials(value) {
    var parts = String(value || "").replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean);
    if (!parts.length) return "FB";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  }

  function paintAdminIdentity() {
    var slot = document.getElementById("sidebar-user");
    var logout = document.getElementById("top-logout");
    var admin = document.body.classList.contains("is-admin") && !!sessionEmail;
    if (logout) logout.hidden = !admin;
    if (!slot) return;
    slot.replaceChildren();
    if (!admin) { slot.hidden = true; return; }
    slot.hidden = false;
    var label = sessionName || sessionEmail;
    var avatar = document.createElement("span");
    avatar.className = "sidebar-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = identityInitials(label);
    var text = document.createElement("span");
    text.className = "sidebar-user-text";
    var name = document.createElement("span");
    name.className = "sidebar-name";
    name.textContent = label;
    var role = document.createElement("span");
    role.className = "sidebar-role";
    role.textContent = allowlisted ? "Administrator" : "Staff";
    text.appendChild(name);
    text.appendChild(role);
    slot.appendChild(avatar);
    slot.appendChild(text);
  }

  function paintBell() {
    var bell = document.getElementById("notify-bell");
    var badge = document.getElementById("notify-count");
    if (!bell) return;
    var show = allowlisted && document.body.classList.contains("is-admin");
    bell.hidden = !show;
    if (!badge) return;
    if (show && inboxCount > 0) {
      badge.hidden = false;
      badge.textContent = inboxCount > 99 ? "99+" : String(inboxCount);
      bell.setAttribute("aria-label", inboxCount + " unreplied Messenger conversations");
    } else {
      badge.hidden = true;
      badge.textContent = "";
      bell.setAttribute("aria-label", "Unreplied Messenger");
    }
  }

  function syncTools() {
    var admin = document.body.classList.contains("is-admin");
    var tools = document.querySelector(".topbar-tools");
    if (tools) tools.hidden = !admin;
    if (!admin) {
      var sub = document.getElementById("page-sub");
      if (sub) sub.hidden = true;
    }
    paintAdminIdentity();
    paintBell();
    syncMenuButton();
  }

  function startAdminClock() {
    if (clockTimer) return;
    var dateEl = document.getElementById("pht-date");
    var timeEl = document.getElementById("pht-time");
    if (!dateEl || !timeEl) return;
    var dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" });
    var timeFmt = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", weekday: "short", hour: "numeric", minute: "2-digit", hour12: true });
    function tick() {
      var now = new Date();
      dateEl.textContent = dateFmt.format(now);
      timeEl.textContent = timeFmt.format(now);
      dateEl.dateTime = now.toISOString();
    }
    tick();
    clockTimer = setInterval(tick, 1000);
  }

  function setChrome(mode) {
    var admin = mode === "admin";
    document.body.classList.toggle("is-admin", admin);
    if (!admin) {
      document.body.classList.remove("dash-home");
      destroyDashWidgets();
      navPainted = "";
      if (sideNav) sideNav.innerHTML = "";
      setNavOpen(false);
      syncTools();
      return;
    }
    if (sidebarEl) sidebarEl.inert = mobileNav() && !document.body.classList.contains("nav-open");
    syncTools();
  }

  function wireAdminChrome() {
    startAdminClock();
    var logout = document.getElementById("top-logout");
    if (logout) logout.addEventListener("click", function () { signOut(); });
    if (navToggle) navToggle.addEventListener("click", function () {
      if (mobileNav()) {
        setNavOpen(!document.body.classList.contains("nav-open"));
        return;
      }
      var next = !document.body.classList.contains("sidebar-collapsed");
      try { localStorage.setItem("fiberbro-admin-sidebar", next ? "1" : "0"); } catch (err) {}
      applySidebarCollapsed();
    });
    if (navScrim) navScrim.addEventListener("click", function () { setNavOpen(false); });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && document.body.classList.contains("nav-open")) {
        setNavOpen(false);
        if (navToggle) navToggle.focus();
      }
    });
    if (sideNav) sideNav.addEventListener("click", function (event) {
      if (event.target.closest && event.target.closest("a")) setNavOpen(false);
    });
    window.addEventListener("resize", function () {
      if (!mobileNav()) setNavOpen(false);
      applySidebarCollapsed();
    });
    wireSidebarCollapse();
  }

  function applySidebarCollapsed() {
    var stored = false;
    try { stored = localStorage.getItem("fiberbro-admin-sidebar") === "1"; } catch (err) { stored = false; }
    var collapsed = stored && !mobileNav();
    document.body.classList.toggle("sidebar-collapsed", collapsed);
    var button = document.getElementById("sidebar-collapse");
    if (button) {
      button.setAttribute("aria-pressed", stored ? "true" : "false");
      button.setAttribute("aria-label", stored ? "Expand sidebar" : "Collapse sidebar");
    }
    syncMenuButton();
  }

  function wireSidebarCollapse() {
    applySidebarCollapsed();
    var button = document.getElementById("sidebar-collapse");
    if (!button) return;
    button.addEventListener("click", function () {
      var next = !document.body.classList.contains("sidebar-collapsed");
      if (mobileNav()) next = false;
      try { localStorage.setItem("fiberbro-admin-sidebar", next ? "1" : "0"); } catch (err) {}
      applySidebarCollapsed();
    });
  }

  function swapApp(html, title) {
    var routeName = "";
    try { routeName = route().name; } catch (err) { routeName = ""; }
    var changed = routeName !== lastShellRoute;
    lastShellRoute = routeName;
    document.body.classList.toggle("is-entering", changed);
    if (pageTitle) {
      if (document.body.classList.contains("is-admin")) {
        pageTitle.textContent = "ISP Management System";
        var sub = document.getElementById("page-sub");
        if (sub) {
          sub.hidden = false;
          sub.textContent = "Serving a Better Connected Community";
        }
        if (title) document.title = "FiberBro admin · " + title;
      } else if (title) {
        pageTitle.textContent = title;
        var subGuest = document.getElementById("page-sub");
        if (subGuest) subGuest.hidden = true;
        document.title = "FiberBro admin";
      }
    }
    clearPortaledModals();
    app.innerHTML = html;
  }

  function clearPortaledModals(kind) {
    var selector = kind ? "body > .modal[data-admin-portal=\"" + kind + "\"]" : "body > .modal[data-admin-portal]";
    document.querySelectorAll(selector).forEach(function (modal) { modal.remove(); });
  }

  function portalMasterNestedModals() {
    var detail = document.getElementById("master-detail");
    if (!detail) return;
    detail.querySelectorAll(".modal").forEach(function (modal) {
      modal.setAttribute("data-admin-portal", "page");
      document.body.appendChild(modal);
    });
  }

  function portalModals(root, kind) {
    var scope = root || app;
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll(".modal").forEach(function (modal) {
      if (modal.parentElement && modal.parentElement.closest(".modal")) return;
      modal.setAttribute("data-admin-portal", kind || "page");
      document.body.appendChild(modal);
    });
  }

  function paintNav() {
    if (!sideNav) { paintBell(); return; }
    var current = route().name;
    var active = current === "customer" ? "masterlist" : current;
    var sig = active + "|" + (allowlisted ? "1" : "0") + "|" + (viewPerms ? viewPerms.join(",") : "*") + "|" + inboxCount + "|" + unpaidCount + "|" + disconnectCount;
    if (navPainted === sig && sideNav.childElementCount) { paintBell(); return; }
    navPainted = sig;
    sideNav.innerHTML = NAV_GROUPS.map(function (group) {
      var links = group[1].filter(function (item) {
        if (item[0] === "inbox" && !allowlisted) return false;
        if (!viewPerms) return true;
        var mod = NAV_PERM[item[0]];
        return !mod || viewPerms.indexOf(mod) !== -1;
      }).map(function (item) {
        var on = item[0] === active;
        var badge = "";
        if (item[0] === "inbox" && inboxCount > 0) badge = "<span class=\"nav-inbox-count\">" + inboxCount + "</span>";
        if (item[0] === "unprocessed" && unpaidCount > 0) badge = "<span class=\"nav-inbox-count\">" + unpaidCount + "</span>";
        if (item[0] === "for-disconnect" && disconnectCount > 0) badge = "<span class=\"nav-inbox-count\">" + disconnectCount + "</span>";
        return "<a href=\"#" + item[0] + "\"" + (on ? " class=\"active\" aria-current=\"page\"" : "") + ">" +
          iconSvg(item[2], "nav-icon") + "<span>" + item[1] + "</span>" + badge + "</a>";
      }).join("");
      if (!links) return "";
      return (group[0] ? "<p class=\"nav-label\">" + group[0] + "</p>" : "") + links;
    }).join("");
    paintBell();
  }

  function shell(body) {
    var current = "";
    try { current = route().name; } catch (err) { current = ""; }
    if (current !== "dashboard") {
      document.body.classList.remove("dash-home");
      destroyDashWidgets();
    }
    setChrome("admin");
    paintNav();
    swapApp("<div id=\"flash\" class=\"flash\" role=\"status\" aria-live=\"polite\" hidden></div>" + body, PAGE_TITLES[current] || "Dashboard");
    wireManualSections();
    portalModals(app, "page");
  }

  function manualOpenKey(key) {
    try { return sessionStorage.getItem("fiberbro-manual:" + key) === "1"; } catch (err) { return false; }
  }

  function manualRemember(key, open) {
    try { sessionStorage.setItem("fiberbro-manual:" + key, open ? "1" : "0"); } catch (err) {}
  }

  function manualSection(key, innerHtml) {
    if (!window.FiberBroManual) return innerHtml;
    return FiberBroManual.section(key, innerHtml, manualOpenKey(key));
  }

  function entryPopup(modalId, title, note, formHtml) {
    return "<button type=\"button\" class=\"btn secondary\" data-open-modal=\"" + modalId + "\">" + esc(title) + "</button>" +
      "<div class=\"modal form-modal\" id=\"" + modalId + "\" hidden>" +
      "<div class=\"modal-card form-modal-card\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"" + modalId + "-title\">" +
      "<div class=\"form-modal-head\"><div><h2 id=\"" + modalId + "-title\">" + esc(title) + "</h2>" +
      "<p class=\"muted\">" + esc(note) + "</p></div>" +
      "<button type=\"button\" class=\"btn secondary form-modal-close\" data-close-modal=\"" + modalId + "\" aria-label=\"Close\">×</button></div>" +
      formHtml + "</div></div>";
  }

  function closeManualSection(key) {
    var body = document.getElementById("manual-" + key);
    if (body) body.hidden = true;
    manualRemember(key, false);
  }

  function openManualSection(key) {
    var body = document.getElementById("manual-" + key);
    if (body) body.hidden = false;
    manualRemember(key, true);
    var field = body && body.querySelector("input, select, textarea");
    if (field && field.focus) field.focus();
    return body;
  }

  function wireManualSections(root) {
    var scope = root || app || document;
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll("[data-manual-toggle]").forEach(function (button) {
      button.onclick = function () { openManualSection(button.getAttribute("data-manual-toggle")); };
    });
    scope.querySelectorAll("[data-manual-close]").forEach(function (button) {
      button.onclick = function () { closeManualSection(button.getAttribute("data-manual-close")); };
    });
    scope.querySelectorAll("[data-open-modal]").forEach(function (button) {
      button.onclick = function () {
        var modal = document.getElementById(button.getAttribute("data-open-modal"));
        if (!modal) return;
        modal.hidden = false;
        var field = modal.querySelector("input, select, textarea");
        if (field && field.focus) field.focus();
      };
    });
    scope.querySelectorAll("[data-close-modal]").forEach(function (button) {
      button.onclick = function () {
        var modal = document.getElementById(button.getAttribute("data-close-modal"));
        if (modal) modal.hidden = true;
      };
    });
    scope.querySelectorAll(".form-modal").forEach(function (modal) {
      if (modal.getAttribute("data-manual-wired") === "1") return;
      modal.setAttribute("data-manual-wired", "1");
      modal.addEventListener("click", function (event) {
        if (event.target !== modal) return;
        if (modal.id && modal.id.indexOf("manual-") === 0) closeManualSection(modal.id.slice(7));
        else if (modal.id === "log-detail") closeLogReview();
        else modal.hidden = true;
      });
      if (modal.id === "log-detail") return;
      var form = modal.querySelector("form");
      if (!form || form.querySelector("[data-manual-cancel], [id$='-cancel']")) return;
      var submit = form.querySelector("button[type='submit'], button.btn");
      if (!submit) return;
      var foot = submit.parentElement && submit.parentElement.classList.contains("actions") ? submit.parentElement : null;
      if (!foot) {
        foot = document.createElement("div");
        foot.className = "actions form-modal-foot";
        form.appendChild(foot);
        foot.appendChild(submit);
      } else foot.classList.add("form-modal-foot");
      var cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "btn secondary";
      cancel.setAttribute("data-manual-cancel", "1");
      cancel.textContent = "Cancel";
      foot.insertBefore(cancel, submit);
      cancel.onclick = function () {
        var box = form.closest(".form-modal");
        if (!box) return;
        if (box.id && box.id.indexOf("manual-") === 0) closeManualSection(box.id.slice(7));
        else box.hidden = true;
      };
    });
    if (!wireManualSections.bound) {
      wireManualSections.bound = true;
      document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") return;
        var open = document.querySelector(".form-modal:not([hidden])");
        if (!open) return;
        if (open.id && open.id.indexOf("manual-") === 0) closeManualSection(open.id.slice(7));
        else if (open.id === "log-detail") closeLogReview();
        else open.hidden = true;
      });
    }
  }

  function renderSignedOut() {
    sessionName = "";
    setChrome("guest");
    if (who) who.replaceChildren();
    if (pageTitle) pageTitle.textContent = "Sign in";
    clearPortaledModals();
    app.innerHTML = "<section class=\"panel sign-panel\"><picture><source type=\"image/webp\" srcset=\"/assets/img/fiberbro-logo.webp?v=20261128g\"><img class=\"sign-logo\" src=\"/assets/img/fiberbro-logo.png?v=20261128g\" width=\"1600\" height=\"501\" alt=\"FiberBro Internet Communication Services Corp.\"></picture><h1>FiberBro admin</h1><p>Sign in with the company Gmail account. Only emails on the admin allowlist can open records.</p><button type=\"button\" class=\"btn\" id=\"sign-in\">Sign in with Google</button></section>";
    document.getElementById("sign-in").onclick = function () {
      db.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: location.origin + "/admin/" }
      });
    };
  }

  function renderDenied() {
    setChrome("guest");
    if (pageTitle) pageTitle.textContent = "FiberBro";
    if (who) {
      who.replaceChildren();
      var email = document.createElement("span");
      email.className = "who-email";
      email.textContent = sessionEmail;
      var button = document.createElement("button");
      button.type = "button";
      button.className = "btn secondary";
      button.id = "sign-out";
      button.textContent = "Sign out";
      button.onclick = signOut;
      who.appendChild(email);
      who.appendChild(button);
    }
    app.replaceChildren();
    var panel = document.createElement("section");
    panel.className = "panel";
    var heading = document.createElement("h1");
    heading.textContent = "This Google account is not an admin";
    var copy = document.createElement("p");
    copy.textContent = sessionEmail + " can sign in, but it is not on the allowlist. Ask an existing admin to add it under Admins, or add the address in the Supabase admins table.";
    panel.appendChild(heading);
    panel.appendChild(copy);
    app.appendChild(panel);
  }

  function signOut() {
    db.auth.signOut().then(function () { sessionEmail = ""; renderSignedOut(); });
  }

  var FLOW_CHIPS = [
    { id: "all", label: "All" },
    { id: "inquiry", label: "Inquiry" },
    { id: "validated", label: "Validated" },
    { id: "assigned", label: "Assigned" },
    { id: "encoded", label: "Encoded" },
    { id: "ticketed", label: "Ticketed" },
    { id: "installing", label: "Installing" },
    { id: "active", label: "Active" }
  ];
  var PIPELINE_CHIPS = [
    { id: "pipeline", label: "Pipeline" },
    { id: "inquiry", label: "Inquiry" },
    { id: "validated", label: "Validated" },
    { id: "assigned", label: "Assigned" },
    { id: "encoded", label: "Encoded" },
    { id: "ticketed", label: "Ticketed" },
    { id: "installing", label: "Installing" }
  ];
  function isArchived(row) {
    return !!(row && row.stage === "archived");
  }

  function normalizeNameForDuplicateCheck(name) {
    return String(name || "")
      .trim()
      .replace(/\((?:disconnected|active|free|newly installed|reconnected)\)/gi, " ")
      .replace(/[^\w\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function normalizeAccountNumber(acct) {
    return String(acct || "").trim().toUpperCase();
  }

  function normalizePhone(phone) {
    var digits = String(phone || "").replace(/\D/g, "");
    if (digits.length > 10) digits = digits.slice(-10);
    return digits;
  }

  function customerDupName(row) {
    return (row && (row.name || ((row.first_name || "") + " " + (row.last_name || "")).trim())) || "";
  }

  function liveCustomersExcept(exceptId) {
    return (state.customers || []).filter(function (row) {
      return row && !isArchived(row) && (!exceptId || row.id !== exceptId);
    });
  }

  function findDuplicateAccounts(account, exceptId) {
    var key = normalizeAccountNumber(account);
    if (!key) return [];
    return liveCustomersExcept(exceptId).filter(function (row) {
      return normalizeAccountNumber(row.account_number) === key;
    });
  }

  function findDuplicateNames(name, exceptId) {
    var key = normalizeNameForDuplicateCheck(name);
    if (!key) return [];
    return liveCustomersExcept(exceptId).filter(function (row) {
      return normalizeNameForDuplicateCheck(customerDupName(row)) === key;
    });
  }

  function findDuplicatePhones(phone, exceptId) {
    var key = normalizePhone(phone);
    if (key.length < 10) return [];
    return liveCustomersExcept(exceptId).filter(function (row) {
      return normalizePhone(row.mobile) === key || normalizePhone(row.contact_number) === key;
    });
  }

  function duplicateAccountText(rows) {
    return rows.map(function (row) {
      return (row.account_number || "No account") + " · " + (customerDupName(row) || "Unnamed");
    }).join("; ");
  }

  function duplicateNameHtml(rows) {
    return rows.map(function (row) {
      var bits = [row.account_number || "No account", customerDupName(row) || "Unnamed", row.account_status || "No status"];
      if (row.address) bits.push(row.address);
      return esc(bits.join(" · "));
    }).join("<br>");
  }

  function duplicatePhoneText(rows) {
    return rows.map(function (row) {
      return (row.account_number || "No account") + " · " + (customerDupName(row) || "Unnamed") + " · " + (row.account_status || "No status");
    }).join("; ");
  }

  function confirmNameDuplicate(name, exceptId) {
    var matches = findDuplicateNames(name, exceptId);
    if (!matches.length) return true;
    return window.confirm("This name matches an existing account:\n" + duplicatePhoneText(matches) + "\n\nSave this as a separate account with the same name?");
  }

  function duplicateNameBadge(row) {
    var matches = findDuplicateNames(customerDupName(row), row.id);
    if (!matches.length) return "";
    var tip = matches.map(function (item) {
      return (item.account_number || "No account") + " · " + (item.account_status || "No status");
    }).join("; ");
    return " <span class=\"master-dup-badge\" title=\"" + esc(tip) + "\">Duplicate</span>";
  }

  function duplicateFormName(payload) {
    if (payload && payload.name) return payload.name;
    return [payload && payload.first_name, payload && payload.middle_initial, payload && payload.last_name].filter(Boolean).join(" ");
  }

  function customerDuplicateBlock(payload, exceptId, confirmed) {
    var accounts = findDuplicateAccounts(payload && payload.account_number, exceptId);
    if (accounts.length) {
      flash("Account number already belongs to " + duplicateAccountText(accounts) + ".");
      return true;
    }
    var names = findDuplicateNames(duplicateFormName(payload), exceptId);
    if (names.length && !confirmed) {
      flash("This name matches an existing account. Confirm it is a separate account before saving.");
      return true;
    }
    return false;
  }

  function paintDuplicateChecks(exceptId) {
    var nameInput = document.getElementById("f-name");
    var firstInput = document.getElementById("f-first_name");
    var lastInput = document.getElementById("f-last_name");
    var accountInput = document.getElementById("f-account_number");
    var mobileInput = document.getElementById("f-mobile");
    var contactInput = document.getElementById("f-contact_number");
    var typedName = (nameInput && nameInput.value) || [firstInput && firstInput.value, lastInput && lastInput.value].filter(Boolean).join(" ");
    var nameBox = document.getElementById("dup-name-warn");
    var accountBox = document.getElementById("dup-account-error");
    var phoneBox = document.getElementById("dup-phone-note");
    var nameMatches = findDuplicateNames(typedName, exceptId);
    var previousName = nameBox ? nameBox.getAttribute("data-dup-name") : "";
    var keepConfirm = previousName === typedName && document.getElementById("dup-name-confirm") && document.getElementById("dup-name-confirm").checked;
    if (nameBox) {
      nameBox.hidden = !nameMatches.length;
      nameBox.setAttribute("data-dup-name", typedName);
      nameBox.innerHTML = nameMatches.length
        ? "<strong>Possible duplicate name</strong><br>" + duplicateNameHtml(nameMatches) +
          "<label class=\"dup-confirm\"><input type=\"checkbox\" id=\"dup-name-confirm\"" + (keepConfirm ? " checked" : "") + "> I confirm this is a separate account with the same name</label>"
        : "";
    }
    var accountMatches = findDuplicateAccounts(accountInput && accountInput.value, exceptId);
    if (accountBox) {
      accountBox.hidden = !accountMatches.length;
      accountBox.textContent = accountMatches.length ? "Account number already belongs to " + duplicateAccountText(accountMatches) + "." : "";
    }
    var phones = [];
    [mobileInput, contactInput].forEach(function (input) {
      findDuplicatePhones(input && input.value, exceptId).forEach(function (row) {
        if (phones.indexOf(row) === -1) phones.push(row);
      });
    });
    if (phoneBox) {
      phoneBox.hidden = !phones.length;
      phoneBox.textContent = phones.length ? "This phone number is also on " + duplicatePhoneText(phones) + "." : "";
    }
  }

  function wireDuplicateChecks(customer) {
    ["f-name", "f-first_name", "f-last_name", "f-account_number", "f-mobile", "f-contact_number"].forEach(function (id) {
      var input = document.getElementById(id);
      if (!input) return;
      input.addEventListener("input", function () {
        if (id === "f-name" || id === "f-first_name" || id === "f-last_name") {
          var box = document.getElementById("dup-name-confirm");
          if (box) box.checked = false;
        }
        paintDuplicateChecks(customer && customer.id);
      });
    });
    paintDuplicateChecks(customer && customer.id);
  }

  function blockAccountDuplicate(account, exceptId) {
    var matches = findDuplicateAccounts(account, exceptId);
    if (!matches.length) return false;
    window.alert("Account number already belongs to " + duplicateAccountText(matches) + ".");
    return true;
  }
  function flowKey(row) {
    if (isArchived(row)) return "archived";
    var ticket = state.installByCustomer && state.installByCustomer[row.id];
    if (!ticket && state.installTicket && state.customer && state.customer.id === row.id) ticket = state.installTicket;
    if (row.stage === "active") return "active";
    var step = customerWorkflowStep(row, ticket || null);
    if (step === 1) return "inquiry";
    if (step === 2) return "validated";
    if (step === 3) return "assigned";
    if (step === 4) return "encoded";
    if (step === 6) return "installing";
    if (step === 5 && ticket && (ticket.assigned_to || ticket.status === "Assigned" || ticket.status === "In Progress")) return "installing";
    if (step === 5) return "ticketed";
    return "inquiry";
  }
  function customerMatches(row) {
    if (isArchived(row)) return false;
    if (ui.dbStage && row.stage !== ui.dbStage) return false;
    if (ui.stage === "pipeline") {
      if (flowKey(row) === "active") return false;
    } else if (ui.stage !== "all" && flowKey(row) !== ui.stage) return false;
    if (ui.area && (row.area || "") !== ui.area) return false;
    if (!ui.q) return true;
    var blob = [row.name, row.first_name, row.last_name, row.account_number, row.mobile, row.contact_number].join(" ").toLowerCase();
    return blob.indexOf(ui.q) !== -1;
  }

  function renderCustomers() {
    var gen = viewGen;
    if (state.installStamp !== gen) {
      state.installStamp = gen;
      db.from("ops_tickets").select("id, customer_id, status, assigned_to").eq("ticket_type", "INSTALLATION").order("created_at", { ascending: false }).then(function (res) {
        if (gen !== viewGen) return;
        var map = {};
        (res.error ? [] : (res.data || [])).forEach(function (row) {
          if (row.customer_id && !map[row.customer_id]) map[row.customer_id] = row;
        });
        state.installByCustomer = map;
        paintCustomerList();
      }).catch(function (error) {
        if (gen !== viewGen) return;
        showLoadError("Installation pipeline", error, function () {
          state.installStamp = null;
          renderCustomers();
        });
      });
      return;
    }
    paintCustomerList();
  }
  function paintCustomerList() {
    var areas = [];
    state.customers.forEach(function (row) {
      if (isArchived(row)) return;
      if (row.area && areas.indexOf(row.area) === -1) areas.push(row.area);
    });
    areas.sort();
    var pipeline = state.customers.filter(function (row) { return !isArchived(row) && flowKey(row) !== "active"; });
    var counts = { pipeline: pipeline.length };
    PIPELINE_CHIPS.forEach(function (chip) { if (chip.id !== "pipeline") counts[chip.id] = 0; });
    pipeline.forEach(function (row) {
      var key = flowKey(row);
      if (counts[key] != null) counts[key] += 1;
    });
    var tabs = "<div class=\"chip-row\" role=\"tablist\">" + PIPELINE_CHIPS.map(function (chip) {
      var on = ui.stage === chip.id ? " chip-on" : "";
      return "<button type=\"button\" class=\"chip" + on + "\" role=\"tab\" data-stage=\"" + esc(chip.id) + "\">" + esc(chip.label) + " <span class=\"chip-count\">" + esc(counts[chip.id] || 0) + "</span></button>";
    }).join("") + "</div>";
    var areaOptions = "<option value=\"\">All areas</option>" + areas.map(function (area) {
      return "<option value=\"" + esc(area) + "\"" + (ui.area === area ? " selected" : "") + ">" + esc(area) + "</option>";
    }).join("");
    var rows = state.customers.filter(customerMatches).map(function (row) {
      var title = row.name || ((row.first_name || "") + " " + (row.last_name || "")).trim() || "Unnamed";
      var key = flowKey(row);
      var chip = FLOW_CHIPS.filter(function (item) { return item.id === key; })[0] || { label: "" };
      var pay = customerPayTone(row);
      var tone = pay ? pay[0] : key;
      var stageLabelText = pay ? pay[1] : chip.label;
      return "<tr class=\"cust-row tone-row tone-" + esc(tone) + "\" data-go=\"customer/" + esc(row.id) + "\">" +
        "<td data-label=\"Name\" data-col=\"name\">" + esc(title) + "</td>" +
        "<td data-label=\"Account\" data-col=\"account\">" + esc(row.account_number || "—") + "</td>" +
        "<td data-label=\"Mobile\" data-col=\"mobile\">" + esc(row.mobile || row.contact_number || "—") + "</td>" +
        "<td data-label=\"Area\" data-col=\"area\">" + esc(row.area || "—") + "</td>" +
        "<td data-label=\"Stage\" data-col=\"stage\">" + (pay ? toneChip(pay[0], stageLabelText) : "<span class=\"stage-badge stage-" + esc(key) + "\">" + esc(chip.label) + "</span>") + "</td>" +
        "<td data-label=\"\" data-col=\"next\"><a class=\"btn secondary next-step\" href=\"#customer/" + esc(row.id) + "\">" + (key === "active" ? "Open" : "Next step →") + "</a></td></tr>";
    }).join("");
    var funnelNote = ui.dbStage ? "<p class=\"muted\">Dashboard filter: " + esc(stageLabel(ui.dbStage)) + ".</p>" : "";
    shell(
      "<div class=\"cust-head\"><h1>Customers</h1></div>" +
      manualSection("customers", "<button type=\"button\" class=\"btn\" id=\"add-customer\">Add customer</button>") +
      tabs + funnelNote +
      "<div class=\"filters cust-filters\"><input id=\"q\" placeholder=\"Search name, account, or mobile\" value=\"" + esc(ui.q) + "\">" +
      "<select id=\"area\">" + areaOptions + "</select></div>" +
      toneLegend([["paid", "No balance"], ["due", "With balance"], ["disconnected", "Disconnected"]]) +
      "<div class=\"table-card fb-table cust-table\"><table><thead><tr><th>Name</th><th>Account</th><th>Mobile</th><th>Area</th><th>Stage</th><th></th></tr></thead><tbody>" +
      (rows || "<tr><td colspan=\"6\">No customers in this view.</td></tr>") + "</tbody></table></div>"
    );
    document.getElementById("q").addEventListener("input", function (event) {
      ui.q = event.target.value.trim().toLowerCase();
      renderCustomers();
      var box = document.getElementById("q");
      if (box) { box.focus(); box.selectionStart = box.selectionEnd = box.value.length; }
    });
    document.getElementById("area").addEventListener("change", function (event) {
      ui.area = event.target.value;
      renderCustomers();
    });
    app.querySelectorAll("[data-stage]").forEach(function (button) {
      button.onclick = function () { ui.dbStage = ""; ui.stage = button.getAttribute("data-stage"); renderCustomers(); };
    });
    document.getElementById("add-customer").onclick = function () { go("customer/new"); };
    app.querySelectorAll(".cust-row").forEach(function (row) {
      row.onclick = function (event) {
        if (event.target.closest && event.target.closest("a, button")) return;
        go(row.getAttribute("data-go"));
      };
    });
  }

  function appendAccountCard(parent, label, count, value, on, attr) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "account-card" + (on ? " is-on" : "");
    button.setAttribute(attr || "data-agent", value);
    var name = document.createElement("span");
    name.className = "account-card-name";
    name.textContent = label;
    var badge = document.createElement("span");
    badge.className = "nav-inbox-count";
    badge.textContent = String(count);
    button.appendChild(name);
    button.appendChild(badge);
    parent.appendChild(button);
  }

  function messengerInboxUrl(value) {
    var text = String(value || "").trim();
    if (!/^https?:\/\//i.test(text)) return "";
    return text;
  }

  function messengerButton(row, withLabel) {
    var url = messengerInboxUrl(row && row.messenger);
    if (!url) return "";
    var icon = "<svg class=\"master-msg-icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" focusable=\"false\"><path fill=\"currentColor\" d=\"M12 3C6.9 3 3 6.7 3 11.3c0 2.6 1.3 4.9 3.4 6.5V21l3.2-1.8c.8.2 1.6.3 2.4.3 5.1 0 9-3.7 9-8.2S17.1 3 12 3zm1.1 10.9-2.3-2.4-4.4 2.4 4.8-5.1 2.3 2.4 4.4-2.4-4.8 5.1z\"/></svg>";
    return "<a class=\"master-msg-btn" + (withLabel ? " has-label" : "") + "\" href=\"" + esc(url) + "\" target=\"_blank\" rel=\"noopener noreferrer\" title=\"Open Messenger\" aria-label=\"Open Messenger\" onclick=\"event.stopPropagation()\">" + icon + (withLabel ? " Messenger" : "") + "</a>";
  }

  function paymentStatusLabel(row) {
    var open = masterPayMap && row && masterPayMap[row.id];
    var status = open ? String(open.status || "") : "";
    var review = status === "for_review" || status === "needs_review" || status === "pending_clarification" || status === "duplicate" || status === "duplicate_flagged";
    var detected = status === "pending" || status === "submitted" || status === "ocr_processing" || status === "ocr_processed";
    if (open && review) return "Pending Review";
    if (open && detected) return "Payment Detected";
    var raw = row && row.total_balance;
    var balance = raw == null || raw === "" ? 0 : Number(raw);
    if (isNaN(balance)) balance = 0;
    if (balance <= 0) {
      var acct = String((row && row.account_status) || "").trim().toLowerCase();
      var disconnected = acct.indexOf("disconnect") !== -1;
      var billed = !!(masterBillIds && row && masterBillIds[row.id]);
      if (acct === "free" || acct === "newly installed" || (!disconnected && !billed)) return "No Bill";
      return "Posted";
    }
    return "No Payment Yet";
  }

  function paymentStatusPill(row) {
    var open = masterPayMap && row && masterPayMap[row.id];
    var status = open ? String(open.status || "") : "";
    var label = paymentStatusLabel(row);
    if (label === "Pending Review" || label === "Payment Detected") {
      var tone = label === "Pending Review" ? "is-review" : "is-detected";
      return "<button type=\"button\" class=\"master-pay-pill " + tone + "\" data-pay-detected=\"" + esc(open.id) + "\" data-pay-status=\"" + esc(status) + "\" data-pay-search=\"" + esc(row.account_number || row.name || "") + "\">" + label + "</button>";
    }
    if (label === "No Bill") return "<span class=\"master-pay-pill is-nobill\">No Bill</span>";
    if (label === "Posted") return "<span class=\"master-pay-pill is-posted\">Posted</span>";
    return "<span class=\"master-pay-pill is-none\">No Payment Yet</span>";
  }

  var masterPayMap = null;
  var masterPayGen = 0;
  var MASTER_OPEN_PAY_STATUSES = [
    "pending", "submitted", "ocr_processing", "ocr_processed", "for_review",
    "needs_review", "pending_clarification", "duplicate", "duplicate_flagged"
  ];

  function renderMasterlist(mode, keepHead) {
    var disconnectedOnly = mode === "disconnected";
    var period = manilaPeriod();
    var needPay = masterPayMap == null;
    var needBill = !disconnectedOnly && (!masterBillIds || masterBillPeriod !== period);
    if (needPay || needBill) {
      var waitGen = viewGen;
      var payGen = needPay ? ++masterPayGen : masterPayGen;
      var billGen = needBill ? ++masterBillGen : masterBillGen;
      shell("<div class=\"cust-head\"><h1>" + (disconnectedOnly ? "Disconnected" : "Masterlist") + "</h1></div><p class=\"muted\">Loading…</p>");
      var jobs = [];
      jobs.push(needPay ? allRows(function (from, to) {
        return db.from("payment_submissions").select("id, customer_id, status").in("status", MASTER_OPEN_PAY_STATUSES).order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to);
      }, waitGen) : Promise.resolve(null));
      jobs.push(needBill ? Promise.all([
        allRows(function (from, to) {
          return db.from("invoices").select("customer_id").eq("period", period).order("id").range(from, to);
        }, waitGen),
        allRows(function (from, to) {
          return db.from("billing_history").select("customer_id").eq("period", period).order("customer_id").range(from, to);
        }, waitGen)
      ]) : Promise.resolve(null));
      Promise.all(jobs).then(function (parts) {
        if (waitGen !== viewGen) return;
        if (needPay && payGen !== masterPayGen) return;
        if (needBill && billGen !== masterBillGen) return;
        if (needPay) {
          masterPayMap = {};
          var payResult = parts[0] || {};
          if (!payResult.error) {
            (payResult.data || []).forEach(function (row) {
              if (row.customer_id && !masterPayMap[row.customer_id]) masterPayMap[row.customer_id] = row;
            });
          }
        }
        if (needBill) {
          var billParts = parts[1] || [];
          if (billParts[0] && billParts[0].error) {
            showLoadError("Masterlist", billParts[0].error, function () {
              masterBillIds = null;
              renderMasterlist(mode);
            });
            return;
          }
          var ids = {};
          ((billParts[0] && billParts[0].data) || []).forEach(function (row) {
            if (row.customer_id) ids[row.customer_id] = true;
          });
          if (!(billParts[1] && billParts[1].error)) {
            ((billParts[1] && billParts[1].data) || []).forEach(function (row) {
              if (row.customer_id) ids[row.customer_id] = true;
            });
          }
          masterBillPeriod = period;
          masterBillIds = ids;
        }
        renderMasterlist(mode);
      }).catch(function (error) {
        if (waitGen !== viewGen) return;
        if (needPay) masterPayMap = {};
        if (needBill) {
          showLoadError("Masterlist", error, function () {
            masterBillIds = null;
            masterPayMap = null;
            renderMasterlist(mode);
          });
          return;
        }
        renderMasterlist(mode);
      });
      return;
    }
    var qKey = disconnectedOnly ? "discQ" : "masterQ";
    var agentKey = disconnectedOnly ? "discAgent" : "masterAgent";
    var filterKey = disconnectedOnly ? "discFilters" : "masterFilters";
    var sortKey = disconnectedOnly ? "discInstallSort" : "masterInstallSort";
    if (!ui[filterKey]) ui[filterKey] = { status: "", payment: "", balance: "", due: "", plan: "", area: "", name: "", installFrom: "", installTo: "", dc: "", group: "" };
    var filters = ui[filterKey];
    var installSort = ui[sortKey] || "";
    function masterName(row) {
      return row.name || ((row.first_name || "") + " " + (row.last_name || "")).trim() || "";
    }
    function masterDue(row) {
      if (row.due_date_number == null || row.due_date_number === "") return null;
      var n = Number(row.due_date_number);
      return isNaN(n) ? null : n;
    }
    function masterBucket(row) {
      var raw = String(row.account_status || "").trim().toLowerCase();
      if (raw === "newly installed") return "New";
      if (raw === "disconnected") return "Disconnected";
      return "Active";
    }
    function masterBalance(row) {
      if (row.total_balance == null || row.total_balance === "") return 0;
      var n = Number(row.total_balance);
      return isNaN(n) ? 0 : n;
    }
    function pesoBalance(value) {
      if (value == null || value === "") return "";
      var n = Number(value);
      if (isNaN(n)) return "";
      var whole = Math.abs(n - Math.round(n)) < 0.001;
      var text = Math.abs(n).toLocaleString("en-PH", whole
        ? { maximumFractionDigits: 0 }
        : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return n < 0 ? "₱-" + text : "₱" + text;
    }
    function nameMark(row) {
      var bucket = masterBucket(row);
      if (bucket === "New") return "new";
      if (bucket === "Disconnected") return "off";
      return masterBalance(row) > 0 ? "due" : "clear";
    }
    function statusBadge(bucket) {
      var kind = bucket === "New" ? "new" : (bucket === "Disconnected" ? "off" : "active");
      var label = bucket === "New" ? "NEW" : (bucket === "Disconnected" ? "DISCONNECTED" : "ACTIVE");
      return "<span class=\"master-badge is-" + kind + "\">" + label + "</span>";
    }
    function accountStatusPill(row) {
      var label = String(row.account_status || "").trim();
      if (!label) return "—";
      var key = label.toLowerCase();
      var kind = "active";
      if (key === "newly installed") kind = "new";
      else if (key.indexOf("disconnect") !== -1) kind = "off";
      else if (key === "reconnected") kind = "reconnect";
      else if (key === "free") kind = "free";
      return "<span class=\"status-pill master-status is-" + kind + "\">" + esc(label) + "</span>";
    }
    function masterAgent(row) {
      return String(row.referral_account || "").trim();
    }
    function masterDate(value) {
      return formatShortDate(value);
    }
    function masterMoney(value) {
      if (value == null || value === "") return "";
      return money(value);
    }
    function compareMaster(a, b) {
      var ad = masterDue(a);
      var bd = masterDue(b);
      if (ad == null && bd != null) return 1;
      if (bd == null && ad != null) return -1;
      if (ad != null && bd != null && ad !== bd) return ad - bd;
      var ai = a.installation_date || "";
      var bi = b.installation_date || "";
      if (!ai && bi) return 1;
      if (ai && !bi) return -1;
      if (ai !== bi) return String(ai).localeCompare(String(bi));
      return masterName(a).localeCompare(masterName(b), undefined, { sensitivity: "base" });
    }
    function compareCustomer(a, b) {
      var ad = masterDue(a);
      var bd = masterDue(b);
      if (ad == null && bd != null) return 1;
      if (bd == null && ad != null) return -1;
      if (ad != null && bd != null && ad !== bd) return ad - bd;
      return masterName(a).localeCompare(masterName(b), undefined, { sensitivity: "base" });
    }
    function masterInstallDate(row) {
      var raw = String((row && row.installation_date) || "").slice(0, 10);
      return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : "";
    }
    function compareInstallDate(a, b) {
      var ad = masterInstallDate(a);
      var bd = masterInstallDate(b);
      if (!ad && bd) return 1;
      if (ad && !bd) return -1;
      if (ad && bd && ad !== bd) return installSort === "asc" ? ad.localeCompare(bd) : bd.localeCompare(ad);
      return 0;
    }
    function compareMasterRows(a, b) {
      if (installSort === "asc" || installSort === "desc") {
        var byInstall = compareInstallDate(a, b);
        if (byInstall) return byInstall;
      }
      return disconnectedOnly ? compareMaster(a, b) : compareCustomer(a, b);
    }
    function currentManilaMonthKey() {
      return manilaDate().slice(0, 7);
    }
    function masterGroupName(row) {
      var status = String(row.account_status || "").trim().toLowerCase();
      if (status === "free") return "Free";
      if (status === "newly installed" || masterInstallMonthKey(row) === currentManilaMonthKey()) return "New";
      return "Existing";
    }
    function masterInstallMonthKey(row) {
      var raw = String(row.installation_date || "").slice(0, 10);
      var match = raw.match(/^(\d{4})-(\d{2})-\d{2}$/);
      return match ? match[1] + "-" + match[2] : "";
    }
    function masterMonthLabel(key) {
      var date = new Date(String(key || "") + "-01T00:00:00");
      if (!key || isNaN(date.getTime())) return "";
      return new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(date);
    }
    function masterNewGroupTitle(row) {
      var key = masterInstallMonthKey(row);
      var label = masterMonthLabel(key);
      return label ? "New — " + label : "New";
    }
    var searched = [];
    var agentCounts = {};
    state.customers.forEach(function (row) {
      if (isArchived(row) || row.stage !== "active") return;
      var bucket = masterBucket(row);
      if (disconnectedOnly ? bucket !== "Disconnected" : bucket === "Disconnected") return;
      if (ui[qKey]) {
        var blob = [masterName(row), row.account_number, row.fb_account, row.area, row.pppoe, row.mobile].join(" ").toLowerCase();
        if (blob.indexOf(ui[qKey]) === -1) return;
      }
      searched.push(row);
      var agent = masterAgent(row);
      if (agent) agentCounts[agent] = (agentCounts[agent] || 0) + 1;
    });
    var agents = Object.keys(agentCounts).sort(function (a, b) { return a.localeCompare(b, undefined, { sensitivity: "base" }); });
    var baseMatched = searched.filter(function (row) {
      if (!ui[agentKey]) return true;
      return masterAgent(row).toLowerCase() === String(ui[agentKey]).toLowerCase();
    });
    function masterGroupLabel(row) {
      if (disconnectedOnly) return "DISCONNECTED";
      var group = masterGroupName(row);
      if (group === "Free") return "FREE";
      if (group === "New") return "NEW";
      return "EXISTING";
    }
    function masterPlanKey(row) {
      if (row.monthly_bill == null || row.monthly_bill === "") return "";
      var n = Number(row.monthly_bill);
      return isNaN(n) ? "" : String(n);
    }
    function masterFiltersOn() {
      return !!(filters.status || filters.payment || filters.balance || filters.due || filters.plan || filters.area || filters.name || filters.installFrom || filters.installTo || filters.dc || filters.group || installSort);
    }
    function masterFilterSelect(key, current, options) {
      var html = "<select class=\"master-col-filter\" data-master-filter=\"" + key + "\" aria-label=\"Filter " + key + "\"><option value=\"\">All</option>";
      options.forEach(function (option) {
        html += "<option value=\"" + esc(option.value) + "\"" + (String(current) === String(option.value) ? " selected" : "") + ">" + esc(option.label) + "</option>";
      });
      return html + "</select>";
    }
    var statusOptions = [];
    var dueOptions = [];
    var planOptions = [];
    var areaOptions = [];
    var seenStatus = {};
    var seenDue = {};
    var seenPlan = {};
    var seenArea = {};
    baseMatched.forEach(function (row) {
      var statusLabel = String(row.account_status || "").trim();
      if (statusLabel && !seenStatus[statusLabel]) {
        seenStatus[statusLabel] = true;
        statusOptions.push({ value: statusLabel, label: statusLabel });
      }
      var due = masterDue(row);
      if (due != null && !seenDue[due]) {
        seenDue[due] = true;
        dueOptions.push(due);
      }
      var planKey = masterPlanKey(row);
      if (planKey && !seenPlan[planKey]) {
        seenPlan[planKey] = true;
        planOptions.push({ value: planKey, label: money(Number(planKey)) });
      }
      var area = String(row.area || "").trim();
      var areaKey = area || "__none__";
      if (!seenArea[areaKey]) {
        seenArea[areaKey] = true;
        areaOptions.push({ value: areaKey, label: area || "—" });
      }
    });
    statusOptions.sort(function (a, b) { return a.label.localeCompare(b.label, undefined, { sensitivity: "base" }); });
    dueOptions.sort(function (a, b) { return a - b; });
    planOptions.sort(function (a, b) { return Number(a.value) - Number(b.value); });
    areaOptions.sort(function (a, b) { return a.label.localeCompare(b.label, undefined, { sensitivity: "base" }); });
    var matched = baseMatched.filter(function (row) {
      if (filters.status && String(row.account_status || "").trim() !== filters.status) return false;
      if (filters.payment && paymentStatusLabel(row) !== filters.payment) return false;
      var balance = Number(row.total_balance || 0);
      if (filters.balance === "owing" && !(balance > 0)) return false;
      if (filters.balance === "clear" && !(balance <= 0)) return false;
      if (filters.due && String(masterDue(row) == null ? "" : masterDue(row)) !== String(filters.due)) return false;
      if (filters.plan && masterPlanKey(row) !== String(filters.plan)) return false;
      if (filters.area) {
        var area = String(row.area || "").trim();
        if (filters.area === "__none__" ? area !== "" : area !== filters.area) return false;
      }
      var rowDate = masterInstallDate(row);
      if (filters.installFrom && !(rowDate && rowDate >= filters.installFrom)) return false;
      if (filters.installTo && !(rowDate && rowDate <= filters.installTo)) return false;
      if (filters.dc === "yes" && !row.for_disconnection) return false;
      if (filters.dc === "no" && row.for_disconnection) return false;
      if (filters.group && masterGroupLabel(row) !== filters.group) return false;
      if (filters.name === "duplicates" && findDuplicateNames(customerDupName(row), row.id).length === 0) return false;
      return true;
    });
    masterExportRows = matched.slice();
    var groupOrder = disconnectedOnly ? ["Disconnected"] : ["Free"];
    var groups = { Free: [], Existing: [], Disconnected: [] };
    var newMonthKeys = [];
    matched.forEach(function (row) {
      if (disconnectedOnly) {
        groups.Disconnected.push(row);
        return;
      }
      var group = masterGroupName(row);
      if (group !== "New") {
        groups[group].push(row);
        return;
      }
      var title = masterNewGroupTitle(row);
      if (!groups[title]) {
        groups[title] = [];
        newMonthKeys.push({ title: title, key: masterInstallMonthKey(row) });
      }
      groups[title].push(row);
    });
    if (!disconnectedOnly) {
      newMonthKeys.sort(function (a, b) {
        if (!a.key && b.key) return 1;
        if (a.key && !b.key) return -1;
        return String(b.key).localeCompare(String(a.key));
      });
      if (!newMonthKeys.length) {
        groups.New = [];
        groupOrder.push("New");
      } else {
        newMonthKeys.forEach(function (item) { groupOrder.push(item.title); });
      }
      groupOrder.push("Existing");
    }
    groupOrder.forEach(function (status) {
      groups[status].sort(compareMasterRows);
    });
    var shownKey = disconnectedOnly ? "discShown" : "masterShown";
    if (!ui[shownKey]) ui[shownKey] = MASTER_PAGE;
    var rowLimit = ui[shownKey];
    var body = "";
    var seen = 0;
    groupOrder.forEach(function (status) {
      var list = groups[status];
      var countMark = disconnectedOnly
        ? " " + list.length
        : " <span class=\"master-count\">" + list.length + "</span>";
      if (!list.length) {
        if (!disconnectedOnly) body += "<tr class=\"master-group\"><td colspan=\"14\">" + status + countMark + "</td></tr>";
        return;
      }
      if (seen >= rowLimit) return;
      body += "<tr class=\"master-group\"><td colspan=\"14\">" + status + countMark + "</td></tr>";
      var groupIndex = 0;
      list.forEach(function (row) {
        groupIndex += 1;
        if (seen >= rowLimit) return;
        seen += 1;
        var due = masterDue(row);
        var title = masterName(row);
        var mark = nameMark(row);
        var picked = row.id === masterDetailId ? " is-selected" : "";
        var stripe = seen % 2 === 0 ? " is-alt" : "";
        var owing = Number(row.total_balance || 0) > 0;
        var nameClass = owing ? "master-name-owing" : "master-name-clear";
        var balanceClass = owing ? "master-balance is-owing" : "master-balance is-clear";
        body += "<tr class=\"master-row" + stripe + picked + "\" data-master-id=\"" + esc(row.id) + "\">" +
          "<td data-label=\"#\" class=\"master-row-num\">" + groupIndex + "</td>" +
          "<td data-label=\"Status\">" + accountStatusPill(row) + "</td>" +
          "<td data-label=\"Payment\">" + paymentStatusPill(row) + "</td>" +
          "<td data-label=\"Balance\" class=\"" + balanceClass + "\">" + esc(pesoBalance(row.total_balance)) + "</td>" +
          "<td>" + (due == null ? "" : esc(due)) + "</td>" +
          "<td>" + esc(masterMoney(row.monthly_bill)) + "</td>" +
          "<td>" + (messengerButton(row) ? messengerButton(row) + " " : "") + "<span class=\"status-dot is-" + mark + "\"></span> <span class=\"" + nameClass + "\">" + esc(title || "Unnamed") + "</span>" + duplicateNameBadge(row) + "</td>" +
          "<td>" + esc(row.fb_account || "") + "</td>" +
          "<td>" + esc(row.area || "") + "</td>" +
          "<td>" + esc(masterDate(row.installation_date)) + "</td>" +
          "<td>" + esc(masterDate(row.current_due_date)) + "</td>" +
          "<td>" + esc(row.pppoe || "") + "</td>" +
          "<td>" + (row.for_disconnection ? "Yes" : "") + "</td>" +
          "<td>" + (disconnectedOnly ? statusBadge(masterBucket(row)) : (masterGroupName(row) === "Free" ? "<span class=\"master-badge is-free\">FREE</span>" : (masterGroupName(row) === "Existing" ? "<span class=\"master-badge is-active\">EXISTING</span>" : "<span class=\"master-badge is-new\">NEW</span>"))) + "</td></tr>";
      });
    });
    var more = moreButtons(Math.min(rowLimit, matched.length), matched.length, "master-more", "master-all") +
      "<p class=\"muted\">" + matched.length + " customers.</p>";
    var selected = null;
    state.customers.forEach(function (row) {
      if (row.id === masterDetailId) selected = row;
    });
    if (!selected || selected.stage !== "active" || (disconnectedOnly ? masterBucket(selected) !== "Disconnected" : masterBucket(selected) === "Disconnected")) {
      masterDetailId = "";
      selected = null;
    }
    if (keepHead) {
      var liveBody = app.querySelector(".master-sheet tbody");
      var detailOpen = !!document.getElementById("master-detail");
      if (liveBody && !(detailOpen && !masterDetailId)) {
        liveBody.innerHTML = body || "<tr><td colspan=\"14\">No customers in this view.</td></tr>";
        var moreHost = app.querySelector(".master-split + .list-more") || app.querySelector(".master-split + .muted");
        if (moreHost) moreHost.outerHTML = more;
        var countLine = app.querySelector(".master-split + .list-more + .muted") || app.querySelector(".master-split + .muted");
        if (countLine && countLine.classList.contains("muted") && !countLine.classList.contains("list-more")) countLine.textContent = matched.length + " customers.";
        var moreBtn = document.getElementById("master-more");
        var allBtn = document.getElementById("master-all");
        if (moreBtn) moreBtn.onclick = function () {
          ui[shownKey] = (ui[shownKey] || MASTER_PAGE) + MASTER_PAGE;
          renderMasterlist(mode, true);
        };
        if (allBtn) allBtn.onclick = function () {
          ui[shownKey] = matched.length;
          renderMasterlist(mode, true);
        };
        var actions = app.querySelector(".cust-head + p + .filters + .actions") || app.querySelector(".actions");
        var clearBtn = document.getElementById("master-clear-filters");
        if (masterFiltersOn() && !clearBtn && actions) {
          actions.insertAdjacentHTML("beforeend", " <button type=\"button\" class=\"btn secondary\" id=\"master-clear-filters\">Clear filters</button>");
          clearBtn = document.getElementById("master-clear-filters");
        } else if (!masterFiltersOn() && clearBtn) {
          clearBtn.remove();
          clearBtn = null;
        }
        if (clearBtn) clearBtn.onclick = function () {
          ui[filterKey] = { status: "", payment: "", balance: "", due: "", plan: "", area: "", name: "", installFrom: "", installTo: "", dc: "", group: "" };
          ui[sortKey] = "";
          ui[shownKey] = MASTER_PAGE;
          renderMasterlist(mode);
        };
        bindMasterRowClicks(app, mode);
        app.querySelectorAll(".master-msg-btn").forEach(function (link) {
          link.onclick = function (event) { event.stopPropagation(); };
        });
        app.querySelectorAll("[data-pay-detected]").forEach(function (button) {
          button.onclick = function (event) {
            event.stopPropagation();
            var status = button.getAttribute("data-pay-status") || "";
            verifyFilter = status === "duplicate" || status === "duplicate_flagged" ? "duplicate" : "pending";
            verifySearch = button.getAttribute("data-pay-search") || "";
            verifyOpen = button.getAttribute("data-pay-detected") || "";
            go("verify");
          };
        });
        return;
      }
    }
    var prevSheet = app.querySelector(".master-sheet");
    var prevScrollLeft = prevSheet ? prevSheet.scrollLeft : 0;
    var prevScrollTop = prevSheet ? prevSheet.scrollTop : 0;
    var prevWinX = window.scrollX;
    var prevWinY = window.scrollY;
    var focusSel = "";
    var active = document.activeElement;
    if (active && app.contains(active)) {
      if (active.id === "master-q") focusSel = "#master-q";
      else if (active.id === "master-install-sort") focusSel = "#master-install-sort";
      else if (active.getAttribute && active.getAttribute("data-master-date")) focusSel = "[data-master-date=\"" + active.getAttribute("data-master-date") + "\"]";
      else if (active.getAttribute && active.getAttribute("data-master-filter")) focusSel = "[data-master-filter=\"" + active.getAttribute("data-master-filter") + "\"]";
    }
    shell(
      "<div class=\"cust-head\"><h1>" + (disconnectedOnly ? "Disconnected" : "Masterlist") + "</h1></div>" +
      "<p class=\"muted\">" + (disconnectedOnly ? "Disconnected accounts on the masterlist." : "New and existing accounts on the masterlist.") + "</p>" +
      "<div class=\"filters cust-filters\"><input id=\"master-q\" placeholder=\"Search name, account, or mobile\" value=\"" + esc(ui[qKey]) + "\"></div>" +
      "<div class=\"actions\"><button type=\"button\" class=\"btn secondary\" id=\"master-export\">Export CSV</button> <button type=\"button\" class=\"btn secondary\" id=\"master-import\">Import CSV</button>" +
      (masterFiltersOn() ? " <button type=\"button\" class=\"btn secondary\" id=\"master-clear-filters\">Clear filters</button>" : "") +
      "</div>" +
      "<div class=\"account-cards\" id=\"account-cards\" role=\"group\" aria-label=\"Account\"></div>" +
      "<div class=\"master-split\">" +
      "<div class=\"table-card fb-table master-sheet\"><table><thead><tr>" +
      "<th>#</th><th>Status</th><th>Payment</th><th>Balance</th><th>DUE</th><th>Plan Bill</th><th>Name</th><th>FB Account</th><th>Area</th><th><button type=\"button\" class=\"master-sort\" id=\"master-install-sort\" aria-sort=\"" + (installSort === "asc" ? "ascending" : (installSort === "desc" ? "descending" : "none")) + "\">Installation date" + (installSort === "desc" ? " ↓" : (installSort === "asc" ? " ↑" : " ↕")) + "</button></th><th>Current Due Date</th><th>PPPoE</th><th>For DC</th><th>Status</th>" +
      "</tr><tr class=\"master-filter-row\">" +
      "<th></th>" +
      "<th>" + masterFilterSelect("status", filters.status, statusOptions) + "</th>" +
      "<th>" + masterFilterSelect("payment", filters.payment, [
        { value: "No Payment Yet", label: "No Payment Yet" },
        { value: "Payment Detected", label: "Payment Detected" },
        { value: "Pending Review", label: "Pending Review" },
        { value: "Posted", label: "Posted" },
        { value: "No Bill", label: "No Bill" }
      ]) + "</th>" +
      "<th>" + masterFilterSelect("balance", filters.balance, [
        { value: "owing", label: "With Balance (> 0)" },
        { value: "clear", label: "Zero / Clear (≤ 0)" }
      ]) + "</th>" +
      "<th>" + masterFilterSelect("due", filters.due, dueOptions.map(function (day) { return { value: String(day), label: String(day) }; })) + "</th>" +
      "<th>" + masterFilterSelect("plan", filters.plan, planOptions) + "</th>" +
      "<th>" + masterFilterSelect("name", filters.name, [{ value: "duplicates", label: "Duplicates only" }]) + "</th><th></th>" +
      "<th>" + masterFilterSelect("area", filters.area, areaOptions) + "</th>" +
      "<th><div class=\"master-date-range\"><input type=\"date\" class=\"master-date-filter\" data-master-date=\"installFrom\" aria-label=\"Installation date from\" title=\"From date\" value=\"" + esc(filters.installFrom || "") + "\"><input type=\"date\" class=\"master-date-filter\" data-master-date=\"installTo\" aria-label=\"Installation date to\" title=\"To date\" value=\"" + esc(filters.installTo || "") + "\"></div></th>" +
      "<th></th><th></th>" +
      "<th>" + masterFilterSelect("dc", filters.dc, [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]) + "</th>" +
      "<th>" + masterFilterSelect("group", filters.group, disconnectedOnly
        ? [{ value: "DISCONNECTED", label: "DISCONNECTED" }]
        : [{ value: "FREE", label: "FREE" }, { value: "NEW", label: "NEW" }, { value: "EXISTING", label: "EXISTING" }]) + "</th>" +
      "</tr></thead><tbody>" +
      (body || "<tr><td colspan=\"14\">No customers in this view.</td></tr>") + "</tbody></table></div>" +
      "</div>" + more +
      (selected ? masterDetailShell(selected) : "")
    );
    if (prevSheet) {
      var nextSheet = app.querySelector(".master-sheet");
      if (nextSheet) {
        nextSheet.scrollLeft = prevScrollLeft;
        nextSheet.scrollTop = prevScrollTop;
      }
      window.scrollTo(prevWinX, prevWinY);
      if (focusSel) {
        var focused = app.querySelector(focusSel);
        if (focused) {
          try { focused.focus({ preventScroll: true }); } catch (err) { focused.focus(); }
          if (nextSheet) nextSheet.scrollLeft = prevScrollLeft;
        }
      }
      requestAnimationFrame(function () {
        var laterSheet = app.querySelector(".master-sheet");
        if (laterSheet) {
          laterSheet.scrollLeft = prevScrollLeft;
          laterSheet.scrollTop = prevScrollTop;
        }
        window.scrollTo(prevWinX, prevWinY);
      });
    }
    var accountCards = document.getElementById("account-cards");
    if (accountCards) {
      appendAccountCard(accountCards, "All", searched.length, "", !ui[agentKey]);
      agents.forEach(function (agent) {
        var on = String(ui[agentKey]).toLowerCase() === agent.toLowerCase();
        appendAccountCard(accountCards, agent, agentCounts[agent], agent, on);
      });
    }
    document.getElementById("master-q").addEventListener("input", function (event) {
      ui[qKey] = event.target.value.trim().toLowerCase();
      clearTimeout(masterSearchTimer);
      masterSearchTimer = setTimeout(function () {
        ui[shownKey] = MASTER_PAGE;
        renderMasterlist(mode);
        var box = document.getElementById("master-q");
        if (box) {
          try { box.focus({ preventScroll: true }); } catch (err) { box.focus(); }
          box.selectionStart = box.selectionEnd = box.value.length;
          var sheet = app.querySelector(".master-sheet");
          if (sheet) sheet.scrollLeft = prevScrollLeft;
        }
      }, 150);
    });
    var moreButton = document.getElementById("master-more");
    var allButton = document.getElementById("master-all");
    if (moreButton) moreButton.onclick = function () {
      ui[shownKey] = (ui[shownKey] || MASTER_PAGE) + MASTER_PAGE;
      renderMasterlist(mode, true);
    };
    if (allButton) allButton.onclick = function () {
      ui[shownKey] = matched.length;
      renderMasterlist(mode, true);
    };
    app.querySelectorAll("[data-agent]").forEach(function (button) {
      button.onclick = function () {
        ui[agentKey] = button.getAttribute("data-agent") || "";
        ui[shownKey] = MASTER_PAGE;
        renderMasterlist(mode);
      };
    });
    app.querySelectorAll("[data-master-filter]").forEach(function (select) {
      select.onchange = function () {
        filters[select.getAttribute("data-master-filter")] = select.value || "";
        ui[shownKey] = MASTER_PAGE;
        renderMasterlist(mode);
      };
      select.onclick = function (event) { event.stopPropagation(); };
    });
    app.querySelectorAll("[data-master-date]").forEach(function (input) {
      input.onchange = function () {
        filters[input.getAttribute("data-master-date")] = input.value || "";
        ui[shownKey] = MASTER_PAGE;
        renderMasterlist(mode, true);
      };
      input.onclick = function (event) { event.stopPropagation(); };
    });
    var installSortButton = document.getElementById("master-install-sort");
    if (installSortButton) installSortButton.onclick = function () {
      ui[sortKey] = installSort === "desc" ? "asc" : (installSort === "asc" ? "" : "desc");
      ui[shownKey] = MASTER_PAGE;
      renderMasterlist(mode);
    };
    var clearFilters = document.getElementById("master-clear-filters");
    if (clearFilters) clearFilters.onclick = function () {
      ui[filterKey] = { status: "", payment: "", balance: "", due: "", plan: "", area: "", name: "", installFrom: "", installTo: "", dc: "", group: "" };
      ui[sortKey] = "";
      ui[shownKey] = MASTER_PAGE;
      renderMasterlist(mode);
    };
    var exportButton = document.getElementById("master-export");
    if (exportButton) exportButton.onclick = function () { exportMasterCsv(); };
    var importButton = document.getElementById("master-import");
    if (importButton) importButton.onclick = function () { openMasterImport(mode); };
    bindMasterRowClicks(app, mode);
    app.querySelectorAll(".master-msg-btn").forEach(function (link) {
      link.onclick = function (event) { event.stopPropagation(); };
    });
    app.querySelectorAll("[data-pay-detected]").forEach(function (button) {
      button.onclick = function (event) {
        event.stopPropagation();
        var status = button.getAttribute("data-pay-status") || "";
        verifyFilter = status === "duplicate" || status === "duplicate_flagged" ? "duplicate" : "pending";
        verifySearch = button.getAttribute("data-pay-search") || "";
        verifyOpen = button.getAttribute("data-pay-detected") || "";
        go("verify");
      };
    });
    if (selected) wireMasterDetail(selected, mode);
    if (!masterEscBound) {
      masterEscBound = true;
      document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape" || !masterDetailId) return;
        var name = route().name;
        if (name !== "masterlist" && name !== "disconnected") return;
        if (masterNestedLayerOpen()) return;
        event.preventDefault();
        closeMasterProfile(name === "disconnected" ? "disconnected" : "customers");
      });
    }
  }

  function masterNestedLayerOpen() {
    var light = document.getElementById("photo-lightbox");
    if (light && !light.hidden) return true;
    var open = document.querySelector("body > .modal:not([hidden]), .form-modal:not([hidden])");
    return !!(open && open.id !== "master-detail");
  }

  function masterAccountStatusBadge(row) {
    var label = String((row && row.account_status) || "").trim();
    if (!label) {
      var raw = String((row && row.account_status) || "").trim().toLowerCase();
      label = raw === "newly installed" ? "Newly Installed" : (raw === "disconnected" ? "Disconnected" : "Active");
    }
    var key = label.toLowerCase();
    var kind = "active";
    if (key === "newly installed") kind = "new";
    else if (key.indexOf("disconnect") !== -1) kind = "off";
    else if (key === "reconnected") kind = "reconnect";
    else if (key === "free") kind = "free";
    return "<span class=\"status-pill master-status is-" + kind + "\">" + esc(label) + "</span>";
  }

  function masterProfileTabButton(id, label) {
    return "<button type=\"button\" data-master-tab=\"" + id + "\"" + (masterProfileTab === id ? " class=\"is-on\"" : "") + ">" + label + "</button>";
  }

  function masterDetailShell(row) {
    var title = row.name || ((row.first_name || "") + " " + (row.last_name || "")).trim() || "Unnamed";
    var owing = Number(row.total_balance || 0) > 0;
    var link = messengerConnectLink(row.account_number);
    return "<div class=\"modal master-profile-modal\" id=\"master-detail\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"master-profile-title\">" +
      "<div class=\"master-detail master-profile-card\">" +
      "<div class=\"master-detail-head\">" +
      "<p class=\"muted\">Subscriber Profile</p>" +
      "<div class=\"master-profile-top\"><div><h2 id=\"master-profile-title\">" + esc(title) + "</h2>" +
      "<p class=\"muted\">" + esc(row.account_number || "No account number") + "</p></div>" +
      "<button type=\"button\" class=\"btn secondary master-profile-close\" id=\"master-close\" aria-label=\"Close\">×</button></div>" +
      "<div class=\"master-profile-meta\">" + masterAccountStatusBadge(row) + " " + paymentStatusPill(row) +
      " <strong class=\"master-profile-balance " + (owing ? "is-owing" : "is-clear") + "\">" + esc(pesoBalanceText(row.total_balance)) + "</strong></div>" +
      "<div class=\"master-profile-actions\" id=\"master-actions\">" +
      (messengerInboxUrl(row.messenger) ? messengerButton(row, true) : "") +
      (link ? "<button type=\"button\" class=\"btn secondary\" data-copy-link=\"" + esc(link) + "\">Copy connect link</button>" : "") +
      "<button type=\"button\" class=\"btn secondary\" data-open-modal=\"master-promissory-modal\">Add Promissory Note</button>" +
      "</div>" +
      "</div>" +
      "<div class=\"master-profile-tabs\" role=\"tablist\">" +
      masterProfileTabButton("profile", "Profile") +
      masterProfileTabButton("billing", "Billing History") +
      masterProfileTabButton("payments", "Payment &amp; Promissory History") +
      masterProfileTabButton("edit", "Edit Profile") +
      "</div>" +
      "<div class=\"master-profile-body\" id=\"master-detail-body\"><p class=\"muted\">Loading…</p></div>" +
      "<div class=\"modal form-modal\" id=\"master-promissory-modal\" hidden>" +
      "<div class=\"modal-card form-modal-card\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"master-promissory-modal-title\">" +
      "<div class=\"form-modal-head\"><div><h2 id=\"master-promissory-modal-title\">Add Promissory Note</h2>" +
      "<p class=\"muted\">Move the current due date to the promised date. The original due day stays the same.</p></div>" +
      "<button type=\"button\" class=\"btn secondary form-modal-close\" data-close-modal=\"master-promissory-modal\" aria-label=\"Close\">×</button></div>" +
      "<form id=\"master-promissory-form\">" +
      "<div class=\"field\"><label for=\"master-promissory-date\">Promised date</label><input id=\"master-promissory-date\" type=\"date\" required></div>" +
      "<div class=\"field\"><label for=\"master-promissory-invoice\">Open invoice</label><select id=\"master-promissory-invoice\"><option value=\"\">Oldest open invoice</option></select></div>" +
      "<div class=\"field\"><label for=\"master-promissory-notes\">Notes</label><textarea id=\"master-promissory-notes\" placeholder=\"Optional notes\"></textarea></div>" +
      "<button class=\"btn\" type=\"submit\">Save promissory note</button></form></div></div>" +
      "</div></div>";
  }

  function pesoBalanceText(value) {
    if (value == null || value === "") return "₱0";
    var n = Number(value);
    if (isNaN(n)) return "";
    var whole = Math.abs(n - Math.round(n)) < 0.001;
    var text = Math.abs(n).toLocaleString("en-PH", whole ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return n < 0 ? "₱-" + text : "₱" + text;
  }

  function masterCustomerById(id) {
    var found = null;
    (state.customers || []).forEach(function (row) {
      if (row.id === id) found = row;
    });
    return found;
  }

  function markMasterSelectedRow(id) {
    document.querySelectorAll(".master-row.is-selected").forEach(function (rowEl) {
      rowEl.classList.remove("is-selected");
    });
    if (!id) return;
    var selectedRow = document.querySelector(".master-row[data-master-id=\"" + id + "\"]");
    if (selectedRow) selectedRow.classList.add("is-selected");
  }

  function unmountMasterProfileLayers() {
    ["master-note-modal", "master-promissory-modal", "master-detail"].forEach(function (id) {
      var layer = document.getElementById(id);
      if (layer) layer.remove();
    });
  }

  function bindMasterRowClicks(root, mode) {
    (root || document).querySelectorAll("[data-master-id]").forEach(function (rowEl) {
      rowEl.onclick = function () {
        openMasterProfile(rowEl.getAttribute("data-master-id") || "", mode);
      };
    });
  }

  function openMasterProfile(id, mode) {
    var row = masterCustomerById(id);
    if (!row) return;
    masterDetailId = id;
    masterProfileTab = "profile";
    masterHist = { id: id };
    masterEditCustomer = null;
    unmountMasterProfileLayers();
    markMasterSelectedRow(id);
    var holder = document.createElement("div");
    holder.innerHTML = masterDetailShell(row);
    var modal = holder.firstElementChild;
    if (!modal) return;
    modal.setAttribute("data-admin-portal", "page");
    document.body.appendChild(modal);
    wireMasterDetail(row, mode);
  }

  function closeMasterProfile(mode) {
    masterDetailId = "";
    masterProfileTab = "profile";
    masterEditCustomer = null;
    unmountMasterProfileLayers();
    markMasterSelectedRow("");
  }

  function showMasterProfileTab(tab, row) {
    masterProfileTab = tab || "profile";
    var root = document.getElementById("master-detail");
    if (!root) return;
    root.querySelectorAll("[data-master-tab]").forEach(function (button) {
      button.classList.toggle("is-on", button.getAttribute("data-master-tab") === masterProfileTab);
    });
    root.querySelectorAll("[data-master-panel]").forEach(function (panel) {
      panel.hidden = panel.getAttribute("data-master-panel") !== masterProfileTab;
    });
    if (masterProfileTab === "edit" && row) loadMasterEdit(row);
  }

  function wireMasterDetail(row, mode) {
    var modal = document.getElementById("master-detail");
    var close = document.getElementById("master-close");
    if (close) close.onclick = function () { closeMasterProfile(mode); };
    if (modal) {
      modal.onclick = function (event) {
        if (event.target !== modal) return;
        if (masterNestedLayerOpen()) return;
        closeMasterProfile(mode);
      };
    }
    var actions = document.getElementById("master-actions");
    if (actions) {
      var icons = {
        dc: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z\"/></svg>",
        pppoe: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z\"/></svg>"
      };
      var items = [
        ["Copy PPPoE", "pppoe", ""],
        [row.for_disconnection ? "Clear disconnection" : "Mark for disconnection", "dc", row.for_disconnection ? "" : " is-danger"]
      ];
      actions.insertAdjacentHTML("beforeend", items.map(function (item) {
        return "<button type=\"button\" class=\"master-action" + item[2] + "\" data-act=\"" + item[1] + "\">" + icons[item[1]] + "<span>" + esc(item[0]) + "</span></button>";
      }).join("") + "<button type=\"button\" class=\"master-action is-danger\" id=\"master-archive\">Archive Subscriber</button>");
      actions.querySelectorAll("[data-act]").forEach(function (button) {
        button.onclick = function () { runMasterAction(button.getAttribute("data-act"), row, mode); };
      });
    }
    var archive = document.getElementById("master-archive");
    if (archive) archive.onclick = function () { archiveMasterSubscriber(row, mode); };
    var detail = document.getElementById("master-detail");
    if (detail) {
      portalMasterNestedModals();
      wireManualSections(document);
      wireMasterPromissory(row);
      bindMessengerCopy(detail);
    }
    document.querySelectorAll("[data-master-tab]").forEach(function (button) {
      button.onclick = function () { showMasterProfileTab(button.getAttribute("data-master-tab"), row); };
    });
    loadMasterHistories(row);
  }

  function runMasterAction(act, row, mode) {
    if (act === "edit") return showMasterProfileTab("edit", row);
    if (act === "pppoe") {
      var text = row.pppoe || "";
      if (!text) return flash("No PPPoE username to copy.");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { flash("PPPoE copied.", true); }, function () { flash("Could not copy."); });
      } else flash("Could not copy.");
      return;
    }
    if (act === "dc") {
      db.from("customers").update({ for_disconnection: !row.for_disconnection }).eq("id", row.id).then(function (result) {
        if (result.error) return flash(errText(result.error));
        row.for_disconnection = !row.for_disconnection;
        flash(row.for_disconnection ? "Marked for disconnection." : "Disconnection flag cleared.", true);
        renderMasterlist(mode);
      });
    }
  }

  function ensureMasterPromissoryModal() {
    if (document.getElementById("master-promissory-modal")) return;
    var host = document.querySelector("#master-detail .master-profile-card");
    if (!host) return;
    host.insertAdjacentHTML("beforeend",
      "<div class=\"modal form-modal\" id=\"master-promissory-modal\" hidden>" +
      "<div class=\"modal-card form-modal-card\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"master-promissory-modal-title\">" +
      "<div class=\"form-modal-head\"><div><h2 id=\"master-promissory-modal-title\">Add Promissory Note</h2>" +
      "<p class=\"muted\">Move the current due date to the promised date. The original due day stays the same.</p></div>" +
      "<button type=\"button\" class=\"btn secondary form-modal-close\" data-close-modal=\"master-promissory-modal\" aria-label=\"Close\">×</button></div>" +
      "<form id=\"master-promissory-form\">" +
      "<div class=\"field\"><label for=\"master-promissory-date\">Promised date</label><input id=\"master-promissory-date\" type=\"date\" required></div>" +
      "<div class=\"field\"><label for=\"master-promissory-invoice\">Open invoice</label><select id=\"master-promissory-invoice\"><option value=\"\">Oldest open invoice</option></select></div>" +
      "<div class=\"field\"><label for=\"master-promissory-notes\">Notes</label><textarea id=\"master-promissory-notes\" placeholder=\"Optional notes\"></textarea></div>" +
      "<button class=\"btn\" type=\"submit\">Save promissory note</button></form></div></div>");
  }

  function masterProfilePanelsHtml(row, extra, note) {
    return "<div data-master-panel=\"profile\"" + (masterProfileTab === "profile" ? "" : " hidden") + ">" +
      masterInfoHtml(row, extra) + masterNotesHtml(note) +
      "<div class=\"master-profile-shortcuts\">" +
      "<button type=\"button\" class=\"btn secondary\" data-master-tab=\"billing\">View Billing History</button>" +
      "<button type=\"button\" class=\"btn secondary\" data-master-tab=\"payments\">View Payment History</button>" +
      "</div>" +
      "<div id=\"master-profile-extras\"></div></div>" +
      "<div data-master-panel=\"billing\"" + (masterProfileTab === "billing" ? "" : " hidden") + ">" +
      "<section class=\"master-info\" id=\"master-bills\"><h3>Billing History (Generated Bills)</h3><p class=\"muted\">Loading bills…</p></section></div>" +
      "<div data-master-panel=\"payments\"" + (masterProfileTab === "payments" ? "" : " hidden") + ">" +
      "<section class=\"master-info\" id=\"master-pays\"><h3>Payment &amp; Promissory History</h3><p class=\"muted\">Loading payments…</p></section></div>" +
      "<div data-master-panel=\"edit\"" + (masterProfileTab === "edit" ? "" : " hidden") + ">" +
      "<p class=\"muted\">Loading editor…</p></div>";
  }

  function bindMasterProfileTabs(row) {
    document.querySelectorAll("[data-master-tab]").forEach(function (button) {
      button.onclick = function () { showMasterProfileTab(button.getAttribute("data-master-tab"), row); };
    });
  }

  function refreshMasterProfilePanel(row, extra, note) {
    var root = document.getElementById("master-detail");
    if (!root) return;
    var panel = root.querySelector("[data-master-panel=\"profile\"]");
    if (!panel) return;
    var hidden = panel.hidden;
    panel.innerHTML = masterInfoHtml(row, extra) + masterNotesHtml(note) +
      "<div class=\"master-profile-shortcuts\">" +
      "<button type=\"button\" class=\"btn secondary\" data-master-tab=\"billing\">View Billing History</button>" +
      "<button type=\"button\" class=\"btn secondary\" data-master-tab=\"payments\">View Payment History</button>" +
      "</div>" +
      "<div id=\"master-profile-extras\"></div>";
    panel.hidden = hidden;
    bindMessengerCopy(panel);
    wireMasterNotes(row, note);
    portalMasterNestedModals();
    wireManualSections(document);
    wireMasterPromissory(row);
    bindMasterProfileTabs(row);
    loadMasterExtras(row, extra);
  }

  function loadMasterHistories(row) {
    var box = document.getElementById("master-detail-body");
    if (!box || !db) return;
    document.querySelectorAll("body > .modal[data-admin-portal=\"page\"]").forEach(function (modal) {
      if (modal.id === "master-detail") return;
      modal.remove();
    });
    ensureMasterPromissoryModal();
    box.innerHTML = masterProfilePanelsHtml(row, row, row.reminder || "");
    bindMessengerCopy(box);
    wireMasterNotes(row, row.reminder || "");
    portalMasterNestedModals();
    wireManualSections(document);
    wireMasterPromissory(row);
    bindMasterProfileTabs(row);
    showMasterProfileTab(masterProfileTab, row);
    loadMasterBills(row);
    loadMasterPays(row);
    loadMasterExtras(row, row);
    db.from("customers").select("*").eq("id", row.id).single().then(function (result) {
      if (row.id !== masterDetailId || !document.getElementById("master-detail-body")) return;
      var extra = result.error ? row : (result.data || row);
      masterEditCustomer = extra;
      refreshMasterProfilePanel(row, extra, extra.reminder || row.reminder || "");
    });
  }

  function loadMasterBills(row) {
    var box = document.getElementById("master-bills");
    if (!box || !db) return;
    Promise.all([
      db.from("invoices").select("id,customer_id,period,bill_number,amount,previous_balance,due_date,status,created_at").eq("customer_id", row.id).order("period", { ascending: true }).order("created_at", { ascending: true }),
      db.from("payments").select("invoice_id, amount, status").eq("customer_id", row.id).eq("status", "confirmed")
    ]).then(function (parts) {
      if (row.id !== masterDetailId || !document.getElementById("master-bills")) return;
      var result = parts[0];
      if (result.error) {
        document.getElementById("master-bills").innerHTML = "<h3>Billing History (Generated Bills)</h3><p class=\"muted\">Bills could not be loaded. " + esc(errText(result.error)) + "</p>";
        return;
      }
      var bills = (result.data || []).slice().sort(function (a, b) {
        var period = String(a.period || "").localeCompare(String(b.period || ""));
        if (period) return period;
        return String(a.created_at || "").localeCompare(String(b.created_at || ""));
      });
      document.getElementById("master-bills").outerHTML = masterBillTable(bills, row.id, parts[1].error ? [] : (parts[1].data || []));
      wireMasterBillActions(row);
    });
  }

  function loadMasterPays(row) {
    var box = document.getElementById("master-pays");
    if (!box || !db) return;
    Promise.all([
      allRows(function (from, to) {
        return db.from("customer_payment_timeline").select("customer_id,entry_kind,entry_id,event_at,event_date,amount,method,reference_no,payment_status,reversed_at,promised_date,promissory_level,promissory_status,notes,invoice_id,bill_period,processed_by,source").eq("customer_id", row.id).order("event_at", { ascending: true }).order("entry_id", { ascending: true }).range(from, to);
      }, viewGen),
      db.from("receipt_docs").select("id,receipt_no,amount,voided,created_at,payment_id,invoice_id,reference_no,kind").eq("customer_id", row.id).eq("kind", "receipt").order("created_at", { ascending: true })
    ]).then(function (parts) {
      if (row.id !== masterDetailId || !document.getElementById("master-pays")) return;
      if (parts[0].error && parts[1].error) {
        document.getElementById("master-pays").innerHTML = "<h3>Payment &amp; Promissory History</h3><p class=\"muted\">Payments could not be loaded. " + esc(errText(parts[0].error)) + "</p>";
        return;
      }
      var note = "";
      if (parts[0].error) note += "<p class=\"muted\">Payments could not be loaded. " + esc(errText(parts[0].error)) + "</p>";
      if (parts[1].error) note += "<p class=\"muted\">Receipts could not be loaded. " + esc(errText(parts[1].error)) + "</p>";
      document.getElementById("master-pays").outerHTML = note + masterPayTable(parts[0].error ? [] : (parts[0].data || []), parts[1].error ? [] : (parts[1].data || []));
      wireMasterReceiptActions();
    });
  }

  function archiveMasterSubscriber(row, mode) {
    if (!window.confirm("Archive this subscriber? The account stays in the records and is removed from the active Masterlist.")) return;
    db.from("customers").update({ stage: "archived" }).eq("id", row.id).then(function (result) {
      if (result.error) return flash(errText(result.error));
      masterDetailId = "";
      unmountMasterProfileLayers();
      markMasterSelectedRow("");
      flash("Subscriber archived.", true);
      rosterPromise = null;
      loadRoster().then(function () { renderMasterlist(mode); });
    });
  }

  function exportMasterCsv() {
    if (!window.FiberBroMasterCsv) return flash("CSV export is not ready.");
    var columns = [
      { key: "account_number", label: "account_number" },
      { key: "name", label: "name" },
      { key: "account_status", label: "account_status" },
      { key: "due_date_number", label: "due_day" },
      { key: "monthly_bill", label: "monthly_bill" },
      { key: "fb_account", label: "facebook" },
      { key: "area", label: "area" },
      { key: "mobile", label: "mobile" },
      { key: "total_balance", label: "total_balance" },
      { key: "pppoe", label: "pppoe" }
    ];
    var csv = window.FiberBroMasterCsv.toCsv(masterExportRows, columns);
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "masterlist.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  function openMasterImport(mode) {
    var html = "<div class=\"modal form-modal\" id=\"master-import-modal\"><div class=\"modal-card form-modal-card\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"master-import-title\">" +
      "<div class=\"form-modal-head\"><div><h2 id=\"master-import-title\">Import CSV</h2><p class=\"muted\">Preview new, update, and error rows before confirming. Archived customers are not changed.</p></div>" +
      "<button type=\"button\" class=\"btn secondary form-modal-close\" id=\"master-import-close\" aria-label=\"Close\">×</button></div>" +
      "<div class=\"field\"><label for=\"master-import-file\">CSV file</label><input id=\"master-import-file\" type=\"file\" accept=\".csv,text/csv\"></div>" +
      "<div id=\"master-import-preview\"><p class=\"muted\">Choose a CSV file to preview.</p></div>" +
      "<button type=\"button\" class=\"btn\" id=\"master-import-confirm\" disabled>Confirm Import</button></div></div>";
    var wrap = document.createElement("div");
    wrap.innerHTML = html;
    document.body.appendChild(wrap.firstChild);
    var modal = document.getElementById("master-import-modal");
    var previewRows = [];
    document.getElementById("master-import-close").onclick = function () { modal.remove(); };
    document.getElementById("master-import-file").onchange = function (event) {
      var file = event.target.files && event.target.files[0];
      if (!file || !window.FiberBroMasterCsv) return;
      file.text().then(function (text) {
        return db.from("customers").select("id, account_number, stage, account_status, name").then(function (result) {
          if (result.error) throw result.error;
          previewRows = window.FiberBroMasterCsv.previewImport(text, result.data || []);
          var body = previewRows.map(function (item) {
            return "<tr><td>" + esc(item.line) + "</td><td>" + esc(item.account_number) + "</td><td>" + esc(item.name) + "</td><td>" + esc(item.action) + "</td><td>" + esc(item.error || "") + "</td></tr>";
          }).join("");
          document.getElementById("master-import-preview").innerHTML = "<table class=\"mini\"><thead><tr><th>Line</th><th>Account</th><th>Name</th><th>Result</th><th>Note</th></tr></thead><tbody>" + (body || "<tr><td colspan=\"5\">No data rows.</td></tr>") + "</tbody></table>";
          document.getElementById("master-import-confirm").disabled = !previewRows.some(function (item) { return item.action === "new" || item.action === "update"; });
        });
      }).catch(function (error) { flash(errText(error)); });
    };
    document.getElementById("master-import-confirm").onclick = function () {
      confirmMasterImport(previewRows, mode, modal);
    };
  }

  function paintIntakeDuplicates() {
    var nameInput = document.getElementById("in-name");
    var mobileInput = document.getElementById("in-mobile");
    var nameBox = document.getElementById("dup-name-warn");
    var phoneBox = document.getElementById("dup-phone-note");
    var typedName = nameInput ? nameInput.value : "";
    var nameMatches = findDuplicateNames(typedName, "");
    var previousName = nameBox ? nameBox.getAttribute("data-dup-name") : "";
    var keepConfirm = previousName === typedName && document.getElementById("dup-name-confirm") && document.getElementById("dup-name-confirm").checked;
    if (nameBox) {
      nameBox.hidden = !nameMatches.length;
      nameBox.setAttribute("data-dup-name", typedName);
      nameBox.innerHTML = nameMatches.length
        ? "<strong>Possible duplicate name</strong><br>" + duplicateNameHtml(nameMatches) +
          "<label class=\"dup-confirm\"><input type=\"checkbox\" id=\"dup-name-confirm\"" + (keepConfirm ? " checked" : "") + "> I confirm this is a separate account with the same name</label>"
        : "";
    }
    var phones = findDuplicatePhones(mobileInput && mobileInput.value, "");
    if (phoneBox) {
      phoneBox.hidden = !phones.length;
      phoneBox.textContent = phones.length ? "This phone number is also on " + duplicatePhoneText(phones) + "." : "";
    }
  }

  function confirmMasterImport(previewRows, mode, modal) {
    var jobs = (previewRows || []).filter(function (item) { return item.action === "new" || item.action === "update"; });
    if (!jobs.length) return flash("No rows to import.");
    var chain = Promise.resolve();
    jobs.forEach(function (item) {
      chain = chain.then(function () {
        var record = item.record || {};
        var payload = {
          name: item.name,
          account_number: item.account_number
        };
        if (record.mobile) payload.mobile = record.mobile;
        if (record.area) payload.area = record.area;
        if (record.monthly_bill) payload.monthly_bill = Number(record.monthly_bill);
        if (record.due_day || record.due_date_number) payload.due_date_number = Number(record.due_day || record.due_date_number);
        if (record.plan) payload.plan = record.plan;
        if (blockAccountDuplicate(item.account_number, item.action === "update" && item.existing ? item.existing.id : "")) throw new Error("Import stopped because of a duplicate account number.");
        if (!confirmNameDuplicate(item.name, item.action === "update" && item.existing ? item.existing.id : "")) throw new Error("Import stopped because a duplicate name was not confirmed.");
        if (item.action === "update") {
          var existing = item.existing || {};
          if (String(existing.account_status || "").toLowerCase() === "disconnected") payload.account_status = "Disconnected";
          else if (record.account_status) payload.account_status = record.account_status;
          return db.from("customers").update(payload).eq("id", existing.id).neq("stage", "archived");
        }
        if (record.account_status && String(record.account_status).toLowerCase() !== "active") payload.account_status = record.account_status;
        return db.from("customers").insert(payload);
      }).then(function (result) {
        if (result && result.error) throw result.error;
      });
    });
    chain.then(function () {
      if (modal) modal.remove();
      flash("Import saved.", true);
      rosterPromise = null;
      loadRoster().then(function () { renderMasterlist(mode); });
    }).catch(function (error) { flash(errText(error)); });
  }

  function loadMasterExtras(row, extra) {
    var box = document.getElementById("master-profile-extras");
    if (!box) return;
    var person = extra || row;
    box.innerHTML = masterPhotoHtml(person) +
      masterModemHtml(person) +
      "<section class=\"master-info\" id=\"master-comms\"><h3>Communication History</h3><p class=\"muted\">Loading messages…</p></section>" +
      "<section class=\"master-info\" id=\"master-service\"><h3>Technical Service History</h3><p class=\"muted\">Loading tickets…</p></section>";
    wireMasterModem(row);
    wireMasterPhotos(row);
    wireCustomerPhotos(document.getElementById("master-detail"));
    loadMasterComms(row);
    loadMasterService(row);
    showMasterPhotos(person);
  }

  function masterModemHtml(person) {
    function field(id, label, value) {
      return "<div class=\"field\"><label for=\"" + id + "\">" + esc(label) + "</label><input id=\"" + id + "\" value=\"" + esc(value == null ? "" : value) + "\"></div>";
    }
    var channel = person.preferred_notification_channel || "messenger";
    return "<section class=\"master-info\"><h3>Modem, Location & Notification</h3><form id=\"master-modem-form\">" +
      field("master-modem-brand", "Modem brand", person.modem_brand) +
      field("master-mac", "MAC address", person.mac_address) +
      field("master-serial", "Modem serial", person.modem_serial) +
      field("master-pin", "PIN LOC", person.pin_loc) +
      field("master-lat", "Latitude", person.latitude) +
      field("master-lng", "Longitude", person.longitude) +
      "<div class=\"field\"><label for=\"master-channel\">Preferred notification channel</label><select id=\"master-channel\">" +
      ["messenger", "email", "portal", "none"].map(function (item) {
        return "<option value=\"" + item + "\"" + (channel === item ? " selected" : "") + ">" + item + "</option>";
      }).join("") + "</select></div>" +
      "<button type=\"submit\" class=\"btn\">Save modem and location</button></form></section>";
  }

  function wireMasterModem(row) {
    var form = document.getElementById("master-modem-form");
    if (!form) return;
    form.onsubmit = function (event) {
      event.preventDefault();
      db.from("customers").update({
        modem_brand: document.getElementById("master-modem-brand").value.trim(),
        mac_address: document.getElementById("master-mac").value.trim(),
        modem_serial: document.getElementById("master-serial").value.trim(),
        pin_loc: document.getElementById("master-pin").value.trim(),
        latitude: document.getElementById("master-lat").value.trim() || null,
        longitude: document.getElementById("master-lng").value.trim() || null,
        preferred_notification_channel: document.getElementById("master-channel").value
      }).eq("id", row.id).then(function (result) {
        if (result.error) return flash(errText(result.error));
        flash("Modem, location, and notification saved.", true);
      });
    };
  }

  function masterPhotoSlots() {
    return [
      { id: "valid-id", label: "Valid ID" },
      { id: "landmark", label: "Landmark", upload: "landmark", storage: "landmark_picture", urlKey: "landmark_picture_url" },
      { id: "house", label: "House", upload: "house", storage: "house_picture", urlKey: "house_picture_url" },
      { id: "modem", label: "Modem Front", upload: "modem", storage: "modem_picture", urlKey: "modem_picture_front_url" },
      { id: "modem-back", label: "Modem Back / GUI", urlKey: "modem_picture_back_url" },
      { id: "nap", label: "LAP / NAP", upload: "nap", storage: "nap_picture", urlKey: "lap_nap_picture_url" },
      { id: "port", label: "Port", urlKey: "port_picture_url" },
      { id: "ack", label: "Acknowledgement Slip", urlKey: "acknowledgement_slip_url" }
    ];
  }

  function masterPhotoHtml(row) {
    return "<section class=\"master-info master-photo-gallery\"><h3>Subscriber Photos</h3>" +
      "<div class=\"photo-grid master-photo-grid\">" +
      masterPhotoSlots().map(function (slot) {
        var upload = slot.upload
          ? "<label class=\"btn secondary master-photo-upload\">Upload photo<input type=\"file\" accept=\"image/jpeg,image/png,image/webp\" data-photo-kind=\"" + slot.upload + "\" data-photo-customer=\"" + esc(row.id) + "\"></label>"
          : "";
        return "<article class=\"photo-card master-photo-card\" data-photo-slot=\"" + slot.id + "\">" +
          "<p class=\"field-label\">" + esc(slot.label) + "</p>" +
          "<div class=\"photo-box\" data-photo-box=\"" + slot.id + "\"><span class=\"muted photo-missing\">No photo</span></div>" +
          upload + "</article>";
      }).join("") +
      "</div></section>";
  }

  function wireMasterPhotos(row) {
    document.querySelectorAll("[data-photo-kind]").forEach(function (input) {
      input.onchange = function () {
        var file = input.files && input.files[0];
        if (!file) return;
        if (["image/jpeg", "image/png", "image/webp"].indexOf(file.type) === -1) return flash("Use a JPEG, PNG, or WebP photo.");
        if (file.size > 5242880) return flash("Photo must be 5 MB or smaller.");
        var kind = input.getAttribute("data-photo-kind");
        var ext = file.type === "image/png" ? "png" : (file.type === "image/webp" ? "webp" : "jpg");
        var path = "customers/" + row.id + "/" + kind + "-" + Date.now() + "." + ext;
        db.storage.from("subscriber-photos").upload(path, file, { contentType: file.type, upsert: false }).then(function (result) {
          if (result.error) return flash(errText(result.error));
          var patch = {};
          patch[kind === "nap" ? "nap_picture" : kind + "_picture"] = path;
          return db.from("customers").update(patch).eq("id", row.id);
        }).then(function (saved) {
          if (!saved) return;
          if (saved.error) return flash(errText(saved.error));
          flash("Photo saved.", true);
          row[kind === "nap" ? "nap_picture" : kind + "_picture"] = path;
          if (masterEditCustomer && masterEditCustomer.id === row.id) masterEditCustomer[kind === "nap" ? "nap_picture" : kind + "_picture"] = path;
          showMasterPhotos(masterEditCustomer && masterEditCustomer.id === row.id ? masterEditCustomer : row);
        });
      };
    });
  }

  function photoPlaceholderText(value) {
    if (isBrokenPhotoValue(value)) return "No photo";
    if (subscriberStoragePath(value)) return "Photo not available";
    return /^https?:\/\//i.test(String(value || "").trim()) ? "Photo not available" : "Photo needs Drive sync";
  }

  function paintMasterPhotoSlot(slotId, src, label, fallbackValue) {
    var box = document.querySelector("#master-detail [data-photo-box=\"" + slotId + "\"], [data-photo-box=\"" + slotId + "\"]");
    if (!box) return;
    if (!src) {
      box.innerHTML = "<span class=\"muted photo-missing\">" + esc(photoPlaceholderText(fallbackValue)) + "</span>";
      return;
    }
    box.innerHTML = "<button type=\"button\" class=\"master-photo-open\" data-photo-open=\"" + esc(src) + "\" data-photo-label=\"" + esc(label) + "\">" +
      "<img loading=\"lazy\" decoding=\"async\" referrerpolicy=\"no-referrer\" alt=\"" + esc(label) + "\" src=\"" + esc(src) + "\">" +
      "<span class=\"muted photo-missing\" hidden>" + esc(photoPlaceholderText(fallbackValue)) + "</span></button>";
    var img = box.querySelector("img");
    if (img) img.onerror = function () {
      img.hidden = true;
      var missing = img.nextElementSibling;
      if (missing) missing.hidden = false;
      var button = img.parentNode;
      if (button) button.removeAttribute("data-photo-open");
    };
    wireCustomerPhotos(document.getElementById("master-detail") || box.parentNode);
  }

  function signSubscriberPhoto(slot, path, fallbackValue, person) {
    db.storage.from("subscriber-photos").createSignedUrl(path, 3600).then(function (signed) {
      if (person && person.id && person.id !== masterDetailId) return;
      var src = signed && signed.data && signed.data.signedUrl ? signed.data.signedUrl : "";
      paintMasterPhotoSlot(slot.id, src, slot.label, fallbackValue);
    }).catch(function () {
      paintMasterPhotoSlot(slot.id, "", slot.label, fallbackValue);
    });
  }

  function showMasterPhotos(person) {
    if (!person) return;
    masterPhotoSlots().forEach(function (slot) {
      if (slot.id === "valid-id") {
        if (person.valid_id_path && db) {
          db.storage.from("valid-ids").createSignedUrl(person.valid_id_path, 3600).then(function (signed) {
            if (person.id && person.id !== masterDetailId) return;
            var src = signed && signed.data && signed.data.signedUrl ? signed.data.signedUrl : photoUrl(person.valid_id_drive_url);
            paintMasterPhotoSlot(slot.id, src, slot.label, person.valid_id_drive_url || person.valid_id_path);
          }).catch(function () {
            paintMasterPhotoSlot(slot.id, photoUrl(person.valid_id_drive_url), slot.label, person.valid_id_drive_url);
          });
          return;
        }
        paintMasterPhotoSlot(slot.id, photoUrl(person.valid_id_drive_url), slot.label, person.valid_id_drive_url);
        return;
      }
      var stored = slot.storage ? person[slot.storage] : "";
      var urlValue = slot.urlKey ? person[slot.urlKey] : "";
      var storedPath = subscriberStoragePath(stored) || (!isBrokenPhotoValue(stored) && stored && !/^https?:\/\//i.test(String(stored).trim()) && String(stored).indexOf("storage://") !== 0 ? String(stored).trim() : "");
      var urlPath = subscriberStoragePath(urlValue);
      if (storedPath && db) {
        db.storage.from("subscriber-photos").createSignedUrl(storedPath, 3600).then(function (signed) {
          if (person.id && person.id !== masterDetailId) return;
          var src = signed && signed.data && signed.data.signedUrl ? signed.data.signedUrl : "";
          if (src) return paintMasterPhotoSlot(slot.id, src, slot.label, urlValue || stored);
          if (urlPath) return signSubscriberPhoto(slot, urlPath, urlValue, person);
          paintMasterPhotoSlot(slot.id, photoUrl(urlValue), slot.label, urlValue || stored);
        }).catch(function () {
          if (urlPath) return signSubscriberPhoto(slot, urlPath, urlValue, person);
          paintMasterPhotoSlot(slot.id, photoUrl(urlValue), slot.label, urlValue);
        });
        return;
      }
      if (urlPath && db) {
        signSubscriberPhoto(slot, urlPath, urlValue, person);
        return;
      }
      paintMasterPhotoSlot(slot.id, photoUrl(urlValue), slot.label, urlValue);
    });
  }

  function loadMasterComms(row) {
    var box = document.getElementById("master-comms");
    if (!box) return;
    Promise.all([
      db.from("message_logs").select("created_at, channel, direction, message_type, status").eq("customer_id", row.id).order("created_at", { ascending: false }),
      db.from("invoices").select("id").eq("customer_id", row.id)
    ]).then(function (parts) {
      var logs = parts[0].error ? [] : (parts[0].data || []);
      var ids = (parts[1].data || []).map(function (item) { return item.id; });
      var sendJob = ids.length
        ? db.from("soa_sends").select("sent_at, bill_number, status, mode").in("invoice_id", ids).order("sent_at", { ascending: false })
        : Promise.resolve({ data: [] });
      return sendJob.then(function (sends) {
        if (row.id !== masterDetailId || !document.getElementById("master-comms")) return;
        var rows = logs.map(function (item) {
          return "<tr><td>" + esc(String(item.created_at || "").slice(0, 16).replace("T", " ")) + "</td><td>" + esc(item.channel || "") + "</td><td>" + esc(item.direction || "") + "</td><td>" + esc(item.message_type || item.status || "") + "</td></tr>";
        });
        (sends.data || []).forEach(function (item) {
          rows.push("<tr><td>" + esc(String(item.sent_at || "").slice(0, 16).replace("T", " ")) + "</td><td>messenger</td><td>outbound</td><td>" + esc((item.bill_number || "SOA") + " · " + (item.status || "")) + "</td></tr>");
        });
        document.getElementById("master-comms").innerHTML = "<h3>Communication History</h3>" +
          (parts[0].error ? "<p class=\"muted\">Message logs are not ready. Apply supabase/migrations/20261224a_milestone1_foundation.sql.</p>" : "") +
          (rows.length ? "<table class=\"mini\"><thead><tr><th>When</th><th>Channel</th><th>Direction</th><th>Detail</th></tr></thead><tbody>" + rows.join("") + "</tbody></table>" : "<p class=\"muted\">No communication history yet.</p>");
      });
    });
  }

  function loadMasterService(row) {
    Promise.all([
      db.from("support_tickets").select("created_at, subject, details, status").eq("customer_id", row.id).order("created_at", { ascending: false }),
      db.from("repair_tickets").select("created_at, title, description, status").eq("customer_id", row.id).order("created_at", { ascending: false }),
      db.from("ops_tickets").select("created_at, ticket_no, issue, status").eq("customer_id", row.id).order("created_at", { ascending: false })
    ]).then(function (parts) {
      if (row.id !== masterDetailId || !document.getElementById("master-service")) return;
      var rows = [];
      (parts[0].error ? [] : (parts[0].data || [])).forEach(function (item) {
        rows.push("<tr><td>" + esc(String(item.created_at || "").slice(0, 10)) + "</td><td>" + esc(item.subject || "Service note") + "</td><td>" + esc(item.status || "") + "</td></tr>");
      });
      (parts[1].data || []).forEach(function (item) {
        rows.push("<tr><td>" + esc(String(item.created_at || "").slice(0, 10)) + "</td><td>" + esc(item.title || "Repair") + "</td><td>" + esc(item.status || "") + "</td></tr>");
      });
      (parts[2].data || []).forEach(function (item) {
        rows.push("<tr><td>" + esc(String(item.created_at || "").slice(0, 10)) + "</td><td>" + esc(item.issue || item.ticket_no || "Ticket") + "</td><td>" + esc(item.status || "") + "</td></tr>");
      });
      document.getElementById("master-service").innerHTML = "<h3>Technical Service History</h3>" +
        (rows.length ? "<table class=\"mini\"><thead><tr><th>Date</th><th>Detail</th><th>Status</th></tr></thead><tbody>" + rows.join("") + "</tbody></table>" : "<p class=\"muted\">No service history yet.</p>") +
        "<form id=\"master-service-form\"><div class=\"field\"><label for=\"master-service-note\">Service note</label><textarea id=\"master-service-note\"></textarea></div><button class=\"btn\" type=\"submit\">Log service note</button></form>";
      var form = document.getElementById("master-service-form");
      if (form) form.onsubmit = function (event) {
        event.preventDefault();
        var note = document.getElementById("master-service-note").value.trim();
        if (!note) return flash("Write a service note first.");
        db.from("support_tickets").insert({ customer_id: row.id, subject: "Service note", details: note, created_by: sessionEmail }).then(function (result) {
          if (result.error) return flash(errText(result.error));
          flash("Service note saved.", true);
          loadMasterService(row);
        });
      };
    });
  }

  function masterInfoHtml(row, extra) {
    function shownDate(value) {
      return formatShortDate(value) || (value ? String(value) : "");
    }
    function pair(label, value) {
      var text = value == null || value === "" ? "—" : value;
      return "<div><span>" + esc(label) + "</span><strong>" + esc(text) + "</strong></div>";
    }
    function pairHtml(label, html) {
      return "<div><span>" + esc(label) + "</span><strong>" + (html || "—") + "</strong></div>";
    }
    function pinHtml(value) {
      var text = String(value || "").trim();
      if (!text) return "—";
      if (/^https?:\/\//i.test(text)) return "<a href=\"" + esc(text) + "\" target=\"_blank\" rel=\"noopener\">" + esc(text) + "</a>";
      return esc(text);
    }
    function block(title, inner) {
      return "<section class=\"master-profile-block master-info\"><h3>" + esc(title) + "</h3>" + inner + "</section>";
    }
    var person = Object.assign({}, row, extra || {});
    var facebook = person.facebook_name || person.fb_account || "";
    var monthly = person.monthly_bill != null && person.monthly_bill !== "" ? pesoBalanceText(person.monthly_bill) : "";
    var planBill = [person.plan_speed || person.plan, monthly].filter(Boolean).join(" · ");
    var balance = pesoBalanceText(person.total_balance) + (person.balance_status ? " · " + person.balance_status : "");
    var windowOpen = messengerWindowOpen(person.messenger_last_interaction_at);
    var link = messengerConnectLink(person.account_number);
    var messenger = (person.messenger || "—") + " · " + (windowOpen ? "Inside 24h" : "Outside 24h") +
      (link ? " <button type=\"button\" class=\"btn secondary\" data-copy-link=\"" + esc(link) + "\">Copy connect link</button>" : "");
    var wallet = person.wallet_credit == null || person.wallet_credit === "" ? "" : pesoBalanceText(person.wallet_credit);
    return "<div class=\"master-profile-grid\">" +
      block("Account & Status",
        pair("Account Status", person.account_status) +
        pair("Account Number", person.account_number) +
        pair("Plan & Monthly Bill", planBill) +
        pair("Agent / Referral", person.referral_account) +
        pair("PPPoE", person.pppoe)) +
      block("Balance & Payment Status",
        pairHtml("Payment Status", paymentStatusPill(person)) +
        pair("Total Balance", balance) +
        (wallet ? pair("Wallet Credit", wallet) : "") +
        pair("Current Due Date", shownDate(person.current_due_date)) +
        pair("Original Due Day", person.due_date_number) +
        pair("Reminder / Notes", person.reminder) +
        "<div class=\"master-promissory-actions\"><button type=\"button\" class=\"btn secondary\" data-open-modal=\"master-promissory-modal\">Add Promissory Note</button></div>") +
      block("Personal Information",
        pair("Full Name", person.name || ((person.first_name || "") + " " + (person.last_name || "")).trim()) +
        pair("Mobile", person.mobile) +
        pair("Other Number", person.contact_number) +
        pair("Email", person.email || person.email_address) +
        pairHtml("Messenger / Facebook", esc(facebook || "—") + "<br>" + messenger) +
        pair("Preferred Notification Channel", person.preferred_notification_channel)) +
      block("Location Information",
        pair("Address", person.address) +
        pair("Area", person.area) +
        pair("Landmark", person.landmark) +
        pairHtml("PIN LOC", pinHtml(person.pin_loc)) +
        pair("Latitude / Longitude", [person.latitude, person.longitude].filter(function (item) { return item != null && item !== ""; }).join(", "))) +
      block("Installation & Equipment Information",
        pair("Installation Date", shownDate(person.installation_date)) +
        pair("Modem Brand", person.modem_brand) +
        pair("MAC Address", person.mac_address) +
        pair("Modem Serial", person.modem_serial)) +
      block("Network Information",
        pair("LP", person.lp) +
        pair("NAP", person.nap) +
        pair("Port", person.port) +
        pair("PPPoE", person.pppoe)) +
      "</div>";
  }

  function masterEditFieldMap() {
    var map = {};
    SECTIONS.forEach(function (section) {
      section.fields.forEach(function (field) { map[field[0]] = field; });
    });
    return map;
  }

  function masterEditGroupHtml(title, keys, customer, extra) {
    var map = masterEditFieldMap();
    var fields = keys.map(function (key) { return map[key]; }).filter(Boolean);
    var body = title === "Plan & Billing" && keys.indexOf("plan") !== -1
      ? planSectionHtml(customer) + "<div class=\"grid two\">" + fields.filter(function (field) {
        return ["plan", "plan_type", "plan_speed", "price"].indexOf(field[0]) === -1;
      }).map(function (field) { return inputHtml(field, customer); }).join("") + "</div>"
      : "<div class=\"" + (title === "Photos" ? "photo-grid" : "grid two") + "\">" + fields.map(function (field) { return inputHtml(field, customer); }).join("") + "</div>";
    return "<section class=\"master-edit-group master-profile-block\"><h3>" + esc(title) + "</h3>" + body + (extra || "") + "</section>";
  }

  function masterEditHtml(customer, changes, changeError) {
    var idBits = "<div class=\"field\"><label for=\"f-valid_id_type\">Valid ID type</label>" +
      "<input id=\"f-valid_id_type\" data-key=\"valid_id_type\" data-type=\"text\" type=\"text\" value=\"" +
      esc(customer.valid_id_type || "") + "\"></div>";
    if (customer.valid_id_drive_url) {
      var driveId = (String(customer.valid_id_drive_url).match(/(?:\/d\/|[?&]id=)([A-Za-z0-9_-]{10,})/) || [])[1];
      idBits += driveId
        ? "<p><a href=\"" + esc(customer.valid_id_drive_url) + "\" target=\"_blank\" rel=\"noopener\"><img class=\"id-thumb\" src=\"https://drive.google.com/thumbnail?id=" + encodeURIComponent(driveId) + "&sz=w1000\" alt=\"Valid ID photo\" referrerpolicy=\"no-referrer\" style=\"max-width:100%;max-height:420px;border-radius:8px\"></a></p>"
        : "<p><a href=\"" + esc(customer.valid_id_drive_url) + "\" target=\"_blank\" rel=\"noopener\">Open in Google Drive</a></p>";
    }
    if (customer.valid_id_path) idBits += "<div id=\"valid-id-photo\"><p class=\"muted\">Loading photo…</p></div>";
    if (!customer.valid_id_path && !customer.valid_id_drive_url) idBits += "<p>No ID uploaded</p>";
    var locationExtra = "<p><button type=\"button\" class=\"btn secondary\" id=\"pick-map\">Pick on map</button></p><div id=\"customer-mini-map\" class=\"mini-map\"></div>";
    var networkExtra = "<div class=\"grid two\"><div class=\"field\"><label for=\"f-lp_id\">LP record</label><select id=\"f-lp_id\" data-key=\"lp_id\" data-type=\"text\"><option value=\"\">Not linked</option></select><span class=\"muted\">Text LP above is kept.</span></div>" +
      "<div class=\"field\"><label for=\"f-nap_id\">NAP record</label><select id=\"f-nap_id\" data-key=\"nap_id\" data-type=\"text\"><option value=\"\">Not linked</option></select><span class=\"muted\">Text NAP and port above are kept.</span></div></div>";
    return masterEditGroupHtml("Account & Status", ["account_number", "account_status"], customer) +
      masterEditGroupHtml("Personal Information", ["name", "first_name", "last_name", "middle_initial", "birth_date", "contact_number", "mobile", "facebook_name", "messenger", "email_address", "email"], customer, "<h3>Valid ID</h3>" + idBits) +
      masterEditGroupHtml("Location Information", ["address", "area", "landmark", "pin_loc", "sub_area", "latitude", "longitude", "service_location"], customer, locationExtra) +
      masterEditGroupHtml("Installation & Equipment", ["investor_id", "referred_by", "installed_by", "installation_status", "installation_date", "preferred_install_date", "installation_remarks", "referral_source", "referral_type", "referral_name", "privacy_consent", "modem_serial", "modem_brand", "modem_type", "mac_address", "description"], customer,
        "<div class=\"field\"><label for=\"f-preferred_notification_channel\">Preferred notification channel</label><select id=\"f-preferred_notification_channel\" data-key=\"preferred_notification_channel\" data-type=\"text\">" +
        ["messenger", "email", "portal", "none"].map(function (item) {
          return "<option value=\"" + item + "\"" + ((customer.preferred_notification_channel || "messenger") === item ? " selected" : "") + ">" + item + "</option>";
        }).join("") + "</select></div>" +
        "<div class=\"field\"><label for=\"f-referral_account\">Agent / Referral account</label><input id=\"f-referral_account\" data-key=\"referral_account\" data-type=\"text\" type=\"text\" value=\"" + esc(customer.referral_account || "") + "\"></div>") +
      masterEditGroupHtml("Network Information", ["lp", "nap", "port", "pppoe"], customer, networkExtra) +
      masterEditGroupHtml("Plan & Billing", ["plan", "plan_type", "plan_speed", "price", "plan_status", "due_date_number", "original_due_date", "monthly_bill", "current_bill", "total_payment", "total_balance", "balance_status", "current_month_year_bill", "prev_month_year_bill", "previous_month_balance", "previous_month_payment", "bill_generation", "current_due_date", "bill_trigger", "assigned_name", "assigned_email", "payment_collection_status", "collection_timestamp", "collection_date", "promissory_status", "promissory_clearance", "master_collection_timestamp", "gcash", "for_disconnection", "reminder", "payment_mode"], customer) +
      masterEditGroupHtml("Photos", ["landmark_picture_url", "modem_picture_front_url", "modem_picture_back_url", "lap_nap_picture_url", "port_picture_url", "house_picture_url", "acknowledgement_slip_url"], customer) +
      "<section class=\"master-edit-group master-profile-block\"><h3>Change history</h3>" +
      (changeError ? "<p class=\"muted\">" + esc(changeError) + "</p>" : changeHistoryHtml(changes || [])) +
      "</section>" +
      "<div class=\"actions\"><button type=\"button\" class=\"btn\" id=\"save-customer\">Save</button></div>";
  }

  function loadMasterEdit(row) {
    var panel = document.querySelector("[data-master-panel=\"edit\"]");
    if (!panel || !db) return;
    if (panel.getAttribute("data-loaded") === "1" && masterEditCustomer && masterEditCustomer.id === row.id) return;
    panel.innerHTML = "<p class=\"muted\">Loading editor…</p>";
    Promise.all([
      loadCore(),
      db.from("customers").select("*").eq("id", row.id).single(),
      db.from("customer_change_log").select("*").eq("customer_id", row.id).order("changed_at", { ascending: true })
    ]).then(function (parts) {
      if (row.id !== masterDetailId || !document.querySelector("[data-master-panel=\"edit\"]")) return;
      if (parts[1].error) {
        panel.innerHTML = "<p class=\"muted\">The editor could not be loaded. " + esc(errText(parts[1].error)) + "</p>";
        return;
      }
      masterEditCustomer = parts[1].data || row;
      state.customer = masterEditCustomer;
      state.changes = parts[2].error ? [] : (parts[2].data || []);
      state.changeError = parts[2].error ? errText(parts[2].error) : "";
      panel.innerHTML = masterEditHtml(masterEditCustomer, state.changes, state.changeError);
      panel.setAttribute("data-loaded", "1");
      var area = document.getElementById("f-area");
      if (area) area.addEventListener("input", function () {
        masterEditCustomer.area = area.value;
        var select = document.getElementById("f-investor_id");
        if (!select) return;
        var current = select.value;
        var holder = document.createElement("div");
        holder.innerHTML = inputHtml(["investor_id", "Investor", "investor"], masterEditCustomer);
        select.innerHTML = holder.querySelector("select").innerHTML;
        select.value = current;
        wirePppoe();
      });
      lastAutoPppoe = "";
      wirePppoe();
      wirePlan();
      var generatedPppoe = buildPppoe();
      var pppoeInput = document.getElementById("f-pppoe");
      if (pppoeInput && generatedPppoe && pppoeInput.value.trim().toUpperCase() === generatedPppoe) lastAutoPppoe = generatedPppoe;
      if (masterEditCustomer.valid_id_path) loadValidIdPhoto(masterEditCustomer.valid_id_path);
      initCustomerMiniMap();
      wireLpNap(masterEditCustomer);
      var messengerInput = document.getElementById("f-messenger");
      var messengerOpen = document.getElementById("messenger-open");
      if (messengerInput && messengerOpen) {
        messengerInput.addEventListener("input", function () {
          var link = messengerInput.value.trim();
          if (link.indexOf("http") === 0) {
            messengerOpen.href = link;
            messengerOpen.hidden = false;
          } else messengerOpen.hidden = true;
        });
      }
      var saveButton = document.getElementById("save-customer");
      if (saveButton) saveButton.onclick = function () {
        withBusy(saveButton, function (done) { saveCustomer(masterEditCustomer, false, done); });
      };
      wireDuplicateChecks(masterEditCustomer);
      wireCustomerPhotos(document.getElementById("master-detail"));
      resolveEditStoragePhotos(document.getElementById("master-detail"));
      wireMasterPhotos(row);
      showMasterPhotos(masterEditCustomer);
    }).catch(function (error) {
      panel.innerHTML = "<p class=\"muted\">The editor could not be loaded. " + esc(errText(error)) + "</p>";
    });
  }

  function masterNotesHtml(note) {
    var body = note ? "<p class=\"master-note\">" + esc(note) + "</p>" : "<p class=\"muted\">No notes</p>";
    return "<section class=\"master-info\"><h3>Notes</h3>" + body +
      entryPopup("master-note-modal", "Add note", "Append a note to this customer.",
        "<form id=\"master-note-form\"><div class=\"field\"><label for=\"master-note-text\">Note</label><textarea id=\"master-note-text\" placeholder=\"Add a note\"></textarea></div>" +
        "<button class=\"btn\" type=\"submit\">Add</button></form>") + "</section>";
  }

  function wireMasterNotes(row, note) {
    var form = document.getElementById("master-note-form");
    if (!form) return;
    form.onsubmit = function (event) {
      event.preventDefault();
      var text = document.getElementById("master-note-text").value.trim();
      if (!text) return flash("Write a note first.");
      var next = note ? note + "\n" + text : text;
      db.from("customers").update({ reminder: next }).eq("id", row.id).then(function (result) {
        if (result.error) return flash(errText(result.error));
        row.reminder = next;
        flash("Note saved.", true);
        loadMasterHistories(row);
      });
    };
  }

  function billDot(status) {
    var kind = status === "paid" ? "clear" : (status === "void" || status === "unknown" ? "off" : "due");
    return "<span class=\"status-dot is-" + kind + "\"></span> " + esc(status || "");
  }

  function billStatusKey(bill) {
    return String(bill && bill.status || "").toLowerCase();
  }

  function billTotalDue(bill, invoices, payments) {
    if (!bill) return 0;
    if (window.FiberBroSoa) {
      var newest = FiberBroSoa.newestOpenId(invoices || [bill], bill.customer_id);
      return FiberBroSoa.dueFor(bill, payments || [], newest);
    }
    var key = billStatusKey(bill);
    if (key === "void" || key === "paid") return 0;
    return Math.max(0, (Number(bill.amount) || 0) + (Number(bill.previous_balance) || 0));
  }

  function masterBillTable(invoices, customerId, payments) {
    var rows = invoices || [];
    var body = rows.map(function (bill) {
      var action = bill.id
        ? "<button type=\"button\" class=\"btn secondary\" data-master-soa=\"" + esc(bill.id) + "\" data-customer=\"" + esc(customerId || "") + "\">Open SOA</button>"
        : "";
      return "<tr><td>" + esc(formatPeriodLabel(bill.period) || "") + "</td><td>" + esc(bill.bill_number || "") + "</td><td>" + esc(pesoBalanceText(bill.amount)) + "</td><td>" + esc(pesoBalanceText(bill.previous_balance || 0)) + "</td><td>" + esc(pesoBalanceText(billTotalDue(bill, rows, payments))) + "</td><td>" + esc(formatShortDate(bill.due_date) || bill.due_date || "") + "</td><td>" + billDot(bill.status) + "</td><td>" + action + "</td></tr>";
    }).join("");
    return "<section class=\"master-info\" id=\"master-bills\"><h3>Billing History (Generated Bills)</h3>" +
      (body ? "<table class=\"mini\"><thead><tr><th>Period</th><th>Bill number</th><th>Amount</th><th>Old balance</th><th>Total due</th><th>Due date</th><th>Status</th><th></th></tr></thead><tbody>" + body + "</tbody></table>" : "<p class=\"muted\">No bills yet.</p>") +
      "</section>";
  }

  function promissoryStatusBadge(status) {
    var key = String(status || "").toLowerCase();
    var label = key ? key.charAt(0).toUpperCase() + key.slice(1) : "—";
    return "<span class=\"promissory-status is-" + esc(key || "unknown") + "\">" + esc(label) + "</span>";
  }

  function masterPayTable(entries, receipts) {
    var byPayment = {};
    var byInvoice = {};
    (receipts || []).forEach(function (doc) {
      if (doc.payment_id) byPayment[doc.payment_id] = doc;
      if (doc.invoice_id && !byInvoice[doc.invoice_id]) byInvoice[doc.invoice_id] = doc;
    });
    var used = {};
    var rows = (entries || []).map(function (entry) {
      var promissory = entry.entry_kind === "promissory";
      var doc = !promissory ? (byPayment[entry.entry_id] || (entry.invoice_id ? byInvoice[entry.invoice_id] : null)) : null;
      if (doc && doc.id) used[doc.id] = true;
      return {
        kind: promissory ? "promissory" : "payment",
        id: entry.entry_id || "",
        at: entry.event_at || entry.event_date || "",
        date: entry.event_date || entry.event_at || "",
        amount: entry.amount,
        method: entry.method || "",
        ref: entry.reference_no || "",
        status: promissory ? (entry.promissory_status || "") : (entry.payment_status || ""),
        reversed: !!entry.reversed_at,
        promised: entry.promised_date || "",
        level: entry.promissory_level || "",
        period: entry.bill_period || "",
        notes: entry.notes || "",
        receiptNo: doc ? doc.receipt_no : "",
        receiptId: doc && !doc.voided ? doc.id : "",
        voided: !!(doc && doc.voided)
      };
    });
    (receipts || []).forEach(function (doc) {
      if (used[doc.id]) return;
      rows.push({
        kind: "receipt",
        id: "",
        at: doc.created_at || "",
        date: doc.created_at || "",
        amount: doc.amount,
        method: "",
        ref: doc.reference_no || "",
        status: doc.voided ? "void" : "receipt",
        reversed: false,
        promised: "",
        level: "",
        period: "",
        notes: "",
        receiptNo: doc.receipt_no || "",
        receiptId: doc.voided ? "" : doc.id,
        voided: !!doc.voided
      });
    });
    rows.sort(function (a, b) {
      var when = String(a.at).localeCompare(String(b.at));
      if (when) return when;
      return String(a.id).localeCompare(String(b.id));
    });
    var body = rows.map(function (item) {
      var promissory = item.kind === "promissory";
      var methodRef = promissory ? "Promissory Note" : [item.method, item.ref].filter(Boolean).join(" / ");
      var receipt = item.receiptNo ? (item.receiptNo + (item.voided ? " · VOID" : "")) : "—";
      var actions = "";
      if (item.receiptId) {
        actions += "<button type=\"button\" class=\"btn secondary\" data-master-receipt=\"" + esc(item.receiptId) + "\">Open</button> <button type=\"button\" class=\"btn secondary\" data-master-receipt-dl=\"" + esc(item.receiptId) + "\">Download</button>";
      }
      if (!promissory && item.kind === "payment" && item.status === "confirmed" && !item.reversed && item.id) {
        actions += (actions ? " " : "") + "<button type=\"button\" class=\"btn secondary\" data-master-reverse=\"" + esc(item.id) + "\">Reverse Payment</button>";
      }
      var typeCell = promissory ? "<span class=\"promissory-badge\">Promissory Note</span>" : esc(item.kind === "receipt" ? "Receipt" : "Payment");
      var statusCell = promissory
        ? promissoryStatusBadge(item.status)
        : (esc(item.status || "") + (item.reversed ? " <span class=\"verify-badge is-bad\">REVERSED</span>" : ""));
      return "<tr class=\"" + (promissory ? "is-promissory" : "") + "\">" +
        "<td>" + esc(formatShortDate(item.date) || formatShortDate(item.at) || "") + "</td>" +
        "<td>" + typeCell + "</td>" +
        "<td>" + (promissory ? "—" : esc(pesoBalanceText(item.amount))) + "</td>" +
        "<td>" + esc(methodRef || "—") + "</td>" +
        "<td>" + esc(promissory ? (formatShortDate(item.promised) || "—") : "—") + "</td>" +
        "<td>" + esc(promissory ? (item.level || "—") : "—") + "</td>" +
        "<td>" + statusCell + "</td>" +
        "<td>" + esc(formatPeriodLabel(item.period) || "—") + "</td>" +
        "<td class=\"master-pay-notes\">" + esc(item.notes || "—") + "</td>" +
        "<td>" + esc(promissory ? "—" : receipt) + "</td>" +
        "<td>" + (actions || "") + "</td></tr>";
    }).join("");
    return "<section class=\"master-info\" id=\"master-pays\"><h3>Payment &amp; Promissory History</h3>" +
      (body ? "<table class=\"mini\"><thead><tr><th>Date</th><th>Type</th><th>Amount</th><th>Method / Reference</th><th>Promised Date</th><th>Level</th><th>Status</th><th>Bill Period</th><th>Notes</th><th>Receipt #</th><th></th></tr></thead><tbody>" + body + "</tbody></table>" : "<p class=\"muted\">No payments or promissory notes yet.</p>") +
      "</section>";
  }

  function wireMasterBillActions(row) {
    var root = document.getElementById("master-detail") || app;
    root.querySelectorAll("[data-master-soa]").forEach(function (button) {
      button.onclick = function (event) {
        event.stopPropagation();
        downloadSoa(button.getAttribute("data-customer") || row.id, button.getAttribute("data-master-soa"));
      };
    });
  }

  function wireMasterReceiptActions() {
    var root = document.getElementById("master-detail") || app;
    root.querySelectorAll("[data-master-receipt]").forEach(function (button) {
      button.onclick = function (event) {
        event.stopPropagation();
        openSavedReceipt(button.getAttribute("data-master-receipt"), false);
      };
    });
    root.querySelectorAll("[data-master-receipt-dl]").forEach(function (button) {
      button.onclick = function (event) {
        event.stopPropagation();
        openSavedReceipt(button.getAttribute("data-master-receipt-dl"), true);
      };
    });
    root.querySelectorAll("[data-master-reverse]").forEach(function (button) {
      button.onclick = function (event) {
        event.stopPropagation();
        var reason = window.prompt("Enter the reversal reason. The payment stays on record.");
        if (reason == null) return;
        reason = String(reason).trim();
        if (reason.length < 3) return flash("Enter a reversal reason.");
        db.rpc("admin_reverse_payment", { p_payment_id: button.getAttribute("data-master-reverse"), p_reason: reason }).then(function (result) {
          if (result.error) return flash(errText(result.error));
          flash("Payment reversed. The original row was kept.", true);
          masterPayMap = null;
          var current = null;
          (state.customers || []).forEach(function (item) {
            if (item.id === masterDetailId) current = item;
          });
          if (current) loadMasterHistories(current);
        });
      };
    });
  }

  function wireMasterPromissory(row) {
    var form = document.getElementById("master-promissory-form");
    var invoiceSelect = document.getElementById("master-promissory-invoice");
    if (!form || !row || !db) return;
    if (invoiceSelect && invoiceSelect.getAttribute("data-loaded") !== "1") {
      invoiceSelect.setAttribute("data-loaded", "1");
      db.from("invoices").select("id, period, bill_number, amount, previous_balance, status, due_date").eq("customer_id", row.id).in("status", ["unpaid", "pending"]).order("due_date", { ascending: true }).order("period", { ascending: true }).then(function (result) {
        if (!invoiceSelect) return;
        var options = "<option value=\"\">Oldest open invoice</option>";
        (result.data || []).forEach(function (bill) {
          var due = Number(bill.amount || 0) + Number(bill.previous_balance || 0);
          options += "<option value=\"" + esc(bill.id) + "\">" + esc(bill.bill_number || formatPeriodLabel(bill.period) || "Invoice") + " · " + esc(money(due)) + "</option>";
        });
        invoiceSelect.innerHTML = options;
      });
    }
    form.onsubmit = function (event) {
      event.preventDefault();
      var promised = document.getElementById("master-promissory-date");
      var notes = document.getElementById("master-promissory-notes");
      var invoice = document.getElementById("master-promissory-invoice");
      var promisedDate = promised ? String(promised.value || "").trim() : "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(promisedDate)) return flash("Enter a promised date.");
      db.rpc("admin_add_promissory_note", {
        p_customer_id: row.id,
        p_promised_date: promisedDate,
        p_notes: notes && notes.value.trim() ? notes.value.trim() : null,
        p_invoice_id: invoice && invoice.value ? invoice.value : null
      }).then(function (result) {
        if (result.error) return flash(errText(result.error));
        flash("Promissory note saved. Current due date moved to the promised date.", true);
        row.current_due_date = promisedDate;
        rosterPromise = null;
        loadRoster().then(function () {
          (state.customers || []).forEach(function (item) {
            if (item.id === row.id) {
              row.current_due_date = item.current_due_date;
              row.due_date_number = item.due_date_number;
            }
          });
          var mode = route().name === "disconnected" ? "disconnected" : "customers";
          renderMasterlist(mode);
        }).catch(function () {
          loadMasterHistories(row);
        });
      });
    };
  }

  function inputHtml(field, customer) {
    var key = field[0];
    var label = field[1];
    var type = field[2];
    var value = customer[key];
    if (key === "email_address" && !value && customer.email) value = customer.email;
    var id = "f-" + key;
    if (key === "account_number" && !customer.id) {
      return "<div class=\"field\"><label for=\"" + id + "\">Account Number</label><input id=\"" + id + "\" data-key=\"account_number\" data-type=\"text\" type=\"text\" placeholder=\"Auto (next number)\" value=\"\"><p class=\"dup-banner is-error\" id=\"dup-account-error\" hidden></p></div>";
    }
    if (key === "account_number") {
      return "<div class=\"field\"><label for=\"" + id + "\">Account Number</label><input id=\"" + id + "\" data-key=\"account_number\" data-type=\"text\" type=\"text\" value=\"" + esc(value || "") + "\"><p class=\"dup-banner is-error\" id=\"dup-account-error\" hidden></p></div>";
    }
    if (key === "name") {
      return "<div class=\"field\"><label for=\"" + id + "\">Name</label><input id=\"" + id + "\" data-key=\"name\" data-type=\"text\" type=\"text\" value=\"" + esc(value || "") + "\"><div class=\"dup-banner is-warn\" id=\"dup-name-warn\" hidden></div></div>";
    }
    if (key === "mobile" || key === "contact_number") {
      return "<div class=\"field\"><label for=\"" + id + "\">" + esc(label) + "</label><input id=\"" + id + "\" data-key=\"" + key + "\" data-type=\"text\" type=\"text\" value=\"" + esc(value || "") + "\">" +
        (key === "mobile" ? "<p class=\"dup-banner is-phone\" id=\"dup-phone-note\" hidden></p>" : "") + "</div>";
    }
    if (type === "account_status") {
      var statuses = ["Inquiry", "In Progress", "Encoded", "Active", "Newly Installed", "Reconnected", "FREE"];
      if (value && statuses.indexOf(value) < 0) statuses.push(value);
      return "<div class=\"field\"><label for=\"" + id + "\">" + esc(label) + "</label><select id=\"" + id + "\" data-key=\"" + key + "\" data-type=\"text\">" +
        statuses.map(function (item) {
          return "<option" + (item === value ? " selected" : "") + ">" + esc(item) + "</option>";
        }).join("") + "</select><span class=\"muted\">Newly Installed, Reconnected, and FREE stay when you save. Other labels follow the stage.</span></div>";
    }
    if (type === "location") {
      var places = ["", "Payatas", "Maligaya", "Pampanga"];
      return "<div class=\"field\"><label for=\"" + id + "\">" + esc(label) + "</label><select id=\"" + id + "\" data-key=\"" + key + "\" data-type=\"text\">" +
        places.map(function (item) {
          return "<option value=\"" + esc(item) + "\"" + (item === (value || "") ? " selected" : "") + ">" + esc(item || "Not set") + "</option>";
        }).join("") + "</select></div>";
    }
    if (type === "bool") {
      return "<div class=\"field check\"><input id=\"" + id + "\" data-key=\"" + key + "\" data-type=\"bool\" type=\"checkbox\"" + (value ? " checked" : "") + "><label for=\"" + id + "\">" + esc(label) + "</label></div>";
    }
    if (type === "investor") {
      var options = "<option value=\"\">Select an investor</option>";
      var list = sortedInvestors(customer.area, value);
      var sawMatchHeader = false;
      var sawOtherHeader = false;
      var needle = (customer.area || "").trim().toLowerCase();
      list.forEach(function (inv) {
        var match = needle && (inv.areas || []).some(function (item) {
          return String(item).trim().toLowerCase() === needle;
        });
        if (match && inv.active && !sawMatchHeader) {
          options += "<optgroup label=\"Matching area\">";
          sawMatchHeader = true;
        }
        if ((!match || !inv.active) && sawMatchHeader && !sawOtherHeader) {
          options += "</optgroup><optgroup label=\"Other investors\">";
          sawOtherHeader = true;
        }
        var suffix = inv.active ? "" : " (inactive)";
        options += "<option value=\"" + inv.id + "\"" + (inv.id === value ? " selected" : "") + ">" + esc(investorLabel(inv) + suffix) + "</option>";
      });
      if (sawMatchHeader || sawOtherHeader) options += "</optgroup>";
      return "<div class=\"field\"><label for=\"" + id + "\">" + esc(label) + "</label><select id=\"" + id + "\" data-key=\"" + key + "\" data-type=\"investor\">" + options + "</select><span class=\"muted\">Matching area is listed first. Any active investor can be chosen.</span></div>";
    }
    if (key === "facebook_name") {
      var inbox = customer.messenger && String(customer.messenger).trim().indexOf("http") === 0 ? String(customer.messenger).trim() : "";
      return "<div class=\"field\"><label for=\"" + id + "\">" + esc(label) + "</label>" +
        "<div class=\"name-with-action\">" +
        "<input id=\"" + id + "\" data-key=\"facebook_name\" data-type=\"text\" type=\"text\" value=\"" + esc(value || "") + "\">" +
        "<a id=\"messenger-open\" class=\"btn secondary messenger-open\" href=\"" + esc(inbox || "#") + "\" target=\"_blank\" rel=\"noopener\"" + (inbox ? "" : " hidden") + ">Open Messenger inbox</a>" +
        "</div></div>";
    }
    if (type === "url") return photoCard(field, customer);
    var control = "";
    if (type === "textarea") {
      control = "<textarea id=\"" + id + "\" data-key=\"" + key + "\" data-type=\"text\">" + esc(value || "") + "</textarea>";
    } else if (type === "datetime") {
      control = "<input id=\"" + id + "\" data-key=\"" + key + "\" data-type=\"datetime\" type=\"datetime-local\" value=\"" + esc(toLocalInput(value)) + "\">";
    } else if (type === "date") {
      control = "<input id=\"" + id + "\" data-key=\"" + key + "\" data-type=\"date\" type=\"date\" value=\"" + esc(value ? String(value).slice(0, 10) : "") + "\">";
    } else if (type === "money" || type === "int" || type === "float") {
      control = "<input id=\"" + id + "\" data-key=\"" + key + "\" data-type=\"" + type + "\" type=\"number\" step=\"" + (type === "float" ? "any" : (type === "int" ? "1" : "0.01")) + "\" value=\"" + esc(value == null ? "" : value) + "\">";
    } else {
      var htmlType = type === "email" || type === "url" ? type : "text";
      control = "<input id=\"" + id + "\" data-key=\"" + key + "\" data-type=\"text\" type=\"" + htmlType + "\" value=\"" + esc(value || "") + "\">";
    }
    var hint = key === "pppoe" ? "<span class=\"muted\">Auto-filled from investor code and name. You can edit it.</span>" : "";
    return "<div class=\"field\"><label for=\"" + id + "\">" + esc(label) + "</label>" + control + hint + "</div>";
  }

  function isBrokenPhotoValue(value) {
    if (value == null) return true;
    var text = String(value).trim();
    if (!text) return true;
    if (text === "[object Object]") return true;
    if (text.indexOf("Unable to load image data") !== -1) return true;
    return false;
  }

  function drivePhotoId(value) {
    var text = String(value || "");
    var match = text.match(/\/d\/([A-Za-z0-9_-]{10,})/) || text.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
    return match ? match[1] : "";
  }

  function subscriberStoragePath(value) {
    var text = String(value || "").trim();
    var prefix = "storage://subscriber-photos/";
    if (text.indexOf(prefix) !== 0) return "";
    return text.slice(prefix.length);
  }

  function photoUrl(value) {
    if (isBrokenPhotoValue(value)) return "";
    if (subscriberStoragePath(value)) return "";
    var text = String(value).trim();
    var driveId = drivePhotoId(text);
    if (driveId && /drive\.google\.com/i.test(text)) {
      return "https://drive.google.com/thumbnail?id=" + encodeURIComponent(driveId) + "&sz=w1000";
    }
    if (/^https?:\/\//i.test(text)) return text;
    return "https://www.appsheet.com/image/getimageurl?appName=TASTechV2-860272370&tableName=Resolved%20Ticket&fileName=" + encodeURIComponent(text);
  }

  function photoCard(field, customer) {
    var key = field[0];
    var label = field[1];
    var raw = customer[key] == null ? "" : String(customer[key]);
    var storagePath = subscriberStoragePath(raw);
    var src = photoUrl(raw);
    var id = "f-" + key;
    var missing = photoPlaceholderText(raw);
    var box = storagePath
      ? "<div class=\"photo-box\" data-storage-photo=\"" + esc(storagePath) + "\" data-photo-label=\"" + esc(label) + "\"><span class=\"muted\">Loading photo…</span></div>"
      : src
      ? "<button type=\"button\" class=\"photo-box\" data-photo-open=\"" + esc(src) + "\" data-photo-label=\"" + esc(label) + "\">" +
        "<img loading=\"lazy\" decoding=\"async\" referrerpolicy=\"no-referrer\" alt=\"" + esc(label) + "\" src=\"" + esc(src) + "\" onerror=\"this.hidden=true;var n=this.nextElementSibling;if(n)n.hidden=false;this.parentNode.removeAttribute('data-photo-open')\">" +
        "<span class=\"muted photo-missing\" hidden>" + esc(missing) + "</span></button>"
      : "<div class=\"photo-box\"><span class=\"muted\">" + esc(isBrokenPhotoValue(raw) ? "No photo" : missing) + "</span></div>";
    return "<article class=\"photo-card\"><p class=\"field-label\">" + esc(label) + "</p>" + box +
      "<button type=\"button\" class=\"btn secondary photo-edit\">Edit link</button>" +
      "<div class=\"photo-link\" hidden><input id=\"" + id + "\" data-key=\"" + key + "\" data-type=\"text\" type=\"text\" value=\"" + esc(isBrokenPhotoValue(raw) ? "" : raw) + "\"></div></article>";
  }

  function formRoot() {
    return (masterDetailId && document.getElementById("master-detail")) || app;
  }

  function resolveEditStoragePhotos(root) {
    var scope = root || formRoot();
    if (!scope || !scope.querySelectorAll || !db) return;
    scope.querySelectorAll("[data-storage-photo]").forEach(function (box) {
      var path = box.getAttribute("data-storage-photo") || "";
      var label = box.getAttribute("data-photo-label") || "";
      if (!path) return;
      db.storage.from("subscriber-photos").createSignedUrl(path, 3600).then(function (signed) {
        if (!box.parentNode) return;
        var src = signed && signed.data && signed.data.signedUrl ? signed.data.signedUrl : "";
        if (!src) {
          box.innerHTML = "<span class=\"muted\">Photo not available</span>";
          return;
        }
        box.outerHTML = "<button type=\"button\" class=\"photo-box\" data-photo-open=\"" + esc(src) + "\" data-photo-label=\"" + esc(label) + "\">" +
          "<img loading=\"lazy\" decoding=\"async\" referrerpolicy=\"no-referrer\" alt=\"" + esc(label) + "\" src=\"" + esc(src) + "\">" +
          "<span class=\"muted photo-missing\" hidden>Photo not available</span></button>";
        wireCustomerPhotos(scope);
      }).catch(function () {
        if (box.parentNode) box.innerHTML = "<span class=\"muted\">Photo not available</span>";
      });
    });
  }

  function wireCustomerPhotos(root) {
    var scope = root || formRoot();
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll(".photo-edit").forEach(function (button) {
      button.onclick = function () {
        var link = button.parentNode.querySelector(".photo-link");
        if (link) link.hidden = !link.hidden;
      };
    });
    scope.querySelectorAll("[data-photo-open]").forEach(function (button) {
      button.onclick = function () {
        var missing = button.querySelector(".photo-missing");
        if (missing && !missing.hidden) return;
        openPhoto(button.getAttribute("data-photo-open"), button.getAttribute("data-photo-label") || "");
      };
    });
  }

  function openPhoto(src, title) {
    if (!src) return;
    var light = document.getElementById("photo-lightbox");
    if (!light) {
      light = document.createElement("div");
      light.id = "photo-lightbox";
      light.className = "photo-lightbox";
      light.hidden = true;
      light.innerHTML = "<button type=\"button\" class=\"photo-lightbox-close\" aria-label=\"Close\">×</button><p class=\"photo-lightbox-title\"></p><img alt=\"\" referrerpolicy=\"no-referrer\"><a target=\"_blank\" rel=\"noopener\">Open original</a>";
      document.body.appendChild(light);
      light.addEventListener("click", function (event) {
        if (event.target.closest("a")) return;
        light.hidden = true;
      });
      var closePhoto = light.querySelector(".photo-lightbox-close");
      if (closePhoto) closePhoto.onclick = function (event) {
        event.stopPropagation();
        light.hidden = true;
      };
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") light.hidden = true;
      });
    }
    var img = light.querySelector("img");
    var link = light.querySelector("a");
    var caption = light.querySelector(".photo-lightbox-title");
    img.src = src;
    img.alt = title || "";
    link.href = src;
    if (caption) caption.textContent = title || "";
    light.hidden = false;
  }

  function toLocalInput(value) {
    if (!value) return "";
    var date = new Date(value);
    if (isNaN(date.getTime())) return "";
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + "T" + pad(date.getHours()) + ":" + pad(date.getMinutes());
  }

  function readForm(root) {
    var payload = {};
    var scope = root || formRoot();
    if (!scope || !scope.querySelectorAll) return payload;
    scope.querySelectorAll("[data-key]").forEach(function (el) {
      var key = el.getAttribute("data-key");
      var type = el.getAttribute("data-type");
      if (type === "bool") {
        payload[key] = el.checked;
        return;
      }
      var raw = el.value.trim();
      if (!raw) {
        payload[key] = null;
        return;
      }
      if (type === "money" || type === "int" || type === "float") payload[key] = Number(raw);
      else if (type === "datetime") payload[key] = new Date(raw).toISOString();
      else payload[key] = raw;
    });
    return payload;
  }

  function pesoAmount(value) {
    if (value == null || value === "") return "";
    var num = Number(value);
    if (isNaN(num)) return String(value);
    return num.toLocaleString("en-PH", { maximumFractionDigits: 2 });
  }

  function typeClass(planType) {
    var known = { Basic: "basic", Plus: "plus", Max: "max" };
    return known[planType] || "other";
  }

  function typeFromPlan(plan) {
    var speed = speedFromPlan(plan);
    if (speed.indexOf("75") === 0) return "Basic";
    if (speed.indexOf("150") === 0) return "Plus";
    if (speed.indexOf("200") === 0) return "Max";
    for (var i = 0; i < FIBER_PLANS.length; i++) {
      if (FIBER_PLANS[i].value === plan) return FIBER_PLANS[i].type;
    }
    return "";
  }

  function speedFromPlan(plan) {
    var match = String(plan || "").match(/^\s*(\d+)\s*[–-]\s*(\d+)\s*Mbps/i);
    if (!match) return "";
    return match[1] + "–" + match[2] + " Mbps";
  }

  function priceFromPlan(plan) {
    var match = String(plan || "").match(/₱\s*([\d,]+(?:\.\d+)?)/);
    if (!match) return "";
    var num = Number(match[1].replace(/,/g, ""));
    return isNaN(num) ? "" : num;
  }

  function planSummaryHtml(planValue, speed, price, planType) {
    var match = null;
    for (var i = 0; i < FIBER_PLANS.length; i++) {
      if (FIBER_PLANS[i].value === planValue) match = FIBER_PLANS[i];
    }
    var badge = speed || speedFromPlan(planValue) || (match ? match.speed : "") || "No plan";
    var amount = price === "" || price == null ? priceFromPlan(planValue) : price;
    if (amount === "" || amount == null) amount = match ? match.price : "";
    var priceText = amount === "" || amount == null ? "—" : ("₱" + pesoAmount(amount) + " / month");
    var chip = planType
      ? "<span class=\"status-chip status-" + typeClass(planType) + "\">" + esc(planType) + "</span>"
      : "<span class=\"status-chip status-blank\">No type</span>";
    return "<div class=\"plan-summary-row\"><span class=\"plan-pill\">" + esc(badge) + "</span>" +
      "<strong class=\"plan-price\">" + esc(priceText) + "</strong>" + chip + "</div>" +
      "<p class=\"muted plan-install\">One-time installation: ₱1,000</p>";
  }

  function planBySpeed(speed) {
    for (var i = 0; i < FIBER_PLANS.length; i++) {
      if (FIBER_PLANS[i].speed === speed) return FIBER_PLANS[i];
    }
    return null;
  }

  function planSectionHtml(customer) {
    var saved = customer.plan || "";
    var speed = customer.plan_speed || speedFromPlan(saved);
    var mapped = planBySpeed(speed);
    var price = customer.price == null || customer.price === ""
      ? (mapped ? mapped.price : priceFromPlan(saved))
      : customer.price;
    var planType = customer.plan_type || (mapped ? mapped.type : typeFromPlan(saved));
    var knownSpeed = false;
    var speedOptions = "<option value=\"\"></option>";
    FIBER_PLANS.forEach(function (item) {
      if (speed === item.speed) knownSpeed = true;
      speedOptions += "<option value=\"" + esc(item.speed) + "\"" + (speed === item.speed ? " selected" : "") + ">" + esc(item.speed) + "</option>";
    });
    if (speed && !knownSpeed) speedOptions += "<option value=\"" + esc(speed) + "\" selected>" + esc(speed) + "</option>";
    var inquiryLine = saved ? "<p class=\"muted plan-inquiry\">From inquiry: " + esc(saved) + "</p>" : "";
    return "<div class=\"plan-summary\" id=\"plan-summary\" data-inquiry=\"" + esc(saved) + "\">" +
      planSummaryHtml(saved, speed, price, planType) + "</div>" + inquiryLine +
      "<div class=\"grid two\">" +
      "<div class=\"field\"><label for=\"f-plan_speed\">Plan Speed</label><select id=\"f-plan_speed\" data-key=\"plan_speed\" data-type=\"text\">" + speedOptions + "</select></div>" +
      "<div class=\"field\"><span class=\"field-label\">Price</span><p class=\"plan-readonly\" id=\"plan-price-display\">" + esc(price === "" || price == null ? "—" : ("₱" + pesoAmount(price))) + "</p>" +
      "<input type=\"hidden\" id=\"f-price\" data-key=\"price\" data-type=\"money\" value=\"" + esc(price) + "\"></div>" +
      "<div class=\"field\"><span class=\"field-label\">Plan Type</span><p class=\"plan-readonly\" id=\"plan-type-display\">" + esc(planType || "—") + "</p>" +
      "<input type=\"hidden\" id=\"f-plan_type\" data-key=\"plan_type\" data-type=\"text\" value=\"" + esc(planType) + "\"></div>" +
      "</div>";
  }

  function refreshPlanSummary() {
    var summary = document.getElementById("plan-summary");
    var speed = document.getElementById("f-plan_speed");
    var price = document.getElementById("f-price");
    var planType = document.getElementById("f-plan_type");
    var priceText = document.getElementById("plan-price-display");
    var typeText = document.getElementById("plan-type-display");
    var speedVal = speed ? speed.value : "";
    var priceVal = price ? price.value : "";
    var typeVal = planType ? planType.value : "";
    if (summary) {
      summary.innerHTML = planSummaryHtml(summary.getAttribute("data-inquiry") || "", speedVal, priceVal, typeVal);
    }
    if (priceText) priceText.textContent = priceVal === "" ? "—" : ("₱" + pesoAmount(priceVal));
    if (typeText) typeText.textContent = typeVal || "—";
  }

  function wirePlan() {
    var speed = document.getElementById("f-plan_speed");
    var price = document.getElementById("f-price");
    var planType = document.getElementById("f-plan_type");
    if (!speed) return;
    speed.onchange = function () {
      var chosen = planBySpeed(speed.value);
      if (chosen) {
        if (price) price.value = String(chosen.price);
        if (planType) planType.value = chosen.type;
      }
      refreshPlanSummary();
    };
  }

  function formCard(title, body) {
    return "<section class=\"panel section-card\">" +
      "<button type=\"button\" class=\"section-toggle\" aria-expanded=\"true\">" +
      "<span>" + esc(title) + "</span><span class=\"chevron\" aria-hidden=\"true\"></span></button>" +
      "<div class=\"section-body\"><div class=\"section-body-inner\">" + body + "</div></div></section>";
  }

  function customerWorkflowStep(customer, ticket) {
    if (customer.stage === "active") return 7;
    var legit = !!(customer.intake_validated_at) || customer.stage !== "inquiry" || !!customer.investor_id;
    if (!legit) return 1;
    if (!customer.investor_id) return 2;
    var encoded = !!(customer.mikrotik_encoded_at) || customer.stage === "encoded";
    if (!encoded) return 3;
    if (!ticket) return 4;
    if (customer.installation_status !== "Done") return 5;
    return 6;
  }

  function copyPlain(id) {
    var el = document.getElementById(id);
    var text = el ? (el.textContent || "") : "";
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { flash("Copied.", true); }, function () { flash("Could not copy."); });
      return;
    }
    flash("Could not copy.");
  }

  function stepWhen(at, who) {
    var when = at ? new Date(at).toLocaleString() : "";
    return [who || "", when].filter(Boolean).join(" · ");
  }
  function customerStepCard(customer) {
    if (isArchived(customer)) {
      return "<section class=\"panel\"><h2>Archived</h2><p class=\"muted\">This account is archived and is left out of customer lists.</p></section>";
    }
    var ticket = state.installTicket || {};
    var step = customerWorkflowStep(customer, state.installTicket);
    var tech = (state.techStaff || []).filter(function (row) { return row.id === ticket.assigned_to; })[0] || {};
    var activeEvent = (state.events || []).filter(function (event) { return event.stage === "active"; })[0] || {};
    var steps = [
      { title: "Validate", line: "Check if this inquiry is a real applicant, then tap Legit.", meta: stepWhen(customer.intake_validated_at, customer.intake_validated_by), block: "Mark the inquiry as legit first." },
      { title: "Assign investor", line: "Pick the investor who owns this account, then Save.", meta: investorName(customer.investor_id) || "", block: "Assign an investor first." },
      { title: "Encode in MikroTik", line: "Copy the username and password into MikroTik, then tap Encoded.", meta: stepWhen(customer.mikrotik_encoded_at, customer.mikrotik_encoded_by), block: "Encode in MikroTik first." },
      { title: "Installation ticket", line: "Open an installation ticket. A technician will claim it.", meta: ticket.ticket_no ? (ticket.ticket_no + (ticket.created_at ? " · " + new Date(ticket.created_at).toLocaleString() : "")) : "", block: "Create the installation ticket first." },
      { title: "Tech installs", line: "Wait until a technician claims the ticket and saves the install info.", meta: stepWhen(customer.installation_date, customer.installed_by || tech.name), block: "Wait until the technician finishes the install." },
      { title: "Push to masterlist", line: "Review the install info, then put this customer on the masterlist.", meta: stepWhen(activeEvent.changed_at, activeEvent.changed_by), block: "Complete the steps above first." }
    ];
    if (step > 6) {
      return "<section class=\"panel step-now\"><h2>On the masterlist</h2><p class=\"muted\">This customer is active. There is no next step.</p></section>";
    }
    return "<ol class=\"step-list\">" + steps.map(function (item, index) {
      var n = index + 1;
      if (n < step) {
        return "<li class=\"step-done\"><span class=\"step-check\" aria-hidden=\"true\">✓</span><div><strong>" + esc(item.title) + "</strong>" +
          (item.meta ? "<span class=\"muted\">" + esc(item.meta) + "</span>" : "") + "</div></li>";
      }
      if (n > step) {
        return "<li class=\"step-future\"><span class=\"step-num\">" + n + "</span><div><strong>" + esc(item.title) + "</strong><span class=\"muted\">" + esc(steps[step - 1].block) + "</span></div></li>";
      }
      var body = "<h2>" + n + ". " + esc(item.title) + "</h2><p>" + esc(item.line) + "</p>";
      if (n === 1) {
        var canDelete = customer.stage === "inquiry" && !(state.invoices || []).length && !(state.pays || []).length;
        body += "<button type=\"button\" class=\"btn\" id=\"step-legit\">Legit</button> " +
          (canDelete ? "<button type=\"button\" class=\"btn secondary\" id=\"step-drop\">Delete (not legit)</button>" : "");
      } else if (n === 2) {
        var options = "<option value=\"\">Select investor</option>" + (state.investors || []).filter(function (row) { return row.active; }).map(function (row) {
          return "<option value=\"" + esc(row.id) + "\">" + esc((row.code ? row.code + " · " : "") + row.name) + "</option>";
        }).join("");
        body += "<div class=\"field\"><label for=\"step-investor\">Investor</label><select id=\"step-investor\">" + options + "</select></div>" +
          "<button type=\"button\" class=\"btn\" id=\"step-investor-save\">Save investor</button>";
      } else if (n === 3) {
        var user = customer.pppoe || "";
        body += "<p>Username <code id=\"pppoe-user\">" + esc(user) + "</code> <button type=\"button\" class=\"btn secondary\" id=\"copy-user\">Copy</button></p>" +
          "<p>Password <code id=\"pppoe-pass\">" + esc(customer.pppoe_password || "") + "</code> <button type=\"button\" class=\"btn secondary\" id=\"copy-pass\">Copy</button></p>" +
          "<button type=\"button\" class=\"btn\" id=\"step-encoded\">Encoded</button>";
      } else if (n === 4) {
        body += "<button type=\"button\" class=\"btn\" id=\"step-ticket\">Create installation ticket</button>";
      } else if (n === 5) {
        body += "<p>Ticket " + (ticket.id ? "<a href=\"#tickets/" + esc(ticket.id) + "\">" + esc(ticket.ticket_no || "Ticket") + "</a>" : "—") +
          " · " + esc(ticket.status || "—") + " · " + esc(tech.name || "Unassigned") + "</p>" +
          "<p class=\"muted\">LP " + esc(customer.lp || "—") + " · NAP " + esc(customer.nap || "—") + " · Port " + esc(customer.port || "—") + " · Install " + esc(customer.installation_status || "Not yet") + "</p>";
      } else if (n === 6) {
        body += "<p class=\"muted\">Modem " + esc(customer.modem_serial || "—") + " · By " + esc(customer.installed_by || "—") + "</p>" +
          "<button type=\"button\" class=\"btn\" id=\"step-master\">Complete &amp; push to masterlist</button>";
      }
      return "<li class=\"step-now\"><div>" + body + "</div></li>";
    }).join("") + "</ol>";
  }

  function wireCustomerSteps(customer) {
    var shown = document.getElementById("pppoe-user");
    if (shown && !shown.textContent.trim()) {
      var generated = buildPppoe();
      if (generated) shown.textContent = generated;
    }
    var legit = document.getElementById("step-legit");
    if (legit) legit.onclick = function () {
      withBusy(legit, function (done) {
        db.rpc("customer_mark_legit", { p_id: customer.id }).then(function (result) {
          done();
          if (result.error) return flash(errText(result.error));
          flash("Marked legit.", true);
          loadCustomer(customer.id);
        });
      });
    };
    var drop = document.getElementById("step-drop");
    if (drop) drop.onclick = function () {
      if (!window.confirm("Delete this inquiry? This cannot be undone.")) return;
      var reason = window.prompt("Why is this not legit?");
      if (reason === null) return;
      if (!reason.trim()) return flash("A reason is required.");
      db.rpc("customer_drop_inquiry", { p_id: customer.id, p_reason: reason.trim() }).then(function (result) {
        if (result.error) return flash(errText(result.error));
        flash("Inquiry deleted.", true);
        refresh().then(function () { go("customers"); });
      });
    };
    var saveInv = document.getElementById("step-investor-save");
    if (saveInv) saveInv.onclick = function () {
      var investorId = document.getElementById("step-investor").value;
      if (!investorId) return flash("Choose an investor.");
      withBusy(saveInv, function (done) {
        db.from("customers").update({ investor_id: investorId }).eq("id", customer.id).then(function (result) {
          done();
          if (result.error) return flash(errText(result.error));
          flash("Investor saved.", true);
          loadCustomer(customer.id);
        });
      });
    };
    var copyUser = document.getElementById("copy-user");
    if (copyUser) copyUser.onclick = function () { copyPlain("pppoe-user"); };
    var copyPass = document.getElementById("copy-pass");
    if (copyPass) copyPass.onclick = function () { copyPlain("pppoe-pass"); };
    var encoded = document.getElementById("step-encoded");
    if (encoded) encoded.onclick = function () {
      withBusy(encoded, function (done) {
        var userEl = document.getElementById("pppoe-user");
        var user = userEl ? userEl.textContent.trim() : "";
        var write = user ? db.from("customers").update({ pppoe: user }).eq("id", customer.id) : Promise.resolve({ error: null });
        write.then(function (result) {
          if (result.error) { done(); return flash(errText(result.error)); }
          db.rpc("customer_mark_encoded", { p_id: customer.id }).then(function (saved) {
            done();
            if (saved.error) return flash(errText(saved.error));
            flash("Marked encoded.", true);
            loadCustomer(customer.id);
          });
        });
      });
    };
    var ticketBtn = document.getElementById("step-ticket");
    if (ticketBtn) ticketBtn.onclick = function () {
      withBusy(ticketBtn, function (done) {
        db.from("ops_tickets").insert({
          ticket_type: "INSTALLATION",
          customer_id: customer.id,
          issue: "New installation",
          assigned_to: null,
          status: "Open"
        }).then(function (result) {
          done();
          if (result.error) return flash(errText(result.error));
          flash("Installation ticket created.", true);
          loadCustomer(customer.id);
        });
      });
    };
    var master = document.getElementById("step-master");
    if (master) master.onclick = function () {
      if (!window.confirm("Put this customer on the masterlist? They become active.")) return;
      withBusy(master, function (done) {
        db.rpc("customer_push_masterlist", { p_id: customer.id }).then(function (result) {
          done();
          if (result.error) return flash(errText(result.error));
          flash("On the masterlist.", true);
          loadCustomer(customer.id);
        });
      });
    };
    if (customerWorkflowStep(customer, state.installTicket) === 3 && !customer.pppoe_password && pppoePrepFor !== customer.id) {
      pppoePrepFor = customer.id;
      db.rpc("customer_prepare_pppoe", { p_id: customer.id }).then(function (result) {
        if (result.error) return flash(errText(result.error));
        loadCustomer(customer.id);
      });
    }
  }

  function renderCustomer(customer, isNew) {
    var idBits = "<div class=\"field\"><label for=\"f-valid_id_type\">Valid ID type</label>" +
      "<input id=\"f-valid_id_type\" data-key=\"valid_id_type\" data-type=\"text\" type=\"text\" value=\"" +
      esc(customer.valid_id_type || "") + "\"></div>";
    if (!isNew && customer.valid_id_drive_url) {
      var driveId = (String(customer.valid_id_drive_url).match(/(?:\/d\/|[?&]id=)([A-Za-z0-9_-]{10,})/) || [])[1];
      idBits += driveId
        ? "<p><a href=\"" + esc(customer.valid_id_drive_url) + "\" target=\"_blank\" rel=\"noopener\"><img class=\"id-thumb\" src=\"https://drive.google.com/thumbnail?id=" + encodeURIComponent(driveId) + "&sz=w1000\" alt=\"Valid ID photo\" referrerpolicy=\"no-referrer\" style=\"max-width:100%;max-height:420px;border-radius:8px\"></a></p>"
        : "<p><a href=\"" + esc(customer.valid_id_drive_url) + "\" target=\"_blank\" rel=\"noopener\">Open in Google Drive</a></p>";
    }
    if (!isNew && customer.valid_id_path) idBits += "<div id=\"valid-id-photo\"><p class=\"muted\">Loading photo…</p></div>";
    if (isNew || (!customer.valid_id_path && !customer.valid_id_drive_url)) idBits += "<p>No ID uploaded</p>";
    var sections = SECTIONS.map(function (section) {
      var body = section.title === "Plan"
        ? planSectionHtml(customer)
        : "<div class=\"" + (section.title === "Photos" ? "photo-grid" : "grid two") + "\">" + section.fields.map(function (field) { return inputHtml(field, customer); }).join("") + "</div>";
      if (section.title === "Location and Network") {
        body += "<p><button type=\"button\" class=\"btn secondary\" id=\"pick-map\">Pick on map</button></p><div id=\"customer-mini-map\" class=\"mini-map\"></div>";
        body += "<div class=\"grid two\"><div class=\"field\"><label for=\"f-lp_id\">LP record</label><select id=\"f-lp_id\" data-key=\"lp_id\" data-type=\"text\"><option value=\"\">Not linked</option></select><span class=\"muted\">Text LP above is kept.</span></div>" +
          "<div class=\"field\"><label for=\"f-nap_id\">NAP record</label><select id=\"f-nap_id\" data-key=\"nap_id\" data-type=\"text\"><option value=\"\">Not linked</option></select><span class=\"muted\">Text NAP and port above are kept.</span></div></div>";
      }
      if (section.title === "Account") body += "<h3>Valid ID</h3>" + idBits;
      return formCard(section.title, body);
    }).join("");
    var history = state.events.map(function (event) {
      return "<li>" + esc(stageLabel(event.stage)) + " · " + esc(event.changed_by) + " · " + esc(new Date(event.changed_at).toLocaleString()) + "</li>";
    }).join("");
    var actions = "";
    var heading = isNew ? "New customer" : (customer.name || ((customer.first_name || "") + " " + (customer.last_name || "")).trim() || "Customer");
    var accountNo = customer.account_number || (isNew ? "Auto" : "—");
    shell(
      "<section class=\"customer-sticky panel\">" +
      "<a class=\"back-link\" href=\"#customers\">Back to customers</a>" +
      "<div class=\"customer-id\"><h1>" + esc(heading) + "</h1>" +
      "<p>" + (isNew ? "" : (function () {
        var key = flowKey(customer);
        var chip = FLOW_CHIPS.filter(function (item) { return item.id === key; })[0] || { label: stageLabel(customer.stage) };
        return "<span class=\"stage-badge stage-" + esc(key) + "\">" + esc(chip.label) + "</span> ";
      })()) +
      "<span class=\"acct\">Account " + esc(accountNo) + "</span></p></div>" +
      "<div class=\"actions\">" + actions + (isNew ? "<button type=\"button\" class=\"btn\" id=\"save-customer\">Save</button>" : "") + "</div>" +
      "</section>" +
      (isNew ? "" : customerStepCard(customer)) +
      (isNew ? "" : "<details class=\"panel\"><summary>Show all details</summary>") +
      (history ? formCard("Stage history", "<ul class=\"history\">" + history + "</ul>") : "") +
      sections +
      (isNew ? "" : portalCard(customer)) +
      (isNew ? "" : billsCard(customer)) +
      (isNew ? "" : historyCard(customer)) +
      (isNew ? "" : formCard("Change history", state.changeError
        ? "<p class=\"muted\">" + esc(state.changeError) + "</p>"
        : changeHistoryHtml(state.changes))) +
      (isNew ? "" : "<div class=\"actions\"><button type=\"button\" class=\"btn\" id=\"save-customer\">Save</button></div></details>")
    );
    var area = document.getElementById("f-area");
    if (area) area.addEventListener("input", function () {
      customer.area = area.value;
      var select = document.getElementById("f-investor_id");
      if (!select) return;
      var current = select.value;
      var holder = document.createElement("div");
      holder.innerHTML = inputHtml(["investor_id", "Investor", "investor"], customer);
      select.innerHTML = holder.querySelector("select").innerHTML;
      select.value = current;
      wirePppoe();
    });
    lastAutoPppoe = "";
    wirePppoe();
    wirePlan();
    var generatedPppoe = buildPppoe();
    var pppoeInput = document.getElementById("f-pppoe");
    if (pppoeInput && generatedPppoe && pppoeInput.value.trim().toUpperCase() === generatedPppoe) lastAutoPppoe = generatedPppoe;
    if (!isNew && customer.valid_id_path) loadValidIdPhoto(customer.valid_id_path);
    initCustomerMiniMap();
    wireLpNap(customer);
    wireQuickBill(customer);
    wirePortalAccess(customer);
    wireHistory();
    var messengerInput = document.getElementById("f-messenger");
    var messengerOpen = document.getElementById("messenger-open");
    if (messengerInput && messengerOpen) {
      messengerInput.addEventListener("input", function () {
        var link = messengerInput.value.trim();
        if (link.indexOf("http") === 0) {
          messengerOpen.href = link;
          messengerOpen.hidden = false;
        } else {
          messengerOpen.hidden = true;
        }
      });
    }
    var saveButton = document.getElementById("save-customer");
    if (saveButton) saveButton.onclick = function () {
      withBusy(saveButton, function (done) { saveCustomer(customer, isNew, done); });
    };
    wireDuplicateChecks(customer);
    wireCustomerPhotos(app);
    resolveEditStoragePhotos(app);
    if (!isNew) wireCustomerSteps(customer);
  }

  function loadValidIdPhoto(path) {
    var box = document.getElementById("valid-id-photo");
    if (!box || !db) return;
    db.storage.from("valid-ids").createSignedUrl(path, 3600).then(function (result) {
      if (!box.parentNode) return;
      var url = result && result.data && result.data.signedUrl;
      if ((result && result.error) || !url) {
        box.innerHTML = "<p class=\"muted\">Could not load the ID photo.</p>";
        return;
      }
      box.innerHTML = "<p><img class=\"id-thumb\" src=\"" + esc(url) + "\" alt=\"Valid ID photo\"></p>" +
        "<p><a href=\"" + esc(url) + "\" target=\"_blank\" rel=\"noopener\">Open full size</a></p>";
    }).catch(function () {
      if (box.parentNode) box.innerHTML = "<p class=\"muted\">Could not load the ID photo.</p>";
    });
  }

  function saveCustomer(customer, isNew, done) {
    done = typeof done === "function" ? done : function () {};
    var payload = readForm(isNew || !masterDetailId ? app : document.getElementById("master-detail"));
    if (!Object.keys(payload).length) {
      flash("Could not read the customer form.");
      done();
      return;
    }
    if (payload.first_name || payload.last_name) {
      var parts = [];
      if (payload.first_name) parts.push(payload.first_name);
      if (payload.middle_initial) parts.push(payload.middle_initial);
      if (payload.last_name) parts.push(payload.last_name);
      if (!payload.name) payload.name = parts.join(" ");
    }
    var confirmed = document.getElementById("dup-name-confirm");
    if (customerDuplicateBlock(payload, isNew ? "" : customer.id, !!(confirmed && confirmed.checked))) {
      done();
      return;
    }
    var query;
    if (!payload.account_number) delete payload.account_number;
    if (isNew) {
      delete payload.stage;
      payload.source = "admin";
      query = db.from("customers").insert(payload).select("id").single();
    } else {
      query = db.from("customers").update(payload).eq("id", customer.id);
    }
    query.then(function (result) {
      done();
      if (result.error) return flash(errText(result.error));
      flash("Saved.", true);
      if (isNew && result.data) go("customer/" + result.data.id);
      else if (masterDetailId && (route().name === "masterlist" || route().name === "disconnected")) {
        Object.keys(payload).forEach(function (key) { customer[key] = payload[key]; });
        rosterPromise = null;
        masterProfileTab = "profile";
        loadRoster().then(function () {
          var mode = route().name === "disconnected" ? "disconnected" : "customers";
          var saved = masterCustomerById(customer.id) || customer;
          Object.keys(payload).forEach(function (key) { saved[key] = payload[key]; });
          renderMasterlist(mode);
          openMasterProfile(saved.id, mode);
        }).catch(function () {
          var mode = route().name === "disconnected" ? "disconnected" : "customers";
          openMasterProfile(customer.id, mode);
        });
      } else loadCustomer(customer.id);
    }).catch(function (error) {
      done();
      flash(errText(error));
    });
  }

  function moveStage(customer, next) {
    var payload = readForm();
    var confirmed = document.getElementById("dup-name-confirm");
    if (customerDuplicateBlock(payload, customer.id, !!(confirmed && confirmed.checked))) return;
    payload.stage = next;
    db.from("customers").update(payload).eq("id", customer.id).then(function (result) {
      if (result.error) return flash(errText(result.error));
      flash("Stage updated.", true);
      loadCustomer(customer.id);
    });
  }

  function assignTicket(customer) {
    var techId = document.getElementById("assign-tech") && document.getElementById("assign-tech").value;
    var ticketId = state.installTicket && state.installTicket.id;
    if (!techId) return flash("Choose a technician.");
    if (!ticketId) return flash("Create the installation ticket first.");
    db.from("ops_tickets").update({ assigned_to: techId }).eq("id", ticketId).then(function (result) {
      if (result.error) return flash(errText(result.error));
      flash("Ticket assigned.", true);
      loadCustomer(customer.id);
    });
  }

  function renderPeople(kind) {
    var rows = kind === "investors" ? state.investors.slice().sort(compareInvestors) : state[kind];
    var title = kind === "investors" ? "Investors" : "Technicians";
    var body = rows.map(function (row) {
      var extra = kind === "investors" ? esc((row.areas || []).join(", ")) : esc(row.mobile || row.email || "");
      var nameCell = kind === "investors" && row.code
        ? "<span class=\"tag\">" + esc(row.code) + "</span> " + esc(row.name)
        : esc(row.name);
      return "<tr><td data-label=\"Name\">" + nameCell + "</td><td data-label=\"Details\">" + extra + "</td><td data-label=\"Status\">" +
        (row.active ? "<span class=\"tag\">Active</span>" : "<span class=\"tag off\">Inactive</span>") +
        "</td><td data-label=\"\"><button type=\"button\" class=\"btn secondary\" data-edit=\"" + row.id + "\">Edit</button></td></tr>";
    }).join("");
    var form = kind === "investors"
      ? "<input id=\"p-name\" placeholder=\"Name\" required><input id=\"p-code\" class=\"code-input\" placeholder=\"e.g. AN\" maxlength=\"16\" autocapitalize=\"characters\"><input id=\"p-areas\" placeholder=\"Areas, comma separated\"><textarea id=\"p-notes\" placeholder=\"Notes\"></textarea>"
      : "<input id=\"p-name\" placeholder=\"Name\" required><input id=\"p-mobile\" placeholder=\"Mobile\"><input id=\"p-email\" placeholder=\"Email\"><textarea id=\"p-notes\" placeholder=\"Notes\"></textarea>";
    shell(
      "<section class=\"panel\"><h1>" + title + "</h1>" +
      manualSection("people", "<form id=\"person-form\" class=\"grid\">" + form +
      "<label class=\"field check\"><input id=\"p-active\" type=\"checkbox\" checked> Active</label>" +
      "<input type=\"hidden\" id=\"p-id\"><div class=\"actions\"><button class=\"btn\" type=\"submit\">Save</button><button class=\"btn secondary\" type=\"button\" id=\"p-clear\">Clear</button></div></form>") +
      "</section>" +
      "<div class=\"table-card fb-table\"><table><thead><tr><th>Name</th><th>Details</th><th>Status</th><th></th></tr></thead><tbody>" + (body || "<tr><td colspan=\"4\">No records yet.</td></tr>") + "</tbody></table></div>"
    );
    document.getElementById("person-form").onsubmit = function (event) {
      event.preventDefault();
      var id = document.getElementById("p-id").value;
      var record = {
        name: document.getElementById("p-name").value.trim(),
        notes: document.getElementById("p-notes").value.trim() || null,
        active: document.getElementById("p-active").checked
      };
      if (!record.name) return flash("Name is required.");
      if (kind === "investors") {
        record.areas = document.getElementById("p-areas").value.split(",").map(function (part) { return part.trim(); }).filter(Boolean);
        var code = document.getElementById("p-code").value.trim().toUpperCase();
        record.code = code || null;
      } else {
        record.mobile = document.getElementById("p-mobile").value.trim() || null;
        record.email = document.getElementById("p-email").value.trim() || null;
      }
      var query = id ? db.from(kind).update(record).eq("id", id) : db.from(kind).insert(record);
      query.then(function (result) {
        if (result.error) {
          var errCode = result.error.code || "";
          var errBlob = (result.error.message || "") + " " + (result.error.details || "");
          if (errCode === "23505" || errBlob.indexOf("23505") !== -1 || errBlob.indexOf("investors_code_key") !== -1) {
            return flash("That investor code is already used.");
          }
          return flash(errText(result.error));
        }
        flash("Saved.", true);
        refresh().then(render);
      });
    };
    document.getElementById("p-clear").onclick = function () { renderPeople(kind); };
    app.querySelectorAll("[data-edit]").forEach(function (button) {
      button.onclick = function () {
        var row = rows.filter(function (item) { return item.id === button.getAttribute("data-edit"); })[0];
        if (!row) return;
        openManualSection("people");
        document.getElementById("p-id").value = row.id;
        document.getElementById("p-name").value = row.name || "";
        document.getElementById("p-notes").value = row.notes || "";
        document.getElementById("p-active").checked = !!row.active;
        if (kind === "investors") {
          document.getElementById("p-areas").value = (row.areas || []).join(", ");
          document.getElementById("p-code").value = row.code || "";
        }
        else {
          document.getElementById("p-mobile").value = row.mobile || "";
          document.getElementById("p-email").value = row.email || "";
        }
      };
    });
  }

  function renderTickets() {
    var gen = viewGen;
    var focusId = route().id || "";
    shell("<section class=\"panel\"><h1>Install tickets</h1><p class=\"muted\">Loading…</p></section>");
    Promise.all([
      allRows(function (from, to) {
        return db.from("ops_tickets").select("id, ticket_no, status, assigned_to, created_at, customer_id, customers(name, account_number)").eq("ticket_type", "INSTALLATION").order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to);
      }, gen),
      db.from("staff").select("id, name, active").eq("role", "tech").order("name")
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error) {
        shell("<section class=\"panel\"><h1>Install tickets</h1><p>" + esc(errText(parts[0].error)) + "</p></section>");
        return;
      }
      var rows = parts[0].data || [];
      var techs = parts[1].error ? [] : (parts[1].data || []);
      var filter = focusId ? "all" : "active";
      function shown(row) {
        var closed = row.status === "Closed - Resolved";
        if (filter === "all") return true;
        if (filter === "resolved") return closed;
        if (filter === "open") return row.status === "Open";
        if (filter === "claimed") return row.status === "Assigned" || row.status === "In Progress";
        return !closed;
      }
      function paint() {
        var body = rows.filter(shown).map(function (row) {
          var person = row.customers || {};
          var title = person.name || "Customer";
          var known = techs.some(function (tech) { return tech.id === row.assigned_to; });
          var options = "<option value=\"\">Unassigned</option>" + techs.filter(function (tech) {
            return tech.active || tech.id === row.assigned_to;
          }).map(function (tech) {
            return "<option value=\"" + esc(tech.id) + "\"" + (tech.id === row.assigned_to ? " selected" : "") + ">" + esc(tech.name) + (tech.active ? "" : " (inactive)") + "</option>";
          }).join("");
          if (row.assigned_to && !known) options += "<option value=\"" + esc(row.assigned_to) + "\" selected>" + esc(row.assigned_to) + "</option>";
          var when = row.created_at ? new Date(row.created_at).toLocaleString() : "";
          var job = ticketTone(row);
          var mark = row.id === focusId ? " tone-focus" : "";
          return "<tr id=\"install-" + esc(row.id) + "\" class=\"tone-row tone-" + job[0] + mark + "\"><td data-label=\"Ticket\">" + esc(row.ticket_no || "") + "</td>" +
            "<td data-label=\"Customer\"><a href=\"#customer/" + esc(row.customer_id || "") + "\">" + esc(title) + "</a>" +
            (person.account_number ? "<br><span class=\"muted\">" + esc(person.account_number) + "</span>" : "") + "</td>" +
            "<td data-label=\"Status\">" + toneChip(job[0], job[1]) + "</td>" +
            "<td data-label=\"Technician\"><select data-assign=\"" + esc(row.id) + "\">" + options + "</select></td>" +
            "<td data-label=\"Created\">" + esc(when) + "</td></tr>";
        }).join("");
        shell("<section class=\"panel\"><h1>Install tickets</h1><p class=\"muted\">Installation tickets created from the customer workflow. Technicians claim them in the tech portal.</p>" +
          toneLegend([["unassigned", "Unassigned"], ["assigned", "Assigned"], ["progress", "In Progress"], ["resolved", "Resolved"]]) +
          "<label>Status <select id=\"install-filter\">" +
          "<option value=\"active\"" + (filter === "active" ? " selected" : "") + ">Not resolved</option>" +
          "<option value=\"open\"" + (filter === "open" ? " selected" : "") + ">Open</option>" +
          "<option value=\"claimed\"" + (filter === "claimed" ? " selected" : "") + ">Claimed</option>" +
          "<option value=\"resolved\"" + (filter === "resolved" ? " selected" : "") + ">Resolved</option>" +
          "<option value=\"all\"" + (filter === "all" ? " selected" : "") + ">All</option>" +
          "</select></label></section>" +
          "<div class=\"table-card fb-table\"><table><thead><tr><th>Ticket no</th><th>Customer</th><th>Status</th><th>Technician</th><th>Created</th></tr></thead><tbody>" +
          (body || "<tr><td colspan=\"5\">No tickets yet.</td></tr>") + "</tbody></table></div>");
        var picker = document.getElementById("install-filter");
        if (picker) picker.onchange = function () { filter = picker.value; paint(); };
        app.querySelectorAll("[data-assign]").forEach(function (select) {
          select.onchange = function () {
            db.from("ops_tickets").update({ assigned_to: select.value || null }).eq("id", select.getAttribute("data-assign")).then(function (result) {
              if (result.error) return flash(errText(result.error));
              flash("Technician saved.", true);
              var row = rows.filter(function (item) { return item.id === select.getAttribute("data-assign"); })[0];
              if (row) {
                row.assigned_to = select.value || null;
                if (row.assigned_to && row.status === "Open") row.status = "Assigned";
              }
            });
          };
        });
        if (focusId) {
          var marked = document.getElementById("install-" + focusId);
          if (marked && marked.scrollIntoView) marked.scrollIntoView({ block: "center" });
        }
      }
      paint();
    }).catch(function (error) {
      if (gen !== viewGen) return;
      showLoadError("Install tickets", error, renderTickets);
    });
  }

  function renderAdmins() {
    var body = state.admins.map(function (row) {
      return "<tr><td data-label=\"Email\">" + esc(row.email) + "</td><td data-label=\"\"><button type=\"button\" class=\"btn secondary\" data-remove=\"" + row.id + "\">Remove</button></td></tr>";
    }).join("");
    shell("<section class=\"panel\"><h1>Admins</h1><p class=\"muted\">Only these Gmail addresses can use the portal. The check is in the database, not only on this page.</p>" +
      manualSection("admins", "<form id=\"admin-form\" class=\"toolbar\"><input id=\"admin-email\" type=\"email\" placeholder=\"name@gmail.com\" required><button class=\"btn\" type=\"submit\">Add admin</button></form>") +
      "</section>" +
      "<div class=\"table-card fb-table\"><table><thead><tr><th>Email</th><th></th></tr></thead><tbody>" + (body || "<tr><td colspan=\"2\">No admins yet.</td></tr>") + "</tbody></table></div>");
    document.getElementById("admin-form").onsubmit = function (event) {
      event.preventDefault();
      var email = document.getElementById("admin-email").value.trim().toLowerCase();
      db.from("admins").insert({ email: email }).then(function (result) {
        if (result.error) return flash(errText(result.error));
        refresh().then(render);
      });
    };
    app.querySelectorAll("[data-remove]").forEach(function (button) {
      button.onclick = function () {
        var row = state.admins.filter(function (item) { return item.id === button.getAttribute("data-remove"); })[0];
        if (!row) return;
        if (row.email === sessionEmail.toLowerCase()) return flash("You cannot remove the account you are signed in with.");
        db.from("admins").delete().eq("id", row.id).then(function (result) {
          if (result.error) return flash(errText(result.error));
          refresh().then(render);
        });
      };
    });
  }

  function allRows(make, gen) {
    var size = 1000;
    var all = [];
    var watch = gen !== false;
    var token = watch ? (gen == null ? viewGen : gen) : null;
    function stale() {
      return watch && token !== viewGen;
    }
    function aborted() {
      return { data: [], error: null, aborted: true };
    }
    function next(from) {
      if (stale()) return Promise.resolve(aborted());
      return make(from, from + size - 1).then(function (result) {
        if (stale()) return aborted();
        if (result.error) return result;
        var chunk = result.data || [];
        all = all.concat(chunk);
        if (chunk.length < size) return { data: all, error: null };
        return next(from + size);
      });
    }
    return next(0);
  }

  var MASTER_PAGE = 150;
  var LIST_PAGE = 100;
  var PAY_PAGE = 200;
  var masterSearchTimer = 0;
  var dashCache = { at: 0, invoices: null, payments: null };
  var billingLoad = { period: "", allHistory: false, shown: 100 };
  var reminderShown = 100;

  function showLoadError(title, error, retry) {
    var message = error ? errText(error) : "Could not load this page.";
    shell("<section class=\"panel load-error\"><h1>" + esc(title || "Could not load") + "</h1><p>" + esc(message) + "</p><p><button type=\"button\" class=\"btn\" id=\"load-retry\">Retry</button></p></section>");
    var button = document.getElementById("load-retry");
    if (button) button.onclick = function () {
      if (typeof retry === "function") retry();
      else render();
    };
  }

  function cachedCustomers() {
    return state.customers || [];
  }

  function moreButtons(shown, total, moreId, allId) {
    if (!(total > shown)) return "<p class=\"muted\">" + total + " row" + (total === 1 ? "" : "s") + ".</p>";
    return "<p class=\"list-more\"><span class=\"muted\">Showing " + shown + " of " + total + ".</span> " +
      "<button type=\"button\" class=\"btn secondary\" id=\"" + moreId + "\">Show more</button> " +
      "<button type=\"button\" class=\"btn secondary\" id=\"" + allId + "\">Show all</button></p>";
  }

  function signProofBatch(rows) {
    var paths = [];
    var seen = {};
    (rows || []).forEach(function (row) {
      if (row && row.proof_path && !seen[row.proof_path]) {
        seen[row.proof_path] = true;
        paths.push(row.proof_path);
      }
    });
    if (!paths.length) return;
    db.storage.from("payment-proofs").createSignedUrls(paths, 3600).then(function (signed) {
      var map = {};
      ((signed && signed.data) || []).forEach(function (item) {
        if (item && item.path && item.signedUrl) map[item.path] = item.signedUrl;
      });
      (rows || []).forEach(function (row) {
        if (!row || !row.proof_path || !map[row.proof_path]) return;
        var el = document.getElementById("proof-" + row.id);
        if (!el) return;
        el.innerHTML = "<a href=\"" + esc(map[row.proof_path]) + "\" target=\"_blank\" rel=\"noopener\"><img class=\"id-thumb\" alt=\"Payment proof\" src=\"" + esc(map[row.proof_path]) + "\"></a>";
      });
    }).catch(function () {});
  }

  function loadPaymentsForInvoices(ids, gen) {
    var unique = [];
    var seen = {};
    (ids || []).forEach(function (id) {
      if (!id || seen[id]) return;
      seen[id] = true;
      unique.push(id);
    });
    if (!unique.length) return Promise.resolve({ data: [], error: null });
    var chunks = [];
    for (var i = 0; i < unique.length; i += 100) chunks.push(unique.slice(i, i + 100));
    return Promise.all(chunks.map(function (chunk) {
      return allRows(function (from, to) {
        return db.from("payments").select("invoice_id, amount, status").in("invoice_id", chunk).order("id").range(from, to);
      }, gen);
    })).then(function (parts) {
      var data = [];
      for (var p = 0; p < parts.length; p += 1) {
        if (parts[p].error) return parts[p];
        data = data.concat(parts[p].data || []);
      }
      return { data: data, error: null };
    });
  }

  var CUSTOMER_LIST_COLUMNS = "id,name,first_name,last_name,account_number,mobile,contact_number,address,area,sub_area,stage,due_date_number,monthly_bill,fb_account,messenger,installation_date,current_due_date,total_balance,wallet_credit,pppoe,for_disconnection,referral_account,account_status,intake_validated_at,investor_id,mikrotik_encoded_at,installation_status,balance_status,price,plan,plan_speed,created_at,latitude,longitude";
  var corePromise = null;
  var rosterPromise = null;
  var coreToken = null;
  var rosterToken = null;

  function loadCore() {
    if (corePromise) return corePromise;
    var token = {};
    coreToken = token;
    corePromise = Promise.all([
      db.from("investors").select("*").order("name"),
      db.from("technicians").select("*").order("name"),
      db.from("tickets").select("*").order("created_at", { ascending: false }),
      db.from("admins").select("*").order("email")
    ]).then(function (results) {
      if (coreToken !== token) return;
      var names = ["investors", "technicians", "tickets", "admins"];
      for (var i = 0; i < results.length; i++) {
        if (results[i].error) throw results[i].error;
        state[names[i]] = results[i].data || [];
      }
      state.coreReady = true;
    }).catch(function (error) {
      if (coreToken === token) corePromise = null;
      throw error;
    });
    return corePromise;
  }

  function loadRoster() {
    if (rosterPromise) return rosterPromise;
    var token = {};
    rosterToken = token;
    rosterPromise = allRows(function (from, to) {
      return db.from("customers").select(CUSTOMER_LIST_COLUMNS).order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to);
    }, false).then(function (result) {
      if (rosterToken !== token) return;
      if (result.error) throw result.error;
      state.customers = (result.data || []).filter(function (row) { return !isArchived(row); });
      state.rosterReady = true;
    }).catch(function (error) {
      if (rosterToken === token) rosterPromise = null;
      throw error;
    });
    return rosterPromise;
  }

  function refresh() {
    coreToken = {};
    rosterToken = {};
    corePromise = null;
    rosterPromise = null;
    state.coreReady = false;
    state.rosterReady = false;
    return Promise.all([loadCore(), loadRoster()]);
  }

  function routeNeedsRoster(name) {
    return name === "customers" || name === "masterlist" || name === "disconnected" || name === "billing" || name === "payments" || name === "verify" || name === "repairs" || name === "ops";
  }

  function routeNeedsCore(name) {
    return name === "customer" || name === "investors" || name === "technicians" || name === "admins" || name === "map" || name === "repairs";
  }

  function loadCustomer(id) {
    var gen = viewGen;
    return Promise.all([
      db.from("customers").select("*").eq("id", id).single(),
      db.from("customer_stage_events").select("*").eq("customer_id", id).order("changed_at"),
      db.from("tickets").select("*").eq("customer_id", id).maybeSingle(),
      db.from("customer_change_log").select("*").eq("customer_id", id).order("changed_at", { ascending: true }),
      db.from("invoices").select("*").eq("customer_id", id).order("period", { ascending: false }),
      db.from("payments").select("*").eq("customer_id", id).order("submitted_at", { ascending: false }),
      db.from("ops_tickets").select("id, ticket_no, status, assigned_to, issue, resolution, created_at").eq("customer_id", id).eq("ticket_type", "INSTALLATION").order("created_at", { ascending: false }).limit(1),
      db.from("staff").select("id, name").eq("role", "tech").eq("active", true).order("name")
    ]).then(function (results) {
      if (results[0].error) throw results[0].error;
      if (gen !== viewGen) return;
      state.customer = results[0].data;
      state.events = results[1].data || [];
      state.ticket = results[2].data || null;
      state.changes = results[3].error ? [] : (results[3].data || []);
      state.changeError = results[3].error ? errText(results[3].error) : "";
      state.invoices = results[4] && !results[4].error ? (results[4].data || []) : [];
      state.pays = results[5] && !results[5].error ? (results[5].data || []) : [];
      state.installTicket = results[6] && !results[6].error && results[6].data && results[6].data[0] ? results[6].data[0] : null;
      state.techStaff = results[7] && !results[7].error ? (results[7].data || []) : [];
      renderCustomer(state.customer, false);
    }).catch(function (error) { flash(errText(error)); });
  }

  function statusPill(status) {
    var key = String(status || "").toLowerCase();
    var known = {
      unpaid: 1, pending: 1, paid: 1, void: 1, grace: 1, overdue: 1,
      confirmed: 1, rejected: 1,
      open: 1, assigned: 1, closed: 1,
      low: 1, normal: 1, high: 1,
      ongoing: 1, resolved: 1
    };
    if (!known[key]) return esc(status || "");
    return "<span class=\"status-pill status-" + key + "\">" + esc(key) + "</span>";
  }

  function money(amount) {
    var num = Number(amount);
    if (isNaN(num)) return "—";
    return "₱" + num.toLocaleString("en-PH", { maximumFractionDigits: 2 });
  }

  function manilaPeriod(value) {
    var date = value ? new Date(value) : new Date();
    if (isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit"
    }).format(date).slice(0, 7);
  }

  var viewGen = 0;
  var pppoePrepFor = "";
  var viewPerms = null;
  var dispatchTimer = null;

  function customerChoices() {
    return state.customers.map(function (row) {
      var label = (row.account_number ? row.account_number + " · " : "") + (row.name || row.first_name || "Customer");
      return "<option value=\"" + row.id + "\">" + esc(label) + "</option>";
    }).join("");
  }

  function barChart(pairs) {
    var max = 1;
    pairs.forEach(function (pair) { if (pair[1] > max) max = pair[1]; });
    var width = 360;
    var rowH = 36;
    var height = pairs.length * rowH + 4;
    var bars = pairs.map(function (pair, index) {
      var w = Math.round((pair[1] / max) * 168);
      var y = 6 + index * rowH;
      return "<text class=\"chart-label\" x=\"0\" y=\"" + (y + 16) + "\">" + esc(pair[0]) + "</text>" +
        "<rect x=\"112\" y=\"" + (y + 4) + "\" width=\"168\" height=\"12\" rx=\"6\" fill=\"#EEF0F3\"></rect>" +
        "<rect x=\"112\" y=\"" + (y + 4) + "\" width=\"" + (pair[1] ? Math.max(w, 8) : 0) + "\" height=\"12\" rx=\"6\" fill=\"#FF0000\"></rect>" +
        "<text class=\"chart-value\" x=\"292\" y=\"" + (y + 15) + "\">" + pair[1] + "</text>";
    }).join("");
    return "<svg class=\"chart\" viewBox=\"0 0 " + width + " " + height + "\" role=\"img\">" + bars + "</svg>";
  }

  function pieChart(pairs) {
    var total = pairs.reduce(function (sum, pair) { return sum + pair[1]; }, 0) || 1;
    var colors = ["#FF0000", "#B87333", "#5C6370", "#C5C8CE"];
    var angle = -Math.PI / 2;
      var slices = pairs.map(function (pair, index) {
      if (pair[1] === 0) return "";
      if (pair[1] === total) {
        return "<circle cx=\"70\" cy=\"70\" r=\"50\" fill=\"" + colors[index % colors.length] + "\"></circle>";
      }
      var sweep = (pair[1] / total) * Math.PI * 2;
      var x1 = 70 + Math.cos(angle) * 50;
      var y1 = 70 + Math.sin(angle) * 50;
      angle += sweep;
      var x2 = 70 + Math.cos(angle) * 50;
      var y2 = 70 + Math.sin(angle) * 50;
      var large = sweep > Math.PI ? 1 : 0;
      return "<path d=\"M70 70 L" + x1.toFixed(1) + " " + y1.toFixed(1) + " A50 50 0 " + large + " 1 " + x2.toFixed(1) + " " + y2.toFixed(1) + " Z\" fill=\"" + colors[index % colors.length] + "\"></path>";
    }).join("");
    var legend = pairs.map(function (pair, index) {
      return "<span class=\"legend-item\"><i style=\"background:" + colors[index % colors.length] + "\"></i>" + esc(pair[0]) + " " + pair[1] + "</span>";
    }).join("");
    return "<svg class=\"chart pie\" viewBox=\"0 0 140 140\" role=\"img\">" + slices + "</svg><div class=\"legend\">" + legend + "</div>";
  }

  function manilaDate(value) {
    var date = value ? new Date(value) : new Date();
    if (isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(date);
  }

  function maybeGenerateBills() {
    var key = "fiberbro-bills-" + manilaDate();
    try {
      if (localStorage.getItem(key)) return Promise.resolve();
    } catch (err) {}
    return db.rpc("generate_upcoming_bills").then(function () {
      try { localStorage.setItem(key, "1"); } catch (err) {}
    }).catch(function () {});
  }

  function destroyDashWidgets() {
    if (dashChart) {
      dashChart.destroy();
      dashChart = null;
    }
    if (dashMap) {
      dashMap.remove();
      dashMap = null;
    }
  }

  function focusLanded() {
    if (!focusAfter) return;
    var id = focusAfter;
    focusAfter = "";
    var el = document.getElementById(id);
    if (!el) return;
    var box = el.closest ? el.closest(".manual-body") : null;
    if (box && box.id.indexOf("manual-") === 0) openManualSection(box.id.slice(7));
    if (el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "center" });
    var field = el.matches && el.matches("input, select, textarea, button, a") ? el : (el.querySelector ? el.querySelector("input, select, textarea") : null);
    if (field && field.focus) field.focus();
  }

  function shiftPeriod(period, delta) {
    var year = Number(String(period || "").slice(0, 4));
    var month = Number(String(period || "").slice(5, 7)) - 1 + delta;
    var date = new Date(Date.UTC(year, month, 1));
    return date.getUTCFullYear() + "-" + String(date.getUTCMonth() + 1).padStart(2, "0");
  }

  function dashEl(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function dashTitle(row) {
    return row.name || ((row.first_name || "") + " " + (row.last_name || "")).trim() || "Unnamed";
  }

  function dashStatus(row) {
    if (row.for_disconnection || String(row.account_status || "").toLowerCase().indexOf("disconnect") !== -1) return "Disconnected";
    if (row.stage === "active") return "Active";
    return stageLabel(row.stage) || "Other";
  }

  function dashStatusKey(row) {
    var label = dashStatus(row);
    if (label === "Active") return "active";
    if (label === "Disconnected") return "disconnected";
    return "other";
  }

  function dashPlan(row) {
    return row.plan_speed || row.plan || "—";
  }

  function dashDueLabel(row) {
    var raw = row.current_due_date ? String(row.current_due_date).slice(0, 10) : "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      var parts = raw.split("-");
      var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
      return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date);
    }
    if (row.due_date_number != null && row.due_date_number !== "" && !isNaN(Number(row.due_date_number))) return "Day " + Number(row.due_date_number);
    return "—";
  }

  function dashDueSort(row) {
    if (row.current_due_date) return String(row.current_due_date).slice(0, 10);
    if (row.due_date_number != null && row.due_date_number !== "") return "9999-99-" + String(Number(row.due_date_number)).padStart(2, "0");
    return "9999-99-99";
  }

  function dashHasCoord(row) {
    if (row.latitude == null || row.latitude === "" || row.longitude == null || row.longitude === "") return false;
    var lat = Number(row.latitude);
    var lng = Number(row.longitude);
    if (!isFinite(lat) || !isFinite(lng)) return false;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
    if (lat === 0 && lng === 0) return false;
    return true;
  }

  function dashDayKeys(count) {
    var today = manilaDate().split("-");
    var utc = Date.UTC(Number(today[0]), Number(today[1]) - 1, Number(today[2]));
    var keys = [];
    var i;
    for (i = count - 1; i >= 0; i--) keys.push(new Date(utc - i * 86400000).toISOString().slice(0, 10));
    return keys;
  }

  function dashShortDay(key) {
    var parts = String(key).split("-");
    var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(date);
  }

  function dashSelectedPeriod() {
    return dashMonth || manilaPeriod();
  }

  function dashMonthTotals(period) {
    var billed = 0;
    var outstanding = 0;
    var collected = 0;
    if (!dashModel) return { billed: 0, outstanding: 0, collected: 0 };
    (dashModel.invoices || []).forEach(function (row) {
      if (isArchived(row.customers)) return;
      if (String(row.period || "") !== period) return;
      if (row.status === "void") return;
      var amount = Number(row.amount) || 0;
      billed += amount;
      if (row.status === "unpaid" || row.status === "pending") outstanding += amount;
    });
    (dashModel.payments || []).forEach(function (row) {
      if (row.status !== "confirmed") return;
      if (isArchived(row.customers)) return;
      if (manilaPeriod(row.confirmed_at || row.submitted_at) !== period) return;
      collected += Number(row.amount) || 0;
    });
    return { billed: billed, outstanding: outstanding, collected: collected };
  }

  function dashSkeleton() {
    var icon = {
      users: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><circle cx=\"9\" cy=\"8\" r=\"3\"/><path d=\"M3.5 19a5.5 5.5 0 0 1 11 0\"/><circle cx=\"17\" cy=\"9\" r=\"2.2\"/><path d=\"M21 19a4 4 0 0 0-4-4\"/></svg>",
      wifi: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M5 12a9 9 0 0 1 14 0\"/><path d=\"M8 15a5 5 0 0 1 8 0\"/><circle cx=\"12\" cy=\"18\" r=\"1.2\"/></svg>",
      card: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M3 10h18\"/></svg>",
      due: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 8v5\"/><circle cx=\"12\" cy=\"16.5\" r=\"0.8\"/><path d=\"M12 3 2 20h20z\"/></svg>",
      plus: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 5v14M5 12h14\"/></svg>",
      doc: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M7 3h7l5 5v13H7z\"/><path d=\"M14 3v5h5M9 13h6M9 17h6\"/></svg>",
      pay: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M3 10h18M7 15h4\"/></svg>",
      chart: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 19V5M4 19h16\"/><path d=\"M8 16v-4M12 16V8M16 16v-6\"/></svg>",
      pin: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11z\"/><circle cx=\"12\" cy=\"10\" r=\"1.6\"/></svg>",
      bolt: "<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M13 2 4 14h7l-1 8 9-12h-7z\"/></svg>"
    };
    return [
      "<div class=\"home\" id=\"home\" aria-busy=\"true\">",
      "<h1 class=\"sr-only\">ISP Management System</h1>",
      "<p id=\"home-error\" class=\"home-error\" role=\"alert\"></p>",
      "<section class=\"hero\" aria-label=\"FiberBro\">",
      "<div class=\"hero-copy\">",
      "<img class=\"hero-logo\" src=\"/assets/img/fiberbro-logo-header.png?v=20261128aj\" alt=\"FiberBro\">",
      "<p class=\"hero-tag\">Connect. More.</p>",
      "<p class=\"hero-line\">Building a Smarter, Faster Internet Community</p>",
      "</div>",
      "<svg class=\"hero-art\" viewBox=\"0 0 460 180\" aria-hidden=\"true\" focusable=\"false\">",
      "<path fill=\"rgba(255,255,255,0.14)\" d=\"M20 150h70l18-46 16 46h28l22-62 14 62h40l10-28h18l8 28h36l20-54 12 54h30l14-36 16 36h48V180H20z\"/>",
      "<path fill=\"none\" stroke=\"#fff\" stroke-width=\"2\" d=\"M300 118c28-8 48-28 54-52 8 22 26 40 52 50\"/>",
      "<path fill=\"none\" stroke=\"#fff\" stroke-width=\"2\" d=\"M318 118c16-6 28-18 32-34 6 14 16 26 32 32\"/>",
      "<circle cx=\"350\" cy=\"122\" r=\"3\" fill=\"#fff\"/>",
      "<path fill=\"rgba(255,255,255,0.2)\" stroke=\"#fff\" d=\"M250 150V96l46-28 46 28v54z\"/>",
      "<path fill=\"#fff\" d=\"M286 150v-28h20v28z\"/>",
      "</svg></section>",
      "<div class=\"home-kpis\">",
      kpiButton("kpi-clients", "Total Clients", "Open the client list", icon.users),
      kpiButton("kpi-active", "Active Connections", "Open customers in the Active stage", icon.wifi),
      kpiButton("kpi-collected", "Total Collections", "Open payments. This is confirmed money this month.", icon.card),
      kpiButton("kpi-dues", "Pending Dues", "Open unpaid and pending bills", icon.due),
      "</div>",
      "<div class=\"home-mid\">",
      "<section class=\"home-card\" aria-labelledby=\"net-title\">",
      titled("net-title", "Network Overview", icon.chart,
        "<div class=\"seg\" role=\"group\" aria-label=\"Chart range\">" +
        "<span id=\"chart-range-label\" class=\"seg-label\">Last 30 days</span>" +
        "<button type=\"button\" data-range=\"7\" aria-pressed=\"false\">7 days</button>" +
        "<button type=\"button\" data-range=\"30\" class=\"is-on\" aria-pressed=\"true\">30 days</button>" +
        "<button type=\"button\" data-range=\"90\" aria-pressed=\"false\">90 days</button></div>"),
      "<p class=\"muted\">New signups and confirmed payments. Daily active connections are not stored.</p>",
      "<div class=\"chart-box\"><canvas id=\"net-chart\" role=\"img\" aria-label=\"New signups and confirmed payments\" aria-describedby=\"chart-summary\"></canvas></div>",
      "<p id=\"chart-summary\" class=\"sr-only\"></p><p id=\"chart-fallback\" class=\"muted\"></p></section>",
      "<section class=\"home-card\" aria-labelledby=\"cover-title\">",
      titled("cover-title", "Service Coverage", icon.pin, "<a class=\"text-link\" href=\"#map\">View Map</a>"),
      "<div id=\"coverage-map\" class=\"coverage-map skeleton-block\" role=\"region\" aria-label=\"Map centered on Payatas, Quezon City\"></div>",
      "<p id=\"map-note\" class=\"muted\">Loading coverage…</p><div id=\"sitio-list\"></div></section>",
      "<section class=\"home-card\" aria-labelledby=\"qa-title\">" + titled("qa-title", "Quick Actions", icon.bolt) + "<div class=\"qa-grid\">",
      qaButton("qa-add", "Add Client", icon.plus),
      qaButton("qa-soa", "Generate SOA", icon.doc),
      qaButton("qa-pay", "Record Payment", icon.pay),
      qaButton("qa-reports", "View Reports", icon.chart),
      "</div></section></div>",
      "<div class=\"home-bot\">",
      "<section class=\"home-card\" aria-labelledby=\"recent-title\">",
      titled("recent-title", "Recent Clients", icon.users),
      "<div class=\"recent-tools\"><input id=\"recent-q\" type=\"search\" placeholder=\"Search account, name, or plan\" aria-label=\"Search recent clients\">",
      "<div id=\"recent-chips\" class=\"chip-row\" role=\"tablist\" aria-label=\"Client status\"></div></div>",
      "<div class=\"home-table-wrap\"><table class=\"home-table\"><thead><tr>",
      "<th><button type=\"button\" data-sort=\"account\">Account #</button></th>",
      "<th><button type=\"button\" data-sort=\"name\">Client Name</button></th>",
      "<th><button type=\"button\" data-sort=\"plan\">Plan</button></th>",
      "<th><button type=\"button\" data-sort=\"status\">Status</button></th>",
      "<th><button type=\"button\" data-sort=\"due\">Due Date</button></th>",
      "<th>Action</th></tr></thead><tbody id=\"recent-body\">",
      "<tr class=\"sk-row\"><td colspan=\"6\"><span class=\"sk-block\">Loading clients</span></td></tr>",
      "</tbody></table></div><p id=\"recent-note\" class=\"muted\"></p></section>",
      "<section class=\"home-card\" aria-labelledby=\"bill-title\">",
      titled("bill-title", "Billing Summary", icon.card,
        "<div class=\"seg\" role=\"group\" aria-label=\"Billing month\">" +
        "<button type=\"button\" id=\"month-this\" class=\"is-on\" aria-pressed=\"true\">This Month</button>" +
        "<button type=\"button\" id=\"month-last\" aria-pressed=\"false\">Last Month</button>" +
        "<label class=\"month-custom\">Custom<input id=\"bill-custom\" type=\"month\" aria-label=\"Custom billing month\"></label></div>"),
      "<div class=\"bill-layout\"><div class=\"ring-wrap\" aria-hidden=\"true\">",
      "<svg class=\"ring\" viewBox=\"0 0 120 120\"><circle class=\"ring-track\" cx=\"60\" cy=\"60\" r=\"46\"></circle>",
      "<circle id=\"bill-ring\" class=\"ring-value\" cx=\"60\" cy=\"60\" r=\"46\"></circle></svg>",
      "<p id=\"bill-rate\" class=\"ring-label\">…</p></div>",
      "<dl class=\"bill-figs\">",
      "<div><dt>Total Billed</dt><dd id=\"bill-billed\"><span class=\"sk-block\">₱0</span></dd></div>",
      "<div><dt>Collected</dt><dd id=\"bill-collected\"><span class=\"sk-block\">₱0</span></dd></div>",
      "<div><dt>Outstanding</dt><dd id=\"bill-out\"><span class=\"sk-block\">₱0</span></dd></div>",
      "</dl></div>",
      "<p id=\"bill-note\" class=\"muted\">Invoice amounts for the month, excluding void. Collected is confirmed payments in that Philippine month.</p>",
      "</section></div>",
      "<section class=\"home-card\" id=\"dash-queues\" aria-labelledby=\"live-title\">",
      "<h2 id=\"live-title\">Live queues</h2><div class=\"dash-grid\">",
      "<article class=\"card\" id=\"dash-unprocessed\"><h3>Unprocessed Payments</h3><p class=\"muted\">Loading…</p></article>",
      "<article class=\"card\" id=\"dash-inbox\"><h3>Unreplied Messenger</h3><p class=\"muted\">Loading…</p></article>",
      "</div></section>",
      "<section class=\"home-card\" id=\"ops-extra\" aria-labelledby=\"ops-title\">",
      "<h2 id=\"ops-title\">Operations detail</h2>",
      "<div id=\"dash-attention\"></div><div id=\"dash-funnel\"></div><div id=\"dash-ops\"></div>",
      "<div id=\"tech-status\"><p class=\"muted\">Loading technician status…</p></div>",
      "<div id=\"soa-ready\"></div></section></div>"
    ].join("");

    function titled(id, title, svg, extra) {
      return "<div class=\"card-head\"><h2 id=\"" + id + "\"><span class=\"head-icon\">" + svg + "</span>" + title + "</h2>" + (extra || "") + "</div>";
    }
    function kpiButton(id, label, hint, svg) {
      return "<button type=\"button\" class=\"kpi\" id=\"" + id + "\" disabled><span class=\"kpi-icon\">" + svg + "</span><span class=\"kpi-copy\"><span class=\"kpi-label\">" + label + "</span><span class=\"kpi-value\"><span class=\"sk-block\">000</span></span><span class=\"kpi-trend\"><span class=\"sk-block\">trend</span></span></span><span class=\"sr-only\">" + hint + "</span></button>";
    }
    function qaButton(id, label, svg) {
      return "<button type=\"button\" class=\"qa\" id=\"" + id + "\"><span class=\"qa-icon\">" + svg + "</span><span>" + label + "</span></button>";
    }
  }

  function clearHomeBusy() {
    var home = document.getElementById("home");
    if (home) home.setAttribute("aria-busy", "false");
    var map = document.getElementById("coverage-map");
    if (map) map.classList.remove("skeleton-block");
  }

  function wireDashChrome() {
    var jumps = {
      "kpi-clients": function () {
        ui.masterQ = "";
        ui.masterAgent = "";
        flash("Opening Client Management.", true);
        go("masterlist");
      },
      "kpi-active": function () {
        ui.dbStage = "active";
        ui.stage = "all";
        flash("Opening customers in the Active stage.", true);
        go("customers");
      },
      "kpi-collected": function () {
        flash("Opening payments. Collections on the dashboard are confirmed payments.", true);
        go("payments");
      },
      "kpi-dues": function () {
        billingTab = "bills";
        billingPreset = { status: "open" };
        focusAfter = "bill-table";
        flash("Opening unpaid and pending bills.", true);
        go("billing");
      },
      "qa-add": function () {
        flash("Opening the add client form.", true);
        go("customer/new");
      },
      "qa-soa": function () {
        billingTab = "bills";
        focusAfter = "bill-table";
        flash("Opening Billing. Download SOA is on each bill.", true);
        go("billing");
      },
      "qa-pay": function () {
        focusAfter = "cash-form";
        flash("Opening the record cash payment form.", true);
        go("payments");
      },
      "qa-reports": function () {
        flash("Opening reports.", true);
        go("exec");
      }
    };
    Object.keys(jumps).forEach(function (id) {
      var button = document.getElementById(id);
      if (button) button.addEventListener("click", jumps[id]);
    });
    app.querySelectorAll("[data-range]").forEach(function (button) {
      var pressed = Number(button.getAttribute("data-range")) === dashDays;
      button.classList.toggle("is-on", pressed);
      button.setAttribute("aria-pressed", pressed ? "true" : "false");
      button.addEventListener("click", function () {
        dashDays = Number(button.getAttribute("data-range")) || 30;
        app.querySelectorAll("[data-range]").forEach(function (el) {
          var on = Number(el.getAttribute("data-range")) === dashDays;
          el.classList.toggle("is-on", on);
          el.setAttribute("aria-pressed", on ? "true" : "false");
        });
        var label = document.getElementById("chart-range-label");
        if (label) label.textContent = "Last " + dashDays + " days";
        paintChart();
      });
    });
    var rangeLabel = document.getElementById("chart-range-label");
    if (rangeLabel) rangeLabel.textContent = "Last " + dashDays + " days";
    var thisMonth = document.getElementById("month-this");
    var lastMonth = document.getElementById("month-last");
    var custom = document.getElementById("bill-custom");
    if (thisMonth) thisMonth.addEventListener("click", function () {
      dashMonth = manilaPeriod();
      flash("Billing summary for this month.", true);
      paintBilling();
    });
    if (lastMonth) lastMonth.addEventListener("click", function () {
      dashMonth = shiftPeriod(manilaPeriod(), -1);
      flash("Billing summary for last month.", true);
      paintBilling();
    });
    if (custom) custom.addEventListener("change", function () {
      if (!custom.value) return;
      dashMonth = custom.value;
      flash("Billing summary for " + custom.value + ".", true);
      dashCache = { at: 0, invoices: null, payments: null };
      renderDashboard();
    });
    var search = document.getElementById("recent-q");
    if (search) {
      search.value = recentUi.q;
      search.addEventListener("input", function () {
        recentUi.q = search.value.trim().toLowerCase();
        paintRecent();
      });
    }
    var chipHost = document.getElementById("recent-chips");
    if (chipHost) {
      chipHost.replaceChildren();
      [["all", "All"], ["active", "Active"], ["disconnected", "Disconnected"], ["other", "Other"]].forEach(function (item) {
        var button = document.createElement("button");
        button.type = "button";
        button.className = "chip";
        button.setAttribute("role", "tab");
        button.setAttribute("data-status", item[0]);
        button.setAttribute("aria-selected", item[0] === recentUi.status ? "true" : "false");
        if (item[0] === recentUi.status) button.classList.add("chip-on");
        button.textContent = item[1];
        button.addEventListener("click", function () {
          recentUi.status = item[0];
          paintRecent();
        });
        chipHost.appendChild(button);
      });
    }
    app.querySelectorAll("[data-sort]").forEach(function (button) {
      button.addEventListener("click", function () {
        var key = button.getAttribute("data-sort");
        if (recentUi.sort === key) recentUi.dir = recentUi.dir === "asc" ? "desc" : "asc";
        else {
          recentUi.sort = key;
          recentUi.dir = "asc";
        }
        paintRecent();
      });
    });
  }

  function paintKpis() {
    var customers = dashModel.customers || [];
    var month = manilaPeriod();
    var active = customers.filter(function (row) { return row.stage === "active"; }).length;
    var added = customers.filter(function (row) { return row.created_at && manilaPeriod(row.created_at) === month; }).length;
    var now = dashMonthTotals(month);
    var prev = dashMonthTotals(shiftPeriod(month, -1));
    var dues = 0;
    (dashModel.invoices || []).forEach(function (row) {
      if (isArchived(row.customers)) return;
      if (row.status === "unpaid" || row.status === "pending") dues += Number(row.amount) || 0;
    });
    setKpi("kpi-clients", customers.length.toLocaleString("en-PH"), "+" + added + " this month", added > 0);
    setKpi("kpi-active", active.toLocaleString("en-PH"), "", null);
    var trend = "";
    var up = null;
    if (prev.collected > 0) {
      var pct = Math.round(((now.collected - prev.collected) / prev.collected) * 100);
      trend = (pct > 0 ? "+" : "") + pct + "% vs last month";
      up = pct >= 0;
    }
    setKpi("kpi-collected", money(now.collected), trend, up);
    setKpi("kpi-dues", money(dues), "", null);
    ["kpi-clients", "kpi-active", "kpi-collected", "kpi-dues"].forEach(function (id) {
      var button = document.getElementById(id);
      if (button) button.disabled = false;
    });
  }

  function setKpi(id, value, trend, up) {
    var button = document.getElementById(id);
    if (!button) return;
    var valueEl = button.querySelector(".kpi-value");
    var trendEl = button.querySelector(".kpi-trend");
    var labelEl = button.querySelector(".kpi-label");
    if (valueEl) valueEl.textContent = value;
    if (trendEl) {
      trendEl.textContent = trend || "";
      trendEl.hidden = !trend;
      trendEl.classList.toggle("is-up", up === true);
      trendEl.classList.toggle("is-down", up === false);
    }
    var label = labelEl ? labelEl.textContent : "Metric";
    button.setAttribute("aria-label", label + " " + value + (trend ? ", " + trend : "") + ". Open the matching list.");
  }

  function paintChart() {
    if (!dashModel) return;
    var keys = dashDayKeys(dashDays);
    var signups = {};
    var pays = {};
    (dashModel.customers || []).forEach(function (row) {
      if (!row.created_at) return;
      var day = manilaDate(row.created_at);
      signups[day] = (signups[day] || 0) + 1;
    });
    (dashModel.payments || []).forEach(function (row) {
      if (row.status !== "confirmed" || isArchived(row.customers)) return;
      var day = manilaDate(row.confirmed_at || row.submitted_at);
      if (!day) return;
      pays[day] = (pays[day] || 0) + 1;
    });
    var labels = keys.map(dashShortDay);
    var signupData = keys.map(function (key) { return signups[key] || 0; });
    var payData = keys.map(function (key) { return pays[key] || 0; });
    var signupTotal = signupData.reduce(function (sum, n) { return sum + n; }, 0);
    var payTotal = payData.reduce(function (sum, n) { return sum + n; }, 0);
    var summary = document.getElementById("chart-summary");
    var sentence = "Last " + dashDays + " days: " + signupTotal + " new customer records and " + payTotal + " confirmed payments. Daily active connections are not stored.";
    if (summary) summary.textContent = sentence;
    var canvas = document.getElementById("net-chart");
    var fallback = document.getElementById("chart-fallback");
    if (!canvas || !window.Chart) {
      if (fallback) fallback.textContent = "Chart library did not load. " + sentence;
      return;
    }
    if (fallback) fallback.textContent = "";
    if (dashChart) dashChart.destroy();
    dashChart = new window.Chart(canvas, {
      type: "line",
      data: {
        labels: labels,
        datasets: [
          { label: "New signups", data: signupData, borderColor: "#d10000", backgroundColor: "rgba(209,0,0,0.12)", tension: 0.35, fill: true, pointRadius: 2, pointHoverRadius: 4 },
          { label: "Confirmed payments", data: payData, borderColor: "#1c1e21", backgroundColor: "transparent", tension: 0.35, fill: false, pointRadius: 2, pointHoverRadius: 4 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { position: "bottom", labels: { boxWidth: 12, color: "#1c1e21", font: { family: "Inter, Segoe UI, sans-serif" } } },
          tooltip: { callbacks: { label: function (ctx) { return ctx.dataset.label + ": " + ctx.parsed.y; } } }
        },
        scales: {
          x: { ticks: { color: "#5c6370", maxTicksLimit: dashDays > 30 ? 8 : 10 }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { color: "#5c6370", precision: 0 } }
        }
      }
    });
  }

  function dashPopup(row) {
    var box = document.createElement("div");
    box.className = "pin-pop";
    box.appendChild(dashEl("strong", "", dashTitle(row)));
    box.appendChild(dashEl("div", "", row.account_number ? "Account " + row.account_number : "No account number"));
    box.appendChild(dashEl("div", "", dashPlan(row)));
    var place = [row.sub_area, row.area].filter(function (part) { return !!part; }).join(", ");
    box.appendChild(dashEl("div", "", place || "No area on file"));
    box.appendChild(dashEl("div", "", dashStatus(row)));
    var link = document.createElement("a");
    link.href = "#customer/" + encodeURIComponent(row.id);
    link.textContent = "View customer";
    box.appendChild(link);
    return box;
  }

  function paintMap() {
    var note = document.getElementById("map-note");
    var list = document.getElementById("sitio-list");
    var host = document.getElementById("coverage-map");
    if (!host) return;
    if (!window.L) {
      if (note) note.textContent = "The map library did not load.";
      return;
    }
    if (!dashMap) {
      dashMap = window.L.map(host, { scrollWheelZoom: true }).setView([14.7128, 121.0912], 14);
      osmTiles().addTo(dashMap);
    }
    var drop = [];
    dashMap.eachLayer(function (layer) { if (!layer._url) drop.push(layer); });
    drop.forEach(function (layer) { dashMap.removeLayer(layer); });
    var customers = dashModel.customers || [];
    var pinned = customers.filter(dashHasCoord);
    var areas = dashModel.areas || [];
    var named = false;
    areas.forEach(function (poly) {
      var path = poly.path || [];
      if (!Array.isArray(path) || path.length < 3) return;
      var latlngs = [];
      path.forEach(function (point) {
        var lat = Number(point && point.lat);
        var lng = Number(point && point.lng);
        if (isFinite(lat) && isFinite(lng)) latlngs.push([lat, lng]);
      });
      if (latlngs.length < 3) return;
      if (/payatas\s*b/i.test(String(poly.area_name || ""))) named = true;
      var polygon = window.L.polygon(latlngs, { color: "#d10000", weight: 2, fillColor: "#d10000", fillOpacity: 0.12 }).addTo(dashMap);
      var tip = document.createElement("span");
      tip.textContent = poly.area_name || "Saved area";
      polygon.bindTooltip(tip);
    });
    if (!named) {
      var circle = window.L.circle([14.7128, 121.0912], { radius: 850, color: "#d10000", weight: 2, fillColor: "#d10000", fillOpacity: 0.16 }).addTo(dashMap);
      var label = document.createElement("span");
      label.textContent = "Payatas B";
      circle.bindTooltip(label, { permanent: true, direction: "center", className: "payatas-tip" });
    }
    if (pinned.length) {
      var cluster = window.L.markerClusterGroup ? window.L.markerClusterGroup({ chunkedLoading: true, maxClusterRadius: 42, showCoverageOnHover: false }) : window.L.layerGroup();
      pinned.forEach(function (row) {
        var marker = window.L.marker([Number(row.latitude), Number(row.longitude)]);
        marker.bindPopup(dashPopup(row));
        cluster.addLayer(marker);
      });
      dashMap.addLayer(cluster);
    }
    if (note) {
      var bits = [];
      bits.push(named ? "Saved Payatas B outline comes from the network map." : "The red circle is a map focus on Payatas B, not a surveyed boundary.");
      bits.push(pinned.length ? pinned.length + " of " + customers.length + " clients have stored coordinates and are shown as pins." : "No client coordinates are stored, so there are no pins. Addresses were not geocoded.");
      note.textContent = bits.join(" ");
    }
    if (list) {
      list.replaceChildren();
      if (!pinned.length) {
        list.appendChild(dashEl("h3", "", "Clients by area"));
        list.appendChild(dashEl("p", "muted", "Grouped by sub-area when it is filled in, otherwise by area."));
        var counts = {};
        customers.forEach(function (row) {
          var key = String(row.sub_area || "").trim() || String(row.area || "").trim() || "No area on file";
          counts[key] = (counts[key] || 0) + 1;
        });
        var keys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b); });
        var ul = document.createElement("ul");
        ul.className = "sitio-list";
        keys.forEach(function (key) {
          var li = document.createElement("li");
          li.appendChild(dashEl("span", "", key));
          li.appendChild(dashEl("strong", "", String(counts[key])));
          ul.appendChild(li);
        });
        list.appendChild(ul);
      }
    }
    setTimeout(function () { if (dashMap) dashMap.invalidateSize(); }, 80);
  }

  function paintRecent() {
    var body = document.getElementById("recent-body");
    var note = document.getElementById("recent-note");
    if (!body || !dashModel) return;
    app.querySelectorAll("#recent-chips [data-status]").forEach(function (button) {
      var on = button.getAttribute("data-status") === recentUi.status;
      button.classList.toggle("chip-on", on);
      button.setAttribute("aria-selected", on ? "true" : "false");
    });
    app.querySelectorAll("[data-sort]").forEach(function (button) {
      var key = button.getAttribute("data-sort");
      var on = recentUi.sort === key;
      button.setAttribute("aria-sort", on ? (recentUi.dir === "asc" ? "ascending" : "descending") : "none");
    });
    var q = recentUi.q;
    var rows = (dashModel.customers || []).filter(function (row) {
      if (recentUi.status !== "all" && dashStatusKey(row) !== recentUi.status) return false;
      if (!q) return true;
      var blob = [row.account_number, dashTitle(row), dashPlan(row), dashStatus(row)].join(" ").toLowerCase();
      return blob.indexOf(q) !== -1;
    });
    rows.sort(function (a, b) {
      var av = recentValue(a, recentUi.sort);
      var bv = recentValue(b, recentUi.sort);
      var diff = String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: "base" });
      return recentUi.dir === "desc" ? -diff : diff;
    });
    body.replaceChildren();
    if (!rows.length) {
      var empty = document.createElement("tr");
      var cell = document.createElement("td");
      cell.colSpan = 6;
      cell.textContent = "No clients match.";
      empty.appendChild(cell);
      body.appendChild(empty);
      if (note) note.textContent = "";
      return;
    }
    rows.forEach(function (row) {
      var tr = document.createElement("tr");
      [
        ["Account #", row.account_number || "—"],
        ["Client Name", dashTitle(row)],
        ["Plan", dashPlan(row)]
      ].forEach(function (pair) {
        var td = document.createElement("td");
        td.setAttribute("data-label", pair[0]);
        td.textContent = pair[1];
        tr.appendChild(td);
      });
      var statusCell = document.createElement("td");
      statusCell.setAttribute("data-label", "Status");
      var pill = document.createElement("span");
      pill.className = "status-pill pill-" + dashStatusKey(row);
      pill.textContent = dashStatus(row);
      statusCell.appendChild(pill);
      tr.appendChild(statusCell);
      var dueCell = document.createElement("td");
      dueCell.setAttribute("data-label", "Due Date");
      dueCell.textContent = dashDueLabel(row);
      tr.appendChild(dueCell);
      var action = document.createElement("td");
      action.setAttribute("data-label", "Action");
      var link = document.createElement("a");
      link.className = "btn secondary view-btn";
      link.href = "#customer/" + encodeURIComponent(row.id);
      link.textContent = "View";
      action.appendChild(link);
      tr.appendChild(action);
      body.appendChild(tr);
    });
    if (note) note.textContent = rows.length + " client" + (rows.length === 1 ? "" : "s") + ".";
  }

  function recentValue(row, key) {
    if (key === "account") return row.account_number || "";
    if (key === "name") return dashTitle(row);
    if (key === "plan") return dashPlan(row);
    if (key === "status") return dashStatus(row);
    if (key === "due") return dashDueSort(row);
    return row.created_at || "";
  }

  function paintBilling() {
    var rateEl = document.getElementById("bill-rate");
    var ring = document.getElementById("bill-ring");
    var billedEl = document.getElementById("bill-billed");
    var collectedEl = document.getElementById("bill-collected");
    var outEl = document.getElementById("bill-out");
    var note = document.getElementById("bill-note");
    if (!rateEl || !dashModel) return;
    var period = dashSelectedPeriod();
    var totals = dashMonthTotals(period);
    var rate = totals.billed > 0 ? totals.collected / totals.billed : null;
    if (billedEl) billedEl.textContent = money(totals.billed);
    if (collectedEl) collectedEl.textContent = money(totals.collected);
    if (outEl) outEl.textContent = money(totals.outstanding);
    rateEl.textContent = rate == null ? "—" : Math.round(rate * 100) + "%";
    var thisBtn = document.getElementById("month-this");
    var lastBtn = document.getElementById("month-last");
    var current = manilaPeriod();
    var previous = shiftPeriod(current, -1);
    if (thisBtn) {
      var onThis = period === current;
      thisBtn.classList.toggle("is-on", onThis);
      thisBtn.setAttribute("aria-pressed", onThis ? "true" : "false");
    }
    if (lastBtn) {
      var onLast = period === previous;
      lastBtn.classList.toggle("is-on", onLast);
      lastBtn.setAttribute("aria-pressed", onLast ? "true" : "false");
    }
    var custom = document.getElementById("bill-custom");
    if (custom && document.activeElement !== custom) custom.value = period;
    if (note) note.textContent = "Collection rate is confirmed payments divided by billed invoice amounts for " + (formatPeriodLabel(period) || period) + ", excluding void. Outstanding is unpaid and pending invoice amounts for that period. Collected can include payments for other periods.";
    if (!ring) return;
    var length = 2 * Math.PI * 46;
    ring.style.strokeDasharray = String(length);
    var visual = rate == null ? 0 : Math.max(0, Math.min(1, rate));
    var next = String(length * (1 - visual));
    if (ring.getAttribute("data-ready") !== "1") {
      ring.style.strokeDashoffset = String(length);
      ring.setAttribute("data-ready", "1");
      requestAnimationFrame(function () {
        requestAnimationFrame(function () { ring.style.strokeDashoffset = next; });
      });
    } else {
      ring.style.strokeDashoffset = next;
    }
  }

  function paintOps(repairs, proofs, refs, installs) {
    var attention = document.getElementById("dash-attention");
    var funnel = document.getElementById("dash-funnel");
    var ops = document.getElementById("dash-ops");
    var soa = document.getElementById("soa-ready");
    if (!attention || !dashModel) return;
    var invoices = (dashModel.invoices || []).filter(function (row) { return !isArchived(row.customers); });
    var payments = dashModel.payments || [];
    var customers = dashModel.customers || [];
    var today = manilaDate();
    var todayTotal = payments.filter(function (row) {
      return row.status === "confirmed" && !isArchived(row.customers) && manilaDate(row.confirmed_at || row.submitted_at) === today;
    }).reduce(function (sum, row) { return sum + Number(row.amount || 0); }, 0);
    var pendingPays = payments.filter(function (row) { return row.status === "pending" && !isArchived(row.customers); }).length;
    var dueSoon = invoices.filter(function (row) {
      if (row.status !== "unpaid" && row.status !== "pending") return false;
      if (!row.due_date) return false;
      var start = new Date(today + "T00:00:00");
      var due = new Date(String(row.due_date).slice(0, 10) + "T00:00:00");
      var end = new Date(start.getTime());
      end.setDate(end.getDate() + 10);
      return due >= start && due <= end;
    });
    var openRepairs = (repairs || []).filter(function (row) { return row.status !== "resolved"; }).length;
    var unmatched = (proofs || []).filter(function (row) { return row.status !== "processed"; }).length;
    var openRefs = (refs || []).filter(function (row) { return row.status !== "processed" && !row.duplicate_flag; }).length;
    var openInstalls = (installs || []).filter(function (row) { return row.status !== "Closed - Resolved"; }).length;
    attention.replaceChildren();
    attention.appendChild(dashEl("h3", "", "Needs attention"));
    var links = [
      [todayTotal ? "Today's collection " + money(todayTotal) : "No collection recorded today", "#payments"],
      [pendingPays + " pending payment" + (pendingPays === 1 ? "" : "s"), "#payments"],
      [unmatched + " unmatched proof" + (unmatched === 1 ? "" : "s"), "#logbook"],
      [openRefs + " unprocessed GCash ref" + (openRefs === 1 ? "" : "s"), "#gcash"],
      [dueSoon.length + " bill" + (dueSoon.length === 1 ? "" : "s") + " due in 10 days", "#billing"],
      [openRepairs + " open repair" + (openRepairs === 1 ? "" : "s"), "#repairs"],
      [openInstalls + " open install ticket" + (openInstalls === 1 ? "" : "s"), "#tickets"]
    ];
    var list = document.createElement("ul");
    list.className = "ops-links";
    links.forEach(function (item) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = item[1];
      a.textContent = item[0];
      li.appendChild(a);
      list.appendChild(li);
    });
    attention.appendChild(list);
    funnel.replaceChildren();
    funnel.appendChild(dashEl("h3", "", "Customers by stage"));
    var row = document.createElement("div");
    row.className = "dash-funnel";
    var stageCounts = {};
    customers.forEach(function (person) { stageCounts[person.stage] = (stageCounts[person.stage] || 0) + 1; });
    STAGES.forEach(function (stage) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "funnel-step";
      button.appendChild(dashEl("span", "stat-value", String(stageCounts[stage.id] || 0)));
      button.appendChild(dashEl("span", "stat-label", stage.label));
      button.addEventListener("click", function () {
        ui.dbStage = stage.id;
        ui.stage = "all";
        flash("Opening " + stage.label + " customers.", true);
        go("customers");
      });
      row.appendChild(button);
    });
    funnel.appendChild(row);
    if (ops) ops.replaceChildren();
    if (!soa) return;
    soa.replaceChildren();
    soa.appendChild(dashEl("h3", "", "SOA ready to send"));
    soa.appendChild(dashEl("p", "muted", "Bills due within 10 days. Copy the message, then send it on the Facebook page. This is not sent automatically."));
    if (!dueSoon.length) {
      soa.appendChild(dashEl("p", "muted", "No SOA is due in the next 10 days."));
      return;
    }
    dueSoon.forEach(function (bill) {
      var person = bill.customers || {};
      var newest = window.FiberBroSoa ? FiberBroSoa.newestOpenId(invoices, bill.customer_id) : "";
      var dueAmount = window.FiberBroSoa ? FiberBroSoa.dueFor(bill, payments, newest) : Number(bill.amount) || 0;
      var message = "Hi " + (person.name || "customer") + ", here is your SOA for " + (bill.period_label || formatPeriodLabel(bill.period) || "") + ". Bill " + (bill.bill_number || "—") + ". Amount " + money(dueAmount) + ". Due " + (bill.due_date || "—") + ". Please pay by GCash. Thank you, FiberBro.";
      var line = document.createElement("p");
      line.appendChild(dashEl("strong", "", person.name || "Customer"));
      line.appendChild(document.createTextNode(" · " + (bill.period_label || formatPeriodLabel(bill.period) || "") + " · " + money(bill.amount) + " "));
      var button = document.createElement("button");
      button.type = "button";
      button.className = "btn secondary";
      button.textContent = "Copy message";
      button.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(message).then(function () { flash("Message copied.", true); }, function () { flash("Could not copy the message."); });
        } else {
          flash("Could not copy the message.");
        }
      });
      line.appendChild(button);
      soa.appendChild(line);
    });
  }

  function renderDashboard() {
    var gen = viewGen;
    destroyDashWidgets();
    dashModel = null;
    document.body.classList.add("dash-home");
    shell(dashSkeleton());
    wireDashChrome();
    maybeGenerateBills();
    var monthNow = manilaPeriod();
    var monthPrev = shiftPeriod(monthNow, -1);
    var selectedMonth = dashSelectedPeriod();
    var chartFrom = addIsoDays(manilaDate(), -Math.max(dashDays, 62));
    var payFrom = chartFrom;
    if ((monthPrev + "-01") < payFrom) payFrom = monthPrev + "-01";
    if ((selectedMonth + "-01") < payFrom) payFrom = selectedMonth + "-01";
    var invoiceJob = (dashCache.invoices && Date.now() - dashCache.at < 60000)
      ? Promise.resolve({ data: dashCache.invoices, error: null })
      : allRows(function (from, to) {
        return db.from("invoices").select("id, customer_id, status, amount, previous_balance, period, due_date, period_label, bill_number, customers(name, account_number, stage)").or("status.eq.unpaid,status.eq.pending,period.eq." + monthNow + ",period.eq." + monthPrev + ",period.eq." + selectedMonth).order("id").range(from, to);
      }, gen);
    var paymentJob = (dashCache.payments && Date.now() - dashCache.at < 60000)
      ? Promise.resolve({ data: dashCache.payments, error: null })
      : allRows(function (from, to) {
        return db.from("payments").select("status, amount, invoice_id, submitted_at, confirmed_at, customers(stage)").or("status.eq.pending,confirmed_at.gte." + payFrom + ",submitted_at.gte." + payFrom).order("id").range(from, to);
      }, gen);
    Promise.all([
      loadRoster().then(function () { return { data: cachedCustomers(), error: null }; }),
      invoiceJob,
      paymentJob,
      db.from("repair_tickets").select("status"),
      db.from("virtual_logbook").select("status").then(function (r) { return r.error ? { data: [] } : r; }).catch(function () { return { data: [] }; }),
      db.from("gcash_refs").select("status, duplicate_flag").then(function (r) { return r.error ? { data: [] } : r; }).catch(function () { return { data: [] }; }),
      db.from("ops_tickets").select("status").eq("ticket_type", "INSTALLATION").then(function (r) { return r.error ? { data: [] } : r; }).catch(function () { return { data: [] }; }),
      db.from("area_polygons").select("area_name, path").then(function (r) { return r.error ? { data: [] } : r; }).catch(function () { return { data: [] }; })
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error) throw parts[0].error;
      if (parts[1].error) throw parts[1].error;
      if (parts[2].error) throw parts[2].error;
      if (parts[3].error) throw parts[3].error;
      dashCache = { at: Date.now(), invoices: parts[1].data || [], payments: parts[2].data || [] };
      dashModel = {
        customers: (parts[0].data || []).filter(function (row) { return !isArchived(row); }),
        invoices: parts[1].data || [],
        payments: parts[2].data || [],
        areas: parts[7].data || []
      };
      clearHomeBusy();
      paintKpis();
      paintChart();
      paintMap();
      paintRecent();
      paintBilling();
      paintOps(parts[3].data || [], parts[4].data || [], parts[5].data || [], parts[6].data || []);
      paintTechStatus(gen);
      startDashLive(gen);
    }).catch(function (error) {
      if (gen !== viewGen) return;
      clearHomeBusy();
      var note = document.getElementById("home-error");
      if (note) note.textContent = errText(error);
      flash(errText(error));
    });
  }

  function paintTechStatus(gen) {
    var box = document.getElementById("tech-status");
    if (!box) return;
    Promise.all([
      db.rpc("tech_board"),
      db.from("ops_tickets").select("assigned_to, ticket_no, status, created_at, resolved_at")
    ]).then(function (parts) {
      var host = document.getElementById("tech-status");
      if (gen !== viewGen || !host) return;
      host.replaceChildren();
      host.appendChild(dashEl("h2", "", "Tech status"));
      if (parts[0].error) {
        host.appendChild(dashEl("p", "", errText(parts[0].error)));
        return;
      }
      host.appendChild(dashEl("p", "muted", "Work status from the live board. Current ticket is the open job assigned to them. Resolved today counts closed tickets."));
      var board = parts[0].data || [];
      if (!Array.isArray(board)) board = [];
      var jobs = parts[1].error ? [] : (parts[1].data || []);
      var today = manilaDate();
      var counts = {};
      jobs.forEach(function (row) {
        if (row.status === "Closed - Resolved" && row.resolved_at && manilaDate(row.resolved_at) === today && row.assigned_to) {
          counts[row.assigned_to] = (counts[row.assigned_to] || 0) + 1;
        }
      });
      var max = 1;
      Object.keys(counts).forEach(function (id) { if (counts[id] > max) max = counts[id]; });
      var grid = document.createElement("div");
      grid.className = "dash-grid";
      if (!board.length) grid.appendChild(dashEl("p", "muted", "No technicians."));
      board.forEach(function (row) {
        var current = jobs.filter(function (job) {
          return job.assigned_to === row.id && job.status !== "Closed - Resolved";
        })[0];
        var hours = "";
        if (current && current.created_at) {
          var diff = Date.now() - new Date(current.created_at).getTime();
          if (isFinite(diff) && diff > 0) hours = Math.floor(diff / 3600000) + "h";
        }
        var card = document.createElement("article");
        card.className = "stat-card dash-card";
        var inner = document.createElement("div");
        inner.appendChild(dashEl("p", "stat-label", row.name || "Tech"));
        inner.appendChild(dashEl("p", "stat-value", row.status || "—"));
        inner.appendChild(dashEl("p", "muted", current ? (current.ticket_no + (hours ? " · " + hours : "")) : "No open ticket"));
        card.appendChild(inner);
        grid.appendChild(card);
      });
      host.appendChild(grid);
      host.appendChild(dashEl("h3", "", "Resolved today"));
      if (!board.length) {
        host.appendChild(dashEl("p", "muted", "None yet."));
        return;
      }
      board.forEach(function (row) {
        var n = counts[row.id] || 0;
        host.appendChild(dashEl("p", "muted", (row.name || "Tech") + " · " + n));
        var bar = document.createElement("div");
        bar.className = "tech-bar";
        var span = document.createElement("span");
        span.style.width = Math.round((n / max) * 100) + "%";
        bar.appendChild(span);
        host.appendChild(bar);
      });
    });
  }

  function ledgerEvents(invoices, payments) {
    var events = [];
    (invoices || []).forEach(function (inv) {
      if (inv.status === "void") return;
      events.push({
        at: inv.created_at || inv.due_date || "",
        kind: "Bill",
        label: formatPeriodLabel(inv.period) || inv.period || "",
        method: "",
        status: inv.status || "",
        charge: Number(inv.amount) || 0,
        credit: 0
      });
    });
    (payments || []).forEach(function (pay) {
      events.push({
        at: pay.confirmed_at || pay.submitted_at || "",
        kind: "Payment",
        label: pay.reference_no || "",
        method: pay.method || "",
        status: pay.status || "",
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
    return events;
  }

  function historyCard(customer) {
    var events = ledgerEvents(state.invoices, state.pays);
    var credit = 0;
    if (events.length) credit = Math.max(0, -events[events.length - 1].balance);
    var years = [];
    events.forEach(function (event) {
      var year = String(event.at).slice(0, 4);
      if (year && years.indexOf(year) === -1) years.push(year);
    });
    var rows = events.map(function (event) {
      return "<tr data-year=\"" + esc(String(event.at).slice(0, 4)) + "\" data-month=\"" + esc(String(event.at).slice(5, 7)) + "\" data-method=\"" + esc(event.method) + "\">" +
        "<td data-label=\"When\">" + esc(manilaTime(event.at) || String(event.at).slice(0, 10) || "—") + "</td>" +
        "<td data-label=\"Type\">" + esc(event.kind) + " " + esc(event.label) + "</td>" +
        "<td data-label=\"Method\">" + esc(event.method || "—") + "</td>" +
        "<td data-label=\"Status\">" + statusPill(event.status) + "</td>" +
        "<td data-label=\"Charge\">" + (event.charge ? esc(money(event.charge)) : "—") + "</td>" +
        "<td data-label=\"Credit\">" + (event.credit ? esc(money(event.credit)) : "—") + "</td>" +
        "<td data-label=\"Balance\">" + esc(money(event.balance)) + "</td></tr>";
    }).join("");
    return formCard("Transaction history",
      "<p class=\"muted\">Running balance counts bills and confirmed payments. Wallet credit is overpayment carried forward. Stored wallet credit: " + esc(money(customer.wallet_credit || 0)) + ". Computed from this list: " + esc(money(credit)) + ".</p>" +
      "<div class=\"filters\"><select id=\"history-year\"><option value=\"\">All years</option>" + years.map(function (year) { return "<option>" + esc(year) + "</option>"; }).join("") + "</select>" +
      "<select id=\"history-month\"><option value=\"\">All months</option>" + ["01","02","03","04","05","06","07","08","09","10","11","12"].map(function (month) { return "<option value=\"" + month + "\">" + month + "</option>"; }).join("") + "</select>" +
      "<select id=\"history-method\"><option value=\"\">All methods</option><option>gcash</option><option>maya</option><option>bank</option><option>cash</option><option>other</option></select></div>" +
      "<div class=\"table-card fb-table\"><table id=\"history-table\"><thead><tr><th>When</th><th>Type</th><th>Method</th><th>Status</th><th>Charge</th><th>Credit</th><th>Balance</th></tr></thead><tbody>" +
      (rows || "<tr><td colspan=\"7\">No transactions yet.</td></tr>") + "</tbody></table></div>");
  }

  function wireHistory() {
    var table = document.getElementById("history-table");
    if (!table) return;
    function apply() {
      var year = document.getElementById("history-year").value;
      var month = document.getElementById("history-month").value;
      var method = document.getElementById("history-method").value;
      table.querySelectorAll("tbody tr").forEach(function (row) {
        if (!row.getAttribute("data-year")) return;
        row.hidden = (year && row.getAttribute("data-year") !== year) ||
          (month && row.getAttribute("data-month") !== month) ||
          (method && row.getAttribute("data-method") !== method);
      });
    }
    ["history-year", "history-month", "history-method"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("change", apply);
    });
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector("script[src=\"" + src + "\"]");
      if (existing) {
        if (existing.getAttribute("data-loaded") === "1") return resolve();
        existing.addEventListener("load", function () { resolve(); });
        existing.addEventListener("error", reject);
        return;
      }
      var script = document.createElement("script");
      script.src = src;
      script.onload = function () { script.setAttribute("data-loaded", "1"); resolve(); };
      script.onerror = function () { reject(new Error("Could not load " + src)); };
      document.head.appendChild(script);
    });
  }

  var CHART_SRC = "/assets/vendor/chart.umd.js?v=20261208d";
  var CHART_SRI = "sha384-zYPBGXwO4633CABX/5Spf6emCKUJCfoOkhOMYyxMsatqQZPnDblmmOewfjsIVWCM";

  function ensureChart() {
    if (window.Chart) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector("script[src^=\"/assets/vendor/chart.umd.js\"]");
      if (existing) {
        if (window.Chart || existing.getAttribute("data-loaded") === "1") return resolve();
        existing.addEventListener("load", function () { resolve(); });
        existing.addEventListener("error", function () { reject(new Error("Could not load Chart.js")); });
        return;
      }
      var script = document.createElement("script");
      script.src = CHART_SRC;
      script.integrity = CHART_SRI;
      script.crossOrigin = "anonymous";
      script.onload = function () { script.setAttribute("data-loaded", "1"); resolve(); };
      script.onerror = function () { reject(new Error("Could not load Chart.js")); };
      document.head.appendChild(script);
    });
  }

  function dayStart(value) {
    var date = value ? new Date(value) : new Date();
    if (isNaN(date.getTime()) && value) date = new Date(String(value).slice(0, 10) + "T00:00:00");
    date.setHours(0, 0, 0, 0);
    return date;
  }

  function billTiming(row, graceDays) {
    if (row.status === "paid" || row.status === "void") return row.status;
    if (!row.due_date) return "unpaid";
    var due = dayStart(row.due_date);
    var today = dayStart();
    if (due >= today) return "unpaid";
    var graceEnd = new Date(due.getTime());
    graceEnd.setDate(graceEnd.getDate() + graceDays);
    if (today <= graceEnd) return "grace";
    return "overdue";
  }

  function renderBilling() {
    var gen = viewGen;
    if (!billingLoad.period) billingLoad.period = manilaPeriod();
    if (!billingLoad.shown) billingLoad.shown = LIST_PAGE;
    var loadPeriod = billingLoad.period;
    var loadAll = !!billingLoad.allHistory;
    shell("<section class=\"panel\"><h1>Billing / SOA</h1><p class=\"muted\">Loading bills…</p></section>");
    function invoiceQuery(select) {
      return allRows(function (from, to) {
        var q = db.from("invoices").select(select).order("due_date", { ascending: true }).order("id", { ascending: true });
        if (!loadAll) q = q.or("period.eq." + loadPeriod + ",status.eq.unpaid,status.eq.pending");
        return q.range(from, to);
      }, gen);
    }
    Promise.all([
      invoiceQuery("*, customers(id, name, account_number, facebook_name, fb_account, messenger_match, messenger_psid, messenger_last_interaction_at, email, email_address, stage, plan, plan_speed, address, monthly_bill, price, for_disconnection, balance_status, total_balance)"),
      loadAll ? allRows(function (from, to) {
        return db.from("payments").select("*, customers(name, account_number, stage), invoices(period, id)").order("submitted_at", { ascending: false }).order("id", { ascending: false }).range(from, to);
      }, gen) : Promise.resolve({ data: [], error: null, scoped: true }),
      db.from("app_settings").select("key, value").in("key", ["grace_days"])
    ]).then(function (parts) {
      if (parts[0].error && String(parts[0].error.message || "").indexOf("messenger_last_interaction_at") !== -1) {
        return invoiceQuery("*, customers(id, name, account_number, facebook_name, fb_account, messenger_match, stage, plan, plan_speed, address, monthly_bill, price, for_disconnection, balance_status, total_balance)").then(function (fallback) {
          parts[0] = fallback;
          return parts;
        });
      }
      return parts;
    }).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error) return showLoadError("Billing / SOA", parts[0].error, renderBilling);
      var invoices = (parts[0].data || []).filter(function (row) { return !isArchived(row.customers); });
      if (!loadAll) {
        return loadPaymentsForInvoices(invoices.map(function (row) { return row.id; }), gen).then(function (pay) {
          parts[1] = pay;
          return parts;
        });
      }
      return parts;
    }).then(function (parts) {
      if (gen !== viewGen || !parts || !parts[0]) return;
      if (parts[0].error) return showLoadError("Billing / SOA", parts[0].error, renderBilling);
      var invoices = (parts[0].data || []).filter(function (row) { return !isArchived(row.customers); });
      var payments = parts[1].error ? [] : (parts[1].data || []).filter(function (row) { return !row.customers || !isArchived(row.customers); });
      var graceDays = 3;
      ((parts[2].data) || []).forEach(function (row) {
        if (row.key === "grace_days" && Number(row.value) > 0) graceDays = Number(row.value);
      });
      var today = dayStart();
      invoices.forEach(function (row) { row._bucket = billTiming(row, graceDays); });
      var paidMap = {};
      payments.forEach(function (pay) {
        if (pay.status !== "confirmed" || !pay.invoice_id) return;
        paidMap[pay.invoice_id] = (paidMap[pay.invoice_id] || 0) + Number(pay.amount || 0);
      });
      var newestOpen = {};
      invoices.forEach(function (row) {
        if (row.status !== "unpaid" && row.status !== "pending") return;
        var current = newestOpen[row.customer_id];
        if (!current || String(row.period || "") > String(current.period || "")) newestOpen[row.customer_id] = row;
      });
      function rowDue(row) {
        var key = String(row.status || "").toLowerCase();
        if (key === "void" || key === "paid") return 0;
        var newest = newestOpen[row.customer_id];
        var old = newest && newest.id === row.id ? (Number(row.previous_balance) || 0) : 0;
        return Math.max(0, (Number(row.amount) || 0) + old - (paidMap[row.id] || 0));
      }
      function sumOf(list) {
        return list.reduce(function (sum, row) { return sum + rowDue(row); }, 0);
      }
      var overdue = invoices.filter(function (row) { return row._bucket === "overdue"; });
      var grace = invoices.filter(function (row) { return row._bucket === "grace"; });
      var notDue = invoices.filter(function (row) { return row._bucket === "unpaid"; });
      var cards = [
        ["Overdue", overdue.length + " · " + money(sumOf(overdue))],
        ["Grace period", grace.length + " · " + money(sumOf(grace))],
        ["Unpaid, not yet due", notDue.length + " · " + money(sumOf(notDue))]
      ].map(function (card) {
        return "<article class=\"stat-card\"><div><p class=\"stat-label\">" + esc(card[0]) + "</p><p class=\"stat-value\">" + esc(card[1]) + "</p></div></article>";
      }).join("");
      var years = [];
      invoices.forEach(function (row) {
        var year = String(row.period || row.due_date || "").slice(0, 4);
        if (year && years.indexOf(year) === -1) years.push(year);
      });
      years.sort();
      function searchBlob(row) {
        var person = row.customers || {};
        return ((person.name || "") + " " + (person.facebook_name || "") + " " + (person.fb_account || "") + " " + messengerStatusLabel(person.messenger_match) + " " + (person.account_number || "") + " " + (row.period || "") + " " + (row.id || "")).toLowerCase();
      }
      function billTone(row) {
        var person = row.customers || {};
        if (person.for_disconnection) return ["disconnected", "Disconnected"];
        if (row.status === "paid") return ["paid", "Paid"];
        if (row.status === "void") return ["unassigned", "Void"];
        return ["due", "With balance"];
      }
      function facebookLabel(person) {
        var text = String((person && (person.facebook_name || person.fb_account)) || "").trim();
        return text || "—";
      }
      function messengerStatusLabel(match) {
        if (match === "ambiguous" || match === "duplicate") return "duplicate FB name";
        if (match === "matched" || match === "stored_psid" || match === "facebook_name" || match === "customer_name") return "matched";
        return "no match";
      }
      function facebookCell(person, row) {
        return esc(facebookLabel(person)) + "<br><span class=\"muted\">" + esc(messengerStatusLabel(person && person.messenger_match)) + "</span>" + messengerWindowCell(person, {
          period: row && row.period,
          amount: money(rowDue(row)),
          due: row && row.due_date
        });
      }
      function billRow(row) {
        var person = row.customers || {};
        var tone = billTone(row);
        return "<tr class=\"tone-row tone-" + tone[0] + "\" data-search=\"" + esc(searchBlob(row)) + "\" data-status=\"" + esc(row.status) + "\" data-period=\"" + esc(row.period) + "\" data-month=\"" + esc(String(row.period || row.due_date || "").slice(5, 7)) + "\" data-year=\"" + esc(String(row.period || row.due_date || "").slice(0, 4)) + "\" data-bucket=\"" + esc(row._bucket) + "\">" +
          "<td data-label=\"Customer\">" + esc(person.name || "") + "<br><span class=\"muted\">" + esc(person.account_number || "") + "</span></td>" +
          "<td data-label=\"Facebook name\">" + facebookCell(person, row) + "</td>" +
          "<td data-label=\"Period\">" + esc(formatPeriodLabel(row.period) || row.period || "") + "</td><td data-label=\"Amount\">" + esc(money(row.amount)) + "</td>" +
          "<td data-label=\"Old balance\">" + esc(money(row.previous_balance || 0)) + (newestOpen[row.customer_id] && newestOpen[row.customer_id].id !== row.id && Number(row.previous_balance) ? " <span class=\"muted\">on newer bill</span>" : "") + "</td>" +
          "<td data-label=\"Total due\">" + esc(money(rowDue(row))) + "</td>" +
          "<td data-label=\"Due\">" + esc(row.due_date || "—") + "</td><td data-label=\"Status\">" + toneChip(tone[0], tone[1]) + " " + statusPill(row._bucket === "grace" || row._bucket === "overdue" ? row._bucket : row.status) + "</td>" +
          "<td data-label=\"\">" +
          "<button type=\"button\" class=\"btn secondary\" data-soa=\"" + esc(person.id || row.customer_id) + "\" data-invoice=\"" + row.id + "\">Download SOA</button> " +
          "<button type=\"button\" class=\"btn secondary\" data-send-soa=\"" + esc(row.id) + "\">Send SOA</button> " +
          "<span class=\"muted\" id=\"soa-send-" + esc(row.id) + "\"></span> " +
          (row.status === "void" ? "" : "<button type=\"button\" class=\"btn secondary\" data-void=\"" + row.id + "\">Void</button>") +
          "</td></tr>";
      }
      var dueRows = invoices.filter(function (row) {
        return (row.status === "unpaid" || row.status === "pending") && row.due_date && dayStart(row.due_date) >= today;
      }).slice().sort(function (a, b) { return String(a.due_date).localeCompare(String(b.due_date)); });
      var monthNow = manilaPeriod();
      var tabs = Object.keys(BILLING_TABS).map(function (tab) {
        return "<button type=\"button\" data-bill-tab=\"" + tab + "\"" + (billingTab === tab ? " class=\"active\"" : "") + ">" + BILLING_TABS[tab] + "</button>";
      }).join("");
      shell("<section class=\"panel\"><h1>Billing / SOA</h1><div class=\"stat-grid\">" + cards + "</div>" +
        "<p class=\"muted\">Grace period is " + graceDays + " day(s) after the due date. Change it under Settings.</p>" +
        manualSection("billing",
          "<div class=\"toolbar\"><button type=\"button\" class=\"btn\" id=\"generate-bills\">Generate bills for</button><input id=\"generate-period\" type=\"month\" value=\"" + monthNow + "\"><button type=\"button\" class=\"btn secondary\" id=\"soa-match\">Match Messenger IDs</button></div>" +
          "<p class=\"muted\" id=\"soa-match-note\"></p>" +
          "<form id=\"add-bill\" class=\"grid two\">" +
          "<div class=\"field\"><label for=\"bill-customer\">Customer</label><select id=\"bill-customer\" required><option value=\"\">Select</option>" + customerChoices() + "</select></div>" +
          "<div class=\"field\"><label for=\"bill-period\">Period</label><input id=\"bill-period\" type=\"month\" required value=\"" + monthNow + "\"></div>" +
          "<div class=\"field\"><label for=\"bill-amount\">Amount</label><input id=\"bill-amount\" type=\"number\" min=\"0\" step=\"0.01\" required></div>" +
          "<div class=\"field\"><label for=\"bill-due\">Due date</label><input id=\"bill-due\" type=\"date\"></div>" +
          "<button class=\"btn\" type=\"submit\">Add bill</button></form>"
        ) + "</section>" +
        "<div class=\"tabs\" id=\"bill-tabs\">" + tabs + "</div>" +
        "<div class=\"filters\"><input id=\"bill-period-load\" type=\"month\" value=\"" + esc(loadPeriod) + "\" aria-label=\"Billing period\">" +
        "<button type=\"button\" class=\"btn secondary\" id=\"bill-load-period\">Load period</button>" +
        (loadAll ? "<span class=\"muted\">Showing all history.</span>" : "<button type=\"button\" class=\"btn secondary\" id=\"bill-load-all\">Load all history</button>") +
        "<input id=\"bill-q\" placeholder=\"Search name, account, or bill number\">" +
        "<select id=\"bill-status\"><option value=\"\">All statuses</option><option value=\"open\">unpaid or pending</option><option>unpaid</option><option>pending</option><option>paid</option><option>void</option><option>grace</option><option>overdue</option></select>" +
        "<select id=\"bill-month\"><option value=\"\">All months</option>" + ["01","02","03","04","05","06","07","08","09","10","11","12"].map(function (month) { return "<option value=\"" + month + "\">" + month + "</option>"; }).join("") + "</select>" +
        "<select id=\"bill-year\"><option value=\"\">All years</option>" + years.map(function (year) { return "<option>" + esc(year) + "</option>"; }).join("") + "</select></div>" +
        "<p class=\"muted\">" + (loadAll ? "All billing history is loaded." : "Showing " + (formatPeriodLabel(loadPeriod) || loadPeriod) + " plus unpaid or pending bills. Load all history for older paid bills.") + "</p>" +
        toneLegend([["paid", "Paid"], ["due", "With balance"], ["disconnected", "Disconnected"]]) +
        "<div class=\"table-card fb-table\" id=\"pane-bills\"" + (billingTab === "bills" ? "" : " hidden") + "><table id=\"bill-table\"><thead><tr><th>Customer</th><th>Facebook name</th><th>Period</th><th>Amount</th><th>Old balance</th><th>Total due</th><th>Due</th><th>Status</th><th></th></tr></thead><tbody>" +
        (invoices.slice(0, billingLoad.shown).map(billRow).join("") || "<tr><td colspan=\"9\">No bills yet.</td></tr>") + "</tbody></table>" +
        moreButtons(Math.min(billingLoad.shown, invoices.length), invoices.length, "bill-more", "bill-all") + "</div>" +
        "<div class=\"table-card fb-table\" id=\"pane-due\"" + (billingTab === "due" ? "" : " hidden") + "><table id=\"bill-due-table\"><thead><tr><th>Customer</th><th>Facebook name</th><th>Period</th><th>Amount</th><th>Old balance</th><th>Total due</th><th>Due</th><th>Status</th><th></th></tr></thead><tbody>" +
        (dueRows.slice(0, billingLoad.shown).map(billRow).join("") || "<tr><td colspan=\"9\">No upcoming due dates.</td></tr>") + "</tbody></table></div>" +
        "<section class=\"panel\" id=\"soa-log\"><h2>SOA Messenger log</h2><p class=\"muted\">Loading…</p></section>");
      if (parts[1].error) flash("Payments could not be loaded. Apply supabase/migrations/20261119_finance_billing.sql if reject reasons are missing. " + errText(parts[1].error));
      document.getElementById("bill-customer").onchange = function (event) {
        var row = state.customers.filter(function (item) { return item.id === event.target.value; })[0];
        if (row) document.getElementById("bill-amount").value = row.monthly_bill || row.price || "";
      };
      document.getElementById("add-bill").onsubmit = function (event) {
        event.preventDefault();
        db.from("invoices").insert({
          customer_id: document.getElementById("bill-customer").value,
          period: document.getElementById("bill-period").value,
          amount: Number(document.getElementById("bill-amount").value),
          due_date: document.getElementById("bill-due").value || null,
          status: "unpaid",
          created_by: sessionEmail
        }).then(function (insert) {
          if (insert.error) return flash(errText(insert.error));
          flash("Bill added.", true);
          renderBilling();
        });
      };
      document.getElementById("generate-bills").onclick = function () {
        db.rpc("generate_invoices", { p_period: document.getElementById("generate-period").value }).then(function (rpc) {
          if (rpc.error) return flash(errText(rpc.error));
          flash("Generated " + (rpc.data || 0) + " bill(s).", true);
          renderBilling();
        });
      };
      document.querySelectorAll("[data-bill-tab]").forEach(function (button) {
        button.onclick = function () {
          rememberBillingTab(button.getAttribute("data-bill-tab"));
          Object.keys(BILLING_TABS).forEach(function (tab) {
            var pane = document.getElementById("pane-" + tab);
            if (pane) pane.hidden = tab !== billingTab;
            if (button.parentNode) {
              button.parentNode.querySelectorAll("button").forEach(function (el) { el.classList.toggle("active", el === button); });
            }
          });
        };
      });
      function billMatches(row) {
        var q = document.getElementById("bill-q") ? document.getElementById("bill-q").value.trim().toLowerCase() : "";
        var status = document.getElementById("bill-status") ? document.getElementById("bill-status").value : "";
        var month = document.getElementById("bill-month") ? document.getElementById("bill-month").value : "";
        var year = document.getElementById("bill-year") ? document.getElementById("bill-year").value : "";
        var statusOk = !status || (status === "open" ? (row.status === "unpaid" || row.status === "pending") : (row.status === status || row._bucket === status));
        var monthOk = !month || String(row.period || row.due_date || "").slice(5, 7) === month;
        var yearOk = !year || String(row.period || row.due_date || "").slice(0, 4) === year;
        return (!q || searchBlob(row).indexOf(q) !== -1) && statusOk && monthOk && yearOk;
      }
      function paintBillTables() {
        var visible = invoices.filter(billMatches);
        var visibleDue = dueRows.filter(billMatches);
        var billBody = document.querySelector("#bill-table tbody");
        var dueBody = document.querySelector("#bill-due-table tbody");
        if (billBody) billBody.innerHTML = visible.slice(0, billingLoad.shown).map(billRow).join("") || "<tr><td colspan=\"9\">No bills yet.</td></tr>";
        if (dueBody) dueBody.innerHTML = visibleDue.slice(0, billingLoad.shown).map(billRow).join("") || "<tr><td colspan=\"9\">No upcoming due dates.</td></tr>";
        var moreHost = document.querySelector("#pane-bills .list-more") || document.querySelector("#pane-bills > .muted");
        if (moreHost) moreHost.outerHTML = moreButtons(Math.min(billingLoad.shown, visible.length), visible.length, "bill-more", "bill-all");
        wireBillActions();
        var moreBtn = document.getElementById("bill-more");
        var allBtn = document.getElementById("bill-all");
        if (moreBtn) moreBtn.onclick = function () {
          billingLoad.shown += LIST_PAGE;
          paintBillTables();
        };
        if (allBtn) allBtn.onclick = function () {
          billingLoad.shown = visible.length;
          paintBillTables();
        };
      }
      function filterBills() {
        billingLoad.shown = LIST_PAGE;
        paintBillTables();
      }
      ["bill-q", "bill-status", "bill-month", "bill-year"].forEach(function (id) {
        var el = document.getElementById(id);
        if (!el) return;
        el.addEventListener("input", filterBills);
        el.addEventListener("change", filterBills);
      });
      if (billingPreset) {
        var preset = billingPreset;
        billingPreset = null;
        var statusEl = document.getElementById("bill-status");
        var monthEl = document.getElementById("bill-month");
        var yearEl = document.getElementById("bill-year");
        if (statusEl && preset.status) statusEl.value = preset.status;
        if (monthEl && preset.month) monthEl.value = preset.month;
        if (yearEl && preset.year) yearEl.value = preset.year;
        filterBills();
      }
      focusLanded();
      function wireBillActions() {
        app.querySelectorAll("[data-void]").forEach(function (button) {
          button.onclick = function () {
            db.from("invoices").update({ status: "void" }).eq("id", button.getAttribute("data-void")).then(function (update) {
              if (update.error) return flash(errText(update.error));
              renderBilling();
            });
          };
        });
        app.querySelectorAll("[data-soa]").forEach(function (button) {
          button.onclick = function () { downloadSoa(button.getAttribute("data-soa"), button.getAttribute("data-invoice")); };
        });
        app.querySelectorAll("[data-send-soa]").forEach(function (button) {
          button.onclick = function () { sendSoa(button.getAttribute("data-send-soa")); };
        });
        bindMessengerCopy(app);
      }
      wireBillActions();
      var loadPeriodBtn = document.getElementById("bill-load-period");
      if (loadPeriodBtn) loadPeriodBtn.onclick = function () {
        billingLoad.period = document.getElementById("bill-period-load").value || manilaPeriod();
        billingLoad.allHistory = false;
        billingLoad.shown = LIST_PAGE;
        renderBilling();
      };
      var loadAllBtn = document.getElementById("bill-load-all");
      if (loadAllBtn) loadAllBtn.onclick = function () {
        billingLoad.allHistory = true;
        billingLoad.shown = LIST_PAGE;
        renderBilling();
      };
      var billMore = document.getElementById("bill-more");
      var billAll = document.getElementById("bill-all");
      if (billMore) billMore.onclick = function () {
        billingLoad.shown += LIST_PAGE;
        paintBillTables();
      };
      if (billAll) billAll.onclick = function () {
        billingLoad.shown = invoices.length;
        paintBillTables();
      };
      var matchButton = document.getElementById("soa-match");
      if (matchButton) matchButton.onclick = function () { matchSoaMessenger(); };
      loadSoaLog(gen);
    }).catch(function (error) {
      if (gen !== viewGen) return;
      showLoadError("Billing / SOA", error, renderBilling);
    });
  }

  function openBillDocument(customerId, invoiceId, kind) {
    Promise.all([
      db.from("customers").select("name, account_number, plan, plan_speed, address, area, due_date_number").eq("id", customerId).single(),
      db.from("invoices").select("*").eq("customer_id", customerId).order("period"),
      db.from("payments").select("*").eq("customer_id", customerId),
      db.rpc("issue_receipt", { p_customer: customerId, p_invoice: invoiceId || null, p_kind: kind })
    ]).then(function (parts) {
      if (parts[0].error) return flash(errText(parts[0].error));
      if (parts[1].error) return flash(errText(parts[1].error));
      if (!window.FiberBroSoa) return flash("Could not open the bill.");
      var invoices = parts[1].data || [];
      var invoice = invoices.filter(function (row) { return row.id === invoiceId; })[0] || invoices[0];
      if (!invoice) return flash("That bill was not found.");
      var model = FiberBroSoa.build(parts[0].data || {}, invoice, invoices, parts[2].error ? [] : (parts[2].data || []));
      model.kind = kind === "receipt" ? "receipt" : "soa";
      model.origin = location.origin;
      if (!FiberBroSoa.open(model)) flash("Allow pop-ups to open the bill, then use Print to save the PDF.");
    }).catch(function (error) { flash(errText(error)); });
  }

  function soaSendLabel(status) {
    var labels = {
      sent: "Sent",
      outside_24h: "Outside 24 hours",
      no_match: "No Messenger match",
      off: "Sending is off",
      dry_run: "Dry run, not sent",
      already_sent: "Already sent",
      not_allowlisted: "Not on the allowlist",
      graph_error: "Messenger refused the message"
    };
    return labels[status] || "Could not send";
  }

  function sendSoa(invoiceId) {
    var note = document.getElementById("soa-send-" + invoiceId);
    if (note) note.textContent = "Sending…";
    db.auth.getSession().then(function (result) {
      var token = result && result.data && result.data.session && result.data.session.access_token;
      if (!token) throw new Error("Sign in required.");
      return fetch("/api/admin/soa-send", {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "content-type": "application/json" },
        body: JSON.stringify({ invoice_id: invoiceId })
      });
    }).then(function (response) {
      return response.json().catch(function () { return {}; });
    }).then(function (payload) {
      if (note) note.textContent = soaSendLabel(payload && payload.status);
      loadSoaLog(viewGen);
    }).catch(function () {
      if (note) note.textContent = "Could not send";
    });
  }

  function matchSoaMessenger() {
    var note = document.getElementById("soa-match-note");
    var button = document.getElementById("soa-match");
    if (note) note.textContent = "Reading chats…";
    if (button) button.disabled = true;
    function finish(text) {
      if (note) note.textContent = text;
      if (button) button.disabled = false;
    }
    db.auth.getSession().then(function (result) {
      var token = result && result.data && result.data.session && result.data.session.access_token;
      if (!token) throw new Error("Sign in required.");
      var cursor = "";
      var read = 0;
      var total = 0;
      var pages = 0;
      var capped = false;
      function post(body) {
        return fetch("/api/admin/soa-match", {
          method: "POST",
          headers: { Authorization: "Bearer " + token, "content-type": "application/json" },
          body: JSON.stringify(body)
        }).then(function (response) {
          return response.json().catch(function () { return {}; }).then(function (payload) {
            if (!response.ok) throw new Error((payload && payload.error) || "Could not match Messenger IDs.");
            return payload || {};
          });
        });
      }
      function readPage() {
        var sent = cursor;
        return post({ cursor: cursor, reset: cursor === "" }).then(function (payload) {
          pages += 1;
          read += Number(payload.page_count) || 0;
          if (Number(payload.total) > 0) total = Number(payload.total);
          if (note) note.textContent = total ? ("Reading chats " + read + "/" + total + "…") : ("Reading chats " + read + "…");
          var next = typeof payload.next_cursor === "string" ? payload.next_cursor : "";
          if (!next || next === sent || pages >= 100) {
            if (pages >= 100 && next && next !== sent) capped = true;
            return post({ finalize: true });
          }
          cursor = next;
          return readPage();
        });
      }
      return readPage().then(function (payload) {
        return { payload: payload, capped: capped };
      });
    }).then(function (result) {
      var payload = result && result.payload;
      var counts = payload && payload.counts || {};
      var duplicate = counts.duplicate != null ? counts.duplicate : counts.ambiguous;
      var unmatched = counts.unmatched != null ? counts.unmatched : counts.no_match;
      var text = "Matched " + (counts.matched || 0) + ", duplicates " + (duplicate || 0) + ", unmatched " + (unmatched || 0) + ", stored " + (counts.stored_psid || 0) + ".";
      if (result && result.capped) text = "Stopped after 100 pages. " + text;
      finish(text);
    }).catch(function () {
      finish("Could not match Messenger IDs.");
    });
  }

  function loadSoaLog(gen) {
    var box = document.getElementById("soa-log");
    if (!box || !db) return;
    allRows(function (from, to) {
      return db.from("soa_sends").select("bill_number, status, mode, graph_message, sent_at").order("sent_at", { ascending: false }).order("bill_number", { ascending: false }).range(from, to);
    }, gen).then(function (result) {
      if (gen !== viewGen || !document.getElementById("soa-log")) return;
      if (result.error) {
        box.innerHTML = "<h2>SOA Messenger log</h2><p class=\"muted\">SOA send log is not ready. Apply the SOA messenger migration.</p>";
        return;
      }
      var rows = result.data || [];
      var body = rows.map(function (row) {
        return "<tr><td>" + esc(row.bill_number || "—") + "</td><td>" + esc(soaSendLabel(row.status)) + "</td><td>" + esc(row.mode || "") + "</td><td>" + esc(row.sent_at || "") + "</td><td>" + esc(row.graph_message || "") + "</td></tr>";
      }).join("");
      box.innerHTML = "<h2>SOA Messenger log</h2><p class=\"muted\">Read only. Automatic sending stays off until SOA send mode is changed.</p>" +
        "<div class=\"table-card fb-table\"><table><thead><tr><th>Bill number</th><th>Result</th><th>Mode</th><th>When</th><th>Note</th></tr></thead><tbody>" +
        (body || "<tr><td colspan=\"5\">No SOA messages yet.</td></tr>") + "</tbody></table></div>";
    });
  }

  function savePdfBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = name || "SOA.pdf";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function downloadSoa(customerId, invoiceId) {
    if (!invoiceId) return openBillDocument(customerId, invoiceId, "soa");
    if (db && customerId) db.rpc("issue_receipt", { p_customer: customerId, p_invoice: invoiceId, p_kind: "soa" });
    db.auth.getSession().then(function (result) {
      var token = result && result.data && result.data.session && result.data.session.access_token;
      if (!token) throw new Error("Sign in required.");
      return fetch("/api/admin/soa-pdf", {
        method: "POST",
        headers: { Authorization: "Bearer " + token, "content-type": "application/json" },
        body: JSON.stringify({ invoice_id: invoiceId })
      });
    }).then(function (response) {
      var type = response.headers.get("content-type") || "";
      if (!response.ok || type.indexOf("application/pdf") !== 0) throw new Error("pdf");
      var match = /filename="([^"]+)"/.exec(response.headers.get("content-disposition") || "");
      return response.blob().then(function (blob) {
        savePdfBlob(blob, match ? match[1] : "SOA.pdf");
      });
    }).catch(function () {
      flash("Could not download the PDF. Opening the printable statement.");
      openBillDocument(customerId, invoiceId, "soa");
    });
  }

  function downloadReceipt(customerId, invoiceId) {
    openBillDocument(customerId, invoiceId, "receipt");
  }

  function messengerWindowOpen(value) {
    var then = new Date(value).getTime();
    if (!value || isNaN(then)) return false;
    var elapsed = Date.now() - then;
    return elapsed >= 0 && elapsed <= 24 * 60 * 60 * 1000;
  }

  function messengerConnectLink(account) {
    var value = String(account || "").trim();
    if (!value) return "";
    return "https://m.me/721922910999905?ref=" + encodeURIComponent(value);
  }

  function customerEmail(person) {
    return String((person && (person.email || person.email_address)) || "").trim();
  }

  function emailSoaButton(person, details) {
    if (messengerWindowOpen(person && person.messenger_last_interaction_at)) return "";
    var email = customerEmail(person);
    if (!email) return "";
    var link = messengerConnectLink(person && person.account_number);
    var subject = "FiberBro SOA " + String((person && person.account_number) || "");
    var body = [
      "Account: " + String((person && person.account_number) || ""),
      "Billing period: " + String(formatPeriodLabel(details && details.period) || (details && details.period) || ""),
      "Amount due: " + String((details && details.amount) || ""),
      "Due date: " + String((details && details.due) || ""),
      "Message SOA on Messenger, or open this connect link:",
      link
    ].join("\n");
    return " <a class=\"btn secondary\" href=\"mailto:" + encodeURIComponent(email) + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body) + "\">Email SOA</a>";
  }

  function messengerWindowCell(person, details) {
    var link = messengerConnectLink(person && person.account_number);
    var open = messengerWindowOpen(person && person.messenger_last_interaction_at);
    var badge = open
      ? "<span class=\"status-pill status-paid\">Inside 24h</span>"
      : "<span class=\"muted\">Outside 24h</span>";
    var extra = open ? "" : emailSoaButton(person, details || {});
    if (!link) return "<br>" + badge + extra;
    return "<br>" + badge + " <button type=\"button\" class=\"btn secondary\" data-copy-link=\"" + esc(link) + "\">Copy connect link</button>" + extra;
  }

  function bindMessengerCopy(root) {
    (root || document).querySelectorAll("[data-copy-link]").forEach(function (button) {
      button.onclick = function () {
        var link = button.getAttribute("data-copy-link") || "";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(link).then(function () { flash("Connect Messenger link copied.", true); });
        } else flash(link, true);
      };
    });
  }

  function renderReminders() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Reminders</h1><p class=\"muted\">Loading balances…</p></section>");
    function reminderInvoices(select) {
      return allRows(function (from, to) {
        return db.from("invoices").select(select).in("status", ["unpaid", "pending"]).order("due_date", { ascending: true }).order("id", { ascending: true }).range(from, to);
      }, gen);
    }
    Promise.all([
      reminderInvoices("id, customer_id, period, amount, previous_balance, due_date, status, customers(id, name, account_number, stage, email, email_address, messenger_last_interaction_at)"),
      Promise.resolve({ data: [], error: null }),
      db.from("app_settings").select("key, value").in("key", ["grace_days"])
    ]).then(function (parts) {
      if (parts[0].error && String(parts[0].error.message || "").indexOf("messenger_last_interaction_at") !== -1) {
        return reminderInvoices("id, customer_id, period, amount, previous_balance, due_date, status, customers(id, name, account_number, stage)").then(function (fallback) {
          parts[0] = fallback;
          return parts;
        });
      }
      return parts;
    }).then(function (parts) {
      if (gen !== viewGen || !parts || !parts[0]) return;
      if (parts[0].error) return showLoadError("Reminders", parts[0].error, renderReminders);
      var invoices = (parts[0].data || []).filter(function (row) { return !isArchived(row.customers); });
      return loadPaymentsForInvoices(invoices.map(function (row) { return row.id; }), gen).then(function (pay) {
        parts[1] = pay;
        parts[0] = { data: invoices, error: null };
        return parts;
      });
    }).then(function (parts) {
      if (gen !== viewGen || !parts || !parts[0]) return;
      if (parts[0].error) return showLoadError("Reminders", parts[0].error, renderReminders);
      var invoices = (parts[0].data || []).filter(function (row) { return !isArchived(row.customers); });
      var payments = parts[1].error ? [] : (parts[1].data || []);
      var graceDays = 3;
      ((parts[2].data) || []).forEach(function (row) {
        if (row.key === "grace_days" && Number(row.value) > 0) graceDays = Number(row.value);
      });
      invoices.forEach(function (row) { row._bucket = billTiming(row, graceDays); });
      var paidMap = {};
      payments.forEach(function (pay) {
        if (pay.status !== "confirmed" || !pay.invoice_id) return;
        paidMap[pay.invoice_id] = (paidMap[pay.invoice_id] || 0) + Number(pay.amount || 0);
      });
      var newestOpen = {};
      invoices.forEach(function (row) {
        if (row.status !== "unpaid" && row.status !== "pending") return;
        var current = newestOpen[row.customer_id];
        if (!current || String(row.period || "") > String(current.period || "")) newestOpen[row.customer_id] = row;
      });
      var rows = invoices.filter(function (row) {
        if (row._bucket !== "overdue" && row._bucket !== "grace") return false;
        var key = String(row.status || "").toLowerCase();
        if (key === "paid" || key === "void") return false;
        var newest = newestOpen[row.customer_id];
        var old = newest && newest.id === row.id ? (Number(row.previous_balance) || 0) : 0;
        row._due = Math.max(0, (Number(row.amount) || 0) + old - (paidMap[row.id] || 0));
        return row._due > 0;
      });
      function paint(query) {
        var needle = String(query || "").trim().toLowerCase();
        var shown = rows.filter(function (row) {
          if (!needle) return true;
          var person = row.customers || {};
          return ((person.name || "") + " " + (person.account_number || "") + " " + (row.period || "")).toLowerCase().indexOf(needle) !== -1;
        });
        var page = shown.slice(0, reminderShown);
        var body = page.map(function (row) {
          var person = row.customers || {};
          var label = row._bucket === "overdue" ? "Overdue" : "Grace";
          return "<tr><td>" + esc(person.name || "") + "</td><td>" + esc(person.account_number || "") + "</td><td>" + esc(formatPeriodLabel(row.period) || row.period || "") + "</td><td>" + esc(row.due_date || "—") + "</td><td>" + esc(money(row._due)) + "</td><td>" + esc(label) + messengerWindowCell(person, { period: row.period, amount: money(row._due), due: row.due_date }) + "</td></tr>";
        }).join("");
        var table = document.getElementById("reminder-rows");
        var count = document.getElementById("reminder-count");
        if (count) count.textContent = shown.length + " customer bill" + (shown.length === 1 ? "" : "s") + " with an unpaid balance, overdue or in grace.";
        if (table) table.innerHTML = body || "<tr><td colspan=\"6\">No overdue or grace balances.</td></tr>";
        var moreHost = document.getElementById("reminder-more-host");
        if (moreHost) moreHost.innerHTML = moreButtons(Math.min(reminderShown, shown.length), shown.length, "reminder-more", "reminder-all");
        var moreBtn = document.getElementById("reminder-more");
        var allBtn = document.getElementById("reminder-all");
        if (moreBtn) moreBtn.onclick = function () {
          reminderShown += LIST_PAGE;
          paint(document.getElementById("reminder-q") ? document.getElementById("reminder-q").value : "");
          bindMessengerCopy(app);
        };
        if (allBtn) allBtn.onclick = function () {
          reminderShown = shown.length;
          paint(document.getElementById("reminder-q") ? document.getElementById("reminder-q").value : "");
          bindMessengerCopy(app);
        };
      }
      reminderShown = LIST_PAGE;
      shell("<section class=\"panel\"><h1>Reminders</h1>" +
        "<p>Reminders are not sending yet. This list is who would be reminded: an unpaid balance that is overdue or still in grace.</p>" +
        "<p class=\"muted\" id=\"reminder-count\"></p>" +
        "<div class=\"filters\"><input id=\"reminder-q\" placeholder=\"Search name, account, or period\"></div>" +
        "<p><button type=\"button\" class=\"btn secondary\" disabled>Send reminder (off)</button></p>" +
        "<div class=\"table-card fb-table\"><table><thead><tr><th>Customer</th><th>Account</th><th>Period</th><th>Due</th><th>Balance</th><th>Status</th></tr></thead><tbody id=\"reminder-rows\"></tbody></table></div>" +
        "<div id=\"reminder-more-host\"></div></section>");
      paint("");
      bindMessengerCopy(app);
      document.getElementById("reminder-q").oninput = function () {
        reminderShown = LIST_PAGE;
        paint(this.value);
        bindMessengerCopy(app);
      };
    }).catch(function (error) {
      if (gen !== viewGen) return;
      showLoadError("Reminders", error, renderReminders);
    });
  }

  function renderReceipts() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Receipts</h1><p class=\"muted\">Loading receipts…</p></section>");
    allRows(function (from, to) {
      return db.from("receipt_docs").select("id, receipt_no, kind, amount, voided, void_reason, created_at, logbook_id, customers(name, account_number, email, email_address, messenger_last_interaction_at)").eq("kind", "receipt").order("created_at", { ascending: false }).range(from, to);
    }, gen).then(function (res) {
      if (gen !== viewGen) return;
      if (res.error) return shell("<section class=\"panel\"><h1>Receipts</h1><p>Receipts are not ready. Apply supabase/migrations/20261217b_auto_receipt_docs.sql.</p></section>");
      var rows = res.data || [];
      function paint(query) {
        var needle = String(query || "").trim().toLowerCase();
        var shown = rows.filter(function (row) {
          if (!needle) return true;
          var person = row.customers || {};
          return ((row.receipt_no || "") + " " + (person.name || "") + " " + (person.account_number || "")).toLowerCase().indexOf(needle) !== -1;
        });
        var body = shown.map(function (row) {
          var person = row.customers || {};
          var open = !row.voided
            ? "<button type=\"button\" class=\"btn secondary\" data-receipt-open=\"" + esc(row.id) + "\">Open</button> <button type=\"button\" class=\"btn secondary\" data-receipt-dl=\"" + esc(row.id) + "\">Download</button>"
            : "";
          return "<tr><td>" + esc(row.receipt_no || "") + (row.voided ? " · VOID" : "") + "</td><td>" + esc(person.name || "") + messengerWindowCell(person, { period: "", amount: money(row.amount), due: String(row.created_at || "").slice(0, 10) }) + "</td><td>" + esc(person.account_number || "") + "</td><td>" + esc(money(row.amount)) + "</td><td>" + esc(String(row.created_at || "").slice(0, 10)) + "</td><td><div class=\"row-actions\">" + open +
            (row.voided ? "" : " <button type=\"button\" class=\"btn secondary\" data-void-rcpt=\"" + esc(row.id) + "\">Void</button>") +
            "</div></td></tr>";
        }).join("");
        var table = document.getElementById("receipt-rows");
        var count = document.getElementById("receipt-count");
        if (count) count.textContent = shown.length + " of " + rows.length + " payment receipts. SOA documents are not listed.";
        if (table) table.innerHTML = body || "<tr><td colspan=\"6\">No payment receipts match.</td></tr>";
        app.querySelectorAll("[data-receipt-open]").forEach(function (button) {
          button.onclick = function () { openSavedReceipt(button.getAttribute("data-receipt-open"), false); };
        });
        app.querySelectorAll("[data-receipt-dl]").forEach(function (button) {
          button.onclick = function () { openSavedReceipt(button.getAttribute("data-receipt-dl"), true); };
        });
        app.querySelectorAll("[data-void-rcpt]").forEach(function (button) {
          button.onclick = function () {
            var reason = window.prompt("Reason for voiding this receipt number");
            if (reason === null) return;
            db.rpc("void_receipt", { p_id: button.getAttribute("data-void-rcpt"), p_reason: reason }).then(function (saved) {
              if (saved.error) return flash(errText(saved.error));
              flash("Receipt voided.", true);
              renderReceipts();
            });
          };
        });
      }
      shell("<section class=\"panel\"><h1>Receipts</h1>" +
        "<p>Generated payment receipts are checked here after a payment is matched and verified.</p>" +
        "<p class=\"muted\" id=\"receipt-count\"></p>" +
        "<p class=\"muted\">Send receipt stays off. Opening or downloading a receipt does not send it.</p>" +
        "<div class=\"filters\"><input id=\"receipt-q\" placeholder=\"Search receipt number, name, or account\"></div>" +
        "<p><button type=\"button\" class=\"btn secondary\" disabled>Send receipt (off)</button></p>" +
        "<div class=\"table-card fb-table\"><table><thead><tr><th>Number</th><th>Customer</th><th>Account</th><th>Amount</th><th>Date</th><th></th></tr></thead><tbody id=\"receipt-rows\"></tbody></table></div></section>");
      paint("");
      bindMessengerCopy(app);
      document.getElementById("receipt-q").oninput = function () { paint(this.value); bindMessengerCopy(app); };
    }).catch(function (error) {
      if (gen !== viewGen) return;
      showLoadError("Receipts", error, renderReceipts);
    });
  }

  function renderRoles() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Roles and permissions</h1><p class=\"muted\">Loading…</p></section>");
    Promise.all([
      db.from("perm_roles").select("id, name").order("name"),
      db.from("role_permissions").select("role_id, module, action"),
      db.from("staff").select("id, name, email, perm_role_id").order("name"),
      db.from("user_permissions").select("staff_id, module, action, allow")
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error) return shell("<section class=\"panel\"><h1>Roles</h1><p>" + esc(errText(parts[0].error)) + "</p></section>");
      var roles = parts[0].data || [];
      var grants = {};
      (parts[1].data || []).forEach(function (row) { grants[row.role_id + "|" + row.module + "|" + row.action] = true; });
      var staff = parts[2].error ? [] : (parts[2].data || []);
      var roleOptions = "<option value=\"\">No role</option>" + roles.map(function (role) {
        return "<option value=\"" + esc(role.id) + "\">" + esc(role.name) + "</option>";
      }).join("");
      var matrix = "<div class=\"table-card fb-table\"><table><thead><tr><th>Module</th>" + PERM_ACTIONS.map(function (action) {
        return "<th>" + esc(action) + "</th>";
      }).join("") + "</tr></thead><tbody>" + PERM_MODULES.map(function (mod) {
        return "<tr><td>" + esc(mod) + "</td>" + PERM_ACTIONS.map(function (action) {
          return "<td><input type=\"checkbox\" data-grant=\"" + esc(mod) + "|" + esc(action) + "\"></td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table></div>";
      shell(
        "<section class=\"panel\"><h1>Roles and permissions</h1>" +
        manualSection("roles",
        "<form id=\"role-form\" class=\"form-grid\"><label>Role name<input id=\"role-name\" required></label>" +
        "<label>Existing role<select id=\"role-id\"><option value=\"\">New role</option>" + roles.map(function (role) {
          return "<option value=\"" + esc(role.id) + "\">" + esc(role.name) + "</option>";
        }).join("") + "</select></label>" + matrix +
        "<button class=\"btn\" type=\"submit\">Save role</button></form>") +
        entryPopup("override-modal", "Employee override", "Grant, deny, or clear one permission for an employee.",
        "<form id=\"override-form\" class=\"form-grid\">" +
        "<label>Employee<select id=\"ov-staff\" required>" + staff.map(function (row) {
          return "<option value=\"" + esc(row.id) + "\">" + esc(row.name || row.email || "") + "</option>";
        }).join("") + "</select></label>" +
        "<label>Role<select id=\"ov-role\">" + roleOptions + "</select></label>" +
        "<label>Module<select id=\"ov-mod\">" + PERM_MODULES.map(function (mod) { return "<option>" + esc(mod) + "</option>"; }).join("") + "</select></label>" +
        "<label>Action<select id=\"ov-act\">" + PERM_ACTIONS.map(function (action) { return "<option>" + esc(action) + "</option>"; }).join("") + "</select></label>" +
        "<label>Override<select id=\"ov-allow\"><option value=\"grant\">Grant</option><option value=\"deny\">Deny</option><option value=\"clear\">Use role</option></select></label>" +
        "<button class=\"btn\" type=\"submit\">Save override</button></form>") +
        "<ul>" + (parts[3].data || []).map(function (row) {
          var person = staff.filter(function (item) { return item.id === row.staff_id; })[0] || {};
          return "<li>" + esc(person.name || row.staff_id) + " · " + esc(row.module) + " · " + esc(row.action) + " · " + (row.allow ? "grant" : "deny") + "</li>";
        }).join("") + "</ul></section>"
      );
      var roleSelect = document.getElementById("role-id");
      function fillChecks() {
        var id = roleSelect.value;
        var role = roles.filter(function (item) { return item.id === id; })[0];
        document.getElementById("role-name").value = role ? role.name : "";
        document.querySelectorAll("[data-grant]").forEach(function (box) {
          box.checked = !!(id && grants[id + "|" + box.getAttribute("data-grant")]);
        });
      }
      roleSelect.onchange = fillChecks;
      document.getElementById("role-form").onsubmit = function (event) {
        event.preventDefault();
        var picked = [];
        document.querySelectorAll("[data-grant]").forEach(function (box) {
          if (!box.checked) return;
          var bits = box.getAttribute("data-grant").split("|");
          picked.push({ module: bits[0], action: bits[1] });
        });
        db.rpc("save_perm_role", {
          p_id: roleSelect.value || null,
          p_name: document.getElementById("role-name").value.trim(),
          p_grants: picked
        }).then(function (saved) {
          if (saved.error) return flash(errText(saved.error));
          flash("Role saved.", true);
          renderRoles();
        });
      };
      document.getElementById("ov-staff").onchange = function () {
        var person = staff.filter(function (item) { return item.id === document.getElementById("ov-staff").value; })[0];
        document.getElementById("ov-role").value = person && person.perm_role_id ? person.perm_role_id : "";
      };
      document.getElementById("override-form").onsubmit = function (event) {
        event.preventDefault();
        var staffId = document.getElementById("ov-staff").value;
        var allow = document.getElementById("ov-allow").value;
        db.rpc("assign_perm_role", {
          p_staff: staffId,
          p_role: document.getElementById("ov-role").value || null
        }).then(function (assigned) {
          if (assigned.error) { flash(errText(assigned.error)); return null; }
          return db.rpc("save_user_perm", {
            p_staff: staffId,
            p_module: document.getElementById("ov-mod").value,
            p_action: document.getElementById("ov-act").value,
            p_allow: allow === "clear" ? null : allow === "grant"
          });
        }).then(function (saved) {
          if (!saved) return;
          if (saved.error) return flash(errText(saved.error));
          flash("Override saved.", true);
          renderRoles();
        });
      };
    });
  }

  function renderAudit() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Audit log</h1><form id=\"audit-filter\" class=\"form-grid\">" +
      "<label>From<input type=\"date\" id=\"audit-from\"></label><label>To<input type=\"date\" id=\"audit-to\"></label>" +
      "<label>User<input id=\"audit-user\" placeholder=\"email\"></label><label>Table<input id=\"audit-table\" placeholder=\"customers\"></label>" +
      "<button class=\"btn\" type=\"submit\">Filter</button></form><div id=\"audit-body\"><p class=\"muted\">Loading…</p></div></section>");
    function load() {
      var from = document.getElementById("audit-from").value;
      var to = document.getElementById("audit-to").value;
      var actor = document.getElementById("audit-user").value.trim();
      var table = document.getElementById("audit-table").value.trim();
      allRows(function (fromRow, toRow) {
        var q = db.from("audit_logs").select("id, actor, action, table_name, record_id, at").order("at", { ascending: false }).order("id", { ascending: false });
        if (from) q = q.gte("at", from + "T00:00:00");
        if (to) q = q.lte("at", to + "T23:59:59");
        if (actor) q = q.ilike("actor", "%" + actor.replace(/[%_]/g, "") + "%");
        if (table) q = q.eq("table_name", table);
        return q.range(fromRow, toRow);
      }, gen).then(function (res) {
        if (gen !== viewGen) return;
        var body = document.getElementById("audit-body");
        if (!body) return;
        if (res.error) { body.innerHTML = "<p>" + esc(errText(res.error)) + "</p>"; return; }
        var rows = res.data || [];
        body.innerHTML = "<p class=\"muted\">" + esc(String(rows.length)) + " rows</p><div class=\"table-card fb-table\"><table><thead><tr><th>When</th><th>User</th><th>Action</th><th>Table</th><th>Record</th><th></th></tr></thead><tbody>" +
          rows.map(function (row) {
            return "<tr><td>" + esc(row.at || "") + "</td><td>" + esc(row.actor) + "</td><td>" + esc(row.action) + "</td><td>" + esc(row.table_name) + "</td><td>" + esc(row.record_id || "") + "</td><td><button type=\"button\" class=\"btn secondary\" data-audit=\"" + esc(row.id) + "\">View</button></td></tr>";
          }).join("") + "</tbody></table></div><p id=\"audit-detail\"></p>";
        body.querySelectorAll("[data-audit]").forEach(function (button) {
          button.onclick = function () {
            db.from("audit_logs").select("old_data, new_data").eq("id", button.getAttribute("data-audit")).maybeSingle().then(function (one) {
              var slot = document.getElementById("audit-detail");
              if (!slot) return;
              if (one.error || !one.data) { slot.innerHTML = "<p>" + esc(errText(one.error || "Missing row")) + "</p>"; return; }
              slot.innerHTML = "<pre>" + esc(JSON.stringify({ old: one.data.old_data, new: one.data.new_data }, null, 2)) + "</pre>";
            });
          };
        });
      });
    }
    document.getElementById("audit-filter").onsubmit = function (event) { event.preventDefault(); load(); };
    load();
  }

  function renderInventory() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Inventory</h1><p class=\"muted\">Loading…</p></section>");
    Promise.all([
      db.from("inventory_items").select("*").order("name"),
      allRows(function (from, to) {
        return db.from("inventory_movements").select("kind, qty, note, created_at, inventory_items(sku)").order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to);
      }, gen),
      db.from("modem_registry").select("serial, status, customers(name, account_number)").order("serial"),
      db.from("staff").select("id, name").eq("role", "tech").eq("active", true)
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error) return shell("<section class=\"panel\"><h1>Inventory</h1><p>" + esc(errText(parts[0].error)) + "</p></section>");
      var items = parts[0].data || [];
      var techs = parts[3].error ? [] : (parts[3].data || []);
      shell(
        "<section class=\"panel\"><h1>Inventory</h1>" +
        manualSection("inventory",
        "<form id=\"item-form\" class=\"form-grid\">" +
        "<label>Category<input id=\"inv-cat\"></label><label>SKU<input id=\"inv-sku\" required></label><label>Name<input id=\"inv-name\" required></label>" +
        "<label>UOM<input id=\"inv-uom\" value=\"pc\"></label><label>Min<input id=\"inv-min\" type=\"number\" step=\"0.01\" value=\"0\"></label>" +
        "<label>Price<input id=\"inv-price\" type=\"number\" step=\"0.01\" value=\"0\"></label><label>Location<input id=\"inv-loc\"></label>" +
        "<button class=\"btn\" type=\"submit\">Save item</button></form>") +
        entryPopup("move-modal", "Post movement", "Record stock in, out, or an adjustment.",
        "<form id=\"move-form\" class=\"form-grid\">" +
        "<label>Item<select id=\"mv-item\">" + items.map(function (row) { return "<option value=\"" + esc(row.id) + "\">" + esc(row.sku) + "</option>"; }).join("") + "</select></label>" +
        "<label>Kind<select id=\"mv-kind\"><option>stock_in</option><option>stock_out</option><option>transfer</option><option>adjust</option><option>return</option><option>damaged</option><option>lost</option><option>consumption</option><option>issue</option></select></label>" +
        "<label>Qty<input id=\"mv-qty\" type=\"number\" step=\"0.01\" min=\"0.01\" required></label>" +
        "<label>Technician<select id=\"mv-tech\"><option value=\"\">—</option>" + techs.map(function (row) { return "<option value=\"" + esc(row.id) + "\">" + esc(row.name) + "</option>"; }).join("") + "</select></label>" +
        "<label>Location<input id=\"mv-loc\"></label><label>Note<input id=\"mv-note\"></label>" +
        "<button class=\"btn\" type=\"submit\">Post movement</button></form>") +
        entryPopup("modem-reg-modal", "Modem registry", "Record a modem install or return.",
        "<form id=\"modem-form\" class=\"form-grid\">" +
        "<label>Serial<input id=\"md-serial\" required></label><label>Customer id<input id=\"md-cust\"></label>" +
        "<label>Event<select id=\"md-event\"><option>install</option><option>return</option></select></label>" +
        "<button class=\"btn\" type=\"submit\">Save modem</button></form>") +
        "<div class=\"table-card fb-table\"><table><thead><tr><th>SKU</th><th>Name</th><th>Available</th><th>Reserved</th><th>Issued</th><th>Damaged</th><th>Min</th><th>Location</th></tr></thead><tbody>" +
        items.map(function (row) {
          var low = Number(row.qty_available) <= Number(row.min_level);
          return "<tr" + (low ? " style=\"background:#fff4e8\"" : "") + "><td>" + esc(row.sku) + "</td><td>" + esc(row.name) + (low ? " · Low" : "") + "</td><td>" + esc(row.qty_available) + "</td><td>" + esc(row.qty_reserved) + "</td><td>" + esc(row.qty_issued) + "</td><td>" + esc(row.qty_damaged) + "</td><td>" + esc(row.min_level) + "</td><td>" + esc(row.location || "") + "</td></tr>";
        }).join("") + "</tbody></table></div></section>" +
        "<section class=\"panel\"><h2>Recent movements</h2><ul>" +
        (parts[1].error ? [] : (parts[1].data || [])).map(function (row) {
          var item = row.inventory_items || {};
          return "<li>" + esc(row.created_at || "") + " · " + esc(item.sku || "") + " · " + esc(row.kind) + " · " + esc(row.qty) + " · " + esc(row.note || "") + "</li>";
        }).join("") + "</ul></section>" +
        "<section class=\"panel\"><h2>Registered modems</h2><ul>" +
        (parts[2].error ? [] : (parts[2].data || [])).map(function (row) {
          var person = row.customers || {};
          return "<li>" + esc(row.serial) + " · " + esc(row.status) + " · " + esc(person.account_number || person.name || "") + "</li>";
        }).join("") + "</ul></section>"
      );
      document.getElementById("item-form").onsubmit = function (event) {
        event.preventDefault();
        db.rpc("inventory_item_save", {
          p_id: null, p_category: document.getElementById("inv-cat").value.trim(),
          p_sku: document.getElementById("inv-sku").value.trim(), p_name: document.getElementById("inv-name").value.trim(),
          p_uom: document.getElementById("inv-uom").value.trim(), p_min: Number(document.getElementById("inv-min").value || 0),
          p_price: Number(document.getElementById("inv-price").value || 0), p_location: document.getElementById("inv-loc").value.trim()
        }).then(function (saved) {
          if (saved.error) return flash(errText(saved.error));
          flash("Item saved.", true);
          renderInventory();
        });
      };
      document.getElementById("move-form").onsubmit = function (event) {
        event.preventDefault();
        db.rpc("inventory_move", {
          p_item: document.getElementById("mv-item").value,
          p_kind: document.getElementById("mv-kind").value,
          p_qty: Number(document.getElementById("mv-qty").value),
          p_staff: document.getElementById("mv-tech").value || null,
          p_ticket: null,
          p_location: document.getElementById("mv-loc").value.trim(),
          p_note: document.getElementById("mv-note").value.trim()
        }).then(function (saved) {
          if (saved.error) return flash(errText(saved.error));
          flash("Movement posted.", true);
          renderInventory();
        });
      };
      document.getElementById("modem-form").onsubmit = function (event) {
        event.preventDefault();
        db.rpc("modem_registry_set", {
          p_serial: document.getElementById("md-serial").value.trim(),
          p_customer: document.getElementById("md-cust").value.trim() || null,
          p_event: document.getElementById("md-event").value
        }).then(function (saved) {
          if (saved.error) return flash(errText(saved.error));
          flash("Modem saved.", true);
          renderInventory();
        });
      };
    });
  }

  function renderDispatch() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Dispatch</h1><p class=\"muted\">Refreshes every 15 seconds. Status comes from open tickets and today's punches.</p><div id=\"board-body\"><p class=\"muted\">Loading…</p></div></section>");
    var labels = { available: "Available", assigned: "Assigned", on_the_way: "On the way", working: "Working", on_lunch: "On lunch", on_break: "On break", off_duty: "Off duty", absent: "Absent" };
    function pull() {
      db.rpc("tech_board").then(function (res) {
        if (gen !== viewGen) return;
        var box = document.getElementById("board-body");
        if (!box) return;
        if (res.error) { box.innerHTML = "<p>" + esc(errText(res.error)) + "</p>"; return; }
        var rows = res.data || [];
        var legend = toneLegend([["unassigned", "Unassigned"], ["assigned", "Assigned"], ["progress", "In Progress"], ["resolved", "Resolved"]]);
        box.innerHTML = legend + (rows.length ? "<div class=\"table-card fb-table\"><table><thead><tr><th>Technician</th><th>Status</th></tr></thead><tbody>" + rows.map(function (row) {
          var kind = (row.status === "working") ? "progress" : ((row.status === "assigned" || row.status === "on_the_way") ? "assigned" : "unassigned");
          var label = kind === "progress" ? "In Progress" : (kind === "assigned" ? "Assigned" : "Unassigned");
          return "<tr class=\"tone-row tone-" + kind + "\"><td data-label=\"Technician\">" + esc(row.name || "") + "</td><td data-label=\"Status\">" + toneChip(kind, label) + " <span class=\"muted\">" + esc(labels[row.status] || row.status || "") + "</span></td></tr>";
        }).join("") + "</tbody></table></div>" : "<p>No active technicians.</p>");
      });
    }
    pull();
    dispatchTimer = setInterval(pull, 15000);
  }

  function renderExec() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Executive</h1><form id=\"exec-filter\" class=\"form-grid\">" +
      "<label>From<input type=\"date\" id=\"ex-from\"></label><label>To<input type=\"date\" id=\"ex-to\"></label>" +
      "<label>Area<input id=\"ex-area\" list=\"ex-areas\"></label><datalist id=\"ex-areas\"></datalist>" +
      "<label>Investor<select id=\"ex-inv\"><option value=\"\">All</option></select></label>" +
      "<button class=\"btn\" type=\"submit\">Apply</button></form><div id=\"exec-cards\"></div>" +
      "<canvas id=\"chart-collect\" height=\"120\"></canvas><canvas id=\"chart-tickets\" height=\"120\"></canvas><canvas id=\"chart-areas\" height=\"120\"></canvas></section>");
    Promise.all([
      loadRoster().then(function () { return { data: cachedCustomers(), error: null }; }),
      db.from("investors").select("id, name").eq("active", true).order("name")
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      var seen = {};
      var list = document.getElementById("ex-areas");
      (parts[0].data || []).forEach(function (row) {
        if (isArchived(row) || !row.area || seen[row.area] || !list) return;
        seen[row.area] = true;
        var opt = document.createElement("option");
        opt.value = row.area;
        list.appendChild(opt);
      });
      var select = document.getElementById("ex-inv");
      (parts[1].data || []).forEach(function (row) {
        if (!select) return;
        var opt = document.createElement("option");
        opt.value = row.id;
        opt.textContent = row.name || "";
        select.appendChild(opt);
      });
    });
    function draw() {
      var start = document.getElementById("ex-from").value || null;
      var end = document.getElementById("ex-to").value || null;
      var area = document.getElementById("ex-area").value.trim();
      var investor = document.getElementById("ex-inv").value || null;
      Promise.all([
        db.rpc("exec_kpis", { p_start: start, p_end: end, p_area: area, p_investor: investor }),
        ensureChart()
      ]).then(function (parts) {
        if (gen !== viewGen) return;
        var box = document.getElementById("exec-cards");
        if (!box) return;
        if (parts[0].error) { box.innerHTML = "<p>" + esc(errText(parts[0].error)) + "</p>"; return; }
        var data = parts[0].data || {};
        var cards = [
          ["Subscribers", data.subscribers],
          ["Collections", money(data.collections)],
          ["Receivables", money(data.receivables)],
          ["Open tickets", data.open_tickets],
          ["Techs available", data.techs_available],
          ["Inventory value", money(data.inventory_value)],
          ["NAP ports", (data.nap_used || 0) + " / " + (data.nap_capacity || 0)]
        ];
        box.innerHTML = "<div class=\"stat-grid\">" + cards.map(function (card) {
          return "<article class=\"panel\"><p class=\"muted\">" + esc(card[0]) + "</p><strong>" + esc(card[1]) + "</strong></article>";
        }).join("") + "</div>";
        if (!window.Chart) return;
        if (window.__fbCharts) window.__fbCharts.forEach(function (chart) { chart.destroy(); });
        window.__fbCharts = [];
        function chart(id, labels, values, label) {
          var canvas = document.getElementById(id);
          if (!canvas) return;
          window.__fbCharts.push(new window.Chart(canvas, {
            type: "bar",
            data: { labels: labels, datasets: [{ label: label, data: values, backgroundColor: "#B87333" }] },
            options: { responsive: true, plugins: { legend: { display: false } } }
          }));
        }
        var days = data.collections_by_day || [];
        var tickets = data.tickets_by_status || [];
        var areas = data.subscribers_by_area || [];
        chart("chart-collect", days.map(function (row) { return row.day; }), days.map(function (row) { return Number(row.amount) || 0; }), "Collections");
        chart("chart-tickets", tickets.map(function (row) { return row.status; }), tickets.map(function (row) { return Number(row.count) || 0; }), "Tickets");
        chart("chart-areas", areas.map(function (row) { return row.area; }), areas.map(function (row) { return Number(row.count) || 0; }), "Subscribers");
      });
    }
    document.getElementById("exec-filter").onsubmit = function (event) { event.preventDefault(); draw(); };
    draw();
  }

  function renderFinance() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Finance</h1><p class=\"muted\">Loading…</p></section>");
    var monthNow = manilaPeriod();
    Promise.all([
      db.from("invoices").select("status, amount, period, paid_at"),
      db.from("expenses").select("*").order("expense_date", { ascending: false }),
      loadRoster().then(function () { return { data: cachedCustomers(), error: null }; }),
      db.from("app_settings").select("key, value").eq("key", "installation_fee").maybeSingle()
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[1].error) return flash("Expenses are not available yet. Apply supabase/migrations/20261119_finance_billing.sql. " + errText(parts[1].error));
      var invoices = parts[0].error ? [] : (parts[0].data || []);
      var expenses = parts[1].data || [];
      var installs = parts[2].error ? [] : (parts[2].data || []).filter(function (row) { return !isArchived(row); });
      var fee = 1000;
      if (parts[3].data && Number(parts[3].data.value) > 0) fee = Number(parts[3].data.value);
      var years = [];
      function rememberYear(value) {
        var year = String(value || "").slice(0, 4);
        if (year && years.indexOf(year) === -1) years.push(year);
      }
      invoices.forEach(function (row) { rememberYear(row.period); });
      expenses.forEach(function (row) { rememberYear(row.expense_date); });
      if (years.indexOf(monthNow.slice(0, 4)) === -1) years.push(monthNow.slice(0, 4));
      years.sort();
      var categories = ["Gas", "Meals", "Materials", "Maintenance", "Office Supplies", "Transportation", "Repairs", "Others", "Operational", "Personal"];
      function paint(month, year, category, status) {
        var period = year && month ? year + "-" + month : "";
        var sales = invoices.filter(function (row) {
          return row.status === "paid" && (!year || String(row.period || "").slice(0, 4) === year) && (!month || String(row.period || "").slice(5, 7) === month);
        }).reduce(function (sum, row) { return sum + Number(row.amount || 0); }, 0);
        var installation = installs.filter(function (row) {
          var stamp = String(row.installation_date || "");
          return stamp && (!year || stamp.slice(0, 4) === year) && (!month || stamp.slice(5, 7) === month);
        }).length * fee;
        var shown = expenses.filter(function (row) {
          var stamp = String(row.expense_date || "");
          return (!year || stamp.slice(0, 4) === year) && (!month || stamp.slice(5, 7) === month) &&
            (!category || row.category === category) && (!status || row.status === status);
        });
        var approvedSpend = shown.filter(function (row) { return row.status === "approved"; }).reduce(function (sum, row) { return sum + Number(row.amount || 0); }, 0);
        var pending = expenses.filter(function (row) { return row.status === "pending"; });
        var pendingTotal = pending.reduce(function (sum, row) { return sum + Number(row.amount || 0); }, 0);
        var cards = [
          ["Total sales", money(sales)],
          ["Total installation", money(installation)],
          ["Total expenses", money(approvedSpend)],
          ["Net", money(sales + installation - approvedSpend)],
          ["Pending approval", pending.length + " · " + money(pendingTotal)]
        ].map(function (card) {
          return "<article class=\"stat-card\"><div><p class=\"stat-label\">" + esc(card[0]) + "</p><p class=\"stat-value\">" + esc(card[1]) + "</p></div></article>";
        }).join("");
        var body = shown.map(function (row) {
          return "<tr><td data-label=\"Date\">" + esc(row.expense_date || "") + "</td>" +
            "<td data-label=\"Category\">" + esc(row.category) + (row.account_code ? " · " + esc(row.account_code) : "") + (row.auto ? " · auto" : "") + "</td>" +
            "<td data-label=\"Amount\">" + esc(money(row.amount)) + "</td>" +
            "<td data-label=\"Remarks\">" + esc(row.remarks || "") + "</td>" +
            "<td data-label=\"Status\">" + statusPill(row.status) + "</td>" +
            "<td data-label=\"Receipt\">" + (row.receipt_path ? "<button type=\"button\" class=\"btn secondary\" data-receipt=\"" + esc(row.receipt_path) + "\">View</button>" : "—") + "</td>" +
            "<td data-label=\"\">" + (row.status === "pending" ? "<button type=\"button\" class=\"btn\" data-approve=\"" + row.id + "\">Approve</button> <button type=\"button\" class=\"btn secondary\" data-deny=\"" + row.id + "\">Reject</button>" : esc(row.approved_by || "")) + "</td></tr>";
        }).join("");
        shell("<section class=\"panel\"><h1>Finance</h1><div class=\"stat-grid\">" + cards + "</div>" +
          "<p class=\"muted\">Sales are paid invoices for the period. Installation is ₱" + esc(String(fee)) + " for each customer whose installation date is in that period. Net is sales plus installation minus approved expenses.</p>" +
          "<div class=\"filters\"><select id=\"fin-month\">" + ["","01","02","03","04","05","06","07","08","09","10","11","12"].map(function (item) {
            return "<option value=\"" + item + "\"" + (item === month ? " selected" : "") + ">" + (item || "All months") + "</option>";
          }).join("") + "</select>" +
          "<select id=\"fin-year\">" + ["",].concat(years).map(function (item) {
            return "<option value=\"" + esc(item) + "\"" + (item === year ? " selected" : "") + ">" + (item || "All years") + "</option>";
          }).join("") + "</select>" +
          "<select id=\"fin-category\"><option value=\"\">All categories</option>" + categories.map(function (item) {
            return "<option" + (item === category ? " selected" : "") + ">" + esc(item) + "</option>";
          }).join("") + "</select>" +
          "<select id=\"fin-status\"><option value=\"\">All statuses</option><option" + (status === "pending" ? " selected" : "") + ">pending</option><option" + (status === "approved" ? " selected" : "") + ">approved</option><option" + (status === "rejected" ? " selected" : "") + ">rejected</option></select></div>" +
          manualSection("finance",
          "<button type=\"button\" class=\"btn\" id=\"add-expense\">Add expense</button>" +
          "<div id=\"expense-modal\" class=\"modal\" hidden><div class=\"modal-card\" role=\"dialog\" aria-labelledby=\"expense-title\">" +
          "<h2 id=\"expense-title\">Add expense</h2><form id=\"expense-form\" class=\"grid\">" +
          "<div class=\"field\"><label for=\"expense-category\">Category</label><select id=\"expense-category\" required>" + categories.map(function (item) { return "<option>" + esc(item) + "</option>"; }).join("") + "</select></div>" +
          "<div class=\"field\"><label for=\"expense-amount\">Amount</label><input id=\"expense-amount\" type=\"number\" min=\"0\" step=\"0.01\" required></div>" +
          "<div class=\"field\"><label for=\"expense-date\">Date</label><input id=\"expense-date\" type=\"date\" required value=\"" + new Date().toISOString().slice(0, 10) + "\"></div>" +
          "<div class=\"field\"><label for=\"expense-remarks\">Remarks</label><textarea id=\"expense-remarks\"></textarea></div>" +
          "<div class=\"field\"><label for=\"expense-receipt\">Receipt photo</label><input id=\"expense-receipt\" type=\"file\" accept=\"image/jpeg,image/png,image/webp\"></div>" +
          "<div class=\"actions\"><button class=\"btn\" type=\"submit\">Save expense</button><button type=\"button\" class=\"btn secondary\" id=\"expense-read\">Read amount</button><button type=\"button\" class=\"btn secondary\" id=\"expense-cancel\">Cancel</button></div>" +
          "</form></div></div>") +
          "<div class=\"table-card fb-table\"><table><thead><tr><th>Date</th><th>Category</th><th>Amount</th><th>Remarks</th><th>Status</th><th>Receipt</th><th></th></tr></thead><tbody>" +
          (body || "<tr><td colspan=\"7\">No expenses for this filter.</td></tr>") + "</tbody></table></div></section>");
        ["fin-month", "fin-year", "fin-category", "fin-status"].forEach(function (id) {
          document.getElementById(id).onchange = function () {
            paint(document.getElementById("fin-month").value, document.getElementById("fin-year").value, document.getElementById("fin-category").value, document.getElementById("fin-status").value);
          };
        });
        document.getElementById("add-expense").onclick = function () { document.getElementById("expense-modal").hidden = false; };
        document.getElementById("expense-cancel").onclick = function () { document.getElementById("expense-modal").hidden = true; };
        document.getElementById("expense-read").onclick = readReceiptAmount;
        document.getElementById("expense-form").onsubmit = function (event) {
          event.preventDefault();
          saveExpense().then(function (ok) { if (ok) renderFinance(); });
        };
        app.querySelectorAll("[data-approve], [data-deny]").forEach(function (button) {
          button.onclick = function () {
            var approving = button.hasAttribute("data-approve");
            var id = button.getAttribute(approving ? "data-approve" : "data-deny");
            db.from("expenses").update({
              status: approving ? "approved" : "rejected",
              approved_by: sessionEmail,
              approved_at: new Date().toISOString()
            }).eq("id", id).then(function (update) {
              if (update.error) return flash(errText(update.error));
              renderFinance();
            });
          };
        });
        app.querySelectorAll("[data-receipt]").forEach(function (button) {
          button.onclick = function () {
            db.storage.from("expense-receipts").createSignedUrl(button.getAttribute("data-receipt"), 3600).then(function (signed) {
              if (signed.error || !signed.data) return flash(errText(signed.error));
              window.open(signed.data.signedUrl, "_blank", "noopener");
            });
          };
        });
      }
      paint(monthNow.slice(5, 7), monthNow.slice(0, 4), "", "");
    }).catch(function (error) { flash(errText(error)); });
  }

  function receiptPath(file) {
    var alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
    var rand = "";
    var bytes = new Uint8Array(8);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    for (var i = 0; i < bytes.length; i++) rand += alphabet.charAt(bytes[i] % alphabet.length);
    var ext = "jpg";
    if (file && file.type === "image/png") ext = "png";
    if (file && file.type === "image/webp") ext = "webp";
    return "receipts/" + rand + "." + ext;
  }

  function saveExpense() {
    var file = document.getElementById("expense-receipt").files[0];
    var record = {
      category: document.getElementById("expense-category").value,
      amount: Number(document.getElementById("expense-amount").value),
      expense_date: document.getElementById("expense-date").value,
      remarks: document.getElementById("expense-remarks").value.trim() || null,
      status: "approved",
      created_by: sessionEmail
    };
    var upload = Promise.resolve(null);
    if (file) {
      var path = receiptPath(file);
      upload = db.storage.from("expense-receipts").upload(path, file, { contentType: file.type || "image/jpeg", upsert: false }).then(function (result) {
        if (result.error) throw result.error;
        return path;
      });
    }
    return upload.then(function (path) {
      if (path) record.receipt_path = path;
      return db.from("expenses").insert(record);
    }).then(function (insert) {
      if (insert.error) { flash(errText(insert.error)); return false; }
      flash("Expense saved.", true);
      return true;
    }).catch(function (error) { flash(errText(error)); return false; });
  }

  function readReceiptAmount() {
    var file = document.getElementById("expense-receipt").files[0];
    if (!file) return flash("Choose a receipt photo first.");
    flash("Reading the receipt…", true);
    loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js").then(function () {
      if (!window.Tesseract) throw new Error("Receipt reader did not load.");
      return window.Tesseract.recognize(file, "eng");
    }).then(function (result) {
      var text = (result && result.data && result.data.text) || "";
      var matches = text.match(/\d{1,3}(?:,\d{3})*(?:\.\d{2})|\d+\.\d{2}/g) || [];
      var best = 0;
      matches.forEach(function (item) {
        var num = Number(String(item).replace(/,/g, ""));
        if (num > best && num < 1000000) best = num;
      });
      if (!best) return flash("No amount was found. Type it in.");
      document.getElementById("expense-amount").value = best.toFixed(2);
      flash("Amount filled from the receipt. You can edit it.", true);
    }).catch(function (error) { flash(errText(error)); });
  }

  function proofThumb(path, target) {
    if (!path) return;
    db.storage.from("payment-proofs").createSignedUrl(path, 3600).then(function (signed) {
      var el = document.getElementById(target);
      if (!el || !signed.data || !signed.data.signedUrl) return;
      el.innerHTML = "<a href=\"" + esc(signed.data.signedUrl) + "\" target=\"_blank\" rel=\"noopener\"><img class=\"id-thumb\" alt=\"Payment proof\" src=\"" + esc(signed.data.signedUrl) + "\"></a>";
    });
  }

  function manilaCutoffParts() {
    var stamp = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Manila" }));
    return { year: stamp.getFullYear(), month: stamp.getMonth() + 1, day: stamp.getDate() };
  }

  function cutoffLabel(year, month, half) {
    var mm = month < 10 ? "0" + month : String(month);
    return year + "-" + mm + (half === "first" ? " 1-15" : " 16-end");
  }

  function currentCutoffLabel() {
    var parts = manilaCutoffParts();
    return cutoffLabel(parts.year, parts.month, parts.day <= 15 ? "first" : "second");
  }

  function previousCutoffLabel() {
    var parts = manilaCutoffParts();
    if (parts.day > 15) return cutoffLabel(parts.year, parts.month, "first");
    var month = parts.month - 1;
    var year = parts.year;
    if (month < 1) {
      month = 12;
      year -= 1;
    }
    return cutoffLabel(year, month, "second");
  }

  function cutoffOptions(selected) {
    var current = currentCutoffLabel();
    var previous = previousCutoffLabel();
    var chosen = selected || current;
    var options = [
      { value: current, label: current + " (Current)" },
      { value: previous, label: previous + " (Previous)" }
    ];
    if (chosen && chosen !== current && chosen !== previous) {
      options.push({ value: chosen, label: chosen });
    }
    return options.map(function (option) {
      return "<option value=\"" + esc(option.value) + "\"" + (option.value === chosen ? " selected" : "") + ">" + esc(option.label) + "</option>";
    }).join("");
  }

  var verifyFilter = "pending";
  var verifySearch = "";
  var verifyOpen = "";

  function verifyStatusLabel(status) {
    var labels = {
      submitted: "Submitted",
      ocr_processing: "OCR processing",
      ocr_processed: "OCR processed",
      for_review: "Needs review",
      needs_review: "Needs review",
      pending_clarification: "Needs review",
      approved: "Approved",
      rejected: "Rejected",
      duplicate: "Duplicate",
      duplicate_flagged: "Duplicate",
      cancelled: "Rejected"
    };
    return labels[status] || status || "Submitted";
  }

  function verifyFlags(row) {
    var flags = row.ocr_flags || [];
    if (typeof flags === "string") {
      try { flags = JSON.parse(flags); } catch (err) { flags = []; }
    }
    var html = "";
    if (flags.indexOf("gcash_ref_matched") !== -1) html += "<span class=\"verify-badge is-good\">GCash Ref Matched</span>";
    if (flags.indexOf("duplicate_reference") !== -1 || row.status === "duplicate") html += "<span class=\"verify-badge is-bad\">Duplicate Ref</span>";
    if (flags.indexOf("amount_mismatch") !== -1) html += "<span class=\"verify-badge is-warn\">Amount Mismatch</span>";
    if (flags.indexOf("low_confidence") !== -1) html += "<span class=\"verify-badge is-warn\">Low Confidence</span>";
    return html;
  }

  function verifyPending(status) {
    return ["submitted", "ocr_processing", "ocr_processed", "for_review", "needs_review", "pending_clarification"].indexOf(status) !== -1;
  }

  function showSubmissionShot(path, target) {
    var el = document.getElementById(target);
    if (!el) return;
    if (!path) {
      el.innerHTML = "<p class=\"muted\">No screenshot on this submission.</p>";
      return;
    }
    if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(path)) {
      el.innerHTML = "<img class=\"verify-shot\" alt=\"Payment screenshot\" src=\"" + esc(path) + "\">";
      el.setAttribute("data-shot-url", path);
      return;
    }
    var proofMatch = String(path).match(/^proof-file:([0-9a-f-]{36})$/i);
    if (proofMatch) {
      db.from("payment_proof_files").select("content_type, image_base64").eq("payment_id", proofMatch[1]).maybeSingle().then(function (proof) {
        if (!proof.data || !proof.data.image_base64) {
          el.innerHTML = "<p class=\"muted\">The screenshot could not be loaded.</p>";
          return;
        }
        var dataUrl = "data:" + (proof.data.content_type || "image/jpeg") + ";base64," + proof.data.image_base64;
        el.innerHTML = "<img class=\"verify-shot\" alt=\"Payment screenshot\" src=\"" + esc(dataUrl) + "\">";
        el.setAttribute("data-shot-url", dataUrl);
      });
      return;
    }
    if (/^https:\/\//i.test(path)) {
      db.auth.getSession().then(function (session) {
        var token = session.data && session.data.session && session.data.session.access_token;
        if (!token) return;
        return fetch("/api/messenger/attachment?src=" + encodeURIComponent(path), {
          headers: { Authorization: "Bearer " + token }
        }).then(function (response) {
          if (!response.ok) throw new Error("no");
          return response.blob();
        }).then(function (blob) {
          var url = URL.createObjectURL(blob);
          el.innerHTML = "<a href=\"" + esc(url) + "\" target=\"_blank\" rel=\"noopener\"><img class=\"verify-shot\" alt=\"Payment screenshot\" src=\"" + esc(url) + "\"></a>";
          el.setAttribute("data-shot-url", url);
        });
      }).catch(function () {
        el.innerHTML = "<p class=\"muted\">The screenshot could not be loaded.</p>";
      });
      return;
    }
    db.storage.from("payment-proofs").createSignedUrl(path, 3600).then(function (signed) {
      if (!signed.data || !signed.data.signedUrl) {
        el.innerHTML = "<p class=\"muted\">The screenshot could not be loaded.</p>";
        return;
      }
      el.innerHTML = "<a href=\"" + esc(signed.data.signedUrl) + "\" target=\"_blank\" rel=\"noopener\"><img class=\"verify-shot\" alt=\"Payment screenshot\" src=\"" + esc(signed.data.signedUrl) + "\"></a>";
      el.setAttribute("data-shot-url", signed.data.signedUrl);
    });
  }

  function renderPaymentVerification() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Payment Verification</h1><p class=\"muted\">Loading…</p></section>");
    allRows(function (from, to) {
      return db.from("payment_submissions").select("*, customers(name, account_number, total_balance)").order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to);
    }, gen).then(function (result) {
      if (gen !== viewGen) return;
      if (result.error) {
        shell("<section class=\"panel\"><h1>Payment Verification</h1><p>Payment submissions could not be loaded. Apply supabase/migrations/20261224c_milestone4_payment_verification.sql first. " + esc(errText(result.error)) + "</p></section>");
        return;
      }
      var rows = result.data || [];
      if (verifyFilter === "process" || verifyFilter === "promissory") {
        paintVerifyProcessLog(gen);
        return;
      }
      var query = verifySearch.trim().toLowerCase();
      var visible = rows.filter(function (row) {
        if (verifyFilter === "pending" && !verifyPending(row.status)) return false;
        if (verifyFilter === "duplicate" && row.status !== "duplicate" && row.status !== "duplicate_flagged") return false;
        if (verifyFilter === "approved" && row.status !== "approved") return false;
        if (verifyFilter === "rejected" && row.status !== "rejected" && row.status !== "cancelled") return false;
        if (!query) return true;
        var person = row.customers || {};
        var hay = [person.name, person.account_number, row.submitted_ref, row.ocr_ref].join(" ").toLowerCase();
        return hay.indexOf(query) !== -1;
      });
      var selected = rows.filter(function (row) { return row.id === verifyOpen; })[0] || null;
      function chip(id, label) {
        return "<button type=\"button\" class=\"chip" + (verifyFilter === id ? " chip-on" : "") + "\" data-verify-filter=\"" + id + "\">" + label + "</button>";
      }
      var list = visible.map(function (row) {
        var person = row.customers || {};
        return "<button type=\"button\" class=\"row-card verify-row" + (row.id === verifyOpen ? " is-open" : "") + "\" data-verify-open=\"" + row.id + "\">" +
          "<strong>" + esc(person.name || "Unlinked submission") + "</strong>" +
          "<p class=\"meta\">" + esc(formatShortDate(row.created_at) || "") + (row.created_at ? " · " : "") + esc(person.account_number || "No account") + " · " + esc(row.channel === "messenger" ? "Messenger" : "Portal") + " · " + esc(money(row.ocr_amount || row.submitted_amount)) + "</p>" +
          "<p>Ref " + esc(row.ocr_ref || row.submitted_ref || "—") + " · " + esc(verifyStatusLabel(row.status)) + "</p>" +
          "<p>" + verifyFlags(row) + "</p></button>";
      }).join("") || "<p>No submissions in this view.</p>";
      shell("<section class=\"panel\"><h1>Payment Verification</h1>" +
        "<p class=\"verify-warning\">OCR is assistance only — not proof of payment. Staff verification and approval are required.</p>" +
        "<div class=\"chip-row\">" + chip("all", "All") + chip("pending", "Pending / Needs Review") + chip("duplicate", "Duplicate") + chip("approved", "Approved") + chip("rejected", "Rejected") + chip("process", "Process Log") + chip("promissory", "Promissory") + "</div>" +
        "<div class=\"cust-filters\"><input id=\"verify-search\" type=\"search\" placeholder=\"Search name, account, or reference\" value=\"" + esc(verifySearch) + "\"></div>" +
        "<div class=\"verify-layout\"><div class=\"list\">" + list + "</div><div id=\"verify-detail\">" +
        (selected ? "<p class=\"muted\">Loading review…</p>" : "<p class=\"muted\">Select a submission to review it.</p>") +
        "</div></div></section>");
      app.querySelectorAll("[data-verify-filter]").forEach(function (button) {
        button.onclick = function () {
          verifyFilter = button.getAttribute("data-verify-filter");
          processUi.page = 0;
          renderPaymentVerification();
        };
      });
      document.getElementById("verify-search").oninput = function (event) {
        verifySearch = event.target.value;
        renderPaymentVerification();
      };
      app.querySelectorAll("[data-verify-open]").forEach(function (button) {
        button.onclick = function () {
          verifyOpen = button.getAttribute("data-verify-open");
          renderPaymentVerification();
        };
      });
      if (selected) openVerifyDetail(selected, gen);
    }).catch(function (error) {
      if (gen !== viewGen) return;
      showLoadError("Payment Verification", error, renderPaymentVerification);
    });
  }

  function paintVerifyProcessLog(gen) {
    var kind = verifyFilter === "promissory" ? "promissory" : processUi.kind;
    var query = verifySearch.trim();
    function chip(id, label) {
      return "<button type=\"button\" class=\"chip" + (verifyFilter === id ? " chip-on" : "") + "\" data-verify-filter=\"" + id + "\">" + label + "</button>";
    }
    shell("<section class=\"panel\"><h1>Payment Verification</h1><p class=\"muted\">Loading payment process log…</p></section>");
    loadProcessLogPage(kind === "all" ? "all" : kind, processUi.page, query).then(function (result) {
      if (gen !== viewGen) return;
      if (result.error) {
        shell("<section class=\"panel\"><h1>Payment Verification</h1><p>The payment process log could not be loaded. " + esc(errText(result.error)) + "</p></section>");
        return;
      }
      var rows = result.data || [];
      var count = result.count || 0;
      var kindChips = verifyFilter === "promissory" ? "" :
        "<div class=\"chip-row\">" +
        "<button type=\"button\" class=\"chip" + (processUi.kind === "all" ? " chip-on" : "") + "\" data-process-kind=\"all\">All</button>" +
        "<button type=\"button\" class=\"chip" + (processUi.kind === "payment" ? " chip-on" : "") + "\" data-process-kind=\"payment\">Payments</button>" +
        "<button type=\"button\" class=\"chip" + (processUi.kind === "promissory" ? " chip-on" : "") + "\" data-process-kind=\"promissory\">Promissory</button>" +
        "</div>";
      shell("<section class=\"panel\"><h1>Payment Verification</h1>" +
        "<p class=\"verify-warning\">OCR is assistance only — not proof of payment. Staff verification and approval are required.</p>" +
        "<div class=\"chip-row\">" + chip("all", "All") + chip("pending", "Pending / Needs Review") + chip("duplicate", "Duplicate") + chip("approved", "Approved") + chip("rejected", "Rejected") + chip("process", "Process Log") + chip("promissory", "Promissory") + "</div>" +
        kindChips +
        "<div class=\"cust-filters\"><input id=\"verify-search\" type=\"search\" placeholder=\"Search name, account, or reference\" value=\"" + esc(verifySearch) + "\"></div>" +
        "<p class=\"payments-summary\">Payment Process Log · newest first · payment total on this page " + esc(money(processPaymentTotal(rows))) + " · promissory rows are excluded from payment totals and pending approval counts.</p>" +
        processPagerHtml(processUi.page, count) +
        processLogTableHtml(rows) +
        "</section>");
      app.querySelectorAll("[data-verify-filter]").forEach(function (button) {
        button.onclick = function () {
          verifyFilter = button.getAttribute("data-verify-filter");
          processUi.page = 0;
          if (verifyFilter === "promissory") processUi.kind = "promissory";
          else if (verifyFilter === "process" && processUi.kind === "promissory") processUi.kind = "all";
          renderPaymentVerification();
        };
      });
      app.querySelectorAll("[data-process-kind]").forEach(function (button) {
        button.onclick = function () {
          processUi.kind = button.getAttribute("data-process-kind") || "all";
          processUi.page = 0;
          renderPaymentVerification();
        };
      });
      document.getElementById("verify-search").oninput = function (event) {
        verifySearch = event.target.value;
        processUi.page = 0;
        renderPaymentVerification();
      };
      var prev = document.getElementById("process-prev");
      var next = document.getElementById("process-next");
      if (prev) prev.onclick = function () {
        if (processUi.page > 0) processUi.page -= 1;
        renderPaymentVerification();
      };
      if (next) next.onclick = function () {
        processUi.page += 1;
        renderPaymentVerification();
      };
    });
  }

  function openVerifyDetail(row, gen) {
    var person = row.customers || {};
    var detail = document.getElementById("verify-detail");
    if (!detail) return;
    var billsPromise = row.customer_id
      ? db.from("invoices").select("id, bill_number, period, period_label, amount, previous_balance, status, due_date").eq("customer_id", row.customer_id).in("status", ["unpaid", "pending"]).order("due_date")
      : Promise.resolve({ data: [] });
    billsPromise.then(function (bills) {
      if (gen !== viewGen) return;
      var openBills = bills.data || [];
      var options = openBills.map(function (bill) {
        var due = Number(bill.amount || 0) + Number(bill.previous_balance || 0);
        var selectedBill = (row.invoice_id && row.invoice_id === bill.id) || (!row.invoice_id && openBills[0] && openBills[0].id === bill.id);
        return "<option value=\"" + bill.id + "\"" + (selectedBill ? " selected" : "") + ">" + esc(bill.bill_number || bill.period_label || formatPeriodLabel(bill.period) || bill.period) + " · " + esc(money(due)) + "</option>";
      }).join("") || "<option value=\"\">No open bill</option>";
      var amount = row.ocr_amount || row.submitted_amount || "";
      var reference = row.ocr_ref || row.submitted_ref || "";
      detail.innerHTML = "<article class=\"card verify-detail\">" +
        "<h2>" + esc(person.name || "Unlinked submission") + "</h2>" +
        "<p class=\"meta\">" + esc(person.account_number || "No account") + " · Open balance " + esc(money(person.total_balance)) + "</p>" +
        "<p class=\"verify-warning\">OCR is assistance only — not proof of payment. Staff verification and approval are required.</p>" +
        "<div id=\"verify-shot\"></div>" +
        "<p>" + verifyFlags(row) + " <span class=\"status-pill\">" + esc(verifyStatusLabel(row.status)) + "</span></p>" +
        "<p class=\"muted\">OCR ref " + esc(row.ocr_ref || "—") + " · OCR amount " + esc(money(row.ocr_amount)) + " · OCR date " + esc(formatShortDate(row.ocr_date) || row.ocr_date || "—") + " · Receiver " + esc(row.ocr_receiver || "—") + "</p>" +
        "<div class=\"actions\"><button type=\"button\" class=\"btn secondary\" id=\"verify-ocr\">Run GCash OCR</button></div>" +
        "<div class=\"field\"><label for=\"verify-bill\">Target Bill</label><select id=\"verify-bill\">" + options + "</select></div>" +
        "<div class=\"field\"><label for=\"verify-amount\">Amount</label><input id=\"verify-amount\" type=\"number\" min=\"0.01\" step=\"0.01\" value=\"" + esc(amount) + "\"></div>" +
        "<div class=\"field\"><label for=\"verify-ref\">Reference Number</label><input id=\"verify-ref\" value=\"" + esc(reference) + "\"></div>" +
        "<div class=\"field\"><label for=\"verify-cutoff\">Cut-off</label><select id=\"verify-cutoff\">" + cutoffOptions(currentCutoffLabel()) + "</select></div>" +
        "<div class=\"field\"><label for=\"verify-note\">Review Note</label><textarea id=\"verify-note\">" + esc(row.review_note || row.review_notes || "") + "</textarea></div>" +
        "<div class=\"actions\">" +
        "<button type=\"button\" class=\"btn\" id=\"verify-approve\">Approve &amp; Post Payment</button>" +
        "<button type=\"button\" class=\"btn secondary\" id=\"verify-review\">Needs Review</button>" +
        "<button type=\"button\" class=\"btn secondary\" id=\"verify-reject\">Reject</button>" +
        "</div></article>";
      showSubmissionShot(row.screenshot_path, "verify-shot");
      document.getElementById("verify-ocr").onclick = function () { runSubmissionOcr(row); };
      document.getElementById("verify-approve").onclick = function () { reviewSubmission(row.id, "approve"); };
      document.getElementById("verify-review").onclick = function () { reviewSubmission(row.id, "needs_review"); };
      document.getElementById("verify-reject").onclick = function () { reviewSubmission(row.id, "reject"); };
    });
  }

  function reviewSubmission(id, action) {
    var bill = document.getElementById("verify-bill");
    db.rpc("admin_review_payment_submission", {
      p_submission_id: id,
      p_action: action,
      p_note: document.getElementById("verify-note").value.trim(),
      p_invoice_id: bill && bill.value ? bill.value : null,
      p_amount: Number(document.getElementById("verify-amount").value) || null,
      p_reference: document.getElementById("verify-ref").value.trim(),
      p_cutoff: document.getElementById("verify-cutoff") ? document.getElementById("verify-cutoff").value : null
    }).then(function (result) {
      if (result.error) return flash(errText(result.error));
      flash(action === "approve" ? "Payment posted. The receipt was created and not sent." : "Submission updated.", true);
      masterPayMap = null;
      renderPaymentVerification();
    });
  }

  function runSubmissionOcr(row) {
    var shot = document.getElementById("verify-shot");
    var url = shot && shot.getAttribute("data-shot-url");
    if (!url) return flash("Load the screenshot before running OCR.");
    flash("Reading the GCash screenshot…", true);
    loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js").then(function () {
      if (!window.Tesseract) throw new Error("The receipt reader did not load.");
      return fetch(url).then(function (response) { return response.blob(); }).then(function (blob) {
        return window.Tesseract.recognize(blob, "eng");
      });
    }).then(function (result) {
      var text = (result && result.data && result.data.text) || "";
      var confidence = result && result.data ? Number(result.data.confidence || 0) : 0;
      var parsed = window.FiberBroGcashOcr.parseGcashReceipt(text, confidence);
      return db.rpc("admin_save_submission_ocr", {
        p_submission_id: row.id,
        p_ocr_ref: parsed.ref,
        p_ocr_amount: parsed.amount,
        p_ocr_date: parsed.date,
        p_ocr_receiver: parsed.receiver,
        p_ocr_confidence: parsed.confidence,
        p_ocr_raw_text: parsed.raw_text
      });
    }).then(function (saved) {
      if (!saved) return;
      if (saved.error) return flash(errText(saved.error));
      flash("OCR saved for staff review. It does not approve the payment.", true);
      renderPaymentVerification();
    }).catch(function (error) { flash(errText(error)); });
  }

  var PROCESS_PAGE_SIZE = 100;
  var processUi = { page: 0, kind: "all" };
  var paymentsUi = { tab: "confirmed", q: "", cutoff: "", processKind: "all", processPage: 0, loaded: 0, pendingCount: 0, confirmedCount: 0, hasMore: false };

  function processSafeQuery(query) {
    return String(query || "").replace(/[%_,()]/g, "").trim();
  }

  function fillTimelineCustomers(rows) {
    var map = {};
    (state.customers || []).forEach(function (person) {
      if (person && person.id) map[person.id] = person;
    });
    var missing = [];
    var seen = {};
    (rows || []).forEach(function (row) {
      if (row.customer_id && !map[row.customer_id] && !seen[row.customer_id]) {
        seen[row.customer_id] = true;
        missing.push(row.customer_id);
      }
    });
    function attach() {
      return (rows || []).map(function (row) {
        var person = map[row.customer_id] || {};
        row.customers = {
          name: person.name || ((person.first_name || "") + " " + (person.last_name || "")).trim(),
          account_number: person.account_number || ""
        };
        return row;
      });
    }
    if (!missing.length || !db) return Promise.resolve(attach());
    var chunks = [];
    var i;
    for (i = 0; i < missing.length; i += 80) chunks.push(missing.slice(i, i + 80));
    return chunks.reduce(function (chain, ids) {
      return chain.then(function () {
        return db.from("customers").select("id, name, first_name, last_name, account_number").in("id", ids).then(function (result) {
          (result.data || []).forEach(function (person) { map[person.id] = person; });
        });
      });
    }, Promise.resolve()).then(attach);
  }

  function loadProcessLogPage(kind, page, query) {
    var from = Math.max(0, Number(page) || 0) * PROCESS_PAGE_SIZE;
    var to = from + PROCESS_PAGE_SIZE - 1;
    var safe = processSafeQuery(query).toLowerCase();
    var lookup = Promise.resolve([]);
    if (safe && db) {
      lookup = db.from("customers").select("id").or("name.ilike.%" + safe + "%,account_number.ilike.%" + safe + "%").limit(80).then(function (result) {
        return (result.data || []).map(function (row) { return row.id; }).filter(Boolean);
      });
    }
    return lookup.then(function (ids) {
      var req = db.from("customer_payment_timeline")
        .select("customer_id,entry_kind,entry_id,event_at,event_date,amount,method,reference_no,payment_status,reversed_at,promised_date,promissory_level,promissory_status,notes,invoice_id,bill_period,processed_by,source", { count: "exact" })
        .order("event_at", { ascending: false })
        .order("entry_id", { ascending: false });
      if (kind === "promissory" || kind === "payment") req = req.eq("entry_kind", kind);
      if (safe) {
        if (ids.length) req = req.or("customer_id.in.(" + ids.join(",") + "),reference_no.ilike.%" + safe + "%,bill_period.ilike.%" + safe + "%,processed_by.ilike.%" + safe + "%");
        else req = req.or("reference_no.ilike.%" + safe + "%,bill_period.ilike.%" + safe + "%,processed_by.ilike.%" + safe + "%");
      }
      return req.range(from, to).then(function (result) {
        if (result.error) return result;
        return fillTimelineCustomers(result.data || []).then(function (rows) {
          return { data: rows, error: null, count: result.count == null ? rows.length : result.count };
        });
      });
    });
  }

  function processPaymentTotal(rows) {
    var total = 0;
    (rows || []).forEach(function (row) {
      if (row.entry_kind !== "payment" || row.reversed_at) return;
      total += Number(row.amount) || 0;
    });
    return total;
  }

  function processLogTableHtml(rows) {
    var body = (rows || []).map(function (row) {
      var person = row.customers || {};
      var promissory = row.entry_kind === "promissory";
      var typeMethod = promissory ? "<span class=\"promissory-badge\">Promissory Note</span>" : esc(row.method || "Payment");
      var status = promissory
        ? promissoryStatusBadge(row.promissory_status)
        : (esc(row.payment_status || "—") + (row.reversed_at ? " <span class=\"verify-badge is-bad\">REVERSED</span>" : ""));
      return "<tr class=\"" + (promissory ? "is-promissory" : "") + "\">" +
        "<td>" + esc(formatShortDate(row.event_date) || formatShortDate(row.event_at) || "—") + "</td>" +
        "<td><strong>" + esc(person.name || "Customer") + "</strong></td>" +
        "<td class=\"pay-mono\">" + esc(person.account_number || "—") + "</td>" +
        "<td>" + esc(formatPeriodLabel(row.bill_period) || "—") + "</td>" +
        "<td>" + typeMethod + "</td>" +
        "<td class=\"pay-amount\">" + (promissory ? "—" : esc(money(row.amount))) + "</td>" +
        "<td class=\"pay-mono\">" + esc(row.reference_no || "—") + "</td>" +
        "<td>" + esc(promissory ? (formatShortDate(row.promised_date) || "—") : "—") + "</td>" +
        "<td>" + esc(promissory ? (row.promissory_level || "—") : "—") + "</td>" +
        "<td>" + status + "</td>" +
        "<td>" + esc(row.processed_by || "—") + "</td></tr>";
    }).join("");
    return "<div class=\"table-card fb-table payments-table process-table\"><table><thead><tr>" +
      "<th>Date</th><th>Customer</th><th>Account</th><th>Bill Period</th><th>Type / Method</th><th class=\"pay-amount\">Amount</th><th>Reference</th><th>Promised Date</th><th>Level</th><th>Status</th><th>Processed By</th>" +
      "</tr></thead><tbody>" + (body || "<tr><td colspan=\"11\">No payment or promissory rows in this view.</td></tr>") + "</tbody></table></div>";
  }

  function processPagerHtml(page, count) {
    var pages = Math.max(1, Math.ceil((Number(count) || 0) / PROCESS_PAGE_SIZE));
    var current = Math.min(Math.max(0, Number(page) || 0), pages - 1);
    return "<div class=\"process-pager\">" +
      "<button type=\"button\" class=\"btn secondary\" id=\"process-prev\"" + (current <= 0 ? " disabled" : "") + ">Previous</button>" +
      "<span>Page " + (current + 1) + " of " + pages + " · " + (Number(count) || 0) + " rows</span>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"process-next\"" + (current >= pages - 1 ? " disabled" : "") + ">Next</button>" +
      "</div>";
  }

  function paymentMatches(row, query, cutoff) {
    var person = row.customers || {};
    var bill = row.invoices || {};
    if (cutoff && row.cutoff !== cutoff) return false;
    if (!query) return true;
    var hay = [person.name, person.account_number, row.reference_no, bill.period, row.cutoff].join(" ").toLowerCase();
    return hay.indexOf(query) !== -1;
  }

  function paymentCount(status) {
    return db.from("payments").select("id", { count: "exact", head: true }).eq("status", status).then(function (result) {
      return result.error ? 0 : (result.count || 0);
    });
  }

  function loadPaymentPage(status, from, to) {
    var q = db.from("payments").select("*, customers(name, account_number, stage), invoices(period)").order("submitted_at", { ascending: false }).order("id", { ascending: false });
    if (status) q = q.eq("status", status);
    if (paymentsUi.cutoff) q = q.eq("cutoff", paymentsUi.cutoff);
    return q.range(from, to);
  }

  function renderPayments(append) {
    var gen = viewGen;
    if (!append) {
      paymentsUi.loaded = 0;
      shell("<section class=\"panel\"><h1>Payments</h1><p class=\"muted\">Loading…</p></section>");
    }
    var status = paymentsUi.tab === "pending" ? "pending" : (paymentsUi.tab === "confirmed" ? "confirmed" : "");
    var from = append ? (paymentsUi.loaded || 0) : 0;
    Promise.all([
      paymentCount("pending"),
      paymentCount("confirmed"),
      paymentsUi.tab === "process" ? Promise.resolve({ data: [], error: null }) : loadPaymentPage(status, from, from + PAY_PAGE - 1)
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      paymentsUi.pendingCount = parts[0];
      paymentsUi.confirmedCount = parts[1];
      if (parts[2].error) return showLoadError("Payments", parts[2].error, function () { renderPayments(); });
      var page = (parts[2].data || []).filter(function (row) { return !isArchived(row.customers); });
      var rows = append ? (paymentsUi.rows || []).concat(page) : page;
      paymentsUi.rows = rows;
      paymentsUi.loaded = rows.length;
      paymentsUi.hasMore = page.length >= PAY_PAGE;
      paintPayments(rows);
    }).catch(function (error) {
      if (gen !== viewGen) return;
      showLoadError("Payments", error, function () { renderPayments(); });
    });
  }

  function paintPaymentProcess(rows, pendingAll, confirmedAll) {
    var gen = viewGen;
    var kind = paymentsUi.processKind || "all";
    shell("<section class=\"panel\"><h1>Payments</h1><p class=\"muted\">Loading payment process log…</p></section>");
    loadProcessLogPage(kind, paymentsUi.processPage, paymentsUi.q).then(function (result) {
      if (gen !== viewGen) return;
      if (result.error) {
        shell("<section class=\"panel\"><h1>Payments</h1><p>The payment process log could not be loaded. " + esc(errText(result.error)) + "</p></section>");
        return;
      }
      var logRows = result.data || [];
      var count = result.count || 0;
      var pendingCount = paymentsUi.pendingCount || pendingAll.length;
      var confirmedCount = paymentsUi.confirmedCount || confirmedAll.length;
      shell("<section class=\"panel\"><h1>Payments</h1><p class=\"muted\">Payment Process Log mixes posted payments and promissory notes. Promissory rows stay out of cash totals and pending approval counts.</p>" +
        "<div class=\"tabs\"><button type=\"button\" id=\"tab-confirmed\">Confirmed <span class=\"pay-tab-badge is-ok\">" + confirmedCount + "</span></button>" +
        "<button type=\"button\" id=\"tab-pending\" class=\"" + (pendingCount > 0 ? " pay-tab-alert" : "") + "\">Pending <span class=\"pay-tab-badge" + (pendingCount > 0 ? " is-alert" : "") + "\">" + pendingCount + "</span></button>" +
        "<button type=\"button\" id=\"tab-process\" class=\"active\">Process Log</button></div>" +
        "<div class=\"chip-row\">" +
        "<button type=\"button\" class=\"chip" + (kind === "all" ? " chip-on" : "") + "\" data-pay-process-kind=\"all\">All</button>" +
        "<button type=\"button\" class=\"chip" + (kind === "payment" ? " chip-on" : "") + "\" data-pay-process-kind=\"payment\">Payments</button>" +
        "<button type=\"button\" class=\"chip" + (kind === "promissory" ? " chip-on" : "") + "\" data-pay-process-kind=\"promissory\">Promissory</button>" +
        "</div>" +
        "<div class=\"payments-toolbar\">" +
        "<input id=\"payments-search\" type=\"search\" placeholder=\"Search name, account, reference, period, or staff\" value=\"" + esc(paymentsUi.q) + "\">" +
        "</div>" +
        "<p class=\"payments-summary\">Showing " + logRows.length + " of " + count + " process rows · payment total on this page " + esc(money(processPaymentTotal(logRows))) + "</p>" +
        processPagerHtml(paymentsUi.processPage, count) +
        processLogTableHtml(logRows) +
        "</section>");
      document.getElementById("tab-confirmed").onclick = function () {
        paymentsUi.tab = "confirmed";
        renderPayments();
      };
      document.getElementById("tab-pending").onclick = function () {
        paymentsUi.tab = "pending";
        renderPayments();
      };
      document.getElementById("tab-process").onclick = function () {
        paymentsUi.tab = "process";
        renderPayments();
      };
      app.querySelectorAll("[data-pay-process-kind]").forEach(function (button) {
        button.onclick = function () {
          paymentsUi.processKind = button.getAttribute("data-pay-process-kind") || "all";
          paymentsUi.processPage = 0;
          paintPayments(rows);
        };
      });
      document.getElementById("payments-search").oninput = function (event) {
        paymentsUi.q = event.target.value;
        paymentsUi.processPage = 0;
        paintPayments(rows);
        var search = document.getElementById("payments-search");
        if (search) {
          search.focus();
          search.selectionStart = search.selectionEnd = search.value.length;
        }
      };
      var prev = document.getElementById("process-prev");
      var next = document.getElementById("process-next");
      if (prev) prev.onclick = function () {
        if (paymentsUi.processPage > 0) paymentsUi.processPage -= 1;
        paintPayments(rows);
      };
      if (next) next.onclick = function () {
        paymentsUi.processPage += 1;
        paintPayments(rows);
      };
      var search = document.getElementById("payments-search");
      if (search && paymentsUi.q) {
        search.focus();
        search.selectionStart = search.selectionEnd = search.value.length;
      }
    });
  }

  function paintPayments(rows) {
    var pendingAll = rows.filter(function (row) { return row.status === "pending"; });
    var confirmedAll = rows.filter(function (row) { return row.status === "confirmed"; });
    if (paymentsUi.tab === "process") {
      paintPaymentProcess(rows, pendingAll, confirmedAll);
      return;
    }
    var query = paymentsUi.q.trim().toLowerCase();
    var source = paymentsUi.tab === "pending" ? pendingAll : confirmedAll;
    var visible = source.filter(function (row) { return paymentMatches(row, query, paymentsUi.cutoff); });
    var activeTotal = 0;
    var reversedCount = 0;
    visible.forEach(function (row) {
      if (row.reversed_at) reversedCount += 1;
      else activeTotal += Number(row.amount) || 0;
    });
    var current = currentCutoffLabel();
    var previous = previousCutoffLabel();
    function paymentRow(row) {
      var person = row.customers || {};
      var bill = row.invoices || {};
      var actions = "";
      if (row.status === "pending") {
        actions = "<button type=\"button\" class=\"btn\" data-confirm=\"" + row.id + "\">Confirm</button> <button type=\"button\" class=\"btn secondary\" data-reject=\"" + row.id + "\">Reject</button>";
      } else if (row.status === "confirmed" && !row.reversed_at) {
        actions = "<button type=\"button\" class=\"btn secondary\" data-reverse=\"" + row.id + "\">Reverse Payment</button>";
      }
      return "<tr data-payment=\"" + row.id + "\">" +
        "<td>" + esc(formatShortDate(row.submitted_at) || "—") + "</td>" +
        "<td><strong>" + esc(person.name || "Customer") + "</strong></td>" +
        "<td class=\"pay-mono\">" + esc(person.account_number || "—") + "</td>" +
        "<td>" + esc(formatPeriodLabel(bill.period) || "—") + "</td>" +
        "<td class=\"pay-amount\">" + esc(money(row.amount)) + "</td>" +
        "<td>" + esc(row.method || "—") + "</td>" +
        "<td class=\"pay-mono\">" + esc(row.reference_no || "—") + "</td>" +
        "<td>" + esc(row.cutoff || "—") + "</td>" +
        "<td>" + statusPill(row.status) + (row.reversed_at ? " <span class=\"verify-badge is-bad\">REVERSED</span> " + esc(row.reversal_reason || "") : "") + "</td>" +
        "<td>" + (row.proof_path ? "<div id=\"proof-" + row.id + "\" class=\"pay-proof\"></div>" : "—") + "</td>" +
        "<td class=\"pay-actions\">" + (actions || "—") + "</td></tr>";
    }
    var pendingCount = paymentsUi.pendingCount || pendingAll.length;
    var confirmedCount = paymentsUi.confirmedCount || confirmedAll.length;
    shell("<section class=\"panel\"><h1>Payments</h1><p class=\"muted\">This queue confirms older portal payments and records cash. Generated payment receipts are on Receipts.</p>" +
      "<div class=\"tabs\"><button type=\"button\" id=\"tab-confirmed\"" + (paymentsUi.tab === "confirmed" ? " class=\"active\"" : "") + ">Confirmed <span class=\"pay-tab-badge is-ok\">" + confirmedCount + "</span></button>" +
      "<button type=\"button\" id=\"tab-pending\" class=\"" + (paymentsUi.tab === "pending" ? "active" : "") + (pendingCount > 0 ? " pay-tab-alert" : "") + "\">Pending <span class=\"pay-tab-badge" + (pendingCount > 0 ? " is-alert" : "") + "\">" + pendingCount + "</span></button>" +
      "<button type=\"button\" id=\"tab-process\"" + (paymentsUi.tab === "process" ? " class=\"active\"" : "") + ">Process Log</button></div>" +
      "<div class=\"payments-toolbar\">" +
      "<input id=\"payments-search\" type=\"search\" placeholder=\"Search name, account, reference, period, or cut-off\" value=\"" + esc(paymentsUi.q) + "\">" +
      "<select id=\"payments-cutoff\" aria-label=\"Cut-off\">" +
      "<option value=\"\">All cut-offs</option>" +
      "<option value=\"" + esc(current) + "\"" + (paymentsUi.cutoff === current ? " selected" : "") + ">" + esc(current) + " (Current)</option>" +
      "<option value=\"" + esc(previous) + "\"" + (paymentsUi.cutoff === previous ? " selected" : "") + ">" + esc(previous) + " (Previous)</option>" +
      "</select></div>" +
      manualSection("payments", "<form id=\"cash-form\" class=\"grid two\">" +
      "<div class=\"field\"><label>Customer</label><select id=\"cash-customer\" required><option value=\"\">Select</option>" + customerChoices() + "</select></div>" +
      "<div class=\"field\"><label>Invoice</label><select id=\"cash-invoice\" required><option value=\"\">Select customer first</option></select></div>" +
      "<div class=\"field\"><label>Amount</label><input id=\"cash-amount\" type=\"number\" min=\"0.01\" step=\"0.01\" required></div>" +
      "<div class=\"field\"><label>Reference</label><input id=\"cash-ref\" required value=\"CASH\"></div>" +
      "<button class=\"btn\" type=\"submit\">Record cash payment</button></form>") +
      "<p class=\"payments-summary\">Showing " + visible.length + " payment" + (visible.length === 1 ? "" : "s") + " · " + esc(money(activeTotal)) +
      (reversedCount ? " · " + reversedCount + " reversed, excluded from the total" : "") +
      (paymentsUi.hasMore ? " · newest " + (paymentsUi.loaded || visible.length) + " loaded" : "") + "</p>" +
      "<div class=\"table-card fb-table payments-table\"><table><thead><tr>" +
      "<th>Date</th><th>Customer</th><th>Account</th><th>Bill Period</th><th class=\"pay-amount\">Amount</th><th>Method</th><th>Reference</th><th>Cut-off</th><th>Status</th><th>Proof</th><th>Actions</th>" +
      "</tr></thead><tbody>" + (visible.map(paymentRow).join("") || "<tr><td colspan=\"11\">No payments in this view.</td></tr>") + "</tbody></table></div>" +
      (paymentsUi.hasMore ? "<p class=\"list-more\"><button type=\"button\" class=\"btn secondary\" id=\"payments-more\">Show more</button></p>" : "") +
      "</section>");
    signProofBatch(visible);
    document.getElementById("tab-confirmed").onclick = function () {
      paymentsUi.tab = "confirmed";
      renderPayments();
    };
    document.getElementById("tab-pending").onclick = function () {
      paymentsUi.tab = "pending";
      renderPayments();
    };
    document.getElementById("tab-process").onclick = function () {
      paymentsUi.tab = "process";
      paymentsUi.processPage = 0;
      renderPayments();
    };
    var morePay = document.getElementById("payments-more");
    if (morePay) morePay.onclick = function () { renderPayments(true); };
    document.getElementById("payments-search").oninput = function (event) {
      paymentsUi.q = event.target.value;
      paymentsUi.processPage = 0;
      paintPayments(rows);
      var search = document.getElementById("payments-search");
      if (search) {
        search.focus();
        search.selectionStart = search.selectionEnd = search.value.length;
      }
    };
    document.getElementById("payments-cutoff").onchange = function (event) {
      paymentsUi.cutoff = event.target.value;
      renderPayments();
    };
    app.querySelectorAll("[data-confirm], [data-reject]").forEach(function (button) {
      button.onclick = function () {
        var confirming = button.hasAttribute("data-confirm");
        var id = button.getAttribute(confirming ? "data-confirm" : "data-reject");
        db.from("payments").update({
          status: confirming ? "confirmed" : "rejected",
          confirmed_by: sessionEmail,
          confirmed_at: new Date().toISOString()
        }).eq("id", id).then(function (update) {
          if (update.error) return flash(errText(update.error));
          renderPayments();
        });
      };
    });
    app.querySelectorAll("[data-reverse]").forEach(function (button) {
      button.onclick = function () {
        var reason = window.prompt("Enter the reversal reason. The payment stays on record.");
        if (reason == null) return;
        reason = String(reason).trim();
        if (reason.length < 3) return flash("Enter a reversal reason.");
        db.rpc("admin_reverse_payment", { p_payment_id: button.getAttribute("data-reverse"), p_reason: reason }).then(function (result) {
          if (result.error) return flash(errText(result.error));
          flash("Payment reversed. The original row was kept.", true);
          masterPayMap = null;
          renderPayments();
        });
      };
    });
    document.getElementById("cash-customer").onchange = function (event) {
      db.from("invoices").select("id, period, amount, status").eq("customer_id", event.target.value).in("status", ["unpaid", "pending"]).then(function (bills) {
        var select = document.getElementById("cash-invoice");
        select.innerHTML = (bills.data || []).map(function (bill) {
          return "<option value=\"" + bill.id + "\" data-amount=\"" + bill.amount + "\">" + esc(formatPeriodLabel(bill.period) || bill.period) + " · " + esc(money(bill.amount)) + "</option>";
        }).join("") || "<option value=\"\">No open bill</option>";
        var first = select.options[0];
        if (first && first.getAttribute("data-amount")) document.getElementById("cash-amount").value = first.getAttribute("data-amount");
      });
    };
    document.getElementById("cash-invoice").onchange = function (event) {
      var option = event.target.options[event.target.selectedIndex];
      var amount = option && option.getAttribute("data-amount");
      if (amount) document.getElementById("cash-amount").value = amount;
    };
    document.getElementById("cash-form").onsubmit = function (event) {
      event.preventDefault();
      db.from("payments").insert({
        customer_id: document.getElementById("cash-customer").value,
        invoice_id: document.getElementById("cash-invoice").value,
        amount: Number(document.getElementById("cash-amount").value),
        method: "cash",
        reference_no: document.getElementById("cash-ref").value.trim(),
        status: "confirmed",
        source: "admin",
        confirmed_by: sessionEmail,
        confirmed_at: new Date().toISOString()
      }).then(function (insert) {
        if (insert.error) return flash(errText(insert.error));
        flash("Cash payment recorded.", true);
        renderPayments();
      });
    };
    focusLanded();
  }

  var NODE_COLORS = { OLT: "#FF0000", LCP: "#B87333", NAP: "#2C2F33", CLOSURE: "#6B6F76", POLE: "#D4A574", OTHER: "#111" };
  var STAGE_COLORS = { inquiry: "#6B6F76", in_progress: "#B87333", encoded: "#D4A574", active: "#FF0000" };

  function osmTiles() {
    return L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors"
    });
  }

  function customerPinColor(row, openBills) {
    if (row.for_disconnection) return "#9AA0A6";
    if (row.stage === "inquiry" || row.stage === "in_progress" || row.stage === "encoded") return "#B87333";
    var bills = openBills[row.id] || [];
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    var overdue = bills.some(function (bill) {
      return bill.due_date && new Date(String(bill.due_date).slice(0, 10) + "T00:00:00") < today;
    });
    if (overdue) return "#FF0000";
    if (bills.length) return "#E07A3D";
    if (row.stage === "active") return "#2E7D32";
    return "#6B6F76";
  }

  function pinStatus(row, openBills) {
    if (row.for_disconnection) return "Disconnected";
    if (row.stage !== "active") return stageLabel(row.stage);
    var bills = openBills[row.id] || [];
    if (!bills.length) return "Active / paid";
    return "Unpaid";
  }

  function renderMap() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Network map</h1>" +
      "<div class=\"filters\">" +
      "<select id=\"map-area\"><option value=\"\">All areas</option></select>" +
      "<select id=\"map-investor\"><option value=\"\">All investors</option></select>" +
      "<select id=\"map-lp\"><option value=\"\">All LPs</option></select>" +
      "<select id=\"map-nap\"><option value=\"\">All NAPs</option></select>" +
      "<label class=\"field check\"><input id=\"layer-lp\" type=\"checkbox\" checked> LP to NAP</label>" +
      "<label class=\"field check\"><input id=\"layer-cust\" type=\"checkbox\" checked> NAP to customer</label>" +
      "<label class=\"field check\"><input id=\"layer-areas\" type=\"checkbox\" checked> Areas</label>" +
      "</div>" +
      "<div id=\"ops-map\" class=\"ops-map\"></div>" +
      "<div class=\"legend\" id=\"map-legend\"></div>" +
      "<p id=\"map-note\" class=\"muted\"></p>" +
      "<div class=\"actions\">" +
      "<button type=\"button\" class=\"btn secondary\" id=\"add-node\">Add node</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"add-lp\">Add LP</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"add-nap\">Add NAP</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"draw-area\">Draw area</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"use-location\">Use my current location</button>" +
      "</div>" +
      "<div class=\"modal form-modal\" id=\"node-modal\" hidden><div class=\"modal-card form-modal-card\" role=\"dialog\" aria-modal=\"true\"><div class=\"form-modal-head\"><div><h2>Add node</h2><p class=\"muted\">Save a network node at the point you clicked.</p></div><button type=\"button\" class=\"btn secondary form-modal-close\" data-close-modal=\"node-modal\" aria-label=\"Close\">×</button></div><form id=\"node-form\" class=\"grid two\">" +
      "<input type=\"hidden\" id=\"node-id\"><input type=\"hidden\" id=\"node-lat\"><input type=\"hidden\" id=\"node-lng\">" +
      "<div class=\"field\"><label>Type</label><select id=\"node-type\"><option>OLT</option><option>LCP</option><option>NAP</option><option>CLOSURE</option><option>POLE</option><option>OTHER</option></select></div>" +
      "<div class=\"field\"><label>Name</label><input id=\"node-name\" required></div>" +
      "<div class=\"field\"><label>Ports</label><input id=\"node-ports\" type=\"number\" min=\"0\" step=\"1\"></div>" +
      "<div class=\"field\"><label>Notes</label><input id=\"node-notes\"></div>" +
      "<div class=\"actions\"><button class=\"btn\" type=\"submit\">Save node</button><button class=\"btn secondary\" type=\"button\" id=\"node-cancel\">Cancel</button></div></form></div></div>" +
      "<div class=\"modal form-modal\" id=\"lp-modal\" hidden><div class=\"modal-card form-modal-card\" role=\"dialog\" aria-modal=\"true\"><div class=\"form-modal-head\"><div><h2>Add LP</h2><p class=\"muted\">Save a light pole at the point you clicked.</p></div><button type=\"button\" class=\"btn secondary form-modal-close\" data-close-modal=\"lp-modal\" aria-label=\"Close\">×</button></div><form id=\"lp-form\" class=\"grid two\">" +
      "<input type=\"hidden\" id=\"lp-id\"><input type=\"hidden\" id=\"lp-lat\"><input type=\"hidden\" id=\"lp-lng\">" +
      "<div class=\"field\"><label for=\"lp-code\">Code</label><input id=\"lp-code\" required></div>" +
      "<div class=\"field\"><label for=\"lp-name\">Name</label><input id=\"lp-name\" required></div>" +
      "<div class=\"field\"><label for=\"lp-area\">Area</label><input id=\"lp-area\"></div>" +
      "<div class=\"field\"><label for=\"lp-sub\">Sub area</label><input id=\"lp-sub\"></div>" +
      "<div class=\"field\"><label for=\"lp-ports\">Port capacity</label><input id=\"lp-ports\" type=\"number\" min=\"0\" step=\"1\"></div>" +
      "<div class=\"field\"><label for=\"lp-notes\">Notes</label><input id=\"lp-notes\"></div>" +
      "<div class=\"field\"><label for=\"lp-photo\">Photo</label><input id=\"lp-photo\" type=\"file\" accept=\"image/jpeg,image/png,image/webp\"></div>" +
      "<div class=\"actions\"><button class=\"btn\" type=\"submit\">Save LP</button><button class=\"btn secondary\" type=\"button\" id=\"lp-cancel\">Cancel</button></div></form></div></div>" +
      "<div class=\"modal form-modal\" id=\"nap-modal\" hidden><div class=\"modal-card form-modal-card\" role=\"dialog\" aria-modal=\"true\"><div class=\"form-modal-head\"><div><h2>Add NAP</h2><p class=\"muted\">Save a NAP box at the point you clicked.</p></div><button type=\"button\" class=\"btn secondary form-modal-close\" data-close-modal=\"nap-modal\" aria-label=\"Close\">×</button></div><form id=\"nap-form\" class=\"grid two\">" +
      "<input type=\"hidden\" id=\"nap-id\"><input type=\"hidden\" id=\"nap-lat\"><input type=\"hidden\" id=\"nap-lng\">" +
      "<div class=\"field\"><label for=\"nap-lp\">Parent LP</label><select id=\"nap-lp\"></select></div>" +
      "<div class=\"field\"><label for=\"nap-code\">Code</label><input id=\"nap-code\" required></div>" +
      "<div class=\"field\"><label for=\"nap-name\">Name</label><input id=\"nap-name\" required></div>" +
      "<div class=\"field\"><label for=\"nap-area\">Area</label><input id=\"nap-area\"></div>" +
      "<div class=\"field\"><label for=\"nap-sub\">Sub area</label><input id=\"nap-sub\"></div>" +
      "<div class=\"field\"><label for=\"nap-ports\">Port capacity</label><input id=\"nap-ports\" type=\"number\" min=\"1\" step=\"1\" value=\"8\"></div>" +
      "<div class=\"field\"><label for=\"nap-notes\">Notes</label><input id=\"nap-notes\"></div>" +
      "<div class=\"field\"><label for=\"nap-photo\">Photo</label><input id=\"nap-photo\" type=\"file\" accept=\"image/jpeg,image/png,image/webp\"></div>" +
      "<div class=\"actions\"><button class=\"btn\" type=\"submit\">Save NAP</button><button class=\"btn secondary\" type=\"button\" id=\"nap-cancel\">Cancel</button></div></form></div></div>" +
      "<div class=\"modal form-modal\" id=\"area-modal\" hidden><div class=\"modal-card form-modal-card\" role=\"dialog\" aria-modal=\"true\"><div class=\"form-modal-head\"><div><h2>Draw area</h2><p class=\"muted\">Name the area after you click its corners.</p></div><button type=\"button\" class=\"btn secondary form-modal-close\" data-close-modal=\"area-modal\" aria-label=\"Close\">×</button></div><form id=\"area-form\" class=\"grid\">" +
      "<p class=\"muted\" id=\"area-count\">Click the map to add corners.</p>" +
      "<div class=\"field\"><label for=\"area-name\">Area name</label><input id=\"area-name\" required></div>" +
      "<div class=\"actions\"><button class=\"btn\" type=\"submit\">Save area</button><button class=\"btn secondary\" type=\"button\" id=\"area-cancel\">Cancel</button></div></form></div></div>" +
      "<div id=\"node-list\"></div><div id=\"full-naps\"></div></section>");
    if (!window.L) {
      flash("Map library did not load.");
      return;
    }
    var map = L.map("ops-map").setView([14.711, 121.110], 14);
    osmTiles().addTo(map);
    var adding = "";
    var areaPoints = [];
    var areaLine = null;
    document.getElementById("add-node").onclick = function () { adding = "node"; this.textContent = "Click the map…"; };
    document.getElementById("add-lp").onclick = function () { adding = "lp"; this.textContent = "Click the map…"; };
    document.getElementById("add-nap").onclick = function () { adding = "nap"; this.textContent = "Click the map…"; };
    document.getElementById("draw-area").onclick = function () {
      adding = "area";
      areaPoints = [];
      document.getElementById("area-modal").hidden = false;
      document.getElementById("area-count").textContent = "Click the map to add corners.";
    };
    document.getElementById("node-cancel").onclick = function () { document.getElementById("node-modal").hidden = true; adding = ""; };
    document.getElementById("lp-cancel").onclick = function () { document.getElementById("lp-modal").hidden = true; adding = ""; };
    document.getElementById("nap-cancel").onclick = function () { document.getElementById("nap-modal").hidden = true; adding = ""; };
    document.getElementById("area-cancel").onclick = function () {
      document.getElementById("area-modal").hidden = true;
      adding = "";
      if (areaLine) map.removeLayer(areaLine);
    };
    document.getElementById("use-location").onclick = function () {
      if (!navigator.geolocation) return flash("This browser has no location.");
      navigator.geolocation.getCurrentPosition(function (pos) {
        var lat = pos.coords.latitude;
        var lng = pos.coords.longitude;
        ["node", "lp", "nap"].forEach(function (prefix) {
          var latEl = document.getElementById(prefix + "-lat");
          var lngEl = document.getElementById(prefix + "-lng");
          if (latEl && !document.getElementById(prefix + "-modal").hidden) {
            latEl.value = lat;
            lngEl.value = lng;
          }
        });
        map.setView([lat, lng], 17);
        flash("Location set on the open form. Open Add LP or Add NAP first if none is open.", true);
      }, function () { flash("Location was blocked."); });
    };
    map.on("click", function (event) {
      if (adding === "node") {
        document.getElementById("node-id").value = "";
        document.getElementById("node-lat").value = event.latlng.lat;
        document.getElementById("node-lng").value = event.latlng.lng;
        document.getElementById("node-modal").hidden = false;
        adding = "";
        document.getElementById("add-node").textContent = "Add node";
      } else if (adding === "lp") {
        document.getElementById("lp-id").value = "";
        document.getElementById("lp-lat").value = event.latlng.lat;
        document.getElementById("lp-lng").value = event.latlng.lng;
        document.getElementById("lp-modal").hidden = false;
        adding = "";
        document.getElementById("add-lp").textContent = "Add LP";
      } else if (adding === "nap") {
        document.getElementById("nap-id").value = "";
        document.getElementById("nap-lat").value = event.latlng.lat;
        document.getElementById("nap-lng").value = event.latlng.lng;
        document.getElementById("nap-modal").hidden = false;
        adding = "";
        document.getElementById("add-nap").textContent = "Add NAP";
      } else if (adding === "area") {
        areaPoints.push(event.latlng);
        if (areaLine) map.removeLayer(areaLine);
        areaLine = L.polyline(areaPoints, { color: "#B87333" }).addTo(map);
        document.getElementById("area-count").textContent = areaPoints.length + " corners. Click Save area when the shape is closed enough.";
      }
    });
    function quiet(builder) {
      return builder.then(function (result) { return result.error ? [] : (result.data || []); }).catch(function () { return []; });
    }
    Promise.all([
      db.from("network_nodes").select("*"),
      allRows(function (from, to) {
        return db.from("customers").select("id, name, account_number, stage, latitude, longitude, area, investor_id, plan, plan_speed, for_disconnection, lp_id, nap_id").order("id").range(from, to);
      }, viewGen).then(function (result) {
        if (!result.error) return result;
        return allRows(function (from, to) {
          return db.from("customers").select("id, name, account_number, stage, latitude, longitude, area, investor_id, plan, plan_speed, for_disconnection").order("id").range(from, to);
        }, viewGen);
      }),
      db.from("invoices").select("customer_id, status, amount, due_date").in("status", ["unpaid", "pending"]),
      quiet(db.from("distribution_points").select("*")),
      quiet(db.from("nap_boxes").select("*")),
      quiet(db.from("area_polygons").select("*"))
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error) throw parts[0].error;
      var nodes = parts[0].data || [];
      var customers = (parts[1].error ? [] : (parts[1].data || [])).filter(function (row) { return !isArchived(row); });
      var invoices = parts[2].error ? [] : (parts[2].data || []);
      var lps = parts[3] || [];
      var naps = parts[4] || [];
      var areas = parts[5] || [];
      if (!lps.length && !naps.length) document.getElementById("map-note").textContent = "LP and NAP tables appear after supabase/migrations/20261120_network_map.sql is applied. Existing nodes and customer pins still show.";
      var openBills = {};
      invoices.forEach(function (bill) {
        if (!openBills[bill.customer_id]) openBills[bill.customer_id] = [];
        openBills[bill.customer_id].push(bill);
      });
      var used = {};
      customers.forEach(function (row) { if (row.nap_id) used[row.nap_id] = (used[row.nap_id] || 0) + 1; });
      var areaNames = [];
      customers.forEach(function (row) { if (row.area && areaNames.indexOf(row.area) === -1) areaNames.push(row.area); });
      areas.forEach(function (row) { if (areaNames.indexOf(row.area_name) === -1) areaNames.push(row.area_name); });
      areaNames.sort();
      document.getElementById("map-area").innerHTML = "<option value=\"\">All areas</option>" + areaNames.map(function (name) {
        var count = customers.filter(function (row) { return row.area === name; }).length;
        return "<option value=\"" + esc(name) + "\">" + esc(name) + " (" + count + ")</option>";
      }).join("");
      document.getElementById("map-investor").innerHTML = "<option value=\"\">All investors</option>" + state.investors.map(function (inv) {
        return "<option value=\"" + inv.id + "\">" + esc(investorLabel(inv)) + "</option>";
      }).join("");
      document.getElementById("map-lp").innerHTML = "<option value=\"\">All LPs</option>" + lps.map(function (row) {
        return "<option value=\"" + row.id + "\">" + esc(row.code + " · " + row.name) + "</option>";
      }).join("");
      document.getElementById("map-nap").innerHTML = "<option value=\"\">All NAPs</option>" + naps.map(function (row) {
        return "<option value=\"" + row.id + "\">" + esc(row.code + " · " + row.name) + "</option>";
      }).join("");
      document.getElementById("nap-lp").innerHTML = lps.map(function (row) {
        return "<option value=\"" + row.id + "\">" + esc(row.code + " · " + row.name) + "</option>";
      }).join("");
      var legend = "<span class=\"legend-item\"><i style=\"background:#2E7D32\"></i>Active / paid</span>" +
        "<span class=\"legend-item\"><i style=\"background:#FF0000\"></i>Unpaid / overdue</span>" +
        "<span class=\"legend-item\"><i style=\"background:#B87333\"></i>New</span>" +
        "<span class=\"legend-item\"><i style=\"background:#9AA0A6\"></i>Disconnected</span>";
      areaNames.forEach(function (name) {
        var count = customers.filter(function (row) { return row.area === name; }).length;
        legend += "<span class=\"legend-item\"><i style=\"background:#B87333\"></i>" + esc(name) + " " + count + "</span>";
      });
      document.getElementById("map-legend").innerHTML = legend;
      var lpLayer = L.layerGroup().addTo(map);
      var custLineLayer = L.layerGroup().addTo(map);
      var areaLayer = L.layerGroup().addTo(map);
      var cluster = L.markerClusterGroup ? L.markerClusterGroup({ chunkedLoading: true, maxClusterRadius: 45 }) : L.layerGroup();
      map.addLayer(cluster);
      nodes.forEach(function (node) {
        var marker = L.circleMarker([node.latitude, node.longitude], {
          radius: 8, color: NODE_COLORS[node.node_type] || "#111", fillOpacity: 0.9
        }).addTo(map);
        marker.bindPopup("<strong>" + esc(node.node_type) + "</strong> " + esc(node.name) +
          "<br><button type=\"button\" class=\"btn secondary\" id=\"edit-" + node.id + "\">Edit</button>");
        marker.on("popupopen", function () {
          var button = document.getElementById("edit-" + node.id);
          if (!button) return;
          button.onclick = function () {
            document.getElementById("node-id").value = node.id;
            document.getElementById("node-type").value = node.node_type;
            document.getElementById("node-name").value = node.name;
            document.getElementById("node-ports").value = node.ports || "";
            document.getElementById("node-notes").value = node.notes || "";
            document.getElementById("node-lat").value = node.latitude;
            document.getElementById("node-lng").value = node.longitude;
            document.getElementById("node-modal").hidden = false;
          };
        });
      });
      function draw() {
        lpLayer.clearLayers();
        custLineLayer.clearLayers();
        areaLayer.clearLayers();
        cluster.clearLayers();
        var area = document.getElementById("map-area").value;
        var investor = document.getElementById("map-investor").value;
        var lpId = document.getElementById("map-lp").value;
        var napId = document.getElementById("map-nap").value;
        var visible = customers.filter(function (row) {
          return (!area || row.area === area) && (!investor || row.investor_id === investor) &&
            (!lpId || row.lp_id === lpId) && (!napId || row.nap_id === napId);
        });
        if (document.getElementById("layer-lp").checked) {
          naps.forEach(function (nap) {
            var parent = lps.filter(function (lp) { return lp.id === nap.lp_id; })[0];
            if (!parent) return;
            L.polyline([[parent.latitude, parent.longitude], [nap.latitude, nap.longitude]], { color: "#B87333", weight: 2 }).addTo(lpLayer);
          });
        }
        lps.forEach(function (lp) {
          L.circleMarker([lp.latitude, lp.longitude], { radius: 9, color: "#FF0000", fillColor: "#FF0000", fillOpacity: 0.9 }).addTo(lpLayer)
            .bindPopup("<strong>LP " + esc(lp.code) + "</strong><br>" + esc(lp.name) + "<br>" + esc(lp.area || ""));
        });
        naps.forEach(function (nap) {
          var count = used[nap.id] || 0;
          var cap = nap.port_capacity || 0;
          var badge = L.divIcon({
            className: "nap-badge",
            html: "<span>" + count + "/" + (cap || "–") + "</span>",
            iconSize: [46, 22],
            iconAnchor: [23, 11]
          });
          L.marker([nap.latitude, nap.longitude], { icon: badge }).addTo(lpLayer).bindPopup(
            "<strong>NAP " + esc(nap.code) + "</strong><br>" + esc(nap.name) + "<br>Ports " + count + "/" + (cap || "—")
          );
        });
        if (document.getElementById("layer-cust").checked) {
          visible.forEach(function (row) {
            if (row.latitude == null || row.longitude == null || !row.nap_id) return;
            var nap = naps.filter(function (item) { return item.id === row.nap_id; })[0];
            if (!nap) return;
            L.polyline([[nap.latitude, nap.longitude], [row.latitude, row.longitude]], { color: "#888", weight: 1, dashArray: "4 4" }).addTo(custLineLayer);
          });
        }
        visible.forEach(function (row) {
          if (row.latitude == null || row.longitude == null) return;
          var bills = openBillsFor(row.id);
          var balance = bills.reduce(function (sum, bill) { return sum + Number(bill.amount || 0); }, 0);
          var color = customerPinColor(row, openBills);
          var popup = "<strong>" + esc(row.name || "Customer") + "</strong><br>Account " + esc(row.account_number || "—") +
            "<br>" + esc(row.plan_speed || row.plan || "No plan") + "<br>" + esc(pinStatus(row, openBills)) +
            "<br>Balance " + esc(money(balance)) +
            "<br><a href=\"https://www.google.com/maps/search/?api=1&query=" + row.latitude + "," + row.longitude + "\" target=\"_blank\" rel=\"noopener\">Open in Google Maps</a>" +
            "<br><a href=\"#customer/" + row.id + "\">Open customer record</a>";
          L.circleMarker([row.latitude, row.longitude], { radius: 6, color: color, fillColor: color, fillOpacity: 0.9 })
            .bindPopup(popup).addTo(cluster);
        });
        if (document.getElementById("layer-areas").checked) {
          areas.forEach(function (poly) {
            var path = poly.path || [];
            if (path.length < 3) return;
            L.polygon(path.map(function (point) { return [point.lat, point.lng]; }), { color: "#FF0000", weight: 1, fillOpacity: 0.08 }).addTo(areaLayer)
              .bindPopup(esc(poly.area_name));
          });
        }
      }
      function openBillsFor(id) { return openBills[id] || []; }
      ["map-area", "map-investor", "map-lp", "map-nap", "layer-lp", "layer-cust", "layer-areas"].forEach(function (id) {
        document.getElementById(id).addEventListener("change", draw);
      });
      draw();
      document.getElementById("node-list").innerHTML = nodes.map(function (node) {
        return "<p>" + esc(node.node_type) + " · " + esc(node.name) +
          " <button type=\"button\" class=\"btn secondary\" data-edit-node=\"" + node.id + "\">Edit</button>" +
          " <button type=\"button\" class=\"btn secondary\" data-del-node=\"" + node.id + "\">Delete</button></p>";
      }).join("") + lps.map(function (lp) {
        return "<p>LP " + esc(lp.code) + " · " + esc(lp.name) + " <button type=\"button\" class=\"btn secondary\" data-del-lp=\"" + lp.id + "\">Delete</button></p>";
      }).join("") + naps.map(function (nap) {
        return "<p>NAP " + esc(nap.code) + " · " + esc(nap.name) + " <button type=\"button\" class=\"btn secondary\" data-del-nap=\"" + nap.id + "\">Delete</button></p>";
      }).join("");
      var full = naps.filter(function (nap) { return nap.port_capacity && (used[nap.id] || 0) >= nap.port_capacity; });
      document.getElementById("full-naps").innerHTML = "<h2>Full NAPs</h2>" + (full.map(function (nap) {
        return "<p>" + esc(nap.code) + " · " + (used[nap.id] || 0) + "/" + nap.port_capacity + "</p>";
      }).join("") || "<p class=\"muted\">No NAP is full.</p>");
      app.querySelectorAll("[data-del-node]").forEach(function (button) {
        button.onclick = function () {
          db.from("network_nodes").delete().eq("id", button.getAttribute("data-del-node")).then(function (del) {
            if (del.error) return flash(errText(del.error));
            renderMap();
          });
        };
      });
      app.querySelectorAll("[data-del-lp]").forEach(function (button) {
        button.onclick = function () {
          db.from("distribution_points").delete().eq("id", button.getAttribute("data-del-lp")).then(function (del) {
            if (del.error) return flash(errText(del.error));
            renderMap();
          });
        };
      });
      app.querySelectorAll("[data-del-nap]").forEach(function (button) {
        button.onclick = function () {
          db.from("nap_boxes").delete().eq("id", button.getAttribute("data-del-nap")).then(function (del) {
            if (del.error) return flash(errText(del.error));
            renderMap();
          });
        };
      });
      setTimeout(function () { map.invalidateSize(); }, 200);
    }).catch(function (error) { flash(errText(error)); });
    document.getElementById("node-form").onsubmit = function (event) {
      event.preventDefault();
      var record = {
        node_type: document.getElementById("node-type").value,
        name: document.getElementById("node-name").value.trim(),
        ports: document.getElementById("node-ports").value === "" ? null : Number(document.getElementById("node-ports").value),
        notes: document.getElementById("node-notes").value.trim() || null,
        latitude: Number(document.getElementById("node-lat").value),
        longitude: Number(document.getElementById("node-lng").value)
      };
      var id = document.getElementById("node-id").value;
      var query = id ? db.from("network_nodes").update(record).eq("id", id) : db.from("network_nodes").insert(record);
      query.then(function (save) {
        if (save.error) return flash(errText(save.error));
        renderMap();
      });
    };
    function savePhoto(file) {
      if (!file) return Promise.resolve(null);
      var ext = file.type === "image/png" ? "png" : (file.type === "image/webp" ? "webp" : "jpg");
      var path = "assets/" + Date.now() + "-" + Math.floor(Math.random() * 10000) + "." + ext;
      return db.storage.from("network-photos").upload(path, file, { contentType: file.type || "image/jpeg", upsert: false }).then(function (result) {
        if (result.error) throw result.error;
        return path;
      });
    }
    document.getElementById("lp-form").onsubmit = function (event) {
      event.preventDefault();
      var file = document.getElementById("lp-photo").files[0];
      savePhoto(file).then(function (path) {
        var record = {
          code: document.getElementById("lp-code").value.trim(),
          name: document.getElementById("lp-name").value.trim(),
          area: document.getElementById("lp-area").value.trim() || null,
          sub_area: document.getElementById("lp-sub").value.trim() || null,
          port_capacity: document.getElementById("lp-ports").value === "" ? null : Number(document.getElementById("lp-ports").value),
          notes: document.getElementById("lp-notes").value.trim() || null,
          latitude: Number(document.getElementById("lp-lat").value),
          longitude: Number(document.getElementById("lp-lng").value)
        };
        if (path) record.photo_path = path;
        var id = document.getElementById("lp-id").value;
        var query = id ? db.from("distribution_points").update(record).eq("id", id) : db.from("distribution_points").insert(record);
        return query;
      }).then(function (save) {
        if (save.error) return flash(errText(save.error));
        renderMap();
      }).catch(function (error) { flash(errText(error)); });
    };
    document.getElementById("nap-form").onsubmit = function (event) {
      event.preventDefault();
      var file = document.getElementById("nap-photo").files[0];
      savePhoto(file).then(function (path) {
        var record = {
          lp_id: document.getElementById("nap-lp").value || null,
          code: document.getElementById("nap-code").value.trim(),
          name: document.getElementById("nap-name").value.trim(),
          area: document.getElementById("nap-area").value.trim() || null,
          sub_area: document.getElementById("nap-sub").value.trim() || null,
          port_capacity: document.getElementById("nap-ports").value === "" ? null : Number(document.getElementById("nap-ports").value),
          notes: document.getElementById("nap-notes").value.trim() || null,
          latitude: Number(document.getElementById("nap-lat").value),
          longitude: Number(document.getElementById("nap-lng").value)
        };
        if (path) record.photo_path = path;
        var id = document.getElementById("nap-id").value;
        var query = id ? db.from("nap_boxes").update(record).eq("id", id) : db.from("nap_boxes").insert(record);
        return query;
      }).then(function (save) {
        if (save.error) return flash(errText(save.error));
        renderMap();
      }).catch(function (error) { flash(errText(error)); });
    };
    document.getElementById("area-form").onsubmit = function (event) {
      event.preventDefault();
      if (areaPoints.length < 3) return flash("Add at least 3 corners.");
      db.from("area_polygons").insert({
        area_name: document.getElementById("area-name").value.trim(),
        path: areaPoints.map(function (point) { return { lat: point.lat, lng: point.lng }; })
      }).then(function (save) {
        if (save.error) return flash(errText(save.error));
        renderMap();
      });
    };
  }

  function renderRepairs() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Repairs</h1><p class=\"muted\">Loading…</p></section>");
    db.from("repair_tickets").select("*, customers(name, account_number), technicians(name)").order("created_at", { ascending: false }).then(function (result) {
      if (result.error) return showLoadError("Service Monitoring", result.error, renderRepairs);
      if (gen !== viewGen) return;
      var rows = result.data || [];
      var titles = { pending: "Pending", ongoing: "Ongoing", resolved: "Resolved" };
      var columns = ["pending", "ongoing", "resolved"].map(function (status) {
        var cards = rows.filter(function (row) { return row.status === status; }).map(function (row) {
          var person = row.customers || {};
          var next = status === "pending" ? "ongoing" : (status === "ongoing" ? "resolved" : "");
          var prev = status === "resolved" ? "ongoing" : (status === "ongoing" ? "pending" : "");
          var job = ticketTone({ status: row.status === "resolved" ? "Closed - Resolved" : (row.status === "ongoing" ? "In Progress" : row.status), technician_id: row.technician_id, assigned_to: row.technician_id });
          return "<article class=\"row-card tone-row tone-" + job[0] + "\"><strong>" + esc(categoryLabel(row.title)) + "</strong><p class=\"meta\">" +
            esc(person.name || "No customer") + " · " + esc(row.priority) + " · " + toneChip(job[0], row.technician_id ? (job[1] + (row.technicians ? " · " + row.technicians.name : "")) : "Unassigned") + "</p>" +
            "<p>" + esc(row.description || "") + "</p>" +
            "<div class=\"actions\">" +
            (prev ? "<button type=\"button\" class=\"btn secondary\" data-repair=\"" + row.id + "\" data-status=\"" + prev + "\">Move to " + titles[prev] + "</button>" : "") +
            (next ? "<button type=\"button\" class=\"btn\" data-repair=\"" + row.id + "\" data-status=\"" + next + "\">Move to " + titles[next] + "</button>" : "") +
            "</div></article>";
        }).join("");
        return "<div class=\"kanban-col\"><h2>" + titles[status] + "</h2>" + (cards || "<p class=\"muted\">None</p>") + "</div>";
      }).join("");
      shell("<section class=\"panel\"><h1>Repairs</h1>" + manualSection("repairs", "<form id=\"repair-form\" class=\"grid two\">" +
        "<div class=\"field\"><label>Customer</label><select id=\"repair-customer\"><option value=\"\">None</option>" + customerChoices() + "</select></div>" +
        "<div class=\"field\"><label>Technician</label><select id=\"repair-tech\"><option value=\"\">None</option>" + state.technicians.filter(function (tech) { return tech.active; }).map(function (tech) {
          return "<option value=\"" + tech.id + "\">" + esc(tech.name) + "</option>";
        }).join("") + "</select></div>" +
        "<div class=\"field\"><label>Title</label><input id=\"repair-title\" required></div>" +
        "<div class=\"field\"><label>Priority</label><select id=\"repair-priority\"><option>low</option><option selected>normal</option><option>high</option></select></div>" +
        "<div class=\"field\"><label>Description</label><textarea id=\"repair-desc\"></textarea></div>" +
        "<button class=\"btn\" type=\"submit\">Create ticket</button></form>") +
        toneLegend([["unassigned", "Unassigned"], ["assigned", "Assigned"], ["progress", "In Progress"], ["resolved", "Resolved"]]) +
        "</section><div class=\"kanban\">" + columns + "</div>");
      document.getElementById("repair-form").onsubmit = function (event) {
        event.preventDefault();
        db.from("repair_tickets").insert({
          customer_id: document.getElementById("repair-customer").value || null,
          technician_id: document.getElementById("repair-tech").value || null,
          title: document.getElementById("repair-title").value.trim(),
          description: document.getElementById("repair-desc").value.trim() || null,
          priority: document.getElementById("repair-priority").value,
          created_by: sessionEmail
        }).then(function (insert) {
          if (insert.error) return flash(errText(insert.error));
          renderRepairs();
        });
      };
      app.querySelectorAll("[data-repair]").forEach(function (button) {
        button.onclick = function () {
          var status = button.getAttribute("data-status");
          var patch = { status: status, resolved_at: status === "resolved" ? new Date().toISOString() : null };
          db.from("repair_tickets").update(patch).eq("id", button.getAttribute("data-repair")).then(function (update) {
            if (update.error) return flash(errText(update.error));
            renderRepairs();
          });
        };
      });
    }).catch(function (error) {
      if (gen !== viewGen) return;
      showLoadError("Service Monitoring", error, renderRepairs);
    });
  }

  function renderSettings() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Settings</h1><p class=\"muted\">Loading…</p></section>");
    Promise.all([
      db.from("app_settings").select("*").order("key"),
      db.from("material_prices").select("*").order("item")
    ]).then(function (parts) {
      var result = parts[0];
      if (result.error) return flash(errText(result.error));
      if (gen !== viewGen) return;
      var prices = parts[1].error ? [] : (parts[1].data || []);
      var fields = [
        ["gcash_number", "GCash number"],
        ["gcash_name", "GCash name"],
        ["gcash_qr_url", "GCash QR image URL"],
        ["payment_note", "Payment note"],
        ["grace_days", "Grace period (days)"],
        ["installation_fee", "Installation fee (₱)"],
        ["account_number_format", "Account number format"],
        ["ticket_issues", "Ticket issues (one per line)"]
      ];
      var values = {};
      (result.data || []).forEach(function (row) { values[row.key] = row.value || ""; });
      shell("<section class=\"panel\"><h1>Settings</h1><form id=\"settings-form\" class=\"grid\">" +
        fields.map(function (field) {
          var input = field[0] === "payment_note" || field[0] === "ticket_issues"
            ? "<textarea id=\"set-" + field[0] + "\">" + esc(values[field[0]] || "") + "</textarea>"
            : "<input id=\"set-" + field[0] + "\" value=\"" + esc(values[field[0]] || "") + "\">";
          return "<div class=\"field\"><label for=\"set-" + field[0] + "\">" + esc(field[1]) + "</label>" + input + "</div>";
        }).join("") +
        "<button class=\"btn\" type=\"submit\">Save settings</button></form>" +
        (parts[1].error ? "<p class=\"muted\">Material prices appear after supabase/migrations/20261121_phase2_ops.sql is applied.</p>" :
          entryPopup("price-modal", "Material prices", "SC connector starts at ₱28. Leave a price blank until you set it. Blank prices are not posted as expenses.",
          "<form id=\"price-form\" class=\"grid two\">" +
          prices.map(function (row) {
            return "<div class=\"field\"><label for=\"price-" + esc(row.item) + "\">" + esc(row.item) + "</label><input id=\"price-" + esc(row.item) + "\" data-item=\"" + esc(row.item) + "\" type=\"number\" min=\"0\" step=\"0.01\" value=\"" + esc(row.unit_cost == null ? "" : row.unit_cost) + "\"></div>";
          }).join("") +
          "<button class=\"btn\" type=\"submit\">Save prices</button></form>")) +
        "</section>");
      document.getElementById("settings-form").onsubmit = function (event) {
        event.preventDefault();
        var writes = fields.map(function (field) {
          var privateSetting = field[0] === "grace_days" || field[0] === "installation_fee" || field[0] === "account_number_format" || field[0] === "ticket_issues";
          return db.from("app_settings").upsert({
            key: field[0],
            value: document.getElementById("set-" + field[0]).value,
            is_public: !privateSetting,
            updated_at: new Date().toISOString()
          });
        });
        Promise.all(writes).then(function (saved) {
          var failed = saved.filter(function (item) { return item.error; })[0];
          if (failed) return flash(errText(failed.error));
          flash("Settings saved.", true);
        });
      };
      var priceForm = document.getElementById("price-form");
      if (priceForm) priceForm.onsubmit = function (event) {
        event.preventDefault();
        var writes = Array.prototype.map.call(priceForm.querySelectorAll("[data-item]"), function (input) {
          var raw = input.value.trim();
          return db.from("material_prices").upsert({
            item: input.getAttribute("data-item"),
            unit_cost: raw === "" ? null : Number(raw),
            updated_at: new Date().toISOString()
          });
        });
        Promise.all(writes).then(function (saved) {
          var failed = saved.filter(function (item) { return item.error; })[0];
          if (failed) return flash(errText(failed.error));
          flash("Prices saved.", true);
        });
      };
    });
  }

  function portalCard(customer) {
    var pinState = customer.portal_pin_hash ? "PIN is set" : "No PIN yet";
    var access = customer.portal_enabled ? "Enabled" : "Disabled";
    var lock = customer.locked_until && new Date(customer.locked_until).getTime() > Date.now()
      ? " · Locked until " + manilaTime(customer.locked_until)
      : "";
    return formCard("Portal access",
      "<p class=\"muted\">" + esc(pinState) + " · " + esc(access) + esc(lock) + "</p>" +
      "<p class=\"muted\">The customer signs in at Customer Login with this account number and PIN. Leave the PIN blank to only enable or disable access.</p>" +
      entryPopup("portal-modal", "Portal access", "Set or clear the customer PIN and turn portal access on or off.",
      "<form id=\"portal-form\" class=\"grid two\">" +
      "<div class=\"field\"><label for=\"portal-pin\">New PIN</label><input id=\"portal-pin\" inputmode=\"numeric\" autocomplete=\"new-password\" minlength=\"6\" maxlength=\"8\" placeholder=\"6–8 digits\"></div>" +
      "<label class=\"field check\"><input id=\"portal-enabled\" type=\"checkbox\"" + (customer.portal_enabled ? " checked" : "") + "> Portal enabled</label>" +
      "<button class=\"btn\" type=\"submit\">Save portal access</button></form>"));
  }

  function wirePortalAccess(customer) {
    var form = document.getElementById("portal-form");
    if (!form || !customer || !customer.id) return;
    form.onsubmit = function (event) {
      event.preventDefault();
      var pin = document.getElementById("portal-pin").value.trim();
      var enabled = document.getElementById("portal-enabled").checked;
      db.rpc("admin_set_portal_pin", {
        customer_id: customer.id,
        pin: pin || null,
        p_enabled: enabled
      }).then(function (result) {
        if (result.error) return flash(errText(result.error));
        if (!result.data || result.data.ok !== true) return flash("Could not save portal access.");
        flash("Portal access saved.", true);
        loadCustomer(customer.id);
      });
    };
  }

  function billsCard(customer) {
    var rows = (state.invoices || []).map(function (bill) {
      return "<li>" + esc(formatPeriodLabel(bill.period) || bill.period) + " · " + esc(money(bill.amount)) + " · " + statusPill(bill.status) + "</li>";
    }).join("");
    var pays = (state.pays || []).map(function (pay) {
      return "<li>" + esc(money(pay.amount)) + " · " + esc(pay.method) + " · " + statusPill(pay.status) + " · " + esc(pay.reference_no || "") + "</li>";
    }).join("");
    var month = manilaPeriod();
    return formCard("Bills & payments",
      "<ul class=\"history\">" + (rows || "<li>No bills yet.</li>") + "</ul>" +
      "<h3>Payments</h3><ul class=\"history\">" + (pays || "<li>No payments yet.</li>") + "</ul>" +
      manualSection("customer-bill", "<form id=\"quick-bill\" class=\"grid two\">" +
      "<div class=\"field\"><label for=\"quick-period\">Period</label><input id=\"quick-period\" type=\"month\" value=\"" + month + "\" required></div>" +
      "<div class=\"field\"><label for=\"quick-amount\">Amount</label><input id=\"quick-amount\" type=\"number\" min=\"0\" step=\"0.01\" value=\"" + esc(customer.monthly_bill || customer.price || "") + "\"></div>" +
      "<div class=\"field\"><label for=\"quick-due\">Due date</label><input id=\"quick-due\" type=\"date\"></div>" +
      "<button class=\"btn\" type=\"submit\">Add bill</button></form>"));
  }

  function wireQuickBill(customer) {
    var form = document.getElementById("quick-bill");
    if (!form || !customer || !customer.id) return;
    form.onsubmit = function (event) {
      event.preventDefault();
      db.from("invoices").insert({
        customer_id: customer.id,
        period: document.getElementById("quick-period").value,
        amount: Number(document.getElementById("quick-amount").value),
        due_date: document.getElementById("quick-due").value || null,
        status: "unpaid",
        created_by: sessionEmail
      }).then(function (insert) {
        if (insert.error) return flash(errText(insert.error));
        flash("Bill added.", true);
        loadCustomer(customer.id);
      });
    };
  }

  function fillSelect(id, rows, selected, labelFn) {
    var el = document.getElementById(id);
    if (!el) return;
    var html = "<option value=\"\">Not linked</option>";
    (rows || []).forEach(function (row) {
      html += "<option value=\"" + row.id + "\"" + (row.id === selected ? " selected" : "") + ">" + esc(labelFn(row)) + "</option>";
    });
    el.innerHTML = html;
  }

  function wireLpNap(customer) {
    var lpSelect = document.getElementById("f-lp_id");
    var napSelect = document.getElementById("f-nap_id");
    if (!lpSelect || !napSelect || !db) return;
    Promise.all([
      db.from("distribution_points").select("id, code, name").order("code"),
      db.from("nap_boxes").select("id, code, name, lp_id").order("code")
    ]).then(function (parts) {
      if (parts[0].error || parts[1].error) return;
      var lps = parts[0].data || [];
      var naps = parts[1].data || [];
      fillSelect("f-lp_id", lps, customer.lp_id, function (row) { return row.code + " · " + row.name; });
      function refillNaps() {
        var lpId = document.getElementById("f-lp_id").value;
        var list = lpId ? naps.filter(function (row) { return row.lp_id === lpId; }) : naps;
        fillSelect("f-nap_id", list, customer.nap_id, function (row) { return row.code + " · " + row.name; });
      }
      document.getElementById("f-lp_id").onchange = refillNaps;
      refillNaps();
    }).catch(function () {});
  }

  function initCustomerMiniMap() {
    var el = document.getElementById("customer-mini-map");
    if (!el || !window.L) return;
    var latInput = document.getElementById("f-latitude");
    var lngInput = document.getElementById("f-longitude");
    var lat = parseFloat(latInput && latInput.value) || 14.711;
    var lng = parseFloat(lngInput && lngInput.value) || 121.110;
    var map = L.map(el).setView([lat, lng], 16);
    osmTiles().addTo(map);
    var marker = L.circleMarker([lat, lng], { radius: 8, color: "#FF0000", fillColor: "#FF0000", fillOpacity: 0.9 }).addTo(map);
    var picking = false;
    var button = document.getElementById("pick-map");
    if (button) button.onclick = function () {
      picking = true;
      button.textContent = "Click the map…";
    };
    map.on("click", function (event) {
      if (!picking) return;
      if (latInput) latInput.value = event.latlng.lat.toFixed(6);
      if (lngInput) lngInput.value = event.latlng.lng.toFixed(6);
      marker.setLatLng(event.latlng);
      picking = false;
      if (button) button.textContent = "Pick on map";
    });
    setTimeout(function () { map.invalidateSize(); }, 250);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { flash("Message copied.", true); });
    } else {
      flash(text);
    }
  }

  function ackMessage(row) {
    var balance = row.balance_status || (Number(row.remaining || 0) > 0 ? "With balance" : "Cleared");
    return "Hi " + (row.client_name || "customer") + ", we have received your payment.\n" +
      "Date: " + (row.collection_date || "") + "\nRef: " + (row.gcash_ref || "") + "\nMonth: " + (row.period_label || row.remarks || "") +
      "\nAmount: " + money(row.amount) + "\nBalance: " + balance + "\nThank you, FiberBro!";
  }

  function showReceiptPage(saved, book, person, invoice, payments, download) {
    var proof = book && window.FiberBroLogImage ? FiberBroLogImage.src(book.content_type, book.image_base64) : "";
    var model = FiberBroReceipt.buildModel({
      receiptNo: saved.receipt_no,
      date: (book && book.collection_date) || String(saved.created_at || "").slice(0, 10),
      customerName: (person && person.name) || "",
      accountNumber: (person && person.account_number) || "",
      plan: (person && (person.plan_speed || person.plan)) || "",
      billPeriod: invoice && invoice.period,
      amountPaid: saved.amount,
      referenceNo: saved.reference_no,
      invoice: invoice,
      payments: payments,
      proofSrc: proof,
      logoUrl: location.origin + "/assets/img/fiberbro-logo.png"
    });
    var page = FiberBroReceipt.html(model);
    if (download) {
      var blob = new Blob([page], { type: "text/html" });
      savePdfBlob(blob, (saved.receipt_no || "receipt") + ".html");
      return;
    }
    var win = window.open("", "_blank");
    if (!win) return flash("Allow pop-ups to open the receipt.");
    win.document.open();
    win.document.write(page);
    win.document.close();
  }

  function openSavedReceipt(receiptId, download) {
    if (!window.FiberBroReceipt) return flash("Could not open the receipt.");
    db.from("receipt_docs").select("id, receipt_no, customer_id, invoice_id, amount, reference_no, logbook_id, created_at, voided, kind").eq("id", receiptId).maybeSingle().then(function (doc) {
      if (doc.error) return flash("Receipts are not ready. Apply supabase/migrations/20261217b_auto_receipt_docs.sql.");
      var saved = doc.data;
      if (!saved || saved.kind !== "receipt") return flash("No payment receipt was found.");
      if (saved.voided) return flash("This receipt is void.");
      var bookJob = saved.logbook_id
        ? db.from("virtual_logbook").select("id, content_type, image_base64, collection_date").eq("id", saved.logbook_id).maybeSingle()
        : Promise.resolve({ data: null });
      return Promise.all([
        bookJob,
        saved.customer_id ? db.from("customers").select("name, account_number, plan, plan_speed").eq("id", saved.customer_id).maybeSingle() : Promise.resolve({ data: null }),
        saved.invoice_id ? db.from("invoices").select("id, period, amount, status").eq("id", saved.invoice_id).maybeSingle() : Promise.resolve({ data: null }),
        saved.invoice_id ? db.from("payments").select("invoice_id, amount, status").eq("invoice_id", saved.invoice_id) : Promise.resolve({ data: [] })
      ]).then(function (parts) {
        showReceiptPage(saved, (parts[0] && parts[0].data) || null, (parts[1] && parts[1].data) || {}, parts[2] && parts[2].data, (parts[3] && parts[3].data) || [], download);
      });
    }).catch(function (error) { flash(errText(error)); });
  }

  function openAutoReceipt(logbookId, download) {
    if (!window.FiberBroReceipt) return flash("Could not open the receipt.");
    db.from("receipt_docs").select("id, receipt_no, customer_id, invoice_id, amount, reference_no, logbook_id, voided").eq("logbook_id", logbookId).eq("voided", false).limit(1).then(function (doc) {
      if (doc.error) return flash("Receipts are not ready. Apply supabase/migrations/20261217b_auto_receipt_docs.sql.");
      var saved = (doc.data || [])[0];
      if (!saved) return flash("No receipt has been generated for this payment.");
      return Promise.all([
        db.from("virtual_logbook").select("id, content_type, image_base64, collection_date").eq("id", logbookId).maybeSingle(),
        saved.customer_id ? db.from("customers").select("name, account_number, plan, plan_speed").eq("id", saved.customer_id).maybeSingle() : Promise.resolve({ data: null }),
        saved.invoice_id ? db.from("invoices").select("id, period, amount, status").eq("id", saved.invoice_id).maybeSingle() : Promise.resolve({ data: null }),
        saved.invoice_id ? db.from("payments").select("invoice_id, amount, status").eq("invoice_id", saved.invoice_id) : Promise.resolve({ data: [] })
      ]).then(function (parts) {
        var book = (parts[0] && parts[0].data) || {};
        var person = (parts[1] && parts[1].data) || {};
        var invoice = parts[2] && parts[2].data;
        var payments = (parts[3] && parts[3].data) || [];
        var proof = window.FiberBroLogImage ? FiberBroLogImage.src(book.content_type, book.image_base64) : "";
        var model = FiberBroReceipt.buildModel({
          receiptNo: saved.receipt_no,
          date: book.collection_date,
          customerName: person.name || "",
          accountNumber: person.account_number || "",
          plan: person.plan_speed || person.plan || "",
          billPeriod: invoice && invoice.period,
          amountPaid: saved.amount,
          referenceNo: saved.reference_no,
          invoice: invoice,
          payments: payments,
          proofSrc: proof,
          logoUrl: location.origin + "/assets/img/fiberbro-logo.png"
        });
        var page = FiberBroReceipt.html(model);
        if (download) {
          var blob = new Blob([page], { type: "text/html" });
          savePdfBlob(blob, (saved.receipt_no || "receipt") + ".html");
          return;
        }
        var win = window.open("", "_blank");
        if (!win) return flash("Allow pop-ups to open the receipt.");
        win.document.open();
        win.document.write(page);
        win.document.close();
      });
    }).catch(function (error) { flash(errText(error)); });
  }

  function addIsoDays(iso, days) {
    var parts = String(iso || "").split("-");
    var date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
    if (isNaN(date.getTime())) return iso;
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  function gcashDayLabel(iso) {
    if (!iso) return "";
    var date = new Date(String(iso).slice(0, 10) + "T00:00:00");
    if (isNaN(date.getTime())) return String(iso);
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
  }

  function gcashStamp(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    }).format(date);
  }

  function gcashPay(row) {
    var pay = row && row.payments;
    if (Array.isArray(pay)) return pay[0] || {};
    return pay || {};
  }

  function gcashClient(row, books) {
    var person = gcashPay(row).customers || {};
    if (person.name) return person.name;
    var book = (books || gcashUi.books)[row.id];
    if (!book) return "";
    if (book.client_name) return book.client_name;
    return (book.customers && book.customers.name) || "";
  }

  function gcashReferral(row) {
    var person = gcashPay(row).customers || {};
    if (person.referral_account) return person.referral_account;
    var book = gcashUi.books[row.id];
    return (book && book.customers && book.customers.referral_account) || "";
  }

  function gcashActor(row) {
    return row.encoded_by || gcashPay(row).confirmed_by || "";
  }

  function gcashProcessed(row, books) {
    var pay = gcashPay(row);
    var book = (books || gcashUi.books)[row.id];
    var person = pay.customers || {};
    var linked = book && book.customers || {};
    if (row.payment_id || pay.id) return true;
    if (book && book.id) return true;
    if (person.name || book && book.client_name || linked.name) return true;
    return false;
  }

  function gcashStatusText(row) {
    return gcashProcessed(row) ? "Processed" : "";
  }

  function gcashRefQuery(from, to) {
    var query = db.from("gcash_refs").select("id, created_at, txn_date, ref_number, amount, status, duplicate_flag, encoded_by, payment_id, gcash_account_id, gcash_accounts(name), payments(id, confirmed_by, proof_path, customers(name, account_number, referral_account))").order("txn_date", { ascending: false }).order("created_at", { ascending: false });
    if (gcashUi.account) query = query.eq("gcash_account_id", gcashUi.account);
    return query.range(from, to);
  }

  function loadGcashBooks(ids) {
    var size = 100;
    var all = [];
    function next(start) {
      var slice = ids.slice(start, start + size);
      if (!slice.length) return Promise.resolve({ data: all, error: null });
      return db.from("virtual_logbook").select("id, gcash_ref_id, client_name, content_type, customers(name, referral_account)").in("gcash_ref_id", slice).then(function (result) {
        if (result.error) return { data: all, error: result.error };
        all = all.concat(result.data || []);
        return next(start + size);
      });
    }
    return next(0);
  }

  function renderGcash() {
    var gen = viewGen;
    if (!gcashUi.to) {
      gcashUi.to = manilaDate();
      gcashUi.from = addIsoDays(gcashUi.to, -13);
    }
    shell("<section class=\"panel\"><h1>GCash Ref</h1><p class=\"muted\">Loading…</p></section>");
    var windowQuery = allRows(function (from, to) {
      return gcashRefQuery(from, to).gte("txn_date", gcashUi.from).lte("txn_date", gcashUi.to);
    }, gen);
    var jobs = [
      db.from("gcash_accounts").select("*").order("name"),
      windowQuery
    ];
    if (gcashUi.q) {
      var needle = gcashUi.q.replace(/[%_,]/g, "");
      jobs.push(allRows(function (from, to) {
        return gcashRefQuery(from, to).ilike("ref_number", "%" + needle + "%");
      }, gen));
    }
    Promise.all(jobs).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error) return showLoadError("GCash Ref", parts[0].error, renderGcash);
      var accounts = parts[0].data || [];
      var seen = {};
      var rows = [];
      (parts[1].error ? [] : (parts[1].data || [])).concat(parts[2] && !parts[2].error ? (parts[2].data || []) : []).forEach(function (row) {
        if (!row || seen[row.id]) return;
        seen[row.id] = true;
        rows.push(row);
      });
      var windowTotals = { __all: 0 };
      rows.forEach(function (row) {
        var amount = Number(row.amount) || 0;
        var key = row.gcash_account_id || "";
        windowTotals[key] = (windowTotals[key] || 0) + amount;
        windowTotals.__all += amount;
      });
      gcashUi.windowTotals = windowTotals;
      rows.sort(function (a, b) {
        var byDate = String(b.txn_date || "").localeCompare(String(a.txn_date || ""));
        if (byDate) return byDate;
        return String(b.created_at || "").localeCompare(String(a.created_at || ""));
      });
      var ids = rows.map(function (row) { return row.id; });
      var bookJob = ids.length ? loadGcashBooks(ids) : Promise.resolve({ data: [], error: null });
      bookJob.then(function (books) {
        if (gen !== viewGen) return;
        gcashUi.books = {};
        (books.data || []).forEach(function (entry) {
          var prev = gcashUi.books[entry.gcash_ref_id];
          if (!prev || (!prev.content_type && entry.content_type)) gcashUi.books[entry.gcash_ref_id] = entry;
        });
        var shown = rows;
        if (gcashUi.q) {
          var q = gcashUi.q.toLowerCase();
          shown = rows.filter(function (row) {
            var acct = (row.gcash_accounts && row.gcash_accounts.name) || "";
            var blob = [row.ref_number, acct, gcashClient(row), gcashStatusText(row), gcashActor(row), gcashReferral(row)].join(" ").toLowerCase();
            return blob.indexOf(q) !== -1;
          });
        }
        if (!gcashUi.shown) gcashUi.shown = MASTER_PAGE;
        var pageRows = shown.slice(0, gcashUi.shown);
        paintGcash(accounts, pageRows, {
          refsError: parts[1].error ? errText(parts[1].error) : "",
          totalsError: "",
          bookError: books.error ? errText(books.error) : "",
          totalRows: shown.length
        });
      });
    }).catch(function (error) {
      if (gen !== viewGen) return;
      showLoadError("GCash Ref", error, renderGcash);
    });
  }

  function paintGcash(accounts, rows, flags) {
    var totals = gcashUi.totals || gcashUi.windowTotals || { __all: 0 };
    var options = accounts.map(function (row) {
      return "<option value=\"" + row.id + "\">" + esc(row.name) + "</option>";
    }).join("");
    var side = "<button type=\"button\" class=\"master-agent" + (gcashUi.account ? "" : " is-on") + "\" data-gcash-account=\"\">All <span class=\"nav-inbox-count\">" + esc(money(totals.__all || 0)) + "</span></button>" +
      accounts.map(function (row) {
        var on = gcashUi.account === row.id ? " is-on" : "";
        return "<button type=\"button\" class=\"master-agent" + on + "\" data-gcash-account=\"" + row.id + "\">" + esc(row.name) + " <span class=\"nav-inbox-count\">" + esc(money(totals[row.id] || 0)) + "</span></button>";
      }).join("");
    var warn = "<svg class=\"gcash-warn\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z\"/></svg>";
    var cam = "<svg class=\"gcash-cam\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M9 3l1.8 2H20a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3.2L9 3zm3 5a5 5 0 1 0 .01 10.01A5 5 0 0 0 12 8z\"/></svg>";
    var chev = "<svg class=\"gcash-chev\" viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M9 6l6 6-6 6\"/></svg>";
    var groups = [];
    var byDate = {};
    rows.forEach(function (row) {
      var key = row.txn_date || "";
      if (!byDate[key]) {
        byDate[key] = { date: key, total: 0, rows: [] };
        groups.push(byDate[key]);
      }
      byDate[key].rows.push(row);
      byDate[key].total += Number(row.amount) || 0;
    });
    var body = groups.map(function (group) {
      var html = "<tr class=\"master-group\"><td colspan=\"12\">" + esc(gcashDayLabel(group.date) || "No date") + "  " + esc(money(group.total)) + "</td></tr>";
      group.rows.forEach(function (row) {
        var acct = (row.gcash_accounts && row.gcash_accounts.name) || "";
        var pay = gcashPay(row);
        var book = gcashUi.books[row.id];
        var processed = gcashProcessed(row);
        var refText = esc(row.ref_number || "");
        var statusText = esc(gcashStatusText(row));
        var ref = processed ? "<span class=\"gcash-ref is-ok\">" + refText + "</span>" : refText;
        var statusCell = processed ? "<span class=\"gcash-ref is-ok\">" + statusText + "</span>" : statusText;
        var shot = (book && book.content_type) || pay.proof_path ? cam : warn;
        var selected = row.id === gcashUi.detail ? " is-selected" : "";
        html += "<tr class=\"gcash-row" + selected + "\" data-gcash-id=\"" + row.id + "\">" +
          "<td>" + esc(gcashStamp(row.created_at)) + "</td>" +
          "<td>" + esc(acct) + "</td>" +
          "<td>" + esc(gcashDayLabel(row.txn_date)) + "</td>" +
          "<td>" + ref + "</td>" +
          "<td>" + esc(money(row.amount)) + "</td>" +
          "<td>" + statusCell + "</td>" +
          "<td>" + esc(gcashClient(row) || "—") + "</td>" +
          "<td>" + esc(gcashActor(row) || "—") + "</td>" +
          "<td><button type=\"button\" class=\"gcash-shot\" data-shot=\"" + row.id + "\" data-log=\"" + esc((book && book.id) || "") + "\" data-proof=\"" + esc(pay.proof_path || "") + "\" aria-label=\"GCash screenshot\">" + shot + "</button></td>" +
          "<td>" + esc(gcashReferral(row) || "—") + "</td>" +
          "<td>" + (row.duplicate_flag ? "Y" : "N") + "</td>" +
          "<td><button type=\"button\" class=\"gcash-open\" data-open=\"" + row.id + "\" aria-label=\"Open details\">" + chev + "</button></td></tr>";
      });
      return html;
    }).join("");
    var detail = "";
    if (gcashUi.detail) {
      var openRow = null;
      rows.forEach(function (row) { if (row.id === gcashUi.detail) openRow = row; });
      if (!openRow) gcashUi.detail = "";
      else detail = gcashDetailHtml(openRow);
    }
    var notes = [];
    if (flags.refsError) notes.push("Refs could not be loaded. " + flags.refsError);
    if (flags.totalsError) notes.push("Account totals could not be loaded. " + flags.totalsError);
    if (flags.bookError) notes.push("Logbook names and screenshots could not be loaded. " + flags.bookError);
    if (gcashUi.q) notes.push("Search matches ref numbers from any date, and names already in this date range.");
    else notes.push(gcashDayLabel(gcashUi.from) + " – " + gcashDayLabel(gcashUi.to) + ". Earlier loads the previous two weeks.");
    var addBox = manualSection("gcash", "<div id=\"gcash-add-box\">" +
      "<p class=\"muted\">Paste lines like 2026-11-16 3047334127750 500.00. Spaces in the ref are removed. A repeated ref is saved with a duplicate flag and is not used for matching.</p>" +
      "<form id=\"gcash-account-form\" class=\"toolbar\"><input id=\"gcash-account-name\" placeholder=\"Receiving account\" required><button class=\"btn\" type=\"submit\">Add account</button></form>" +
      "<form id=\"gcash-one\" class=\"grid two\">" +
      "<div class=\"field\"><label for=\"gcash-account\">Receiving account</label><select id=\"gcash-account\" required>" + options + "</select></div>" +
      "<div class=\"field\"><label for=\"gcash-date\">Date</label><input id=\"gcash-date\" type=\"date\" required value=\"" + esc(gcashUi.to) + "\"></div>" +
      "<div class=\"field\"><label for=\"gcash-ref\">Ref number</label><input id=\"gcash-ref\" required></div>" +
      "<div class=\"field\"><label for=\"gcash-amount\">Amount</label><input id=\"gcash-amount\" type=\"number\" min=\"0.01\" step=\"0.01\" required></div>" +
      "<button class=\"btn\" type=\"submit\">Add one ref</button></form></div>") +
      entryPopup("gcash-bulk-modal", "Paste refs", "One payment per line: date, reference, and amount.",
      "<form id=\"gcash-bulk\" class=\"grid\"><div class=\"field\"><label for=\"gcash-lines\">Bulk paste</label><textarea id=\"gcash-lines\" placeholder=\"One payment per line\"></textarea></div>" +
      "<button class=\"btn secondary\" type=\"submit\">Save pasted lines</button></form>");
    shell(
      "<div class=\"cust-head\"><h1>GCash Ref</h1></div>" +
      addBox +
      "<div class=\"filters cust-filters\"><input id=\"gcash-q\" placeholder=\"Search GCash Ref encoding\" value=\"" + esc(gcashUi.q) + "\"></div>" +
      "<p class=\"muted\">" + esc(notes.join(" ")) + "</p>" +
      "<div class=\"actions\"><button type=\"button\" class=\"btn secondary\" id=\"gcash-earlier\">Earlier</button>" +
      (gcashUi.to < manilaDate() ? "<button type=\"button\" class=\"btn secondary\" id=\"gcash-later\">Later</button>" : "") +
      (gcashUi.totals ? "" : " <button type=\"button\" class=\"btn secondary\" id=\"gcash-all-totals\">Load all-time totals</button>") +
      "</div>" +
      "<div class=\"master-layout\"><nav class=\"master-agents\" aria-label=\"GCash account\">" + side + "</nav>" +
      "<div class=\"gcash-split" + (detail ? " is-open" : "") + "\">" +
      "<div class=\"table-card fb-table gcash-sheet\"><table><thead><tr>" +
      "<th>Timestamp</th><th>GCash Account</th><th>Date</th><th>Ref number</th><th>Amount</th><th>Status</th><th>Client Name</th><th>Processed By</th><th>GCash Screenshot</th><th>Account</th><th>Duplicate</th><th></th>" +
      "</tr></thead><tbody>" + (body || "<tr><td colspan=\"12\">No refs in this view.</td></tr>") + "</tbody></table></div>" +
      detail + "</div></div>" +
      moreButtons(Math.min(gcashUi.shown || MASTER_PAGE, flags.totalRows || rows.length), flags.totalRows || rows.length, "gcash-more", "gcash-all")
    );
    var gcashMore = document.getElementById("gcash-more");
    var gcashAll = document.getElementById("gcash-all");
    if (gcashMore) gcashMore.onclick = function () {
      gcashUi.shown = (gcashUi.shown || MASTER_PAGE) + MASTER_PAGE;
      renderGcash();
    };
    if (gcashAll) gcashAll.onclick = function () {
      gcashUi.shown = flags.totalRows || rows.length;
      renderGcash();
    };
    var gcashAllTotals = document.getElementById("gcash-all-totals");
    if (gcashAllTotals) gcashAllTotals.onclick = function () {
      var button = gcashAllTotals;
      var gen = viewGen;
      button.disabled = true;
      button.textContent = "Loading all-time totals…";
      allRows(function (from, to) {
        return db.from("gcash_refs").select("gcash_account_id, amount").order("id").range(from, to);
      }, gen).then(function (all) {
        if (gen !== viewGen) return;
        if (all.error || all.aborted) {
          button.disabled = false;
          button.textContent = "Load all-time totals";
          flash(all.error ? errText(all.error) : "Could not load all-time totals.");
          return;
        }
        var totals = { __all: 0 };
        (all.data || []).forEach(function (row) {
          var amount = Number(row.amount) || 0;
          var key = row.gcash_account_id || "";
          totals[key] = (totals[key] || 0) + amount;
          totals.__all += amount;
        });
        gcashUi.totals = totals;
        document.querySelectorAll("[data-gcash-account]").forEach(function (item) {
          var key = item.getAttribute("data-gcash-account") || "";
          var count = item.querySelector(".nav-inbox-count");
          if (count) count.textContent = money(key ? (totals[key] || 0) : (totals.__all || 0));
        });
        button.remove();
      }).catch(function (error) {
        if (gen !== viewGen) return;
        button.disabled = false;
        button.textContent = "Load all-time totals";
        flash(errText(error));
      });
    };
    document.getElementById("gcash-q").addEventListener("input", function (event) {
      gcashUi.q = event.target.value.trim().toLowerCase();
      gcashUi.shown = MASTER_PAGE;
      gcashUi.focusQ = true;
      clearTimeout(gcashUi.timer);
      gcashUi.timer = setTimeout(function () { renderGcash(); }, 300);
    });
    if (gcashUi.focusQ) {
      var searchBox = document.getElementById("gcash-q");
      if (searchBox) {
        searchBox.focus();
        searchBox.selectionStart = searchBox.selectionEnd = searchBox.value.length;
      }
      gcashUi.focusQ = false;
    }
    document.getElementById("gcash-earlier").onclick = function () {
      gcashUi.to = addIsoDays(gcashUi.from, -1);
      gcashUi.from = addIsoDays(gcashUi.to, -13);
      renderGcash();
    };
    var later = document.getElementById("gcash-later");
    if (later) later.onclick = function () {
      var today = manilaDate();
      var nextTo = addIsoDays(gcashUi.to, 14);
      gcashUi.to = nextTo > today ? today : nextTo;
      gcashUi.from = addIsoDays(gcashUi.to, -13);
      renderGcash();
    };
    app.querySelectorAll("[data-gcash-account]").forEach(function (button) {
      button.onclick = function () {
        gcashUi.account = button.getAttribute("data-gcash-account") || "";
        renderGcash();
      };
    });
    app.querySelectorAll("[data-open]").forEach(function (button) {
      button.onclick = function (event) {
        event.stopPropagation();
        var id = button.getAttribute("data-open");
        gcashUi.detail = gcashUi.detail === id ? "" : id;
        renderGcash();
      };
    });
    app.querySelectorAll("[data-shot]").forEach(function (button) {
      button.onclick = function (event) {
        event.stopPropagation();
        openGcashShot(button);
      };
    });
    var close = document.getElementById("gcash-close");
    if (close) close.onclick = function () { gcashUi.detail = ""; renderGcash(); };
    wireGcashAdd(accounts);
    if (!gcashUi.esc) {
      gcashUi.esc = true;
      document.addEventListener("keydown", function (event) {
        if (event.key !== "Escape" || !gcashUi.detail) return;
        if (route().name !== "gcash") return;
        gcashUi.detail = "";
        renderGcash();
      });
    }
  }

  function gcashDetailHtml(row) {
    var acct = (row.gcash_accounts && row.gcash_accounts.name) || "—";
    function pair(label, value) {
      return "<div><span>" + esc(label) + "</span><strong>" + esc(value || "—") + "</strong></div>";
    }
    return "<aside class=\"gcash-detail\"><div class=\"gcash-detail-head\"><button type=\"button\" class=\"btn secondary\" id=\"gcash-close\">Close</button><h2>" + esc(row.ref_number || "Ref") + "</h2><p class=\"muted\">" + esc(gcashDayLabel(row.txn_date)) + " · " + esc(money(row.amount)) + "</p></div>" +
      "<section class=\"gcash-info\">" +
      pair("Timestamp", gcashStamp(row.created_at)) +
      pair("GCash account", acct) +
      pair("Status", gcashStatusText(row)) +
      pair("Client", gcashClient(row)) +
      pair("Processed by", gcashActor(row)) +
      pair("Account", gcashReferral(row)) +
      pair("Duplicate", row.duplicate_flag ? "Y" : "N") +
      "<button type=\"button\" class=\"btn secondary\" data-shot=\"" + row.id + "\" data-log=\"" + esc((gcashUi.books[row.id] && gcashUi.books[row.id].id) || "") + "\" data-proof=\"" + esc(gcashPay(row).proof_path || "") + "\">Open screenshot</button>" +
      "</section></aside>";
  }

  function openGcashShot(button) {
    var logId = button.getAttribute("data-log");
    var proof = button.getAttribute("data-proof");
    function show(src) {
      var box = document.getElementById("gcash-light");
      if (!box) {
        box = document.createElement("div");
        box.id = "gcash-light";
        box.className = "photo-lightbox";
        box.innerHTML = "<img alt=\"GCash screenshot\"><button type=\"button\" class=\"btn secondary\">Close</button>";
        document.body.appendChild(box);
        box.addEventListener("click", function (event) {
          if (event.target === box || event.target.tagName === "BUTTON") box.hidden = true;
        });
      }
      var img = box.querySelector("img");
      img.alt = "GCash screenshot";
      img.onerror = function () {
        img.alt = "Photo not available";
        button.classList.add("is-broken");
      };
      img.src = src;
      box.hidden = false;
    }
    if (logId) {
      db.from("virtual_logbook").select("content_type, image_base64").eq("id", logId).maybeSingle().then(function (result) {
        if (result.error || !result.data || !result.data.image_base64) {
          button.classList.add("is-broken");
          return flash("No screenshot for this ref.");
        }
        show("data:" + (result.data.content_type || "image/jpeg") + ";base64," + result.data.image_base64);
      });
      return;
    }
    if (proof) {
      db.storage.from("payment-proofs").createSignedUrl(proof, 3600).then(function (signed) {
        if (signed.error || !signed.data || !signed.data.signedUrl) {
          button.classList.add("is-broken");
          return flash("No screenshot for this ref.");
        }
        show(signed.data.signedUrl);
      });
      return;
    }
    button.classList.add("is-broken");
    flash("No screenshot for this ref.");
  }

  function wireGcashAdd() {
    var accountForm = document.getElementById("gcash-account-form");
    var one = document.getElementById("gcash-one");
    var bulk = document.getElementById("gcash-bulk");
    if (!accountForm || !one || !bulk) return;
    accountForm.onsubmit = function (event) {
      event.preventDefault();
      db.from("gcash_accounts").insert({ name: document.getElementById("gcash-account-name").value.trim() }).then(function (result) {
        if (result.error) return flash(errText(result.error));
        gcashUi.totals = null;
        renderGcash();
      });
    };
    one.onsubmit = function (event) {
      event.preventDefault();
      var line = document.getElementById("gcash-date").value + " " + document.getElementById("gcash-ref").value + " " + Number(document.getElementById("gcash-amount").value).toFixed(2);
      db.rpc("add_gcash_refs", { p_account: document.getElementById("gcash-account").value, p_lines: line }).then(function (result) {
        if (result.error) return flash(errText(result.error));
        flash("Saved. Inserted " + (result.data.inserted || 0) + ", duplicates " + (result.data.duplicates || 0) + ".", true);
        gcashUi.totals = null;
        renderGcash();
      });
    };
    bulk.onsubmit = function (event) {
      event.preventDefault();
      db.rpc("add_gcash_refs", {
        p_account: document.getElementById("gcash-account").value,
        p_lines: document.getElementById("gcash-lines").value
      }).then(function (result) {
        if (result.error) return flash(errText(result.error));
        flash("Saved. Inserted " + (result.data.inserted || 0) + ", duplicates " + (result.data.duplicates || 0) + ", skipped " + (result.data.skipped || 0) + ".", true);
        gcashUi.totals = null;
        renderGcash();
      });
    };
  }

  function parseGcashText(text) {
    var refMatch = text.match(/ref\.?\s*no\.?\s*([0-9 ]{8,})/i);
    var dateMatch = text.match(/[A-Z][a-z]{2}\s+\d{1,2},\s+\d{4}/);
    var amounts = text.match(/\d{1,3}(?:,\d{3})*(?:\.\d{2})|\d+\.\d{2}/g) || [];
    var best = 0;
    amounts.forEach(function (item) {
      var num = Number(String(item).replace(/,/g, ""));
      if (num > best && num < 1000000) best = num;
    });
    var date = "";
    if (dateMatch) {
      var parsed = new Date(dateMatch[0]);
      if (!isNaN(parsed.getTime())) {
        var month = String(parsed.getMonth() + 1);
        var day = String(parsed.getDate());
        if (month.length < 2) month = "0" + month;
        if (day.length < 2) day = "0" + day;
        date = parsed.getFullYear() + "-" + month + "-" + day;
      }
    }
    return {
      ref: refMatch ? refMatch[1].replace(/\D/g, "") : "",
      amount: best ? best.toFixed(2) : "",
      date: date
    };
  }

  function logMoney(value) {
    var num = Number(value);
    if (isNaN(num)) return "—";
    return "₱" + num.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function logDayHead(iso) {
    if (!iso) return "No date";
    var date = new Date(String(iso).slice(0, 10) + "T00:00:00");
    if (isNaN(date.getTime())) return String(iso);
    return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(date);
  }

  function logDateLabel(iso) {
    if (!iso) return "";
    var date = new Date(String(iso).slice(0, 10) + "T00:00:00");
    if (isNaN(date.getTime())) return String(iso);
    var month = new Intl.DateTimeFormat("en-US", { month: "short" }).format(date);
    var day = String(date.getDate());
    if (day.length < 2) day = "0" + day;
    var weekday = new Intl.DateTimeFormat("en-US", { weekday: "short" }).format(date);
    return month + ". " + day + ", " + date.getFullYear() + ", " + weekday + ".";
  }

  function logAccountKey(row) {
    var name = String((row && row.investor_account) || "").trim();
    return name || "(empty)";
  }

  function logModeHtml(value) {
    var text = String(value || "");
    if (text.toLowerCase() === "gcash") return "<span class=\"log-gcash\">Gcash</span>";
    return esc(text);
  }

  var LOG_COLUMNS = "id, collection_date, created_at, investor_account, entry_type, client_name, fb_account, mode, amount, gcash_ref, remarks, period_label, content_type, unique_code, status, logged_by, customer_id, match_reason, cutoff, payment_id, source, processed_at, payments(proof_path)";

  function logQuery(from, to) {
    var query = db.from("virtual_logbook").select(LOG_COLUMNS).order("collection_date", { ascending: false }).order("created_at", { ascending: false });
    if (logUi.account === "(empty)") query = query.or("investor_account.is.null,investor_account.eq.");
    else if (logUi.account) query = query.eq("investor_account", logUi.account);
    return query.range(from, to);
  }

  function closeLogReview() {
    var box = document.getElementById("log-detail");
    if (box) box.hidden = true;
    if (logUi.onReviewEsc) {
      document.removeEventListener("keydown", logUi.onReviewEsc);
      logUi.onReviewEsc = null;
    }
  }

  function openLogReview() {
    var box = document.getElementById("log-detail");
    if (!box) return;
    box.hidden = false;
    if (logUi.onReviewEsc) document.removeEventListener("keydown", logUi.onReviewEsc);
    logUi.onReviewEsc = function (event) {
      if (event.key === "Escape") closeLogReview();
    };
    document.addEventListener("keydown", logUi.onReviewEsc);
    var close = document.getElementById("log-detail-close");
    if (close) close.onclick = closeLogReview;
    box.onclick = function (event) {
      if (event.target === box) closeLogReview();
    };
  }

  function showLogReviewShot(row) {
    var slot = document.getElementById("log-detail-shot");
    if (!slot) return;
    slot.textContent = "";
    function paint(url) {
      if (!url || !document.getElementById("log-detail-shot")) return;
      var img = document.createElement("img");
      img.alt = "Payment screenshot";
      img.src = url;
      slot.appendChild(img);
    }
    var review = app.querySelector("[data-log=\"" + row.id + "\"]");
    var shot = review && review.closest("tr") && review.closest("tr").querySelector(".log-shot");
    if (shot && shot._logSrc) return paint(shot._logSrc);
    if (!window.FiberBroLogImage || !FiberBroLogImage.type(row.content_type)) return;
    db.from("virtual_logbook").select("content_type, image_base64").eq("id", row.id).maybeSingle().then(function (result) {
      if (!result.data) return;
      paint(FiberBroLogImage.src(result.data.content_type, result.data.image_base64));
    });
  }

  function renderLogbook() {
    var gen = viewGen;
    if (!logUi.to) {
      logUi.to = manilaDate();
      logUi.from = addIsoDays(logUi.to, -13);
    }
    shell("<section class=\"panel\"><h1>Virtual logbook</h1><p class=\"muted\">Loading…</p></section>");
    var windowQuery = allRows(function (from, to) {
      return logQuery(from, to).gte("collection_date", logUi.from).lte("collection_date", logUi.to);
    }, gen);
    var jobs = [
      windowQuery,
      loadRoster().then(function () { return { data: cachedCustomers(), error: null }; })
    ];
    if (logUi.q) {
      var needle = logUi.q.replace(/[%_,]/g, "");
      jobs.push(allRows(function (from, to) {
        return logQuery(from, to).or("client_name.ilike.%" + needle + "%,gcash_ref.ilike.%" + needle + "%,fb_account.ilike.%" + needle + "%");
      }, gen));
    }
    Promise.all(jobs).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error) return showLoadError("Virtual logbook", parts[0].error, renderLogbook);
      var people = (parts[1].error ? state.customers : (parts[1].data || [])).filter(function (row) { return !isArchived(row); });
      var seen = {};
      var rows = [];
      (parts[0].data || []).concat(parts[2] && !parts[2].error ? (parts[2].data || []) : []).forEach(function (row) {
        if (!row || seen[row.id]) return;
        seen[row.id] = true;
        rows.push(row);
      });
      if (logUi.q) {
        var q = logUi.q.toLowerCase();
        rows = rows.filter(function (row) {
          var blob = [row.client_name, row.gcash_ref, row.fb_account, row.investor_account, row.entry_type, row.unique_code, row.logged_by, row.remarks, row.period_label].join(" ").toLowerCase();
          return blob.indexOf(q) !== -1;
        });
      }
      rows.sort(function (a, b) {
        var byDate = String(b.collection_date || "").localeCompare(String(a.collection_date || ""));
        if (byDate) return byDate;
        return String(b.created_at || "").localeCompare(String(a.created_at || ""));
      });
      var windowTotals = { __all: 0 };
      rows.forEach(function (row) {
        var key = logAccountKey(row);
        var amount = Number(row.amount) || 0;
        windowTotals[key] = (windowTotals[key] || 0) + amount;
        windowTotals.__all += amount;
      });
      logUi.windowTotals = windowTotals;
      if (!logUi.shown) logUi.shown = MASTER_PAGE;
      paintLogbook(rows.slice(0, logUi.shown), people, {
        totalsError: "",
        totalRows: rows.length
      });
    }).catch(function (error) {
      if (gen !== viewGen) return;
      showLoadError("Virtual logbook", error, renderLogbook);
    });
  }

  function paintLogbook(rows, people, flags) {
    var totals = logUi.totals || logUi.windowTotals || { __all: 0 };
    var names = Object.keys(totals).filter(function (key) { return key !== "__all"; }).sort(function (a, b) {
      if (a === "(empty)") return 1;
      if (b === "(empty)") return -1;
      return a.localeCompare(b, undefined, { sensitivity: "base" });
    });
    var side = "<button type=\"button\" class=\"master-agent" + (logUi.account ? "" : " is-on") + "\" data-log-account=\"\">All <span class=\"nav-inbox-count\">" + esc(logMoney(totals.__all || 0)) + "</span></button>" +
      "<details class=\"log-accounts\" open><summary>Accounts</summary>" +
      names.map(function (name) {
        var on = logUi.account === name ? " is-on" : "";
        return "<button type=\"button\" class=\"master-agent" + on + "\" data-log-account=\"" + esc(name) + "\">" + esc(name) + " <span class=\"nav-inbox-count\">" + esc(logMoney(totals[name] || 0)) + "</span></button>";
      }).join("") + "</details>";
    var choices = people.map(function (row) {
      return "<option value=\"" + row.id + "\">" + esc((row.account_number ? row.account_number + " · " : "") + (row.name || "Customer")) + "</option>";
    }).join("");
    var check = "<svg class=\"log-check\" viewBox=\"0 0 16 16\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M6.2 11.2 2.9 7.9l1.1-1.1 2.2 2.2 5-5 1.1 1.1z\"/></svg>";
    var groups = [];
    var byDate = {};
    rows.forEach(function (row) {
      var key = row.collection_date || "";
      if (!byDate[key]) {
        byDate[key] = { date: key, total: 0, rows: [] };
        groups.push(byDate[key]);
      }
      byDate[key].rows.push(row);
      byDate[key].total += Number(row.amount) || 0;
    });
    var body = groups.map(function (group) {
      var html = "<tr class=\"master-group\"><td colspan=\"16\">" + esc(logDayHead(group.date)) + "  " + esc(logMoney(group.total)) + "</td></tr>";
      group.rows.forEach(function (row) {
        var done = row.status === "processed" ? " is-done" : "";
        var remarks = row.period_label || row.remarks || "";
        var proof = window.FiberBroLogImage ? FiberBroLogImage.proofPath(row.payments && row.payments.proof_path) : "";
        var hasShot = window.FiberBroLogImage && FiberBroLogImage.type(row.content_type);
        var pic = hasShot
          ? "<button type=\"button\" class=\"log-shot\" data-log-shot=\"" + esc(row.id) + "\" aria-label=\"Payment screenshot\"><img class=\"unpaid-shot\" alt=\"Payment screenshot\"></button>"
          : (proof
            ? "<button type=\"button\" class=\"log-shot\" data-log-proof=\"" + esc(proof) + "\" aria-label=\"Payment screenshot\"><img class=\"unpaid-shot\" alt=\"Payment screenshot\"></button>"
            : "<span class=\"muted\">—</span>");
        html += "<tr class=\"log-row" + done + "\">" +
          "<td>" + (done ? check : "") + "</td>" +
          "<td>" + esc(logDateLabel(row.collection_date)) + "</td>" +
          "<td>" + esc(logAccountKey(row)) + "</td>" +
          "<td>" + esc(row.entry_type || "") + "</td>" +
          "<td>" + esc(row.client_name || "") + "</td>" +
          "<td>" + esc(row.fb_account || "") + "</td>" +
          "<td>" + logModeHtml(row.mode) + "</td>" +
          "<td>" + esc(logMoney(row.amount)) + "</td>" +
          "<td>" + esc(row.gcash_ref || "") + "</td>" +
          "<td>" + esc(row.cutoff || "—") + "</td>" +
          "<td>" + esc(remarks) + "</td>" +
          "<td>" + pic + "</td>" +
          "<td>" + esc(row.unique_code || "") + "</td>" +
          "<td>" + esc(row.status || "") + "</td>" +
          "<td>" + esc(row.logged_by || "") + "</td>" +
          "<td><div class=\"row-actions\"><button type=\"button\" class=\"btn secondary\" data-log=\"" + row.id + "\">Review</button>" +
          (row.status === "processed" ? "<button type=\"button\" class=\"btn secondary\" data-log-receipt=\"" + esc(row.id) + "\">Receipt</button><button type=\"button\" class=\"btn secondary\" data-log-receipt-dl=\"" + esc(row.id) + "\" aria-label=\"Download Receipt\">Download</button>" : "") +
          "</div></td></tr>";
      });
      return html;
    }).join("");
    var note = logUi.q
      ? "Search matches name, ref, Facebook account, and account. A ref or name outside this date range is included when it matches."
      : (logDayHead(logUi.from) + " – " + logDayHead(logUi.to) + ". Earlier loads the previous two weeks.");
    if (flags.totalsError) note += " Account totals could not be loaded. " + flags.totalsError;
    shell(
      "<div class=\"cust-head\"><h1>Virtual Logbook</h1><p class=\"muted\">Match the payment here. After it is processed, open the generated receipt from Receipts, or use Receipt on that row. Messenger screenshots still waiting are on <a href=\"#unprocessed\">Unprocessed Payments</a>.</p></div>" +
      manualSection("logbook", "<div id=\"log-add-box\">" +
      "<p class=\"muted\">Portal proofs and staff uploads wait here. When the reference, amount, and date match a GCash ref, it is processed automatically. If not, the reason is shown here.</p>" +
      "<form id=\"log-form\" class=\"grid two\">" +
      "<div class=\"field\"><label for=\"log-customer\">Customer</label><select id=\"log-customer\"><option value=\"\">Unknown for now</option>" + choices + "</select></div>" +
      "<div class=\"field\"><label for=\"log-date\">Collection date</label><input id=\"log-date\" type=\"date\" required value=\"" + esc(logUi.to) + "\"></div>" +
      "<div class=\"field\"><label for=\"log-ref\">GCash ref</label><input id=\"log-ref\" required></div>" +
      "<div class=\"field\"><label for=\"log-amount\">Amount</label><input id=\"log-amount\" type=\"number\" min=\"0.01\" step=\"0.01\" required></div>" +
      "<div class=\"field\"><label for=\"log-month\">Month / remarks</label><input id=\"log-month\" placeholder=\"Nov_2026\"></div>" +
      "<div class=\"field\"><label for=\"log-file\">Screenshot from Messenger</label><input id=\"log-file\" type=\"file\" accept=\"image/jpeg,image/png,image/webp,image/gif\"><img id=\"log-preview\" alt=\"Screenshot preview\" hidden style=\"display:block;margin-top:8px;max-width:100%;max-height:480px;border-radius:8px;border:1px solid #444\"></div>" +
      "<div class=\"actions\"><button class=\"btn\" type=\"submit\">Save to queue</button><button type=\"button\" class=\"btn secondary\" id=\"log-ocr\">Read screenshot</button></div></form></div>") +
      "<div class=\"filters cust-filters\"><input id=\"log-q\" placeholder=\"Search name, ref, or account\" value=\"" + esc(logUi.q) + "\"></div>" +
      "<p class=\"muted\">" + esc(note) + "</p>" +
      "<div class=\"actions\"><button type=\"button\" class=\"btn secondary\" id=\"log-earlier\">Earlier</button>" +
      (logUi.to < manilaDate() ? "<button type=\"button\" class=\"btn secondary\" id=\"log-later\">Later</button>" : "") +
      (logUi.totals ? "" : " <button type=\"button\" class=\"btn secondary\" id=\"log-all-totals\">Load all-time totals</button>") +
      "</div>" +
      "<div class=\"master-layout\"><nav class=\"master-agents\" aria-label=\"Account\">" + side + "</nav>" +
      "<div class=\"table-card fb-table log-sheet\"><table><thead><tr>" +
      "<th></th><th>Collection Date</th><th>Account</th><th>Type</th><th>Name</th><th>FB Account</th><th>Mode</th><th>Amount</th><th>GCash Ref number</th><th>Cut-off</th><th>Remarks</th><th>Picture</th><th>Unique Code</th><th>Status</th><th>Logged By</th><th></th>" +
      "</tr></thead><tbody>" + (body || "<tr><td colspan=\"16\">No entries in this view.</td></tr>") + "</tbody></table></div></div>" +
      moreButtons(Math.min(logUi.shown || MASTER_PAGE, flags.totalRows || rows.length), flags.totalRows || rows.length, "log-more", "log-all") +
      "<div id=\"log-detail\" class=\"modal log-review form-modal\" hidden><div class=\"modal-card log-review-card form-modal-card\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"log-detail-title\">" +
      "<div class=\"form-modal-head log-review-head\"><div><h2 id=\"log-detail-title\">Review</h2><p class=\"muted\">Check the reference, amount, and date, then save or open the receipt.</p></div><button type=\"button\" class=\"btn secondary form-modal-close log-review-close\" id=\"log-detail-close\" aria-label=\"Close\">×</button></div>" +
      "<div id=\"log-detail-shot\"></div><div id=\"log-detail-body\"></div></div></div>"
    );
    var logMore = document.getElementById("log-more");
    var logAll = document.getElementById("log-all");
    if (logMore) logMore.onclick = function () {
      logUi.shown = (logUi.shown || MASTER_PAGE) + MASTER_PAGE;
      renderLogbook();
    };
    if (logAll) logAll.onclick = function () {
      logUi.shown = flags.totalRows || rows.length;
      renderLogbook();
    };
    var logAllTotals = document.getElementById("log-all-totals");
    if (logAllTotals) logAllTotals.onclick = function () {
      var button = logAllTotals;
      var gen = viewGen;
      button.disabled = true;
      button.textContent = "Loading all-time totals…";
      allRows(function (from, to) {
        return db.from("virtual_logbook").select("investor_account, amount").order("id").range(from, to);
      }, gen).then(function (all) {
        if (gen !== viewGen) return;
        if (all.error || all.aborted) {
          button.disabled = false;
          button.textContent = "Load all-time totals";
          flash(all.error ? errText(all.error) : "Could not load all-time totals.");
          return;
        }
        var totals = { __all: 0 };
        (all.data || []).forEach(function (row) {
          var key = logAccountKey(row);
          var amount = Number(row.amount) || 0;
          totals[key] = (totals[key] || 0) + amount;
          totals.__all += amount;
        });
        logUi.totals = totals;
        var nav = document.querySelector("nav.master-agents[aria-label='Account']");
        if (nav) {
          var names = Object.keys(totals).filter(function (key) { return key !== "__all"; }).sort(function (a, b) {
            if (a === "(empty)") return 1;
            if (b === "(empty)") return -1;
            return a.localeCompare(b, undefined, { sensitivity: "base" });
          });
          nav.innerHTML = "<button type=\"button\" class=\"master-agent" + (logUi.account ? "" : " is-on") + "\" data-log-account=\"\">All <span class=\"nav-inbox-count\">" + esc(logMoney(totals.__all || 0)) + "</span></button>" +
            "<details class=\"log-accounts\" open><summary>Accounts</summary>" +
            names.map(function (name) {
              var on = logUi.account === name ? " is-on" : "";
              return "<button type=\"button\" class=\"master-agent" + on + "\" data-log-account=\"" + esc(name) + "\">" + esc(name) + " <span class=\"nav-inbox-count\">" + esc(logMoney(totals[name] || 0)) + "</span></button>";
            }).join("") + "</details>";
          nav.querySelectorAll("[data-log-account]").forEach(function (item) {
            item.onclick = function () {
              logUi.account = item.getAttribute("data-log-account") || "";
              renderLogbook();
            };
          });
        }
        button.remove();
      }).catch(function (error) {
        if (gen !== viewGen) return;
        button.disabled = false;
        button.textContent = "Load all-time totals";
        flash(errText(error));
      });
    };
    document.getElementById("log-q").addEventListener("input", function (event) {
      logUi.q = event.target.value.trim().toLowerCase();
      logUi.shown = MASTER_PAGE;
      logUi.focusQ = true;
      clearTimeout(logUi.timer);
      logUi.timer = setTimeout(function () { renderLogbook(); }, 300);
    });
    if (logUi.focusQ) {
      var searchBox = document.getElementById("log-q");
      if (searchBox) {
        searchBox.focus();
        searchBox.selectionStart = searchBox.selectionEnd = searchBox.value.length;
      }
      logUi.focusQ = false;
    }
    document.getElementById("log-earlier").onclick = function () {
      logUi.to = addIsoDays(logUi.from, -1);
      logUi.from = addIsoDays(logUi.to, -13);
      renderLogbook();
    };
    var later = document.getElementById("log-later");
    if (later) later.onclick = function () {
      var today = manilaDate();
      var nextTo = addIsoDays(logUi.to, 14);
      logUi.to = nextTo > today ? today : nextTo;
      logUi.from = addIsoDays(logUi.to, -13);
      renderLogbook();
    };
    app.querySelectorAll("[data-log-account]").forEach(function (button) {
      button.onclick = function () {
        logUi.account = button.getAttribute("data-log-account") || "";
        renderLogbook();
      };
    });
    loadLogShots();
    app.querySelectorAll("[data-log-receipt]").forEach(function (button) {
      button.onclick = function () { openAutoReceipt(button.getAttribute("data-log-receipt"), false); };
    });
    app.querySelectorAll("[data-log-receipt-dl]").forEach(function (button) {
      button.onclick = function () { openAutoReceipt(button.getAttribute("data-log-receipt-dl"), true); };
    });
    document.getElementById("log-file").onchange = function () {
      var f = this.files[0];
      var img = document.getElementById("log-preview");
      if (!img) return;
      if (img.src && img.src.indexOf("blob:") === 0) URL.revokeObjectURL(img.src);
      if (f && /^(image\/jpeg|image\/png|image\/webp|image\/gif)$/.test(f.type)) {
        img.src = URL.createObjectURL(f);
        img.hidden = false;
      } else {
        img.removeAttribute("src");
        img.hidden = true;
      }
    };
    document.getElementById("log-ocr").onclick = function () {
      var file = document.getElementById("log-file").files[0];
      if (!file) return flash("Choose a screenshot first.");
      flash("Reading the screenshot…", true);
      loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js").then(function () {
        return window.Tesseract.recognize(file, "eng");
      }).then(function (result) {
        var parsed = parseGcashText((result && result.data && result.data.text) || "");
        if (parsed.ref) document.getElementById("log-ref").value = parsed.ref;
        if (parsed.amount) document.getElementById("log-amount").value = parsed.amount;
        if (parsed.date) document.getElementById("log-date").value = parsed.date;
        flash(parsed.ref ? "Fields filled. Please check them." : "No ref was found. Type it in.", true);
      }).catch(function (error) { flash(errText(error)); });
    };
    document.getElementById("log-form").onsubmit = function (event) {
      event.preventDefault();
      var file = document.getElementById("log-file").files[0];
      var customerId = document.getElementById("log-customer").value || null;
      var person = people.filter(function (row) { return row.id === customerId; })[0];
      function save(image, mime) {
        var date = document.getElementById("log-date").value;
        var ref = document.getElementById("log-ref").value.replace(/\D/g, "");
        var amount = Number(document.getElementById("log-amount").value);
        db.from("virtual_logbook").insert({
          customer_id: customerId,
          collection_date: date,
          client_name: person ? person.name : null,
          mode: "gcash",
          amount: amount,
          gcash_ref: ref,
          remarks: document.getElementById("log-month").value.trim() || null,
          period_label: document.getElementById("log-month").value.trim() || null,
          image_base64: image,
          content_type: mime,
          source: "admin",
          logged_by: sessionEmail,
          entry_type: "Collection"
        }).then(function (insert) {
          if (insert.error) return flash(errText(insert.error));
          flash("Saved. Auto-match runs on the server.", true);
          logUi.totals = null;
          renderLogbook();
        });
      }
      if (!file) return save(null, null);
      var reader = new FileReader();
      reader.onload = function () {
        var text = String(reader.result || "");
        var comma = text.indexOf(",");
        save(comma >= 0 ? text.slice(comma + 1) : text, file.type || "image/jpeg");
      };
      reader.readAsDataURL(file);
    };
    app.querySelectorAll("[data-log]").forEach(function (button) {
      button.onclick = function () {
        var row = rows.filter(function (item) { return item.id === button.getAttribute("data-log"); })[0];
        if (!row) return;
        document.getElementById("log-detail-body").innerHTML =
          "<form id=\"log-edit\" class=\"grid two\">" +
          "<div class=\"field\"><label>Ref</label><input id=\"edit-ref\" value=\"" + esc(row.gcash_ref || "") + "\"></div>" +
          "<div class=\"field\"><label>Amount</label><input id=\"edit-amount\" type=\"number\" step=\"0.01\" value=\"" + esc(row.amount || "") + "\"></div>" +
          "<div class=\"field\"><label>Date</label><input id=\"edit-date\" type=\"date\" value=\"" + esc(row.collection_date || "") + "\"></div>" +
          "<div class=\"field\"><label for=\"edit-cutoff\">Cut-off</label><select id=\"edit-cutoff\">" + cutoffOptions(row.cutoff || currentCutoffLabel()) + "</select></div>" +
          "<div class=\"field\"><label>Customer</label><select id=\"edit-customer\"><option value=\"\">Unknown</option>" + people.map(function (person) {
            return "<option value=\"" + person.id + "\"" + (person.id === row.customer_id ? " selected" : "") + ">" + esc(person.name || person.account_number || "Customer") + "</option>";
          }).join("") + "</select></div>" +
          "<p class=\"muted\">" + esc(row.match_reason || row.status) + " · Cut-off " + esc(row.cutoff || "—") + "</p>" +
          "<div class=\"actions\"><button class=\"btn\" type=\"submit\">Save and match again</button>" +
          "<button type=\"button\" class=\"btn secondary\" id=\"log-save-cutoff\">Save Cut-off</button>" +
          "<button type=\"button\" class=\"btn secondary\" id=\"log-override\">Process anyway</button>" +
          "<button type=\"button\" class=\"btn secondary\" id=\"log-receipt\">Receipt</button>" +
          "<button type=\"button\" class=\"btn secondary\" id=\"log-receipt-dl\">Download Receipt</button>" +
          "<button type=\"button\" class=\"btn secondary\" id=\"log-copy\">Copy message + note</button></div></form>";
        document.getElementById("log-save-cutoff").onclick = function () {
          var cutoff = document.getElementById("edit-cutoff").value;
          db.from("virtual_logbook").update({ cutoff: cutoff }).eq("id", row.id).then(function (update) {
            if (update.error) return flash(errText(update.error));
            row.cutoff = cutoff;
            flash("Cut-off saved.", true);
            renderLogbook();
          });
        };
        document.getElementById("log-edit").onsubmit = function (event) {
          event.preventDefault();
          var chosen = people.filter(function (person) { return person.id === document.getElementById("edit-customer").value; })[0];
          db.from("virtual_logbook").update({
            gcash_ref: document.getElementById("edit-ref").value.replace(/\D/g, ""),
            amount: Number(document.getElementById("edit-amount").value),
            collection_date: document.getElementById("edit-date").value,
            cutoff: document.getElementById("edit-cutoff").value,
            customer_id: document.getElementById("edit-customer").value || null,
            client_name: chosen ? chosen.name : row.client_name,
            status: "unmatched"
          }).eq("id", row.id).then(function (update) {
            if (update.error) return flash(errText(update.error));
            closeLogReview();
            flash("Saved. The server matches it again.", true);
            logUi.totals = null;
            renderLogbook();
          });
        };
        document.getElementById("log-override").onclick = function () {
          db.rpc("manual_process_logbook", { p_id: row.id }).then(function (result) {
            if (result.error) return flash(errText(result.error));
            closeLogReview();
            flash("Processed.", true);
            logUi.totals = null;
            renderLogbook();
          });
        };
        document.getElementById("log-receipt").onclick = function () { openAutoReceipt(row.id, false); };
        document.getElementById("log-receipt-dl").onclick = function () { openAutoReceipt(row.id, true); };
        document.getElementById("log-copy").onclick = function () { copyText(ackMessage(row)); };
        showLogReviewShot(row);
        openLogReview();
      };
    });
  }

  function logShotDash(button) {
    var dash = document.createElement("span");
    dash.className = "muted";
    dash.textContent = "—";
    if (button.parentNode) button.parentNode.replaceChild(dash, button);
  }

  function showLogShot(src) {
    if (!src) return;
    var box = document.getElementById("log-light");
    if (!box) {
      box = document.createElement("div");
      box.id = "log-light";
      box.className = "photo-lightbox";
      box.hidden = true;
      var img = document.createElement("img");
      img.alt = "Payment screenshot";
      var close = document.createElement("button");
      close.type = "button";
      close.className = "btn secondary";
      close.textContent = "Close";
      box.appendChild(img);
      box.appendChild(close);
      document.body.appendChild(box);
      box.addEventListener("click", function (event) {
        if (event.target === box || event.target === close) box.hidden = true;
      });
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") box.hidden = true;
      });
    }
    var picture = box.querySelector("img");
    picture.alt = "Payment screenshot";
    picture.src = src;
    box.hidden = false;
  }

  function loadLogShots() {
    var shots = [];
    app.querySelectorAll("[data-log-shot]").forEach(function (button) {
      var id = button.getAttribute("data-log-shot") || "";
      if (/^[0-9a-f-]{36}$/i.test(id)) shots.push(id);
      button.onclick = function () { if (button._logSrc) showLogShot(button._logSrc); };
    });
    var index = 0;
    function next() {
      if (route().name !== "logbook") return;
      var slice = shots.slice(index, index + 15);
      index += slice.length;
      if (!slice.length) return;
      db.from("virtual_logbook").select("id, content_type, image_base64").in("id", slice).then(function (result) {
        if (route().name !== "logbook") return;
        if (result.error) return next();
        var map = {};
        (result.data || []).forEach(function (row) { map[row.id] = row; });
        slice.forEach(function (id) {
          if (!/^[0-9a-f-]{36}$/i.test(id)) return;
          var button = app.querySelector("[data-log-shot=\"" + id + "\"]");
          if (!button) return;
          var row = map[id];
          var src = row && window.FiberBroLogImage ? FiberBroLogImage.src(row.content_type, row.image_base64) : "";
          var img = button.querySelector("img");
          if (!src || !img) return logShotDash(button);
          img.src = src;
          button._logSrc = src;
        });
        next();
      });
    }
    next();
    app.querySelectorAll("[data-log-proof]").forEach(function (button) {
      var path = button.getAttribute("data-log-proof");
      button.onclick = function () { if (button._logSrc) showLogShot(button._logSrc); };
      if (!path) return logShotDash(button);
      db.storage.from("payment-proofs").createSignedUrl(path, 3600).then(function (signed) {
        if (route().name !== "logbook" || !button.parentNode) return;
        var url = "";
        try {
          var parsed = new URL(signed && signed.data && signed.data.signedUrl || "");
          if (parsed.protocol === "https:" && /(^|\.)supabase\.co$/i.test(parsed.hostname)) url = parsed.href;
        } catch (err) {}
        var img = button.querySelector("img");
        if (!url || !img) return logShotDash(button);
        img.src = url;
        button._logSrc = url;
      }, function () { logShotDash(button); });
    });
  }

  var OPS_TYPES = [
    ["REP", "Repair"],
    ["INSTALLATION", "Installation"],
    ["PUL", "Pullout"],
    ["CHP", "Change plan"],
    ["MOD", "Change modem"],
    ["REL", "Relocation"],
    ["REW", "Rewiring"]
  ];
  var OPS_STATUSES = ["Open", "Assigned", "In Progress", "Closed - Resolved"];
  var MATERIAL_ITEMS = ["SC Connector", "Changed Modem", "Rewiring", "Changed power adaptor", "other"];

  function opsTypeLabel(code) {
    var found = OPS_TYPES.filter(function (item) { return item[0] === code; })[0];
    return found ? found[1] : code;
  }

  function uploadTicketPhoto(ticketId, file) {
    var safe = String(file.name || "photo.jpg").replace(/[^\w.]+/g, "-");
    var path = "tickets/" + ticketId + "/" + Date.now() + "-" + safe;
    return db.storage.from("ticket-photos").upload(path, file, { contentType: file.type || "image/jpeg", upsert: false }).then(function (result) {
      if (result.error) throw result.error;
      return db.from("ticket_photos").insert({ ticket_id: ticketId, path: path, created_by: sessionEmail });
    });
  }

  function renderStaff() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Staff</h1><p class=\"muted\">Loading…</p></section>");
    db.from("staff").select("*").order("name").then(function (result) {
      if (gen !== viewGen) return;
      if (result.error) return flash("Staff is not ready. Apply supabase/migrations/20261121_phase2_ops.sql. " + errText(result.error));
      var rows = result.data || [];
      var body = rows.map(function (row) {
        return "<tr><td data-label=\"Name\">" + esc(row.name) + "</td><td data-label=\"Email\">" + esc(row.email) + "</td><td data-label=\"Role\">" + esc(row.role) + "</td><td data-label=\"Duty\">" + esc(row.duty_status) + "</td><td data-label=\"Active\">" + (row.active ? "Yes" : "No") + "</td>" +
          "<td><button type=\"button\" class=\"btn secondary\" data-staff=\"" + row.id + "\">" + (row.active ? "Deactivate" : "Activate") + "</button></td></tr>";
      }).join("");
      shell("<section class=\"panel\"><h1>Staff</h1><p class=\"muted\">Tech accounts sign in with Google at <a href=\"/tech/\">/tech/</a> and only see tickets assigned to them. Admin access still comes from the Admins allowlist.</p>" +
        manualSection("staff", "<form id=\"staff-form\" class=\"grid two\">" +
        "<div class=\"field\"><label>Name</label><input id=\"staff-name\" required></div>" +
        "<div class=\"field\"><label>Gmail</label><input id=\"staff-email\" type=\"email\" required></div>" +
        "<div class=\"field\"><label>Role</label><select id=\"staff-role\"><option value=\"tech\">tech</option><option value=\"admin\">admin</option><option value=\"payroll_admin\">payroll_admin</option><option value=\"investor\">investor</option></select></div>" +
        "<button class=\"btn\" type=\"submit\">Add staff</button></form>") + "</section>" +
        "<div class=\"table-card fb-table\"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Duty</th><th>Active</th><th></th></tr></thead><tbody>" +
        (body || "<tr><td colspan=\"6\">No staff yet.</td></tr>") + "</tbody></table></div>");
      document.getElementById("staff-form").onsubmit = function (event) {
        event.preventDefault();
        db.from("staff").insert({
          name: document.getElementById("staff-name").value.trim(),
          email: document.getElementById("staff-email").value.trim(),
          role: document.getElementById("staff-role").value
        }).then(function (insert) {
          if (insert.error) return flash(errText(insert.error));
          flash("Staff saved.", true);
          renderStaff();
        });
      };
      app.querySelectorAll("[data-staff]").forEach(function (button) {
        button.onclick = function () {
          var row = rows.filter(function (item) { return item.id === button.getAttribute("data-staff"); })[0];
          db.from("staff").update({ active: !row.active }).eq("id", row.id).then(function (update) {
            if (update.error) return flash(errText(update.error));
            renderStaff();
          });
        };
      });
    });
  }

  function renderModems() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Modems</h1><p class=\"muted\">Loading…</p></section>");
    Promise.all([
      db.from("modems").select("*, customers(name, account_number)").order("serial"),
      allRows(function (from, to) {
        return db.from("modem_log").select("*").order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to);
      }, gen),
      loadRoster().then(function () { return { data: cachedCustomers(), error: null }; })
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error) return flash("Modems are not ready. Apply supabase/migrations/20261121_phase2_ops.sql. " + errText(parts[0].error));
      var rows = parts[0].data || [];
      var log = parts[1].error ? [] : (parts[1].data || []);
      var people = (parts[2].error ? [] : (parts[2].data || [])).filter(function (row) { return !isArchived(row); });
      var body = rows.map(function (row) {
        var person = row.customers || {};
        return "<tr><td data-label=\"Serial\">" + esc(row.serial) + "</td><td data-label=\"Brand\">" + esc(row.brand) + "</td><td data-label=\"Type\">" + esc(row.modem_type) + "</td><td data-label=\"Condition\">" + esc(row.condition) + "</td><td data-label=\"Availability\">" + esc(row.availability) + "</td><td data-label=\"Customer\">" + esc(person.name || person.account_number || "—") + "</td></tr>";
      }).join("");
      var logBody = log.map(function (row) {
        return "<tr><td>" + esc(String(row.created_at || "").slice(0, 16).replace("T", " ")) + "</td><td>" + esc(row.action) + "</td><td>" + esc(row.note || "") + "</td><td>" + esc(row.actor || "") + "</td></tr>";
      }).join("");
      shell("<section class=\"panel\"><h1>Modems</h1>" + manualSection("modems", "<form id=\"modem-form\" class=\"grid two\">" +
        "<div class=\"field\"><label>Serial</label><input id=\"modem-serial\" required></div>" +
        "<div class=\"field\"><label>MAC</label><input id=\"modem-mac\"></div>" +
        "<div class=\"field\"><label>Brand</label><select id=\"modem-brand\"><option>IOT</option><option>SKYWORTH</option><option>HUAWEI</option><option>ZTE</option><option>FIBER HOME</option></select></div>" +
        "<div class=\"field\"><label>Type</label><select id=\"modem-type\"><option>GPON</option><option>GPON 5V5</option><option>GPON 1V5</option><option>XPON</option><option>EPON</option></select></div>" +
        "<div class=\"field\"><label>Condition</label><select id=\"modem-condition\"><option>100% Working</option><option>Faulty</option></select></div>" +
        "<button class=\"btn\" type=\"submit\">Add modem</button></form>") +
        entryPopup("pull-modal", "Record pullout", "Record a disconnection or a modem change.",
        "<form id=\"pull-form\" class=\"grid two\">" +
        "<div class=\"field\"><label>Modem</label><select id=\"pull-modem\" required><option value=\"\">Select</option>" + rows.map(function (row) {
          return "<option value=\"" + row.id + "\">" + esc(row.serial) + "</option>";
        }).join("") + "</select></div>" +
        "<div class=\"field\"><label>Customer</label><select id=\"pull-customer\"><option value=\"\">None</option>" + people.map(function (person) {
          return "<option value=\"" + person.id + "\">" + esc(person.name || person.account_number || "Customer") + "</option>";
        }).join("") + "</select></div>" +
        "<div class=\"field\"><label>Type</label><select id=\"pull-type\"><option>Disconnection</option><option>Changed Modem</option></select></div>" +
        "<div class=\"field\"><label>Return fee</label><select id=\"pull-fee\"><option>0</option><option>290</option><option>300</option></select></div>" +
        "<div class=\"field\"><label>Date</label><input id=\"pull-date\" type=\"date\"></div>" +
        "<button class=\"btn\" type=\"submit\">Record pullout</button></form>") +
        "</section>" +
        "<div class=\"table-card fb-table\"><table><thead><tr><th>Serial</th><th>Brand</th><th>Type</th><th>Condition</th><th>Availability</th><th>Customer</th></tr></thead><tbody>" +
        (body || "<tr><td colspan=\"6\">No modems yet.</td></tr>") + "</tbody></table></div>" +
        "<section class=\"panel\"><h2>In / out log</h2><div class=\"table-card fb-table\"><table><thead><tr><th>When</th><th>Action</th><th>Note</th><th>By</th></tr></thead><tbody>" +
        (logBody || "<tr><td colspan=\"4\">No log yet.</td></tr>") + "</tbody></table></div></section>");
      document.getElementById("modem-form").onsubmit = function (event) {
        event.preventDefault();
        db.from("modems").insert({
          serial: document.getElementById("modem-serial").value.trim(),
          mac: document.getElementById("modem-mac").value.trim() || null,
          brand: document.getElementById("modem-brand").value,
          modem_type: document.getElementById("modem-type").value,
          condition: document.getElementById("modem-condition").value
        }).then(function (insert) {
          if (insert.error) return flash(errText(insert.error));
          flash("Modem added.", true);
          renderModems();
        });
      };
      document.getElementById("pull-form").onsubmit = function (event) {
        event.preventDefault();
        db.rpc("modem_pullout", {
          p_modem: document.getElementById("pull-modem").value,
          p_customer: document.getElementById("pull-customer").value || null,
          p_type: document.getElementById("pull-type").value,
          p_fee: Number(document.getElementById("pull-fee").value),
          p_date: document.getElementById("pull-date").value || null
        }).then(function (result) {
          if (result.error) return flash(errText(result.error));
          flash("Pullout recorded. Modem is Available again.", true);
          renderModems();
        });
      };
    });
  }

  function renderOps() {
    if (route().id) return renderOpsTicket(route().id);
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Tickets</h1><p class=\"muted\">Loading…</p></section>");
    Promise.all([
      allRows(function (from, to) {
        return db.from("ops_tickets").select("*, customers(name, account_number)").order("created_at", { ascending: false }).order("id", { ascending: false }).range(from, to);
      }, gen),
      db.from("staff").select("id, name, role, active").eq("active", true).order("name"),
      db.from("app_settings").select("value").eq("key", "ticket_issues").maybeSingle(),
      db.from("investors").select("id, name, code, active").eq("active", true).order("name")
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error) return flash("Tickets are not ready. Apply supabase/migrations/20261121_phase2_ops.sql. " + errText(parts[0].error));
      var rows = parts[0].data || [];
      var staff = parts[1].error ? [] : (parts[1].data || []);
      var issues = String((parts[2].data && parts[2].data.value) || "No internet\nOthers").split(/\r?\n/).map(function (item) { return item.trim(); }).filter(Boolean);
      var investors = parts[3].error ? state.investors : (parts[3].data || []);
      var techs = staff.filter(function (row) { return row.role === "tech"; });
      var body = rows.map(function (row) {
        var person = row.customers || {};
        var tech = staff.filter(function (item) { return item.id === row.assigned_to; })[0] || {};
        var job = ticketTone(row);
        return "<tr class=\"tone-row tone-" + job[0] + "\"><td data-label=\"Ticket\"><a href=\"#ops/" + row.id + "\">" + esc(row.ticket_no) + "</a></td><td data-label=\"Type\">" + esc(opsTypeLabel(row.ticket_type)) + "</td><td data-label=\"Customer\">" + esc(person.name || "—") + "</td><td data-label=\"Issue\">" + esc(row.issue || "") + "</td><td data-label=\"Status\">" + toneChip(job[0], job[1]) + "</td><td data-label=\"Tech\">" + esc(tech.name || "Unassigned") + "</td></tr>";
      }).join("");
      shell("<section class=\"panel\"><h1>Tickets</h1><p class=\"muted\">Repair, installation, pullout, change plan, change modem, relocation, and rewiring. The old Install tickets list is unchanged.</p>" +
        toneLegend([["unassigned", "Unassigned"], ["assigned", "Assigned"], ["progress", "In Progress"], ["resolved", "Resolved"]]) +
        manualSection("ops", "<form id=\"ops-form\" class=\"grid two\">" +
        "<div class=\"field\"><label>Type</label><select id=\"ops-type\">" + OPS_TYPES.map(function (item) { return "<option value=\"" + item[0] + "\">" + esc(item[1]) + "</option>"; }).join("") + "</select></div>" +
        "<div class=\"field\"><label>Customer</label><select id=\"ops-customer\"><option value=\"\">None yet</option>" + customerChoices() + "</select></div>" +
        "<div class=\"field\"><label>Issue</label><select id=\"ops-issue\">" + issues.map(function (item) { return "<option>" + esc(item) + "</option>"; }).join("") + "</select></div>" +
        "<p class=\"muted\">New tickets are unassigned. Technicians claim them from the tech page.</p>" +
        "<button class=\"btn\" type=\"submit\">Open ticket</button></form>") +
        entryPopup("intake-modal", "New customer", "Creates the customer and an installation ticket. Data privacy consent is required.",
        "<form id=\"intake-form\" class=\"grid two\">" +
        "<div class=\"field\"><label>Name</label><input id=\"in-name\" required><div class=\"dup-banner is-warn\" id=\"dup-name-warn\" hidden></div></div>" +
        "<div class=\"field\"><label>Mobile</label><input id=\"in-mobile\"><p class=\"dup-banner is-phone\" id=\"dup-phone-note\" hidden></p></div>" +
        "<div class=\"field\"><label>Location</label><select id=\"in-location\"><option value=\"\">Select</option><option>Payatas</option><option>Maligaya</option><option>Pampanga</option></select></div>" +
        "<div class=\"field\"><label>Investor</label><select id=\"in-investor\"><option value=\"\">None yet</option>" + investors.map(function (row) { return "<option value=\"" + row.id + "\">" + esc((row.code ? row.code + " · " : "") + row.name) + "</option>"; }).join("") + "</select></div>" +
        "<div class=\"field\"><label>Referral source</label><input id=\"in-source\"></div>" +
        "<div class=\"field\"><label>Referral type</label><input id=\"in-rtype\"></div>" +
        "<div class=\"field\"><label>Referral name</label><input id=\"in-rname\"></div>" +
        "<div class=\"field\"><label>Plan</label><input id=\"in-plan\"></div>" +
        "<div class=\"field\"><label>Address</label><input id=\"in-address\"></div>" +
        "<div class=\"field check\"><input id=\"in-consent\" type=\"checkbox\"><label for=\"in-consent\">Customer agreed to the data privacy notice</label></div>" +
        "<button class=\"btn\" type=\"submit\">Save client and open installation</button></form>") + "</section>" +
        "<div class=\"table-card fb-table\"><table><thead><tr><th>Ticket</th><th>Type</th><th>Customer</th><th>Issue</th><th>Status</th><th>Tech</th></tr></thead><tbody>" +
        (body || "<tr><td colspan=\"6\">No tickets yet.</td></tr>") + "</tbody></table></div>");
      document.getElementById("ops-form").onsubmit = function (event) {
        event.preventDefault();
        db.from("ops_tickets").insert({
          ticket_type: document.getElementById("ops-type").value,
          customer_id: document.getElementById("ops-customer").value || null,
          issue: document.getElementById("ops-issue").value,
          assigned_to: null,
          status: "Open"
        }).then(function (insert) {
          if (insert.error) return flash(errText(insert.error));
          flash("Ticket opened.", true);
          renderOps();
        });
      };
      ["in-name", "in-mobile"].forEach(function (id) {
        var input = document.getElementById(id);
        if (!input) return;
        input.addEventListener("input", function () { paintIntakeDuplicates(); });
      });
      paintIntakeDuplicates();
      document.getElementById("intake-form").onsubmit = function (event) {
        event.preventDefault();
        var intakeName = document.getElementById("in-name").value.trim();
        var nameMatches = findDuplicateNames(intakeName, "");
        var confirmBox = document.getElementById("dup-name-confirm");
        if (nameMatches.length && !(confirmBox && confirmBox.checked)) {
          paintIntakeDuplicates();
          return flash("This name matches an existing account. Confirm it is a separate account before saving.");
        }
        db.rpc("intake_new_client", {
          p_name: document.getElementById("in-name").value.trim(),
          p_mobile: document.getElementById("in-mobile").value.trim(),
          p_location: document.getElementById("in-location").value,
          p_referral_source: document.getElementById("in-source").value.trim(),
          p_referral_type: document.getElementById("in-rtype").value.trim(),
          p_referral_name: document.getElementById("in-rname").value.trim(),
          p_consent: document.getElementById("in-consent").checked,
          p_investor: document.getElementById("in-investor").value || null,
          p_plan: document.getElementById("in-plan").value.trim(),
          p_address: document.getElementById("in-address").value.trim()
        }).then(function (result) {
          if (result.error) return flash(errText(result.error));
          var ticket = result.data && result.data.ticket_id;
          flash("Client saved.", true);
          if (ticket) go("ops/" + ticket);
          else renderOps();
        });
      };
    }).catch(function (error) {
      if (gen !== viewGen) return;
      showLoadError("Tickets", error, renderOps);
    });
  }

  function renderOpsTicket(id) {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Ticket</h1><p class=\"muted\">Loading…</p></section>");
    Promise.all([
      db.from("ops_tickets").select("*, customers(name, account_number, address, lp, nap, port)").eq("id", id).maybeSingle(),
      db.from("ticket_notes").select("*").eq("ticket_id", id).order("created_at"),
      db.from("ticket_materials").select("*").eq("ticket_id", id),
      db.from("ticket_photos").select("*").eq("ticket_id", id),
      db.from("staff").select("id, name, role, active").eq("active", true).order("name"),
      db.rpc("ticket_free_techs", { p_ticket: id })
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error || !parts[0].data) return flash(parts[0].error ? errText(parts[0].error) : "Ticket not found.");
      var row = parts[0].data;
      var person = row.customers || {};
      var notes = parts[1].error ? [] : (parts[1].data || []);
      var materials = parts[2].error ? [] : (parts[2].data || []);
      var photos = parts[3].error ? [] : (parts[3].data || []);
      var staff = parts[4].error ? [] : (parts[4].data || []);
      var techs = staff.filter(function (item) { return item.role === "tech"; });
      var freeTechs = parts[5] && !parts[5].error && Array.isArray(parts[5].data) ? parts[5].data : techs;
      var helperPool = freeTechs.filter(function (item) { return item.id !== row.assigned_to; });
      (row.helpers || []).forEach(function (hid) {
        if (helperPool.some(function (item) { return item.id === hid; })) return;
        var known = techs.filter(function (item) { return item.id === hid; })[0];
        if (known) helperPool.push(known);
      });
      shell("<section class=\"panel\"><p><a href=\"#ops\">All tickets</a></p><h1>" + esc(row.ticket_no) + "</h1>" +
        "<p class=\"muted\">" + esc(opsTypeLabel(row.ticket_type)) + " · " + esc(person.name || "No customer") + (person.account_number ? " · " + esc(person.account_number) : "") + "</p>" +
        entryPopup("ops-edit-modal", "Assignment", "Update status, technician, helpers, and notes.",
        "<form id=\"ops-edit\" class=\"grid two\">" +
        "<div class=\"field\"><label>Status</label><select id=\"ops-status\">" + OPS_STATUSES.map(function (item) {
          return "<option" + (item === row.status ? " selected" : "") + ">" + esc(item) + "</option>";
        }).join("") + "</select></div>" +
        "<div class=\"field\"><label>Tech</label><select id=\"ops-assign\"><option value=\"\">Unassigned</option>" + techs.map(function (item) {
          return "<option value=\"" + item.id + "\"" + (item.id === row.assigned_to ? " selected" : "") + ">" + esc(item.name) + "</option>";
        }).join("") + "</select></div>" +
        "<div class=\"field\"><label>Helpers</label><select id=\"ops-helpers\" multiple size=\"4\">" + helperPool.map(function (item) {
          var on = (row.helpers || []).indexOf(item.id) >= 0;
          return "<option value=\"" + item.id + "\"" + (on ? " selected" : "") + ">" + esc(item.name) + "</option>";
        }).join("") + "</select></div>" +
        "<div class=\"field\"><label>Issue</label><input id=\"ops-issue\" value=\"" + esc(row.issue || "") + "\"></div>" +
        "<div class=\"field\"><label>Notes</label><textarea id=\"ops-notes\">" + esc(row.notes || "") + "</textarea></div>" +
        "<button class=\"btn\" type=\"submit\">Save assignment</button></form>") + "</section>" +
        "<section class=\"panel\"><h2>Materials used</h2><ul>" + (materials.map(function (item) {
          return "<li>" + esc(item.item) + " × " + esc(item.qty) + (item.unit_cost == null ? " (no price yet)" : " · ₱" + esc(item.unit_cost)) + "</li>";
        }).join("") || "<li>None yet</li>") + "</ul>" +
        entryPopup("mat-modal", "Add material", "Record a material used on this ticket.",
        "<form id=\"mat-form\" class=\"grid two\"><div class=\"field\"><label>Item</label><select id=\"mat-item\">" + MATERIAL_ITEMS.map(function (item) { return "<option>" + esc(item) + "</option>"; }).join("") + "</select></div>" +
        "<div class=\"field\"><label>Qty</label><input id=\"mat-qty\" type=\"number\" min=\"0.01\" step=\"0.01\" value=\"1\"></div>" +
        "<button class=\"btn\" type=\"submit\">Add material</button></form>") + "</section>" +
        "<section class=\"panel\"><h2>Notes</h2>" + notes.map(function (item) {
          return "<p><strong>" + esc(item.created_by || "note") + "</strong> · " + esc(item.body) + "</p>";
        }).join("") +
        entryPopup("note-modal", "Add note", "Add a note to this ticket.",
        "<form id=\"note-form\" class=\"grid\"><div class=\"field\"><label>Add note</label><textarea id=\"note-body\"></textarea></div><button class=\"btn\" type=\"submit\">Add note</button></form>") + "</section>" +
        "<section class=\"panel\"><h2>Photos</h2>" + photos.map(function (item) {
          return "<p><button type=\"button\" class=\"btn secondary\" data-photo=\"" + esc(item.path) + "\">View</button></p>";
        }).join("") +
        entryPopup("photo-modal", "Upload photo", "Attach a jpeg, png, or webp photo to this ticket.",
        "<form id=\"photo-form\"><div class=\"field\"><label for=\"photo-file\">Photo</label><input id=\"photo-file\" type=\"file\" accept=\"image/jpeg,image/png,image/webp\" required></div><button class=\"btn\" type=\"submit\">Upload</button></form>") + "</section>" +
        (row.ticket_type === "INSTALLATION" ? "<section class=\"panel\"><h2>Installation complete</h2><p class=\"muted\">PPPoE is generated from the account number. Cash or GCash records the installation fee.</p>" +
          entryPopup("done-modal", "Installation complete", "PPPoE is generated from the account number. Cash or GCash records the installation fee.",
          "<form id=\"done-form\" class=\"grid two\">" +
          "<div class=\"field\"><label>LP</label><input id=\"done-lp\" value=\"" + esc(person.lp || "") + "\"></div>" +
          "<div class=\"field\"><label>NAP</label><input id=\"done-nap\" value=\"" + esc(person.nap || "") + "\"></div>" +
          "<div class=\"field\"><label>Port</label><input id=\"done-port\" value=\"" + esc(person.port || "") + "\"></div>" +
          "<div class=\"field\"><label>Modem serial</label><input id=\"done-serial\"></div>" +
          "<div class=\"field\"><label>Payment</label><select id=\"done-method\"><option value=\"cash\">Cash</option><option value=\"gcash\">GCash</option></select></div>" +
          "<div class=\"field\"><label>Amount</label><input id=\"done-amount\" type=\"number\" min=\"0\" step=\"0.01\" placeholder=\"Installation fee\"></div>" +
          "<div class=\"field\"><label>GCash ref</label><input id=\"done-ref\"></div>" +
          "<button class=\"btn\" type=\"submit\">Mark installed</button></form>") + "</section>" : "") +
        "<section class=\"panel\"><h2>Close ticket</h2>" + entryPopup("resolve-modal", "Close ticket", "Closing posts operational expenses when a material price is set.",
        "<form id=\"resolve-form\" class=\"grid\"><div class=\"field\"><label>Resolution</label><textarea id=\"resolve-text\">" + esc(row.resolution || "") + "</textarea></div><button class=\"btn\" type=\"submit\">Mark resolved</button></form>") +
        "<p class=\"muted\">Closing posts Operational expenses for SC connector, modem, rewiring, and power adaptor when a price is set. The account code comes from the investor.</p></section>");
      document.getElementById("ops-edit").onsubmit = function (event) {
        event.preventDefault();
        var helpers = Array.prototype.map.call(document.getElementById("ops-helpers").selectedOptions, function (option) { return option.value; });
        db.rpc("admin_set_ticket_crew", {
          p_ticket: id,
          p_main: document.getElementById("ops-assign").value || null,
          p_helpers: helpers,
          p_status: document.getElementById("ops-status").value,
          p_issue: document.getElementById("ops-issue").value.trim(),
          p_notes: document.getElementById("ops-notes").value.trim()
        }).then(function (update) {
          if (update.error) return flash(errText(update.error));
          flash("Saved.", true);
          renderOpsTicket(id);
        });
      };
      document.getElementById("mat-form").onsubmit = function (event) {
        event.preventDefault();
        db.rpc("tech_add_material", {
          p_ticket: id,
          p_item: document.getElementById("mat-item").value,
          p_qty: Number(document.getElementById("mat-qty").value)
        }).then(function (result) {
          if (result.error) return flash(errText(result.error));
          renderOpsTicket(id);
        });
      };
      document.getElementById("note-form").onsubmit = function (event) {
        event.preventDefault();
        db.rpc("tech_add_note", { p_ticket: id, p_body: document.getElementById("note-body").value }).then(function (result) {
          if (result.error) return flash(errText(result.error));
          renderOpsTicket(id);
        });
      };
      document.getElementById("photo-form").onsubmit = function (event) {
        event.preventDefault();
        var file = document.getElementById("photo-file").files[0];
        if (!file) return;
        uploadTicketPhoto(id, file).then(function (insert) {
          if (insert.error) return flash(errText(insert.error));
          flash("Photo saved.", true);
          renderOpsTicket(id);
        }).catch(function (error) { flash(errText(error)); });
      };
      app.querySelectorAll("[data-photo]").forEach(function (button) {
        button.onclick = function () {
          db.storage.from("ticket-photos").createSignedUrl(button.getAttribute("data-photo"), 3600).then(function (signed) {
            if (signed.error || !signed.data) return flash(errText(signed.error));
            window.open(signed.data.signedUrl, "_blank", "noopener");
          });
        };
      });
      var done = document.getElementById("done-form");
      if (done) done.onsubmit = function (event) {
        event.preventDefault();
        var amount = document.getElementById("done-amount").value;
        db.rpc("complete_installation", {
          p_ticket: id,
          p_lp: document.getElementById("done-lp").value.trim(),
          p_nap: document.getElementById("done-nap").value.trim(),
          p_port: document.getElementById("done-port").value.trim(),
          p_modem_serial: document.getElementById("done-serial").value.trim(),
          p_pay_method: document.getElementById("done-method").value,
          p_pay_amount: amount === "" ? null : Number(amount),
          p_pay_ref: document.getElementById("done-ref").value.trim()
        }).then(function (result) {
          if (result.error) return flash(errText(result.error));
          flash("Installed. PPPoE " + ((result.data && result.data.pppoe) || ""), true);
          renderOpsTicket(id);
        });
      };
      document.getElementById("resolve-form").onsubmit = function (event) {
        event.preventDefault();
        db.rpc("resolve_ops_ticket", { p_ticket: id, p_resolution: document.getElementById("resolve-text").value }).then(function (result) {
          if (result.error) return flash(errText(result.error));
          flash("Resolved. Expenses posted: " + ((result.data && result.data.expenses) || 0), true);
          renderOpsTicket(id);
        });
      };
    });
  }

  function manilaToday() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  }

  function cutoffRange(iso) {
    var day = Number(String(iso || manilaToday()).slice(8, 10));
    var start = String(iso).slice(0, 8) + (day <= 15 ? "01" : "16");
    if (day <= 15) return { start: start, end: String(iso).slice(0, 8) + "15" };
    var date = new Date(String(iso).slice(0, 8) + "01T00:00:00");
    date.setMonth(date.getMonth() + 1);
    date.setDate(0);
    var end = date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
    return { start: start, end: end };
  }

  function renderEmployees() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Employees</h1><p class=\"muted\">Loading…</p></section>");
    function loadFaces() {
      return db.from("employee_faces").select("employee_id, updated_at, photo_content_type, photo_base64").then(function (res) {
        if (!res.error) return res.data || [];
        return db.from("employee_faces").select("employee_id, updated_at").then(function (fallback) {
          return fallback.error ? [] : (fallback.data || []);
        });
      });
    }
    Promise.all([
      db.from("employees").select("*").order("name"),
      db.from("staff").select("id, name, email, role").eq("active", true).order("name"),
      loadFaces()
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error) return flash("Employees are not ready. Apply supabase/migrations/20261122_phase3_payroll.sql. " + errText(parts[0].error));
      var rows = parts[0].data || [];
      var staff = parts[1].error ? [] : (parts[1].data || []);
      var faces = {};
      (parts[2] || []).forEach(function (face) { faces[face.employee_id] = face; });
      function faceCell(row) {
        var face = faces[row.id];
        if (!face) return "<span class=\"muted\">No face</span>";
        if (face.photo_base64) {
          return "<button type=\"button\" class=\"btn secondary\" data-face=\"" + esc(row.id) + "\"><img alt=\"Saved face\" width=\"64\" height=\"64\" style=\"width:64px;height:64px;object-fit:cover;border-radius:8px;display:block\" src=\"data:" + esc(face.photo_content_type || "image/jpeg") + ";base64," + esc(face.photo_base64) + "\"></button>";
        }
        var when = face.updated_at ? new Date(face.updated_at).toLocaleDateString() : "";
        return "<span class=\"tone-chip tone-assigned\">Enrolled</span> <span class=\"muted\">" + esc(when) + "</span>";
      }
      var dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      var body = rows.map(function (row) {
        var flexi = isFlexiSchedule(row);
        var rest = flexi ? "Flexi Schedule" : (row.rest_day == null || row.rest_day === "" ? "—" : (dayNames[Number(row.rest_day)] || "—"));
        var shift = flexi ? "Flexi Schedule" : (row.shift_start || row.shift_end ? String(row.shift_start || "").slice(0, 5) + "–" + String(row.shift_end || "").slice(0, 5) : "—");
        return "<tr class=\"emp-row\" data-emp=\"" + esc(row.id) + "\"><td>" + esc(row.name) + "</td><td>" + esc(row.position || "") + "</td><td>" + esc(row.rate_type) + "</td><td>" + esc(money(row.monthly_rate)) + "</td><td>" + esc(shift) + "</td><td>" + esc(rest) + "</td><td>" + (row.active ? "Yes" : "No") + "</td><td data-label=\"Face\">" + faceCell(row) + "</td></tr>";
      }).join("");
      shell("<section class=\"panel\"><h1>Employees</h1><p class=\"muted\">Daily rate is monthly ÷ 26. Shift default is 9:00–18:00. Rest day 0 is Sunday. Click a row to edit. Enroll the face on this page, then the office phone uses <a href=\"/kiosk/\">/kiosk/</a>. Older enrollments may show Enrolled without a photo until Save face is done again.</p>" +
        "<p id=\"emp-editing\" class=\"muted\"></p>" +
        manualSection("employees", "<form id=\"emp-form\" class=\"grid two\">" +
        "<input type=\"hidden\" id=\"emp-id\" value=\"\">" +
        "<div class=\"field\"><label>Name</label><input id=\"emp-name\" required></div>" +
        "<div class=\"field\"><label>Position</label><input id=\"emp-position\"></div>" +
        "<div class=\"field\"><label>Rate</label><select id=\"emp-rate\"><option value=\"regular\">regular</option><option value=\"fixed\">fixed</option></select></div>" +
        "<div class=\"field\"><label>Monthly rate</label><input id=\"emp-monthly\" type=\"number\" min=\"0\" step=\"0.01\" required></div>" +
        "<div class=\"field\"><label>Shift start</label><input id=\"emp-start\" type=\"time\" value=\"09:00\"></div>" +
        "<div class=\"field\"><label>Shift end</label><input id=\"emp-end\" type=\"time\" value=\"18:00\"></div>" +
        "<div class=\"field\"><label>Rest day</label><select id=\"emp-rest\"><option value=\"\">Flexi / none</option><option value=\"0\">Sunday</option><option value=\"1\">Monday</option><option value=\"2\">Tuesday</option><option value=\"3\">Wednesday</option><option value=\"4\">Thursday</option><option value=\"5\">Friday</option><option value=\"6\">Saturday</option></select></div>" +
        "<div class=\"field\"><label>Staff link</label><select id=\"emp-staff\"><option value=\"\">None</option>" + staff.map(function (row) {
          return "<option value=\"" + row.id + "\">" + esc(row.name) + " · " + esc(row.role) + "</option>";
        }).join("") + "</select></div>" +
        "<div class=\"field check\"><input id=\"emp-active\" type=\"checkbox\" checked><label for=\"emp-active\">Active</label></div>" +
        "<div class=\"actions\"><button class=\"btn\" type=\"submit\">Save employee</button><button type=\"button\" class=\"btn secondary\" id=\"emp-new\">New employee</button></div></form>") +
        entryPopup("face-modal-form", "Enroll face", "Capture the employee face used by the office kiosk.",
        "<form id=\"face-form\" class=\"grid\">" +
        "<div class=\"field\"><label>Employee</label><select id=\"face-emp\">" + rows.map(function (row) { return "<option value=\"" + row.id + "\">" + esc(row.name) + "</option>"; }).join("") + "</select></div>" +
        "<video id=\"face-video\" autoplay playsinline width=\"320\" hidden></video>" +
        "<p id=\"face-saved\"></p><p id=\"face-status\"></p>" +
        "<div class=\"actions\"><button type=\"button\" class=\"btn secondary\" id=\"face-cam\">Open camera</button><button class=\"btn\" id=\"face-save\" type=\"submit\">Save face</button></div></form>") +
        "<div class=\"actions\"><button type=\"button\" class=\"btn secondary\" id=\"kiosk-reg\">Register office phone</button></div>" +
        "<p id=\"kiosk-token\" class=\"muted\"></p></section>" +
        "<div class=\"table-card fb-table\"><table><thead><tr><th>Name</th><th>Position</th><th>Rate</th><th>Monthly</th><th>Shift</th><th>Rest day</th><th>Active</th><th>Face</th></tr></thead><tbody>" +
        (body || "<tr><td colspan=\"8\">No employees yet.</td></tr>") + "</tbody></table></div>" +
        "<div id=\"face-modal\" class=\"modal\" hidden><div class=\"modal-card\"><img id=\"face-large\" alt=\"Enrolled face\" style=\"width:100%;height:auto;border-radius:12px\"><button type=\"button\" class=\"btn secondary\" id=\"face-close\">Close</button></div></div>");
      function clearEmployee() {
        document.getElementById("emp-id").value = "";
        document.getElementById("emp-name").value = "";
        document.getElementById("emp-position").value = "";
        document.getElementById("emp-rate").value = "regular";
        document.getElementById("emp-monthly").value = "";
        document.getElementById("emp-start").value = "09:00";
        document.getElementById("emp-end").value = "18:00";
        document.getElementById("emp-rest").value = "0";
        document.getElementById("emp-staff").value = "";
        document.getElementById("emp-active").checked = true;
        document.getElementById("emp-editing").textContent = "";
      }
      document.getElementById("emp-new").onclick = clearEmployee;
      app.querySelectorAll("tr.emp-row").forEach(function (tr) {
        tr.onclick = function () {
          var row = rows.filter(function (item) { return item.id === tr.getAttribute("data-emp"); })[0];
          if (!row) return;
          document.getElementById("emp-id").value = row.id;
          document.getElementById("emp-name").value = row.name || "";
          document.getElementById("emp-position").value = row.position || "";
          document.getElementById("emp-rate").value = row.rate_type || "regular";
          document.getElementById("emp-monthly").value = row.monthly_rate == null ? "" : row.monthly_rate;
          document.getElementById("emp-start").value = row.shift_start ? String(row.shift_start).slice(0, 5) : "";
          document.getElementById("emp-end").value = row.shift_end ? String(row.shift_end).slice(0, 5) : "";
          document.getElementById("emp-rest").value = row.rest_day == null || row.rest_day === "" ? "" : String(row.rest_day);
          document.getElementById("emp-staff").value = row.staff_id || "";
          document.getElementById("emp-active").checked = row.active !== false;
          document.getElementById("emp-editing").textContent = "Editing " + (row.name || "");
          openManualSection("employees");
        };
      });
      document.getElementById("emp-form").onsubmit = function (event) {
        event.preventDefault();
        var shiftStart = document.getElementById("emp-start").value;
        var shiftEnd = document.getElementById("emp-end").value;
        var restValue = document.getElementById("emp-rest").value;
        db.rpc("save_employee", {
          p_id: document.getElementById("emp-id").value || null,
          p_name: document.getElementById("emp-name").value.trim(),
          p_position: document.getElementById("emp-position").value.trim(),
          p_rate_type: document.getElementById("emp-rate").value,
          p_monthly: Number(document.getElementById("emp-monthly").value),
          p_shift_start: shiftStart || null,
          p_shift_end: shiftEnd || null,
          p_rest: restValue === "" ? null : Number(restValue),
          p_staff: document.getElementById("emp-staff").value || null,
          p_active: document.getElementById("emp-active").checked
        }).then(function (result) {
          if (result.error) return flash(errText(result.error));
          flash("Employee saved.", true);
          renderEmployees();
        });
      };
      document.getElementById("kiosk-reg").onclick = function () {
        db.rpc("register_kiosk_device", { p_name: "Office phone" }).then(function (result) {
          if (result.error) return flash(errText(result.error));
          document.getElementById("kiosk-token").textContent = "Token (copy once): " + ((result.data && result.data.token) || "");
        });
      };
      var video = document.getElementById("face-video");
      document.getElementById("face-cam").onclick = function () {
        navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } }).then(function (stream) {
          video.hidden = false;
          video.srcObject = stream;
        }).catch(function (error) { flash(errText(error)); });
      };
      var statusLine = document.getElementById("face-status");
      var savedLine = document.getElementById("face-saved");
      function showSaved() {
        var face = faces[document.getElementById("face-emp").value];
        if (!savedLine) return;
        if (face && face.photo_base64) {
          savedLine.innerHTML = "<img alt=\"Saved face\" width=\"64\" height=\"64\" style=\"width:64px;height:64px;object-fit:cover;border-radius:8px\" src=\"data:" + esc(face.photo_content_type || "image/jpeg") + ";base64," + esc(face.photo_base64) + "\">";
        } else if (face) {
          savedLine.textContent = "Enrolled, no photo yet.";
        } else {
          savedLine.textContent = "No face saved.";
        }
      }
      document.getElementById("face-emp").onchange = showSaved;
      showSaved();
      app.querySelectorAll("[data-face]").forEach(function (button) {
        button.onclick = function (event) {
          event.stopPropagation();
          var face = faces[button.getAttribute("data-face")];
          if (!face || !face.photo_base64) return;
          document.getElementById("face-large").src = "data:" + (face.photo_content_type || "image/jpeg") + ";base64," + face.photo_base64;
          document.getElementById("face-modal").hidden = false;
        };
      });
      document.getElementById("face-close").onclick = function () { document.getElementById("face-modal").hidden = true; };
      document.getElementById("face-form").onsubmit = function (event) {
        event.preventDefault();
        var saveBtn = document.getElementById("face-save");
        function say(message, ok) {
          if (statusLine) {
            statusLine.textContent = message;
            statusLine.className = ok ? "muted" : "";
          }
          flash(message, !!ok);
        }
        if (!video.srcObject) return say("Open the camera first.");
        if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = "Saving…"; }
        loadScript("https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/dist/face-api.min.js").then(function () {
          var weights = "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights";
          var api = window.faceapi;
          if (!api) throw new Error("Face library did not load.");
          return Promise.all([
            api.nets.tinyFaceDetector.loadFromUri(weights),
            api.nets.faceLandmark68TinyNet.loadFromUri(weights),
            api.nets.faceRecognitionNet.loadFromUri(weights)
          ]).then(function () { return api; });
        }).then(function (api) {
          return api.detectSingleFace(video, new api.TinyFaceDetectorOptions()).withFaceLandmarks(true).withFaceDescriptor();
        }).then(function (found) {
          if (!found) { say("No face in the camera."); return null; }
          var canvas = document.createElement("canvas");
          var width = video.videoWidth || 320;
          var height = video.videoHeight || 240;
          var scale = Math.min(1, 320 / width);
          canvas.width = Math.max(1, Math.round(width * scale));
          canvas.height = Math.max(1, Math.round(height * scale));
          canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
          var dataUrl = canvas.toDataURL("image/jpeg", 0.8);
          var comma = dataUrl.indexOf(",");
          return db.rpc("enroll_employee_face", {
            p_employee: document.getElementById("face-emp").value,
            p_descriptor: Array.from(found.descriptor),
            p_photo: comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl,
            p_content_type: "image/jpeg"
          });
        }).then(function (result) {
          if (!result) return;
          if (result.error) return say(errText(result.error));
          say("Face enrolled.", true);
          renderEmployees();
        }).catch(function (error) { say(errText(error)); })
          .then(function () {
            if (saveBtn && saveBtn.isConnected) { saveBtn.disabled = false; saveBtn.textContent = "Save face"; }
          });
      };
    });
  }

  function isFlexiSchedule(row) {
    return !!row && (row.rest_day == null || row.rest_day === "") && (row.shift_start == null || row.shift_start === "") && (row.shift_end == null || row.shift_end === "");
  }
  function isRestDay(row, weekday) {
    return !!row && row.rest_day != null && row.rest_day !== "" && Number(row.rest_day) === weekday;
  }
  function manilaWeekday(iso) {
    var date = iso ? new Date(iso + "T12:00:00+08:00") : new Date();
    var name = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", weekday: "short" }).format(date);
    return { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[name];
  }
  function renderDtr() {
    var gen = viewGen;
    var dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    var state = {
      date: manilaDate(),
      q: "",
      pick: null,
      people: [],
      faces: {},
      punches: [],
      day: null,
      history: false,
      histStart: "",
      histEnd: ""
    };
    var punchToken = 0;
    shell("<section class=\"panel\"><h1>Time IN / OUT</h1><p class=\"muted\">Loading…</p></section>");

    function hhmm(value) {
      return String(value || "").slice(0, 5);
    }
    function clock(value) {
      var date = new Date(value);
      if (isNaN(date.getTime())) return "";
      return date.toLocaleTimeString("en-US", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" });
    }
    function longDate(iso) {
      var date = new Date(iso + "T12:00:00+08:00");
      if (isNaN(date.getTime())) return iso;
      return new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(date);
    }
    function initials(name) {
      var parts = String(name || "").trim().split(/\s+/).filter(Boolean);
      return parts.slice(0, 2).map(function (part) { return part.charAt(0); }).join("").toUpperCase() || "?";
    }
    function sortedPunches(list) {
      return (list || []).slice().sort(function (a, b) {
        return String(a.punched_at || "").localeCompare(String(b.punched_at || ""));
      });
    }
    function byEmployee() {
      var map = {};
      state.punches.forEach(function (row) {
        if (!map[row.employee_id]) map[row.employee_id] = [];
        map[row.employee_id].push(row);
      });
      return map;
    }
    function shiftLabel(row) {
      if (isFlexiSchedule(row)) return "Flexi Schedule";
      if (!row.shift_start && !row.shift_end) return "—";
      return (hhmm(row.shift_start) || "—") + "–" + (hhmm(row.shift_end) || "—");
    }
    function dayStatus(row, list) {
      var off = isRestDay(row, manilaWeekday(state.date));
      var rows = sortedPunches(list);
      var last = rows[rows.length - 1] || null;
      if (off) return { tone: "unassigned", label: "Day off", off: true, last: last, rows: rows };
      if (!last && isFlexiSchedule(row)) return { tone: "assigned", label: "Flexi Schedule", off: false, last: null, rows: rows };
      if (!last) return { tone: "absent", label: "No Clock In Yet", off: false, last: null, rows: rows };
      if (last.punch_type === "clock_out") return { tone: "resolved", label: "Out", off: false, last: last, rows: rows };
      if (last.punch_type === "clock_in" || last.punch_type === "lunch_in" || last.punch_type === "lunch_out") {
        return { tone: "paid", label: "In", off: false, last: last, rows: rows };
      }
      return { tone: "due", label: last.punch_type || "In", off: false, last: last, rows: rows };
    }
    function faceHtml(row) {
      var face = state.faces[row.id];
      var b64 = face && face.photo_base64;
      if (b64 && /^[A-Za-z0-9+/]+={0,2}$/.test(b64)) {
        var ct = /^image\/(jpeg|png|webp)$/.test(face.photo_content_type || "") ? face.photo_content_type : "image/jpeg";
        return "<img alt=\"\" width=\"96\" height=\"112\" src=\"data:" + ct + ";base64," + b64 + "\">";
      }
      return "<span class=\"dtr-initials\">" + esc(initials(row.name)) + "</span>";
    }
    function livenessText(value) {
      if (!value) return "—";
var names = { left: "left", right: "right", nod: "nod" };
            var name = names[value.challenge] || value.challenge || "";
            var mark = value.passed ? "passed" : "failed";
      var ms = value.duration_ms != null ? " · " + value.duration_ms + "ms" : "";
      return name + " · " + mark + ms;
    }
    function groups() {
      var weekday = manilaWeekday(state.date);
      var active = state.people.filter(function (row) { return row.active !== false; });
      return {
        weekday: weekday,
        expected: active.filter(function (row) { return !isRestDay(row, weekday); }),
        off: active.filter(function (row) { return isRestDay(row, weekday); })
      };
    }
    function visible(list) {
      var q = state.q.trim().toLowerCase();
      if (!q) return list;
      return list.filter(function (row) { return String(row.name || "").toLowerCase().indexOf(q) >= 0; });
    }
    function card(row, map) {
      var status = dayStatus(row, map[row.id]);
      var when = status.last ? clock(status.last.punched_at) : "";
      var on = state.pick === row.id ? " is-on" : "";
      return "<button type=\"button\" class=\"card dtr-card" + (status.off ? " is-off" : "") + on + "\" data-dtr=\"" + esc(row.id) + "\">" +
        "<strong>" + esc(row.name) + "</strong>" +
        "<span class=\"muted\">" + esc(row.position || "—") + "</span>" +
        faceHtml(row) +
        toneChip(status.tone, status.label) +
        "<span class=\"muted\">" + esc(shiftLabel(row)) + "</span>" +
        (when ? "<span class=\"muted\">" + esc(when) + "</span>" : "") +
        "</button>";
    }
    function paintDeck() {
      var deck = document.getElementById("dtr-deck");
      var summary = document.getElementById("dtr-summary");
      if (!deck || !summary) return;
      var split = groups();
      var map = byEmployee();
      var punched = split.expected.filter(function (row) { return (map[row.id] || []).length; }).length;
      summary.innerHTML = "<article class=\"stat-card\"><div><p class=\"stat-label\">Expected</p><p class=\"stat-value\">" + split.expected.length + "</p></div></article>" +
        "<article class=\"stat-card\"><div><p class=\"stat-label\">Day off</p><p class=\"stat-value\">" + split.off.length + "</p></div></article>" +
        "<article class=\"stat-card\"><div><p class=\"stat-label\">Punched</p><p class=\"stat-value\">" + punched + " / " + split.expected.length + "</p></div></article>";
      var note = document.getElementById("dtr-note");
      if (note) note.textContent = longDate(state.date);
      function block(title, list) {
        var rows = visible(list);
        var cards = rows.map(function (row) { return card(row, map); }).join("");
        return "<h2>" + esc(title) + " (" + rows.length + ")</h2><div class=\"dtr-grid\">" +
          (cards || "<p class=\"muted\">None</p>") + "</div>";
      }
      deck.innerHTML = block("Expected in", split.expected) + block("Day off", split.off);
      var wrap = document.getElementById("dtr-split");
      if (wrap) wrap.classList.toggle("has-detail", !!state.pick);
    }
    function bindPhotos(root) {
      root.querySelectorAll("[data-selfie]").forEach(function (button) {
        button.onclick = function () {
          db.from("attendance_photos").select("content_type, image_base64, created_at").eq("punch_id", button.getAttribute("data-selfie")).order("created_at").limit(5).then(function (photo) {
            if (photo.error) return flash(errText(photo.error));
            var rows = photo.data || [];
            if (!rows.length) return flash("No selfie stored.");
            var html = rows.map(function (item) {
              var ct = /^image\/(jpeg|png|webp)$/.test(item.content_type || "") ? item.content_type : "image/jpeg";
              var b64 = item.image_base64 || "";
              if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return "";
              return "<img alt=\"Punch photo\" src=\"data:" + ct + ";base64," + b64 + "\" width=\"96\" height=\"96\">";
            }).join("");
            var strip = document.getElementById("photo-strip");
            if (!html) return flash("No selfie stored.");
            if (strip) strip.innerHTML = html;
          });
        };
      });
    }
    function showHistory(id) {
      var startEl = document.getElementById("dtr-start");
      var endEl = document.getElementById("dtr-end");
      var out = document.getElementById("dtr-hist");
      if (!startEl || !endEl || !out) return;
      var start = startEl.value;
      var end = endEl.value;
      state.histStart = start;
      state.histEnd = end;
      Promise.all([
        db.from("attendance_punches").select("*").eq("employee_id", id).gte("work_date", start).lte("work_date", end).order("work_date").order("punched_at"),
        db.from("attendance_days").select("*").eq("employee_id", id).gte("work_date", start).lte("work_date", end)
      ]).then(function (parts) {
        if (gen !== viewGen || state.pick !== id) return;
        if (parts[0].error) return flash(errText(parts[0].error));
        var punches = parts[0].data || [];
        var days = parts[1].error ? [] : (parts[1].data || []);
        var body = punches.map(function (row) {
          return "<tr><td>" + esc(row.work_date) + "</td><td>" + esc(row.punch_type) + "</td><td>" + esc(manilaTime(row.punched_at)) + "</td><td>" + esc(row.source) + "</td><td>" + esc(row.reason || "") + "</td><td>" + esc(livenessText(row.liveness)) + "</td>" +
            "<td><button type=\"button\" class=\"btn secondary\" data-selfie=\"" + row.id + "\">Photos</button></td></tr>";
        }).join("");
        out.innerHTML = "<div class=\"table-card fb-table\"><table><thead><tr><th>Date</th><th>Punch</th><th>Time</th><th>Source</th><th>Reason</th><th>Liveness</th><th></th></tr></thead><tbody>" +
          (body || "<tr><td colspan=\"7\">No punches in this cut-off.</td></tr>") + "</tbody></table></div>" +
          "<p class=\"muted\">Half days: " + esc(days.filter(function (row) { return row.half_day; }).map(function (row) { return row.work_date; }).join(", ") || "none") + "</p>";
        bindPhotos(out);
      });
    }
    function paintDetail(scroll) {
      var box = document.getElementById("dtr-detail");
      if (!box) return;
      var row = state.people.filter(function (item) { return item.id === state.pick; })[0];
      if (!row) {
        clearPortaledModals("detail");
        box.innerHTML = "";
        return;
      }
      var map = byEmployee();
      var status = dayStatus(row, map[row.id]);
      var clockIn = status.rows.filter(function (item) { return item.punch_type === "clock_in"; })[0];
      var day = state.day || {};
      var punchRows = status.rows.map(function (item) {
        return "<tr><td>" + esc(item.punch_type) + "</td><td>" + esc(clock(item.punched_at)) + "</td><td>" + esc(item.source || "") + "</td><td>" + esc(livenessText(item.liveness)) + "</td>" +
          "<td><button type=\"button\" class=\"btn secondary\" data-selfie=\"" + item.id + "\">Photos</button></td></tr>";
      }).join("");
      var range = cutoffRange(state.date);
      var histStart = state.histStart || range.start;
      var histEnd = state.histEnd || range.end;
      clearPortaledModals("detail");
      box.innerHTML = "<section class=\"panel dtr-detail\"><div class=\"actions\"><button type=\"button\" class=\"btn secondary\" id=\"dtr-close\">Close</button></div>" +
        "<h2>" + esc(row.name) + "</h2>" +
        "<dl class=\"dtr-facts\">" +
        "<div><dt>Date</dt><dd>" + esc(longDate(state.date)) + "</dd></div>" +
        "<div><dt>Position</dt><dd>" + esc(row.position || "—") + "</dd></div>" +
        "<div><dt>Rest day</dt><dd>" + esc(isFlexiSchedule(row) ? "Flexi Schedule" : (row.rest_day == null || row.rest_day === "" ? "—" : (dayNames[Number(row.rest_day)] || "—"))) + "</dd></div>" +
        "<div><dt>Shift</dt><dd>" + esc(shiftLabel(row)) + "</dd></div>" +
        "<div><dt>Shift start</dt><dd>" + esc(row.shift_start ? hhmm(row.shift_start) : "—") + "</dd></div>" +
        "<div><dt>Shift end</dt><dd>" + esc(row.shift_end ? hhmm(row.shift_end) : "—") + "</dd></div>" +
        "<div><dt>Today status</dt><dd>" + toneChip(status.tone, status.label) + "</dd></div>" +
        "<div><dt>Clock in</dt><dd>" + esc(clockIn ? clock(clockIn.punched_at) : "No Clock In Yet") + "</dd></div>" +
        "<div><dt>Work status</dt><dd>" + toneChip(status.tone, status.label) + "</dd></div>" +
        "</dl>" +
        "<h3>Punches</h3><div class=\"table-card fb-table\"><table><thead><tr><th>Type</th><th>Time</th><th>Source</th><th>Liveness</th><th></th></tr></thead><tbody>" +
        (punchRows || "<tr><td colspan=\"5\">No punches this day.</td></tr>") + "</tbody></table></div><div id=\"photo-strip\"></div>" +
        manualSection("dtr", "<form id=\"man-form\" class=\"grid two\">" +
        "<div class=\"field\"><label>Date</label><input id=\"man-date\" type=\"date\" value=\"" + esc(state.date) + "\" required></div>" +
        "<div class=\"field\"><label>Type</label><select id=\"man-type\"><option value=\"clock_in\">clock in</option><option value=\"lunch_out\">lunch out</option><option value=\"lunch_in\">lunch in</option><option value=\"clock_out\">clock out</option></select></div>" +
        "<div class=\"field\"><label>Time</label><input id=\"man-time\" type=\"datetime-local\" required></div>" +
        "<div class=\"field\"><label>Reason</label><input id=\"man-reason\" required></div>" +
        "<button class=\"btn\" type=\"submit\">Save manual punch</button></form>") +
        entryPopup("day-modal", "Half day and OT", "Mark a half day or record overtime for this date.",
        "<form id=\"day-form\" class=\"grid two\">" +
        "<div class=\"field\"><label>Date</label><input id=\"day-date\" type=\"date\" value=\"" + esc(state.date) + "\"></div>" +
        "<div class=\"field check\"><input id=\"day-half\" type=\"checkbox\"" + (day.half_day ? " checked" : "") + "><label for=\"day-half\">Half day</label></div>" +
        "<div class=\"field\"><label>Reason</label><input id=\"day-reason\" value=\"" + esc(day.half_reason || "") + "\"></div>" +
        "<div class=\"field\"><label>OT hours</label><input id=\"day-ot\" type=\"number\" min=\"0\" step=\"0.25\" value=\"" + esc(day.ot_hours || 0) + "\"></div>" +
        "<div class=\"field check\"><input id=\"day-approve\" type=\"checkbox\"" + (day.ot_status === "approved" ? " checked" : "") + "><label for=\"day-approve\">Approve OT (admin)</label></div>" +
        "<button class=\"btn\" type=\"submit\">Save day</button></form>") +
        entryPopup("dtr-form-modal", "Cutoff history", "Choose the dates to list punches for this employee.",
          "<form id=\"dtr-form\" class=\"grid two\"><div class=\"field\"><label>From</label><input id=\"dtr-start\" type=\"date\" value=\"" + esc(histStart) + "\"></div>" +
          "<div class=\"field\"><label>To</label><input id=\"dtr-end\" type=\"date\" value=\"" + esc(histEnd) + "\"></div>" +
          "<button class=\"btn\" type=\"submit\">Show</button></form>") +
        "<div id=\"dtr-hist\"></div>" +
        "</section>";
      wireManualSections(box);
      portalModals(box, "detail");
      document.getElementById("dtr-close").onclick = function () {
        state.pick = null;
        state.history = false;
        state.day = null;
        paintDeck();
        clearPortaledModals("detail");
        box.innerHTML = "";
      };
      document.getElementById("man-form").onsubmit = function (event) {
        event.preventDefault();
        db.rpc("manual_attendance", {
          p_employee: row.id,
          p_date: document.getElementById("man-date").value,
          p_type: document.getElementById("man-type").value,
          p_at: new Date(document.getElementById("man-time").value).toISOString(),
          p_reason: document.getElementById("man-reason").value.trim(),
          p_selfie: null
        }).then(function (saved) {
          if (saved.error) return flash(errText(saved.error));
          flash("Manual punch saved.", true);
          if (document.getElementById("man-date").value) state.date = document.getElementById("man-date").value;
          var dateInput = document.getElementById("dtr-date");
          if (dateInput) dateInput.value = state.date;
          loadPunches();
        });
      };
      document.getElementById("day-form").onsubmit = function (event) {
        event.preventDefault();
        db.rpc("save_attendance_day", {
          p_employee: row.id,
          p_date: document.getElementById("day-date").value,
          p_half: document.getElementById("day-half").checked,
          p_half_reason: document.getElementById("day-reason").value.trim(),
          p_ot_hours: Number(document.getElementById("day-ot").value || 0),
          p_approve: document.getElementById("day-approve").checked
        }).then(function (saved) {
          if (saved.error) return flash(errText(saved.error));
          flash("Day saved.", true);
          loadDay(row.id);
        });
      };
      var histForm = document.getElementById("dtr-form");
      if (histForm) {
        histForm.onsubmit = function (event) {
          event.preventDefault();
          state.history = true;
          var popup = document.getElementById("dtr-form-modal");
          if (popup) popup.hidden = true;
          showHistory(row.id);
        };
        if (state.history) showHistory(row.id);
      }
      bindPhotos(box);
      if (scroll) box.scrollIntoView({ block: "start" });
    }
    function loadDay(id) {
      return db.from("attendance_days").select("half_day, half_reason, ot_hours, ot_status").eq("employee_id", id).eq("work_date", state.date).limit(1).then(function (result) {
        if (gen !== viewGen || state.pick !== id) return;
        state.day = result.error ? null : ((result.data || [])[0] || null);
        paintDetail(false);
      });
    }
    function loadPunches() {
      var token = ++punchToken;
      var date = state.date;
      return db.from("attendance_punches").select("id, employee_id, punch_type, punched_at, work_date, source, reason, liveness").eq("work_date", date).then(function (result) {
        if (token !== punchToken || gen !== viewGen) return;
        if (result.error) return flash(errText(result.error));
        state.punches = result.data || [];
        paintDeck();
        if (state.pick) loadDay(state.pick);
        else paintDetail(false);
      });
    }
    function openPerson(id) {
      state.pick = id;
      state.history = false;
      state.day = null;
      state.histStart = "";
      state.histEnd = "";
      paintDeck();
      paintDetail(true);
      loadDay(id);
    }
    function loadFaces() {
      return db.from("employee_faces").select("employee_id, photo_content_type, photo_base64").then(function (res) {
        if (!res.error) return res.data || [];
        return db.from("employee_faces").select("employee_id").then(function (fallback) {
          return fallback.error ? [] : (fallback.data || []);
        });
      });
    }
    Promise.all([
      db.from("employees").select("id, name, position, rest_day, shift_start, shift_end, active").eq("active", true).order("name"),
      loadFaces()
    ]).then(function (parts) {
      if (gen !== viewGen) return;
      if (parts[0].error) return flash(errText(parts[0].error));
      state.people = parts[0].data || [];
      (parts[1] || []).forEach(function (face) { state.faces[face.employee_id] = face; });
      shell("<section class=\"panel\"><h1>Time IN / OUT</h1><p class=\"muted\">Daily view for the office. Face punches still happen on the kiosk.</p>" +
        "<form id=\"dtr-day\" class=\"grid two\">" +
        "<div class=\"field\"><label>Date</label><input id=\"dtr-date\" type=\"date\" value=\"" + esc(state.date) + "\"></div>" +
        "<div class=\"field\"><label>Search name</label><input id=\"dtr-q\" placeholder=\"Name\"></div></form>" +
        "<div id=\"dtr-summary\" class=\"dash-grid\"></div><p id=\"dtr-note\" class=\"muted\"></p></section>" +
        "<div class=\"dtr-split\" id=\"dtr-split\"><div id=\"dtr-deck\"></div><div id=\"dtr-detail\"></div></div>");
      document.getElementById("dtr-day").onsubmit = function (event) { event.preventDefault(); };
      document.getElementById("dtr-date").onchange = function () {
        state.date = this.value || manilaDate();
        state.day = null;
        loadPunches();
      };
      document.getElementById("dtr-q").oninput = function () {
        state.q = this.value;
        paintDeck();
      };
      document.getElementById("dtr-deck").onclick = function (event) {
        var cardEl = event.target.closest("[data-dtr]");
        if (!cardEl) return;
        openPerson(cardEl.getAttribute("data-dtr"));
      };
      loadPunches();
    });
  }

  function renderAdjustments() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Adjustments</h1><p class=\"muted\">Loading…</p></section>");
    db.from("employees").select("id, name").eq("active", true).order("name").then(function (result) {
      if (gen !== viewGen) return;
      if (result.error) return flash(errText(result.error));
      var options = (result.data || []).map(function (row) { return "<option value=\"" + row.id + "\">" + esc(row.name) + "</option>"; }).join("");
      shell("<section class=\"panel\"><h1>Cash advance, incentive, gas, violation</h1>" +
        manualSection("adjustments", "<form id=\"adj-form\" class=\"grid two\">" +
        "<div class=\"field\"><label>Kind</label><select id=\"adj-kind\"><option value=\"cash_advance\">Cash advance</option><option value=\"incentive\">Incentive</option><option value=\"gas\">Gas</option><option value=\"violation\">Violation</option></select></div>" +
        "<div class=\"field\"><label>Employee</label><select id=\"adj-emp\">" + options + "</select></div>" +
        "<div class=\"field\"><label>Amount</label><input id=\"adj-amount\" type=\"number\" min=\"0\" step=\"0.01\" required></div>" +
        "<div class=\"field\"><label>Date</label><input id=\"adj-date\" type=\"date\" value=\"" + manilaToday() + "\"></div>" +
        "<div class=\"field\"><label>Note</label><input id=\"adj-note\"></div>" +
        "<div class=\"field check\"><input id=\"adj-deduct\" type=\"checkbox\"><label for=\"adj-deduct\">Deduct gas from pay</label></div>" +
        "<button class=\"btn\" type=\"submit\">Save</button></form>") + "</section>");
      document.getElementById("adj-form").onsubmit = function (event) {
        event.preventDefault();
        db.rpc("add_payroll_adjustment", {
          p_kind: document.getElementById("adj-kind").value,
          p_employee: document.getElementById("adj-emp").value,
          p_amount: Number(document.getElementById("adj-amount").value),
          p_date: document.getElementById("adj-date").value,
          p_note: document.getElementById("adj-note").value.trim(),
          p_deduct: document.getElementById("adj-deduct").checked
        }).then(function (saved) {
          if (saved.error) return flash(errText(saved.error));
          flash("Saved.", true);
        });
      };
    });
  }

  function printPayslip(row, run) {
    loadScript("https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js").then(function () {
      var JsPDF = window.jspdf && window.jspdf.jsPDF;
      if (!JsPDF) return flash("Could not load the PDF library.");
      var doc = new JsPDF();
      var lines = [
        "FiberBro payslip",
        (run.cutoff_start || "") + " to " + (run.cutoff_end || ""),
        row.employees ? row.employees.name : "",
        "Rate " + row.rate_type + "  Monthly " + row.monthly_rate + "  Daily " + row.daily_rate,
        "Days " + row.days_present + "  Half days " + row.half_days + "  OT hours " + row.ot_hours,
        "OT pay " + row.ot_pay + "  Incentive " + row.incentives,
        "Earnings " + row.earnings,
        "Late " + row.late_penalty + "  Cash advance " + row.cash_advance + "  Other " + row.other_deductions,
        "Net " + row.net_pay
      ];
      doc.setFontSize(12);
      lines.forEach(function (line, index) { doc.text(String(line), 14, 20 + index * 8); });
      doc.save("payslip-" + (row.employees && row.employees.name ? row.employees.name : row.employee_id) + ".pdf");
    }).catch(function (error) { flash(errText(error)); });
  }

  function renderPayroll() {
    var gen = viewGen;
    var range = cutoffRange(manilaToday());
    shell("<section class=\"panel\"><h1>Payroll</h1>" +
      entryPopup("pay-modal", "Build draft", "Build the payroll draft for a cut-off.",
      "<form id=\"pay-form\" class=\"grid two\">" +
      "<div class=\"field\"><label>Cut-off start</label><input id=\"pay-start\" type=\"date\" value=\"" + range.start + "\"></div>" +
      "<div class=\"field\"><label>Cut-off end</label><input id=\"pay-end\" type=\"date\" value=\"" + range.end + "\"></div>" +
      "<button class=\"btn\" type=\"submit\">Build draft</button></form>") +
      "<p class=\"muted\">Regular pay = daily × (days present − 0.5 × half days) + OT + incentive. Fixed = monthly ÷ 2 for the cut-off, plus OT and incentive. Net subtracts late, cash advance, and other deductions. 0–14 min late is free. Each full 15 min is ₱30. Two hours late is a half day with no late penalty.</p>" +
      "<div id=\"pay-out\"></div></section>");
    function load(start, end) {
      db.from("payroll_runs").select("*").eq("cutoff_start", start).eq("cutoff_end", end).maybeSingle().then(function (runResult) {
        if (runResult.error) return flash(errText(runResult.error));
        var run = runResult.data;
        if (!run) {
          document.getElementById("pay-out").innerHTML = "<p>No draft for this cut-off yet.</p>";
          return;
        }
        db.from("payslips").select("*, employees(name, position)").eq("run_id", run.id).order("employee_id").then(function (slips) {
          if (slips.error) return flash(errText(slips.error));
          var body = (slips.data || []).map(function (row) {
            var person = row.employees || {};
            return "<tr><td>" + esc(person.name || "") + "</td><td>" + esc(row.rate_type) + "</td><td>" + esc(row.days_present) + "</td><td>" + esc(row.half_days) + "</td><td>" + esc(money(row.earnings)) + "</td><td>" + esc(money(row.late_penalty)) + "</td><td>" + esc(money(row.net_pay)) + "</td>" +
              "<td><button type=\"button\" class=\"btn secondary\" data-print=\"" + row.id + "\">PDF</button></td></tr>";
          }).join("");
          document.getElementById("pay-out").innerHTML = "<p>Status: " + esc(run.status) + "</p>" +
            (run.status === "draft" ? "<button type=\"button\" class=\"btn\" id=\"pay-lock\">Lock cut-off</button>" : "<button type=\"button\" class=\"btn secondary\" id=\"pay-unlock\">Unlock</button>") +
            "<div class=\"table-card fb-table\"><table><thead><tr><th>Employee</th><th>Rate</th><th>Days</th><th>Half</th><th>Earnings</th><th>Late</th><th>Net</th><th></th></tr></thead><tbody>" +
            (body || "<tr><td colspan=\"8\">No payslips.</td></tr>") + "</tbody></table></div>";
          var lock = document.getElementById("pay-lock");
          if (lock) lock.onclick = function () {
            db.rpc("lock_payroll", { p_run: run.id }).then(function (saved) {
              if (saved.error) return flash(errText(saved.error));
              flash("Locked.", true);
              load(start, end);
            });
          };
          var unlock = document.getElementById("pay-unlock");
          if (unlock) unlock.onclick = function () {
            db.rpc("unlock_payroll", { p_run: run.id }).then(function (saved) {
              if (saved.error) return flash(errText(saved.error));
              flash("Unlocked.", true);
              load(start, end);
            });
          };
          document.getElementById("pay-out").querySelectorAll("[data-print]").forEach(function (button) {
            button.onclick = function () {
              var row = (slips.data || []).filter(function (item) { return item.id === button.getAttribute("data-print"); })[0];
              if (row) printPayslip(row, run);
            };
          });
        });
      });
    }
    document.getElementById("pay-form").onsubmit = function (event) {
      event.preventDefault();
      var start = document.getElementById("pay-start").value;
      var end = document.getElementById("pay-end").value;
      db.rpc("build_payroll", { p_start: start, p_end: end }).then(function (result) {
        if (result.error) return flash(errText(result.error));
        flash("Draft built.", true);
        load(start, end);
      });
    };
    if (gen === viewGen) load(range.start, range.end);
  }

  function renderAccounts() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>Account splits</h1><p class=\"muted\">Loading…</p></section>");
    db.from("investor_accounts").select("*, investor_splits(party, percent)").order("code").then(function (result) {
      if (gen !== viewGen) return;
      if (result.error) return flash("Account splits are not ready. Apply supabase/migrations/20261123_phase4_investors.sql. " + errText(result.error));
      var rows = result.data || [];
      var body = rows.map(function (row) {
        var parts = (row.investor_splits || []).map(function (item) { return item.party + " " + item.percent + "%"; }).join(", ");
        return "<tr><td>" + esc(row.code) + "</td><td>" + esc(row.label) + "</td><td>" + (row.company ? "Company" : "Split") + "</td><td>" + esc(parts) + "</td>" +
          "<td><button type=\"button\" class=\"btn secondary\" data-edit=\"" + row.id + "\">Edit</button></td></tr>";
      }).join("");
      shell("<section class=\"panel\"><h1>Account splits</h1><p class=\"muted\">MAL and AL are not used. Old codes A, J, AJ, NELSONANN, and Hadj map to ALVIN, JOLLI, AINA, NELSON, and HADJ. Investors sign in at <a href=\"/investor/\">/investor/</a> with staff role investor and a party name.</p>" +
        manualSection("accounts", "<form id=\"acct-form\" class=\"grid two\">" +
        "<div class=\"field\"><label>Code</label><input id=\"acct-code\" required></div>" +
        "<div class=\"field\"><label>Label</label><input id=\"acct-label\"></div>" +
        "<div class=\"field check\"><input id=\"acct-company\" type=\"checkbox\"><label for=\"acct-company\">100% company</label></div>" +
        "<div class=\"field\"><label>Splits</label><textarea id=\"acct-splits\" placeholder=\"ALVIN 45&#10;GW 12&#10;AINA 43\"></textarea></div>" +
        "<input id=\"acct-id\" type=\"hidden\">" +
        "<button class=\"btn\" type=\"submit\">Save splits</button></form>") +
        entryPopup("party-modal", "Investor parties", "One Gmail can have several parties, one per line. Example: ANN and ANN-AINA.",
        "<form id=\"party-form\" class=\"grid\"><div class=\"field\"><label>Investor Gmail</label><input id=\"party-email\" type=\"email\" required></div>" +
        "<div class=\"field\"><label>Parties</label><textarea id=\"party-list\" placeholder=\"ANN&#10;ANN-AINA\"></textarea></div>" +
        "<button class=\"btn\" type=\"submit\">Save parties</button></form>") +
        "</section>" +
        "<div class=\"table-card fb-table\"><table><thead><tr><th>Code</th><th>Label</th><th>Kind</th><th>Parties</th><th></th></tr></thead><tbody>" +
        (body || "<tr><td colspan=\"5\">No accounts yet.</td></tr>") + "</tbody></table></div>");
      document.getElementById("acct-form").onsubmit = function (event) {
        event.preventDefault();
        var splits = document.getElementById("acct-splits").value.split(/\n/).map(function (line) {
          var bits = line.trim().split(/\s+/);
          if (bits.length < 2) return null;
          return { party: bits.slice(0, -1).join(" "), percent: Number(bits[bits.length - 1]) };
        }).filter(Boolean);
        db.rpc("save_investor_account", {
          p_id: document.getElementById("acct-id").value || null,
          p_code: document.getElementById("acct-code").value.trim(),
          p_label: document.getElementById("acct-label").value.trim(),
          p_company: document.getElementById("acct-company").checked,
          p_splits: splits
        }).then(function (saved) {
          if (saved.error) return flash(errText(saved.error));
          flash("Splits saved.", true);
          renderAccounts();
        });
      };
      var partyForm = document.getElementById("party-form");
      if (partyForm) partyForm.onsubmit = function (event) {
        event.preventDefault();
        db.rpc("set_investor_parties", {
          p_email: document.getElementById("party-email").value.trim(),
          p_parties: document.getElementById("party-list").value
        }).then(function (saved) {
          if (saved.error) return flash(errText(saved.error));
          flash("Parties saved.", true);
        });
      };
      app.querySelectorAll("[data-edit]").forEach(function (button) {
        button.onclick = function () {
          var row = rows.filter(function (item) { return item.id === button.getAttribute("data-edit"); })[0];
          openManualSection("accounts");
          document.getElementById("acct-id").value = row.id;
          document.getElementById("acct-code").value = row.code;
          document.getElementById("acct-label").value = row.label;
          document.getElementById("acct-company").checked = !!row.company;
          document.getElementById("acct-splits").value = (row.investor_splits || []).map(function (item) {
            return item.party + " " + item.percent;
          }).join("\n");
        };
      });
    });
  }

  function renderCommission() {
    var gen = viewGen;
    var range = cutoffRange(manilaToday());
    shell("<section class=\"panel\"><h1>Commission</h1><p class=\"muted\">Loading…</p></section>");
    db.from("investor_accounts").select("id, code").order("code").then(function (result) {
      if (gen !== viewGen) return;
      if (result.error) return flash(errText(result.error));
      var options = (result.data || []).map(function (row) { return "<option value=\"" + row.id + "\">" + esc(row.code) + "</option>"; }).join("");
      shell("<section class=\"panel\"><h1>Commission</h1>" +
        "<p class=\"muted\">Gross = collections + catch-up + extra income + modem pullout fees. Amount left = gross − that account's operational expenses. A party's share is their percent of amount left, minus that party's personal expenses.</p>" +
        entryPopup("com-build-modal", "Build commission", "Build the commission draft for a cut-off.",
        "<form id=\"com-build\" class=\"grid two\">" +
        "<div class=\"field\"><label>From</label><input id=\"com-start\" type=\"date\" value=\"" + range.start + "\"></div>" +
        "<div class=\"field\"><label>To</label><input id=\"com-end\" type=\"date\" value=\"" + range.end + "\"></div>" +
        "<button class=\"btn\" type=\"submit\">Build draft</button></form>") +
        "<div id=\"com-out\"></div></section>" +
        manualSection("commission", "<form id=\"com-item\" class=\"grid two\">" +
        "<div class=\"field\"><label>Kind</label><select id=\"item-kind\"><option value=\"extra\">Extra income</option><option value=\"pahabol\">Catch-up</option><option value=\"operational\">Operational expense</option><option value=\"personal\">Personal expense</option></select></div>" +
        "<div class=\"field\"><label>Account</label><select id=\"item-account\">" + options + "</select></div>" +
        "<div class=\"field\"><label>Party</label><input id=\"item-party\" placeholder=\"Needed for personal\"></div>" +
        "<div class=\"field\"><label>Amount</label><input id=\"item-amount\" type=\"number\" min=\"0\" step=\"0.01\" required></div>" +
        "<div class=\"field\"><label>Date</label><input id=\"item-date\" type=\"date\" value=\"" + manilaToday() + "\"></div>" +
        "<div class=\"field\"><label>Note</label><input id=\"item-note\"></div>" +
        "<button class=\"btn\" type=\"submit\">Save</button></form>"));
      function show(start, end) {
        db.from("commission_runs").select("*").eq("cutoff_start", start).eq("cutoff_end", end).maybeSingle().then(function (runResult) {
          if (runResult.error) return flash(errText(runResult.error));
          var run = runResult.data;
          if (!run) {
            document.getElementById("com-out").innerHTML = "<p>No report for this cut-off yet.</p>";
            return;
          }
          var body = (run.snapshot || []).map(function (row) {
            var parties = (row.parties || []).map(function (item) {
              return esc(item.party) + " " + esc(item.percent) + "% → " + esc(money(item.share));
            }).join("<br>");
            return "<tr><td>" + esc(row.code) + "</td><td>" + esc(money(row.gross)) + "</td><td>" + esc(money(row.operational)) + "</td><td>" + esc(money(row.amount_left)) + "</td><td>" + parties + "</td></tr>";
          }).join("");
          document.getElementById("com-out").innerHTML = "<p>Status: " + esc(run.status) + "</p>" +
            "<div class=\"actions\">" + (run.status === "draft" ? "<button type=\"button\" class=\"btn\" id=\"com-lock\">Lock</button>" : "") +
            "<button type=\"button\" class=\"btn secondary\" id=\"com-pdf\">Export PDF</button></div>" +
            "<div class=\"table-card fb-table\"><table><thead><tr><th>Account</th><th>Gross</th><th>Operational</th><th>Amount left</th><th>Shares</th></tr></thead><tbody>" +
            (body || "<tr><td colspan=\"5\">No accounts.</td></tr>") + "</tbody></table></div>";
          var lock = document.getElementById("com-lock");
          if (lock) lock.onclick = function () {
            db.rpc("lock_commission", { p_run: run.id }).then(function (saved) {
              if (saved.error) return flash(errText(saved.error));
              show(start, end);
            });
          };
          document.getElementById("com-pdf").onclick = function () {
            loadScript("https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js").then(function () {
              var JsPDF = window.jspdf && window.jspdf.jsPDF;
              if (!JsPDF) return flash("Could not load the PDF library.");
              var doc = new JsPDF();
              var y = 16;
              doc.setFontSize(12);
              doc.text("FiberBro commission " + run.cutoff_start + " to " + run.cutoff_end, 14, y);
              (run.snapshot || []).forEach(function (row) {
                y += 8;
                if (y > 280) { doc.addPage(); y = 16; }
                doc.text(row.code + "  gross " + row.gross + "  left " + row.amount_left, 14, y);
                (row.parties || []).forEach(function (item) {
                  y += 6;
                  if (y > 280) { doc.addPage(); y = 16; }
                  doc.text("  " + item.party + " " + item.percent + "%  share " + item.share, 14, y);
                });
              });
              doc.save("commission-" + run.cutoff_start + ".pdf");
            });
          };
        });
      }
      document.getElementById("com-build").onsubmit = function (event) {
        event.preventDefault();
        var start = document.getElementById("com-start").value;
        var end = document.getElementById("com-end").value;
        db.rpc("build_commission", { p_start: start, p_end: end }).then(function (saved) {
          if (saved.error) return flash(errText(saved.error));
          flash("Draft built.", true);
          show(start, end);
        });
      };
      document.getElementById("com-item").onsubmit = function (event) {
        event.preventDefault();
        db.rpc("add_commission_item", {
          p_kind: document.getElementById("item-kind").value,
          p_account: document.getElementById("item-account").value,
          p_amount: Number(document.getElementById("item-amount").value),
          p_date: document.getElementById("item-date").value,
          p_note: document.getElementById("item-note").value.trim(),
          p_party: document.getElementById("item-party").value.trim(),
          p_customer: null
        }).then(function (saved) {
          if (saved.error) return flash(errText(saved.error));
          flash("Saved.", true);
        });
      };
      show(range.start, range.end);
    });
  }


  function renderInbox() {
    var gen = viewGen;
    var threads = [];
    var handled = {};
    var handledNote = "";
    shell("<section class=\"panel\"><h1>Unreplied Messenger</h1><p class=\"muted\">Loading…</p></section>");
    function stillOpen(row) {
      if (!row.thread_key) return true;
      var saved = handled[row.thread_key];
      if (!saved || !saved.last_message_at || !row.at) return true;
      var savedAt = new Date(saved.last_message_at).getTime();
      var messageAt = new Date(row.at).getTime();
      if (isNaN(savedAt) || isNaN(messageAt)) return true;
      return savedAt < messageAt;
    }
    function waitingLabel(at) {
      var then = new Date(at).getTime();
      if (!at || isNaN(then)) return "";
      var elapsed = Date.now() - then;
      if (elapsed < 0) elapsed = 0;
      var minutes = Math.floor(elapsed / 60000);
      var hours = Math.floor(minutes / 60);
      var days = Math.floor(hours / 24);
      if (days > 0) return "Waiting " + days + "d " + (hours % 24) + "h";
      if (hours > 0) return "Waiting " + hours + "h";
      return "Waiting " + minutes + "m";
    }
    function waitingLate(at) {
      var then = new Date(at).getTime();
      if (!at || isNaN(then)) return false;
      return Date.now() - then > 24 * 60 * 60 * 1000;
    }
    function draw(message) {
      if (gen !== viewGen) return;
      var rows = threads.filter(stillOpen);
      rows.sort(function (a, b) {
        var aAt = new Date(a.at || 0).getTime();
        var bAt = new Date(b.at || 0).getTime();
        if (isNaN(aAt)) aAt = Infinity;
        if (isNaN(bAt)) bAt = Infinity;
        return aAt - bAt;
      });
      var body = rows.map(function (row) {
        var direct = row.reply_url && String(row.reply_url).indexOf("http") === 0;
        var href = direct ? row.reply_url : row.link;
        var reply = href ? "<button type=\"button\" class=\"btn secondary\" data-reply=\"" + esc(href) + "\" data-direct=\"" + (direct ? "1" : "0") + "\" data-name=\"" + esc(row.name || "") + "\">Reply</button>" : "";
        var done = row.thread_key && row.at ? "<button type=\"button\" class=\"btn secondary\" data-done=\"" + esc(row.thread_key) + "\" data-at=\"" + esc(row.at) + "\">Done</button>" : "";
        var late = waitingLate(row.at);
        var wait = waitingLabel(row.at);
        var waitHtml = wait ? "<div" + (late ? " style=\"color:#ffd6d6;font-weight:700\"" : "") + ">" + esc(wait) + "</div>" : "";
        return "<tr" + (late ? " class=\"tone-row tone-absent\"" : "") + "><td>" + esc(row.name || "Facebook user") + "</td><td>" + esc(row.preview || "—") + "</td><td>" + esc(row.time || "") + waitHtml + "</td><td>" + reply + "</td><td>" + done + "</td></tr>";
      }).join("");
      inboxCount = rows.length;
      var countLine = rows.length + " unreplied conversations right now" + (loadingMore ? " so far" : "");
      var updatedLine = updatedAt ? "<p class=\"muted inbox-updated\">Updated " + esc(manilaClock(updatedAt)) + "</p>" : "";
      shell("<section class=\"panel\"><h1>Unreplied Messenger <span class=\"inbox-count\">" + rows.length + "</span></h1>" +
        "<p class=\"inbox-count-line\">" + esc(countLine) + "</p>" +
        updatedLine +
        "<p class=\"muted\">Newest message is from the customer. Automatic transfer notices are hidden. Refresh to check again. Reply opens the inbox and copies the name. This page does not send replies.</p>" +
        "<div class=\"actions\"><button type=\"button\" class=\"btn\" id=\"inbox-refresh\">Refresh</button></div>" +
        (handledNote ? "<p class=\"muted\">" + esc(handledNote) + "</p>" : "") +
        (loadingMore ? "<p class=\"muted\">Loading more conversations…</p>" : "") +
        (message ? "<p>" + esc(message) + "</p>" : "") +
        "<div class=\"table-card fb-table\"><table><thead><tr><th>Name</th><th>Last message</th><th>Time</th><th></th><th></th></tr></thead><tbody>" +
        (body || "<tr><td colspan=\"5\">No unreplied conversations.</td></tr>") + "</tbody></table></div></section>");
      document.getElementById("inbox-refresh").onclick = load;
      document.querySelectorAll("[data-reply]").forEach(function (button) {
        button.onclick = function () {
          var url = button.getAttribute("data-reply");
          var name = button.getAttribute("data-name") || "";
          window.open(url, "_blank", "noopener");
          if (button.getAttribute("data-direct") !== "1") copyInboxName(name);
        };
      });
      document.querySelectorAll("[data-done]").forEach(function (button) {
        button.onclick = function () {
          var key = button.getAttribute("data-done");
          var at = button.getAttribute("data-at");
          db.from("messenger_handled").upsert({
            thread_key: key,
            last_message_at: at,
            handled_by: sessionEmail || null
          }, { onConflict: "thread_key" }).then(function (saved) {
            if (saved.error) return draw(errText(saved.error));
            handled[key] = { thread_key: key, last_message_at: at };
            updatedAt = new Date();
            draw("");
          });
        };
      });
    }
    function copyInboxName(name) {
      var note = "Name copied. Paste it in the inbox search.";
      function fallback() {
        var area = document.createElement("textarea");
        area.value = name;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.left = "-9999px";
        document.body.appendChild(area);
        area.select();
        var copied = false;
        try { copied = document.execCommand("copy"); } catch (err) { copied = false; }
        area.remove();
        return copied;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(name).then(function () {
          flash(note, true);
        }).catch(function () {
          var copied = fallback();
          flash(copied ? note : "Could not copy the name.", copied);
        });
        return;
      }
      var copied = fallback();
      flash(copied ? note : "Could not copy the name.", copied);
    }
    var inboxTicket = 0;
    var loadingMore = false;
    var sawPage = false;
    var fetching = false;
    var updatedAt = null;
    function manilaClock(date) {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Manila",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }).format(date);
    }
    function noteHandled(saved) {
      if (saved.error) {
        handledNote = "Could not read which conversations were already handled. Showing the full list.";
        return;
      }
      handled = {};
      handledNote = "";
      (saved.data || []).forEach(function (row) { handled[row.thread_key] = row; });
    }
    function fetchPages(token) {
      var collected = [];
      function pull(cursor, left) {
        var path = "/api/messenger/unreplied" + (cursor ? "?page_cursor=" + encodeURIComponent(cursor) : "");
        return fetch(path, { headers: { Authorization: "Bearer " + token } }).then(function (response) {
          return response.json().catch(function () { return {}; }).then(function (payload) {
            if (!response.ok) throw new Error((payload && payload.error) || "Could not load conversations.");
            collected = collected.concat((payload && payload.threads) || []);
            var next = payload && payload.next_cursor;
            if (next && left > 1) return pull(next, left - 1);
            return collected;
          });
        });
      }
      return pull("", 3);
    }
    function reloadSilent() {
      if (fetching || gen !== viewGen || route().name !== "inbox") return;
      if (document.visibilityState !== "visible") return;
      fetching = true;
      var ticket = ++inboxTicket;
      db.auth.getSession().then(function (result) {
        var token = result && result.data && result.data.session && result.data.session.access_token;
        if (!token || ticket !== inboxTicket || gen !== viewGen) return;
        return Promise.all([
          fetchPages(token),
          db.from("messenger_handled").select("thread_key,last_message_at")
        ]).then(function (parts) {
          if (ticket !== inboxTicket || gen !== viewGen) return;
          threads = parts[0] || [];
          sawPage = true;
          loadingMore = false;
          noteHandled(parts[1]);
          updatedAt = new Date();
          draw("");
        });
      }).catch(function () {
        if (ticket !== inboxTicket || gen !== viewGen) return;
      }).then(function () {
        if (ticket === inboxTicket) fetching = false;
      });
    }
    function applyHandledChange(payload) {
      if (gen !== viewGen || !sawPage) return;
      var eventName = payload && (payload.eventType || payload.event) || "";
      var row = eventName === "DELETE" ? (payload.old || {}) : (payload.new || {});
      var key = row.thread_key;
      if (!key) {
        reloadSilent();
        return;
      }
      if (eventName === "DELETE") delete handled[key];
      else handled[key] = { thread_key: key, last_message_at: row.last_message_at };
      updatedAt = new Date();
      draw("");
    }
    function watchInbox() {
      if (inboxPoll) clearInterval(inboxPoll);
      if (inboxVis) document.removeEventListener("visibilitychange", inboxVis);
      if (inboxChannel) db.removeChannel(inboxChannel);
      var poll = setInterval(function () {
        if (gen !== viewGen || route().name !== "inbox") {
          clearInterval(poll);
          if (inboxPoll === poll) inboxPoll = null;
          return;
        }
        if (document.visibilityState !== "visible") return;
        reloadSilent();
      }, 60000);
      inboxPoll = poll;
      function onVisible() {
        if (gen !== viewGen || route().name !== "inbox") {
          document.removeEventListener("visibilitychange", onVisible);
          if (inboxVis === onVisible) inboxVis = null;
          return;
        }
        if (document.visibilityState === "visible") reloadSilent();
      }
      inboxVis = onVisible;
      document.addEventListener("visibilitychange", onVisible);
      inboxChannel = db.channel("inbox-handled-" + gen).on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messenger_handled" },
        applyHandledChange
      ).subscribe();
    }
    function load() {
      if (fetching) return;
      fetching = true;
      var ticket = ++inboxTicket;
      threads = [];
      handled = {};
      handledNote = "";
      loadingMore = false;
      sawPage = false;
      shell("<section class=\"panel\"><h1>Unreplied Messenger</h1><p class=\"muted\">Loading…</p></section>");
      db.auth.getSession().then(function (result) {
        var token = result && result.data && result.data.session && result.data.session.access_token;
        if (!token) return draw("Sign in required.");
        db.from("messenger_handled").select("thread_key,last_message_at").then(function (saved) {
          if (ticket !== inboxTicket || gen !== viewGen) return;
          noteHandled(saved);
          if (sawPage) draw("");
        });
        function pull(cursor, left) {
          var path = "/api/messenger/unreplied" + (cursor ? "?page_cursor=" + encodeURIComponent(cursor) : "");
          return fetch(path, { headers: { Authorization: "Bearer " + token } }).then(function (response) {
            return response.json().catch(function () { return {}; }).then(function (payload) {
              return { ok: response.ok, payload: payload };
            });
          }).then(function (loaded) {
            if (ticket !== inboxTicket || gen !== viewGen) return;
            if (!loaded.ok) {
              loadingMore = false;
              draw((loaded.payload && loaded.payload.error) || "Could not load conversations.");
              return;
            }
            threads = threads.concat((loaded.payload && loaded.payload.threads) || []);
            sawPage = true;
            var next = loaded.payload && loaded.payload.next_cursor;
            loadingMore = !!(next && left > 1);
            if (!loadingMore) updatedAt = new Date();
            draw("");
            if (!loadingMore) return;
            return pull(next, left - 1);
          });
        }
        loadingMore = true;
        return pull("", 3);
      }).catch(function (error) {
        if (ticket !== inboxTicket) return;
        loadingMore = false;
        draw(errText(error));
      }).then(function () {
        if (ticket === inboxTicket) fetching = false;
      });
    }
    watchInbox();
    load();
  }

  function renderForDisconnect() {
    var gen = viewGen;
    shell("<section class=\"panel\"><h1>For Disconnection</h1><p class=\"muted\">Loading…</p></section>");
    db.auth.getSession().then(function (result) {
      var token = result && result.data && result.data.session && result.data.session.access_token;
      if (!token) {
        shell("<section class=\"panel\"><h1>For Disconnection</h1><p>Sign in required.</p></section>");
        return;
      }
      return fetch("/api/admin/for-disconnection", { headers: { Authorization: "Bearer " + token } }).then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (payload) {
          return { ok: response.ok, payload: payload || {} };
        });
      }).then(function (loaded) {
        if (gen !== viewGen) return;
        if (!loaded.ok) {
          shell("<section class=\"panel\"><h1>For Disconnection</h1><p>" + esc(loaded.payload.error || "Could not load For Disconnection. Try Refresh.") + "</p></section>");
          return;
        }
        var rows = loaded.payload.rows || [];
        disconnectCount = rows.length;
        paintNav();
        function accountName(row) {
          return String(row.referral_account || "").trim();
        }
        function paint() {
          if (gen !== viewGen) return;
          var counts = {};
          rows.forEach(function (row) {
            var account = accountName(row);
            if (account) counts[account] = (counts[account] || 0) + 1;
          });
          var names = Object.keys(counts).sort(function (a, b) { return a.localeCompare(b, undefined, { sensitivity: "base" }); });
          var picked = "";
          names.forEach(function (name) {
            if (name.toLowerCase() === String(ui.disconnectAccount || "").toLowerCase()) picked = name;
          });
          ui.disconnectAccount = picked;
          var shown = rows.filter(function (row) {
            if (!picked) return true;
            return accountName(row).toLowerCase() === picked.toLowerCase();
          });
          var body = shown.map(function (row) {
            var promise = row.promise;
            var promiseText = "No";
            if (promise) {
              promiseText = "Yes · " + (promise.snippet || "") + " · " + (promise.date || "") + (promise.estimated ? " · estimated" : "");
            }
            var pay = "None";
            if (row.last_screenshot_at || row.last_receipt_at) {
              pay = "Screenshot " + (row.last_screenshot_at || "none") + " · Receipt " + (row.last_receipt_at || "none");
            }
            return "<tr><td><a href=\"#customer/" + esc(row.id) + "\">" + esc(row.name || "Unnamed") + "</a></td>" +
              "<td>" + esc(row.group || "") + (row.note ? "<div class=\"muted\">" + esc(row.note) + "</div>" : "") + "</td>" +
              "<td>" + esc(row.due || "") + "</td><td>" + esc(row.days_past_due) + "</td><td>" + esc(promiseText) + "</td>" +
              "<td>" + esc(row.last_customer_at || "No reply on record") + "</td><td>" + esc(pay) + "</td></tr>";
          }).join("");
          var note = loaded.payload.partial ? "<p class=\"muted\">Some older conversations could not be loaded. Try Refresh.</p>" : "";
          shell("<section class=\"panel\"><h1>For Disconnection <span class=\"inbox-count\">" + rows.length + "</span></h1>" +
            "<p class=\"muted\">Active customers 14 or more days past due, oldest due date first. Read only. This page does not disconnect anyone and does not send Messenger replies.</p>" +
            note +
            "<div class=\"account-cards\" id=\"account-cards\" role=\"group\" aria-label=\"Account\"></div>" +
            "<div class=\"actions\"><button type=\"button\" class=\"btn\" id=\"disconnect-refresh\">Refresh</button></div>" +
            "<div class=\"table-card fb-table\"><table><thead><tr><th>Name</th><th>Group</th><th>Due date</th><th>Days past due</th><th>Promise</th><th>Last customer message</th><th>Messenger payment</th></tr></thead><tbody>" +
            (body || "<tr><td colspan=\"7\">No customers in these groups.</td></tr>") + "</tbody></table></div></section>");
          var cards = document.getElementById("account-cards");
          if (cards) {
            appendAccountCard(cards, "All", rows.length, "", !picked, "data-account-filter");
            names.forEach(function (name) {
              appendAccountCard(cards, name, counts[name], name, name === picked, "data-account-filter");
            });
            cards.querySelectorAll("[data-account-filter]").forEach(function (button) {
              button.onclick = function () {
                ui.disconnectAccount = button.getAttribute("data-account-filter") || "";
                paint();
              };
            });
          }
          var refresh = document.getElementById("disconnect-refresh");
          if (refresh) refresh.onclick = function () { renderForDisconnect(); };
        }
        paint();
      });
    }).catch(function (error) {
      if (gen !== viewGen) return;
      shell("<section class=\"panel\"><h1>For Disconnection</h1><p>" + esc(errText(error)) + "</p></section>");
    });
  }

  function renderUnpaid() {
    var gen = viewGen;
    var threads = [];
    var done = {};
    var doneNote = "";
    var pageNote = "";
    var loadingMore = false;
    var fetching = false;
    var ticket = 0;
    var updatedAt = null;
    var accessToken = "";
    shell("<section class=\"panel\"><h1>Unprocessed Payments</h1><p class=\"muted\">Loading…</p></section>");
    function manilaClock(date) {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Manila",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }).format(date);
    }
    function waitingLabel(at) {
      var then = new Date(at).getTime();
      if (!at || isNaN(then)) return "";
      var elapsed = Date.now() - then;
      if (elapsed < 0) elapsed = 0;
      var minutes = Math.floor(elapsed / 60000);
      var hours = Math.floor(minutes / 60);
      var days = Math.floor(hours / 24);
      if (days > 0) return "Waiting " + days + "d " + (hours % 24) + "h";
      if (hours > 0) return "Waiting " + hours + "h";
      return "Waiting " + minutes + "m";
    }
    function waitingLate(at) {
      var then = new Date(at).getTime();
      if (!at || isNaN(then)) return false;
      return Date.now() - then > 24 * 60 * 60 * 1000;
    }
    function stillOpen(row) {
      if (!row.thread_key || !row.message_id) return true;
      return !done[row.thread_key + "\n" + row.message_id];
    }
    function copyReplyName(name) {
      var note = "Name copied. Paste it in the inbox search.";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(name).then(function () { flash(note, true); }, function () { flash("Could not copy the name."); });
        return;
      }
      flash("Could not copy the name.");
    }
    function showShots() {
      if (!accessToken) return;
      app.querySelectorAll("[data-shot]").forEach(function (img) {
        var src = img.getAttribute("data-shot");
        if (!src || img.getAttribute("data-loaded") === "1") return;
        img.setAttribute("data-loaded", "1");
        fetch("/api/messenger/attachment?src=" + encodeURIComponent(src), {
          headers: { Authorization: "Bearer " + accessToken }
        }).then(function (response) {
          if (!response.ok) throw new Error("no");
          return response.blob();
        }).then(function (blob) {
          if (gen !== viewGen) return;
          img.src = URL.createObjectURL(blob);
        }).catch(function () {
          img.alt = "Photo not available";
        });
      });
    }
    function draw(message) {
      if (gen !== viewGen) return;
      var rows = threads.filter(stillOpen);
      rows.sort(function (a, b) { return String(a.at || "").localeCompare(String(b.at || "")); });
      unpaidCount = rows.length;
      var body = rows.map(function (row) {
        var direct = row.reply_url && String(row.reply_url).indexOf("http") === 0;
        var href = direct ? row.reply_url : row.link;
        var reply = href ? "<button type=\"button\" class=\"btn secondary\" data-reply=\"" + esc(href) + "\" data-direct=\"" + (direct ? "1" : "0") + "\" data-name=\"" + esc(row.name || "") + "\">Reply</button>" : "";
        var doneBtn = row.thread_key && row.message_id ? "<button type=\"button\" class=\"btn secondary\" data-pay-done=\"" + esc(row.thread_key) + "\" data-message=\"" + esc(row.message_id) + "\">Done</button>" : "";
        var late = waitingLate(row.at);
        var wait = waitingLabel(row.at);
        var waitHtml = wait ? "<div" + (late ? " style=\"color:#ffd6d6;font-weight:700\"" : "") + ">" + esc(wait) + "</div>" : "";
        var shot = row.image_url ? "<img class=\"unpaid-shot\" alt=\"Payment screenshot\" data-shot=\"" + esc(row.image_url) + "\">" : "<span class=\"muted\">No image</span>";
        return "<tr" + (late ? " class=\"tone-row tone-absent\"" : "") + "><td>" + esc(row.name || "Facebook user") + "</td><td>" + shot + "</td><td>" + esc(row.preview || "") + "</td><td>" + esc(row.time || "") + waitHtml + "</td><td>" + reply + "</td><td>" + doneBtn + "</td></tr>";
      }).join("");
      var countLine = rows.length + " unprocessed payments right now" + (loadingMore ? " so far" : "");
      var updatedLine = updatedAt ? "<p class=\"muted inbox-updated\">Updated " + esc(manilaClock(updatedAt)) + "</p>" : "";
      shell("<section class=\"panel\"><h1>Unprocessed Payments <span class=\"inbox-count\">" + rows.length + "</span></h1>" +
        "<p class=\"inbox-count-line\">" + esc(countLine) + "</p>" +
        updatedLine +
        "<p class=\"muted\">A customer payment screenshot with no receipt after it. Philippine Time. Reply opens the inbox and copies the name. This page does not send Messenger replies.</p>" +
        "<div class=\"actions\"><button type=\"button\" class=\"btn\" id=\"unpaid-refresh\">Refresh</button></div>" +
        (doneNote ? "<p class=\"muted\">" + esc(doneNote) + "</p>" : "") +
        (pageNote ? "<p class=\"muted\">" + esc(pageNote) + "</p>" : "") +
        (loadingMore ? "<p class=\"muted\">Loading more conversations…</p>" : "") +
        (message ? "<p>" + esc(message) + "</p>" : "") +
        "<div class=\"table-card fb-table\"><table><thead><tr><th>Name</th><th>Screenshot</th><th>Last message</th><th>Time</th><th></th><th></th></tr></thead><tbody>" +
        (body || "<tr><td colspan=\"6\">No unprocessed payments.</td></tr>") + "</tbody></table></div></section>");
      document.getElementById("unpaid-refresh").onclick = function () { load(false); };
      app.querySelectorAll("[data-reply]").forEach(function (button) {
        button.onclick = function () {
          var url = button.getAttribute("data-reply");
          var name = button.getAttribute("data-name") || "";
          window.open(url, "_blank", "noopener");
          if (button.getAttribute("data-direct") !== "1") copyReplyName(name);
        };
      });
      app.querySelectorAll("[data-pay-done]").forEach(function (button) {
        button.onclick = function () { markDone(button.getAttribute("data-pay-done"), button.getAttribute("data-message")); };
      });
      showShots();
    }
    function markDone(key, messageId) {
      if (!key || !messageId) return;
      if (!window.confirm("Mark this payment as done? It will leave the unprocessed list.")) return;
      db.from("messenger_payment_done").insert({
        thread_key: key,
        message_id: messageId,
        done_by: sessionEmail || null
      }).then(function (result) {
        if (gen !== viewGen) return;
        if (result.error) return flash(errText(result.error));
        done[key + "\n" + messageId] = true;
        updatedAt = new Date();
        flash("Marked done.", true);
        draw("");
      });
    }
    function noteDone(saved) {
      if (!saved || saved.error) {
        doneNote = "Done marks could not be read. Apply the messenger payment done migration.";
        return;
      }
      doneNote = "";
      (saved.data || []).forEach(function (row) {
        if (row.thread_key && row.message_id) done[row.thread_key + "\n" + row.message_id] = true;
      });
    }
    function load(silent) {
      if (fetching) return;
      fetching = true;
      var currentTicket = ++ticket;
      if (!silent) {
        threads = [];
        done = {};
        doneNote = "";
        pageNote = "";
        loadingMore = true;
        shell("<section class=\"panel\"><h1>Unprocessed Payments</h1><p class=\"muted\">Loading…</p></section>");
      }
      db.auth.getSession().then(function (result) {
        var token = result && result.data && result.data.session && result.data.session.access_token;
        if (!token) return draw("Sign in required.");
        accessToken = token;
        db.from("messenger_payment_done").select("thread_key, message_id").then(function (saved) {
          if (currentTicket !== ticket || gen !== viewGen) return;
          noteDone(saved);
          if (threads.length) draw("");
        });
        function pull(cursor) {
          var path = "/api/messenger/unprocessed-payments" + (cursor ? "?page_cursor=" + encodeURIComponent(cursor) : "");
          return fetch(path, { headers: { Authorization: "Bearer " + token } }).then(function (response) {
            return response.json().catch(function () { return {}; }).then(function (payload) {
              return { ok: response.ok, payload: payload };
            });
          }).then(function (loaded) {
            if (currentTicket !== ticket || gen !== viewGen) return;
            if (loaded.payload && loaded.payload.partial) {
              loadingMore = false;
              pageNote = "Some older conversations could not be loaded. Try Refresh.";
              updatedAt = new Date();
              draw("");
              return;
            }
            if (!loaded.ok) {
              loadingMore = false;
              if (threads.length) {
                pageNote = "Some older conversations could not be loaded. Try Refresh.";
                updatedAt = new Date();
                draw("");
                return;
              }
              draw("Could not load conversations. Try Refresh.");
              return;
            }
            var batch = (loaded.payload && loaded.payload.threads) || [];
            var seen = {};
            threads.forEach(function (row) { seen[row.thread_key + "\n" + row.message_id] = true; });
            batch.forEach(function (row) {
              var id = row.thread_key + "\n" + row.message_id;
              if (!seen[id]) threads.push(row);
            });
            if (loaded.payload && loaded.payload.done_ready === false) doneNote = "Done marks could not be read. Apply the messenger payment done migration.";
            var next = loaded.payload && loaded.payload.next_cursor;
            loadingMore = !!next;
            if (!loadingMore) updatedAt = new Date();
            draw("");
            if (next) return pull(next);
          });
        }
        return pull(silent ? "" : "");
      }).catch(function (error) {
        if (currentTicket !== ticket || gen !== viewGen) return;
        loadingMore = false;
        draw(errText(error));
      }).then(function () {
        if (currentTicket === ticket) fetching = false;
      });
    }
    function reloadSilent() {
      if (fetching || gen !== viewGen || route().name !== "unprocessed") return;
      if (document.visibilityState !== "visible") return;
      threads = [];
      load(true);
    }
    function watchUnpaid() {
      if (unpaidPoll) clearInterval(unpaidPoll);
      if (unpaidVis) document.removeEventListener("visibilitychange", unpaidVis);
      if (unpaidChannel) db.removeChannel(unpaidChannel);
      var poll = setInterval(function () {
        if (gen !== viewGen || route().name !== "unprocessed") {
          clearInterval(poll);
          if (unpaidPoll === poll) unpaidPoll = null;
          return;
        }
        if (document.visibilityState !== "visible") return;
        reloadSilent();
      }, 60000);
      unpaidPoll = poll;
      function onVisible() {
        if (gen !== viewGen || route().name !== "unprocessed") {
          document.removeEventListener("visibilitychange", onVisible);
          if (unpaidVis === onVisible) unpaidVis = null;
          return;
        }
        if (document.visibilityState === "visible") reloadSilent();
      }
      unpaidVis = onVisible;
      document.addEventListener("visibilitychange", onVisible);
      unpaidChannel = db.channel("unpaid-done-" + gen).on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messenger_payment_done" },
        function (payload) {
          if (gen !== viewGen) return;
          var eventName = payload && (payload.eventType || payload.event) || "";
          var row = eventName === "DELETE" ? (payload.old || {}) : (payload.new || {});
          if (row.thread_key && row.message_id) {
            if (eventName === "DELETE") delete done[row.thread_key + "\n" + row.message_id];
            else done[row.thread_key + "\n" + row.message_id] = true;
            updatedAt = new Date();
            draw("");
            return;
          }
          reloadSilent();
        }
      ).subscribe();
    }
    watchUnpaid();
    load(false);
  }

  function stopUnpaidLive() {
    if (unpaidPoll) { clearInterval(unpaidPoll); unpaidPoll = null; }
    if (unpaidVis) { document.removeEventListener("visibilitychange", unpaidVis); unpaidVis = null; }
    if (unpaidChannel) { db.removeChannel(unpaidChannel); unpaidChannel = null; }
  }

  function queueWaitingLabel(at) {
    var then = new Date(at).getTime();
    if (!at || isNaN(then)) return "";
    var elapsed = Date.now() - then;
    if (elapsed < 0) elapsed = 0;
    var minutes = Math.floor(elapsed / 60000);
    var hours = Math.floor(minutes / 60);
    var days = Math.floor(hours / 24);
    if (days > 0) return "Waiting " + days + "d " + (hours % 24) + "h";
    if (hours > 0) return "Waiting " + hours + "h";
    return "Waiting " + minutes + "m";
  }

  function queueWaitingLate(at) {
    var then = new Date(at).getTime();
    if (!at || isNaN(then)) return false;
    return Date.now() - then > 24 * 60 * 60 * 1000;
  }

  function queueManilaClock(date) {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Manila",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false
    }).format(date);
  }

  function queueManilaWhen(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit"
    }).format(date);
  }

  function oldestQueue(rows) {
    var oldest = null;
    (rows || []).forEach(function (row) {
      if (!row.at) return;
      if (!oldest || String(row.at) < String(oldest.at)) oldest = row;
    });
    if (!oldest) return "None waiting";
    var when = oldest.time || queueManilaWhen(oldest.at);
    var wait = queueWaitingLabel(oldest.at);
    return when + (wait ? " · " + wait : "") + " · " + queueManilaClock(new Date(oldest.at));
  }

  function stopDashLive() {
    if (dashPoll) { clearInterval(dashPoll); dashPoll = null; }
    if (dashVis) { document.removeEventListener("visibilitychange", dashVis); dashVis = null; }
    if (dashPayChannel && db) { db.removeChannel(dashPayChannel); dashPayChannel = null; }
    if (dashInboxChannel && db) { db.removeChannel(dashInboxChannel); dashInboxChannel = null; }
  }

  function startDashLive(gen) {
    stopDashLive();
    var payBox = document.getElementById("dash-unprocessed");
    var inboxBox = document.getElementById("dash-inbox");
    if (!payBox || !inboxBox || !db) return;
    function paintQueue(id, title, lines, href, linkText) {
      if (gen !== viewGen) return;
      var box = document.getElementById(id);
      if (!box) return;
      box.replaceChildren();
      var heading = document.createElement("h3");
      heading.textContent = title;
      box.appendChild(heading);
      lines.forEach(function (line) {
        var p = document.createElement("p");
        p.className = line.strong ? "stat-value" : "muted";
        p.textContent = line.text;
        box.appendChild(p);
      });
      var actions = document.createElement("p");
      var link = document.createElement("a");
      link.className = "btn secondary";
      link.href = href;
      link.textContent = linkText;
      actions.appendChild(link);
      box.appendChild(actions);
    }
    function sessionToken() {
      return db.auth.getSession().then(function (result) {
        return result && result.data && result.data.session && result.data.session.access_token || "";
      });
    }
    function queueFetch(path, token) {
      var controller = typeof AbortController === "function" ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (controller) controller.abort();
      }, 10000);
      return fetch(path, {
        headers: { Authorization: "Bearer " + token },
        signal: controller ? controller.signal : undefined
      }).then(function (response) {
        clearTimeout(timer);
        return response;
      }).catch(function (error) {
        clearTimeout(timer);
        throw error;
      });
    }
    function queueFallback(id, title, href, linkText) {
      paintQueue(id, title, [{ text: "Could not load right now." }], href, linkText);
    }
    function withQueueTimeout(work, id, title, href, linkText) {
      var done = false;
      var timer = setTimeout(function () {
        if (done || gen !== viewGen) return;
        done = true;
        queueFallback(id, title, href, linkText);
      }, 10000);
      return Promise.resolve(work).then(function (value) {
        if (!done) {
          done = true;
          clearTimeout(timer);
        }
        return value;
      }).catch(function () {
        if (!done) {
          done = true;
          clearTimeout(timer);
        }
        if (gen !== viewGen) return;
        queueFallback(id, title, href, linkText);
      });
    }
    function loadPay() {
      return withQueueTimeout(sessionToken().then(function (token) {
        if (gen !== viewGen) return;
        if (!token) {
          queueFallback("dash-unprocessed", "Unprocessed Payments", "#unprocessed", "Open Unprocessed Payments");
          return;
        }
        var threads = [];
        var partial = false;
        function pull(cursor) {
          var path = "/api/messenger/unprocessed-payments" + (cursor ? "?page_cursor=" + encodeURIComponent(cursor) : "");
          return queueFetch(path, token).then(function (response) {
            return response.json().catch(function () { return {}; }).then(function (payload) {
              return { ok: response.ok, payload: payload || {} };
            });
          }).then(function (loaded) {
            if (gen !== viewGen) return;
            if (loaded.payload && loaded.payload.partial) { partial = true; return; }
            if (!loaded.ok) {
              if (threads.length) partial = true;
              else partial = true;
              return;
            }
            threads = threads.concat(loaded.payload.threads || []);
            if (loaded.payload.next_cursor) return pull(loaded.payload.next_cursor);
          });
        }
        return pull("").then(function () {
          if (gen !== viewGen) return;
          return db.from("messenger_payment_done").select("thread_key, message_id").then(function (saved) {
            if (gen !== viewGen) return;
            var done = {};
            if (!saved.error) (saved.data || []).forEach(function (row) {
              if (row.thread_key && row.message_id) done[row.thread_key + "\n" + row.message_id] = true;
            });
            var open = threads.filter(function (row) {
              if (!row.thread_key || !row.message_id) return true;
              return !done[row.thread_key + "\n" + row.message_id];
            });
            var late = open.filter(function (row) { return queueWaitingLate(row.at); }).length;
            unpaidCount = open.length;
            paintNav();
            var lines = [
              { text: String(open.length), strong: true },
              { text: late + " waiting more than a day" },
              { text: "Oldest: " + oldestQueue(open) }
            ];
            if (partial) lines.push({ text: "Some conversations could not be loaded." });
            paintQueue("dash-unprocessed", "Unprocessed Payments", lines, "#unprocessed", "Open Unprocessed Payments");
          });
        });
      }), "dash-unprocessed", "Unprocessed Payments", "#unprocessed", "Open Unprocessed Payments");
    }
    function loadInbox() {
      return withQueueTimeout(sessionToken().then(function (token) {
        if (gen !== viewGen) return;
        if (!token) {
          queueFallback("dash-inbox", "Unreplied Messenger", "#inbox", "Open Unreplied Messenger");
          return;
        }
        var threads = [];
        var partial = false;
        function pull(cursor, left) {
          var path = "/api/messenger/unreplied" + (cursor ? "?page_cursor=" + encodeURIComponent(cursor) : "");
          return queueFetch(path, token).then(function (response) {
            return response.json().catch(function () { return {}; }).then(function (payload) {
              return { ok: response.ok, payload: payload || {} };
            });
          }).then(function (loaded) {
            if (gen !== viewGen) return;
            if (!loaded.ok) { partial = true; return; }
            threads = threads.concat(loaded.payload.threads || []);
            var next = loaded.payload.next_cursor;
            if (next && left > 1) return pull(next, left - 1);
          });
        }
        return pull("", 3).then(function () {
          if (gen !== viewGen) return;
          return db.from("messenger_handled").select("thread_key, last_message_at").then(function (saved) {
            if (gen !== viewGen) return;
            var handled = {};
            if (!saved.error) (saved.data || []).forEach(function (row) { handled[row.thread_key] = row; });
            var open = threads.filter(function (row) {
              if (!row.thread_key) return true;
              var mark = handled[row.thread_key];
              if (!mark || !mark.last_message_at || !row.at) return true;
              var savedAt = new Date(mark.last_message_at).getTime();
              var messageAt = new Date(row.at).getTime();
              if (isNaN(savedAt) || isNaN(messageAt)) return true;
              return savedAt < messageAt;
            });
            inboxCount = open.length;
            paintNav();
            var lines = [
              { text: String(open.length), strong: true },
              { text: "Oldest: " + oldestQueue(open) }
            ];
            if (partial) lines.push({ text: "Some conversations could not be loaded." });
            paintQueue("dash-inbox", "Unreplied Messenger", lines, "#inbox", "Open Unreplied Messenger");
          });
        });
      }), "dash-inbox", "Unreplied Messenger", "#inbox", "Open Unreplied Messenger");
    }
    function refreshAll() {
      if (gen !== viewGen || route().name !== "dashboard") return;
      if (document.visibilityState && document.visibilityState !== "visible") return;
      loadPay();
      loadInbox();
    }
    loadPay();
    loadInbox();
    dashPoll = setInterval(refreshAll, 60000);
    dashVis = function () {
      if (gen !== viewGen || route().name !== "dashboard") {
        document.removeEventListener("visibilitychange", dashVis);
        dashVis = null;
        return;
      }
      if (document.visibilityState === "visible") refreshAll();
    };
    document.addEventListener("visibilitychange", dashVis);
    dashPayChannel = db.channel("dash-pay-" + gen).on("postgres_changes", { event: "*", schema: "public", table: "messenger_payment_done" }, function () { loadPay(); }).subscribe();
    dashInboxChannel = db.channel("dash-inbox-" + gen).on("postgres_changes", { event: "*", schema: "public", table: "messenger_handled" }, function () { loadInbox(); }).subscribe();
  }

  function stopInboxLive() {
    if (inboxPoll) { clearInterval(inboxPoll); inboxPoll = null; }
    if (inboxVis) { document.removeEventListener("visibilitychange", inboxVis); inboxVis = null; }
    if (inboxChannel) { db.removeChannel(inboxChannel); inboxChannel = null; }
  }

  function render() {
    viewGen += 1;
    stopInboxLive();
    stopUnpaidLive();
    stopDashLive();
    if (dispatchTimer) { clearInterval(dispatchTimer); dispatchTimer = null; }
    var current = route();
    if (current.name !== "billing") billingPreset = null;
    if (current.name !== "billing" && current.name !== "payments") focusAfter = "";
    var needed = NAV_PERM[current.name];
    if (viewPerms && needed && viewPerms.indexOf(needed) === -1) {
      shell("<section class=\"panel\"><h1>Not allowed</h1><p>Your role cannot view this page.</p></section>");
      return;
    }
    var needsRoster = routeNeedsRoster(current.name);
    var needsCore = routeNeedsCore(current.name);
    if ((needsRoster && !state.rosterReady) || (needsCore && !state.coreReady)) {
      var waitGen = viewGen;
      shell("<section class=\"panel\"><h1>" + esc(PAGE_TITLES[current.name] || "Dashboard") + "</h1><p class=\"muted\">Loading…</p></section>");
      var jobs = [];
      if (needsCore && !state.coreReady) jobs.push(loadCore());
      if (needsRoster && !state.rosterReady) jobs.push(loadRoster());
      Promise.all(jobs).then(function () {
        if (waitGen !== viewGen) return;
        render();
      }).catch(function (error) {
        if (waitGen !== viewGen) return;
        showLoadError(PAGE_TITLES[current.name] || "Dashboard", error, render);
      });
      return;
    }
    if (current.name === "customer" && current.id === "new") {
      renderCustomer({ stage: "inquiry", source: "admin", for_disconnection: false }, true);
      return;
    }
    if (current.name === "customer" && current.id) {
      loadCustomer(current.id);
      return;
    }
    if (current.name === "investors") return renderPeople("investors");
    if (current.name === "accounts") return renderAccounts();
    if (current.name === "commission") return renderCommission();
    if (current.name === "technicians") return renderPeople("technicians");
    if (current.name === "tickets") return renderTickets();
    if (current.name === "admins") return renderAdmins();
    if (current.name === "billing") {
      if (current.id === "proofs" || current.id === "history") {
        rememberBillingTab("bills");
        location.hash = "billing";
        return;
      }
      if (BILLING_TABS[current.id]) rememberBillingTab(current.id);
      else {
        var storedTab = "";
        try { storedTab = sessionStorage.getItem("fiberbro-billing-tab") || ""; } catch (err) { storedTab = ""; }
        rememberBillingTab(storedTab || billingTab);
      }
      return renderBilling();
    }
    if (current.name === "reminders") return renderReminders();
    if (current.name === "receipts") return renderReceipts();
    if (current.name === "finance") return renderFinance();
    if (current.name === "gcash") return renderGcash();
    if (current.name === "logbook") return renderLogbook();
    if (current.name === "payments") return renderPayments();
    if (current.name === "verify") return renderPaymentVerification();
    if (current.name === "map") return renderMap();
    if (current.name === "repairs") return renderRepairs();
    if (current.name === "ops") return renderOps();
    if (current.name === "inbox") return renderInbox();
    if (current.name === "unprocessed") return renderUnpaid();
    if (current.name === "masterlist") {
      masterPayMap = null;
      return renderMasterlist("customers");
    }
    if (current.name === "disconnected") {
      masterPayMap = null;
      return renderMasterlist("disconnected");
    }
    if (current.name === "for-disconnect") return renderForDisconnect();
    if (current.name === "staff") return renderStaff();
    if (current.name === "modems") return renderModems();
    if (current.name === "employees") return renderEmployees();
    if (current.name === "dtr") return renderDtr();
    if (current.name === "adjustments") return renderAdjustments();
    if (current.name === "payroll") return renderPayroll();
    if (current.name === "settings") return renderSettings();
    if (current.name === "roles") return renderRoles();
    if (current.name === "audit") return renderAudit();
    if (current.name === "inventory") return renderInventory();
    if (current.name === "dispatch") return renderDispatch();
    if (current.name === "exec") return renderExec();
    if (current.name === "customers") return renderCustomers();
    return renderDashboard();
  }

  var bootedFor = "";
  var selfEmployee = null;
  function renderMyPay() {
    setChrome("guest");
    if (pageTitle) pageTitle.textContent = "My pay";
    var person = selfEmployee || {};
    Promise.all([
      allRows(function (from, to) {
        return db.from("attendance_punches").select("work_date, punch_type, punched_at, source").eq("employee_id", person.id).order("work_date", { ascending: false }).order("punched_at", { ascending: false }).order("id", { ascending: false }).range(from, to);
      }),
      allRows(function (from, to) {
        return db.from("attendance_days").select("work_date, half_day, rest_day_work, ot_hours, ot_status").eq("employee_id", person.id).order("work_date", { ascending: false }).range(from, to);
      }),
      db.from("payslips").select("net_pay, earnings, late_penalty, days_present, half_days, run_id, payroll_runs(cutoff_start, cutoff_end, status)").eq("employee_id", person.id)
    ]).then(function (parts) {
      var punches = parts[0].error ? [] : (parts[0].data || []);
      var days = parts[1].error ? [] : (parts[1].data || []);
      var slips = parts[2].error ? [] : (parts[2].data || []);
      clearPortaledModals();
      app.innerHTML = "<section class=\"panel\"><h1>" + esc(person.name || "My pay") + "</h1><p class=\"muted\">Your DTR and payslips only.</p></section>" +
        "<section class=\"panel\"><h2>DTR</h2>" + punches.map(function (row) {
          return "<p>" + esc(row.work_date) + " · " + esc(row.punch_type) + " · " + esc(manilaTime(row.punched_at)) + "</p>";
        }).join("") + (punches.length ? "" : "<p>No punches yet.</p>") +
        days.filter(function (row) { return row.rest_day_work; }).map(function (row) {
          return "<p class=\"muted\">Rest day work " + esc(row.work_date) + " — for admin review.</p>";
        }).join("") + "</section>" +
        "<section class=\"panel\"><h2>Payslips</h2>" + slips.map(function (row) {
          var run = row.payroll_runs || {};
          return "<p>" + esc(run.cutoff_start || "") + " to " + esc(run.cutoff_end || "") + " · " + esc(run.status || "") + " · net " + esc(money(row.net_pay)) + "</p>";
        }).join("") + (slips.length ? "" : "<p>No payslip yet.</p>") + "</section>";
    });
  }
  function boot(email) {
    sessionEmail = email || "";
    if (!sessionEmail || bootedFor === sessionEmail.toLowerCase()) return;
    bootedFor = sessionEmail.toLowerCase();
    if (who) who.replaceChildren();
    allowlisted = false;
    Promise.all([
      db.from("admins").select("email").eq("email", sessionEmail.toLowerCase()).maybeSingle(),
      db.rpc("my_view_perms")
    ]).then(function (parts) {
      var result = parts[0] || {};
      var perms = parts[1] || {};
      if (result.error) {
        setChrome("guest");
        if (pageTitle) pageTitle.textContent = "FiberBro";
        clearPortaledModals();
        app.innerHTML = "<section class=\"panel\"><h1>Could not open the admin list</h1><p>" + esc(errText(result.error)) + "</p><p class=\"muted\">Run supabase/schema.sql in the Supabase SQL editor, then reload.</p><p><button type=\"button\" class=\"btn\" id=\"boot-retry\">Retry</button></p></section>";
        var retry = document.getElementById("boot-retry");
        if (retry) retry.onclick = function () {
          bootedFor = "";
          boot(sessionEmail);
        };
        return;
      }
      if (!result.data) {
        var list = (!perms.error && Array.isArray(perms.data)) ? perms.data : [];
        if (list.length) {
          viewPerms = list;
          loadCore();
          loadRoster();
          render();
          return;
        }
        db.from("employees").select("id, name").limit(1).then(function (mine) {
          if (mine.data && mine.data[0]) {
            selfEmployee = mine.data[0];
            renderMyPay();
            return;
          }
          renderDenied();
        }).catch(function (error) {
          setChrome("guest");
          app.innerHTML = "<section class=\"panel\"><h1>Could not open FiberBro</h1><p>" + esc(errText(error)) + "</p><p><button type=\"button\" class=\"btn\" id=\"boot-retry\">Retry</button></p></section>";
          var retry = document.getElementById("boot-retry");
          if (retry) retry.onclick = function () {
            bootedFor = "";
            boot(sessionEmail);
          };
        });
        return;
      }
      allowlisted = true;
      if (!perms.error && Array.isArray(perms.data)) viewPerms = perms.data;
      loadCore();
      loadRoster();
      render();
    }).catch(function (error) {
      setChrome("guest");
      if (pageTitle) pageTitle.textContent = "FiberBro";
      clearPortaledModals();
      app.innerHTML = "<section class=\"panel\"><h1>Could not open FiberBro</h1><p>" + esc(errText(error)) + "</p><p><button type=\"button\" class=\"btn\" id=\"boot-retry\">Retry</button></p></section>";
      var retry = document.getElementById("boot-retry");
      if (retry) retry.onclick = function () {
        bootedFor = "";
        boot(sessionEmail);
      };
    });
  }

  window.addEventListener("hashchange", function () {
    setNavOpen(false);
    if (selfEmployee) return renderMyPay();
    if (sessionEmail) render();
  });

  var status = document.getElementById("config-status");
  if (!cfg || typeof cfg.isConfigured !== "function" || !cfg.isConfigured()) {
    if (status) status.textContent = "The page script loaded and confirmed the database settings are still placeholders.";
    var h = document.querySelector("#unconfigured h1"); if (h) h.textContent = "Admin portal not configured yet";
    var boot = document.getElementById("unconfigured"); if (boot) boot.classList.add("is-failed");
    return;
  }

  loadLib().then(function (mod) {
    db = mod.createClient(cfg.url, cfg.anonKey, {
      auth: { detectSessionInUrl: true, persistSession: true, lock: function (name, acquireTimeout, fn) { return fn(); } }
    });
    db.auth.onAuthStateChange(function (event, session) {
      if (event === "SIGNED_OUT") {
        bootedFor = "";
        sessionEmail = "";
        sessionName = "";
        allowlisted = false;
        renderSignedOut();
        return;
      }
      if (session && session.user) {
        rememberUser(session.user);
        var bootEmail = session.user.email || "";
        setTimeout(function () { boot(bootEmail); }, 0);
      }
    });
    return db.auth.getSession();
  }).then(function (result) {
    if (!result || result.error) {
      setChrome("guest");
      if (pageTitle) pageTitle.textContent = "FiberBro";
      clearPortaledModals();
      app.innerHTML = "<section class=\"panel\"><h1>Could not reach Supabase</h1><p>" + esc(errText(result && result.error)) + "</p></section>";
      return;
    }
    var session = result.data.session;
    if (!session) return renderSignedOut();
    rememberUser(session.user);
    boot(session.user.email || "");
  }).catch(function (error) {
    setChrome("guest");
    if (pageTitle) pageTitle.textContent = "FiberBro";
    clearPortaledModals();
    app.innerHTML = "<section class=\"panel\"><h1>Could not load the admin portal</h1><p>" + esc(errText(error)) + "</p></section>";
  });
})();
