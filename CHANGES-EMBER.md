# CHANGES-EMBER — Perfecting pass (fresh eyes)

Repo: MagnifyAll (Universal-Magnifier-App). Tree read whole: `index.html`
(559 lines after fixes; single-file React 18 + Babel + Tailwind + Html5Qrcode
via CDN, no build step, no package.json) and `README.md` (45 lines).
No test harness existed; one was added (see Tests). No commit, no push, no
remote touched, no emulator started. No credentials or keystores in tree
(verified by scan, below).

Disclosures up front: the only removal in `index.html` is the two viewport
restrictions in fix 1. Nothing else was removed. No layout, content, or row
order/visibility changes: all other fixes are logic guards or non-visual
attributes (`aria-label`, `alt`, keyboard handlers). One comment updated
(`// Name search (unchanged)` → `// Name search`) because fix 7 changes it.

## Findings and fixes (all in `index.html` unless noted)

1. **Pinch zoom was blocked for the exact users the app serves.**
   Mechanism: viewport had `maximum-scale=1.0, user-scalable=no`, so the
   browsers refuse system zoom; a low-vision user cannot enlarge anything
   except via the in-app text buttons. Fix: viewport is now
   `width=device-width, initial-scale=1.0` with both restrictions removed
   (line 5). Pinned by test "viewport does not block pinch zoom".

2. **JavaScript disabled or CDN failure spun forever.**
   Mechanism: `#root` shows a spinner; if JS/Babel/React never runs, nothing
   ever replaces it and nothing explains why. Fix: a `<noscript>` message
   inside `#root` (line 35), visible only when JS is off. Pinned by test
   "noscript fallback is present".

3. **Corrupt or old-shape stored history crashed the app.**
   Mechanism: initializer trusted `JSON.parse(...)` shape; valid JSON with
   `{"success":null}` or entries lacking `query` later throws at
   `history.success.length` / `...prev.success` / `item.name` render.
   Fix: new `parseStoredHistory` helper (lines 54–61) validates both lists
   are arrays of objects with a string `query`, else falls back per-list to
   `[]`; initializer uses it (line 75). Pinned by 4 tests.

4. **History persistence write was unguarded.**
   Mechanism: the persist effect called `localStorage.setItem` bare; on
   quota-full or storage-blocked browsers it throws inside the effect.
   Fix: wrapped in `try { … } catch(e) {}` (line 81). History is a
   best-effort cache; crashing the reader over it is worse. Pinned by test
   "history persistence write is guarded".

5. **Scanner dead-ended silently when the Html5Qrcode library failed to load.**
   Mechanism: the scanner effect only acted `if (scanning && window.Html5Qrcode)`;
   with the CDN script blocked/failed the user saw an empty reader box and
   "Point camera at a barcode" with no camera and no error. Fix: an
   `else if (scanning)` branch (lines 168–172) sets the error view with a
   reload message. Pinned by test.

6. **A barcode could be handled repeatedly, and a late camera failure could
   hijack navigation.**
   Mechanism: at 10 fps the decode callback can fire again before async
   `stop()` settles, queueing duplicate stop/search calls; and a `start()`
   rejection after the user pressed Back still forced `hash='error'`.
   Fix: `scanHandled` guard claims a decode only while `isScanning`
   (line 154), and a `cancelled` flag set by effect cleanup suppresses the
   late error (lines 145, 162, 174). Pinned by 2 tests.

7. **Medicine name search broke on ordinary characters.**
   Mechanism: the FDA name query interpolated raw user text into
   `openfda.brand_name:"<query>"` with no encoding: `&`, `#`, `"`, `\`, or
   a trailing phrase quote truncated or corrupted the request (the food
   search next to it already used `encodeURIComponent`). Fix (lines 257–258):
   escape `\` and `"` for the FDA phrase and `encodeURIComponent` the whole
   `search=` value. The escaping was verified behaviorally: the test
   extracts the actual `fdaPhrase` line from `index.html` and runs it
   (`Say "hi"` → `Say \"hi\"`; `a\b` → `a\\b`). Pinned by 2 tests.

