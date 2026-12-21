/* APGiaming office — app logic. No build step, no network calls. */
(function () {
  "use strict";

  var D = window.APG_DATA;
  if (!D) { document.body.innerHTML = "<p style='padding:24px'>ملف البيانات مش موجود.</p>"; return; }

  var $ = function (id) { return document.getElementById(id); };

  /* ---------------- جسر الأوامر ----------------
     Google Apps Script بيقرا e.parameter، يعني لازم form body مش JSON.
     Apps Script مش بيبعت CORS headers، فأي قراءة للرد بتظهر كأنها فشلت
     والسطر بيكون اتسجل. عشان كده: no-cors، ومش بنقرا الرد خالص.
     الـ 302 بعد الـ POST معناه نجاح. */
  var BRIDGE_URL = "https://script.google.com/macros/s/AKfycbwyqqD3vgCt_4NZywuPJjLf_Lc59TdK1sTAnzMZEWYTgB8DETwMdvDHYh9CeLl3LXZp/exec";

  /* ---------------- شاشة الرمز ---------------- */
  var gateEl = null;
  function showGate(msg) {
    if (!document.body) return;
    var old = document.getElementById("apgGateMsg");
    if (gateEl && old) { if (msg) old.textContent = msg; return; }
    gateEl = document.createElement("div");
    gateEl.id = "apgGate";
    gateEl.setAttribute("dir", "rtl");
    gateEl.style.cssText = "position:fixed;top:0;left:0;right:0;bottom:0;z-index:99999;background:rgba(6,10,18,.93);display:flex;align-items:center;justify-content:center;padding:20px;";

    var card = document.createElement("div");
    card.style.cssText = "max-width:380px;width:100%;background:#111a2b;color:#e9eef7;border:1px solid #22314c;border-radius:16px;padding:20px;text-align:right;box-shadow:0 18px 50px rgba(0,0,0,.45)";

    var h = document.createElement("h2");
    h.textContent = "رمز الدخول للمكتب";
    h.style.cssText = "margin:0 0 8px;font-size:18px;font-weight:700";

    var p = document.createElement("p");
    p.textContent = "المكتب محمي برمز. اكتبه مرة واحدة على الجهاز ده وهيتحفظ، وبيتبعت مع كل نداء.";
    p.style.cssText = "margin:0 0 14px;font-size:13.5px;line-height:1.8;color:#a9b6cb";

    var inp = document.createElement("input");
    inp.type = "password";
    inp.id = "apgGateInput";
    inp.autocomplete = "current-password";
    inp.setAttribute("autocapitalize", "off");
    inp.setAttribute("autocorrect", "off");
    inp.setAttribute("spellcheck", "false");
    inp.placeholder = "الرمز";
    inp.style.cssText = "width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid #2b3c58;background:#0b1320;color:#e9eef7;font-size:15px;letter-spacing:1px;direction:ltr;text-align:center";

    var btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "دخول";
    btn.style.cssText = "width:100%;margin-top:10px;padding:12px;border-radius:10px;border:0;background:#2f7cf6;color:#fff;font-size:15px;font-weight:600;cursor:pointer";

    var st = document.createElement("p");
    st.id = "apgGateMsg";
    st.style.cssText = "margin:10px 0 0;font-size:13px;line-height:1.7;color:#ff9a9a;min-height:1em";
    st.textContent = msg || "";

    function submit() {
      var v = (inp.value || "").trim();
      if (!v) { st.style.color = "#ff9a9a"; st.textContent = "اكتب الرمز الأول."; return; }
      btn.disabled = true;
      st.style.color = "#a9b6cb";
      st.textContent = "بيتأكد…";
      var url = BRIDGE_URL + (BRIDGE_URL.indexOf("?") >= 0 ? "&" : "?") +
        "action=ping&token=" + encodeURIComponent(v);
      fetch(url, { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          btn.disabled = false;
          if (j && j.ok) {
            saveToken(v);
            st.style.color = "#7ee0a1";
            st.textContent = "تمام، بيفتح…";
            location.reload();
            return;
          }
          if (isTokenError(j)) {
            st.style.color = "#ff9a9a";
            st.textContent = "الرمز غلط. راجعه واكتبه تاني.";
            return;
          }
          st.style.color = "#ff9a9a";
          st.textContent = "الجسر مش رادّ دلوقتي. جرّب تاني بعد شوية.";
        })
        .catch(function () {
          btn.disabled = false;
          st.style.color = "#ff9a9a";
          st.textContent = "مش قادر أوصل للجسر. اتأكد من النت وجرّب تاني.";
        });
    }

    btn.addEventListener("click", submit);
    inp.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.keyCode === 13) { ev.preventDefault(); submit(); }
    });

    card.appendChild(h);
    card.appendChild(p);
    card.appendChild(inp);
    card.appendChild(btn);
    card.appendChild(st);
    gateEl.appendChild(card);
    document.body.appendChild(gateEl);
    try { inp.focus(); } catch (e) {}
  }


  /* ---------------- رمز الجسر ----------------
     الشيت محمي برمز. الرمز بيتخزن على الجهاز ده بس (localStorage)،
     ومش موجود في الكود المنشور، ولا بيتبعت لأي حد. */
  var TOKEN_KEY = "apg.bridge.token.v2";

  function getToken() {
    try { return localStorage.getItem(TOKEN_KEY) || ""; } catch (e) { return ""; }
  }
  function saveToken(t) {
    try { localStorage.setItem(TOKEN_KEY, t); } catch (e) {}
  }
  function clearToken() {
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
  }
  function withToken(url) {
    return url + (url.indexOf("?") >= 0 ? "&" : "?") + "token=" + encodeURIComponent(getToken());
  }
  function isTokenError(d) {
    return !!(d && (d.error === "unauthorized" || d.error === "no_token"));
  }
  function authFail() {
    var had = !!getToken();
    clearToken();
    showGate(had ? "الرمز اللي على الجهاز مرفوض. اكتب الرمز الصح تاني." : "");
  }

  function sendCommand(deptName, cmdText, onOk, onFail) {
    if (!getToken()) {
      showGate("محتاج رمز الجسر الأول عشان تبعت الأمر.");
      onFail();
      return;
    }
    var url = withToken(BRIDGE_URL +
      (BRIDGE_URL.indexOf("?") >= 0 ? "&" : "?") +
      "action=cmd&dept=" + encodeURIComponent(deptName) +
      "&cmd=" + encodeURIComponent(cmdText));
    fetch(url, { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.ok) { onOk(); return; }
        if (isTokenError(j)) authFail();
        onFail();
      })
      .catch(function () { onFail(); });
  }

  function timeNow() {
    var d = new Date();
    try {
      return new Intl.DateTimeFormat("ar-EG", {
        hour: "numeric", minute: "2-digit"
      }).format(d);
    } catch (e) {
      return d.toLocaleTimeString();
    }
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  var SHORT = {
    mgmt: "إد", sales: "سل", marketing: "تس", design: "تص",
    dev: "تط", qa: "QA", support: "دع", finance: "ما"
  };
  function mark(dep) {
    var m = el("span", "mark", SHORT[dep.id] || dep.name.slice(0, 2));
    return m;
  }

  function statusClass(s) {
    if (s === "شغال") return "";
    if (s === "مستني قرار") return "wait";
    return "plan";
  }
  function chipClass(s) {
    if (s === "شغال") return "chip ok";
    if (s === "مستني قرار") return "chip wait";
    return "chip plan";
  }

  /* ---------------- header ---------------- */
  $("stamp").textContent = "آخر تحديث " + D.company.updated + (D.company.updatedTime ? " · " + D.company.updatedTime : "");
  $("brandSub").textContent = toArabicDigits(D.departments.length) + " أقسام";
  $("officeName").textContent = D.company.name;
  $("officeSub").textContent = D.company.what + " · " + D.company.place;
  $("quickDecisions").textContent = toArabicDigits(D.decisions.length);

  function toArabicDigits(n) {
    return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[+d]; });
  }

  /* ---------------- office (real 3D, office3d.js) ---------------- */
  var stageEl = $("stage");
  var activeId = null;
  var office = null;

  /* الرسم ثلاثي الأبعاد بيتحمّل من office3d.js. لو الشبكة قطعت أو المتصفح
     مش داعم WebGL، بنقولها للمستخدم بصراحة بدل ما نسيب مكان فاضي. */
  window.ApgOfficeMount = function (api) {
    office = api;
    var l = $("stageLoading"); if (l) l.hidden = true;
    var fb = $("stageFallback"); if (fb) fb.hidden = true;
    if (activeId) office.setActive(activeId);
  };
  window.ApgOfficeFail = function (why) {
    var l = $("stageLoading"); if (l) l.hidden = true;
    var fb = $("stageFallback");
    if (fb) {
      fb.hidden = false;
      var w = fb.querySelector("[data-why]");
      if (w && why) w.textContent = why;
    }
  };
  window.ApgOpenDept = function (id) { openDept(id); };

  function setActiveDesk(id) {
    activeId = id;
    if (office) office.setActive(id);
  }

  /* ---------------- tabs ---------------- */
  var views = { office: $("view-office"), today: $("view-today"), reports: $("view-reports"), linkedin: $("view-linkedin"), jobs: $("view-jobs"), channels: $("view-channels"), sites: $("view-sites"), numbers: $("view-numbers") };
  function show(view) {
    Object.keys(views).forEach(function (k) { views[k].hidden = k !== view; });
    if (office) office.setVisible(view === "office");
    var stage = document.querySelector(".stage");
    if (stage) stage.style.display = (view === "office") ? "" : "none";
    Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (t) {
      t.classList.toggle("is-active", t.dataset.view === view);
    });
    $("main").scrollTop = 0;
  }
  Array.prototype.forEach.call(document.querySelectorAll(".tab"), function (t) {
    t.addEventListener("click", function () { show(t.dataset.view); });
  });
  Array.prototype.forEach.call(document.querySelectorAll("[data-goto]"), function (b) {
    b.addEventListener("click", function () { show(b.dataset.goto); });
  });


  /* ---------------- تقرير اليوم ---------------- */
  (function () {
    var T = D.today;
    if (!T || !$("view-today")) return;

    function fill(id, v) { var n = $(id); if (n && v != null) n.textContent = v; }
    function list(id, arr, numbered) {
      var w = $(id); if (!w || !arr) return;
      w.innerHTML = "";
      arr.forEach(function (t, i) {
        var li = el("li", "");
        if (numbered) li.appendChild(el("span", "num", String(i + 1)));
        li.appendChild(el("span", "txt", t));
        w.appendChild(li);
      });
    }

    fill("todayDate", T.date);
    var G0 = D.goal || {};
    fill("kpiGap", (G0.gap && G0.gap !== "—") ? (G0.gap + " جنيه") : "—");
    fill("kpiGapSub", "الأرقام المالية محفوظة بره المكتب · الهدف " + (G0.deadline || ""));
    fill("kpiToday", T.cashToday);
    fill("kpiOrders", T.orders);
    fill("kpiOrdersSub", T.ordersNote);
    var FR = D.freelance || { rows: [] };
    var totUsd = (FR.rows || []).filter(function (r) { return !r.closed; }).reduce(function (a, r) { return a + (r.usd || 0); }, 0);
    var frPlats = FR.platforms || [];
    var frCount = frPlats.length ? frPlats.reduce(function (x, p3) { return x + (p3.count || 0); }, 0) : (FR.rows || []).length;
    fill("kpiOffers", toArabicDigits(frCount) + " عروض");
    fill("kpiOffersSub", "لو كلهم قفلوا $" + String(totUsd).replace(/\B(?=(\d{3})+(?!\d))/g, "٬") + " ≈ " + toArabicDigits(Math.round(totUsd * (FR.rate || 54.4))).replace(/\B(?=(\d{3})+(?!\d))/g, "٬") + " جنيه");
    var bar = $("kpiBar"); if (bar) bar.style.width = Math.max(0, Math.min(100, T.pct || 0)) + "%";

    list("todayDone", T.done, false);
    list("todayWait", T.wait, false);
    list("todayNext", T.next, true);

    var strip = $("todayStrip");
    if (strip) strip.textContent = toArabicDigits((FR.rows || []).length) + " عروض فريلانس برّه · الأرقام المالية محفوظة بره المكتب";
  })();

  /* ---------------- decisions ---------------- */
  var DEC_KEY = "apg_decisions_v2";
  function decidedMap() {
    try { return JSON.parse(localStorage.getItem(DEC_KEY) || "{}"); } catch (e) { return {}; }
  }
  function markDecided(id, choice) {
    try {
      var m = decidedMap(); m[id] = { choice: choice, at: new Date().toISOString() };
      localStorage.setItem(DEC_KEY, JSON.stringify(m));
    } catch (e) {}
  }

  var decWrap = $("decisions");
  D.decisions.forEach(function (dc) {
    var c = el("article", "card decision");
    var top = el("div", "card-top");
    top.appendChild(el("span", "card-tag", "قسم " + dc.dept));
    var chip = el("span", "chip now", "محتاج قرارك");
    top.appendChild(chip);
    c.appendChild(top);
    c.appendChild(el("h3", "card-title", dc.title));
    c.appendChild(el("p", "card-body", dc.why));
    if (dc.note) c.appendChild(el("div", "note-line", dc.note));
    c.appendChild(el("div", "impact", dc.impact));

    var box = el("div", "decide");
    var hint = el("p", "decide-hint", "اختار واحد، أو اكتب رأيك في سطر:");
    box.appendChild(hint);

    var btnWrap = el("div", "decide-opts");
    var other = el("textarea");
    other.className = "decide-other";
    other.placeholder = "أو اكتب رأيك هنا";
    other.setAttribute("aria-label", "رأيك");
    var sendOther = el("button", "btn send decide-send", "ابعته");
    var state = el("p", "decide-state");
    state.hidden = true;

    function submit(choice) {
      var iso = new Date().toISOString();
      var cmd = "قرار: " + dc.id + " — " + dc.title +
                "\nالاختيار: " + choice +
                "\nالوقت: " + iso;
      Array.prototype.forEach.call(c.querySelectorAll("button, textarea"), function (b) { b.disabled = true; });
      state.hidden = false;
      state.className = "decide-state";
      state.textContent = "بتبعت…";
      sendCommand("قرارات", cmd, function () {
        markDecided(dc.id, choice);
        chip.className = "chip ok";
        chip.textContent = "اتبعت رأيك";
        hint.hidden = true;
        state.className = "decide-state ok";
        state.textContent = "اتبعت رأيك: " + choice + " · " + timeNow();
      }, function () {
        Array.prototype.forEach.call(c.querySelectorAll("button, textarea"), function (b) { b.disabled = false; });
        state.className = "decide-state bad";
        state.textContent = "مابعتهاش — الشبكة قطعت. جرّب تاني.";
      });
    }

    dc.options.forEach(function (o) {
      var b = el("button", "decide-btn", o);
      b.type = "button";
      b.addEventListener("click", function () { submit(o); });
      btnWrap.appendChild(b);
    });
    box.appendChild(btnWrap);
    box.appendChild(other);
    sendOther.type = "button";
    sendOther.addEventListener("click", function () {
      var v = (other.value || "").trim();
      if (!v) { other.focus(); return; }
      submit(v);
    });
    box.appendChild(sendOther);
    box.appendChild(state);
    c.appendChild(box);

    var prev = dc.decided ? { choice: dc.decided.choice, at: dc.decided.at } : decidedMap()[dc.id];
    if (prev) {
      chip.className = "chip ok";
      chip.textContent = "اتبعت رأيك";
      hint.hidden = true;
      Array.prototype.forEach.call(c.querySelectorAll("button, textarea"), function (b) { b.disabled = true; });
      hint.hidden = true;
      state.hidden = false;
      state.className = "decide-state ok";
      state.textContent = "اتبعت رأيك: " + prev.choice;
    }

    decWrap.appendChild(c);
  });


  /* ---------------- جسر الشيت: fetch + إعادة محاولة + كاش محلي ---------------- */
  var SHEET_STAMP_FMT = null;
  function sheetStamp(ts) {
    try {
      if (!SHEET_STAMP_FMT) SHEET_STAMP_FMT = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" });
      return SHEET_STAMP_FMT.format(new Date(ts));
    } catch (e) { return ""; }
  }
  function sheetCacheRead(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.rows || !o.rows.length) return null;
      return o;
    } catch (e) { return null; }
  }
  function sheetCacheWrite(key, rows) {
    try { localStorage.setItem(key, JSON.stringify({ ts: Date.now(), rows: rows })); } catch (e) { /* التخزين ممتلئ أو مقفول */ }
  }
  function bridgeFetch(url, ms) {
    return new Promise(function (resolve, reject) {
      var ctl = (typeof AbortController !== "undefined") ? new AbortController() : null;
      var timer = setTimeout(function () {
        try { if (ctl) ctl.abort(); } catch (e) {}
        reject(new Error("timeout"));
      }, ms);
      fetch(url, { cache: "no-store", signal: ctl ? ctl.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error("http " + r.status); return r.json(); })
        .then(function (j) { clearTimeout(timer); resolve(j); })
        .catch(function (e) { clearTimeout(timer); reject(e); });
    });
  }
  function bridgeJsonp(limit, ms) {
    return new Promise(function (resolve, reject) {
      var name = "apgCb" + Math.floor(Math.random() * 1e9);
      var sc = document.createElement("script");
      var done = false;
      var timer = setTimeout(function () { finish(new Error("timeout")); }, ms);
      function finish(err, data) {
        if (done) return; done = true;
        clearTimeout(timer);
        try { delete window[name]; } catch (e) { window[name] = null; }
        if (sc.parentNode) sc.parentNode.removeChild(sc);
        if (err) reject(err); else resolve(data);
      }
      window[name] = function (data) {
        if (data && data.error) { finish(new Error("auth")); return; }
        finish(null, data);
      };
      sc.onerror = function () { finish(new Error("load")); };
      sc.src = withToken(BRIDGE_URL + (BRIDGE_URL.indexOf("?") >= 0 ? "&" : "?") + "callback=" + name + "&limit=" + limit);
      document.body.appendChild(sc);
    });
  }
  /* المحاولة الأولى + إعادتين تلقائيين، وبعدهم JSONP، وبعدهم الكاش */
  function readBridge(limit, cacheKey, ok, fail) {
    var url = withToken(BRIDGE_URL + (BRIDGE_URL.indexOf("?") >= 0 ? "&" : "?") + "limit=" + limit);
    var tries = 0;
    var MAX = 3;
    function good(rows) {
      if (!rows || rows.error) {
        if (isTokenError(rows)) authFail();
        fail(1);
        return;
      }
      sheetCacheWrite(cacheKey, rows);
      ok(rows);
    }
    function attempt() {
      tries++;
      bridgeFetch(url, 9000).then(good).catch(function () {
        if (tries < MAX) { setTimeout(attempt, 900 * tries); return; }
        bridgeJsonp(limit, 12000).then(good).catch(function (err) {
          if (err && err.message === "auth") { authFail(); fail(1); return; }
          fail(tries + 1);
        });
      });
    }
    attempt();
  }
  function retryBtn(onClick) {
    var b = el("button", "retry-btn", "جرّب تاني");
    b.type = "button";
    b.addEventListener("click", onClick);
    return b;
  }

  /* ---------------- آخر اللي وصل للشيت ---------------- */
  (function () {
    var wrap = $("sheetFeed");
    if (!wrap || D.public) return;

    function fmtTs(v) {
      try {
        var d = new Date(v);
        if (isNaN(d.getTime())) return String(v);
        return new Intl.DateTimeFormat("ar-EG", {
          day: "numeric", month: "short", hour: "numeric", minute: "2-digit"
        }).format(d);
      } catch (e) { return String(v); }
    }

    function paint(rows) {
      wrap.innerHTML = "";
      var body = (rows || []).slice(1);
      if (!body.length) {
        wrap.appendChild(el("p", "feed-empty", "مفيش حاجة في الشيت لسه."));
        return;
      }
      var last = body[body.length - 1] || [];
      var line = el("p", "feed-empty", "الشيت متزامن · آخر سطر اتسجل: " + fmtTs(last[0]));
      wrap.appendChild(line);
    }
    function start() {
      wrap.innerHTML = "";
      wrap.appendChild(el("p", "feed-empty", "بيقرا من الشيت…"));
      readBridge(12, "apg.sheet.feed.v1", paint, function () {
        var cached = sheetCacheRead("apg.sheet.feed.v1");
        wrap.innerHTML = "";
        if (cached) {
          paint(cached.rows);
          wrap.appendChild(el("p", "feed-empty", "الشيت مش رادّ دلوقتي — دي آخر نسخة محفوظة · آخر تحديث ناجح: " + sheetStamp(cached.ts)));
        } else {
          wrap.appendChild(el("p", "feed-empty", "مش قادر يقرا الشيت دلوقتي، ومفيش نسخة محفوظة."));
        }
        wrap.insertBefore(retryBtn(start), wrap.firstChild);
      });
    }
    start();
  })();

  /* ---------------- goal + plan + finance + launch ---------------- */
  (function () {
    var G = D.goal;
    if (G) {
      var set = function (id, v) { var n = $(id); if (n && v != null) n.textContent = v; };
      set("goalCollected", G.collected);
      set("goalTarget", G.target);
      set("goalDeadline", "لحد " + G.deadline);
      set("goalSub", G.sub);
      var bar = $("goalBar"); if (bar) bar.style.width = Math.max(0, Math.min(100, G.pct || 0)) + "%";
      var calc = $("goalCalc");
      if (calc && G.calc) {
        calc.innerHTML = "";
        G.calc.forEach(function (t) { calc.appendChild(el("li", "", t)); });
      }
    }

    var planWrap = $("plan");
    if (planWrap && D.plan) {
      D.plan.forEach(function (m) {
        var li = el("li", "move");
        var head = el("div", "move-head");
        head.appendChild(el("span", "move-n", String(m.n)));
        head.appendChild(el("span", "move-date", m.date));
        head.appendChild(el("span", "move-dept", m.dept));
        var chip = el("span", "chip", m.status);
        chip.className = "chip " + (/خلص/.test(m.status) ? "ok" : (/واقف/.test(m.status) ? "wait" : "plan"));
        head.appendChild(chip);
        li.appendChild(head);
        li.appendChild(el("p", "move-action", m.action));
        var meta = el("div", "move-meta");
        meta.appendChild(el("span", "move-who", m.who === "هو" ? "على إيدك" : "عليّا"));
        if (m.value) meta.appendChild(el("span", "move-val", m.value));
        li.appendChild(meta);
        if (m.dep) li.appendChild(el("p", "move-dep", "محتاجة: " + m.dep));
        planWrap.appendChild(li);
      });
    }

    var finWrap = $("finance");
    if (finWrap && D.finance) {
      function block(title, rows, cls) {
        var box = el("div", "fin-block");
        box.appendChild(el("h4", "block-title", title));
        rows.forEach(function (r) {
          var row = el("div", "fin-row " + (cls || ""));
          var left = el("div", "fin-left");
          left.appendChild(el("div", "fin-label", r.label));
          if (r.note) left.appendChild(el("div", "fin-note", r.note));
          row.appendChild(left);
          row.appendChild(el("div", "fin-val", r.value));
          box.appendChild(row);
        });
        return box;
      }
      finWrap.appendChild(block("دخل", D.finance.income, "in"));
      finWrap.appendChild(block("مصروف", D.finance.expenses, "out"));
      finWrap.appendChild(block("فرص معروضة (مش فلوس)", D.finance.offers, "offer"));
      var pr = el("div", "fin-block");
      pr.appendChild(el("h4", "block-title", "أسعار ثابتة"));
      var prWrap = el("div", "fin-prices");
      D.finance.prices.forEach(function (p2) {
        var c = el("div", "price-chip");
        c.appendChild(el("span", "pc-label", p2.label));
        c.appendChild(el("span", "pc-val", p2.value));
        prWrap.appendChild(c);
      });
      pr.appendChild(prWrap);
      finWrap.appendChild(pr);
    }

    var lWrap = $("launch");
    if (lWrap && D.launch) {
      var nn = $("launchNote"); if (nn) nn.textContent = D.launch.note;
      var t = el("table", "tbl");
      var hrow = el("tr");
      ["اليوم", "اللي خرج", "مشاهدات", "ردود", "كلام واتساب"].forEach(function (x) {
        hrow.appendChild(el("th", "", x));
      });
      t.appendChild(hrow);
      D.launch.rows.forEach(function (r) {
        var tr = el("tr");
        [r.d, r.out, r.views, r.replies, r.words].forEach(function (v, i2) {
          tr.appendChild(el("td", i2 === 0 ? "td-day" : "", v));
        });
        t.appendChild(tr);
      });
      lWrap.appendChild(t);
    }
  })();

  /* ---------------- الرقم الكبير: الفرق على هدف ديسمبر ---------------- */
  (function () {
    var G = D.goal; if (!G) return;
    var gap = $("goalGap");
    if (gap && G.gap) gap.textContent = G.gap;
  })();

  /* ---------------- لو WebGL مش متاح: الأقسام كتيلز ---------------- */
  (function () {
    var g = $("fbGrid"); if (!g || !D.departments) return;
    D.departments.forEach(function (dep) {
      var b = el("button", "fb-tile", dep.name);
      b.type = "button";
      b.addEventListener("click", function () { openDept(dep.id); });
      g.appendChild(b);
    });
  })();

  /* ---------------- أقسام الشركة كصف نضيف تحت المكتب ---------------- */
  (function () {
    var row = $("deptRow"); if (!row || !D.departments) return;
    D.departments.forEach(function (dep) {
      var b = el("button", "dept-chip", dep.name);
      b.type = "button";
      b.addEventListener("click", function () { openDept(dep.id); });
      row.appendChild(b);
    });
  })();

  /* ---------------- عروض الفريلانس اللي برّه ---------------- */
  (function () {
    var F = D.freelance;
    var wrap = $("freelance"); if (!wrap || !F) return;

    var sub = $("frSub");
    if (sub) sub.textContent = "آخر تحديث " + F.updated + " · " + F.note;

    var rows = F.rows || [];
    var rate = F.rate || 54.4;
    var active = rows.filter(function (r) { return !r.closed; });
    var total = active.reduce(function (a, r) { return a + (r.usd || 0); }, 0);
    function money(n) {
      return toArabicDigits(String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u066C"));
    }

    var plats = F.platforms || [];
    var tot = $("frTotal");
    if (tot) {
      var allCount = plats.length ? plats.reduce(function (x, p3) { return x + (p3.count || 0); }, 0) : active.length;
      var a1 = el("span", "", "عروض برّه: ");
      a1.appendChild(el("b", "", toArabicDigits(allCount)));
      tot.appendChild(a1);

      plats.forEach(function (p3) {
        var sp = el("span", "", p3.name + ": ");
        sp.appendChild(el("b", "", toArabicDigits(p3.count || 0)));
        if (p3.usd) sp.appendChild(document.createTextNode(" · $" + money(p3.usd)));
        tot.appendChild(sp);
      });

      if (!plats.length) {
        var a2 = el("span", "fr-pos", "لو كلهم قفلوا: ");
        a2.appendChild(el("b", "", "‏$" + money(total)));
        tot.appendChild(a2);
      }
      var a4 = el("span", "", "صافي بعد ١٥٪ عمولة ≈ $" + money(Math.round(total * (1 - (F.commission || 0.15)))));
      var a5 = el("span", "", "الهدف الشهري في تقرير المالك");
      tot.appendChild(a4);
      tot.appendChild(a5);
    }

    /* عدّاد المتابعة: كل عرض عدّى ٢٤ ساعة من غير رد ومفيش متابعة */
    var FU_HOURS = F.followUpHours || 24;
    function whenText(iso) {
      if (!iso) return "";
      var t = Date.parse(iso); if (isNaN(t)) return "";
      try {
        return new Intl.DateTimeFormat("ar-EG", {
          day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo"
        }).format(new Date(t));
      } catch (e) { return new Date(t).toISOString(); }
    }
    function hoursSince(iso) {
      if (!iso) return 0;
      var t = Date.parse(iso); if (isNaN(t)) return 0;
      return Math.floor((Date.now() - t) / 3600000);
    }
    function followUpText(r) {
      return "تحية طيبة، عرضي على «" + r.title + "» لسه قائم وأقدر أبدأ فورًا. لو محتاج تفاصيل أكتر أو ديمو سريع للمشروع، قول لي وأنا جاهز.";
    }
    var needFU = active.filter(function (r) { return !r.reply && !r.followUp && hoursSince(r.postedAt) >= FU_HOURS; });
    var fuBox = $("frFollow");
    if (fuBox) {
      fuBox.innerHTML = "";
      var big = el("div", "fr-fu-num", toArabicDigits(needFU.length));
      fuBox.appendChild(big);
      fuBox.appendChild(el("div", "fr-fu-lbl", "عروض مستنية رد"));
      fuBox.appendChild(el("div", "fr-fu-note", F.followUpNote || ""));
    }

    rows.forEach(function (r) {
      var c = el("div", "fr-card");

      var head = el("div", "fr-head");
      var ttl = el("div", "");
      var plat = el("div", "fr-platform", r.platform || "");
      ttl.appendChild(plat);
      ttl.appendChild(el("div", "fr-title", r.title));
      head.appendChild(ttl);
      var cls = "chip";
      if (r.status === "مقبول") cls = "chip ok";
      else if (r.status === "مرفوض") cls = "chip bad";
      else if (r.status === "رد") cls = "chip wait";
      if (r.closed) cls = "chip bad";
      head.appendChild(el("span", cls, r.status));
      c.appendChild(head);

      var meta = el("div", "fr-meta");
      meta.appendChild(el("span", "", r.platform + " · عرض " + toArabicDigits(r.ref)));
      meta.appendChild(el("span", "", "تسليم " + r.days));
      if (r.postedEstimate) {
        meta.appendChild(el("span", "", "اتقدم: النهاردة ~٧:٣٠ ص (تقديري من المنصة)"));
      } else {
        meta.appendChild(el("span", "", "اتقدم " + r.date + (r.postedAt ? " · " + whenText(r.postedAt) : "")));
      }
      c.appendChild(meta);

      var pr = el("div", "fr-price");
      pr.appendChild(el("b", "", "‏$" + money(r.usd)));
      pr.appendChild(el("span", "", "≈ " + money(Math.round(r.usd * rate)) + " جنيه"));
      c.appendChild(pr);

      if (!r.closed) {
        var h = hoursSince(r.postedAt);
        if (r.reply) {
          c.appendChild(el("div", "fr-fu-line ok", "العميل رد — " + (r.reply || "")));
        } else if (r.followUp) {
          c.appendChild(el("div", "fr-fu-line", "اتعملت متابعة · " + r.followUp));
        } else if (h >= FU_HOURS) {
          c.appendChild(el("div", "fr-fu-line due", "مستني رد · عدّى " + toArabicDigits(h) + " ساعة من التقديم"));
        } else {
          c.appendChild(el("div", "fr-fu-line", "لسه بدري · عدّى " + toArabicDigits(h) + " ساعة من التقديم"));
        }
        if (r.postedAt) {
          c.appendChild(el("div", "fr-src", r.postedEstimate
            ? "من ~٧:٣٠ ص النهاردة لحد دلوقتي (تقديري — عمر العرض من المنصة)"
            : "من " + whenText(r.postedAt) + " لحد دلوقتي"));
        }
      }

      if (r.url) {
        var a = el("a", "fr-link", "افتح العرض على المنصة");
        a.href = r.url; a.target = "_blank"; a.rel = "noopener";
        c.appendChild(a);
      } else {
        c.appendChild(el("span", "fr-none", "لينك العرض لسه مش معايا"));
      }
      wrap.appendChild(c);
    });

    /* خدمات معروضة على المنصات */
    (F.services || []).forEach(function (sv) {
      var c = el("div", "fr-card");
      var head = el("div", "fr-head");
      var ttl = el("div", "");
      ttl.appendChild(el("div", "fr-platform", "خدمة على نفذلي"));
      ttl.appendChild(el("div", "fr-title", sv.name));
      head.appendChild(ttl);
      head.appendChild(el("span", "chip wait", sv.status));
      c.appendChild(head);
      c.appendChild(el("div", "fr-meta", "تسليم " + sv.days));
      var pr = el("div", "fr-price");
      pr.appendChild(el("b", "", "‏$" + money(sv.price)));
      pr.appendChild(el("span", "", "≈ " + money(Math.round(sv.price * rate)) + " جنيه"));
      c.appendChild(pr);
      if (sv.url) {
        var a = el("a", "fr-link", "افتح الخدمة على المنصة");
        a.href = sv.url; a.target = "_blank"; a.rel = "noopener";
        c.appendChild(a);
      }
      wrap.appendChild(c);
    });

    /* منصات عندنا عددها بس من غير أسعار */
    var withRows = {};
    rows.forEach(function (r) { withRows[r.platform] = true; });
    (F.platforms || []).forEach(function (p4) {
      if (withRows[p4.name]) return;
      var c = el("div", "fr-card");
      var head = el("div", "fr-head");
      var ttl = el("div", "");
      ttl.appendChild(el("div", "fr-platform", p4.name));
      var cnt = p4.count || 0;
      ttl.appendChild(el("div", "fr-title", cnt ? toArabicDigits(cnt) + " عروض مقدّمة" : "مفيش عروض مقدّمة"));
      head.appendChild(ttl);
      head.appendChild(el("span", cnt ? "chip" : "chip wait", cnt ? "منتظر رد" : "واقف"));
      c.appendChild(head);
      c.appendChild(el("div", "fr-meta", p4.note || "السعر مش معايا"));
      wrap.appendChild(c);
    });
  })();


  /* ---------------- لينكدإن ---------------- */
  (function () {
    var L = D.linkedin;
    var root = $("view-linkedin");
    if (!L || !root) return;

    var sub = $("liSub");
    if (sub) sub.textContent = "آخر تحديث " + (L.updated || "") + (L.note ? " · " + L.note : "");

    function kpi(label, val) {
      var c = el("div", "card");
      c.appendChild(el("div", "num-label", label));
      c.appendChild(el("div", "num-value", String(val)));
      return c;
    }
    var k = $("liKpis");
    if (k) {
      k.appendChild(kpi("طلبات تواصل اتبعتت", toArabicDigits(L.sentCount || 0)));
      k.appendChild(kpi("قبولات", toArabicDigits(L.acceptedCount || 0)));
      k.appendChild(kpi("ردود", toArabicDigits(L.repliesCount || 0)));
      k.appendChild(kpi("بوستات منشورة", toArabicDigits(L.postsCount || 0)));
    }

    function empty(wrapId, txt) {
      var w = $(wrapId);
      if (!w) return;
      w.appendChild(el("div", "card", txt));
    }

    var sent = L.sent || [];
    if (sent.length) {
      var w1 = $("liSent");
      sent.forEach(function (p2) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", p2.name || ""));
        top.appendChild(el("span", "chip" + (p2.status === "رد" ? " ok" : ""), p2.status || ""));
        c.appendChild(top);
        if (p2.role) c.appendChild(el("p", "card-body", p2.role));
        c.appendChild(el("div", "fr-meta", "اتبعت " + (p2.date || "") + (p2.note ? " · " + p2.note : "")));
        w1.appendChild(c);
      });
    } else empty("liSent", "مفيش طلبات تواصل مسجلة لسه.");

    var acc = L.accepted || [];
    var wAcc = $("liAccepted");
    if (wAcc) {
      if (!acc.length) wAcc.appendChild(el("div", "card", "مفيش قبولات لحد دلوقتي."));
      acc.forEach(function (p3) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", p3.name || ""));
        top.appendChild(el("span", "chip ok", "قبل"));
        c.appendChild(top);
        if (p3.role) c.appendChild(el("p", "card-body", p3.role));
        if (p3.note) c.appendChild(el("div", "fr-meta", p3.note));
        wAcc.appendChild(c);
      });
    }

    var np = $("liNextPost");
    if (np) np.textContent = L.nextPost ? "الجاي: " + L.nextPost : "مفيش موعد بوست جاي مسجل.";

    var posts = L.posts || [];
    if (posts.length) {
      var w2 = $("liPosts");
      posts.forEach(function (po) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", po.title || ""));
        top.appendChild(el("span", "chip", po.status || ""));
        c.appendChild(top);
        c.appendChild(el("div", "fr-meta", po.date || ""));
        if (po.url) {
          var a = el("a", "fr-link", "افتح البوست");
          a.href = po.url; a.target = "_blank"; a.rel = "noopener";
          c.appendChild(a);
        }
        w2.appendChild(c);
      });
    } else empty("liPosts", "مفيش بوستات مسجلة لسه.");

    var jobs = L.jobs || [];
    if (jobs.length) {
      var w3 = $("liJobs");
      jobs.forEach(function (j) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", j.title || ""));
        c.appendChild(top);
        if (j.company) c.appendChild(el("p", "card-body", j.company));
        if (j.url) {
          var a2 = el("a", "fr-link", "افتح الوظيفة");
          a2.href = j.url; a2.target = "_blank"; a2.rel = "noopener";
          c.appendChild(a2);
        }
        w3.appendChild(c);
      });
    } else empty("liJobs", "مفيش فرص مسجلة لسه.");
  })();

  /* ---------------- تبويب الأرقام: الأرقام / المنتجات / الأنابيب / السابقة ---------------- */
  (function () {
    /* الأرقام اللي ماشي عليها */
    var nWrap = $("numbers");
    if (nWrap && D.numbers) {
      D.numbers.forEach(function (n) {
        var c = el("div", "card");
        c.appendChild(el("div", "num-label", n.label));
        c.appendChild(el("div", "num-value", n.value));
        if (n.note) c.appendChild(el("div", "num-note", n.note));
        nWrap.appendChild(c);
      });
    }

    /* المنتجات */
    var pWrap = $("products");
    if (pWrap && D.products) {
      D.products.forEach(function (pr) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", pr.name));
        c.appendChild(top);
        if (pr.price) c.appendChild(el("div", "fin-val", pr.price));
        if (pr.what) c.appendChild(el("p", "card-body", pr.what));
        pWrap.appendChild(c);
      });
    }

    /* خط أنابيب العملاء */
    var pl = D.pipeline;
    var plWrap = $("pipeline");
    if (plWrap && pl) {
      var sub = $("pipelineSub");
      if (sub) {
        sub.textContent = "مؤكد على واتساب " + toArabicDigits((pl.confirmed || []).length) +
          " · اتبعتلهم " + toArabicDigits((pl.sent || []).length) +
          " · أرقام ميتة " + toArabicDigits((pl.dead || []).length) +
          " · ردود " + toArabicDigits(pl.replies || 0) + ".";
      }
      [
        ["مؤكد إن عليهم واتساب", pl.confirmed, "ok"],
        ["اتبعتلهم ومفيش رد", pl.sent, "wait"],
        ["أرقام ميتة (مش هتتكرر)", pl.dead, "bad"]
      ].forEach(function (g) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", g[0]));
        top.appendChild(el("span", "chip " + g[2], toArabicDigits((g[1] || []).length)));
        c.appendChild(top);
        var names = el("div", "list-names");
        (g[1] || []).forEach(function (n) { names.appendChild(el("span", "name-pill", n)); });
        if (!(g[1] || []).length) names.appendChild(el("span", "empty", "مفيش"));
        c.appendChild(names);
        plWrap.appendChild(c);
      });
    }

    /* سابقة الأعمال */
    var poWrap = $("portfolio");
    if (poWrap && D.portfolio) {
      var psub = $("portfolioSub");
      if (psub) psub.textContent = "أنظمة اتبنت واشتغلت فعلًا، " + toArabicDigits(D.portfolio.length) + " مشروع. دي اللي بتتحكي في الفيديوهات.";
      D.portfolio.forEach(function (t) { poWrap.appendChild(el("li", "", t)); });
    }
  })();

  /* ---------------- حاجات مش معروفة (في التقارير) ---------------- */
  (function () {
    var w = $("unsure"); if (!w || !D.unsure) return;
    D.unsure.forEach(function (t) {
      var c = el("div", "card");
      var top = el("div", "card-top");
      top.appendChild(el("span", "card-tag", "مش معروف"));
      c.appendChild(top);
      c.appendChild(el("p", "card-body", t));
      w.appendChild(c);
    });
  })();

  /* ---------------- لوحة القسم (sheet) ---------------- */
  var sheetEl = $("sheet");

  function closeSheet() {
    if (!sheetEl) return;
    sheetEl.hidden = true;
    document.body.style.overflow = "";
  }

  function openDept(id) {
    var dep = null;
    (D.departments || []).forEach(function (d) { if (d.id === id) dep = d; });
    if (!dep || !sheetEl) return;

    $("sheetName").textContent = dep.name;
    $("sheetRole").textContent = dep.role || "";
    var ic = $("sheetIcon");
    ic.textContent = dep.name.slice(0, 1);
    ic.setAttribute("aria-hidden", "true");

    var body = $("sheetBody");
    body.innerHTML = "";

    var head = el("div", "sec-head");
    head.appendChild(el("h2", "sec-title", "حالة القسم"));
    var st = el("div", "sheet-status");
    var chip = el("span", "chip", dep.status || "");
    if (dep.status === "شغال") chip.className = "chip ok";
    else if (dep.status === "مستني قرار") chip.className = "chip wait";
    st.appendChild(chip);
    body.appendChild(head);
    body.appendChild(st);

    if (dep.december) {
      var dh = el("div", "sec-head");
      dh.appendChild(el("h2", "sec-title", "هدف ديسمبر"));
      body.appendChild(dh);
      body.appendChild(el("p", "card-body", dep.december));
    }

    if ((dep.report || []).length) {
      var rh = el("div", "sec-head");
      rh.appendChild(el("h2", "sec-title", "تقرير القسم"));
      body.appendChild(rh);
      var rl = el("ul", "rep");
      dep.report.forEach(function (t) { rl.appendChild(el("li", "rep-item", t)); });
      body.appendChild(rl);
    }

    if ((dep.open || []).length) {
      var oh = el("div", "sec-head");
      oh.appendChild(el("h2", "sec-title", "المفتوح"));
      body.appendChild(oh);
      var ol2 = el("ul", "rep");
      dep.open.forEach(function (t) { ol2.appendChild(el("li", "rep-item warn", t)); });
      body.appendChild(ol2);
    }

    /* أمر للقسم */
    var ch = el("div", "cmd");
    ch.appendChild(el("h3", "card-title", "أمر للقسم"));
    ch.appendChild(el("p", "cmd-hint", "اكتب الأمر وهيوصل للشيت باسم القسم."));
    var ta = el("textarea", "note-line");
    ta.setAttribute("rows", "3");
    ta.setAttribute("placeholder", "مثال: ابدأ بكافيهين النهاردة");
    var act = el("div", "cmd-actions");
    var send = el("button", "send", "ابعت");
    send.type = "button";
    var out = el("p", "cmd-out", "");
    send.addEventListener("click", function () {
      var txt = (ta.value || "").trim();
      if (!txt) { out.textContent = "اكتب الأمر الأول."; return; }
      send.disabled = true;
      out.textContent = "بيبعت…";
      sendCommand(dep.name, txt, function () {
        out.textContent = "اتبعت للشيت.";
        ta.value = "";
        send.disabled = false;
      }, function () {
        out.textContent = "مش عارف أبعت دلوقتي. جرّب تاني.";
        send.disabled = false;
      });
    });
    act.appendChild(send);
    ch.appendChild(ta);
    ch.appendChild(act);
    ch.appendChild(out);
    body.appendChild(ch);

    sheetEl.hidden = false;
    document.body.style.overflow = "hidden";
    body.scrollTop = 0;
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-close]"), function (b) {
    b.addEventListener("click", closeSheet);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && sheetEl && !sheetEl.hidden) closeSheet();
  });

  /* ---------------- ابدأ بكافيهين النهاردة ---------------- */
  (function () {
    var O = D.outreach, w = $("outreach");
    if (!w || !O) return;
    var sub = $("outreachSub");
    if (sub) sub.textContent = O.date + " · " + O.note;

    (O.rows || []).forEach(function (r) {
      var c = el("div", "wa-card");
      var head = el("div", "wa-head");
      var left = el("div", "");
      left.appendChild(el("div", "wa-name", r.name));
      left.appendChild(el("div", "wa-area", r.area));
      head.appendChild(left);
      c.appendChild(head);
      if (r.why) c.appendChild(el("div", "wa-why", r.why));
      if (r.confidence) {
        var conf = el("div", "wa-conf");
        conf.appendChild(el("span", "chip wait", "تأكيد الرقم"));
        conf.appendChild(el("span", "wa-conf-t", r.confidence));
        c.appendChild(conf);
      }
      var act = el("div", "wa-actions");
      var phone = (r.phoneIntl || "").replace(/[^0-9]/g, "");
      var text = encodeURIComponent(r.msg || "");
      var waUrl = "https://wa.me/" + phone + "?text=" + text;
      var intentUrl = "intent://send?phone=" + phone + "&text=" + text +
        "#Intent;scheme=whatsapp;package=com.whatsapp.w4b;end";
      var isAndroid = /Android/i.test(navigator.userAgent || "");
      if (phone) {
        var a = el("a", "wa-btn", isAndroid ? "ابعت واتساب بزنس" : "ابعت واتساب");
        a.href = isAndroid ? intentUrl : waUrl;
        a.target = "_blank";
        a.rel = "noopener";
        act.appendChild(a);
        var a2 = el("a", "wa-alt", "واتساب العادي");
        a2.href = waUrl;
        a2.target = "_blank";
        a2.rel = "noopener";
        act.appendChild(a2);
      }
      if (r.phone) act.appendChild(el("span", "wa-num", r.phone));
      c.appendChild(act);
      w.appendChild(c);
    });
  })();

  /* ---------------- تقارير للإدارة العليا ---------------- */
  (function () {
    var w = $("reportsFeed");
    if (!w || !D.reportsFeed) return;
    D.reportsFeed.forEach(function (rep) {
      var c = el("div", "rep-card");
      c.appendChild(el("div", "rep-date", rep.date));
      c.appendChild(el("h3", "card-title", rep.title));
      if ((rep.done || []).length) {
        c.appendChild(el("div", "rep-h", "اللي اتعمل"));
        var ul = el("ul", "rep-list");
        rep.done.forEach(function (t) { ul.appendChild(el("li", "", t)); });
        c.appendChild(ul);
      }
      if ((rep.numbers || []).length) {
        c.appendChild(el("div", "rep-h", "الأرقام"));
        var ul2 = el("ul", "rep-list");
        rep.numbers.forEach(function (t) { ul2.appendChild(el("li", "", t)); });
        c.appendChild(ul2);
      }
      if ((rep.blocked || []).length) {
        c.appendChild(el("div", "rep-h", "الواقف"));
        var ul3 = el("ul", "rep-list");
        rep.blocked.forEach(function (t) { ul3.appendChild(el("li", "warn", t)); });
        c.appendChild(ul3);
      }
      w.appendChild(c);
    });
  })();

  /* ---------------- النسخة المنشورة: أرقام مجمّعة بس ----------------
     الصفحة دي عامة. مفيش أسماء ناس ولا شركات ولا أرقام موبايل ولا فلوس.
     التفاصيل الكاملة بتتبعت للمالك على الشات. */
  if (D.public) {
    function hideBlock(node) {
      if (!node) return;
      var head = node.previousElementSibling;
      if (head && head.classList && head.classList.contains("sec-head")) head.style.display = "none";
      node.style.display = "none";
    }
    function hideHead(id) {
      var n = $(id); if (!n) return;
      var h = n.closest(".sec-head"); if (h) h.style.display = "none";
    }

    /* عدّادات بدل أرقام الفلوس */
    var kpis = document.querySelectorAll(".today-kpis .kpi");
    var agg = [
      ["طلبات تواصل لينكدإن", toArabicDigits((D.linkedin && D.linkedin.sentCount) || 0),
        toArabicDigits((D.linkedin && D.linkedin.acceptedCount) || 0) + " قبول · " +
        toArabicDigits((D.linkedin && D.linkedin.repliesCount) || 0) + " ردود"],
      ["عروض فريلانس مقدّمة", toArabicDigits((D.freelance && D.freelance.platforms ? D.freelance.platforms.reduce(function (a, x) { return a + (x.count || 0); }, 0) : 0)), "برّه على المنصات"],
      ["ردود على العروض", toArabicDigits((D.linkedin && D.linkedin.repliesCount) || 0), "مفيش رد لحد دلوقتي"],
      ["بوستات منشورة", toArabicDigits((D.linkedin && D.linkedin.postsCount) || 0),
        (D.linkedin && D.linkedin.nextPost ? "الجاي: " + D.linkedin.nextPost : "")]
    ];
    Array.prototype.forEach.call(kpis, function (card, i) {
      var a = agg[i]; if (!a) return;
      var lab = card.querySelector(".kpi-label"); if (lab) lab.textContent = a[0];
      var num = card.querySelector(".kpi-num"); if (num) num.textContent = a[1];
      var sub = card.querySelector(".kpi-sub"); if (sub) sub.textContent = a[2];
      var bar = card.querySelector(".bar"); if (bar) bar.style.display = "none";
    });
    var strip = $("todayStrip");
    if (strip) strip.textContent = "العدّادات دي بتتحدّث كل يوم. التفاصيل الكاملة بتتبعت للمالك على الشات.";
    var qDec = $("quickDecisions");
    if (qDec) qDec.textContent = toArabicDigits((D.departments || []).length);
    var qOffers = $("quickOffers");
    if (qOffers) qOffers.textContent = toArabicDigits((D.freelance && D.freelance.platforms ? D.freelance.platforms.reduce(function (a, x) { return a + (x.count || 0); }, 0) : 0));
    var pSub = $("portfolioSub");
    if (pSub) pSub.textContent = "أنظمة اتبنت واشتغلت فعلًا. دي اللي بتتحكي في الفيديوهات.";

    /* اللي مش بيتنشر */
    hideHead("outreachSub"); hideBlock($("outreach"));
    hideHead("frSub"); hideBlock($("frFollow")); hideBlock($("frTotal")); hideBlock($("freelance"));
    hideBlock($("finance")); hideHead("finance");
    hideBlock(document.querySelector(".goal-card"));
    hideBlock($("decisions")); hideHead("decisions");
    hideBlock($("sheetFeed"));
    hideBlock(document.querySelector(".board-link"));
    hideBlock($("unsure"));
    hideBlock($("pipeline")); hideHead("pipelineSub");
    hideHead("liSub");
    hideBlock($("liSent"));
    hideBlock(document.querySelector("#view-reports .board-link"));

    /* لينكدإن: عنوان قسم الأسماء يتشال مع القايمة */
    var liHeads = document.querySelectorAll("#view-linkedin .sec-head");
    Array.prototype.forEach.call(liHeads, function (h) {
      var t = h.querySelector(".sec-title");
      if (t && /طلبات التواصل/.test(t.textContent)) h.style.display = "none";
    });
    var liSubEl = $("liSub");
    if (liSubEl) liSubEl.textContent = "عدّادات مجمّعة بس · آخر تحديث " + ((D.linkedin && D.linkedin.updated) || "");
  }

  /* ---------------- تبويب الوظايف ---------------- */
  (function () {
    var J = D.jobApps;
    var root = $("view-jobs");
    if (!J || !root) return;

    var sub = $("jaSub");
    if (sub) sub.textContent = "آخر تحديث " + (J.updated || "") + (J.note ? " · " + J.note : "");

    function kpi(label, val) {
      var c = el("div", "card");
      c.appendChild(el("div", "num-label", label));
      c.appendChild(el("div", "num-value", toArabicDigits(val)));
      return c;
    }
    var k = $("jaKpis");
    if (k) {
      k.appendChild(kpi("تقديمات مرسلة", J.sentCount || 0));
      k.appendChild(kpi("ردود", J.repliesCount || 0));
    }

    var JOB_KEY = "apg_job_cmd_v1";
    function jobCmds() {
      try { return JSON.parse(localStorage.getItem(JOB_KEY) || "{}"); } catch (e) { return {}; }
    }
    function saveJobCmd(key, rec) {
      try { var m = jobCmds(); m[key] = rec; localStorage.setItem(JOB_KEY, JSON.stringify(m)); } catch (e) {}
    }
    function stamp() {
      try {
        return new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" }).format(new Date());
      } catch (e) { return new Date().toISOString(); }
    }
    function jobCmdBox(key, label, onSent) {
      var box = el("div", "site-cmd");
      var inp = el("textarea", "site-cmd-in");
      inp.setAttribute("rows", "2");
      inp.placeholder = "اكتب أمرك للوظيفة دي (مثال: قدّم عليها، عدّل الرسالة، سيبها)";
      box.appendChild(inp);
      var row = el("div", "site-cmd-row");
      var btn = el("button", "site-cmd-btn", "احفظ وابعت");
      btn.type = "button";
      var st = el("span", "site-cmd-state", "");
      row.appendChild(btn); row.appendChild(st);
      box.appendChild(row);

      var prev = jobCmds()[key];
      if (prev) {
        st.className = "site-cmd-state ok";
        st.textContent = "محفوظ (" + prev.at + "): " + prev.text.slice(0, 50) + (prev.text.length > 50 ? "…" : "");
        if (prev.text) inp.value = prev.text;
      }

      btn.addEventListener("click", function () {
        var text = (inp.value || "").trim();
        var at = stamp();
        if (!text) {
          saveJobCmd(key, { text: "", at: at, status: "اتمسح" });
          st.className = "site-cmd-state";
          st.textContent = "مفيش أمر على الوظيفة دي (" + at + ")";
          return;
        }
        btn.disabled = true;
        st.className = "site-cmd-state";
        st.textContent = "بيتبعت…";
        var payload = "[وظيفة] " + label + " — " + at + " — " + text;
        sendCommand("الوظايف — " + label, payload, function () {
          saveJobCmd(key, { text: text, at: at, status: "اتبعت" });
          st.className = "site-cmd-state ok";
          st.textContent = "محفوظ (" + at + "): " + text.slice(0, 50) + (text.length > 50 ? "…" : "");
          btn.disabled = false;
          if (onSent) onSent();
        }, function () {
          st.className = "site-cmd-state bad";
          st.textContent = "مابعتش — جرّب تاني";
          btn.disabled = false;
        });
      });
      return box;
    }

    var rows = J.rows || [];
    var list = $("jaList");
    if (list) {
      if (!rows.length) list.appendChild(el("div", "card", "مفيش تقديمات مسجلة لسه."));
      rows.forEach(function (r) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", r.company || ""));
        var cls = r.status === "رد" ? "chip ok" : (r.status === "محتاج تفعيل" ? "chip bad" : "chip plan");
        top.appendChild(el("span", cls, r.status || ""));
        c.appendChild(top);
        if (r.title) c.appendChild(el("p", "card-body", r.title));
        var meta = [];
        if (r.country) meta.push(r.country);
        if (r.via) meta.push(r.via);
        if (r.date) meta.push("اتقدم " + r.date);
        if (r.ref) meta.push("رقم " + r.ref);
        c.appendChild(el("div", "fr-meta", meta.join(" · ")));
        if (r.lastCheck) c.appendChild(el("div", "fr-src", "آخر فحص: " + r.lastCheck));
        if (r.url) {
          var a3 = el("a", "fr-link", "افتح الوظيفة");
          a3.href = r.url; a3.target = "_blank"; a3.rel = "noopener";
          c.appendChild(a3);
        }
        c.appendChild(jobCmdBox("app:" + (r.company || "") + ":" + (r.ref || r.title || ""),
          (r.company || "") + " — " + (r.title || "")));
        list.appendChild(c);
      });
    }
    var mailN = $("jaMail");
    if (mailN) mailN.textContent = J.mailNote || "";
    var actN = $("jaActivate");
    if (actN) actN.textContent = J.activateNote || "";

    var bl = $("jaBlocked");
    if (bl) {
      var blocked = J.blocked || [];
      if (!blocked.length) bl.appendChild(el("div", "card", "مفيش حاجة واقفة على إيدك."));
      blocked.forEach(function (r) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", r.company || ""));
        top.appendChild(el("span", "chip wait", "واقف"));
        c.appendChild(top);
        if (r.title) c.appendChild(el("p", "card-body", r.title));
        var meta = [];
        if (r.place) meta.push(r.place);
        if (r.why) meta.push(r.why);
        c.appendChild(el("div", "fr-meta", meta.join(" · ")));
        bl.appendChild(c);
      });
    }

    var F = J.focus;
    var fSub = $("jaFocusSub");
    if (fSub) fSub.textContent = F ? "الوظيفة اللي عليها الدور دلوقتي." : "";
    var fWrap = $("jaFocus");
    if (fWrap && F) {
      var fc = el("div", "card");
      var ft = el("div", "card-top");
      ft.appendChild(el("span", "card-title", F.company || ""));
      ft.appendChild(el("span", "chip wait", F.status || ""));
      fc.appendChild(ft);
      fc.appendChild(el("p", "card-body", (F.title || "") + " — " + (F.country || "") + " — " + (F.via || "")));
      if (F.note) fc.appendChild(el("div", "fr-meta", F.note));
      if (F.url) {
        var fa = el("a", "fr-link", "افتح الوظيفة");
        fa.href = F.url; fa.target = "_blank"; fa.rel = "noopener";
        fc.appendChild(fa);
      }
      fc.appendChild(jobCmdBox("focus:" + (F.company || ""), (F.company || "") + " — " + (F.title || "")));
      fWrap.appendChild(fc);
    }

    var naSub = $("jaOffersSub");
    if (naSub) naSub.textContent = "فرص اتلقت ومحصلش تقديم عليها — وسبب كل واحدة.";
    var naWrap = $("jaOffers");
    if (naWrap) {
      (J.notApplied || []).forEach(function (j) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", j.company || ""));
        top.appendChild(el("span", "chip wait", "لسه ما اتبعتش"));
        c.appendChild(top);
        if (j.title) c.appendChild(el("p", "card-body", j.title));
        if (j.note) c.appendChild(el("div", "fr-meta", j.note));
        if (j.url) {
          var a2 = el("a", "fr-link", "افتح الوظيفة");
          a2.href = j.url; a2.target = "_blank"; a2.rel = "noopener";
          c.appendChild(a2);
        }
        c.appendChild(jobCmdBox("na:" + (j.company || ""), (j.company || "") + " — " + (j.title || "")));
        naWrap.appendChild(c);
      });
    }


    var nx = $("jaNext");
    if (nx) nx.textContent = J.next || "";
  })();

  /* ---------------- تبويب القنوات: كل حاجة طلعت في الشات ---------------- */
  (function () {
    var C = D.channels;
    var root = $("view-channels");
    if (!C || !root) return;

    var sub = $("chSub");
    if (sub) sub.textContent = "آخر تحديث " + (C.updated || "") + (C.note ? " · " + C.note : "");

    function card(title, body, chipText, chipCls) {
      var c = el("div", "card");
      if (title || chipText) {
        var top = el("div", "card-top");
        if (title) top.appendChild(el("span", "card-title", title));
        if (chipText) top.appendChild(el("span", "chip " + (chipCls || "plan"), chipText));
        c.appendChild(top);
      }
      if (body) c.appendChild(el("p", "card-body", body));
      return c;
    }

    /* التواصل وردود العملاء — نفس الزرارين، ونص قابل للتعديل */
    var isAndroid = /Android/i.test(navigator.userAgent || "");
    function renderWa(list, box, emptyText) {
      if (!box) return;
      (list || []).forEach(function (o) {
        var c = el("div", "wa-card");
        var head = el("div", "wa-head");
        var left = el("div", "");
        left.appendChild(el("div", "wa-name", o.name || ""));
        left.appendChild(el("div", "wa-area", [o.kind, o.place].filter(Boolean).join(" · ")));
        head.appendChild(left);
        var chip = el("span", "chip plan", o.status || "");
        head.appendChild(chip);
        c.appendChild(head);

        if (o.line) c.appendChild(el("p", "card-body", o.line));
        else if (!o.msg) c.appendChild(el("p", "card-body", "النص محفوظ بره المكتب — ابعته من واتساب."));

        var phone = (o.phoneIntl || "").replace(/[^0-9]/g, "");

        var ta = null;
        if (o.msg) {
          ta = el("textarea", "wa-edit");
          ta.value = o.msg;
          ta.setAttribute("rows", "5");
          c.appendChild(ta);
        }

        var act = el("div", "wa-actions");
        var aBiz = el("a", "wa-btn", "واتساب أعمال");
        var aNorm = el("a", "wa-alt", "واتساب عادي");
        [aBiz, aNorm].forEach(function (a) { a.target = "_blank"; a.rel = "noopener"; });
        act.appendChild(aBiz);
        act.appendChild(aNorm);
        if (o.phone) act.appendChild(el("span", "wa-num", o.phone));
        c.appendChild(act);
        if (o.at) c.appendChild(el("p", "fr-src", "ردّت " + o.at));

        function refresh() {
          var text = ta ? encodeURIComponent(ta.value || "") : "";
          var waUrl = "https://wa.me/" + phone + (text ? "?text=" + text : "");
          var intentUrl = "intent://send?phone=" + phone + (text ? "&text=" + text : "") +
            "#Intent;scheme=whatsapp;package=com.whatsapp.w4b;end";
          aNorm.href = waUrl;
          aBiz.href = isAndroid ? intentUrl : waUrl;
        }
        refresh();
        if (ta) {
          ta.addEventListener("input", refresh);
          ta.addEventListener("change", refresh);
        }

        box.appendChild(c);
      });
      if (!(list || []).length) box.appendChild(card("", emptyText, "", ""));
    }
    renderWa(C.replies, $("chReplies"), "مفيش ردود عملاء لسه.");
    renderWa(C.outreach, $("chOutreach"), "مفيش دفعة تواصل مسجلة.");

    /* المنتجات */
    var pWrap = $("products");
    if (pWrap && D.products) {
      D.products.forEach(function (pr) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", pr.name));
        c.appendChild(top);
        if (pr.price) c.appendChild(el("div", "fin-val", pr.price));
        if (pr.what) c.appendChild(el("p", "card-body", pr.what));
        pWrap.appendChild(c);
      });
    }

    /* خط أنابيب العملاء */
    var pl = D.pipeline;
    var plWrap = $("pipeline");
    if (plWrap && pl) {
      var sub = $("pipelineSub");
      if (sub) {
        sub.textContent = "مؤكد على واتساب " + toArabicDigits((pl.confirmed || []).length) +
          " · اتبعتلهم " + toArabicDigits((pl.sent || []).length) +
          " · أرقام ميتة " + toArabicDigits((pl.dead || []).length) +
          " · ردود " + toArabicDigits(pl.replies || 0) + ".";
      }
      [
        ["مؤكد إن عليهم واتساب", pl.confirmed, "ok"],
        ["اتبعتلهم ومفيش رد", pl.sent, "wait"],
        ["أرقام ميتة (مش هتتكرر)", pl.dead, "bad"]
      ].forEach(function (g) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", g[0]));
        top.appendChild(el("span", "chip " + g[2], toArabicDigits((g[1] || []).length)));
        c.appendChild(top);
        var names = el("div", "list-names");
        (g[1] || []).forEach(function (n) { names.appendChild(el("span", "name-pill", n)); });
        if (!(g[1] || []).length) names.appendChild(el("span", "empty", "مفيش"));
        c.appendChild(names);
        plWrap.appendChild(c);
      });
    }

    /* سابقة الأعمال */
    var poWrap = $("portfolio");
    if (poWrap && D.portfolio) {
      var psub = $("portfolioSub");
      if (psub) psub.textContent = "أنظمة اتبنت واشتغلت فعلًا، " + toArabicDigits(D.portfolio.length) + " مشروع. دي اللي بتتحكي في الفيديوهات.";
      D.portfolio.forEach(function (t) { poWrap.appendChild(el("li", "", t)); });
    }
  })();

  /* ---------------- حاجات مش معروفة (في التقارير) ---------------- */
  (function () {
    var w = $("unsure"); if (!w || !D.unsure) return;
    D.unsure.forEach(function (t) {
      var c = el("div", "card");
      var top = el("div", "card-top");
      top.appendChild(el("span", "card-tag", "مش معروف"));
      c.appendChild(top);
      c.appendChild(el("p", "card-body", t));
      w.appendChild(c);
    });
  })();

  /* ---------------- لوحة القسم (sheet) ---------------- */
  var sheetEl = $("sheet");

  function closeSheet() {
    if (!sheetEl) return;
    sheetEl.hidden = true;
    document.body.style.overflow = "";
  }

  function openDept(id) {
    var dep = null;
    (D.departments || []).forEach(function (d) { if (d.id === id) dep = d; });
    if (!dep || !sheetEl) return;

    $("sheetName").textContent = dep.name;
    $("sheetRole").textContent = dep.role || "";
    var ic = $("sheetIcon");
    ic.textContent = dep.name.slice(0, 1);
    ic.setAttribute("aria-hidden", "true");

    var body = $("sheetBody");
    body.innerHTML = "";

    var head = el("div", "sec-head");
    head.appendChild(el("h2", "sec-title", "حالة القسم"));
    var st = el("div", "sheet-status");
    var chip = el("span", "chip", dep.status || "");
    if (dep.status === "شغال") chip.className = "chip ok";
    else if (dep.status === "مستني قرار") chip.className = "chip wait";
    st.appendChild(chip);
    body.appendChild(head);
    body.appendChild(st);

    if (dep.december) {
      var dh = el("div", "sec-head");
      dh.appendChild(el("h2", "sec-title", "هدف ديسمبر"));
      body.appendChild(dh);
      body.appendChild(el("p", "card-body", dep.december));
    }

    if ((dep.report || []).length) {
      var rh = el("div", "sec-head");
      rh.appendChild(el("h2", "sec-title", "تقرير القسم"));
      body.appendChild(rh);
      var rl = el("ul", "rep");
      dep.report.forEach(function (t) { rl.appendChild(el("li", "rep-item", t)); });
      body.appendChild(rl);
    }

    if ((dep.open || []).length) {
      var oh = el("div", "sec-head");
      oh.appendChild(el("h2", "sec-title", "المفتوح"));
      body.appendChild(oh);
      var ol2 = el("ul", "rep");
      dep.open.forEach(function (t) { ol2.appendChild(el("li", "rep-item warn", t)); });
      body.appendChild(ol2);
    }

    /* أمر للقسم */
    var ch = el("div", "cmd");
    ch.appendChild(el("h3", "card-title", "أمر للقسم"));
    ch.appendChild(el("p", "cmd-hint", "اكتب الأمر وهيوصل للشيت باسم القسم."));
    var ta = el("textarea", "note-line");
    ta.setAttribute("rows", "3");
    ta.setAttribute("placeholder", "مثال: ابدأ بكافيهين النهاردة");
    var act = el("div", "cmd-actions");
    var send = el("button", "send", "ابعت");
    send.type = "button";
    var out = el("p", "cmd-out", "");
    send.addEventListener("click", function () {
      var txt = (ta.value || "").trim();
      if (!txt) { out.textContent = "اكتب الأمر الأول."; return; }
      send.disabled = true;
      out.textContent = "بيبعت…";
      sendCommand(dep.name, txt, function () {
        out.textContent = "اتبعت للشيت.";
        ta.value = "";
        send.disabled = false;
      }, function () {
        out.textContent = "مش عارف أبعت دلوقتي. جرّب تاني.";
        send.disabled = false;
      });
    });
    act.appendChild(send);
    ch.appendChild(ta);
    ch.appendChild(act);
    ch.appendChild(out);
    body.appendChild(ch);

    sheetEl.hidden = false;
    document.body.style.overflow = "hidden";
    body.scrollTop = 0;
  }

  Array.prototype.forEach.call(document.querySelectorAll("[data-close]"), function (b) {
    b.addEventListener("click", closeSheet);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && sheetEl && !sheetEl.hidden) closeSheet();
  });

  /* ---------------- ابدأ بكافيهين النهاردة ---------------- */
  (function () {
    var O = D.outreach, w = $("outreach");
    if (!w || !O) return;
    var sub = $("outreachSub");
    if (sub) sub.textContent = O.date + " · " + O.note;

    (O.rows || []).forEach(function (r) {
      var c = el("div", "wa-card");
      var head = el("div", "wa-head");
      var left = el("div", "");
      left.appendChild(el("div", "wa-name", r.name));
      left.appendChild(el("div", "wa-area", r.area));
      head.appendChild(left);
      c.appendChild(head);
      if (r.why) c.appendChild(el("div", "wa-why", r.why));
      if (r.confidence) {
        var conf = el("div", "wa-conf");
        conf.appendChild(el("span", "chip wait", "تأكيد الرقم"));
        conf.appendChild(el("span", "wa-conf-t", r.confidence));
        c.appendChild(conf);
      }
      var act = el("div", "wa-actions");
      var phone = (r.phoneIntl || "").replace(/[^0-9]/g, "");
      var text = encodeURIComponent(r.msg || "");
      var waUrl = "https://wa.me/" + phone + "?text=" + text;
      var intentUrl = "intent://send?phone=" + phone + "&text=" + text +
        "#Intent;scheme=whatsapp;package=com.whatsapp.w4b;end";
      var isAndroid = /Android/i.test(navigator.userAgent || "");
      if (phone) {
        var a = el("a", "wa-btn", isAndroid ? "ابعت واتساب بزنس" : "ابعت واتساب");
        a.href = isAndroid ? intentUrl : waUrl;
        a.target = "_blank";
        a.rel = "noopener";
        act.appendChild(a);
        var a2 = el("a", "wa-alt", "واتساب العادي");
        a2.href = waUrl;
        a2.target = "_blank";
        a2.rel = "noopener";
        act.appendChild(a2);
      }
      if (r.phone) act.appendChild(el("span", "wa-num", r.phone));
      c.appendChild(act);
      w.appendChild(c);
    });
  })();

  /* ---------------- تقارير للإدارة العليا ---------------- */
  (function () {
    var w = $("reportsFeed");
    if (!w || !D.reportsFeed) return;
    D.reportsFeed.forEach(function (rep) {
      var c = el("div", "rep-card");
      c.appendChild(el("div", "rep-date", rep.date));
      c.appendChild(el("h3", "card-title", rep.title));
      if ((rep.done || []).length) {
        c.appendChild(el("div", "rep-h", "اللي اتعمل"));
        var ul = el("ul", "rep-list");
        rep.done.forEach(function (t) { ul.appendChild(el("li", "", t)); });
        c.appendChild(ul);
      }
      if ((rep.numbers || []).length) {
        c.appendChild(el("div", "rep-h", "الأرقام"));
        var ul2 = el("ul", "rep-list");
        rep.numbers.forEach(function (t) { ul2.appendChild(el("li", "", t)); });
        c.appendChild(ul2);
      }
      if ((rep.blocked || []).length) {
        c.appendChild(el("div", "rep-h", "الواقف"));
        var ul3 = el("ul", "rep-list");
        rep.blocked.forEach(function (t) { ul3.appendChild(el("li", "warn", t)); });
        c.appendChild(ul3);
      }
      w.appendChild(c);
    });
  })();

  /* ---------------- النسخة المنشورة: أرقام مجمّعة بس ----------------
     الصفحة دي عامة. مفيش أسماء ناس ولا شركات ولا أرقام موبايل ولا فلوس.
     التفاصيل الكاملة بتتبعت للمالك على الشات. */
  if (D.public) {
    function hideBlock(node) {
      if (!node) return;
      var head = node.previousElementSibling;
      if (head && head.classList && head.classList.contains("sec-head")) head.style.display = "none";
      node.style.display = "none";
    }
    function hideHead(id) {
      var n = $(id); if (!n) return;
      var h = n.closest(".sec-head"); if (h) h.style.display = "none";
    }

    /* عدّادات بدل أرقام الفلوس */
    var kpis = document.querySelectorAll(".today-kpis .kpi");
    var agg = [
      ["طلبات تواصل لينكدإن", toArabicDigits((D.linkedin && D.linkedin.sentCount) || 0),
        toArabicDigits((D.linkedin && D.linkedin.acceptedCount) || 0) + " قبول · " +
        toArabicDigits((D.linkedin && D.linkedin.repliesCount) || 0) + " ردود"],
      ["عروض فريلانس مقدّمة", toArabicDigits((D.freelance && D.freelance.platforms ? D.freelance.platforms.reduce(function (a, x) { return a + (x.count || 0); }, 0) : 0)), "برّه على المنصات"],
      ["ردود على العروض", toArabicDigits((D.linkedin && D.linkedin.repliesCount) || 0), "مفيش رد لحد دلوقتي"],
      ["بوستات منشورة", toArabicDigits((D.linkedin && D.linkedin.postsCount) || 0),
        (D.linkedin && D.linkedin.nextPost ? "الجاي: " + D.linkedin.nextPost : "")]
    ];
    Array.prototype.forEach.call(kpis, function (card, i) {
      var a = agg[i]; if (!a) return;
      var lab = card.querySelector(".kpi-label"); if (lab) lab.textContent = a[0];
      var num = card.querySelector(".kpi-num"); if (num) num.textContent = a[1];
      var sub = card.querySelector(".kpi-sub"); if (sub) sub.textContent = a[2];
      var bar = card.querySelector(".bar"); if (bar) bar.style.display = "none";
    });
    var strip = $("todayStrip");
    if (strip) strip.textContent = "العدّادات دي بتتحدّث كل يوم. التفاصيل الكاملة بتتبعت للمالك على الشات.";
    var qDec = $("quickDecisions");
    if (qDec) qDec.textContent = toArabicDigits((D.departments || []).length);
    var qOffers = $("quickOffers");
    if (qOffers) qOffers.textContent = toArabicDigits((D.freelance && D.freelance.platforms ? D.freelance.platforms.reduce(function (a, x) { return a + (x.count || 0); }, 0) : 0));
    var pSub = $("portfolioSub");
    if (pSub) pSub.textContent = "أنظمة اتبنت واشتغلت فعلًا. دي اللي بتتحكي في الفيديوهات.";

    /* اللي مش بيتنشر */
    hideHead("outreachSub"); hideBlock($("outreach"));
    hideHead("frSub"); hideBlock($("frFollow")); hideBlock($("frTotal")); hideBlock($("freelance"));
    hideBlock($("finance")); hideHead("finance");
    hideBlock(document.querySelector(".goal-card"));
    hideBlock($("decisions")); hideHead("decisions");
    hideBlock($("sheetFeed"));
    hideBlock(document.querySelector(".board-link"));
    hideBlock($("unsure"));
    hideBlock($("pipeline")); hideHead("pipelineSub");
    hideHead("liSub");
    hideBlock($("liSent"));
    hideBlock(document.querySelector("#view-reports .board-link"));

    /* لينكدإن: عنوان قسم الأسماء يتشال مع القايمة */
    var liHeads = document.querySelectorAll("#view-linkedin .sec-head");
    Array.prototype.forEach.call(liHeads, function (h) {
      var t = h.querySelector(".sec-title");
      if (t && /طلبات التواصل/.test(t.textContent)) h.style.display = "none";
    });
    var liSubEl = $("liSub");
    if (liSubEl) liSubEl.textContent = "عدّادات مجمّعة بس · آخر تحديث " + ((D.linkedin && D.linkedin.updated) || "");
  }

  /* ---------------- تبويب الوظايف ---------------- */
  (function () {
    var J = D.jobApps;
    var root = $("view-jobs");
    if (!J || !root) return;

    var sub = $("jaSub");
    if (sub) sub.textContent = "آخر تحديث " + (J.updated || "") + (J.note ? " · " + J.note : "");

    function kpi(label, val) {
      var c = el("div", "card");
      c.appendChild(el("div", "num-label", label));
      c.appendChild(el("div", "num-value", toArabicDigits(val)));
      return c;
    }
    var k = $("jaKpis");
    if (k) {
      k.appendChild(kpi("تقديمات مرسلة", J.sentCount || 0));
      k.appendChild(kpi("ردود", J.repliesCount || 0));
    }

    var JOB_KEY = "apg_job_cmd_v1";
    function jobCmds() {
      try { return JSON.parse(localStorage.getItem(JOB_KEY) || "{}"); } catch (e) { return {}; }
    }
    function saveJobCmd(key, rec) {
      try { var m = jobCmds(); m[key] = rec; localStorage.setItem(JOB_KEY, JSON.stringify(m)); } catch (e) {}
    }
    function stamp() {
      try {
        return new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" }).format(new Date());
      } catch (e) { return new Date().toISOString(); }
    }
    function jobCmdBox(key, label, onSent) {
      var box = el("div", "site-cmd");
      var inp = el("textarea", "site-cmd-in");
      inp.setAttribute("rows", "2");
      inp.placeholder = "اكتب أمرك للوظيفة دي (مثال: قدّم عليها، عدّل الرسالة، سيبها)";
      box.appendChild(inp);
      var row = el("div", "site-cmd-row");
      var btn = el("button", "site-cmd-btn", "احفظ وابعت");
      btn.type = "button";
      var st = el("span", "site-cmd-state", "");
      row.appendChild(btn); row.appendChild(st);
      box.appendChild(row);

      var prev = jobCmds()[key];
      if (prev) {
        st.className = "site-cmd-state ok";
        st.textContent = "محفوظ (" + prev.at + "): " + prev.text.slice(0, 50) + (prev.text.length > 50 ? "…" : "");
        if (prev.text) inp.value = prev.text;
      }

      btn.addEventListener("click", function () {
        var text = (inp.value || "").trim();
        var at = stamp();
        if (!text) {
          saveJobCmd(key, { text: "", at: at, status: "اتمسح" });
          st.className = "site-cmd-state";
          st.textContent = "مفيش أمر على الوظيفة دي (" + at + ")";
          return;
        }
        btn.disabled = true;
        st.className = "site-cmd-state";
        st.textContent = "بيتبعت…";
        var payload = "[وظيفة] " + label + " — " + at + " — " + text;
        sendCommand("الوظايف — " + label, payload, function () {
          saveJobCmd(key, { text: text, at: at, status: "اتبعت" });
          st.className = "site-cmd-state ok";
          st.textContent = "محفوظ (" + at + "): " + text.slice(0, 50) + (text.length > 50 ? "…" : "");
          btn.disabled = false;
          if (onSent) onSent();
        }, function () {
          st.className = "site-cmd-state bad";
          st.textContent = "مابعتش — جرّب تاني";
          btn.disabled = false;
        });
      });
      return box;
    }

    var rows = J.rows || [];
    var list = $("jaList");
    if (list) {
      if (!rows.length) list.appendChild(el("div", "card", "مفيش تقديمات مسجلة لسه."));
      rows.forEach(function (r) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", r.company || ""));
        var cls = r.status === "رد" ? "chip ok" : (r.status === "محتاج تفعيل" ? "chip bad" : "chip plan");
        top.appendChild(el("span", cls, r.status || ""));
        c.appendChild(top);
        if (r.title) c.appendChild(el("p", "card-body", r.title));
        var meta = [];
        if (r.country) meta.push(r.country);
        if (r.via) meta.push(r.via);
        if (r.date) meta.push("اتقدم " + r.date);
        if (r.ref) meta.push("رقم " + r.ref);
        c.appendChild(el("div", "fr-meta", meta.join(" · ")));
        if (r.lastCheck) c.appendChild(el("div", "fr-src", "آخر فحص: " + r.lastCheck));
        if (r.url) {
          var a3 = el("a", "fr-link", "افتح الوظيفة");
          a3.href = r.url; a3.target = "_blank"; a3.rel = "noopener";
          c.appendChild(a3);
        }
        c.appendChild(jobCmdBox("app:" + (r.company || "") + ":" + (r.ref || r.title || ""),
          (r.company || "") + " — " + (r.title || "")));
        list.appendChild(c);
      });
    }
    var mailN = $("jaMail");
    if (mailN) mailN.textContent = J.mailNote || "";
    var actN = $("jaActivate");
    if (actN) actN.textContent = J.activateNote || "";

    var bl = $("jaBlocked");
    if (bl) {
      var blocked = J.blocked || [];
      if (!blocked.length) bl.appendChild(el("div", "card", "مفيش حاجة واقفة على إيدك."));
      blocked.forEach(function (r) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", r.company || ""));
        top.appendChild(el("span", "chip wait", "واقف"));
        c.appendChild(top);
        if (r.title) c.appendChild(el("p", "card-body", r.title));
        var meta = [];
        if (r.place) meta.push(r.place);
        if (r.why) meta.push(r.why);
        c.appendChild(el("div", "fr-meta", meta.join(" · ")));
        bl.appendChild(c);
      });
    }

    var F = J.focus;
    var fSub = $("jaFocusSub");
    if (fSub) fSub.textContent = F ? "الوظيفة اللي عليها الدور دلوقتي." : "";
    var fWrap = $("jaFocus");
    if (fWrap && F) {
      var fc = el("div", "card");
      var ft = el("div", "card-top");
      ft.appendChild(el("span", "card-title", F.company || ""));
      ft.appendChild(el("span", "chip wait", F.status || ""));
      fc.appendChild(ft);
      fc.appendChild(el("p", "card-body", (F.title || "") + " — " + (F.country || "") + " — " + (F.via || "")));
      if (F.note) fc.appendChild(el("div", "fr-meta", F.note));
      if (F.url) {
        var fa = el("a", "fr-link", "افتح الوظيفة");
        fa.href = F.url; fa.target = "_blank"; fa.rel = "noopener";
        fc.appendChild(fa);
      }
      fc.appendChild(jobCmdBox("focus:" + (F.company || ""), (F.company || "") + " — " + (F.title || "")));
      fWrap.appendChild(fc);
    }

    var naSub = $("jaOffersSub");
    if (naSub) naSub.textContent = "فرص اتلقت ومحصلش تقديم عليها — وسبب كل واحدة.";
    var naWrap = $("jaOffers");
    if (naWrap) {
      (J.notApplied || []).forEach(function (j) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", j.company || ""));
        top.appendChild(el("span", "chip wait", "لسه ما اتبعتش"));
        c.appendChild(top);
        if (j.title) c.appendChild(el("p", "card-body", j.title));
        if (j.note) c.appendChild(el("div", "fr-meta", j.note));
        if (j.url) {
          var a2 = el("a", "fr-link", "افتح الوظيفة");
          a2.href = j.url; a2.target = "_blank"; a2.rel = "noopener";
          c.appendChild(a2);
        }
        c.appendChild(jobCmdBox("na:" + (j.company || ""), (j.company || "") + " — " + (j.title || "")));
        naWrap.appendChild(c);
      });
    }


    var nx = $("jaNext");
    if (nx) nx.textContent = J.next || "";
  })();

  /* ---------------- تبويب القنوات: كل حاجة طلعت في الشات ---------------- */
  (function () {
    var C = D.channels;
    var root = $("view-channels");
    if (!C || !root) return;

    var sub = $("chSub");
    if (sub) sub.textContent = "آخر تحديث " + (C.updated || "") + (C.note ? " · " + C.note : "");

    function card(title, body, chipText, chipCls) {
      var c = el("div", "card");
      if (title || chipText) {
        var top = el("div", "card-top");
        if (title) top.appendChild(el("span", "card-title", title));
        if (chipText) top.appendChild(el("span", "chip " + (chipCls || "plan"), chipText));
        c.appendChild(top);
      }
      if (body) c.appendChild(el("p", "card-body", body));
      return c;
    }

    /* التواصل وردود العملاء بيترسموا فوق بـrenderWa */

    /* المنتجات */
    var wp = $("chProducts");
    if (wp) {
      (C.products || []).forEach(function (pr) {
        var c = card(pr.name, "", pr.line || "", "ok");
        if (pr.good) c.appendChild(el("p", "card-body", "اللي تمام: " + pr.good));
        if (pr.bad) c.appendChild(el("p", "card-body", "اللي بيكسر: " + pr.bad));
        if (pr.missing) c.appendChild(el("p", "card-body", "الناقص: " + pr.missing));
        if (pr.branch) {
          var a = el("a", "fr-link", "افتح فرع cleanup/safe");
          a.href = pr.branch; a.target = "_blank"; a.rel = "noopener";
          c.appendChild(a);
        }
        wp.appendChild(c);
      });
    }

    /* مستقل */
    var ms = $("chMostaqlSub");
    if (ms) ms.textContent = (C.mostaql && C.mostaql.status) || "";
    var wm = $("chMostaql");
    if (wm) {
      ((C.mostaql && C.mostaql.rows) || []).forEach(function (r) {
        wm.appendChild(card(r.title || "", r.ref ? "رقم المشروع " + r.ref : "", "مسودة جاهزة", "plan"));
      });
    }

    /* كفيل */
    var K = C.kafeel;
    var ks = $("chKafeelSub");
    if (ks) ks.textContent = K ? ("الحالة: " + (K.status || "")) : "";
    var wk = $("chKafeel");
    if (wk && K) {
      (K.points || []).forEach(function (pt) {
        var c = el("div", "card");
        var top = el("div", "card-top");
        top.appendChild(el("span", "card-title", pt.label || ""));
        c.appendChild(top);
        if (pt.value) c.appendChild(el("p", "card-body", pt.value));
        wk.appendChild(c);
      });
      if ((K.why || []).length) {
        var cw = el("div", "card");
        var t1 = el("div", "card-top");
        t1.appendChild(el("span", "card-title", "سبب الرفض المحتمل"));
        t1.appendChild(el("span", "chip bad", "تقدير"));
        cw.appendChild(t1);
        K.why.forEach(function (w2) { cw.appendChild(el("p", "card-body", w2)); });
        if (K.whyNote) cw.appendChild(el("div", "fr-meta", K.whyNote));
        wk.appendChild(cw);
      }
      if (K.next) {
        var cn = el("div", "card");
        var t2 = el("div", "card-top");
        t2.appendChild(el("span", "card-title", "الجاي"));
        t2.appendChild(el("span", "chip wait", K.status || ""));
        cn.appendChild(t2);
        cn.appendChild(el("p", "card-body", K.next));
        wk.appendChild(cn);
      }
    }
    var wkt = $("chKafeelText");
    if (wkt && K && K.fixedText) {
      var ct = el("div", "card");
      var tt = el("div", "card-top");
      tt.appendChild(el("span", "card-title", K.fixedTitle || ""));
      tt.appendChild(el("span", "chip ok", "جاهز"));
      ct.appendChild(tt);
      var pre = el("p", "card-body kf-text", K.fixedText);
      ct.appendChild(pre);
      wkt.appendChild(ct);
    }


    /* لينكدإن */
    var ls = $("chLiSub");
    if (ls) {
      ls.textContent = "البروفايل: " + ((C.linkedin && C.linkedin.profile) || "");
    }
    var wl = $("chLinkedin");
    if (wl) {
      ((C.linkedin && C.linkedin.rows) || []).forEach(function (r) {
        wl.appendChild(card(r.title || "", "", r.status || "", r.cls || "plan"));
      });
    }
  })();

  /* ---------------- تبويب المواقع: كل منصة بكارت ---------------- */
  (function () {
    var S = D.sites;
    var root = $("view-sites");
    if (!S || !root) return;
    var sub = $("stSub");
    if (sub) sub.textContent = "آخر تحديث " + (S.updated || "") + (S.note ? " · " + S.note : "");
    var w = $("stList");
    if (!w) return;
    var CMD_KEY = "apg_site_cmd_v1";
    function cmds() {
      try { return JSON.parse(localStorage.getItem(CMD_KEY) || "{}"); } catch (e) { return {}; }
    }
    function saveCmd(name, rec) {
      try { var m = cmds(); m[name] = rec; localStorage.setItem(CMD_KEY, JSON.stringify(m)); } catch (e) {}
    }
    function today() {
      try {
        return new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date());
      } catch (e) { return new Date().toISOString(); }
    }

    (S.rows || []).forEach(function (r) {
      var c = el("div", "card");
      var top = el("div", "card-top");
      top.appendChild(el("span", "card-title", r.name || ""));
      top.appendChild(el("span", "chip " + (r.cls || "plan"), r.badge || ""));
      c.appendChild(top);
      if (r.account) c.appendChild(el("p", "card-body", r.account));
      if (r.sent) c.appendChild(el("p", "card-body", r.sent));
      if (r.open) c.appendChild(el("p", "card-body", r.open));
      if (r.next) c.appendChild(el("div", "site-next", "الخطوة الجاية: " + r.next));
      if (r.link) {
        var la = el("a", "fr-link", r.linkLabel || "افتح");
        la.href = r.link; la.target = "_blank"; la.rel = "noopener";
        c.appendChild(la);
      }

      /* أمر للمنصة — بيتبعت لنفس جسر الأوامر */
      var box = el("div", "site-cmd");
      var inp = el("textarea", "site-cmd-in");
      inp.setAttribute("rows", "2");
      inp.placeholder = "اكتب أمرك للمنصة دي (مثال: قدّم على المشروع ده، غيّر الوصف، ارفع صورة)";
      box.appendChild(inp);
      var row = el("div", "site-cmd-row");
      var btn = el("button", "site-cmd-btn", "ابعت الأمر");
      btn.type = "button";
      var st = el("span", "site-cmd-state", "");
      row.appendChild(btn);
      row.appendChild(st);
      box.appendChild(row);
      c.appendChild(box);

      var last = cmds()[r.name || ""];
      if (last) {
        st.textContent = "آخر أمر (" + last.at + "): " + last.text.slice(0, 60) + (last.text.length > 60 ? "…" : "") + " — " + (last.status || "");
        st.className = "site-cmd-state " + (last.ok ? "ok" : "bad");
      }

      btn.addEventListener("click", function () {
        var text = (inp.value || "").trim();
        if (!text) { inp.focus(); return; }
        var at = today();
        var payload = "[" + (r.name || "") + "] " + at + " — " + text;
        btn.disabled = true;
        st.className = "site-cmd-state";
        st.textContent = "بيتبعت…";
        sendCommand("المواقع — " + (r.name || ""), payload, function () {
          saveCmd(r.name || "", { text: text, at: at, status: "اتبعت", ok: true });
          st.className = "site-cmd-state ok";
          st.textContent = "آخر أمر (" + at + "): " + text.slice(0, 60) + (text.length > 60 ? "…" : "") + " — اتبعت";
          inp.value = "";
          btn.disabled = false;
        }, function () {
          saveCmd(r.name || "", { text: text, at: at, status: "فشل الإرسال", ok: false });
          st.className = "site-cmd-state bad";
          st.textContent = "الأمر مابعتش — جرّب تاني";
          btn.disabled = false;
        });
      });

      w.appendChild(c);
    });
  })();

  /* ---------------- عروض مستقل (في تاب المواقع) ---------------- */
  (function () {
    (function () {
      var wrap = $("jaMostaql");
      var sub = $("jaMostaqlSub");
      if (!wrap) return;
      function empty(txt) {
        wrap.innerHTML = "";
        wrap.appendChild(el("div", "card", txt));
      }
      function fmtTs(v) {
        try {
          var d = new Date(v);
          if (isNaN(d.getTime())) return String(v);
          return new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "Africa/Cairo" }).format(d);
        } catch (e) { return String(v); }
      }
      function render(rows) {
        var all = (rows || []).slice(1).filter(function (r) {
          return String(r[2] || "").trim().indexOf("[عرض]") === 0;
        }).reverse();
        /* الأحدث الأول، وأول سطر لكل عرض هو اللي بيظهر — عشان تحديث الحالة مايعملش كارت تاني */
        var seenRef = {}, offers = [];
        all.forEach(function (r) {
          var txt0 = String(r[2] || "").replace("[عرض]", "").trim();
          var ref0 = txt0.split(" — ")[0].trim();
          if (seenRef[ref0]) return;
          seenRef[ref0] = 1;
          offers.push(r);
        });
        if (!offers.length) { empty("مفيش عروض لسه"); if (sub) sub.textContent = "بتتقرا من الشيت — مفيش سطور [عرض] لحد دلوقتي."; return; }
        wrap.innerHTML = "";
        offers.forEach(function (r) {
          var text = String(r[2] || "").replace("[عرض]", "").trim();
          var parts = text.split(" — ").map(function (x) { return x.trim(); }).filter(Boolean);
          var url = (text.match(/https?:\/\/[^\s]+/) || [])[0] || "";
          var c = el("div", "card");
          var top = el("div", "card-top");
          top.appendChild(el("span", "card-title", parts[1] || parts[0] || "عرض"));
          var st0 = parts[parts.length - 1] || "مسجل";
          var cls0 = /مستبعد|مرفوض|ملغي|مغلق/.test(st0) ? "bad" : (/مقبول|اتقبل|قيد التنفيذ/.test(st0) ? "ok" : "plan");
          top.appendChild(el("span", "chip " + cls0, st0));
          c.appendChild(top);
          if (parts[2]) c.appendChild(el("div", "fin-val", parts[2]));
          var meta = [];
          if (parts[0]) meta.push("رقم " + parts[0]);
          if (parts[3]) meta.push("المدة " + parts[3]);
          if (r[1]) meta.push(String(r[1]).replace("العروض — ", ""));
          meta.push("اتسجل " + fmtTs(r[0]));
          c.appendChild(el("div", "fr-meta", meta.join(" · ")));
          if (url) {
            var a = el("a", "fr-link", "افتح المشروع");
            a.href = url; a.target = "_blank"; a.rel = "noopener";
            c.appendChild(a);
          }
          wrap.appendChild(c);
        });
        if (sub) sub.textContent = "بتتقرا من الشيت · " + toArabicDigits(offers.length) + " عرض مسجل.";
      }
      function start() {
        empty("بيقرا من الشيت…");
        if (sub) sub.textContent = "بيقرا من الشيت…";
        readBridge(200, "apg.sheet.offers.v1", render, function () {
          var cached = sheetCacheRead("apg.sheet.offers.v1");
          if (cached) {
            render(cached.rows);
            if (sub) sub.textContent = "الشيت مش رادّ دلوقتي — دي آخر نسخة محفوظة · آخر تحديث ناجح: " + sheetStamp(cached.ts);
          } else {
            empty("مش قادر يقرا الشيت دلوقتي، ومفيش نسخة محفوظة.");
            if (sub) sub.textContent = "فشلت المحاولات. اضغط «جرّب تاني».";
          }
          wrap.insertBefore(retryBtn(start), wrap.firstChild);
        });
      }
      start();
    })();

  })();

  try {
    if (location.search.indexOf("reset_token") >= 0) clearToken();
  } catch (e) {}

  show("office");

  if (!getToken()) showGate("");

  /* PWA: تسجيل الـservice worker بمسار نسبي */
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () { /* بدون إزعاج */ });
    });
  }
})();

