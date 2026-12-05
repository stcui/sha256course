# How SHA-256 works — an interactive course

**Live:** [sha256course.stcui.workers.dev](https://sha256course.stcui.workers.dev/)

A zero-dependency, zero-build static site that teaches SHA-256 in ten lessons. Every lesson has a live widget driven
by a from-scratch implementation (`public/js/sha256.js`) that exposes all intermediate values.

| # | Lesson | Widget |
|---|--------|--------|
| 1 | A fingerprint for data | Flip input bits, watch the 256-bit digest avalanche |
| 2 | From text to bytes | UTF-8 encoding of your message |
| 3 | Padding & blocks | Colour-coded 512-bit blocks, presets for edge cases |
| 4 | The bitwise toolbox | Ch, Maj, Σ0/Σ1, σ0/σ1, ROTR, SHR on clickable bits |
| 5 | The message schedule | Expand 16 → 64 words, see which words feed each one |
| 6 | Compression: 64 rounds | Step through all rounds, T1/T2, derived constants |
| 7 | Feed-forward & chaining | Multi-block chains and the final addition |
| 8 | Watching diffusion | Chart of bit differences per round |
| 9 | Proof-of-work playground | Mine a hash prefix in your browser |
| 10 | Recap & caveats | Pseudocode, length extension, passwords |

Each lesson ends with a short quiz; progress is stored in `localStorage`.
A badge in the message bar confirms in real time that the page's own digest equals the browser's WebCrypto SHA-256.

## Languages

English, 简体中文, हिन्दी, Español and Français (the five most widely spoken languages by total speakers).
The language picker is in the sidebar; the choice is remembered, defaults to the browser language, and can be forced
with `?lang=zh` (any of `en zh hi es fr`). Switching is instant and keeps your message.

All text lives in `public/js/locales/<code>.js` as flat `key: string` entries, with `en.js` as the reference.
Strings use a tiny markup (`**bold**`, `*em*`, `` `code` ``, `[text](https://…)`, `{param}`) so translators never write HTML;
plurals use `key.one` / `key.other`. `npm test` fails if a locale is missing a key, has an extra one, or drops a `{param}`.

To add a language: copy `en.js` to `xx.js`, translate it, then register it in `LANGUAGES`/`DICTS` in `public/js/i18n.js`.

## Run locally

```bash
npm run dev        # serves ./public on http://localhost:8080
npm test           # checks the implementation against node:crypto (lengths 0..300)
```

Any static file server works, e.g. `python3 -m http.server -d public`.
(Open it over `http://localhost` or HTTPS: the WebCrypto badge needs a secure context.)

## Deploy to Cloudflare

**Workers (Static Assets)** — uses `wrangler.jsonc`:

```bash
npx wrangler login
npm run deploy
```

**Pages** (direct upload):

```bash
npx wrangler pages deploy public --project-name sha256-interactive
```

Or connect the Git repo in the Cloudflare dashboard with **no build command** and output directory `public`.

`public/_headers` ships a strict Content-Security-Policy (no inline scripts or styles), so keep new code in external
files and avoid `style="…"` attributes.

## Project layout

```
public/
  index.html            lesson text + widget mount points
  css/style.css
  js/
    sha256.js           the algorithm (trace + fast paths, derived constants)
    bitfuncs.js         bit-row descriptions for Ch/Maj/Σ/σ/ROTR/SHR
    store.js            shared "walkthrough message" state
    i18n.js             t()/tn()/rich(), language detection and switching
    locales/*.js        one dictionary per language (en is the reference)
    quizzes.js, quiz.js correct answers, quiz UI and progress
    widgets/*.js        one module per interactive widget
  _headers              Cloudflare security / cache headers
tests/sha256.test.mjs   algorithm checks
tests/i18n.test.mjs     locale completeness checks
wrangler.jsonc
```
