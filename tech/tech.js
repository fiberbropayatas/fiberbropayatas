(function () {
  "use strict";

  var app = document.getElementById("app");
  var db = null;
  var email = "";
  var tab = "mine";
  var openId = "";
  var work = null;
  var MATERIALS = ["SC Connector", "Changed Modem", "Rewiring", "Changed power adaptor", "other"];
  var TYPES = [
    ["REP", "Repair"],
    ["INSTALLATION", "Installation"],
    ["PUL", "Pull-out"],
    ["CHP", "Change password"],
    ["REL", "Relocation"],
    ["MOD", "Modem"],
    ["REW", "Rewiring"]
  ];

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch];
    });
  }
  function text(error) {
    if (!error) return "Something went wrong.";
    return error.message || String(error);
  }
  function toast(message, ok) {
    var el = document.getElementById("tech-toast");
    if (!el) return;
    el.className = "flash" + (ok ? " ok" : " bad");
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 3200);
  }
  function typeLabel(code) {
    var found = TYPES.filter(function (item) { return item[0] === code; })[0];
    return found ? found[1] : (code || "Ticket");
  }
  function jobTone(row) {
    if (row.status === "Closed - Resolved") return ["resolved", "Resolved"];
    if (row.status === "In Progress") return ["progress", "In Progress"];
    if (!row.assigned_to) return ["unassigned", "Unassigned"];
    return ["assigned", "Assigned"];
  }
  function badge(row) {
    var tone = jobTone(row);
    return "<span class=\"tone-chip tone-" + tone[0] + "\">" + esc(tone[1]) + "</span>";
  }
  function legend() {
    return "<p class=\"tone-legend\">" +
      "<span class=\"tone-chip tone-unassigned\">Unassigned</span> " +
      "<span class=\"tone-chip tone-assigned\">Assigned</span> " +
      "<span class=\"tone-chip tone-progress\">In Progress</span> " +
      "<span class=\"tone-chip tone-resolved\">Resolved</span></p>";
  }
  function age(value) {
    if (!value) return "—";
    var ms = Date.now() - new Date(value).getTime();
    if (!isFinite(ms) || ms < 0) return "—";
    var hours = Math.floor(ms / 3600000);
    if (hours < 24) return hours + "h";
    return Math.floor(hours / 24) + "d";
  }
  function isOpen(row) { return row && row.status !== "Closed - Resolved"; }
  function isMine(row, staffId) {
    if (!row) return false;
    if (row.assigned_to && staffId && row.assigned_to === staffId) return true;
    if (row.role === "main" || row.role === "helper") return true;
    return (row.helpers || []).some(function (item) { return item && item.id === staffId; });
  }
  function todayKey() {
    return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
  }
  function signIn() {
    db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/tech/" } });
  }
  function withBusy(button, workFn) {
    if (!button || button.disabled) return;
    var old = button.textContent;
    button.disabled = true;
    button.textContent = "Saving…";
    workFn(function () {
      if (button.isConnected) { button.disabled = false; button.textContent = old; }
    });
  }

  function load() {
    Promise.all([
      db.rpc("tech_my_work"),
      db.from("ops_tickets").select("id, ticket_no, ticket_type, issue, status, notes, created_by, created_at, updated_at, resolved_at, resolved_by, resolution, assigned_to, helpers, customer_id, customers(name, account_number, area, landmark, pppoe, lp, nap, port, address, mobile)")
    ]).then(function (parts) {
      var result = parts[0];
      if (result.error) {
        app.innerHTML = "<section class=\"panel\"><h1>Not a technician account yet</h1><p>" + esc(text(result.error)) + "</p><p class=\"muted\">Ask an admin to add this Gmail under Staff with role tech.</p><button type=\"button\" class=\"btn secondary\" id=\"out\">Sign out</button></section>";
        document.getElementById("out").onclick = function () { db.auth.signOut(); };
        return;
      }
      var data = result.data || {};
      var extra = parts[1].error ? [] : (parts[1].data || []);
      var byId = {};
      (data.tickets || []).forEach(function (row) { byId[row.id] = row; });
      (data.open_tickets || []).forEach(function (row) { if (!byId[row.id]) byId[row.id] = row; });
      extra.forEach(function (row) {
        var person = row.customers || {};
        var prev = byId[row.id] || {};
        byId[row.id] = Object.assign({}, prev, row, {
          customer_name: person.name || prev.customer_name,
          account_number: person.account_number || prev.account_number,
          area: person.area || prev.area,
          landmark: person.landmark || prev.landmark,
          pppoe: person.pppoe || prev.pppoe,
          lp: person.lp || prev.lp,
          nap: person.nap || prev.nap,
          port: person.port || prev.port,
          address: person.address || prev.address,
          mobile: person.mobile || prev.mobile,
          notes_log: prev.notes_log || [],
          photos: prev.photos || [],
          materials: prev.materials || [],
          helpers: prev.helpers || row.helpers || []
        });
      });
      work = { duty: data.duty_status || "Off", staffId: data.staff_id, free: data.free_techs || [], rows: Object.keys(byId).map(function (id) { return byId[id]; }) };
      paint();
    });
  }

  function shell(body) {
    var rows = (work && work.rows) || [];
    var mine = rows.filter(function (row) { return isMine(row, work.staffId) && isOpen(row); }).length;
    app.innerHTML = "<div id=\"tech-toast\" class=\"flash\" role=\"status\" hidden></div>" +
      "<header class=\"panel tech-head\"><div><h1>FiberBro tech</h1><p class=\"muted\">" + esc(email) + "</p></div>" +
      "<div class=\"tech-duty\">" + ["Available", "On job", "Off"].map(function (item) {
        return "<button type=\"button\" class=\"btn" + (work.duty === item ? "" : " secondary") + "\" data-duty=\"" + item + "\">" + item + "</button>";
      }).join("") + " <button type=\"button\" class=\"btn secondary\" id=\"out\">Out</button></div></header>" +
      body +
      "<nav class=\"tech-nav\">" + [
        ["mine", "My Tickets", mine],
        ["line", "Line Up", ""],
        ["pending", "Pending", rows.filter(function (row) { return isOpen(row) && !row.assigned_to; }).length],
        ["today", "Resolved", ""]
      ].map(function (item) {
        return "<button type=\"button\" data-tab=\"" + item[0] + "\"" + (tab === item[0] ? " class=\"on\"" : "") + ">" + item[1] +
          (item[2] ? " <span>" + esc(item[2]) + "</span>" : "") + "</button>";
      }).join("") + "</nav>";
    document.getElementById("out").onclick = function () { db.auth.signOut(); };
    app.querySelectorAll("[data-duty]").forEach(function (button) {
      button.onclick = function () {
        withBusy(button, function (done) {
          db.rpc("tech_set_duty", { p_status: button.getAttribute("data-duty") }).then(function (result) {
            done();
            if (result.error) return toast(text(result.error));
            load();
          });
        });
      };
    });
    app.querySelectorAll("[data-tab]").forEach(function (button) {
      button.onclick = function () { tab = button.getAttribute("data-tab"); openId = ""; paint(); };
    });
  }

  function card(row, claim) {
    var tone = jobTone(row);
    return "<article class=\"panel tech-card tone-row tone-" + tone[0] + "\" data-open=\"" + esc(row.id) + "\"><div class=\"tech-card-top\"><strong>" + esc(row.ticket_no || typeLabel(row.ticket_type)) + "</strong>" + badge(row) + "</div>" +
      "<p>" + esc(row.customer_name || "No customer") + (row.account_number ? " · " + esc(row.account_number) : "") + "</p>" +
      "<p class=\"muted\">" + esc(typeLabel(row.ticket_type)) + " · " + esc(row.area || "No area") + " · " + esc(row.issue || "") + "</p>" +
      (claim ? "<button type=\"button\" class=\"btn\" data-claim=\"" + esc(row.id) + "\">Claim</button>" : "") + "</article>";
  }

  function paint() {
    if (!work) return;
    if (openId) return paintDetail(work.rows.filter(function (row) { return row.id === openId; })[0]);
    var rows = work.rows;
    var html = "";
    if (tab === "mine") {
      var mine = rows.filter(function (row) { return isMine(row, work.staffId) && isOpen(row); });
      html = mine.map(function (row) { return card(row, false); }).join("") || "<p class=\"muted\">No ticket assigned to you.</p>";
    } else if (tab === "pending") {
      var pending = rows.filter(function (row) { return isOpen(row) && !row.assigned_to; });
      html = TYPES.map(function (type) {
        var list = pending.filter(function (row) { return row.ticket_type === type[0]; });
        if (!list.length) return "";
        return "<h2>" + esc(type[1]) + " <span class=\"chip-count\">" + list.length + "</span></h2>" + list.map(function (row) { return card(row, true); }).join("");
      }).join("") || "<p class=\"muted\">No unassigned tickets.</p>";
    } else if (tab === "today") {
      var day = todayKey();
      var mineDone = rows.filter(function (row) {
        return row.status === "Closed - Resolved" && isMine(row, work.staffId) && String(row.resolved_at || "").slice(0, 10) === day;
      });
      var team = rows.filter(function (row) {
        return row.status === "Closed - Resolved" && String(row.resolved_at || "").slice(0, 10) === day;
      }).length;
      html = "<p class=\"muted\">Team resolved today: " + esc(team) + ". Yours are below. Tickets you cannot see are not included.</p>" +
        (mineDone.map(function (row) { return card(row, false); }).join("") || "<p class=\"muted\">You have no tickets resolved today.</p>");
    } else {
      var openRows = rows.filter(isOpen);
      html = "<p class=\"muted\">Open tickets you can see, grouped by type.</p>" + TYPES.map(function (type) {
        var list = openRows.filter(function (row) { return row.ticket_type === type[0]; });
        if (!list.length) return "";
        return "<h2>" + esc(type[1]) + " <span class=\"chip-count\">" + list.length + "</span></h2>" + list.map(function (row) {
          var helpers = (row.helpers || []).map(function (item) { return item.name || item; }).join(", ");
          var tone = jobTone(row);
          return "<article class=\"panel tech-card tone-row tone-" + tone[0] + "\" data-open=\"" + esc(row.id) + "\"><div class=\"tech-card-top\"><strong>" + esc(row.ticket_no || typeLabel(row.ticket_type)) + "</strong>" + badge(row) + "</div>" +
            "<p>" + esc(row.customer_name || "No customer") + " · " + esc(row.area || "No area") + "</p>" +
            "<p class=\"muted\">LP " + esc(row.lp || "—") + " · NAP " + esc(row.nap || "—") + " · Port " + esc(row.port || "—") + " · " + esc(age(row.created_at)) + "</p>" +
            "<p class=\"muted\">" + esc(row.issue || "") + (helpers ? " · helpers " + esc(helpers) : "") + "</p></article>";
        }).join("");
      }).join("") || "<p class=\"muted\">No open tickets.</p>";
    }
    shell("<section class=\"tech-list\">" + legend() + html + "</section>");
    app.querySelectorAll("[data-open]").forEach(function (node) {
      node.onclick = function (event) {
        if (event.target.closest && event.target.closest("[data-claim]")) return;
        openId = node.getAttribute("data-open");
        paint();
      };
    });
    app.querySelectorAll("[data-claim]").forEach(function (button) {
      button.onclick = function (event) {
        event.stopPropagation();
        withBusy(button, function (done) {
          db.rpc("claim_ops_ticket", { p_ticket: button.getAttribute("data-claim") }).then(function (result) {
            done();
            if (result.error) return toast(text(result.error));
            toast("Claimed.", true);
            tab = "mine";
            load();
          });
        });
      };
    });
  }

  function paintDetail(row) {
    if (!row) { openId = ""; return paint(); }
    var closed = row.status === "Closed - Resolved";
    var history = work.rows.filter(function (item) {
      return item.customer_id && item.customer_id === row.customer_id && item.id !== row.id && item.status === "Closed - Resolved";
    });
    var photos = row.photos || [];
    var free = work.free.filter(function (item) { return item.id !== work.staffId; });
    (row.helpers || []).forEach(function (item) {
      if (item && item.id && !free.some(function (tech) { return tech.id === item.id; })) free.push(item);
    });
    var install = row.ticket_type === "INSTALLATION" && !closed;
    var body = "<button type=\"button\" class=\"btn secondary\" id=\"back\">Back</button>" +
      "<section class=\"panel\"><h1>" + esc(row.ticket_no || typeLabel(row.ticket_type)) + "</h1>" + badge(row) +
      "<p>" + esc(row.customer_name || "No customer") + (row.account_number ? " · " + esc(row.account_number) : "") + "</p>" +
      "<p class=\"muted\">PPPoE " + esc(row.pppoe || "—") + " · " + esc(row.area || "No area") + (row.landmark ? " · " + esc(row.landmark) : "") + "</p>" +
      "<p class=\"muted\">LP " + esc(row.lp || "—") + " · NAP " + esc(row.nap || "—") + " · Port " + esc(row.port || "—") + "</p>" +
      "<p>" + esc(row.issue || row.notes || "") + "</p>" +
      "<p class=\"muted\">Created by " + esc(row.created_by || "—") + " · " + esc(row.created_at || "—") + "</p></section>" +
      "<section class=\"panel\"><h2>Resolution history</h2>" + (history.map(function (item) {
        return "<p>" + esc(item.ticket_no || "") + " · " + esc(item.resolution || "—") + " · " + esc(item.resolved_by || "") + "</p>";
      }).join("") || "<p class=\"muted\">No earlier resolved ticket for this customer in your list.</p>") + "</section>" +
      "<section class=\"panel\"><h2>Notes</h2>" + (row.notes_log || []).map(function (item) {
        return "<p>" + esc(item.body) + " <span class=\"muted\">" + esc(item.created_by || "") + "</span></p>";
      }).join("") +
      (closed ? "" : "<form id=\"note-form\"><div class=\"field\"><label>Add note</label><textarea id=\"note-body\"></textarea></div><button class=\"btn\" type=\"submit\">Add note</button></form>") +
      "</section>" +
      "<section class=\"panel\"><h2>Photos</h2><div class=\"tech-photos\">" + photos.map(function (item) {
        return "<button type=\"button\" class=\"btn secondary\" data-view=\"" + esc(item.path) + "\">View</button>";
      }).join("") + "</div>" +
      (closed ? "" : "<form id=\"photo-form\"><input id=\"photo-file\" type=\"file\" accept=\"image/jpeg,image/png,image/webp\"> <button class=\"btn secondary\" type=\"submit\">Upload photo</button></form>") +
      "</section>" +
      (closed ? "" : "<section class=\"panel\"><h2>Helpers</h2><form id=\"help-form\"><select id=\"helpers\" multiple size=\"4\">" + free.map(function (item) {
        var on = (row.helpers || []).some(function (helper) { return helper.id === item.id; });
        return "<option value=\"" + esc(item.id) + "\"" + (on ? " selected" : "") + ">" + esc(item.name || item.id) + "</option>";
      }).join("") + "</select><button class=\"btn secondary\" type=\"submit\">Save helpers</button></form></section>") +
      (install ? "<section class=\"panel\"><h2>Installation complete</h2><form id=\"done-form\" class=\"grid\">" +
        "<div class=\"field\"><label>LP</label><input data-k=\"lp\" value=\"" + esc(row.lp || "") + "\"></div>" +
        "<div class=\"field\"><label>NAP</label><input data-k=\"nap\" value=\"" + esc(row.nap || "") + "\"></div>" +
        "<div class=\"field\"><label>Port</label><input data-k=\"port\" value=\"" + esc(row.port || "") + "\"></div>" +
        "<div class=\"field\"><label>Modem serial</label><input data-k=\"serial\"></div>" +
        "<div class=\"field\"><label>Payment</label><select data-k=\"method\"><option value=\"cash\">Cash</option><option value=\"gcash\">GCash</option></select></div>" +
        "<div class=\"field\"><label>Amount</label><input data-k=\"amount\" type=\"number\" min=\"0\" step=\"0.01\"></div>" +
        "<div class=\"field\"><label>GCash ref</label><input data-k=\"ref\"></div>" +
        "<button class=\"btn\" type=\"submit\">Mark installed</button></form></section>" : "") +
      (closed || install ? "" : "<section class=\"panel\"><h2>Resolve</h2><p class=\"muted\">Need a resolution and at least one photo.</p><div class=\"field\"><label>Resolution</label><textarea id=\"resolve-text\"></textarea></div><button type=\"button\" class=\"btn\" id=\"resolve\" disabled>Resolved</button></section>") +
      "<div class=\"tech-actions\">" +
      (closed || row.status === "In Progress" ? "" : "<button type=\"button\" class=\"btn\" id=\"start\">Start</button>") +
      (closed ? "" : "<button type=\"button\" class=\"btn secondary\" id=\"drop\">Remove assignment</button>") +
      "</div>";
    shell(body);
    document.getElementById("back").onclick = function () { openId = ""; paint(); };
    var note = document.getElementById("note-form");
    if (note) note.onsubmit = function (event) {
      event.preventDefault();
      db.rpc("tech_add_note", { p_ticket: row.id, p_body: document.getElementById("note-body").value }).then(function (result) {
        if (result.error) return toast(text(result.error));
        toast("Note saved.", true);
        load();
      });
    };
    var photo = document.getElementById("photo-form");
    if (photo) photo.onsubmit = function (event) {
      event.preventDefault();
      var file = document.getElementById("photo-file").files[0];
      if (!file) return;
      var path = "tickets/" + row.id + "/" + Date.now() + "-" + String(file.name || "photo.jpg").replace(/[^\w.]+/g, "-");
      db.storage.from("ticket-photos").upload(path, file, { contentType: file.type || "image/jpeg", upsert: false }).then(function (uploaded) {
        if (uploaded.error) throw uploaded.error;
        return db.from("ticket_photos").insert({ ticket_id: row.id, path: path, created_by: email });
      }).then(function (insert) {
        if (insert.error) throw insert.error;
        toast("Photo saved.", true);
        load();
      }).catch(function (error) { toast(text(error)); });
    };
    app.querySelectorAll("[data-view]").forEach(function (button) {
      button.onclick = function () {
        db.storage.from("ticket-photos").createSignedUrl(button.getAttribute("data-view"), 3600).then(function (signed) {
          if (signed.error || !signed.data) return toast(text(signed.error));
          window.open(signed.data.signedUrl, "_blank", "noopener");
        });
      };
    });
    var help = document.getElementById("help-form");
    if (help) help.onsubmit = function (event) {
      event.preventDefault();
      var picked = Array.prototype.map.call(document.getElementById("helpers").selectedOptions, function (option) { return option.value; });
      db.rpc("set_ticket_helpers", { p_ticket: row.id, p_helpers: picked }).then(function (result) {
        if (result.error) return toast(text(result.error));
        toast("Helpers saved.", true);
        load();
      });
    };
    var done = document.getElementById("done-form");
    if (done) done.onsubmit = function (event) {
      event.preventDefault();
      function val(key) { return done.querySelector("[data-k=\"" + key + "\"]").value; }
      var amount = val("amount");
      db.rpc("complete_installation", {
        p_ticket: row.id, p_lp: val("lp").trim(), p_nap: val("nap").trim(), p_port: val("port").trim(),
        p_modem_serial: val("serial").trim(), p_pay_method: val("method"),
        p_pay_amount: amount === "" ? null : Number(amount), p_pay_ref: val("ref").trim()
      }).then(function (result) {
        if (result.error) return toast(text(result.error));
        toast("Installed.", true);
        openId = "";
        tab = "today";
        load();
      });
    };
    var resolveText = document.getElementById("resolve-text");
    var resolveBtn = document.getElementById("resolve");
    function syncResolve() {
      if (!resolveBtn) return;
      resolveBtn.disabled = !(resolveText && resolveText.value.trim() && photos.length);
    }
    if (resolveText) resolveText.oninput = syncResolve;
    syncResolve();
    if (resolveBtn) resolveBtn.onclick = function () {
      withBusy(resolveBtn, function (doneBtn) {
        db.rpc("resolve_ops_ticket", { p_ticket: row.id, p_resolution: resolveText.value.trim() }).then(function (result) {
          doneBtn();
          if (result.error) return toast(text(result.error));
          toast("Resolved.", true);
          openId = "";
          tab = "today";
          load();
        });
      });
    };
    var start = document.getElementById("start");
    if (start) start.onclick = function () {
      withBusy(start, function (doneBtn) {
        db.rpc("tech_set_status", { p_ticket: row.id, p_status: "In Progress" }).then(function (result) {
          doneBtn();
          if (result.error) return toast(text(result.error));
          toast("Started.", true);
          load();
        });
      });
    };
    var drop = document.getElementById("drop");
    if (drop) drop.onclick = function () {
      var reason = window.prompt("Why remove this assignment?");
      if (!reason || !reason.trim()) return;
      withBusy(drop, function (doneBtn) {
        db.rpc("ticket_release_crew", { p_ticket: row.id, p_reason: reason.trim() }).then(function (result) {
          doneBtn();
          if (result.error) return toast(text(result.error));
          toast("Assignment removed.", true);
          openId = "";
          load();
        });
      });
    };
    var mat = document.getElementById("mat-form");
    if (mat) mat.onsubmit = function (event) {
      event.preventDefault();
      db.rpc("tech_add_material", {
        p_ticket: row.id,
        p_item: document.getElementById("mat-item").value,
        p_qty: Number(document.getElementById("mat-qty").value)
      }).then(function (result) {
        if (result.error) return toast(text(result.error));
        load();
      });
    };
  }

  var cfg = window.FIBERBRO_SUPABASE;
  if (!cfg || typeof cfg.isConfigured !== "function" || !cfg.isConfigured()) {
    app.innerHTML = "<section class=\"panel\"><h1>Not configured</h1><p>admin/config.js is still a placeholder.</p></section>";
    return;
  }
  import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.48.1/+esm").then(function (mod) {
    db = mod.createClient(cfg.url, cfg.anonKey, { auth: { detectSessionInUrl: true, persistSession: true, lock: function (name, acquireTimeout, fn) { return fn(); } } });
    db.auth.onAuthStateChange(function (event, session) {
      if (event === "SIGNED_OUT") {
        email = "";
        app.innerHTML = "<section class=\"panel sign-panel\"><h1>FiberBro tech</h1><p>Sign in with the Gmail on the staff list.</p><button type=\"button\" class=\"btn\" id=\"in\">Sign in with Google</button></section>";
        document.getElementById("in").onclick = signIn;
      } else if (session && session.user) {
        email = session.user.email || "";
        setTimeout(load, 0);
      }
    });
    return db.auth.getSession();
  }).then(function (result) {
    if (!result || result.error) {
      app.innerHTML = "<section class=\"panel\"><h1>Could not reach Supabase</h1><p>" + esc(text(result && result.error)) + "</p></section>";
      return;
    }
    if (!result.data.session) {
      app.innerHTML = "<section class=\"panel sign-panel\"><h1>FiberBro tech</h1><p>Sign in with the Gmail on the staff list.</p><button type=\"button\" class=\"btn\" id=\"in\">Sign in with Google</button></section>";
      document.getElementById("in").onclick = signIn;
      return;
    }
    email = result.data.session.user.email || "";
    load();
  }).catch(function (error) {
    app.innerHTML = "<section class=\"panel\"><h1>Could not load</h1><p>" + esc(text(error)) + "</p></section>";
  });
})();