8. **Plural FDA headings rendered with a stray "S".**
   Mechanism (reproduced in Node before fixing): the strip regex matched
   `ACTIVE INGREDIENT` (singular only), so `"ACTIVE INGREDIENTS: Oxygen"`
   became `"S: Oxygen"` and `"ACTIVE INGREDIENTS IN EACH TABLET: …"` became
   `"S IN EACH TABLET: …"`. Same defect class: a non-string first element
   threw `replace is not a function`. Fix (line 308): `INGREDIENTS?`,
   `WARNINGS?`, and a `typeof` guard returning `null`. Pinned by 3 tests,
   including the exact pre-fix failing strings.

9. **Allergen labels replaced only the first hyphen.**
   Mechanism: `.replace('-',' ')` is single-shot, so `en:tree-nuts-and-peanuts`
   rendered as `tree nuts-and-peanuts`. Fix (line 328): anchored
   `.replace(/^en:/,'')` plus global `.replace(/-/g,' ')`. Pinned by test.

10. **All-zero barcode sent an empty FDA query.**
    Mechanism: `fdaQuery` strips leading zeros, so `"0000"` yields `""`;
    the dedup filter kept it and wasted a request on `openfda.upc:""`.
    Fix (line 233): `.filter(Boolean)` before dedup. Pinned by test.

11. **Icon-only buttons had no accessible name; the search input had none.**
    Mechanism: decrease/increase/home buttons contain only `<i>` icons, so
    assistive tech announces bare "button"; the text input relied on its
    placeholder only. Fix: `aria-label`s at lines 414, 415, 418 (header)
    and 512 (input: "Barcode or product name", matching what the form
    actually accepts — barcode or name). Pinned by 2 tests.

12. **Whitespace-only input enabled a submit that silently did nothing.**
    Mechanism: `disabled={!searchInput}` is false for `"   "`, and submit
    trims then no-ops. Fix (line 513): `disabled={!searchInput.trim()}`.
    Pinned by test.

13. **History rows were mouse-only.**
    Mechanism: retry rows were clickable `<div onClick>` with no keyboard
    path. Fix: shared `retrySearch`/`retryKeyDown` helpers (lines 302–303);
    both rows (lines 466, 477) now have `role="button"`, `tabIndex={0}`,
    Enter/Space activation, and the CSS gained a `[role="button"]:focus-visible`
    rule (line 21) so keyboard focus is visible. Layout unchanged.
    Pinned by test.

14. **Product images had no `alt` attribute.** Fix: `alt=""` (decorative;
    the product name heading sits beside each image) at lines 315 and 387.
    Pinned by test.

## Reviewed and intentionally unchanged (restated)

- **No XSS sink found:** all API text renders as React text (escaped); no
  `dangerouslySetInnerHTML` anywhere. Image `src`s come from the APIs.
- **Leading zeros preserved:** the search input is `type="text"`, so UPCs
  like `0049000028904` keep their zeros; the barcode branch zero-pads to
  13/12 for OpenFacts and strips for FDA as designed.
- **Text-size clamp matches the README:** −6/+6 steps clamped to 16–54px,
  README claims "up to 54px". Consistent.
- **`formatIngredients` parenthesised-group splitting works:** verified in
  Node (`Water (contains: milk, soy)` stays one item); pinned by regression
  test so a future regex edit cannot silently break it. Not a defect.
- **In-flight search guard works:** `currentSearchId` discards stale
  results/history writes when navigation supersedes a search; kept as-is.
- **README is accurate** for this code (single HTML file, waterfall of
  Open Food/Beauty/Products Facts + FDA, manual fallback). No README fix.
- **Header title click (`<h1 onClick>`) is not keyboard-focusable**, but an
  equivalent labelled Home icon button sits beside it, so keyboard users
  have a path. Left as-is to avoid layout churn.

## Found, not fixed (mechanism stated)

