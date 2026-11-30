(function () {
  "use strict";

  var app = document.getElementById("app");
  var db = null;
  var ready = false;
  var punching = false;
  var TOKEN_KEY = "fiberbro_kiosk_token";
  var MATCH_MAX = 0.45;
  var LIMIT_MS = 12000;
  var TICK_MS = 130;
  var LOST_MS = 1200;
  var YAW_TURN = 0.14;
  var NOD_DOWN = 0.12;
  var NOD_BACK = 0.08;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch];
    });
  }

  function text(error) {
    return (error && error.message) || String(error || "Something went wrong.");
  }

  function cameraMessage(error) {
    var name = error && error.name;
    if (name === "NotAllowedError" || name === "PermissionDeniedError") return "Allow the camera in the browser settings";
    if (name === "NotFoundError" || name === "DevicesNotFoundError") return "No camera found";
    return text(error);
  }

  function token() {
    try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (err) { return ""; }
  }

  function setToken(value) {
    localStorage.setItem(TOKEN_KEY, value);
  }

  function selfie(video) {
    var canvas = document.createElement("canvas");
    var width = video.videoWidth || 320;
    var height = video.videoHeight || 240;
    var scale = Math.min(1, 320 / width);
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    var url = canvas.toDataURL("image/jpeg", 0.6);
    var comma = url.indexOf(",");
    return comma >= 0 ? url.slice(comma + 1) : "";
  }

  function dist(a, b) {
    var dx = a.x - b.x;
    var dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function ear(points, a, b, c, d, e, f) {
    return (dist(points[b], points[f]) + dist(points[c], points[e])) / (2 * Math.max(1, dist(points[a], points[d])));
  }

  function metrics(landmarks) {
    var points = landmarks.positions;
    var left = ear(points, 36, 37, 38, 39, 40, 41);
    var right = ear(points, 42, 43, 44, 45, 46, 47);
    var eyeA = { x: (points[36].x + points[39].x) / 2, y: (points[36].y + points[39].y) / 2 };
    var eyeB = { x: (points[42].x + points[45].x) / 2, y: (points[42].y + points[45].y) / 2 };
    var mid = { x: (eyeA.x + eyeB.x) / 2, y: (eyeA.y + eyeB.y) / 2 };
    var span = Math.max(1, dist(eyeA, eyeB));
    return {
      ear: (left + right) / 2,
      yaw: (points[30].x - mid.x) / span,
      pitch: (points[30].y - mid.y) / span
    };
  }

  function bestMatch(api, descriptor, roster) {
    var best = null;
    var bestDist = MATCH_MAX;
    (roster || []).forEach(function (person) {
      if (!person.descriptor) return;
      var gap = api.euclideanDistance(descriptor, person.descriptor);
      if (gap < bestDist) {
        best = person;
        bestDist = gap;
      }
    });
    return best ? { person: best, distance: bestDist } : null;
  }

  function loadModels() {
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = "https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/dist/face-api.min.js";
      script.onload = function () { resolve(); };
      script.onerror = function () { reject(new Error("Face library did not load.")); };
      document.head.appendChild(script);
    }).then(function () {
      var api = window.faceapi;
      var weights = "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights";
      return Promise.all([
        api.nets.tinyFaceDetector.loadFromUri(weights),
        api.nets.faceLandmark68TinyNet.loadFromUri(weights),
        api.nets.faceRecognitionNet.loadFromUri(weights)
      ]);
    });
  }

  function askToken() {
    app.innerHTML = "<section class=\"panel kiosk-card\"><h1>Office kiosk</h1><p>Paste the device token from Employees → Register office phone. This phone keeps it.</p>" +
      "<form id=\"tok\"><div class=\"field\"><label>Device token</label><input id=\"token\" required></div><button class=\"btn\" type=\"submit\">Save this phone</button></form></section>";
    document.getElementById("tok").onsubmit = function (event) {
      event.preventDefault();
      setToken(document.getElementById("token").value.trim());
      openCamera();
    };
  }

  function waitForVideo(video) {
    return new Promise(function (resolve, reject) {
      if (video.videoWidth > 0) return resolve();
      var done = false;
      function ok() {
        if (done || video.videoWidth <= 0) return;
        done = true;
        resolve();
      }
      video.addEventListener("loadedmetadata", ok);
      video.addEventListener("playing", ok);
      setTimeout(function () {
        if (done) return;
        done = true;
        if (video.videoWidth > 0) resolve();
        else reject(new Error("The camera is not ready yet. Try again."));
      }, 2500);
    });
  }

  function promptFail(message) {
    var prompt = document.getElementById("kiosk-prompt");
    if (!prompt) return;
    prompt.hidden = false;
    prompt.textContent = message;
  }

  function paintChallenge(state) {
    var prompt = document.getElementById("kiosk-prompt");
    var count = document.getElementById("kiosk-count");
    var checks = document.getElementById("kiosk-checks");
    if (!prompt) return;
    prompt.hidden = false;
    var labels = { left: "Turn LEFT", right: "Turn RIGHT", nod: "Nod" };
    if (!state.blinkDone) prompt.textContent = "Blink";
    else if (!state.moveDone) prompt.textContent = labels[state.move];
    else prompt.textContent = "Done";
    prompt.hidden = false;
    var left = Math.max(0, Math.ceil((LIMIT_MS - (Date.now() - state.started)) / 1000));
    if (count) count.textContent = left + "s";
    if (checks) checks.textContent = (state.blinkDone ? "✓ Blink" : "○ Blink") + "   " + (state.moveDone ? "✓ Head" : "○ Head");
  }

  function runLiveness(video, api, roster) {
    return new Promise(function (resolve, reject) {
      var moves = ["left", "right", "nod"];
      var state = {
        move: moves[Math.floor(Math.random() * moves.length)],
        started: Date.now(),
        baseline: null,
        calibStart: 0,
        calibFrames: 0,
        baselineLocked: false,
        blinkClosed: false,
        blinkDone: false,
        nodDown: false,
        moveDone: false,
        lastSeen: Date.now(),
        identity: null,
        person: null,
        frames: []
      };
      var stopped = false;
      var opts = new api.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.3 });

      function finish(error, result) {
        if (stopped) return;
        stopped = true;
        if (error) reject(error);
        else resolve(result);
      }

      function keepFrame() {
        if (state.frames.length >= 4) return;
        var shot = selfie(video);
        if (shot && state.frames.indexOf(shot) < 0) state.frames.push(shot);
      }

      function step() {
        if (stopped) return;
        if (Date.now() - state.started > LIMIT_MS) {
          var missing = [];
          if (!state.blinkDone) missing.push("Blink");
          if (!state.moveDone) missing.push("Head");
          var failText = "Still missing: " + (missing.join(" and ") || "liveness") + ". Try again.";
          promptFail(failText);
          finish(new Error(failText));
          return;
        }
        paintChallenge(state);
        var wantDescriptor = !state.identity || (state.blinkDone && state.moveDone);
        var pending = api.detectAllFaces(video, opts).withFaceLandmarks(true);
        if (wantDescriptor) pending = pending.withFaceDescriptors();
        pending.then(function (faces) {
          if (stopped) return;
          if (!faces || faces.length !== 1) {
            if (faces && faces.length > 1) {
              finish(new Error("Only one face is allowed."));
              return;
            }
            if (Date.now() - state.lastSeen > LOST_MS) {
              finish(new Error("Face lost. Try again."));
              return;
            }
            setTimeout(step, TICK_MS);
            return;
          }
          state.lastSeen = Date.now();
          var face = faces[0];
          var pose = metrics(face.landmarks);
          if (!state.baselineLocked) {
            if (!state.calibStart) {
              state.calibStart = Date.now();
              keepFrame();
            }
            state.calibFrames += 1;
            if (!state.baseline || pose.ear > state.baseline.ear) state.baseline = pose;
            if (state.calibFrames < 3 && Date.now() - state.calibStart < 400) {
              setTimeout(step, TICK_MS);
              return;
            }
            state.baselineLocked = true;
          }
          if (face.descriptor) {
            var match = bestMatch(api, face.descriptor, roster);
            if (!match) {
              finish(new Error("No enrolled face matched."));
              return;
            }
            if (!state.identity) {
              state.identity = face.descriptor;
              state.person = match.person;
            } else if (api.euclideanDistance(state.identity, face.descriptor) >= MATCH_MAX || match.person.id !== state.person.id) {
              finish(new Error("A different face was detected. Try again."));
              return;
            }
          }
          var base = state.baseline;
          var closedAt = Math.min(0.25, base.ear * 0.8);
          if (!state.blinkClosed && pose.ear < closedAt) state.blinkClosed = true;
          if (state.blinkClosed && !state.blinkDone && pose.ear > base.ear * 0.84) {
            state.blinkDone = true;
            keepFrame();
          }
          // CSS mirrors the preview. Screen-left is raw image-right, so KALIWA is a rising yaw.
          if (state.move === "left" && pose.yaw - base.yaw > YAW_TURN) state.moveDone = true;
          if (state.move === "right" && base.yaw - pose.yaw > YAW_TURN) state.moveDone = true;
          if (state.move === "nod") {
            if (!state.nodDown && pose.pitch - base.pitch > NOD_DOWN) state.nodDown = true;
            if (state.nodDown && Math.abs(pose.pitch - base.pitch) < NOD_BACK) state.moveDone = true;
          }
          if (state.moveDone) keepFrame();
          if (state.blinkDone && state.moveDone && state.person) {
            keepFrame();
            finish(null, {
              person: state.person,
              move: state.move,
              duration: Date.now() - state.started,
              frames: state.frames.slice(0, 4)
            });
            return;
          }
          setTimeout(step, TICK_MS);
        }).catch(function (error) {
          finish(error);
        });
      }

      step();
    });
  }

  function punchLabel(type) {
    var labels = { clock_in: "Clock in", lunch_out: "Lunch out", lunch_in: "Lunch in", clock_out: "Clock out" };
    if (labels[type]) return labels[type];
    var text = String(type || "").replace(/[_-]+/g, " ").trim();
    if (!text) return "Punch";
    return text.replace(/\b[a-z]/g, function (ch) { return ch.toUpperCase(); });
  }

  function showPunchOk(name, type) {
    var existing = document.getElementById("kiosk-done");
    if (existing) existing.remove();
    var overlay = document.createElement("div");
    overlay.id = "kiosk-done";
    overlay.className = "kiosk-done";
    overlay.innerHTML = "<div class=\"kiosk-done-card\" role=\"status\"><p class=\"kiosk-done-title\">Punch successful</p><p class=\"kiosk-done-name\">" +
      esc(name || "") + "</p><p class=\"kiosk-done-type\">" + esc(punchLabel(type)) + "</p></div>";
    var timer = setTimeout(close, 4000);
    function close() {
      clearTimeout(timer);
      if (overlay.parentNode) overlay.remove();
    }
    overlay.addEventListener("click", close);
    document.body.appendChild(overlay);
  }

  function openCamera() {
    if (!token()) return askToken();
    app.innerHTML = "<section class=\"panel kiosk-card\"><h1>Punch</h1><p class=\"muted\" id=\"kiosk-status\">Opening camera…</p>" +
      "<p id=\"kiosk-prompt\" class=\"kiosk-prompt\">Look at the camera</p>" +
      "<div class=\"kiosk-stage\"><video id=\"cam\" autoplay playsinline muted width=\"320\"></video></div>" +
      "<div class=\"kiosk-meta\"><p id=\"kiosk-count\" class=\"kiosk-count\"></p>" +
      "<p id=\"kiosk-checks\" class=\"kiosk-checks\"></p></div>" +
      "<div class=\"actions kiosk-actions\"><button type=\"button\" class=\"btn\" id=\"punch\">Match and punch</button></div>" +
      "<p id=\"kiosk-msg\" class=\"kiosk-msg\"></p>" +
      "<p class=\"kiosk-ver\" id=\"kiosk-ver\">20261128ag</p></section>";
    var video = document.getElementById("cam");
    var mark = document.getElementById("kiosk-ver");
    var hold = null;
    function forgetPhone() {
      localStorage.removeItem(TOKEN_KEY);
      askToken();
    }
    function startHold(event) {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (hold) return;
      if (event.cancelable) event.preventDefault();
      hold = setTimeout(function () {
        hold = null;
        forgetPhone();
      }, 3000);
    }
    function endHold() {
      if (!hold) return;
      clearTimeout(hold);
      hold = null;
    }
    if (window.PointerEvent) {
      mark.addEventListener("pointerdown", startHold);
      mark.addEventListener("pointerup", endHold);
      mark.addEventListener("pointercancel", endHold);
      mark.addEventListener("pointerleave", endHold);
    } else {
      mark.addEventListener("touchstart", startHold, { passive: false });
      mark.addEventListener("touchend", endHold);
      mark.addEventListener("touchcancel", endHold);
      mark.addEventListener("mousedown", startHold);
      mark.addEventListener("mouseup", endHold);
      mark.addEventListener("mouseleave", endHold);
    }
    mark.addEventListener("contextmenu", function (event) { event.preventDefault(); });
    mark.addEventListener("click", function (event) { event.preventDefault(); });
    function permissionState() {
      if (!navigator.permissions || !navigator.permissions.query) return Promise.resolve("");
      return navigator.permissions.query({ name: "camera" }).then(function (status) {
        return status && status.state || "";
      }).catch(function () { return ""; });
    }
    function releaseVideo() {
      var stream = video.srcObject;
      if (stream && stream.getTracks) stream.getTracks().forEach(function (track) { track.stop(); });
      video.srcObject = null;
    }
    function cameraKind(error) {
      var name = error && error.name;
      if (name === "NotAllowedError" || name === "PermissionDeniedError") return "denied";
      if (name === "NotFoundError" || name === "DevicesNotFoundError") return "missing";
      if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") return "busy";
      if (name === "PreviewError") return "play";
      return "other";
    }
    function showCameraHelp(kind) {
      var prompt = document.getElementById("kiosk-prompt");
      var status = document.getElementById("kiosk-status");
      var stage = document.querySelector(".kiosk-stage");
      if (prompt) prompt.hidden = true;
      var title = "Camera did not start";
      var body = "Tap Try camera again.";
      var label = "Try camera again";
      if (kind === "denied") {
        title = "Camera is blocked";
        body = "Tap the lock or site settings in Chrome, or App info if this is installed. Set Camera to Allow, then tap Try camera again.";
      } else if (kind === "prompt") {
        title = "Allow camera";
        body = "Tap the button so the browser can ask for the camera.";
        label = "Allow camera";
      } else if (kind === "missing") {
        title = "No camera found";
        body = "This phone has no camera the browser can open.";
      } else if (kind === "busy") {
        title = "Camera is not available";
        body = "Another app may be using the camera, or it did not start. Close other camera apps, then try again.";
      } else if (kind === "play") {
        title = "Camera preview did not start";
        body = "The camera is allowed, but the preview did not play. Tap Try camera again.";
      }
      if (status) status.textContent = title;
      var help = document.getElementById("kiosk-cam-help");
      if (!help && stage) {
        help = document.createElement("div");
        help.id = "kiosk-cam-help";
        help.className = "kiosk-cam-help";
        stage.appendChild(help);
      }
      if (!help) return;
      help.innerHTML = "<h2>" + esc(title) + "</h2><p>" + esc(body) + "</p><button type=\"button\" class=\"btn\" id=\"kiosk-cam-retry\">" + esc(label) + "</button>";
      document.getElementById("kiosk-cam-retry").onclick = function () { startCamera(); };
    }
    function clearCameraHelp() {
      var help = document.getElementById("kiosk-cam-help");
      if (help) help.remove();
    }
    function startCamera() {
      var status = document.getElementById("kiosk-status");
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showCameraHelp("missing");
        return;
      }
      if (status) status.textContent = "Opening camera…";
      releaseVideo();
      navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false }).then(function (stream) {
        video.srcObject = stream;
        var play = video.play();
        if (play && play.then) {
          return play.catch(function () {
            var err = new Error("preview");
            err.name = "PreviewError";
            throw err;
          });
        }
      }).then(function () {
        clearCameraHelp();
        if (status) status.textContent = ready ? "Ready." : "Loading face models…";
        return ready ? null : loadModels();
      }).then(function () {
        ready = true;
        if (status) status.textContent = "Look at the camera, then punch.";
        var prompt = document.getElementById("kiosk-prompt");
        if (prompt && !document.getElementById("kiosk-done")) {
          prompt.hidden = false;
          prompt.textContent = "Look at the camera";
        }
      }).catch(function (error) {
        var kind = cameraKind(error);
        if (kind !== "denied") {
          showCameraHelp(kind);
          return;
        }
        permissionState().then(function (state) {
          showCameraHelp(state === "prompt" ? "prompt" : "denied");
        });
      });
    }
    document.getElementById("punch").onclick = function () {
      var api = window.faceapi;
      var status = document.getElementById("kiosk-msg");
      var button = document.getElementById("punch");
      if (punching) return;
      if (!api || !ready) {
        status.textContent = "Models are still loading.";
        return;
      }
      punching = true;
      button.disabled = true;
      status.textContent = "";
      waitForVideo(video).then(function () {
        return db.rpc("kiosk_roster", { p_token: token() });
      }).then(function (roster) {
        if (roster.error) throw roster.error;
        return runLiveness(video, api, roster.data || []);
      }).then(function (passed) {
        var primary = passed.frames[0] || selfie(video);
        return db.rpc("kiosk_punch", {
          p_token: token(),
          p_employee: passed.person.id,
          p_type: "next",
          p_selfie: primary,
          p_burst: passed.frames,
          p_liveness: {
            challenge: passed.move,
            passed: true,
            duration_ms: passed.duration,
            blink: true,
            head: passed.move
          }
        }).then(function (saved) {
          if (saved.error) throw saved.error;
          var punchType = (saved.data && saved.data.punch_type) || "";
          status.textContent = passed.person.name + " · " + (punchType || "punched");
          var prompt = document.getElementById("kiosk-prompt");
          if (prompt) prompt.hidden = true;
          showPunchOk(passed.person.name, punchType);
        });
      }).catch(function (error) {
        status.textContent = text(error);
        var prompt = document.getElementById("kiosk-prompt");
        if (prompt) {
          prompt.hidden = false;
          prompt.textContent = text(error);
        }
      }).then(function () {
        punching = false;
        if (button) button.disabled = false;
      });
    };
    startCamera();
  }

  var cfg = window.FIBERBRO_SUPABASE;
  if (!cfg || typeof cfg.isConfigured !== "function" || !cfg.isConfigured()) {
    app.innerHTML = "<section class=\"panel kiosk-card\"><h1>Not configured</h1></section>";
    return;
  }
  import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.48.1/+esm").then(function (mod) {
    db = mod.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: false, detectSessionInUrl: false, lock: function (name, acquireTimeout, fn) { return fn(); } } });
    openCamera();
  }).catch(function (error) {
    app.innerHTML = "<section class=\"panel kiosk-card\"><h1>Could not load</h1><p>" + esc(text(error)) + "</p></section>";
  });
})();
