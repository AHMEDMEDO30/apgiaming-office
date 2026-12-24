/* APGiaming — قفل المكتب: البيانات مشفرة AES-GCM والمفتاح من الرمز (PBKDF2).
   الملف المنشور فيه الشيفرة بس، ومفيش أي بيانات مقروءة قبل الرمز. */
(function () {
  "use strict";
  var LS = "apg.pass.v1";
  var FILE = "data.enc.json";
  var ITER = 600000;
  var locked = document.getElementById("apgLock");
  var form = document.getElementById("apgLockForm");
  var input = document.getElementById("apgPass");
  var msg = document.getElementById("apgLockMsg");
  var openBtn = document.getElementById("apgOpen");

  function say(t) { if (msg) msg.textContent = t || ""; }
  function busy(on) {
    if (openBtn) { openBtn.disabled = !!on; openBtn.textContent = on ? "بيفتح…" : "افتح المكتب"; }
  }
  function unb64(s) {
    var bin = atob(s), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }

  var pkg = null;
  function load() {
    if (pkg) return Promise.resolve(pkg);
    return fetch(FILE, { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("data " + r.status);
      return r.json();
    }).then(function (j) { pkg = j; return j; });
  }

  function decrypt(pass) {
    if (!window.crypto || !crypto.subtle) return Promise.reject(new Error("nocrypto"));
    return load().then(function (j) {
      var base = crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
      return base.then(function (k) {
        return crypto.subtle.deriveKey(
          { name: "PBKDF2", salt: unb64(j.salt), iterations: j.it || ITER, hash: "SHA-256" },
          k, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
      }).then(function (key) {
        return crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(j.iv) }, key, unb64(j.ct));
      });
    }).then(function (buf) { return JSON.parse(new TextDecoder().decode(buf)); });
  }

  function lockNow() {
    try { localStorage.removeItem(LS); } catch (e) {}
    location.reload();
  }

  function boot(data) {
    window.APG_DATA = data;
    document.documentElement.classList.remove("apg-locked");
    if (locked) locked.parentNode.removeChild(locked);
    var side = document.querySelector(".topbar-side");
    if (side && !document.getElementById("apgLockBtn")) {
      var b = document.createElement("button");
      b.type = "button"; b.id = "apgLockBtn"; b.className = "stamp apg-lock-btn";
      b.title = "اقفل المكتب وامسح الرمز من الجهاز";
      b.textContent = "اقفل / نسيت الرمز";
      b.addEventListener("click", lockNow);
      side.appendChild(b);
    }
    var s = document.createElement("script");
    var _av = (document.querySelector('meta[name="apg-assets"]') || {}).content || "";
    s.src = "app.js" + (_av ? "?v=" + _av : ""); s.async = false;
    s.onload = function () {
      var m = document.createElement("script");
      m.type = "module"; m.src = "office3d.js" + (_av ? "?v=" + _av : "");
      document.body.appendChild(m);
    };
    document.body.appendChild(s);
  }

  function tryPass(pass, silent) {
    busy(true);
    if (!silent) say("بيفتح…");
    return decrypt(pass).then(function (data) {
      try { localStorage.setItem(LS, pass); } catch (e) {}
      busy(false); say("");
      boot(data);
      return true;
    }).catch(function (err) {
      busy(false);
      if (err && err.message === "nocrypto") {
        say("المتصفح ده مش بيدعم التشفير هنا. افتح اللينك على https.");
      } else {
        try { localStorage.removeItem(LS); } catch (e) {}
        say("الرمز غلط. جرّب تاني.");
        if (input) { input.value = ""; input.focus(); }
      }
      return false;
    });
  }

  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = (input && input.value || "").trim();
    if (!v) { say("اكتب الرمز الأول."); return; }
    tryPass(v, false);
  });

  var saved = null;
  try { saved = localStorage.getItem(LS); } catch (e) {}
  if (saved) {
    tryPass(saved, true).then(function (ok) { if (!ok && input) input.focus(); });
  } else if (input) {
    input.focus();
  }
})();
