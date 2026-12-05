/* ============================================================================
 * The Pharmacopoeia — question generator
 * ----------------------------------------------------------------------------
 * Pure functions (no DOM) so the same code runs in the browser and in
 * tools/check.js under Node. Correctness is tracked by option INDEX, never by
 * comparing text. Rules enforced here (and re-asserted by tools/check.js):
 *   - class:   distractors have a different, word-disjoint classShort
 *   - vd:      numeric options, every pair at least 2x apart
 *   - oral:    numeric options, every pair at least 20 percentage points apart;
 *              for non-oral drugs ask "which is NOT absorbed orally" instead
 *   - adverse/uses: text options with low word overlap, preferring other houses
 *   - identify: show the pearl with the drug's name obscured, options are names
 *   - no option (except name-type options) contains the first 6 letters of the
 *     asked drug's name
 * ==========================================================================*/
(function (root) {
  "use strict";

  var AXES = [
    { key: "cls", label: "class", applies: function (d) { return !!d.classShort; } },
    { key: "vd", label: "volume of distribution", applies: function (d) { return typeof d.vdLkg === "number"; } },
    { key: "oral", label: "oral absorption", applies: function (d) { return typeof d.oralF === "number" || d.noOral === true; } },
    { key: "adverse", label: "adverse effects", applies: function (d) { return !!d.adverse; } },
    { key: "uses", label: "indications", applies: function (d) { return !!d.uses; } },
    { key: "identify", label: "identify the potion", applies: function (d) { return !!d.pearl; } }
  ];
  var AXIS = {};
  AXES.forEach(function (a) { AXIS[a.key] = a; });

  function applicableAxes(d) { return AXES.filter(function (a) { return a.applies(d); }); }

  /* ---------- small utilities ---------- */
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0; var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function stem(d) { return d.name.toLowerCase().slice(0, 6); }
  function leaks(text, d) { return String(text).toLowerCase().indexOf(stem(d)) >= 0; }

  var STOP = {};
  ("about after also and are been both but can for from has have into more not only such than that the their then there these this those " +
   "through which while with within without very some any all may can due via per use used using high low dose doses rapid common effects effect " +
   "drug drugs given give patient patients risk").split(" ").forEach(function (w) { STOP[w] = 1; });

  function tokens(text) {
    var out = {};
    String(text).toLowerCase().split(/[^\p{L}\p{N}]+/u).forEach(function (w) { if (w) out[w] = 1; });
    return out;
  }
  function jaccard(a, b) {
    var ta = tokens(a), tb = tokens(b), inter = 0, union = 0, k;
    for (k in ta) { union++; if (tb[k]) inter++; }
    for (k in tb) { if (!ta[k]) union++; }
    return union ? inter / union : 0;
  }
  /* number of shared "informative" words (length >= 5, not a stop word) */
  function sharedWords(a, b) {
    var ta = tokens(a), tb = tokens(b), n = 0;
    for (var k in ta) { if (k.length >= 5 && !STOP[k] && tb[k]) n++; }
    return n;
  }
  function sharesAnyToken(a, b) {
    var ta = tokens(a), tb = tokens(b);
    for (var k in ta) { if (!STOP[k] && k !== "of" && tb[k]) return true; }
    return false;
  }

  function fmtVd(v) {
    var n = v >= 10 ? Math.round(v) : parseFloat(v.toPrecision(2));
    return "~" + n + " L/kg";
  }
  function fmtOral(v) { return "~" + Math.round(v) + "%"; }
  function ratio(a, b) { return a > b ? a / b : b / a; }

  /* Assemble shuffled options and return the index of the correct one. */
  function assemble(correctText, distractorTexts, sortFn) {
    var all = [{ text: correctText, ok: true }].concat(distractorTexts.map(function (t) { return { text: t, ok: false }; }));
    all = sortFn ? all.sort(sortFn) : shuffle(all);
    var idx = 0;
    all.forEach(function (o, i) { if (o.ok) idx = i; });
    return { options: all.map(function (o) { return { text: o.text }; }), correct: idx };
  }

  /* ---------- per-axis builders ---------- */
  function buildClass(drugs, d) {
    var ans = d.classShort;
    var pool = shuffle(drugs.filter(function (x) {
      return x.id !== d.id && x.classShort && x.classShort !== ans && !leaks(x.classShort, d);
    }));
    var chosen = [];
    function take(strict) {
      pool.forEach(function (x) {
        if (chosen.length >= 3) return;
        if (chosen.some(function (c) { return c === x.classShort; })) return;
        if (strict && sharesAnyToken(ans, x.classShort)) return;
        chosen.push(x.classShort);
      });
    }
    take(true); if (chosen.length < 3) take(false);
    var o = assemble(ans, chosen);
    o.prompt = "Which class does <b>" + esc(d.name) + "</b> belong to?";
    o.detail = d.cls;
    return o;
  }

  function buildVd(drugs, d) {
    var a = d.vdLkg, chosen = [];
    function tryAdd(v) {
      if (chosen.length >= 3 || !(v > 0)) return;
      if (ratio(v, a) < 2) return;
      if (chosen.some(function (c) { return ratio(v, c) < 2; })) return;
      chosen.push(v);
    }
    shuffle(drugs.filter(function (x) { return x.id !== d.id && typeof x.vdLkg === "number"; }))
      .forEach(function (x) { tryAdd(x.vdLkg); });
    [a * 3, a / 3, a * 10, a / 10, a * 30].forEach(tryAdd);
    var o = assemble(fmtVd(a), chosen.map(fmtVd), function (p, q) {
      return parseFloat(p.text.replace(/[^0-9.]/g, "")) - parseFloat(q.text.replace(/[^0-9.]/g, ""));
    });
    o.prompt = "What is the typical volume of distribution of <b>" + esc(d.name) + "</b>?";
    o.detail = d.vd;
    return o;
  }

  function buildOral(drugs, d) {
    var o, i;
    if (typeof d.oralF === "number") {
      var a = d.oralF, chosen = [];
      var tryAdd = function (v) {
        if (chosen.length >= 3) return;
        if (Math.abs(v - a) < 20) return;
        if (chosen.some(function (c) { return Math.abs(v - c) < 20; })) return;
        chosen.push(v);
      };
      var real = drugs.filter(function (x) { return x.id !== d.id && typeof x.oralF === "number"; }).map(function (x) { return x.oralF; });
      var grid = []; for (i = 5; i <= 95; i += 5) grid.push(i);
      for (var attempt = 0; attempt < 60 && chosen.length < 3; attempt++) {
        chosen = [];
        shuffle(real).forEach(tryAdd);
        shuffle(grid).forEach(tryAdd);
      }
      o = assemble(fmtOral(a), chosen.map(fmtOral), function (p, q) {
        return parseFloat(p.text.replace(/[^0-9.]/g, "")) - parseFloat(q.text.replace(/[^0-9.]/g, ""));
      });
      o.prompt = "What is the approximate oral bioavailability of <b>" + esc(d.name) + "</b>?";
      o.detail = d.bioavail;
      o.type = "oral";
      return o;
    }
    // Parenteral-only drug: which one is NOT absorbed orally?
    var dist = shuffle(drugs.filter(function (x) { return typeof x.oralF === "number" && x.oralF >= 25; })).slice(0, 3);
    o = assemble(d.name, dist.map(function (x) { return x.name; }));
    o.prompt = "Which of these potions is <b>not</b> absorbed orally (parenteral use only)?";
    o.detail = d.bioavail;
    o.type = "route";
    o.names = true;
    return o;
  }

  function buildText(drugs, d, key) {
    var base = d[key];
    var others = drugs.filter(function (x) { return x.id !== d.id && x[key] && x[key] !== base && !leaks(x[key], d); });
    others.forEach(function (x) {
      x._j = jaccard(base, x[key]);
      x._ov = sharedWords(base, x[key]);
    });
    var cand = [];
    for (var cap = 0; cap <= 3; cap++) {
      cand = others.filter(function (x) {
        var lim = x.house === d.house ? 0.25 : 0.35;
        return x._j < lim && x._ov <= cap;
      });
      if (cand.length >= 3) break;
    }
    if (cand.length < 3) cand = others.filter(function (x) { return x._j < 0.35; });
    cand = shuffle(cand);
    var same = cand.filter(function (x) { return x.house === d.house; });
    var diff = cand.filter(function (x) { return x.house !== d.house; });
    var picked = [];
    if (same.length && diff.length >= 2) picked.push(same[0]);
    diff.concat(same).forEach(function (x) {
      if (picked.length < 3 && picked.indexOf(x) < 0 && !picked.some(function (p) { return p[key] === x[key]; })) picked.push(x);
    });
    others.forEach(function (x) { delete x._j; delete x._ov; });
    var o = assemble(base, picked.map(function (x) { return x[key]; }));
    o.prompt = key === "adverse"
      ? "Which set of adverse effects best fits <b>" + esc(d.name) + "</b>?"
      : "What are the main indications for <b>" + esc(d.name) + "</b>?";
    o.detail = base;
    return o;
  }

  function obscure(text, d) {
    return text.replace(new RegExp("\\w*" + stem(d) + "\\w*", "gi"), "[this potion]");
  }

  function buildIdentify(drugs, d) {
    var clue = obscure(d.pearl, d);
    var clueLow = clue.toLowerCase();
    var ok = drugs.filter(function (x) { return x.id !== d.id && clueLow.indexOf(stem(x)) < 0; });
    var same = shuffle(ok.filter(function (x) { return x.house === d.house; }));
    var diff = shuffle(ok.filter(function (x) { return x.house !== d.house; }));
    var picked = same.slice(0, 2).concat(diff).slice(0, 3);
    var o = assemble(d.name, picked.map(function (x) { return x.name; }));
    o.prompt = "Which potion does this lore describe?<span class=\"q-quote\">“" + esc(clue) + "”</span>";
    o.clue = clue;
    o.detail = d.cls;
    o.names = true;
    return o;
  }

  /* ---------- public entry ---------- */
  function make(drugs, drug, axisKey) {
    var axis = AXIS[axisKey];
    if (!axis || !axis.applies(drug)) throw new Error("axis " + axisKey + " not applicable to " + drug.id);
    var b;
    switch (axisKey) {
      case "cls": b = buildClass(drugs, drug); break;
      case "vd": b = buildVd(drugs, drug); break;
      case "oral": b = buildOral(drugs, drug); break;
      case "identify": b = buildIdentify(drugs, drug); break;
      default: b = buildText(drugs, drug, axisKey);
    }
    return {
      drug: drug,
      axis: { key: axis.key, label: axis.label },
      type: b.type || axisKey,
      namesAsOptions: !!b.names,
      prompt: b.prompt,
      clue: b.clue || null,
      options: b.options,
      correct: b.correct,
      explain: { detail: b.detail || "", pearl: drug.pearl || "" }
    };
  }

  var api = {
    AXES: AXES, applicableAxes: applicableAxes, make: make,
    jaccard: jaccard, tokens: tokens, leaks: leaks, fmtVd: fmtVd, fmtOral: fmtOral, sharesAnyToken: sharesAnyToken
  };
  if (root) root.PharmQuiz = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : null);
