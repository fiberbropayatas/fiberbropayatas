(function (root) {
  "use strict";

  var MAPLIBRE_JS = [
    "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js",
    "https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js",
    "https://esm.sh/maplibre-gl@4.7.1/dist/maplibre-gl.js"
  ];
  var MAPLIBRE_CSS = [
    "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css",
    "https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css",
    "https://esm.sh/maplibre-gl@4.7.1/dist/maplibre-gl.css"
  ];
  var STYLE_3D = "https://tiles.openfreemap.org/styles/positron";
  var PAYATAS = [121.106, 14.714];
  var PAGE = 40;
  var state = null;

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function num(value) {
    if (value == null || value === "") return null;
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function hasCoord(row) {
    return row && num(row.latitude) != null && num(row.longitude) != null;
  }

  function statusKey(row) {
    return String((row && row.account_status) || "").trim().toUpperCase();
  }

  function excludedClient(row) {
    var key = statusKey(row);
    return key === "AL" || key === "MAL";
  }

  function clientTone(row) {
    var status = String((row && row.account_status) || "").toLowerCase();
    var balance = String((row && row.balance_status) || "").toLowerCase();
    if (status.indexOf("disconnect") !== -1) return { key: "disconnected", color: "#94a3b8", label: "Disconnected" };
    if (row && row.for_disconnection) return { key: "disconnect", color: "#ef4444", label: "For Disconnection" };
    if (balance.indexOf("overdue") !== -1) return { key: "overdue", color: "#f59e0b", label: "Overdue" };
    if (status.indexOf("newly") !== -1) return { key: "new", color: "#38bdf8", label: "Newly Installed" };
    return { key: "active", color: "#10b981", label: "Active" };
  }

  function haversine(a, b) {
    if (!a || !b) return null;
    var lat1 = num(a.latitude != null ? a.latitude : a.lat);
    var lng1 = num(a.longitude != null ? a.longitude : a.lng);
    var lat2 = num(b.latitude != null ? b.latitude : b.lat);
    var lng2 = num(b.longitude != null ? b.longitude : b.lng);
    if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
    var toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad;
    var dLng = (lng2 - lng1) * toRad;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(s)));
  }

  function formatDistance(meters) {
    if (meters == null || !isFinite(meters)) return "—";
    if (meters >= 1000) return (meters / 1000).toFixed(2) + " km";
    return Math.round(meters) + " m";
  }

  function parseLatLng(text) {
    var raw = String(text || "").trim();
    if (!raw) return null;
    var bang = raw.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    if (bang) return { lat: Number(bang[1]), lng: Number(bang[2]) };
    var at = raw.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
    if (at) return { lat: Number(at[1]), lng: Number(at[2]) };
    var query = raw.match(/[?&]q=(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
    if (query) return { lat: Number(query[1]), lng: Number(query[2]) };
    var plain = raw.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (plain) return { lat: Number(plain[1]), lng: Number(plain[2]) };
    return null;
  }

  function loadMapLibreAsset(urls, kind) {
    return new Promise(function (resolve, reject) {
      var index = 0;
      function next() {
        if (index >= urls.length) {
          reject(new Error("MapLibre " + kind + " failed to load."));
          return;
        }
        var url = urls[index++];
        if (kind === "css") {
          var link = document.createElement("link");
          link.rel = "stylesheet";
          link.href = url;
          link.setAttribute("data-maplibre", "1");
          link.onload = function () { resolve(url); };
          link.onerror = function () {
            if (link.parentNode) link.parentNode.removeChild(link);
            next();
          };
          document.head.appendChild(link);
          return;
        }
        var script = document.createElement("script");
        script.src = url;
        script.async = true;
        script.setAttribute("data-maplibre", "1");
        script.onload = function () { resolve(url); };
        script.onerror = function () {
          if (script.parentNode) script.parentNode.removeChild(script);
          next();
        };
        document.head.appendChild(script);
      }
      next();
    });
  }

  function loadMapLibre() {
    if (root.maplibregl) return Promise.resolve(root.maplibregl);
    var cssReady = document.querySelector("link[data-maplibre]") ? Promise.resolve() : loadMapLibreAsset(MAPLIBRE_CSS, "css");
    return cssReady.catch(function () {}).then(function () {
      if (root.maplibregl) return root.maplibregl;
      return loadMapLibreAsset(MAPLIBRE_JS, "js").then(function () {
        if (!root.maplibregl) throw new Error("MapLibre failed to load.");
        return root.maplibregl;
      });
    });
  }

  function rasterStyle(tiles, attribution) {
    return {
      version: 8,
      sources: {
        base: { type: "raster", tiles: tiles, tileSize: 256, attribution: attribution }
      },
      layers: [{ id: "base", type: "raster", source: "base" }]
    };
  }

  function osmStyle() {
    return rasterStyle(["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], "© OpenStreetMap");
  }

  function quiet(builder) {
    return builder.then(function (result) { return result.error ? [] : (result.data || []); }).catch(function () { return []; });
  }

  function codeKey(value) {
    return String(value || "").trim().toLowerCase();
  }

  function findByCode(list, value) {
    var key = codeKey(value);
    if (!key) return null;
    for (var i = 0; i < list.length; i++) {
      if (codeKey(list[i].code) === key || codeKey(list[i].name) === key) return list[i];
    }
    return null;
  }

  function nearest(list, point) {
    var best = null;
    var bestDist = null;
    (list || []).forEach(function (row) {
      if (!hasCoord(row) || !hasCoord(point)) return;
      var dist = haversine(point, row);
      if (dist == null) return;
      if (bestDist == null || dist < bestDist) {
        best = row;
        bestDist = dist;
      }
    });
    return best ? { row: best, meters: bestDist } : null;
  }

  function featureCollection(features) {
    return { type: "FeatureCollection", features: features || [] };
  }

  function pointFeature(row, props) {
    return {
      type: "Feature",
      geometry: { type: "Point", coordinates: [Number(row.longitude), Number(row.latitude)] },
      properties: props || {}
    };
  }

  function lineFeature(a, b, props) {
    return {
      type: "Feature",
      geometry: { type: "LineString", coordinates: [[Number(a.longitude), Number(a.latitude)], [Number(b.longitude), Number(b.latitude)]] },
      properties: props || {}
    };
  }

  function cardHead(title, key, closeId) {
    return "<div class=\"netmap-card-head\"><strong class=\"netmap-card-title\">" + title + "</strong><span class=\"netmap-card-tools\">" +
      "<button type=\"button\" class=\"netmap-card-btn\" data-minimize=\"" + key + "\" aria-expanded=\"true\" aria-label=\"Minimize\" title=\"Minimize\">−</button>" +
      (closeId ? "<button type=\"button\" class=\"netmap-card-btn\" id=\"" + closeId + "\" aria-label=\"Close\" title=\"Close\">×</button>" : "") +
      "</span></div>";
  }

  function shellHtml() {
    return "<section class=\"netmap-shell\">" +
      "<div class=\"netmap-stage\">" +
      "<div id=\"netmap-canvas\" class=\"netmap-canvas\"></div>" +
      "<div class=\"netmap-hud netmap-overview\" id=\"netmap-overview\">" +
      cardHead("Network Map", "overview") +
      "<div class=\"netmap-card-body\" id=\"netmap-overview-body\">" +
      "<div class=\"netmap-pills\" id=\"netmap-modes\">" +
      "<button type=\"button\" class=\"is-on\" data-mode=\"3d\">3D Isometric</button>" +
      "<button type=\"button\" data-mode=\"sat\">Satellite</button>" +
      "<button type=\"button\" data-mode=\"2d\">2D Top-Down</button>" +
      "<button type=\"button\" id=\"netmap-fullscreen\" aria-pressed=\"false\">Fullscreen</button>" +
      "</div>" +
      "<div class=\"netmap-counts\" id=\"netmap-counts\"></div>" +
      "<input id=\"netmap-search\" type=\"search\" placeholder=\"Search name, account, area, LP, or NAP\" autocomplete=\"off\">" +
      "<div id=\"netmap-search-results\" class=\"netmap-search-results\" hidden></div>" +
      "<div class=\"netmap-filters\">" +
      "<select id=\"netmap-area\"><option value=\"\">All areas</option></select>" +
      "<select id=\"netmap-lp\"><option value=\"\">All LPs</option></select>" +
      "<select id=\"netmap-nap\"><option value=\"\">All NAPs</option></select>" +
      "<select id=\"netmap-status\"><option value=\"\">All statuses</option>" +
      "<option value=\"active\">Active</option><option value=\"new\">Newly Installed</option>" +
      "<option value=\"disconnect\">For Disconnection</option><option value=\"overdue\">Overdue</option>" +
      "<option value=\"disconnected\">Disconnected</option></select>" +
      "</div>" +
      "<div class=\"netmap-layers\">" +
      "<label><input type=\"checkbox\" data-layer=\"servers\" checked> Servers</label>" +
      "<label><input type=\"checkbox\" data-layer=\"lps\" checked> LPs</label>" +
      "<label><input type=\"checkbox\" data-layer=\"naps\" checked> NAPs</label>" +
      "<label><input type=\"checkbox\" data-layer=\"clients\" checked> Clients</label>" +
      "<label><input type=\"checkbox\" data-layer=\"lines\" checked> Fiber Lines</label>" +
      "<label><input type=\"checkbox\" data-layer=\"buildings\" checked> 3D Buildings</label>" +
      "</div>" +
      "<div class=\"netmap-actions\">" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-measure\">Measure Distance</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-missing\">Missing Coordinates (0)</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-add-server\">Add Server</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-add-lp\">Add LP</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-add-nap\">Add NAP</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-draw-area\">Draw area</button>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "<aside class=\"netmap-hud netmap-measure-card\" id=\"netmap-measure-box\" hidden>" +
      cardHead("Measure Distance", "measure") +
      "<div class=\"netmap-card-body netmap-measure\">" +
      "<p id=\"netmap-measure-total\">Total Cable Length: 0 m</p>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-undo\">Undo Point</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-clear-measure\">Clear</button>" +
      "</div>" +
      "</aside>" +
      "<aside class=\"netmap-hud netmap-inspector\" id=\"netmap-inspector\" hidden></aside>" +
      "<div class=\"netmap-banner\" id=\"netmap-banner\" hidden></div>" +
      "<aside class=\"netmap-drawer\" id=\"netmap-drawer\" hidden>" +
      cardHead("Missing Coordinates", "missing", "netmap-drawer-close") +
      "<div class=\"netmap-card-body\">" +
      "<input id=\"netmap-miss-search\" type=\"search\" placeholder=\"Search missing clients\">" +
      "<div class=\"netmap-filters\">" +
      "<select id=\"netmap-miss-area\"><option value=\"\">All areas</option></select>" +
      "<select id=\"netmap-miss-status\"><option value=\"\">All statuses</option></select>" +
      "<select id=\"netmap-miss-lp\"><option value=\"\">All LPs</option></select>" +
      "<select id=\"netmap-miss-nap\"><option value=\"\">All NAPs</option></select>" +
      "</div>" +
      "<div id=\"netmap-miss-list\"></div>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-miss-more\" hidden>Show more</button>" +
      "</div>" +
      "</aside>" +
      "<aside class=\"netmap-hud netmap-legend\" id=\"netmap-legend\">" +
      cardHead("Color Legend", "legend") +
      "<div class=\"netmap-card-body\" id=\"netmap-legend-body\">" +
      "<p><i style=\"background:#1d4ed8\"></i>Server / OLT</p>" +
      "<p><i style=\"background:#7c3aed\"></i>LP</p>" +
      "<p><i style=\"background:#06b6d4\"></i>NAP Box</p>" +
      "<p><i style=\"background:#10b981\"></i>Active Client</p>" +
      "<p><i style=\"background:#f59e0b\"></i><i style=\"background:#ef4444\"></i>Overdue / For Disconnection</p>" +
      "<p><i style=\"background:#38bdf8\"></i>Newly Installed</p>" +
      "<p><i style=\"background:#94a3b8\"></i>Disconnected</p>" +
      "<p><b class=\"netmap-legend-line\"></b>Fiber Lines</p>" +
      "</div>" +
      "</aside>" +
      "</div>" +
      "<div class=\"modal form-modal\" id=\"netmap-form-modal\" hidden><div class=\"modal-card form-modal-card\" role=\"dialog\" aria-modal=\"true\">" +
      "<div class=\"form-modal-head\"><div><h2 id=\"netmap-form-title\">Save</h2><p class=\"muted\" id=\"netmap-form-note\">Click the map or paste coordinates.</p></div>" +
      "<button type=\"button\" class=\"btn secondary form-modal-close\" id=\"netmap-form-close\" aria-label=\"Close\">×</button></div>" +
      "<form id=\"netmap-form\" class=\"grid two\"></form>" +
      "<form id=\"node-form\" hidden></form><form id=\"lp-form\" hidden></form><form id=\"nap-form\" hidden></form><form id=\"area-form\" hidden></form>" +
      "</div></div>" +
      "<p class=\"muted\" id=\"netmap-note\"></p>" +
      "</section>";
  }

  function workspaceEl() {
    return document.querySelector(".netmap-shell");
  }

  function nativeFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
  }

  function isMapFullscreen() {
    var shell = workspaceEl();
    if (!shell) return false;
    return nativeFullscreenElement() === shell || shell.classList.contains("is-map-fullscreen");
  }

  function resizeMapSoon() {
    function resize() {
      if (!state || !state.map) return;
      try { state.map.resize(); } catch (err) {}
    }
    resize();
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(resize);
    setTimeout(resize, 80);
  }

  function syncFullscreenButton() {
    var button = document.getElementById("netmap-fullscreen");
    if (!button) return;
    var on = isMapFullscreen();
    button.textContent = on ? "Exit Fullscreen" : "Fullscreen";
    button.classList.toggle("is-on", on);
    button.setAttribute("aria-pressed", on ? "true" : "false");
  }

  function enterCssFullscreen(shell) {
    if (!shell) return;
    shell.classList.add("is-map-fullscreen");
    document.body.classList.add("netmap-fullscreen-lock");
    syncFullscreenButton();
    resizeMapSoon();
  }

  function exitCssFullscreen() {
    var shell = workspaceEl();
    if (shell) shell.classList.remove("is-map-fullscreen");
    document.body.classList.remove("netmap-fullscreen-lock");
    syncFullscreenButton();
    resizeMapSoon();
  }

  function requestNativeFullscreen(shell) {
    var request = shell.requestFullscreen || shell.webkitRequestFullscreen;
    if (!request) return Promise.reject(new Error("Native fullscreen is unavailable."));
    try {
      var result = request.call(shell);
      if (result && typeof result.then === "function") return result;
      return Promise.resolve();
    } catch (err) {
      return Promise.reject(err);
    }
  }

  function exitNativeFullscreen() {
    var exit = document.exitFullscreen || document.webkitExitFullscreen;
    if (!exit || !nativeFullscreenElement()) return Promise.resolve();
    try {
      var result = exit.call(document);
      if (result && typeof result.then === "function") return result;
      return Promise.resolve();
    } catch (err) {
      return Promise.reject(err);
    }
  }

  function toggleFullscreen() {
    var shell = workspaceEl();
    if (!shell) return;
    if (isMapFullscreen()) {
      if (shell.classList.contains("is-map-fullscreen") && nativeFullscreenElement() !== shell) {
        exitCssFullscreen();
        return;
      }
      exitNativeFullscreen().then(function () {
        exitCssFullscreen();
      }).catch(function () {
        exitCssFullscreen();
      });
      return;
    }
    requestNativeFullscreen(shell).then(function () {
      if (nativeFullscreenElement() === shell) {
        syncFullscreenButton();
        resizeMapSoon();
        return;
      }
      enterCssFullscreen(shell);
    }).catch(function () {
      enterCssFullscreen(shell);
    });
    setTimeout(function () {
      if (!state || isMapFullscreen()) return;
      enterCssFullscreen(shell);
    }, 250);
  }

  function onFullscreenChange() {
    if (!state) return;
    var shell = workspaceEl();
    if (shell && nativeFullscreenElement() === shell) shell.classList.remove("is-map-fullscreen");
    if (!nativeFullscreenElement()) document.body.classList.remove("netmap-fullscreen-lock");
    syncFullscreenButton();
    resizeMapSoon();
  }

  function typingTarget(event) {
    var tag = event && event.target && event.target.tagName ? event.target.tagName.toLowerCase() : "";
    return tag === "input" || tag === "textarea" || tag === "select";
  }

  function closeInspector() {
    var box = document.getElementById("netmap-inspector");
    if (!box) return;
    box.hidden = true;
    box.innerHTML = "";
    box.classList.remove("is-minimized");
    if (state) state.selected = null;
  }

  function setCardMinimized(card, minimized) {
    if (!card) return;
    card.classList.toggle("is-minimized", minimized);
    var button = card.querySelector("[data-minimize]");
    if (!button) return;
    button.textContent = minimized ? "+" : "−";
    button.setAttribute("aria-expanded", minimized ? "false" : "true");
    button.setAttribute("aria-label", minimized ? "Expand" : "Minimize");
    button.setAttribute("title", minimized ? "Expand" : "Minimize");
  }

  function onFullscreenKey(event) {
    if (!event || event.key !== "Escape" || typingTarget(event)) return;
    var inspector = document.getElementById("netmap-inspector");
    if (inspector && !inspector.hidden) {
      closeInspector();
      return;
    }
    var shell = workspaceEl();
    if (shell && shell.classList.contains("is-map-fullscreen") && nativeFullscreenElement() !== shell) {
      exitCssFullscreen();
    }
  }

  function bindFullscreenEvents() {
    if (!state || state.fullscreenBound) return;
    state.fullscreenBound = true;
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    document.addEventListener("keydown", onFullscreenKey);
  }

  function unbindFullscreenEvents() {
    document.removeEventListener("fullscreenchange", onFullscreenChange);
    document.removeEventListener("webkitfullscreenchange", onFullscreenChange);
    document.removeEventListener("keydown", onFullscreenKey);
    var shell = workspaceEl();
    if (shell && nativeFullscreenElement() === shell) {
      exitNativeFullscreen().catch(function () {});
    }
    if (shell) shell.classList.remove("is-map-fullscreen");
    document.body.classList.remove("netmap-fullscreen-lock");
  }

  function destroy() {
    if (!state) return;
    unbindFullscreenEvents();
    if (state.map) {
      try { state.map.remove(); } catch (err) {}
    }
    state = null;
  }

  function mount(host) {
    destroy();
    var rootEl = host.root;
    if (!rootEl) return;
    rootEl.innerHTML = shellHtml();
    state = {
      host: host,
      map: null,
      mode: "3d",
      data: { nodes: [], lps: [], naps: [], customers: [], areas: [] },
      links: { napById: {}, lpById: {}, napFor: {}, lpFor: {} },
      selected: null,
      measureOn: false,
      measure: [],
      placing: null,
      missingShown: PAGE,
      fellBack: false
    };
    bindUi();
    bindFullscreenEvents();
    rootEl.querySelector("#netmap-note").textContent = "Loading Payatas 3D Network Map…";
    var dataReady = loadData();
    loadMapLibre().then(function () {
      if (!state || host.gen !== host.viewGen()) return;
      return startMap();
    }).then(function () {
      return dataReady;
    }).then(function () {
      if (!state || host.gen !== host.viewGen()) return;
      if (state.map && state.map.isStyleLoaded()) paintLayers();
    }).catch(function (error) {
      host.flash(host.errText(error));
      var note = document.getElementById("netmap-note");
      if (note) note.textContent = "The 3D map could not start. " + host.errText(error);
    });
  }

  function startMap() {
    var maplibregl = root.maplibregl;
    var map = new maplibregl.Map({
      container: "netmap-canvas",
      style: STYLE_3D,
      center: PAYATAS,
      zoom: 15.5,
      pitch: 55,
      bearing: -25,
      attributionControl: true
    });
    state.map = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    var styleTimer = setTimeout(function () {
      if (!state || state.fellBack || map.isStyleLoaded()) return;
      state.fellBack = true;
      map.setStyle(osmStyle());
      var note = document.getElementById("netmap-note");
      if (note) note.textContent = "Vector tiles did not load. Showing OpenStreetMap so the map stays visible.";
    }, 12000);
    map.on("load", function () {
      clearTimeout(styleTimer);
      map.resize();
      addBuildingLayer();
      ensureSources();
      if (state.data.customers.length) paintLayers();
    });
    map.on("style.load", function () {
      if (!state || state.map !== map) return;
      addBuildingLayer();
      ensureSources();
      if (state.data.customers.length) paintLayers();
      applyModeView();
    });
    map.on("click", onMapClick);
    return Promise.resolve();
  }

  function addBuildingLayer() {
    var map = state.map;
    if (!map || !map.getSource("openmaptiles") || map.getLayer("netmap-buildings")) return;
    try {
      map.addLayer({
        id: "netmap-buildings",
        source: "openmaptiles",
        "source-layer": "building",
        type: "fill-extrusion",
        minzoom: 14,
        paint: {
          "fill-extrusion-color": "#dbe7f3",
          "fill-extrusion-height": ["coalesce", ["get", "render_height"], ["get", "height"], 10],
          "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
          "fill-extrusion-opacity": 0.78
        }
      });
    } catch (err) {}
  }

  function firstOverlayLayer() {
    var map = state.map;
    var ids = ["netmap-lines", "netmap-clusters", "netmap-servers", "netmap-lps", "netmap-naps"];
    for (var i = 0; i < ids.length; i++) {
      if (map.getLayer(ids[i])) return ids[i];
    }
    return undefined;
  }

  function addSatelliteLayers() {
    var map = state.map;
    if (!map) return;
    if (!map.getSource("netmap-sat")) {
      map.addSource("netmap-sat", {
        type: "raster",
        tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
        tileSize: 256,
        attribution: "Esri"
      });
    }
    if (!map.getSource("netmap-sat-labels")) {
      map.addSource("netmap-sat-labels", {
        type: "raster",
        tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}"],
        tileSize: 256
      });
    }
    var before = firstOverlayLayer();
    var visible = state.mode === "sat" ? "visible" : "none";
    if (!map.getLayer("netmap-sat")) {
      map.addLayer({ id: "netmap-sat", type: "raster", source: "netmap-sat", layout: { visibility: visible } }, before);
    }
    if (!map.getLayer("netmap-sat-labels")) {
      map.addLayer({ id: "netmap-sat-labels", type: "raster", source: "netmap-sat-labels", layout: { visibility: visible } }, before);
    }
  }

  function ensureSources() {
    var map = state.map;
    addSatelliteLayers();
    if (!map.getSource("netmap-clients")) {
      map.addSource("netmap-clients", { type: "geojson", data: featureCollection([]), cluster: true, clusterRadius: 42, clusterMaxZoom: 16 });
      map.addLayer({
        id: "netmap-clusters",
        type: "circle",
        source: "netmap-clients",
        filter: ["has", "point_count"],
        paint: { "circle-color": "#0f766e", "circle-radius": ["step", ["get", "point_count"], 16, 25, 20, 80, 26], "circle-opacity": 0.88 }
      });
      map.addLayer({
        id: "netmap-cluster-count",
        type: "symbol",
        source: "netmap-clients",
        filter: ["has", "point_count"],
        layout: { "text-field": ["get", "point_count_abbreviated"], "text-size": 12 },
        paint: { "text-color": "#ffffff" }
      });
      map.addLayer({
        id: "netmap-client-points",
        type: "circle",
        source: "netmap-clients",
        filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-color": ["get", "color"],
          "circle-radius": 6,
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff"
        }
      });
    }
    ["servers", "lps", "naps", "lines", "measure"].forEach(function (name) {
      if (!map.getSource("netmap-" + name)) map.addSource("netmap-" + name, { type: "geojson", data: featureCollection([]) });
    });
    if (!map.getLayer("netmap-lines")) {
      map.addLayer({
        id: "netmap-lines",
        type: "line",
        source: "netmap-lines",
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["get", "width"],
          "line-dasharray": ["case", ["==", ["get", "dash"], 1], ["literal", [2, 2]], ["literal", [1, 0]]]
        }
      });
    }
    if (!map.getLayer("netmap-servers")) {
      map.addLayer({ id: "netmap-servers", type: "circle", source: "netmap-servers", paint: { "circle-color": "#1d4ed8", "circle-radius": 11, "circle-stroke-width": 3, "circle-stroke-color": "#ffffff" } });
      map.addLayer({ id: "netmap-server-label", type: "symbol", source: "netmap-servers", layout: { "text-field": ["get", "label"], "text-size": 11, "text-offset": [0, 1.3] }, paint: { "text-color": "#1e3a8a", "text-halo-color": "#ffffff", "text-halo-width": 1.2 } });
    }
    if (!map.getLayer("netmap-lps")) {
      map.addLayer({ id: "netmap-lps", type: "circle", source: "netmap-lps", paint: { "circle-color": "#7c3aed", "circle-radius": 9, "circle-stroke-width": 2, "circle-stroke-color": "#ffffff" } });
      map.addLayer({ id: "netmap-lp-label", type: "symbol", source: "netmap-lps", layout: { "text-field": ["get", "label"], "text-size": 11, "text-offset": [0, 1.2] }, paint: { "text-color": "#5b21b6", "text-halo-color": "#ffffff", "text-halo-width": 1.2 } });
    }
    if (!map.getLayer("netmap-naps")) {
      map.addLayer({ id: "netmap-naps", type: "circle", source: "netmap-naps", paint: { "circle-color": "#06b6d4", "circle-radius": 8, "circle-stroke-width": 2, "circle-stroke-color": "#ffffff" } });
      map.addLayer({ id: "netmap-nap-label", type: "symbol", source: "netmap-naps", layout: { "text-field": ["get", "label"], "text-size": 10, "text-offset": [0, 1.15] }, paint: { "text-color": "#0e7490", "text-halo-color": "#ffffff", "text-halo-width": 1.2 } });
    }
    if (!map.getLayer("netmap-measure-line")) {
      map.addLayer({ id: "netmap-measure-line", type: "line", source: "netmap-measure", paint: { "line-color": "#a855f7", "line-width": 4 } });
      map.addLayer({ id: "netmap-measure-label", type: "symbol", source: "netmap-measure", filter: ["==", ["get", "kind"], "label"], layout: { "text-field": ["get", "label"], "text-size": 12 }, paint: { "text-color": "#6d28d9", "text-halo-color": "#ffffff", "text-halo-width": 1.4 } });
    }
  }

  function loadData() {
    var host = state.host;
    var db = host.db;
    return Promise.all([
      quiet(db.from("network_nodes").select("*")),
      host.allRows(function (from, to) {
        return db.from("customers").select("id, name, account_number, stage, latitude, longitude, area, investor_id, plan, plan_speed, for_disconnection, lp_id, nap_id, lp, nap, account_status, balance_status, pin_loc").order("id").range(from, to);
      }, host.gen).then(function (result) {
        if (!result.error) return result.data || [];
        return host.allRows(function (from, to) {
          return db.from("customers").select("id, name, account_number, stage, latitude, longitude, area, for_disconnection, account_status, balance_status, pin_loc, lp, nap").order("id").range(from, to);
        }, host.gen).then(function (fallback) { return fallback.error ? [] : (fallback.data || []); });
      }),
      quiet(db.from("distribution_points").select("*")),
      quiet(db.from("nap_boxes").select("*")),
      quiet(db.from("area_polygons").select("*"))
    ]).then(function (parts) {
      if (!state || host.gen !== host.viewGen()) return;
      var customers = (parts[1] || []).filter(function (row) {
        return !host.isArchived(row) && !excludedClient(row);
      });
      state.data = { nodes: parts[0] || [], customers: customers, lps: parts[2] || [], naps: parts[3] || [], areas: parts[4] || [] };
      indexLinks();
      fillFilters();
      paintLayers();
      paintCounts();
      paintMissing();
      var note = document.getElementById("netmap-note");
      if (note && !state.fellBack) note.textContent = "Payatas 3D Network Map. Distances use the Haversine formula.";
    });
  }

  function indexLinks() {
    var napById = {};
    var lpById = {};
    state.data.naps.forEach(function (row) { napById[row.id] = row; });
    state.data.lps.forEach(function (row) { lpById[row.id] = row; });
    var napFor = {};
    var lpFor = {};
    state.data.customers.forEach(function (row) {
      var nap = (row.nap_id && napById[row.nap_id]) || findByCode(state.data.naps, row.nap);
      var lp = (row.lp_id && lpById[row.lp_id]) || findByCode(state.data.lps, row.lp) || (nap && nap.lp_id && lpById[nap.lp_id]) || null;
      napFor[row.id] = nap;
      lpFor[row.id] = lp;
    });
    state.links = { napById: napById, lpById: lpById, napFor: napFor, lpFor: lpFor };
  }

  function fillFilters() {
    var areas = [];
    state.data.customers.forEach(function (row) {
      if (row.area && areas.indexOf(row.area) === -1) areas.push(row.area);
    });
    areas.sort();
    var areaHtml = "<option value=\"\">All areas</option>" + areas.map(function (name) { return "<option value=\"" + esc(name) + "\">" + esc(name) + "</option>"; }).join("");
    document.getElementById("netmap-area").innerHTML = areaHtml;
    document.getElementById("netmap-miss-area").innerHTML = areaHtml;
    document.getElementById("netmap-lp").innerHTML = "<option value=\"\">All LPs</option>" + state.data.lps.map(function (row) {
      return "<option value=\"" + esc(row.id) + "\">" + esc((row.code || "") + " · " + (row.name || "")) + "</option>";
    }).join("");
    document.getElementById("netmap-nap").innerHTML = "<option value=\"\">All NAPs</option>" + state.data.naps.map(function (row) {
      return "<option value=\"" + esc(row.id) + "\">" + esc((row.code || "") + " · " + (row.name || "")) + "</option>";
    }).join("");
    document.getElementById("netmap-miss-lp").innerHTML = document.getElementById("netmap-lp").innerHTML;
    document.getElementById("netmap-miss-nap").innerHTML = document.getElementById("netmap-nap").innerHTML;
    var statuses = [];
    state.data.customers.forEach(function (row) {
      var label = String(row.account_status || "").trim();
      if (label && statuses.indexOf(label) === -1) statuses.push(label);
    });
    document.getElementById("netmap-miss-status").innerHTML = "<option value=\"\">All statuses</option>" + statuses.map(function (label) {
      return "<option value=\"" + esc(label) + "\">" + esc(label) + "</option>";
    }).join("");
  }

  function visibleClients() {
    var q = (document.getElementById("netmap-search").value || "").trim().toLowerCase();
    var area = document.getElementById("netmap-area").value;
    var lpId = document.getElementById("netmap-lp").value;
    var napId = document.getElementById("netmap-nap").value;
    var status = document.getElementById("netmap-status").value;
    return state.data.customers.filter(function (row) {
      if (!hasCoord(row)) return false;
      var tone = clientTone(row);
      var lp = state.links.lpFor[row.id];
      var nap = state.links.napFor[row.id];
      if (area && row.area !== area) return false;
      if (lpId && (!lp || lp.id !== lpId)) return false;
      if (napId && (!nap || nap.id !== napId)) return false;
      if (status && tone.key !== status) return false;
      if (!q) return true;
      var blob = [row.name, row.account_number, row.area, row.lp, row.nap, lp && lp.code, lp && lp.name, nap && nap.code, nap && nap.name].join(" ").toLowerCase();
      return blob.indexOf(q) !== -1;
    });
  }

  function layerOn(name) {
    var box = document.querySelector("[data-layer=\"" + name + "\"]");
    return !box || box.checked;
  }

  function paintLayers() {
    var map = state.map;
    if (!map || !map.getSource("netmap-clients")) return;
    var clients = visibleClients();
    map.getSource("netmap-clients").setData(featureCollection(clients.map(function (row) {
      var tone = clientTone(row);
      return pointFeature(row, { id: row.id, kind: "client", color: tone.color, label: row.name || "Client" });
    })));
    map.getSource("netmap-servers").setData(featureCollection(state.data.nodes.filter(hasCoord).map(function (row) {
      return pointFeature(row, { id: row.id, kind: "server", label: (row.node_type || "Server") + " " + (row.name || "") });
    })));
    map.getSource("netmap-lps").setData(featureCollection(state.data.lps.filter(hasCoord).map(function (row) {
      return pointFeature(row, { id: row.id, kind: "lp", label: row.code || row.name || "LP" });
    })));
    var used = {};
    state.data.customers.forEach(function (row) {
      var nap = state.links.napFor[row.id];
      if (nap) used[nap.id] = (used[nap.id] || 0) + 1;
    });
    state.used = used;
    map.getSource("netmap-naps").setData(featureCollection(state.data.naps.filter(hasCoord).map(function (row) {
      return pointFeature(row, { id: row.id, kind: "nap", label: (row.code || "NAP") + " " + (used[row.id] || 0) + "/" + (row.port_capacity || "–") });
    })));
    var lines = [];
    if (layerOn("lines")) {
      state.data.naps.forEach(function (nap) {
        var lp = nap.lp_id && state.links.lpById[nap.lp_id];
        if (lp && hasCoord(lp) && hasCoord(nap)) lines.push(lineFeature(lp, nap, { color: "#7c3aed", width: 2.4, dash: 0 }));
      });
      clients.forEach(function (row) {
        var nap = state.links.napFor[row.id];
        var lp = state.links.lpFor[row.id];
        if (nap && hasCoord(nap)) lines.push(lineFeature(nap, row, { color: "#06b6d4", width: 1.4, dash: 0 }));
        else if (lp && hasCoord(lp)) lines.push(lineFeature(lp, row, { color: "#7c3aed", width: 1.2, dash: 1 }));
      });
      state.data.lps.forEach(function (lp) {
        var server = nearest(state.data.nodes.filter(hasCoord), lp);
        if (server && hasCoord(lp)) lines.push(lineFeature(lp, server.row, { color: "#1d4ed8", width: 2, dash: 1 }));
      });
    }
    map.getSource("netmap-lines").setData(featureCollection(lines));
    setLayerVisible("netmap-clusters", layerOn("clients"));
    setLayerVisible("netmap-cluster-count", layerOn("clients"));
    setLayerVisible("netmap-client-points", layerOn("clients"));
    setLayerVisible("netmap-servers", layerOn("servers"));
    setLayerVisible("netmap-server-label", layerOn("servers"));
    setLayerVisible("netmap-lps", layerOn("lps"));
    setLayerVisible("netmap-lp-label", layerOn("lps"));
    setLayerVisible("netmap-naps", layerOn("naps"));
    setLayerVisible("netmap-nap-label", layerOn("naps"));
    setLayerVisible("netmap-lines", layerOn("lines"));
    setLayerVisible("netmap-sat", state.mode === "sat");
    setLayerVisible("netmap-sat-labels", state.mode === "sat");
    setLayerVisible("netmap-buildings", layerOn("buildings") && state.mode === "3d");
    paintMeasure();
  }

  function setLayerVisible(id, on) {
    if (state.map && state.map.getLayer(id)) state.map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
  }

  function paintCounts() {
    var mapped = state.data.customers.filter(hasCoord).length;
    var missing = missingClients().length;
    document.getElementById("netmap-counts").innerHTML =
      "<span>Servers <strong>" + state.data.nodes.length + "</strong></span>" +
      "<span>LPs <strong>" + state.data.lps.length + "</strong></span>" +
      "<span>NAPs <strong>" + state.data.naps.length + "</strong></span>" +
      "<span>Mapped Clients <strong>" + mapped + "</strong></span>" +
      "<span>Missing Coordinates <strong>" + missing + "</strong></span>";
    document.getElementById("netmap-missing").textContent = "Missing Coordinates (" + missing + ")";
  }

  function missingClients() {
    return state.data.customers.filter(function (row) { return !hasCoord(row); });
  }

  function searchMatches() {
    var q = (document.getElementById("netmap-search").value || "").trim().toLowerCase();
    if (!q || !state) return [];
    return state.data.customers.filter(function (row) {
      var lp = state.links.lpFor[row.id];
      var nap = state.links.napFor[row.id];
      var blob = [row.name, row.account_number, row.area, row.lp, row.nap, lp && lp.code, lp && lp.name, nap && nap.code, nap && nap.name].join(" ").toLowerCase();
      return blob.indexOf(q) !== -1;
    });
  }

  function hideSearchResults() {
    var box = document.getElementById("netmap-search-results");
    if (box) box.hidden = true;
  }

  function paintSearchResults() {
    var input = document.getElementById("netmap-search");
    var box = document.getElementById("netmap-search-results");
    if (!input || !box) return;
    var q = (input.value || "").trim();
    if (!q) {
      box.hidden = true;
      box.innerHTML = "";
      return;
    }
    var matches = searchMatches();
    var shown = matches.slice(0, 20);
    box.hidden = false;
    box.innerHTML = shown.map(function (row) {
      var tone = clientTone(row);
      return "<button type=\"button\" class=\"netmap-search-hit\" data-search-id=\"" + esc(row.id) + "\">" +
        "<strong>" + esc(row.name || "Unnamed") + "</strong>" +
        "<span>" + esc(row.account_number || "No account") + " · " + esc(tone.label) +
        (hasCoord(row) ? "" : " · No GPS") + "</span></button>";
    }).join("") + (matches.length > 20 ? "<p class=\"netmap-search-more\">" + matches.length + " matches</p>" : "") +
      (matches.length ? "" : "<p class=\"netmap-search-more\">No matching clients.</p>");
    box.querySelectorAll("[data-search-id]").forEach(function (button) {
      button.onclick = function () { chooseSearchClient(button.getAttribute("data-search-id")); };
    });
  }

  function chooseSearchClient(id) {
    var row = state.data.customers.filter(function (item) { return item.id === id; })[0];
    if (!row) return;
    hideSearchResults();
    if (!hasCoord(row)) {
      beginPlace(row.id);
      return;
    }
    var clientsBox = document.querySelector("[data-layer=\"clients\"]");
    if (clientsBox && !clientsBox.checked) {
      clientsBox.checked = true;
      paintLayers();
    }
    if (state.map) {
      state.map.flyTo({
        center: [Number(row.longitude), Number(row.latitude)],
        zoom: Math.max(state.map.getZoom(), 18.5),
        speed: 1.4,
        essential: true,
        pitch: state.map.getPitch(),
        bearing: state.map.getBearing()
      });
    }
    openInspector("client", row.id);
  }

  function chooseFirstMappedMatch() {
    var match = searchMatches().filter(hasCoord)[0];
    if (match) chooseSearchClient(match.id);
  }

  function filteredMissing() {
    var q = (document.getElementById("netmap-miss-search").value || "").trim().toLowerCase();
    var area = document.getElementById("netmap-miss-area").value;
    var status = document.getElementById("netmap-miss-status").value;
    var lpId = document.getElementById("netmap-miss-lp").value;
    var napId = document.getElementById("netmap-miss-nap").value;
    return missingClients().filter(function (row) {
      var lp = state.links.lpFor[row.id];
      var nap = state.links.napFor[row.id];
      if (area && row.area !== area) return false;
      if (status && String(row.account_status || "") !== status) return false;
      if (lpId && (!lp || lp.id !== lpId)) return false;
      if (napId && (!nap || nap.id !== napId)) return false;
      if (!q) return true;
      return [row.name, row.account_number, row.lp, row.nap, row.area].join(" ").toLowerCase().indexOf(q) !== -1;
    });
  }

  function paintMissing() {
    var rows = filteredMissing();
    var shown = rows.slice(0, state.missingShown);
    document.getElementById("netmap-miss-list").innerHTML = shown.map(function (row) {
      return "<article class=\"netmap-miss-row\"><div><strong>" + esc(row.name || "Unnamed") + "</strong>" +
        "<p class=\"muted\">" + esc(row.account_number || "No account") + " · " + esc(row.account_status || "No status") +
        " · " + esc(row.area || "No area") + "</p></div>" +
        "<button type=\"button\" class=\"btn\" data-pin=\"" + esc(row.id) + "\">Pin on Map</button></article>";
    }).join("") || "<p class=\"muted\">No clients are missing coordinates in this filter.</p>";
    var more = document.getElementById("netmap-miss-more");
    more.hidden = rows.length <= state.missingShown;
    document.querySelectorAll("[data-pin]").forEach(function (button) {
      button.onclick = function () { beginPlace(button.getAttribute("data-pin")); };
    });
  }

  function beginPlace(id) {
    var row = state.data.customers.filter(function (item) { return item.id === id; })[0];
    if (!row) return;
    state.placing = { kind: "client", row: row };
    state.measureOn = false;
    var banner = document.getElementById("netmap-banner");
    banner.hidden = false;
    banner.innerHTML = "<strong>Click on the map to set location for " + esc(row.name || "this client") + "</strong>" +
      "<input id=\"netmap-paste\" placeholder=\"Paste a Google Maps link or lat, lng\">" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-paste-go\">Use pasted location</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-gps\">Use My GPS</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-place-cancel\">Cancel</button>";
    document.getElementById("netmap-drawer").hidden = true;
    document.getElementById("netmap-paste-go").onclick = function () {
      var parsed = parseLatLng(document.getElementById("netmap-paste").value);
      if (!parsed) return state.host.flash("Paste a Google Maps link or lat, lng.");
      saveClientPin(row, parsed.lat, parsed.lng);
    };
    document.getElementById("netmap-gps").onclick = function () { useGps(function (lat, lng) { saveClientPin(row, lat, lng); }); };
    document.getElementById("netmap-place-cancel").onclick = cancelPlace;
  }

  function cancelPlace() {
    state.placing = null;
    var banner = document.getElementById("netmap-banner");
    if (banner) banner.hidden = true;
  }

  function saveClientPin(row, lat, lng) {
    var patch = { latitude: lat, longitude: lng };
    if (!String(row.pin_loc || "").trim()) patch.pin_loc = lat + ", " + lng;
    state.host.db.from("customers").update(patch).eq("id", row.id).then(function (saved) {
      if (saved.error) return state.host.flash(state.host.errText(saved.error));
      row.latitude = lat;
      row.longitude = lng;
      if (patch.pin_loc) row.pin_loc = patch.pin_loc;
      cancelPlace();
      indexLinks();
      paintLayers();
      paintCounts();
      paintMissing();
      state.map.flyTo({ center: [lng, lat], zoom: 17 });
      state.host.flash("Location saved for " + (row.name || "client") + ".", true);
    });
  }

  function useGps(done) {
    if (!navigator.geolocation) return state.host.flash("This browser has no location.");
    navigator.geolocation.getCurrentPosition(function (pos) {
      done(pos.coords.latitude, pos.coords.longitude);
    }, function () { state.host.flash("Location was blocked."); });
  }

  function onMapClick(event) {
    if (!state) return;
    if (state.placing && state.placing.kind === "client") {
      saveClientPin(state.placing.row, event.lngLat.lat, event.lngLat.lng);
      return;
    }
    if (state.placing && state.placing.kind === "area") {
      state.areaPoints = state.areaPoints || [];
      state.areaPoints.push({ lat: event.lngLat.lat, lng: event.lngLat.lng });
      var count = document.getElementById("nm-area-count");
      if (count) count.textContent = state.areaPoints.length + " corners. Click the map to add more.";
      return;
    }
    if (state.placing && state.placing.kind !== "client") {
      openForm(state.placing.kind, state.placing.row, event.lngLat.lat, event.lngLat.lng);
      return;
    }
    if (state.measureOn) {
      state.measure.push({ lat: event.lngLat.lat, lng: event.lngLat.lng });
      paintMeasure();
      return;
    }
    var hits = state.map.queryRenderedFeatures(event.point, {
      layers: ["netmap-client-points", "netmap-naps", "netmap-lps", "netmap-servers", "netmap-clusters"].filter(function (id) {
        return state.map.getLayer(id);
      })
    });
    if (!hits.length) return;
    var hit = hits[0];
    if (hit.layer.id === "netmap-clusters") {
      state.map.easeTo({ center: hit.geometry.coordinates, zoom: state.map.getZoom() + 2 });
      return;
    }
    openInspector(hit.properties.kind, hit.properties.id);
  }

  function showInspector(title, bodyHtml) {
    var box = document.getElementById("netmap-inspector");
    box.hidden = false;
    box.classList.remove("is-minimized");
    box.innerHTML = cardHead(title, "inspector", "netmap-inspector-close") +
      "<div class=\"netmap-card-body\">" + bodyHtml + "</div>";
    var close = document.getElementById("netmap-inspector-close");
    if (close) close.onclick = closeInspector;
  }

  function openInspector(kind, id) {
    var html = "";
    if (state) state.selected = { kind: kind, id: id };
    if (kind === "client") {
      var row = state.data.customers.filter(function (item) { return item.id === id; })[0];
      if (!row) return;
      var nap = state.links.napFor[row.id];
      var lp = state.links.lpFor[row.id];
      var server = nearest(state.data.nodes.filter(hasCoord), row);
      var tone = clientTone(row);
      html = "<p>" + esc(row.account_number || "No account") + " · " + esc(tone.label) + "</p>" +
        "<p>NAP: " + esc(nap ? (nap.code || nap.name) : "Not linked") + " · " + formatDistance(nap ? haversine(row, nap) : null) + "</p>" +
        "<p>LP: " + esc(lp ? (lp.code || lp.name) : "Not linked") + " · " + formatDistance(lp ? haversine(row, lp) : null) + "</p>" +
        "<p>Nearest Server: " + esc(server ? (server.row.name || "Server") : "None") + " · " + formatDistance(server && server.meters) + "</p>" +
        "<button type=\"button\" class=\"btn\" id=\"netmap-open-master\">Open in Masterlist</button> " +
        "<button type=\"button\" class=\"btn secondary\" id=\"netmap-move-pin\">Edit / Move Pin</button>";
      showInspector(esc(row.name || "Client"), html);
      document.getElementById("netmap-open-master").onclick = function () { state.host.openMasterlist(row.id); };
      document.getElementById("netmap-move-pin").onclick = function () { beginPlace(row.id); };
      return;
    }
    if (kind === "nap" || kind === "lp") {
      var list = kind === "nap" ? state.data.naps : state.data.lps;
      var node = list.filter(function (item) { return item.id === id; })[0];
      if (!node) return;
      var clients = state.data.customers.filter(function (row) {
        var link = kind === "nap" ? state.links.napFor[row.id] : state.links.lpFor[row.id];
        return link && link.id === node.id && hasCoord(row);
      });
      var drops = clients.map(function (row) { return haversine(node, row); }).filter(function (item) { return item != null; });
      var avg = drops.length ? drops.reduce(function (sum, item) { return sum + item; }, 0) / drops.length : null;
      var max = drops.length ? Math.max.apply(null, drops) : null;
      var parent = kind === "nap" ? (node.lp_id && state.links.lpById[node.lp_id]) : (nearest(state.data.nodes.filter(hasCoord), node) || {}).row;
      html = "<p>" + esc(node.name || "") + "</p>" +
        "<p>Connected clients: " + clients.length + "</p>" +
        (kind === "nap" ? "<p>Ports: " + (state.used[node.id] || 0) + " / " + (node.port_capacity || "—") + "</p>" : "") +
        "<p>Distance to " + (kind === "nap" ? "LP" : "Server") + ": " + formatDistance(parent ? haversine(node, parent) : null) + "</p>" +
        "<p>Average drop: " + formatDistance(avg) + "</p>" +
        "<p>Max drop: " + formatDistance(max) + "</p>" +
        "<button type=\"button\" class=\"btn secondary\" id=\"netmap-edit-node\">Edit / Move Pin</button> " +
        "<button type=\"button\" class=\"btn secondary\" id=\"netmap-del-node\">Delete</button>";
      showInspector(esc((kind === "nap" ? "NAP " : "LP ") + (node.code || node.name || "")), html);
      document.getElementById("netmap-edit-node").onclick = function () { beginAssetPlace(kind, node); };
      document.getElementById("netmap-del-node").onclick = function () { deleteAsset(kind, node.id); };
      return;
    }
    var server = state.data.nodes.filter(function (item) { return item.id === id; })[0];
    if (!server) return;
    showInspector(esc(server.name || "Server"), "<p>" + esc(server.node_type || "OLT") + "</p>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-edit-node\">Edit / Move Pin</button> " +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-del-node\">Delete</button>");
    document.getElementById("netmap-edit-node").onclick = function () { beginAssetPlace("server", server); };
    document.getElementById("netmap-del-node").onclick = function () { deleteAsset("server", server.id); };
  }

  function paintMeasure() {
    var map = state.map;
    if (!map || !map.getSource("netmap-measure")) return;
    var features = [];
    var total = 0;
    if (state.measure.length > 1) {
      features.push({
        type: "Feature",
        geometry: { type: "LineString", coordinates: state.measure.map(function (pt) { return [pt.lng, pt.lat]; }) },
        properties: { kind: "line" }
      });
    }
    state.measure.forEach(function (pt, index) {
      var label = String(index + 1);
      if (index > 0) {
        var meters = haversine(state.measure[index - 1], pt);
        total += meters || 0;
        label += " · " + formatDistance(meters);
      }
      features.push(pointFeature({ latitude: pt.lat, longitude: pt.lng }, { kind: "label", label: label }));
    });
    map.getSource("netmap-measure").setData(featureCollection(features));
    var totalEl = document.getElementById("netmap-measure-total");
    if (totalEl) totalEl.textContent = "Total Cable Length: " + formatDistance(total);
  }

  function applyModeView() {
    var map = state && state.map;
    if (!map) return;
    var sat = state.mode === "sat";
    setLayerVisible("netmap-sat", sat);
    setLayerVisible("netmap-sat-labels", sat);
    setLayerVisible("netmap-buildings", !sat && state.mode === "3d" && layerOn("buildings"));
    if (state.mode === "2d") map.easeTo({ pitch: 0, bearing: 0, duration: 400 });
    else if (state.mode === "sat") map.easeTo({ pitch: 45, bearing: -25, duration: 400 });
    else map.easeTo({ pitch: 55, bearing: -25, duration: 400 });
  }

  function setMode(mode) {
    state.mode = mode;
    document.querySelectorAll("#netmap-modes button[data-mode]").forEach(function (button) {
      button.classList.toggle("is-on", button.getAttribute("data-mode") === mode);
    });
    applyModeView();
  }

  function beginAssetPlace(kind, row) {
    state.placing = { kind: kind, row: row || null };
    var banner = document.getElementById("netmap-banner");
    banner.hidden = false;
    banner.innerHTML = "<strong>Click on the map to place this " + esc(kind) + "</strong>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"netmap-place-cancel\">Cancel</button>";
    document.getElementById("netmap-place-cancel").onclick = cancelPlace;
  }

  function openForm(kind, row, lat, lng) {
    var modal = document.getElementById("netmap-form-modal");
    var form = document.getElementById("netmap-form");
    var title = document.getElementById("netmap-form-title");
    modal.hidden = false;
    if (kind === "server") {
      title.textContent = row ? "Edit Server" : "Add Server";
      form.innerHTML = field("Type", "<select id=\"nm-type\"><option>OLT</option><option>LCP</option><option>NAP</option><option>CLOSURE</option><option>POLE</option><option>OTHER</option></select>") +
        field("Name", "<input id=\"nm-name\" required>") +
        field("Ports", "<input id=\"nm-ports\" type=\"number\" min=\"0\">") +
        field("Notes", "<input id=\"nm-notes\">") + coordFields(lat, lng) + saveButtons();
      if (row) {
        document.getElementById("nm-type").value = row.node_type || "OLT";
        document.getElementById("nm-name").value = row.name || "";
        document.getElementById("nm-ports").value = row.ports || "";
        document.getElementById("nm-notes").value = row.notes || "";
      }
    } else if (kind === "lp") {
      title.textContent = row ? "Edit LP" : "Add LP";
      form.innerHTML = field("Code", "<input id=\"nm-code\" required>") + field("Name", "<input id=\"nm-name\" required>") +
        field("Area", "<input id=\"nm-area\">") + field("Port capacity", "<input id=\"nm-ports\" type=\"number\" min=\"0\">") +
        coordFields(lat, lng) + saveButtons();
      if (row) {
        document.getElementById("nm-code").value = row.code || "";
        document.getElementById("nm-name").value = row.name || "";
        document.getElementById("nm-area").value = row.area || "";
        document.getElementById("nm-ports").value = row.port_capacity || "";
      }
    } else if (kind === "nap") {
      title.textContent = row ? "Edit NAP" : "Add NAP";
      form.innerHTML = field("Parent LP", "<select id=\"nm-lp\">" + state.data.lps.map(function (lp) {
        return "<option value=\"" + esc(lp.id) + "\">" + esc(lp.code + " · " + lp.name) + "</option>";
      }).join("") + "</select>") +
        field("Code", "<input id=\"nm-code\" required>") + field("Name", "<input id=\"nm-name\" required>") +
        field("Port capacity", "<input id=\"nm-ports\" type=\"number\" min=\"1\" value=\"8\">") +
        coordFields(lat, lng) + saveButtons();
      if (row) {
        document.getElementById("nm-lp").value = row.lp_id || "";
        document.getElementById("nm-code").value = row.code || "";
        document.getElementById("nm-name").value = row.name || "";
        document.getElementById("nm-ports").value = row.port_capacity || 8;
      }
    } else {
      title.textContent = "Draw area";
      form.innerHTML = "<p class=\"muted\" id=\"nm-area-count\">" + state.areaPoints.length + " corners. Click the map to add more.</p>" +
        field("Area name", "<input id=\"nm-name\" required>") + saveButtons();
    }
    form.onsubmit = function (event) {
      event.preventDefault();
      saveForm(kind, row);
    };
    if (kind !== "area") cancelPlace();
  }

  function field(label, control) {
    return "<div class=\"field\"><label>" + esc(label) + "</label>" + control + "</div>";
  }

  function coordFields(lat, lng) {
    return field("Latitude", "<input id=\"nm-lat\" value=\"" + esc(lat) + "\">") +
      field("Longitude", "<input id=\"nm-lng\" value=\"" + esc(lng) + "\">") +
      "<div class=\"field\"><label>Google Maps link or lat, lng</label><input id=\"nm-paste\" placeholder=\"Paste a link or 14.71, 121.10\"></div>" +
      "<div class=\"actions\"><button type=\"button\" class=\"btn secondary\" id=\"nm-paste-go\">Use pasted location</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"nm-gps\">Use My GPS</button></div>";
  }

  function saveButtons() {
    return "<div class=\"actions\"><button class=\"btn\" type=\"submit\">Save</button></div>";
  }

  function readCoords() {
    var pasted = parseLatLng((document.getElementById("nm-paste") || {}).value);
    if (pasted) return pasted;
    return { lat: Number(document.getElementById("nm-lat").value), lng: Number(document.getElementById("nm-lng").value) };
  }

  function saveForm(kind, row) {
    var db = state.host.db;
    if (kind === "area") {
      if (!state.areaPoints || state.areaPoints.length < 3) return state.host.flash("Add at least 3 corners.");
      db.from("area_polygons").insert({
        area_name: document.getElementById("nm-name").value.trim(),
        path: state.areaPoints
      }).then(afterSave);
      return;
    }
    var coords = readCoords();
    if (!isFinite(coords.lat) || !isFinite(coords.lng)) return state.host.flash("Set a map location first.");
    var query;
    if (kind === "server") {
      var node = {
        node_type: document.getElementById("nm-type").value,
        name: document.getElementById("nm-name").value.trim(),
        ports: document.getElementById("nm-ports").value === "" ? null : Number(document.getElementById("nm-ports").value),
        notes: document.getElementById("nm-notes").value.trim() || null,
        latitude: coords.lat,
        longitude: coords.lng
      };
      query = row ? db.from("network_nodes").update(node).eq("id", row.id) : db.from("network_nodes").insert(node);
    } else if (kind === "lp") {
      var lp = {
        code: document.getElementById("nm-code").value.trim(),
        name: document.getElementById("nm-name").value.trim(),
        area: document.getElementById("nm-area").value.trim() || null,
        port_capacity: document.getElementById("nm-ports").value === "" ? null : Number(document.getElementById("nm-ports").value),
        latitude: coords.lat,
        longitude: coords.lng
      };
      query = row ? db.from("distribution_points").update(lp).eq("id", row.id) : db.from("distribution_points").insert(lp);
    } else {
      var nap = {
        lp_id: document.getElementById("nm-lp").value || null,
        code: document.getElementById("nm-code").value.trim(),
        name: document.getElementById("nm-name").value.trim(),
        port_capacity: document.getElementById("nm-ports").value === "" ? null : Number(document.getElementById("nm-ports").value),
        latitude: coords.lat,
        longitude: coords.lng
      };
      query = row ? db.from("nap_boxes").update(nap).eq("id", row.id) : db.from("nap_boxes").insert(nap);
    }
    query.then(afterSave);
  }

  function afterSave(result) {
    if (result && result.error) return state.host.flash(state.host.errText(result.error));
    document.getElementById("netmap-form-modal").hidden = true;
    state.areaPoints = [];
    loadData();
    state.host.flash("Saved.", true);
  }

  function deleteAsset(kind, id) {
    var table = kind === "server" ? "network_nodes" : (kind === "lp" ? "distribution_points" : "nap_boxes");
    state.host.db.from(table).delete().eq("id", id).then(function (del) {
      if (del.error) return state.host.flash(state.host.errText(del.error));
      closeInspector();
      loadData();
    });
  }

  function bindUi() {
    if (!state || state.uiBound) return;
    state.uiBound = true;
    document.querySelectorAll("#netmap-modes button[data-mode]").forEach(function (button) {
      button.onclick = function () { setMode(button.getAttribute("data-mode")); };
    });
    var fullscreenButton = document.getElementById("netmap-fullscreen");
    if (fullscreenButton) fullscreenButton.onclick = toggleFullscreen;
    var stage = document.querySelector(".netmap-stage");
    if (stage) {
      stage.addEventListener("click", function (event) {
        var button = event.target.closest("[data-minimize]");
        if (!button) return;
        event.preventDefault();
        event.stopPropagation();
        var card = button.closest(".netmap-hud, .netmap-drawer");
        setCardMinimized(card, !card.classList.contains("is-minimized"));
      });
    }
    ["netmap-search", "netmap-area", "netmap-lp", "netmap-nap", "netmap-status"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", function () {
        paintLayers();
        if (id === "netmap-search") paintSearchResults();
      });
      document.getElementById(id).addEventListener("change", paintLayers);
    });
    var searchInput = document.getElementById("netmap-search");
    searchInput.addEventListener("focus", function () {
      if ((searchInput.value || "").trim()) paintSearchResults();
    });
    searchInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        chooseFirstMappedMatch();
      } else if (event.key === "Escape") {
        hideSearchResults();
      }
    });
    document.addEventListener("click", function (event) {
      var input = document.getElementById("netmap-search");
      var box = document.getElementById("netmap-search-results");
      if (!input || !box || box.hidden) return;
      if (event.target === input || box.contains(event.target)) return;
      hideSearchResults();
    });
    document.querySelectorAll("[data-layer]").forEach(function (box) {
      box.addEventListener("change", paintLayers);
    });
    document.getElementById("netmap-measure").onclick = function () {
      state.measureOn = !state.measureOn;
      var measureCard = document.getElementById("netmap-measure-box");
      measureCard.hidden = !state.measureOn;
      if (state.measureOn) setCardMinimized(measureCard, false);
      this.classList.toggle("is-on", state.measureOn);
    };
    document.getElementById("netmap-undo").onclick = function () {
      state.measure.pop();
      paintMeasure();
    };
    document.getElementById("netmap-clear-measure").onclick = function () {
      state.measure = [];
      paintMeasure();
    };
    document.getElementById("netmap-missing").onclick = function () {
      var drawer = document.getElementById("netmap-drawer");
      drawer.hidden = false;
      setCardMinimized(drawer, false);
      paintMissing();
    };
    document.getElementById("netmap-drawer-close").onclick = function () {
      document.getElementById("netmap-drawer").hidden = true;
    };
    ["netmap-miss-search", "netmap-miss-area", "netmap-miss-status", "netmap-miss-lp", "netmap-miss-nap"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", function () { state.missingShown = PAGE; paintMissing(); });
      document.getElementById(id).addEventListener("change", function () { state.missingShown = PAGE; paintMissing(); });
    });
    document.getElementById("netmap-miss-more").onclick = function () {
      state.missingShown += PAGE;
      paintMissing();
    };
    document.getElementById("netmap-add-server").onclick = function () { beginAssetPlace("server"); };
    document.getElementById("netmap-add-lp").onclick = function () { beginAssetPlace("lp"); };
    document.getElementById("netmap-add-nap").onclick = function () { beginAssetPlace("nap"); };
    document.getElementById("netmap-draw-area").onclick = function () {
      state.areaPoints = [];
      state.placing = { kind: "area" };
      openForm("area");
      var banner = document.getElementById("netmap-banner");
      banner.hidden = false;
      banner.innerHTML = "<strong>Click the map to add area corners.</strong>";
    };
    document.getElementById("netmap-form-close").onclick = function () {
      document.getElementById("netmap-form-modal").hidden = true;
    };
    document.getElementById("netmap-form").addEventListener("click", function (event) {
      if (event.target && event.target.id === "nm-paste-go") {
        var parsed = parseLatLng(document.getElementById("nm-paste").value);
        if (!parsed) return state.host.flash("Paste a Google Maps link or lat, lng.");
        document.getElementById("nm-lat").value = parsed.lat;
        document.getElementById("nm-lng").value = parsed.lng;
      }
      if (event.target && event.target.id === "nm-gps") {
        useGps(function (lat, lng) {
          document.getElementById("nm-lat").value = lat;
          document.getElementById("nm-lng").value = lng;
        });
      }
    });
  }

  root.FiberBroNetworkMap = {
    mount: mount,
    destroy: destroy,
    parseLatLng: parseLatLng,
    formatDistance: formatDistance,
    haversine: haversine
  };
})(window);
