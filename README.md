# The Pharmacopoeia

A gamified, **fantasy-themed study grimoire** for ICU / CICM-primary-style
pharmacology. Flip scrolls, battle through trials, and master the Codex of
potions across six Houses. Built as a proof of concept, modelled on the
adaptive *Architect Academy* study app.

**Live site:** `https://stonefox.github.io/pharmacology-tutor/` (after the first
deploy — see below).

## What it does

- **The Codex** — a browsable reference for each drug across the five axes an
  ICU trainee is drilled on: **class, indications, adverse effects, oral
  bioavailability, and volume of distribution (Vd)**, plus a "Loremaster's pearl".
- **Trials** — adaptive multiple-choice quizzes. Questions are generated from
  the Codex and weighted toward untested and weak potions. Each potion is asked
  on up to six axes (class, volume of distribution, oral absorption, adverse
  effects, indications, and an "identify the potion" riddle from its lore).
  Numeric options are kept well apart (Vd at least 2x, oral bioavailability at
  least 20 percentage points) and a missed question returns a few questions
  later.
- **Spaced repetition** — every drug + question type (e.g. rocuronium's Vd)
  and every flashcard has its own review schedule (Leitner boxes: 10 min, 1, 3,
  7, 16, 35, 70 days). Right answers push an item further out, misses bring it
  back in 10 minutes, and a "Lucky guess?" tap stops guesses counting as known.
  The Hall shows what is due; trials serve due items first.
- **Scrolls** — flip-cards graded Again / Hard / Good / Easy, each showing when
  the scroll will return.
- **Houses** — drill a single pharmacological family at a time.
- **Gamification** — XP, levels (Apprentice → Archmagister of Remedies),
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

Besides the long text fields shown in the Codex, each drug has structured
fields used to build questions: `classShort` (short distinct class label),
`vdLkg` (typical Vd in L/kg, or `null`), `oralF` (oral bioavailability %, or
`null` with a `route` string and `noOral: true` if not absorbed orally) and an
optional `halfLife`. Keep the drug's own name out of its `uses`/`adverse`/
`classShort` text so options never give the answer away.

After editing content, run the question-bank check:

```
node tools/check.js
```

It generates hundreds of questions per drug per axis and asserts one correct
option, four unique options, no name leaks, and the numeric separation rules.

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
| `quiz.js` | Question generator (shared by the app and `tools/check.js`) |
| `app.js` | Router, adaptive engine, quiz/flashcards, effects |
| `tools/check.js` | Node sanity checks for the question bank |
| `img/` | Hero, card-back and house sigil artwork |
| `sw.js`, `manifest.webmanifest`, `icons/` | PWA / offline |
| `.github/workflows/pages.yml` | Auto-deploy to GitHub Pages |

## Credits

Artwork (hero scenes, card back and house sigils) was generated with an AI
image model.

Fonts: Cinzel and Cinzel Decorative (Natanael Gama) and IM Fell English (Igino
Marini), self-hosted in `fonts/` from Google Fonts under the SIL Open Font
License 1.1 (https://openfontlicense.org).
