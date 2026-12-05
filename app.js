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
    "Court Physician", "Keeper of the Codex", "Loremaster", "Archmagister of Remedies"];
  function levelFloor(n) { return Math.round(100 * Math.pow(n - 1, 1.55)); }
  function levelOf(xp) {
    var n = 1; while (levelFloor(n + 1) <= xp) n++; return n;
  }
  function rankName(lvl) { return RANKS[Math.min(lvl - 1, RANKS.length - 1)]; }

  /* ---------------- mastery ---------------- */
  // m() creates the record (used when writing). Reads go through tested()/masteryPct()
  // so a drug nobody has answered shows 0% / "untested" rather than a prior of 50%.
  function m(id) { return store.mastery[id] || (store.mastery[id] = { a: 1, b: 1, n: 0 }); }
  function tested(id) { var x = store.mastery[id]; return !!(x && x.n > 0); }
  function masteryPct(id) { if (!tested(id)) return 0; var x = store.mastery[id]; return x.a / (x.a + x.b); }
  function testedCount() { return DRUGS.filter(function (d) { return tested(d.id); }).length; }
  function overallMastery() {
    var s = 0; DRUGS.forEach(function (d) { s += masteryPct(d.id); }); return s / DRUGS.length;
  }
  /* ---------------- spaced repetition (Leitner boxes) ----------------
     Every drug+axis pair ("rocuronium|vd") is its own review item, and each
     flashcard has its own schedule. Right moves an item up a box, wrong drops
     it to box 0 (back in 10 minutes). The box sets the gap to the next review. */
  var MIN = 60e3, DAY = 864e5;
  var BOX_MS = [10 * MIN, 1 * DAY, 3 * DAY, 7 * DAY, 16 * DAY, 35 * DAY, 70 * DAY];
  var TOP = BOX_MS.length - 1;
  function srs() { return store.srs || (store.srs = {}); }
  function cardSrs() { return store.cardSrs || (store.cardSrs = {}); }
  function itemKey(drugId, axis) { return drugId + "|" + axis; }
  function itemValid(key) {
    var p = key.split("|"), d = BY_ID[p[0]];
    return !!d && Q.applicableAxes(d).some(function (a) { return a.key === p[1]; });
  }
  // grade: 0 again/wrong, 1 hard/guess (stay), 2 good/right (+1), 3 easy (+2)
  function schedule(rec, grade, now) {
    rec.box = rec.box || 0;
    rec.n = (rec.n || 0) + 1; rec.last = now;
    if (grade === 0) { rec.box = 0; rec.lapses = (rec.lapses || 0) + 1; }
    else if (grade === 1) {
      // hard / guess: stay in the same box; a brand-new item comes back in an hour
      if (rec.box === 0) { rec.due = now + 60 * MIN; return rec; }
    }
    else { rec.box = Math.min(TOP, rec.box + (grade === 3 ? 2 : 1)); }
    rec.due = now + BOX_MS[rec.box];
    return rec;
  }
  function gradeItem(drugId, axis, grade) {
    var k = itemKey(drugId, axis), all = srs();
    var rec = all[k] || (all[k] = { box: 0, n: 0, due: 0 });
    return schedule(rec, grade, Date.now());
  }
  function dueItems(pool) {
    var now = Date.now(), all = srs(), ids = pool ? pool.map(function (d) { return d.id; }) : null;
    return Object.keys(all).filter(function (k) {
      return all[k].due <= now && itemValid(k) && (!ids || ids.indexOf(k.split("|")[0]) >= 0);
    }).sort(function (a, b) { return (all[a].box - all[b].box) || (all[a].due - all[b].due); });
  }
  function dueCards() {
    var now = Date.now(), all = cardSrs();
    return DRUGS.filter(function (d) { return all[d.id] && all[d.id].due <= now; })
      .sort(function (a, b) { return all[a.id].due - all[b.id].due; });
  }
  function nextDueAt() {
    var t = Infinity;
    [srs(), cardSrs()].forEach(function (all) { Object.keys(all).forEach(function (k) { if (all[k].due < t) t = all[k].due; }); });
    return t;
  }
  function fmtIn(ms) {
    if (ms <= 0) return "now";
    if (ms < 60 * MIN) return "in " + Math.max(1, Math.round(ms / MIN)) + " min";
    if (ms < DAY) return "in " + Math.round(ms / (60 * MIN)) + " h";
    return "in " + Math.round(ms / DAY) + " d";
  }
  var BOX_NAMES = ["Fresh", "Kindled", "Brewing", "Steeped", "Distilled", "Aged", "Eternal"];
  function boxPips(box) {
    var s = ""; for (var i = 1; i <= TOP; i++) s += '<i class="' + (i <= box ? "on" : "") + '"></i>';
    return '<span class="pips" title="' + BOX_NAMES[box] + '">' + s + '</span>';
  }
  function srsNote(rec) {
    return boxPips(rec.box) + ' ' + BOX_NAMES[rec.box] + ' · returns ' + fmtIn(rec.due - Date.now());
  }

  function sigil(h, size) {
    return '<img class="sigil ' + size + '" src="' + esc(h.sigil) + '" alt="" draggable="false">';
  }

  /* ---------------- question generation (see quiz.js) ---------------- */
  var Q = window.PharmQuiz;
  function makeQuestion(drug, axisKey) {
    var q = Q.make(DRUGS, drug, axisKey);
    q.drug = drug; return q;
  }

  /* Adaptive pick: favour untested and weak drugs, damp ones seen a lot,
     and never repeat a recently used drug. */
  function pickDrug(pool, recent) {
    pool = pool || DRUGS; recent = recent || [];
    var cand = pool.filter(function (d) { return recent.indexOf(d.id) < 0; });
    if (!cand.length) cand = pool;
    var weights = cand.map(function (d) {
      var base = tested(d.id) ? Math.max(0.05, (1 - masteryPct(d.id)) + 0.2) : 1.6;
      return base / (1 + 0.12 * (store.seen[d.id] || 0));
    });
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var r = Math.random() * total;
    for (var i = 0; i < cand.length; i++) { r -= weights[i]; if (r <= 0) return cand[i]; }
    return cand[cand.length - 1];
  }
  function pickAxis(drug, prevKey) {
    var ax = Q.applicableAxes(drug);
    var alt = ax.filter(function (a) { return a.key !== prevKey; });
    if (alt.length) ax = alt;
    // prefer axes never asked or still in a low box; well-learned ones wait for their due date
    var all = srs();
    var w = ax.map(function (a) {
      var rec = all[itemKey(drug.id, a.key)];
      return !rec ? 3 : rec.box <= 1 ? 2 : rec.box <= 3 ? 0.6 : 0.15;
    });
    var tot = w.reduce(function (s, v) { return s + v; }, 0), r = Math.random() * tot;
    for (var i = 0; i < ax.length; i++) { r -= w[i]; if (r <= 0) return ax[i].key; }
    return ax[ax.length - 1].key;
  }

  /* Sessions fill with due reviews first, then weak/untested picks. */
  function buildSession(opts) {
    opts = opts || {};
    var pool = opts.house ? DRUGS.filter(function (d) { return d.house === opts.house; }) : null;
    var qs = [], recent = [], prevAxis = null;
    var len = opts.len || 10;
    var due = dueItems(pool);
    if (opts.dueOnly) len = Math.min(len, due.length);
    // take due items, spreading them so the same drug isn't asked back to back
    var lastDrug = null;
    while (qs.length < len && due.length) {
      var j = 0;
      while (j < due.length && due[j].split("|")[0] === lastDrug) j++;
      if (j === due.length) j = 0;
      var p = due.splice(j, 1)[0].split("|");
      var dq = makeQuestion(BY_ID[p[0]], p[1]); dq.review = true;
      qs.push(dq); lastDrug = p[0];
      recent.push(p[0]); if (recent.length > 2) recent.shift();
      prevAxis = p[1];
    }
    for (var i = qs.length; i < len; i++) {
      var drug = pickDrug(pool, recent);
      var key = pickAxis(drug, prevAxis);
      recent.push(drug.id); if (recent.length > 2) recent.shift();
      prevAxis = key;
      qs.push(makeQuestion(drug, key));
    }
    return { qs: qs, total: qs.length, i: 0, correct: 0, combo: 0, best: 0, title: opts.title || "Trial of Knowledge", xpGain: 0 };
  }

  function sample(arr, n) {
    var pool = arr.slice();
    for (var i = pool.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0; var t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    return pool.slice(0, n);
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
    var nTested = testedCount();
    view.appendChild(el(
      '<section class="hero' + (store.answers || Object.keys(cardSrs()).length ? ' compact' : '') + '">' +
        '<h1 class="title"><span class="t-the">The</span> Pharmacopoeia</h1>' +
        '<p class="tagline">A grimoire of potions for the trials of the Intensive Ward</p>' +
      '</section>'));

    var card = el('<section class="panel glow"></section>');
    card.appendChild(el('<div class="panel-row"><span class="k">Rank</span><span class="v">' + esc(rankName(lvl)) + ' · Lv ' + lvl + '</span></div>'));
    card.appendChild(el('<div class="panel-row"><span class="k">Mastery of the Codex</span><span class="v">' + om + '%' + (nTested ? '' : ' · untested') + '</span></div>'));
    card.appendChild(el('<div class="meter"><span style="width:' + om + '%"></span></div>'));
    card.appendChild(el('<div class="panel-row sub2"><span class="k">Potions tested</span><span class="v">' + nTested + ' / ' + DRUGS.length + '</span></div>'));
    card.appendChild(el('<div class="panel-row sub2"><span class="k">Trials answered</span><span class="v">' + store.answers + ' · ' + (store.answers ? Math.round(store.correct / store.answers * 100) : 0) + '% true · best streak ' + store.best + '</span></div>'));
    view.appendChild(card);

    var actions = el('<section class="actions"></section>');
    var nDue = dueItems().length, nCards = dueCards().length;
    if (nDue || nCards) {
      var dueP = el('<div class="due-panel"><div class="due-txt"><b>' + (nDue + nCards) + '</b> due for review' +
        '<small>' + nDue + ' trial question' + (nDue === 1 ? '' : 's') + ' · ' + nCards + ' scroll' + (nCards === 1 ? '' : 's') + '</small></div></div>');
      if (nDue) {
        var rb = el('<button class="btn primary sm">Review trials</button>');
        rb.onclick = function () { startSession(buildSession({ len: 20, dueOnly: true, title: "Review of the Due" })); };
        dueP.appendChild(rb);
      }
      if (nCards) {
        var cb = el('<button class="btn sm">Scrolls</button>');
        cb.onclick = function () { go("#/cards"); };
        dueP.appendChild(cb);
      }
      view.insertBefore(dueP, card);
    } else if (nextDueAt() < Infinity) {
      view.insertBefore(el('<div class="due-panel calm"><div class="due-txt">✦ Nothing due<small>next review ' + fmtIn(nextDueAt() - Date.now()) + '</small></div></div>'), card);
    }
    var startBtn = el('<button class="btn ' + (nDue ? '' : 'primary ') + 'big">⚔ Begin a Trial <small>' + (nDue ? 'due first, then new' : '10 adaptive questions') + '</small></button>');
    startBtn.onclick = function () { startSession(buildSession({ len: 10, title: "Trial of Knowledge" })); };
    actions.appendChild(startBtn);

    var quick = el('<button class="btn big">✦ Quick Five <small>a fast skirmish</small></button>');
    quick.onclick = function () { startSession(buildSession({ len: 5, title: "Quick Five" })); };
    actions.appendChild(quick);

    var cardsB = el('<button class="btn big">📜 Study the Scrolls <small>flashcards</small></button>');
    cardsB.onclick = function () { go("#/cards"); };
    actions.appendChild(cardsB);

    var codexB = el('<button class="btn big ghost">📖 Open the Codex <small>browse ' + DRUGS.length + ' potions</small></button>');
    codexB.onclick = function () { go("#/codex"); };
    actions.appendChild(codexB);
    view.appendChild(actions);

    // weakest potions nudge: tested-but-weak first, then untested ones
    var testedList = DRUGS.filter(function (d) { return tested(d.id); }).sort(function (a, b) { return masteryPct(a.id) - masteryPct(b.id); });
    var weak = testedList.slice(0, 3);
    DRUGS.forEach(function (d) { if (weak.length < 3 && weak.indexOf(d) < 0) weak.push(d); });
    var wk = el('<section class="panel"><h2 class="h">' + (testedList.length ? 'Potions that still resist you' : 'Potions awaiting your first trial') + '</h2></section>');
    weak.forEach(function (d) {
      var r = el('<a class="weak-row" href="#/drug/' + d.id + '" style="--hue:' + d.houseObj.hue + '"><span class="g">' + sigil(d.houseObj, "xs") + '</span><span class="nm">' + esc(d.name) + '</span>' +
        (tested(d.id) ? '' : '<span class="untested">untested</span>') +
        '<span class="bar"><i style="width:' + Math.round(masteryPct(d.id) * 100) + '%"></i></span></a>');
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
      var nT = members.filter(function (d) { return tested(d.id); }).length;
      var c = el('<article class="house-card" style="--hue:' + h.hue + '">' +
        '<div class="hc-glyph" role="link" aria-label="Open ' + esc(h.name) + ' in the Codex">' + sigil(h, "lg float") + '</div>' +
        '<div class="hc-main">' +
        '<h3>' + esc(h.name) + '</h3>' +
        '<p class="hc-sub">' + esc(h.sub) + '</p>' +
        '<div class="meter sm"><span style="width:' + Math.round(mm * 100) + '%"></span></div>' +
        '<div class="hc-foot">' + members.length + ' potions · ' + (nT ? Math.round(mm * 100) + '% mastered' : 'untested') + '</div>' +
        '<button class="btn sm drill">Drill this house</button>' +
        '</div>' +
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
      var p = el('<button class="pill pill-h' + (houseFilter === h.id ? " on" : "") + '">' + sigil(h, "xs") + esc(h.sub.split(" ")[0]) + '</button>');
      p.onclick = function () { go("#/codex/" + h.id); };
      bar.appendChild(p);
    });
    view.appendChild(bar);

    var list = el('<section class="codex-list"></section>');
    DRUGS.filter(function (d) { return !houseFilter || d.house === houseFilter; }).forEach(function (d) {
      var row = el('<a class="codex-row" href="#/drug/' + d.id + '" style="--hue:' + d.houseObj.hue + '">' +
        '<span class="cr-glyph">' + sigil(d.houseObj, "sm") + '</span>' +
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
      '<div class="scroll-head"><span class="sh-glyph">' + sigil(d.houseObj, "hd float") + '</span>' +
      '<div><h1>' + esc(d.name) + '</h1><p class="epithet">“' + esc(d.epithet) + '”</p>' +
      '<p class="house-tag">' + esc(d.houseObj.name) + '</p></div></div>' +
      '<div class="mast-line">Mastery <b>' + (tested(d.id) ? pct + '%' : 'untested') + '</b><span class="meter"><span style="width:' + pct + '%"></span></span></div>' +
      srsTable(d) +
      field("Order / class", d.cls) +
      field("Indications", d.uses) +
      field("Perils (adverse effects)", d.adverse) +
      field("Bioavailability", d.bioavail) +
      field("Volume of distribution", d.vd) +
      (d.halfLife ? field("Half-life", d.halfLife) : "") +
      '<div class="pearl"><span class="pearl-tag">✦ Loremaster\'s pearl</span>' + esc(d.pearl) + '</div>' +
    '</section>');
    var drill = el('<button class="btn primary block mt">⚔ Test me on this potion</button>');
    drill.onclick = function () {
      var qs = Q.applicableAxes(d).map(function (a) { return makeQuestion(d, a.key); });
      startSession({ qs: qs, total: qs.length, i: 0, correct: 0, combo: 0, best: 0, title: d.name, xpGain: 0 });
    };
    card.appendChild(drill);
    view.appendChild(card);
  }
  function srsTable(d) {
    var all = srs(), now = Date.now();
    var rows = Q.applicableAxes(d).map(function (a) {
      var rec = all[itemKey(d.id, a.key)];
      return '<div class="srs-row"><span class="sk">' + esc(a.label) + '</span>' +
        (rec ? boxPips(rec.box) + '<span class="sd' + (rec.due <= now ? ' due' : '') + '">' + (rec.due <= now ? 'due now' : fmtIn(rec.due - now)) + '</span>'
             : '<span class="sd muted">not yet asked</span>') + '</div>';
    }).join("");
    return '<details class="srs-table"><summary>Review schedule</summary>' + rows + '</details>';
  }
  function field(k, v) { return '<div class="field"><span class="fk">' + esc(k) + '</span><span class="fv">' + esc(v) + '</span></div>'; }

  /* ---------------- flashcards ---------------- */
  function cardsHome() {
    view.appendChild(el('<h1 class="pg-title">📜 The Scrolls</h1><p class="pg-sub">Flip a scroll, judge yourself. Reveal the five axes of each potion.</p>'));
    // due scrolls first, then ones never studied, then (if asked) the rest by next due date
    var cs = cardSrs();
    var dueList = dueCards();
    var fresh = DRUGS.filter(function (d) { return !cs[d.id]; }).sort(function (a, b) { return masteryPct(a.id) - masteryPct(b.id); });
    var order = dueList.concat(fresh);
    function ahead() {
      return DRUGS.filter(function (d) { return cs[d.id] && dueList.indexOf(d) < 0; })
        .sort(function (a, b) { return cs[a.id].due - cs[b.id].due; });
    }
    view.appendChild(el('<p class="pg-sub small">' + dueList.length + ' due · ' + fresh.length + ' unstudied</p>'));
    var wrap = el('<div class="card-stage"></div>');
    var idx = { i: 0 };
    function render() {
      wrap.innerHTML = "";
      if (idx.i >= order.length) {
        var nx = nextDueAt();
        wrap.appendChild(el('<div class="done-note">✦ No scrolls are due.' + (nx < Infinity ? '<br><span class="muted">Next one returns ' + fmtIn(nx - Date.now()) + '.</span>' : '') +
          '<br><button class="btn sm" id="again">Study ahead anyway</button></div>'));
        wrap.querySelector("#again").onclick = function () { order = ahead(); idx.i = 0; if (!order.length) order = sample(DRUGS, DRUGS.length); render(); };
        return;
      }
      var d = order[idx.i];
      var flip = el('<div class="flip"><div class="flip-inner">' +
        '<div class="flip-face front" style="--hue:' + d.houseObj.hue + '"><div class="ff-core"><span class="ff-glyph">' + sigil(d.houseObj, "ff float") + '</span><h2>' + esc(d.name) + '</h2><p class="epithet">“' + esc(d.epithet) + '”</p></div><span class="tap-hint">tap to reveal</span></div>' +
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
      var rec0 = cs[d.id];
      var GRADES = [
        { g: 0, label: "Again", cls: "g-again" }, { g: 1, label: "Hard", cls: "g-hard" },
        { g: 2, label: "Good", cls: "g-good" }, { g: 3, label: "Easy", cls: "g-easy" }];
      var ctr = el('<div class="card-ctl4"><div class="card-count">' + (idx.i + 1) + ' / ' + order.length +
        (rec0 ? ' · ' + boxPips(rec0.box) : ' · new') + '</div><div class="g-row"></div></div>');
      GRADES.forEach(function (G) {
        // preview when each choice would bring the scroll back
        var sim = schedule(JSON.parse(JSON.stringify(rec0 || { box: 0 })), G.g, Date.now());
        var b = el('<button class="btn sm ' + G.cls + '">' + G.label + '<small>' + fmtIn(sim.due - Date.now()).replace("in ", "") + '</small></button>');
        b.onclick = function (e) {
          e.stopPropagation();
          schedule(cs[d.id] || (cs[d.id] = { box: 0, n: 0, due: 0 }), G.g, Date.now());
          var x = m(d.id); x.n++;
          if (G.g === 0) x.b += 1; else x.a += G.g === 1 ? 0.6 : G.g === 2 ? 1.2 : 1.5;
          store.xp += G.g === 0 ? 1 : 4; touchStreak(); save(); syncTop();
          if (G.g >= 2) { var r = flip.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + 60, "#6bd49a", 18); }
          idx.i++; render();
        };
        ctr.querySelector(".g-row").appendChild(b);
      });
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
      '<div class="q-axis">' + sigil(q.drug.houseObj, "xs") + esc(q.axis.label) + (q.retry ? ' · second chance' : '') + '</div>' +
      '<h2 class="q-prompt">' + q.prompt + '</h2>' +
      '<div class="opts"></div>' +
    '</section>');
    var optsWrap = body.querySelector(".opts");
    q.options.forEach(function (o, idx) {
      var b = el('<button class="opt">' + esc(o.text) + '</button>');
      b.onclick = function () { answer(b, idx, q, optsWrap); };
      optsWrap.appendChild(b);
    });
    view.appendChild(body);
  }

  function answer(btn, idx, q, wrap) {
    if (wrap.classList.contains("locked")) return;
    wrap.classList.add("locked");
    var isRight = idx === q.correct;
    var x = m(q.drug.id); x.n++;
    store.answers++;
    store.seen[q.drug.id] = (store.seen[q.drug.id] || 0) + 1;

    // correctness is by option index, never by comparing text
    wrap.children[q.correct].classList.add("correct");

    if (isRight) {
      btn.classList.add("picked");
      x.a += 1.4; store.correct++; S.combo++; S.best = Math.max(S.best, S.combo);
      if (!q.retry) S.correct++;
      store.best = Math.max(store.best, S.combo);
      var mult = S.combo >= 7 ? 3 : S.combo >= 4 ? 2 : S.combo >= 2 ? 1.5 : 1;
      var gain = Math.round(10 * mult); store.xp += gain; S.xpGain += gain;
      var r = btn.getBoundingClientRect();
      burst(r.left + r.width / 2, r.top + r.height / 2, "hsl(" + q.drug.houseObj.hue + " 80% 60%)", S.combo >= 4 ? 40 : 24);
      floatText("+" + gain + (mult > 1 ? " ×" + mult : ""), btn);
    } else {
      btn.classList.add("wrong");
      x.b += 1.3; S.combo = 0; store.xp += 1;
      // a missed question returns about three questions later with fresh options
      if (!q.retry) {
        var again = makeQuestion(q.drug, q.axis.key); again.retry = true;
        S.qs.splice(Math.min(S.i + 3, S.qs.length), 0, again);
      }
    }
    // spaced repetition: the in-session retry doesn't reschedule (the miss already did)
    var before = null, rec = null;
    if (!q.retry) {
      var k = itemKey(q.drug.id, q.axis.key);
      before = srs()[k] ? JSON.parse(JSON.stringify(srs()[k])) : null;
      rec = gradeItem(q.drug.id, q.axis.key, isRight ? 2 : 0);
    }
    touchStreak();
    save(); syncTop();

    var ansText = q.options[q.correct].text;
    var box = el('<div class="explain ' + (isRight ? "ok" : "no") + '">' +
      '<div class="ex-head">' + (isRight ? "✔ True" : "✖ Not quite") + '</div>' +
      '<div class="ex-ans">Answer: <b>' + esc(ansText) + '</b></div>' +
      (q.explain.detail && q.explain.detail !== ansText ? '<div class="ex-detail">' + esc(q.drug.name) + ': ' + esc(q.explain.detail) + '</div>' : '') +
      (q.explain.pearl ? '<div class="ex-pearl"><span class="pearl-tag">✦ Loremaster\'s pearl</span>' + esc(q.explain.pearl) + '</div>' : '') +
      (rec ? '<div class="ex-srs"><span class="srs-note">' + srsNote(rec) + '</span>' +
        (isRight ? '<button class="guess-b" type="button">Lucky guess?</button>' : '') + '</div>' : '') +
    '</div>');
    var gb = box.querySelector(".guess-b");
    if (gb) gb.onclick = function () {
      // undo the promotion and re-grade as a guess: the item keeps its box
      var k = itemKey(q.drug.id, q.axis.key), all = srs();
      if (before) all[k] = before; else delete all[k];
      var r2 = gradeItem(q.drug.id, q.axis.key, 1);
      save();
      box.querySelector(".srs-note").innerHTML = srsNote(r2);
      gb.textContent = "Marked as a guess"; gb.disabled = true;
    };
    var next = el('<button class="btn primary block next-btn">' + (S.i + 1 < S.qs.length ? "Next →" : "See the reckoning") + '</button>');
    next.onclick = function () { S.i++; if (S.i < S.qs.length) renderQ(); else finish(); };
    var why = el('<a class="why" href="#/drug/' + q.drug.id + '">Study ' + esc(q.drug.name) + ' in the Codex ›</a>');
    var qb = view.querySelector(".quiz-body");
    qb.appendChild(box);
    qb.appendChild(next);
    qb.appendChild(why);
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
    var pct = Math.round((S.correct / S.total) * 100);
    var verdict = pct === 100 ? "Flawless — the Codex bows to you." :
      pct >= 80 ? "A worthy showing, adept." :
      pct >= 50 ? "The potions still have lessons for you." :
      "The ward is perilous. Return to the scrolls.";
    var fin = S;
    view.innerHTML = "";
    var card = el('<section class="result">' +
      '<div class="result-ring" style="--p:' + pct + '"><span>' + pct + '%</span></div>' +
      '<h1>' + esc(fin.title) + '</h1>' +
      '<p class="verdict">' + esc(verdict) + '</p>' +
      '<div class="res-stats">' +
        '<div class="rs"><b>' + fin.correct + '/' + fin.total + '</b><span>correct</span></div>' +
        '<div class="rs"><b>+' + fin.xpGain + '</b><span>XP</span></div>' +
        '<div class="rs"><b>' + fin.best + '🔥</b><span>best streak</span></div>' +
      '</div>' +
    '</section>');
    var again = el('<button class="btn primary block mt">⚔ Another trial</button>');
    again.onclick = function () { startSession(buildSession({ len: fin.total, title: "Trial of Knowledge" })); };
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
      '<p>Each potion is drilled across five axes: class, indications, adverse effects, bioavailability and volume of distribution, plus an "identify the potion" riddle drawn from its lore. Questions are generated from the Codex and weighted toward the potions you find hardest. Each potion-and-question pair, and each scroll, has its own spaced-repetition schedule: answer right and it returns after 1, 3, 7, 16, 35 then 70 days; miss it and it returns in 10 minutes. Everything runs in your browser; progress is saved on this device only.</p>' +
      '<p class="warn-box">⚠ Content is AI-assisted and written for study, not peer-reviewed line by line. Check every fact against Peck &amp; Hill (<i>Pharmacology for Anaesthesia and Intensive Care</i>) and your own formulary before any clinical decision.</p>' +
      '<p class="muted">Artwork generated with an AI image model. Content and houses can be extended by editing <code>data.js</code>.</p>' +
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
