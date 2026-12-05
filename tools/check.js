#!/usr/bin/env node
/* Sanity checks for the generated question bank. Run: node tools/check.js */
"use strict";
var path = require("path");
global.window = {};
require(path.join(__dirname, "..", "data.js"));
var Q = require(path.join(__dirname, "..", "quiz.js"));
var drugs = window.PHARM_DATA.drugs;
var N = 300; // questions per drug per axis
var fails = [], total = 0, byAxis = {};

function fail(msg, q) { if (fails.length < 25) fails.push(msg + (q ? "\n    " + JSON.stringify({ drug: q.drug.id, axis: q.axis.key, prompt: q.prompt, options: q.options.map(function (o) { return o.text; }), correct: q.correct }) : "")); else fails.length++; }
function num(t) { return parseFloat(String(t).replace(/[^0-9.]/g, "")); }
function ratio(a, b) { return a > b ? a / b : b / a; }

// static data checks
var ids = {};
drugs.forEach(function (d) {
  if (ids[d.id]) fail("duplicate drug id " + d.id); ids[d.id] = 1;
  if (!d.classShort) fail(d.id + ": missing classShort");
  if (!("vdLkg" in d) || !("oralF" in d)) fail(d.id + ": missing vdLkg/oralF");
  if (d.oralF === null && !d.route) fail(d.id + ": oralF null needs route");
  if (d.oralF !== null && (typeof d.oralF !== "number" || d.oralF < 0 || d.oralF > 100)) fail(d.id + ": bad oralF");
  if (Q.leaks(d.classShort, d)) fail(d.id + ": classShort names the drug");
  if (/maester|milk of dreams/i.test(JSON.stringify(d))) fail(d.id + ": banned theme word");
});
window.PHARM_DATA.houses.forEach(function (h) { if (!h.sigil) fail("house " + h.id + " missing sigil"); });

drugs.forEach(function (d) {
  Q.applicableAxes(d).forEach(function (axis) {
    for (var n = 0; n < N; n++) {
      var q;
      try { q = Q.make(drugs, d, axis.key); } catch (e) { fail("throw " + e.message); break; }
      total++; byAxis[axis.key] = (byAxis[axis.key] || 0) + 1;
      var texts = q.options.map(function (o) { return o.text; });
      if (q.options.length !== 4) fail("not 4 options", q);
      if (new Set(texts).size !== 4) fail("duplicate option text", q);
      if (!(q.correct >= 0 && q.correct < 4)) { fail("bad correct index", q); continue; }
      if (q.options.filter(function (o, i) { return i === q.correct; }).length !== 1) fail("correct count", q);

      var ansText = texts[q.correct];
      if (q.namesAsOptions) {
        if (q.type === "identify") {
          if (ansText !== d.name) fail("identify answer is not the drug", q);
          if (Q.leaks(q.clue, d)) fail("identify clue names the drug", q);
          drugs.forEach(function (x) { if (x.id !== d.id && q.clue.toLowerCase().indexOf(x.name.toLowerCase().slice(0, 6)) >= 0 && texts.indexOf(x.name) >= 0) fail("clue names a distractor", q); });
        } else { // route
          if (ansText !== d.name || !d.noOral) fail("route answer wrong", q);
          texts.forEach(function (t, i) {
            if (i === q.correct) return;
            var x = drugs.filter(function (y) { return y.name === t; })[0];
            if (!x || typeof x.oralF !== "number" || x.oralF < 25) fail("route distractor is not clearly oral", q);
          });
        }
      } else {
        texts.forEach(function (t) { if (Q.leaks(t, d)) fail("option contains drug name", q); });
      }

      if (q.type === "vd") {
        var v = texts.map(num);
        if (v.some(isNaN)) fail("vd option not numeric", q);
        for (var i = 0; i < 4; i++) for (var j = i + 1; j < 4; j++) if (ratio(v[i], v[j]) < 2) fail("vd ratio < 2 (" + texts[i] + " vs " + texts[j] + ")", q);
        if (!/^~[0-9.]+ L\/kg$/.test(ansText)) fail("vd format", q);
      }
      if (q.type === "oral") {
        var o = texts.map(num);
        for (var a = 0; a < 4; a++) for (var b = a + 1; b < 4; b++) if (Math.abs(o[a] - o[b]) < 20) fail("oral gap < 20pp (" + texts[a] + " vs " + texts[b] + ")", q);
      }
      if (q.type === "cls") {
        texts.forEach(function (t, i) { if (i !== q.correct && Q.sharesAnyToken(ansText, t)) fail("class distractor shares words with answer (" + t + " vs " + ansText + ")", q); });
      }
      if (q.type === "adverse" || q.type === "uses") {
        texts.forEach(function (t, i) { if (i !== q.correct && Q.jaccard(ansText, t) >= 0.35) fail("text Jaccard >= 0.35", q); });
      }
    }
  });
});

console.log("drugs: " + drugs.length + ", questions generated: " + total);
Object.keys(byAxis).forEach(function (k) { console.log("  " + k + ": " + byAxis[k]); });
if (fails.length) { console.error("\nFAILED (" + fails.length + " problems, first shown):\n- " + fails.slice(0, 25).join("\n- ")); process.exit(1); }
console.log("OK - all assertions passed");
