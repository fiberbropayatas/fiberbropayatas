(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.FiberBroManual = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  var NOTE = "Use only when the automatic step missed something or for cash/one-off entries.";

  function safeKey(key) {
    return String(key || "page").replace(/[^a-z0-9-]/gi, "") || "page";
  }

  function label(open) {
    return open ? "Hide manual input" : "Manual input";
  }

  function section(key, innerHtml, open) {
    var id = safeKey(key);
    var shown = !!open;
    return "<div class=\"manual-wrap\" data-manual=\"" + id + "\">" +
      "<button type=\"button\" class=\"btn secondary\" data-manual-toggle=\"" + id + "\">" + label(shown) + "</button>" +
      "<div class=\"manual-body\" id=\"manual-" + id + "\"" + (shown ? "" : " hidden") + ">" +
      "<p class=\"muted\">" + NOTE + "</p>" +
      String(innerHtml || "") +
      "</div></div>";
  }

  return { note: NOTE, label: label, section: section };
});
