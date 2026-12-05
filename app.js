/* ============================================================================
 * The Pharmacopoeia — app logic
 * Standalone, no build step, no dependencies. Progress lives in localStorage.
 * ==========================================================================*/
(function () {
  "use strict";

  var D = window.PHARM_DATA;
  var DRUGS = D.drugs;
  var HOUSE = {};
  D.houses.forEach(function (h) { HOUSE[h.id] = h; });
  var BY_ID = {};
  DRUGS.forEach(function (d) { d.houseObj = HOUSE[d.house]; BY_ID[d.id] = d; });

  /* ---------------- persistence ---------------- */
  var KEY = "pharm.v1";
  var store = load();
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || blank(); }
    catch (e) { return blank(); }
  }
  function blank() {
    return { xp: 0, streak: 0, lastDay: null, answers: 0, correct: 0, best: 0,
             mastery: {}, seen: {}, done: false };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function touchStreak() {
    var t = today();
    if (store.lastDay === t) return;
    var y = new Date(Date.now() - 864e5);
    var yk = y.getFullYear() + "-" + (y.getMonth() + 1) + "-" + y.getDate();
    store.streak = store.lastDay === yk ? store.streak + 1 : 1;
    store.lastDay = t; save();
  }

  /* ---------------- levels ---------------- */
  var RANKS = ["Apprentice", "Novice Alchemist", "Journeyman", "Potion Master",
    "Court Physician", "Keeper of the Codex", "Grand Maester", "Archmaester of Pharmacy"];
  function levelFloor(n) { return Math.round(100 * Math.pow(n - 1, 1.55)); }
  function levelOf(xp) {
    var n = 1; while (levelFloor(n + 1) <= xp) n++; return n;
  }
  function rankName(lvl) { return RANKS[Math.min(lvl - 1, RANKS.length - 1)]; }

  /* ---------------- mastery ---------------- */
  function m(id) { return store.mastery[id] || (store.mastery[id] = { a: 1, b: 1, n: 0 }); }
  function masteryPct(id) { var x = m(id); return x.a / (x.a + x.b); }
  function overallMastery() {
    var s = 0; DRUGS.forEach(function (d) { s += masteryPct(d.id); }); return s / DRUGS.length;
  }

  /* ---------------- question generation ---------------- */
  var AXES = [
    { key: "cls", label: "class", q: function (d) { return "To which order does <b>" + d.name + "</b> belong?"; } },
    { key: "vd", label: "volume of distribution", q: function (d) { return "What is the volume of distribution (Vd) of <b>" + d.name + "</b>?"; } },
    { key: "bioavail", label: "bioavailability", q: function (d) { return "How is <b>" + d.name + "</b> absorbed / what is its bioavailability?"; } },
    { key: "adverse", label: "adverse effects", q: function (d) { return "Which set of adverse effects best fits <b>" + d.name + "</b>?"; } },
    { key: "uses", label: "indications", q: function (d) { return "What are the main indications for <b>" + d.name + "</b>?"; } }
  ];

  function sample(arr, n, exclude) {
    var pool = arr.filter(function (x) { return x !== exclude; });
    for (var i = pool.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0; var t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    return pool.slice(0, n);
  }

  function makeQuestion(drug, axis) {
    // Distractors preferentially from the same house (harder, more meaningful).
    var houseMates = DRUGS.filter(function (x) { return x.house === drug.house && x.id !== drug.id; });
    var others = DRUGS.filter(function (x) { return x.house !== drug.house; });
    var distractors = sample(houseMates, 3).concat(sample(others, 3)).slice(0, 3);
    var opts = distractors.map(function (x) { return { text: x[axis.key], correct: false }; });
    opts.push({ text: drug[axis.key], correct: true });
    // shuffle
    for (var i = opts.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0; var t = opts[i]; opts[i] = opts[j]; opts[j] = t; }
    return { drug: drug, axis: axis, prompt: axis.q(drug), options: opts };
  }

  /* Adaptive pick: weight toward low-mastery drugs. */
  function pickDrug() {
    var weights = DRUGS.map(function (d) {
      var pm = masteryPct(d.id);
      var seenPenalty = (store.seen[d.id] || 0) * 0.15;
      return Math.max(0.05, (1 - pm) + 0.2 - seenPenalty * 0.0); // low mastery -> high weight
    });
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var r = Math.random() * total;
    for (var i = 0; i < DRUGS.length; i++) { r -= weights[i]; if (r <= 0) return DRUGS[i]; }
    return DRUGS[DRUGS.length - 1];
  }

  function buildSession(opts) {
    opts = opts || {};
    var pool = opts.house ? DRUGS.filter(function (d) { return d.house === opts.house; }) : null;
    var qs = [];
    var len = opts.len || 10;
    for (var i = 0; i < len; i++) {
      var drug = pool ? pool[(Math.random() * pool.length) | 0] : pickDrug();
      var axis = AXES[(Math.random() * AXES.length) | 0];
      qs.push(makeQuestion(drug, axis));
    }
    return { qs: qs, i: 0, correct: 0, combo: 0, best: 0, title: opts.title || "Trial of Knowledge", xpGain: 0 };
  }

  /* ---------------- DOM helpers ---------------- */
  var view = document.getElementById("view");
  function el(html) { var t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function toast(msg) {
    var t = document.getElementById("toast"); t.textContent = msg; t.classList.add("on");
    clearTimeout(toast._h); toast._h = setTimeout(function () { t.classList.remove("on"); }, 2200);
  }

  /* ---------------- particle / sparkle effects ---------------- */
  var cv = document.getElementById("fx"), ctx = cv.getContext("2d"), parts = [];
  function resize() { cv.width = innerWidth; cv.height = innerHeight; }
  addEventListener("resize", resize); resize();
  function burst(x, y, color, n) {
    for (var i = 0; i < (n || 26); i++) {
      var a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * 6;
      parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, life: 1,
        col: color, size: 2 + Math.random() * 4, rot: Math.random() * 6 });
    }
    if (!burst._raf) tick();
  }
  function tick() {
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.x += p.vx; p.y += p.vy; p.vy += 0.22; p.vx *= 0.99; p.life -= 0.018; p.rot += 0.2;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      ctx.save(); ctx.globalAlpha = Math.max(0, p.life); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.col; ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size); ctx.restore();
    }
    if (parts.length) { burst._raf = requestAnimationFrame(tick); } else { burst._raf = null; ctx.clearRect(0, 0, cv.width, cv.height); }
  }

  /* embers drifting in the background (ambient) */
  (function embers() {
    var layer = document.getElementById("embers");
    for (var i = 0; i < 26; i++) {
      var e = document.createElement("span");
      e.className = "ember";
      e.style.left = Math.random() * 100 + "vw";
      e.style.animationDuration = (9 + Math.random() * 12) + "s";
      e.style.animationDelay = (-Math.random() * 20) + "s";
      e.style.setProperty("--s", (0.4 + Math.random() * 1.1).toFixed(2));
      e.style.setProperty("--drift", ((Math.random() * 60 - 30)) + "px");
      layer.appendChild(e);
    }
  })();

  /* ---------------- top bar ---------------- */
  function syncTop() {
    var lvl = levelOf(store.xp);
    var floor = levelFloor(lvl), next = levelFloor(lvl + 1);
    var pct = Math.max(0, Math.min(100, ((store.xp - floor) / (next - floor)) * 100));
    document.getElementById("lvlNum").textContent = lvl;
    document.getElementById("rank").textContent = rankName(lvl);
    document.getElementById("xpFill").style.width = pct + "%";
    document.getElementById("streak").textContent = store.streak;
    document.getElementById("streak").classList.toggle("cold", store.streak === 0);
  }

  /* ================= router ================= */
  var routes = { "": home, home: home, codex: codex, drug: drugView, houses: houses, cards: cardsHome, about: about };
  function go(h) { if (location.hash === h) route(); else location.hash = h; }
  function route() {
    var raw = location.hash.replace(/^#\/?/, "");
    var parts = raw.split("/");
    var name = parts[0] || "home";
    // The active trial owns the screen; leaving its hash ends the session.
    if (name === "trial") {
      if (S) { document.body.classList.add("in-quiz"); return; }
      location.hash = "#/home"; return;
    }
    S = null;
    var fn = routes[name] || home;
    document.body.classList.remove("in-quiz");
    view.innerHTML = "";
    fn(parts[1]);
    syncTop();
    document.querySelectorAll("#tabs a").forEach(function (a) {
      a.classList.toggle("on", a.getAttribute("data-r") === name || (name === "home" && a.getAttribute("data-r") === "home"));
    });
    view.focus();
    window.scrollTo(0, 0);
  }
  addEventListener("hashchange", route);

  /* ================= views ================= */
  function home() {
    var lvl = levelOf(store.xp);
    var om = Math.round(overallMastery() * 100);
    view.appendChild(el(
      '<section class="hero">' +
        '<div class="crest">⚗</div>' +
        '<h1 class="title">The Pharmacopoeia</h1>' +
        '<p class="tagline">A grimoire of potions for the trials of the Intensive Ward</p>' +
      '</section>'));

    var card = el('<section class="panel glow"></section>');
    card.appendChild(el('<div class="panel-row"><span class="k">Rank</span><span class="v">' + esc(rankName(lvl)) + ' · Lv ' + lvl + '</span></div>'));
    card.appendChild(el('<div class="panel-row"><span class="k">Mastery of the Codex</span><span class="v">' + om + '%</span></div>'));
    card.appendChild(el('<div class="meter"><span style="width:' + om + '%"></span></div>'));
    card.appendChild(el('<div class="panel-row sub2"><span class="k">Trials answered</span><span class="v">' + store.answers + ' · ' + (store.answers ? Math.round(store.correct / store.answers * 100) : 0) + '% true · best streak ' + store.best + '</span></div>'));
    view.appendChild(card);

    var actions = el('<section class="actions"></section>');
    var startBtn = el('<button class="btn primary big">⚔ Begin a Trial <small>10 adaptive questions</small></button>');
    startBtn.onclick = function () { startSession(buildSession({ len: 10, title: "Trial of Knowledge" })); };
    actions.appendChild(startBtn);

    var quick = el('<button class="btn big">✦ Quick Five <small>a fast skirmish</small></button>');
    quick.onclick = function () { startSession(buildSession({ len: 5, title: "Quick Five" })); };
    actions.appendChild(quick);

    var cardsB = el('<button class="btn big">🂠 Study the Scrolls <small>flashcards</small></button>');
    cardsB.onclick = function () { go("#/cards"); };
    actions.appendChild(cardsB);

    var codexB = el('<button class="btn big ghost">📖 Open the Codex <small>browse ' + DRUGS.length + ' potions</small></button>');
    codexB.onclick = function () { go("#/codex"); };
    actions.appendChild(codexB);
    view.appendChild(actions);

    // weakest potions nudge
    var weak = DRUGS.slice().sort(function (a, b) { return masteryPct(a.id) - masteryPct(b.id); }).slice(0, 3);
    var wk = el('<section class="panel"><h2 class="h">Potions that still resist you</h2></section>');
    weak.forEach(function (d) {
      var r = el('<a class="weak-row" href="#/drug/' + d.id + '"><span class="g">' + d.houseObj.glyph + '</span><span class="nm">' + esc(d.name) + '</span><span class="bar"><i style="width:' + Math.round(masteryPct(d.id) * 100) + '%"></i></span></a>');
      wk.appendChild(r);
    });
    view.appendChild(wk);
  }

  function houses() {
    view.appendChild(el('<h1 class="pg-title">The Six Houses</h1><p class="pg-sub">Each house holds a family of potions. Enter to drill a single order.</p>'));
    var grid = el('<section class="house-grid"></section>');
    D.houses.forEach(function (h) {
      var members = DRUGS.filter(function (d) { return d.house === h.id; });
      var mm = members.reduce(function (s, d) { return s + masteryPct(d.id); }, 0) / members.length;
      var c = el('<article class="house-card" style="--hue:' + h.hue + '">' +
        '<div class="hc-glyph">' + h.glyph + '</div>' +
        '<h3>' + esc(h.name) + '</h3>' +
        '<p class="hc-sub">' + esc(h.sub) + '</p>' +
        '<div class="meter sm"><span style="width:' + Math.round(mm * 100) + '%"></span></div>' +
        '<div class="hc-foot">' + members.length + ' potions · ' + Math.round(mm * 100) + '% mastered</div>' +
        '<button class="btn sm drill">Drill this house</button>' +
      '</article>');
      c.querySelector(".drill").onclick = function () { startSession(buildSession({ house: h.id, len: 8, title: h.name })); };
      c.querySelector(".hc-glyph").onclick = function () { go("#/codex/" + h.id); };
      grid.appendChild(c);
    });
    view.appendChild(grid);
  }

  function codex(houseFilter) {
    view.appendChild(el('<h1 class="pg-title">📖 The Codex</h1><p class="pg-sub">Every potion, with class, uses, perils, bioavailability and Vd.</p>'));
    var bar = el('<div class="filterbar"></div>');
    var all = el('<button class="pill' + (houseFilter ? "" : " on") + '">All</button>');
    all.onclick = function () { go("#/codex"); };
    bar.appendChild(all);
    D.houses.forEach(function (h) {
      var p = el('<button class="pill' + (houseFilter === h.id ? " on" : "") + '">' + h.glyph + " " + esc(h.sub.split(" ")[0]) + '</button>');
      p.onclick = function () { go("#/codex/" + h.id); };
      bar.appendChild(p);
    });
    view.appendChild(bar);

    var list = el('<section class="codex-list"></section>');
    DRUGS.filter(function (d) { return !houseFilter || d.house === houseFilter; }).forEach(function (d) {
      var row = el('<a class="codex-row" href="#/drug/' + d.id + '" style="--hue:' + d.houseObj.hue + '">' +
        '<span class="cr-glyph">' + d.houseObj.glyph + '</span>' +
        '<span class="cr-body"><span class="cr-name">' + esc(d.name) + '</span>' +
        '<span class="cr-ep">' + esc(d.epithet) + '</span></span>' +
        '<span class="cr-mast"><i style="width:' + Math.round(masteryPct(d.id) * 100) + '%"></i></span>' +
      '</a>');
      list.appendChild(row);
    });
    view.appendChild(list);
  }

  function drugView(id) {
    var d = BY_ID[id];
    if (!d) { go("#/codex"); return; }
    var pct = Math.round(masteryPct(d.id) * 100);
    var card = el('<section class="scroll" style="--hue:' + d.houseObj.hue + '">' +
      '<a class="back" href="#/codex">‹ Codex</a>' +
      '<div class="scroll-head"><span class="sh-glyph">' + d.houseObj.glyph + '</span>' +
      '<div><h1>' + esc(d.name) + '</h1><p class="epithet">“' + esc(d.epithet) + '”</p>' +
      '<p class="house-tag">' + esc(d.houseObj.name) + '</p></div></div>' +
      '<div class="mast-line">Mastery <b>' + pct + '%</b><span class="meter"><span style="width:' + pct + '%"></span></span></div>' +
      field("Order / class", d.cls) +
      field("Indications", d.uses) +
      field("Perils (adverse effects)", d.adverse) +
      field("Bioavailability", d.bioavail) +
      field("Volume of distribution", d.vd) +
      '<div class="pearl"><span class="pearl-tag">✦ Maester\'s pearl</span>' + esc(d.pearl) + '</div>' +
    '</section>');
    var drill = el('<button class="btn primary block mt">⚔ Test me on this potion</button>');
    drill.onclick = function () {
      startSession({ qs: AXES.map(function (a) { return makeQuestion(d, a); }), i: 0, correct: 0, combo: 0, best: 0, title: d.name, xpGain: 0 });
    };
    card.appendChild(drill);
    view.appendChild(card);
  }
  function field(k, v) { return '<div class="field"><span class="fk">' + esc(k) + '</span><span class="fv">' + esc(v) + '</span></div>'; }

  /* ---------------- flashcards ---------------- */
  function cardsHome() {
    view.appendChild(el('<h1 class="pg-title">🂠 The Scrolls</h1><p class="pg-sub">Flip a scroll, judge yourself. Reveal the five axes of each potion.</p>'));
    var order = DRUGS.slice().sort(function (a, b) { return masteryPct(a.id) - masteryPct(b.id); });
    var wrap = el('<div class="card-stage"></div>');
    var idx = { i: 0 };
    function render() {
      wrap.innerHTML = "";
      if (idx.i >= order.length) {
        wrap.appendChild(el('<div class="done-note">✦ You have walked the whole shelf. <br><button class="btn sm" id="again">Shuffle again</button></div>'));
        wrap.querySelector("#again").onclick = function () { order = sample(DRUGS, DRUGS.length); idx.i = 0; render(); };
        return;
      }
      var d = order[idx.i];
      var flip = el('<div class="flip"><div class="flip-inner">' +
        '<div class="flip-face front" style="--hue:' + d.houseObj.hue + '"><span class="ff-glyph">' + d.houseObj.glyph + '</span><h2>' + esc(d.name) + '</h2><p class="epithet">“' + esc(d.epithet) + '”</p><span class="tap-hint">tap to reveal</span></div>' +
        '<div class="flip-face back"><div class="bk-scroll">' +
          '<p><b>Class:</b> ' + esc(d.cls) + '</p>' +
          '<p><b>Uses:</b> ' + esc(d.uses) + '</p>' +
          '<p><b>Adverse:</b> ' + esc(d.adverse) + '</p>' +
          '<p><b>Bioavailability:</b> ' + esc(d.bioavail) + '</p>' +
          '<p><b>Vd:</b> ' + esc(d.vd) + '</p>' +
        '</div></div>' +
      '</div></div>');
      flip.onclick = function () { flip.classList.toggle("on"); };
      wrap.appendChild(flip);
      var ctr = el('<div class="card-ctl"><button class="btn sm bad-b">Still learning</button><span class="card-count">' + (idx.i + 1) + ' / ' + order.length + '</span><button class="btn sm good-b">Mastered it</button></div>');
      ctr.querySelector(".good-b").onclick = function (e) {
        e.stopPropagation(); var x = m(d.id); x.a += 1.2; x.n++; store.xp += 4; save(); syncTop();
        var r = flip.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + 60, "#6bd49a", 18);
        idx.i++; render();
      };
      ctr.querySelector(".bad-b").onclick = function (e) {
        e.stopPropagation(); var x = m(d.id); x.b += 1; x.n++; store.xp += 1; save(); syncTop();
        idx.i++; render();
      };
      wrap.appendChild(ctr);
    }
    render();
    view.appendChild(wrap);
  }

  /* ---------------- quiz session ---------------- */
  var S = null;
  function startSession(session) {
    S = session; touchStreak();
    document.body.classList.add("in-quiz");
    if (location.hash !== "#/trial") location.hash = "#/trial";
    renderQ();
  }

  function renderQ() {
    view.innerHTML = "";
    document.body.classList.add("in-quiz");
    var q = S.qs[S.i];
    var prog = Math.round((S.i / S.qs.length) * 100);
    var head = el('<div class="quiz-head">' +
      '<button class="quit" title="Abandon">✕</button>' +
      '<div class="q-progress"><span style="width:' + prog + '%"></span></div>' +
      '<span class="combo' + (S.combo >= 3 ? " hot" : "") + '">' + (S.combo >= 2 ? "🔥 " + S.combo : "") + '</span>' +
    '</div>');
    head.querySelector(".quit").onclick = function () { S = null; go("#/home"); };
    view.appendChild(head);

    var body = el('<section class="quiz-body" style="--hue:' + q.drug.houseObj.hue + '">' +
      '<div class="q-axis">' + q.drug.houseObj.glyph + ' ' + esc(q.axis.label) + '</div>' +
      '<h2 class="q-prompt">' + q.prompt + '</h2>' +
      '<div class="opts"></div>' +
    '</section>');
    var optsWrap = body.querySelector(".opts");
    q.options.forEach(function (o) {
      var b = el('<button class="opt">' + esc(o.text) + '</button>');
      b.onclick = function () { answer(b, o, q, optsWrap); };
      optsWrap.appendChild(b);
    });
    view.appendChild(body);
  }

  function answer(btn, opt, q, wrap) {
    if (wrap.classList.contains("locked")) return;
    wrap.classList.add("locked");
    var x = m(q.drug.id); x.n++;
    store.answers++;
    store.seen[q.drug.id] = (store.seen[q.drug.id] || 0) + 1;

    Array.prototype.forEach.call(wrap.children, function (b) {
      var isCorrect = b.textContent === q.options.filter(function (o) { return o.correct; })[0].text;
      if (isCorrect) b.classList.add("correct");
    });

    if (opt.correct) {
      btn.classList.add("picked");
      x.a += 1.4; store.correct++; S.correct++; S.combo++; S.best = Math.max(S.best, S.combo);
      store.best = Math.max(store.best, S.combo);
      var mult = S.combo >= 7 ? 3 : S.combo >= 4 ? 2 : S.combo >= 2 ? 1.5 : 1;
      var gain = Math.round(10 * mult); store.xp += gain; S.xpGain += gain;
      var r = btn.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, "hsl(" + q.drug.houseObj.hue + " 80% 60%)", S.combo >= 4 ? 40 : 24);
      floatText("+" + gain + (mult > 1 ? " ×" + mult : ""), btn);
    } else {
      btn.classList.add("wrong");
      x.b += 1.3; S.combo = 0; store.xp += 1;
    }
    save(); syncTop();

    var next = el('<button class="btn primary block next-btn">' + (S.i + 1 < S.qs.length ? "Next →" : "See the reckoning") + '</button>');
    next.onclick = function () { S.i++; if (S.i < S.qs.length) renderQ(); else finish(); };
    // explainer / link to codex
    var why = el('<a class="why" href="#/drug/' + q.drug.id + '">Study ' + esc(q.drug.name) + ' in the Codex ›</a>');
    view.querySelector(".quiz-body").appendChild(next);
    view.querySelector(".quiz-body").appendChild(why);
    next.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function floatText(txt, anchor) {
    var r = anchor.getBoundingClientRect();
    var f = el('<span class="xp-float">' + esc(txt) + '</span>');
    f.style.left = (r.left + r.width / 2) + "px"; f.style.top = (r.top) + "px";
    document.body.appendChild(f);
    setTimeout(function () { f.remove(); }, 1100);
  }

  function finish() {
    document.body.classList.remove("in-quiz");
    var pct = Math.round((S.correct / S.qs.length) * 100);
    var verdict = pct === 100 ? "Flawless — the Codex bows to you." :
      pct >= 80 ? "A worthy showing, Maester." :
      pct >= 50 ? "The potions still have lessons for you." :
      "The ward is perilous. Return to the scrolls.";
    var fin = S;
    view.innerHTML = "";
    var card = el('<section class="result">' +
      '<div class="result-ring" style="--p:' + pct + '"><span>' + pct + '%</span></div>' +
      '<h1>' + esc(fin.title) + '</h1>' +
      '<p class="verdict">' + esc(verdict) + '</p>' +
      '<div class="res-stats">' +
        '<div class="rs"><b>' + fin.correct + '/' + fin.qs.length + '</b><span>correct</span></div>' +
        '<div class="rs"><b>+' + fin.xpGain + '</b><span>XP</span></div>' +
        '<div class="rs"><b>' + fin.best + '🔥</b><span>best streak</span></div>' +
      '</div>' +
    '</section>');
    var again = el('<button class="btn primary block mt">⚔ Another trial</button>');
    again.onclick = function () { startSession(buildSession({ len: fin.qs.length, title: "Trial of Knowledge" })); };
    var home2 = el('<button class="btn block mt">Return to the hall</button>');
    home2.onclick = function () { go("#/home"); };
    card.appendChild(again); card.appendChild(home2);
    view.appendChild(card);
    S = null;
    if (pct >= 80) { for (var i = 0; i < 4; i++) setTimeout(function () { burst(Math.random() * innerWidth, innerHeight * 0.3, "hsl(" + (Math.random() * 60 + 20) + " 90% 60%)", 30); }, i * 180); }
  }

  function about() {
    view.appendChild(el('<h1 class="pg-title">About this grimoire</h1>'));
    view.appendChild(el('<section class="panel prose">' +
      '<p><b>The Pharmacopoeia</b> is a proof-of-concept study deck for ICU / CICM-primary-style pharmacology, modelled on the adaptive, gamified <i>Architect Academy</i> and dressed in a fantasy theme.</p>' +
      '<p>Each potion is drilled across five axes: class, indications, adverse effects, bioavailability and volume of distribution. Questions are generated from the Codex and weighted toward the potions you find hardest. Everything runs in your browser; progress is saved on this device only.</p>' +
      '<p class="warn-box">⚠ Content is AI-assisted and written for study, not peer-reviewed line by line. Verify against a current formulary before any clinical decision.</p>' +
      '<p class="muted">Built as a demo. Content and houses can be extended by editing <code>data.js</code>.</p>' +
    '</section>'));
    var reset = el('<button class="btn block mt ghost">Reset all progress on this device</button>');
    reset.onclick = function () { if (confirm("Wipe all progress on this device?")) { store = blank(); save(); syncTop(); toast("Progress wiped."); go("#/home"); } };
    view.appendChild(reset);
  }

  /* ---------------- boot ---------------- */
  if (!location.hash) location.hash = "#/home";
  route();
  syncTop();
})();
