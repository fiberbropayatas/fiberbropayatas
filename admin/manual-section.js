(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.FiberBroManual = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var NOTE = "Use only when the automatic step missed something or for cash/one-off entries.";

  function safeKey(key) {
    return String(key || "page").replace(/[^a-z0-9-]/gi, "") || "page";
  }

  function label() {
    return "Manual input";
  }

  function section(key, innerHtml, open) {
    var id = safeKey(key);
    var shown = !!open;
    return "<div class=\"manual-wrap\" data-manual=\"" + id + "\">" +
      "<button type=\"button\" class=\"btn\" data-manual-toggle=\"" + id + "\">" + label() + "</button>" +
      "<div class=\"modal form-modal\" id=\"manual-" + id + "\"" + (shown ? "" : " hidden") + ">" +
      "<div class=\"modal-card form-modal-card\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"manual-title-" + id + "\">" +
      "<div class=\"form-modal-head\"><div><h2 id=\"manual-title-" + id + "\">Manual input</h2>" +
      "<p class=\"muted\">" + NOTE + "</p></div>" +
      "<button type=\"button\" class=\"btn secondary form-modal-close\" data-manual-close=\"" + id + "\" aria-label=\"Close\">×</button></div>" +
      "<div class=\"form-modal-body\">" + String(innerHtml || "") + "</div>" +
      "</div></div></div>";
  }

  return { note: NOTE, label: label, section: section };
});
