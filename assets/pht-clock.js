(function () {
  var style = document.createElement("style");
  style.textContent = "body{padding-top:28px}.site-header{top:28px}.pht-clock{position:fixed;top:0;left:0;right:0;z-index:200;height:28px;margin:0;display:flex;align-items:center;justify-content:flex-end;gap:.45rem;padding:0 .9rem;background:#fff;border-bottom:1px solid #E8E9EB;color:#2C2F33;font:600 .78rem/1 \"Segoe UI\",system-ui,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap}.pht-clock span{color:#D10000}@media (max-width:720px){.pht-clock{justify-content:center;font-size:.68rem;padding:0 .4rem}}";
  document.head.appendChild(style);
  var format = new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });
  function mount() {
    if (!document.body || document.getElementById("pht-clock")) return;
    var el = document.createElement("p");
    el.id = "pht-clock";
    el.className = "pht-clock";
    el.setAttribute("aria-live", "off");
    var label = document.createElement("span");
    label.textContent = "Philippine Time";
    var time = document.createElement("time");
    el.appendChild(label);
    el.appendChild(document.createTextNode(" "));
    el.appendChild(time);
    document.body.appendChild(el);
    function tick() {
      var now = new Date();
      time.textContent = format.format(now);
      time.dateTime = now.toISOString();
    }
    tick();
    setInterval(tick, 1000);
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
