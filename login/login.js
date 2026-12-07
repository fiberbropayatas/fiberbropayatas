(function () {
  "use strict";

  var TOKEN_KEY = "fiberbro_portal_token";
  var form = document.getElementById("login-form");
  var statusEl = document.getElementById("login-status");
  var accountInput = document.getElementById("account");
  var pinInput = document.getElementById("pin");
  var toggle = document.getElementById("pin-toggle");
  var button = document.getElementById("login-button");

  if (window.localStorage && localStorage.getItem(TOKEN_KEY)) {
    location.replace("/portal/");
    return;
  }

  function showStatus(type, message) {
    statusEl.className = "form-status " + (type === "success" ? "is-success" : "is-error");
    statusEl.textContent = message;
    statusEl.hidden = false;
  }

  function turnstileToken() {
    var el = form.querySelector('[name="cf-turnstile-response"]');
    return el ? el.value : "";
  }

  function resetTurnstile() {
    try { if (window.turnstile) window.turnstile.reset(); } catch (err) {}
  }

  toggle.addEventListener("click", function () {
    var showing = pinInput.type === "text";
    pinInput.type = showing ? "password" : "text";
    toggle.textContent = showing ? "Show" : "Hide";
    toggle.setAttribute("aria-pressed", showing ? "false" : "true");
    toggle.setAttribute("aria-label", showing ? "Show PIN" : "Hide PIN");
    pinInput.focus();
  });

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    statusEl.hidden = true;
    statusEl.className = "form-status";
    var account = accountInput.value.trim();
    var pin = pinInput.value.trim();
    if (!account || !pin) {
      showStatus("error", "Account number and PIN are required.");
      return;
    }
    if (!/^[0-9]{4,8}$/.test(pin)) {
      showStatus("error", "The PIN must be numbers only, 4 to 8 digits.");
      return;
    }
    button.disabled = true;
    button.textContent = "Logging in…";
    var token = turnstileToken();
    if (!token) {
      showStatus("error", "Please complete the security check first.");
      button.disabled = false;
      button.textContent = "Log in";
      return;
    }
    fetch("/api/portal-login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ account: account, pin: pin, turnstile: token })
    }).then(function (res) {
      return res.json().catch(function () { return null; });
    }).then(function (body) {
      if (!body || body.ok !== true || !body.token) {
        var message = (body && body.error) || "";
        if (!message || message.indexOf("Hindi magawang mag-login") !== -1) {
          message = "Could not log in. Check the account number and PIN.";
        }
        if (body && body.code === "wait" && body.retry_after) {
          message = "Too many tries. Please wait " + Math.max(1, Math.ceil(body.retry_after / 60)) + " minute(s) and try again.";
        }
        throw new Error(message);
      }
      localStorage.setItem(TOKEN_KEY, body.token);
      location.assign("/portal/");
    }).catch(function (err) {
      showStatus("error", (err && err.message && err.name !== "TypeError") ? err.message : "Cannot connect right now. Try again.");
      resetTurnstile();
      button.disabled = false;
      button.textContent = "Log in";
    });
  });
})();
