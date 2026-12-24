var MAX_MESSAGE = 500;

var PLANS = [
  { name: "Basic", speed: "75-150 Mbps", price: "₱1,000/month" },
  { name: "Plus", speed: "150-200 Mbps", price: "₱1,200/month" },
  { name: "Max", speed: "200-300 Mbps", price: "₱1,400/month" }
];

function cleanMessage(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function validateInput(body) {
  var message = cleanMessage(body && body.message);
  var mode = body && body.mode === "portal" ? "portal" : "public";
  if (!message) return { ok: false, error: "Enter a question." };
  if (message.length > MAX_MESSAGE) return { ok: false, error: "Please shorten the question." };
  return { ok: true, message: message, mode: mode, portalToken: String((body && body.portal_token) || "") };
}

function fold(text) {
  return cleanMessage(text).toLowerCase();
}

function hasAny(text, words) {
  return words.some(function (word) { return text.indexOf(word) !== -1; });
}

function wantsPrivate(text) {
  return hasAny(text, [
    "balance", "soa", "bill ko", "my bill", "my balance", "bayad ko", "payment status",
    "status ng bayad", "account ko", "my account", "invoice"
  ]);
}

function matchIntent(message) {
  var text = fold(message);
  if (hasAny(text, ["plan", "price", "pricing", "magkano", "presyo", "mbps", "package"])) return "plans";
  if (hasAny(text, ["payatas", "coverage", "saan", "area", "lugar", "install outside", "sakop"])) return "coverage";
  if (hasAny(text, ["gcash", "how to pay", "paano magbayad", "bayad", "payment", "reference"])) return "pay";
  if (hasAny(text, ["modem", "los", "red light", "pulang ilaw", "walang internet", "no internet", "troubleshooting", "mabagal"])) return "modem";
  if (hasAny(text, ["due", "grace", "billing", "invoice date", "kailan", "schedule"])) return "billing";
  if (hasAny(text, ["apply", "inquire", "register", "application", "mag-apply", "signup"])) return "apply";
  if (hasAny(text, ["contact", "messenger", "email", "phone", "tawag", "support"])) return "contact";
  if (hasAny(text, ["portal", "login", "client portal"])) return "portal";
  if (hasAny(text, ["balance", "soa", "latest bill", "bill ko"])) return "balance";
  if (hasAny(text, ["payment status", "status ng bayad", "na-submit"])) return "payment_status";
  if (hasAny(text, ["report", "ticket", "issue", "sira", "repair"])) return "ticket";
  return "";
}

function plansReply() {
  return "FiberBro plans are Basic 75-150 Mbps at ₱1,000/month, Plus 150-200 Mbps at ₱1,200/month, and Max 200-300 Mbps at ₱1,400/month. Each plan has unlimited data and a one-time ₱1,000 installation fee.";
}

function intentReply(intent) {
  if (intent === "plans") return plansReply();
  if (intent === "coverage") return "FiberBro serves Payatas, Quezon City only. We do not install outside Payatas. Send an inquiry with your landmark if you are not sure we can reach you.";
  if (intent === "pay") return "Pay through GCash, then submit the reference number and a screenshot in the Client Portal or send them on Messenger. FiberBro confirms the payment after review.";
  if (intent === "modem") return "If the modem shows a red LOS light or you have no internet, check that the fiber cable is seated, restart the modem, and wait two minutes. If the red light stays on, report the issue through the Client Portal or Messenger.";
  if (intent === "billing") return "Your bill is due on your account due day. The invoice date is 10 days before the due date. A 14-day grace period follows the due date.";
  if (intent === "apply") return "Apply on the FiberBro website inquiry form at /#inquire. Include your Payatas landmark and the plan you want.";
  if (intent === "contact") return "Contact FiberBro on Messenger, by email at fiberbropayatas@gmail.com, or by phone at (02) 8705 7018.";
  if (intent === "portal") return "Open the Client Portal at /login/ with your account number and PIN to view bills, submit a GCash payment, or report a connection issue.";
  return "";
}

function publicQuickReplies() {
  return ["Plans & Pricing", "Payatas Coverage", "How to Pay (GCash)", "Modem Troubleshooting", "Client Portal"];
}

function portalQuickReplies() {
  return ["Check My Balance", "Latest SOA", "Submit GCash Payment", "Payment Status", "Report Connection Issue"];
}

function fallbackReply(mode) {
  return {
    reply: mode === "portal"
      ? "I can help with your balance, latest SOA, payment status, or a connection issue. Choose a quick reply or ask in English or Taglish."
      : "I can help with FiberBro plans, Payatas coverage, GCash payment, modem troubleshooting, and the Client Portal. Choose a quick reply or ask in English or Taglish.",
    quick_replies: mode === "portal" ? portalQuickReplies() : publicQuickReplies(),
    source: "rules"
  };
}

function publicAnswer(message) {
  var intent = matchIntent(message);
  if (wantsPrivate(message) && intent !== "pay" && intent !== "billing") {
    return {
      reply: "Account balances, bills, and payment history are available only after you sign in to the Client Portal. I cannot look up a customer account from the public website.",
      quick_replies: ["Client Portal", "How to Pay (GCash)"],
      actions: [{ label: "Client Portal", href: "/login/" }],
      source: "rules"
    };
  }
  var reply = intentReply(intent);
  if (!reply) return null;
  var actions = [];
  if (intent === "apply") actions.push({ label: "Apply", href: "/#inquire" });
  if (intent === "portal" || intent === "pay") actions.push({ label: "Client Portal", href: "/login/" });
  return { reply: reply, quick_replies: publicQuickReplies(), actions: actions, source: "rules" };
}

function latestOpenBill(invoices) {
  var rows = (invoices || []).filter(function (row) { return row && row.status !== "void" && row.status !== "paid"; });
  return rows[0] || (invoices || [])[0] || null;
}

function portalAnswer(message, me) {
  var intent = matchIntent(message);
  var account = (me && me.account) || {};
  var bill = latestOpenBill(me && me.invoices);
  var payments = (me && me.payments) || [];
  if (intent === "balance" || fold(message).indexOf("check my balance") !== -1) {
    var due = bill ? Number(bill.amount || 0) + Number(bill.previous_balance || 0) : 0;
    return {
      reply: bill
        ? "Your latest open bill is " + (bill.bill_number || bill.period || "your current bill") + ". Amount due is ₱" + due.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ", due " + (bill.due_date || "on your due day") + "."
        : "You have no open bill on this account.",
      quick_replies: portalQuickReplies(),
      actions: [{ label: "View Latest SOA", href: "/portal/" }, { label: "Submit Payment", href: "/portal/" }],
      source: "portal_lookup"
    };
  }
  if (intent === "payment_status" || fold(message).indexOf("payment status") !== -1) {
    var last = payments[0];
    return {
      reply: last
        ? "Your latest payment submission is " + (last.status || "submitted") + " for ₱" + Number(last.amount || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "."
        : "No payment submission is on file for this account yet.",
      quick_replies: portalQuickReplies(),
      actions: [{ label: "Submit Payment", href: "/portal/" }],
      source: "portal_lookup"
    };
  }
  if (intent === "ticket" || fold(message).indexOf("report connection") !== -1) {
    return {
      reply: "I can file a support ticket for this account. Send the problem details, or use Report Connection Issue on the portal.",
      quick_replies: portalQuickReplies(),
      actions: [{ label: "Report Issue", href: "/portal/" }],
      source: "portal_lookup",
      create_ticket: fold(message).length > 24
    };
  }
  var shared = publicAnswer(message);
  if (shared) {
    shared.quick_replies = portalQuickReplies();
    return shared;
  }
  return null;
}

function faqFacts() {
  return plansReply() + " FiberBro serves Payatas, Quezon City only. Bills are due on the customer due day, the invoice date is 10 days before the due date, and the grace period is 14 days. Payments are made by GCash and confirmed only after FiberBro review. The assistant cannot approve payments, change balances, or send messages.";
}

export {
  MAX_MESSAGE,
  PLANS,
  validateInput,
  matchIntent,
  wantsPrivate,
  publicAnswer,
  portalAnswer,
  fallbackReply,
  faqFacts,
  publicQuickReplies,
  portalQuickReplies
};