- **`safeBack` 100 ms race.** `history.back()` is followed by a 100 ms
  timer that forces `hash=''` if the hash has not changed. Browser
  traversal timing is not bounded by 100 ms: a slow traversal gets a second
  pushed entry (and later Back resurrects the scanner/error view), while a
  fast traversal to a pre-app entry exits the app before the timer can
  help. A deterministic fix means deciding what "Back" must do from each
  view (history entry vs. home) — a product decision, and it needs a real
  browser to verify. Not changed blindly.
- **Sequential waterfall latency; no abort on navigate-away.** A barcode
  miss tries up to 9 sequential 8 s fetches plus a 15 s proxy call
  (~87 s worst case under the spinner). Navigating home discards the
  result via `searchId` but the fetches keep running because each
  `fetchWithTimeout` owns a private `AbortController` that nothing cancels.
  Fixing needs signal plumbing through `searchUniversal` and/or
  parallelising fallbacks — beyond a smallest-change pass.
- **Bottom-nav active highlight reads `window.location.hash` during render.**
  It only refreshes when some state change also re-renders; a hash change
  whose handler sets already-equal state can leave the highlight stale.
  Cosmetic; fixing means tracking the hash in state.
- **History grows unbounded and retries duplicate entries.** Every search
  (including history retries) prepends a new entry; there is no cap, so
  `localStorage` eventually fills (fix 4 stops the crash, not the growth).
  Cap/dedup policy is a product choice; not imposed here.
- **CDN runtime assumptions.** Dynamic Tailwind classes like
  `` `bg-${theme.color}-50` `` depend on the Tailwind Play CDN's DOM
  observer generating utilities for classes React inserts at runtime, and
  Babel standalone transpiles JSX in the browser on every load (with the
  usual production console warning). Both appear to work by design of
  those CDNs, but a build-step migration is a redesign, out of scope.
- **External API semantics unverified:** OpenFDA `openfda.upc` matching,
  legacy `cgi/search.pl` name search, and the `corsproxy.io` hop for
  UPCitemdb were not exercised against the live services in this pass.

## Tests

No harness existed in the repo. Added `tests/fixes.test.js` (Node built-in
`node:test`, zero dependencies; extracts the real helper functions from
`index.html` and runs them, plus static pins for JSX/HTML-level fixes).

Exact results on this machine (Node v24.21.0):

- Command: `cd Universal-Magnifier-App && node --test tests/fixes.test.js`
- Result: **tests 23, pass 23, fail 0**, exit code 0 (run three times during
  the pass, including after the final scanner-guard refinement; identical
  23/23 each time).
- Pre-existing test suite: none exists to run (no package.json, no test
  files before this pass). No build command exists (single-file CDN app);
  saying so plainly rather than faking a build.
- HTML sanity: Python `html.parser` fed the full file without error;
  doctype present; 6 `<script>` opens and 6 closes; `ReactDOM.createRoot`
  intact; CRLF line endings preserved throughout (561 CRLF, 0 LF-only).
- Secret scan over the tree (`api_key|secret|password|PRIVATE KEY|AKIA…|ghp_…`):
  no matches. No credentials/keystores added.

## Unverified (plainly)

- Real camera scanning, `Html5Qrcode` start/stop behaviour, and the
  double-decode guard under a live camera: **not verified** (no emulator
  run, per instructions, and no camera/browser session was available).
- Live API responses (OpenFacts domains, FDA, UPCitemdb via proxy):
  **not verified** — no network calls were made in this pass.
- Hash/back-button navigation timing in a real browser (the `safeBack`
  race above): **not verified**.
- Screen-reader announcements for the new `aria-label`s and history-row
  keyboard operation: **not verified** with assistive technology; pinned
  by markup tests only.
- Tailwind Play CDN generating the runtime template classes: **not
  verified** in a browser.
- JSX compiles under Babel standalone after the attribute-only edits:
  **not executed in a browser**; edits follow the file's existing JSX
  patterns verbatim and helper JS was executed via the tests, but a
  browser load is the real check.
