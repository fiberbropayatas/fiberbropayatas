(function () {
  var script = document.currentScript;
  var mode = (script && script.getAttribute("data-mode")) || "public";
  var chips = mode === "portal"
    ? ["Check My Balance", "Latest SOA", "Submit GCash Payment", "Payment Status", "Report Connection Issue"]
    : ["Plans & Pricing", "Payatas Coverage", "How to Pay (GCash)", "Modem Troubleshooting", "Client Portal"];

  var launch = document.createElement("button");
  launch.type = "button";
  launch.className = "fb-ai-launch";
  launch.textContent = "Ask FiberBro";
  var panel = document.createElement("section");
  panel.className = "fb-ai-panel";
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "FiberBro assistant");
  panel.innerHTML = "<div class=\"fb-ai-head\"><strong>FiberBro assistant</strong><button type=\"button\" aria-label=\"Close\">×</button></div>" +
    "<div class=\"fb-ai-log\" id=\"fb-ai-log\"></div><div class=\"fb-ai-chips\"></div>" +
    "<form class=\"fb-ai-form\"><input id=\"fb-ai-input\" maxlength=\"500\" placeholder=\"Ask in English or Taglish\" aria-label=\"Question\"><button type=\"submit\">Send</button></form>";
  document.body.appendChild(launch);
  document.body.appendChild(panel);

  var log = panel.querySelector("#fb-ai-log");
  var chipBox = panel.querySelector(".fb-ai-chips");
  chips.forEach(function (label) {
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.onclick = function () { ask(label); };
    chipBox.appendChild(button);
  });

  function add(text, user) {
    var item = document.createElement("div");
    item.className = "fb-ai-msg" + (user ? " is-user" : "");
    item.textContent = text;
    log.appendChild(item);
    log.scrollTop = log.scrollHeight;
  }

  function ask(message) {
    var text = String(message || "").trim();
    if (!text) return;
    add(text, true);
    var token = "";
    try { token = localStorage.getItem("fiberbro_portal_token") || ""; } catch (err) { token = ""; }
    fetch("/api/ai-assistant", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: text, mode: mode, portal_token: mode === "portal" ? token : "" })
    }).then(function (response) { return response.json().catch(function () { return {}; }); }).then(function (payload) {
      add(payload.reply || payload.error || "Please try again.", false);
      (payload.actions || []).forEach(function (action) {
        if (!action || !action.href) return;
        var link = document.createElement("a");
        link.href = action.href;
        link.textContent = action.label || "Open";
        log.appendChild(link);
      });
    }).catch(function () { add("Please try again.", false); });
  }

  launch.onclick = function () {
    panel.hidden = !panel.hidden;
    if (!panel.hidden) panel.querySelector("#fb-ai-input").focus();
  };
  panel.querySelector(".fb-ai-head button").onclick = function () { panel.hidden = true; };
  panel.querySelector("form").onsubmit = function (event) {
    event.preventDefault();
    var input = panel.querySelector("#fb-ai-input");
    ask(input.value);
    input.value = "";
  };
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") panel.hidden = true;
  });
  add(mode === "portal" ? "Ask about your balance, latest SOA, payment status, or a connection issue." : "Ask about plans, Payatas coverage, GCash payment, or modem troubleshooting.", false);
})();
