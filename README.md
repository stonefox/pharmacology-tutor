# The Pharmacopoeia ⚗

A gamified, **fantasy-themed study grimoire** for ICU / CICM-primary-style
pharmacology. Flip scrolls, battle through trials, and master the Codex of
potions across six Houses. Built as a proof of concept, modelled on the
adaptive *Architect Academy* study app.

**Live site:** `https://stonefox.github.io/pharmacology-tutor/` (after the first
deploy — see below).

## What it does

- **The Codex** — a browsable reference for each drug across the five axes an
  ICU trainee is drilled on: **class, indications, adverse effects, oral
  bioavailability, and volume of distribution (Vd)**, plus a "Maester's pearl".
- **Trials** — adaptive multiple-choice quizzes. Questions are generated from
  the Codex and weighted toward the potions you find hardest; distractors are
  pulled from the same House so the choices are genuinely tricky.
- **Scrolls** — flip-card study with self-grading.
- **Houses** — drill a single pharmacological family at a time.
- **Gamification** — XP, levels (Apprentice → Archmaester of Pharmacy),
  combo multipliers, daily streak, mastery meters, particle bursts and
  ambient embers.
- **Works offline** and installs to a phone home screen (PWA).

Progress is saved in the browser on each device (localStorage).

## Run it

It's a static site with no build step. Any of:

- **Locally:** open `index.html` in a browser, or `python3 -m http.server` in
  this folder and visit the printed URL (service worker needs `http://`).
- **GitHub Pages (free):** push to `main`, then in the repo go to
  **Settings → Pages → Source: GitHub Actions**. The included workflow
  (`.github/workflows/pages.yml`) deploys on every push.

## Adding or editing content

All drug content lives in **`data.js`** — one entry per potion, grouped into
Houses. Add an object to `drugs` (and a House to `houses` if needed) and the
quiz, flashcards, codex and mastery tracking pick it up automatically. No
rebuild required.

## ⚠ Safety note

Content is **AI-assisted and written for exam study, not peer-reviewed line by
line**, and is pitched at the CICM primary / ICU-trainee level. **Verify every
fact against a current formulary** (eMIMS, the Australian Injectable Drugs
Handbook, product information) before relying on it clinically. This app is a
study aid, not a clinical reference.

## Files

| File | Purpose |
|---|---|
| `index.html` | App shell |
| `styles.css` | Arcane grimoire theme |
| `data.js` | The Codex — all drug content (edit here) |
| `app.js` | Router, adaptive engine, quiz/flashcards, effects |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA / offline |
| `.github/workflows/pages.yml` | Auto-deploy to GitHub Pages |
