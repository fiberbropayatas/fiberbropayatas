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

  var cameraGen = 0;
  var cameraPromise = null;
  var liveStream = null;
  var modelsPromise = null;
  var pendingHelp = "";
  var CAMERA_ATTEMPTS = [
    { video: { facingMode: "user" }, audio: false },
    { video: true, audio: false },
    { video: { facingMode: { ideal: "user" }, width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }
  ];

  function stopStream(stream) {
    if (!stream || !stream.getTracks) return;
    stream.getTracks().forEach(function (track) { track.stop(); });
  }

  function permissionState() {
    if (!navigator.permissions || !navigator.permissions.query) return Promise.resolve("");
    return navigator.permissions.query({ name: "camera" }).then(function (status) {
      return (status && status.state) || "";
    }).catch(function () { return ""; });
  }

  function cameraKind(error) {
    var name = error && error.name;
    if (name === "NotAllowedError" || name === "PermissionDeniedError") return "denied";
    if (name === "NotFoundError" || name === "DevicesNotFoundError") return "missing";
    if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") return "busy";
    if (name === "PreviewError") return "play";
    if (name === "TimeoutError") return "other";
    return "other";
  }

  function gumTimeout(constraints, ms) {
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        var err = new Error("Camera request timed out");
        err.name = "TimeoutError";
        reject(err);
      }, ms);
      var req;
      try {
        req = navigator.mediaDevices.getUserMedia(constraints);
      } catch (error) {
        clearTimeout(timer);
        reject(error);
        return;
      }
      req.then(function (stream) {
        if (settled) {
          stopStream(stream);
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve(stream);
      }, function (error) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      });
    });
  }

  function staleCamera() {
    var err = new Error("stale");
    err.name = "StaleCamera";
    return err;
  }

  function attemptCamera(gen, index) {
    if (gen !== cameraGen) return Promise.reject(staleCamera());
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      var missing = new Error("No camera found");
      missing.name = "NotFoundError";
      return Promise.reject(missing);
    }
    if (index >= CAMERA_ATTEMPTS.length) {
      var err = new Error("Camera request timed out");
      err.name = "TimeoutError";
      return Promise.reject(err);
    }
    return gumTimeout(CAMERA_ATTEMPTS[index], 4000).then(function (stream) {
      if (gen !== cameraGen) {
        stopStream(stream);
        return Promise.reject(staleCamera());
      }
      return stream;
    }).catch(function (error) {
      if (gen !== cameraGen || (error && error.name === "StaleCamera")) throw error;
      var name = error && error.name;
      if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "NotFoundError" || name === "DevicesNotFoundError") throw error;
      return attemptCamera(gen, index + 1);
    });
  }

  function hideOpening() {
    var opening = document.getElementById("kiosk-opening");
    if (opening) opening.hidden = true;
  }

  function clearCameraHelp() {
    var help = document.getElementById("kiosk-cam-help");
    if (help) help.remove();
  }

  function showCameraHelp(kind) {
    var prompt = document.getElementById("kiosk-prompt");
    var status = document.getElementById("kiosk-status");
    var stage = document.querySelector(".kiosk-stage");
    if (prompt) prompt.hidden = true;
    hideOpening();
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
    document.getElementById("kiosk-cam-retry").onclick = function () {
      if (kind === "play") retryPreview();
      else beginCamera(true);
    };
  }

  function trackLive(stream) {
    if (!stream || !stream.getVideoTracks) return false;
    return stream.getVideoTracks().some(function (track) { return track.readyState === "live"; });
  }

  function prepareVideo(video) {
    video.muted = true;
    video.defaultMuted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
  }

  function nudgePlay(video) {
    try {
      var play = video.play();
      if (play && play.catch) play.catch(function () {});
    } catch (err) {}
  }

  function retryPreview() {
    var video = document.getElementById("cam");
    var stream = liveStream || (video && video.srcObject);
    if (!video || !stream || !trackLive(stream)) {
      beginCamera(true);
      return;
    }
    if (video.srcObject !== stream) video.srcObject = stream;
    prepareVideo(video);
    var play;
    try { play = video.play(); } catch (err) { beginCamera(true); return; }
    function after() {
      if (video.videoWidth > 0) markPreviewReady();
      else beginCamera(true);
    }
    if (play && play.then) play.then(function () { setTimeout(after, 400); }).catch(function () { beginCamera(true); });
    else setTimeout(after, 400);
  }

  function showOpening() {
    var opening = document.getElementById("kiosk-opening");
    if (opening) opening.hidden = false;
  }

  function markPreviewReady() {
    pendingHelp = "";
    clearCameraHelp();
    hideOpening();
    var status = document.getElementById("kiosk-status");
    if (status) status.textContent = ready ? "Look at the camera, then punch." : "Loading face models…";
    var prompt = document.getElementById("kiosk-prompt");
    if (prompt && !document.getElementById("kiosk-done")) {
      prompt.hidden = false;
      prompt.textContent = "Look at the camera";
    }
  }

  var previewGen = 0;
  function bindPreview(stream) {
    var video = document.getElementById("cam");
    if (!video || !stream) return;
    previewGen += 1;
    var gen = previewGen;
    prepareVideo(video);
    if (video.srcObject !== stream) video.srcObject = stream;
    var started = Date.now();
    var failed = false;
    function reveal() {
      if (gen !== previewGen) return true;
      if (video.videoWidth > 0) {
        markPreviewReady();
        return true;
      }
      return false;
    }
    function onMedia() {
      if (reveal()) return;
      if (trackLive(stream)) nudgePlay(video);
    }
    ["loadedmetadata", "loadeddata", "canplay", "playing"].forEach(function (name) {
      video.addEventListener(name, onMedia);
    });
    nudgePlay(video);
    var timer = setInterval(function () {
      if (gen !== previewGen || reveal()) {
        clearInterval(timer);
        return;
      }
      var live = trackLive(stream);
      if (live && Date.now() - started < 8000) {
        nudgePlay(video);
        return;
      }
      if (Date.now() - started < 8000) return;
      if (video.videoWidth > 0) {
        clearInterval(timer);
        markPreviewReady();
        return;
      }
      if (!live) {
        clearInterval(timer);
        if (!failed) {
          failed = true;
          showCameraHelp("play");
        }
        return;
      }
      if (!failed) {
        failed = true;
        showCameraHelp("play");
      }
    }, 500);
  }

  function reportCameraError(error) {
    var kind = cameraKind(error);
    if (kind === "denied") {
      permissionState().then(function (state) {
        pendingHelp = state === "prompt" ? "prompt" : "denied";
        if (document.querySelector(".kiosk-stage")) showCameraHelp(pendingHelp);
      });
      return;
    }
    pendingHelp = kind || "other";
    if (document.querySelector(".kiosk-stage")) showCameraHelp(pendingHelp);
  }

  function beginCamera(force) {
    if (!token()) return;
    if (!force && (liveStream || cameraPromise)) {
      if (liveStream) bindPreview(liveStream);
      return;
    }
    cameraGen += 1;
    var gen = cameraGen;
    if (liveStream) {
      stopStream(liveStream);
      liveStream = null;
    }
    var existing = document.getElementById("cam");
    if (existing && existing.srcObject) existing.srcObject = null;
    pendingHelp = "";
    showOpening();
    cameraPromise = attemptCamera(gen, 0).then(function (stream) {
      if (gen !== cameraGen) {
        stopStream(stream);
        return;
      }
      liveStream = stream;
      bindPreview(stream);
    }).catch(function (error) {
      if (!error || error.name === "StaleCamera" || gen !== cameraGen) return;
      cameraPromise = null;
      reportCameraError(error);
    });
  }

  function ensureModels() {
    if (modelsPromise) return modelsPromise;
    modelsPromise = loadModels().then(function () {
      ready = true;
      var status = document.getElementById("kiosk-status");
      var video = document.getElementById("cam");
      if (status && video && video.srcObject && !document.getElementById("kiosk-cam-help")) {
        status.textContent = "Look at the camera, then punch.";
      }
    }).catch(function (error) {
      modelsPromise = null;
      var status = document.getElementById("kiosk-msg");
      if (status) status.textContent = text(error);
    });
    return modelsPromise;
  }

  function dutyLabel(type) {
    if (!type) return "No clock in yet";
    var labels = { clock_in: "On duty", lunch_out: "Lunch out", lunch_in: "Lunch in", clock_out: "Clocked out" };
    if (labels[type]) return labels[type];
    return String(type).replace(/[_-]+/g, " ");
  }

  function manilaClock(value) {
    var date = new Date(value);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleTimeString("en-US", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" });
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

  function matchFace(video, api, roster) {
    var started = Date.now();
    var opts = new api.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.3 });
    return api.detectAllFaces(video, opts).withFaceLandmarks(true).withFaceDescriptors().then(function (faces) {
      if (faces && faces.length > 1) throw new Error("Only one face is allowed.");
      if (!faces || faces.length !== 1 || !faces[0].descriptor) throw new Error("Face not recognized. Try again.");
      var match = bestMatch(api, faces[0].descriptor, roster);
      if (!match) throw new Error("Face not recognized. Try again.");
      var shot = selfie(video);
      return { person: match.person, duration: Date.now() - started, frames: shot ? [shot] : [] };
    });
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
      "<div class=\"kiosk-switch\"><button type=\"button\" class=\"btn secondary kiosk-switch-on\" id=\"kiosk-login\">Log in</button>" +
      "<button type=\"button\" class=\"btn secondary\" id=\"kiosk-list\">List today</button></div>" +
      "<div id=\"kiosk-punch-view\">" +
      "<p id=\"kiosk-prompt\" class=\"kiosk-prompt\">Look at the camera</p>" +
      "<div class=\"kiosk-stage\"><div class=\"kiosk-opening\" id=\"kiosk-opening\">Opening camera…</div><video id=\"cam\" autoplay playsinline muted width=\"320\"></video></div>" +
      "<div class=\"kiosk-meta\"><p id=\"kiosk-count\" class=\"kiosk-count\"></p>" +
      "<p id=\"kiosk-checks\" class=\"kiosk-checks\"></p></div>" +
      "<div class=\"actions kiosk-actions\"><button type=\"button\" class=\"btn\" id=\"punch\">Match and punch</button></div>" +
      "<p id=\"kiosk-msg\" class=\"kiosk-msg\"></p></div>" +
      "<div id=\"kiosk-list-view\" hidden><h2>Today's punches</h2><div id=\"kiosk-list-body\"><p class=\"muted\">Loading…</p></div>" +
      "<div class=\"actions\"><button type=\"button\" class=\"btn secondary\" id=\"kiosk-list-close\">Close</button></div></div>" +
      "<p class=\"kiosk-ver\" id=\"kiosk-ver\">20261128aj</p></section>";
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
    function setSwitch(which) {
      var login = document.getElementById("kiosk-login");
      var list = document.getElementById("kiosk-list");
      if (login) login.className = "btn secondary" + (which === "login" ? " kiosk-switch-on" : "");
      if (list) list.className = "btn secondary" + (which === "list" ? " kiosk-switch-on" : "");
    }
    function showPunchView() {
      setSwitch("login");
      var punch = document.getElementById("kiosk-punch-view");
      var list = document.getElementById("kiosk-list-view");
      if (punch) punch.hidden = false;
      if (list) list.hidden = true;
      if (liveStream) bindPreview(liveStream);
      else beginCamera(false);
    }
    function showToday() {
      setSwitch("list");
      var punch = document.getElementById("kiosk-punch-view");
      var list = document.getElementById("kiosk-list-view");
      if (punch) punch.hidden = true;
      if (list) list.hidden = false;
      var body = document.getElementById("kiosk-list-body");
      body.innerHTML = "<p class=\"muted\">Loading…</p>";
      if (!db) {
        body.innerHTML = "<p>Still connecting.</p>";
        return;
      }
      db.rpc("kiosk_today", { p_token: token() }).then(function (result) {
        if (!document.getElementById("kiosk-list-body")) return;
        if (result.error) {
          body.innerHTML = "<p>" + esc(text(result.error)) + "</p>";
          return;
        }
        var rows = result.data || [];
        if (!rows.length) {
          body.innerHTML = "<p>No employees.</p>";
          return;
        }
        body.innerHTML = "<div class=\"kiosk-today\">" + rows.map(function (row) {
          var when = row.punched_at ? manilaClock(row.punched_at) : "";
          return "<div class=\"kiosk-today-row\"><div class=\"kiosk-today-name\">" + esc(row.name || "") + "</div><div class=\"kiosk-today-status\">" +
            esc(dutyLabel(row.punch_type)) + (when ? "<br>" + esc(when) : "") + "</div></div>";
        }).join("") + "</div>";
      }).catch(function (error) {
        if (body) body.innerHTML = "<p>" + esc(text(error)) + "</p>";
      });
    }
    document.getElementById("kiosk-login").onclick = showPunchView;
    document.getElementById("kiosk-list").onclick = showToday;
    document.getElementById("kiosk-list-close").onclick = showPunchView;
    document.getElementById("punch").onclick = function () {
      var api = window.faceapi;
      var status = document.getElementById("kiosk-msg");
      var button = document.getElementById("punch");
      if (punching) return;
      if (!video.srcObject || video.videoWidth <= 0) {
        status.textContent = "The camera is still opening.";
        return;
      }
      if (!api || !ready) {
        status.textContent = "Models are still loading.";
        return;
      }
      punching = true;
      button.disabled = true;
      status.textContent = "";
      var prompt = document.getElementById("kiosk-prompt");
      if (prompt) prompt.hidden = true;
      var checks = document.getElementById("kiosk-checks");
      var count = document.getElementById("kiosk-count");
      if (checks) checks.textContent = "";
      if (count) count.textContent = "";
      waitForVideo(video).then(function () {
        return db.rpc("kiosk_roster", { p_token: token() });
      }).then(function (roster) {
        if (roster.error) throw roster.error;
        return matchFace(video, api, roster.data || []);
      }).then(function (passed) {
        var primary = passed.frames[0] || selfie(video);
        return db.rpc("kiosk_punch", {
          p_token: token(),
          p_employee: passed.person.id,
          p_type: "next",
          p_selfie: primary,
          p_burst: passed.frames,
          p_liveness: {
            challenge: "none",
            passed: true,
            duration_ms: passed.duration,
            blink: false,
            head: "none"
          }
        }).then(function (saved) {
          if (saved.error) throw saved.error;
          var punchType = (saved.data && saved.data.punch_type) || "";
          status.textContent = passed.person.name + " · " + (punchType || "punched");
          var prompt = document.getElementById("kiosk-prompt");
          if (prompt) prompt.hidden = true;
          showPunchOk(passed.person.name, punchType);
          var listView = document.getElementById("kiosk-list-view");
          if (listView && !listView.hidden) showToday();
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
    ensureModels();
    if (liveStream) bindPreview(liveStream);
    else if (pendingHelp) showCameraHelp(pendingHelp);
    else beginCamera(false);
    permissionState().then(function (state) {
      if (state === "prompt" && !liveStream && !pendingHelp) showCameraHelp("prompt");
    });
  }

  if (token()) {
    ensureModels();
    beginCamera(false);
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
