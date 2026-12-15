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

---

## Second pass — fresh eyes (Ember second session)

Scope: pass-1 fixes 1–14 above were read and left in place, not redone.
One pass-1 test pin was updated to the strengthened scanner guard (S2).
One pass-1 found-not-fixed item (bottom-nav stale highlight) is now fixed
(S4) because the smallest fix pass 1 named — track the hash in state — is
safe without a browser; the other pass-1 found-not-fixed items remain
unfixed for the reasons stated there and are restated below. Tree read
whole again: `index.html` (574 lines after pass-2 fixes), `README.md`,
`tests/fixes.test.js` (214 lines). No commit, push, or remote touched (this
tree is not a git checkout); no emulator started; no credentials added.

Disclosures: nothing was removed. No layout, content, or row-order/
visibility changes. The only new render text is S5's failure-path message
(shown only when the app never loads) and S1's `unknown date` fallback
(shown only for malformed stored entries). One addition: the S5 watchdog
`<script>`. All other changes are logic guards or non-visual attributes.

### New findings and fixes (all in `index.html` unless noted)

S1. **Stored-history sanitization (pass-1 fix 3) was incomplete: malformed
   `name`/`error` values still crashed the history view, and dates rendered
   as "Invalid Date".** Mechanism: the pass-1 filter required only a string
   `query`, so `{query:"123", name:{…}}` passed and `{item.name}` then threw
   React's "Objects are not valid as a React child"; likewise a non-string
   `error` in failed rows. A `date:"bad"` rendered literally "Invalid Date",
   and blank/whitespace queries were kept as zombie retry rows. Reproduced
   pre-fix with a probe extracting the real `parseStoredHistory`
   (object name kept, `error` object kept, blank query kept, date `"bad"` →
   Invalid Date). Fix: the filter also requires a non-blank query, and kept
   entries are normalized — `name` falls back to the query unless a non-empty
   string, `error` falls back to `''`, unparseable `date` falls back to `''`
   — plus a render guard printing `unknown date` for unparseable dates.
   Pinned by 3 new tests (behavioral on the extracted helper + render pin).

S2. **Scanner late-async races remained after pass-1 fix 6.** (a) If the user
   left the scanner while `start()` was still pending, effect cleanup saw
   `isScanning === false` and stopped nothing; when `start()` later resolved
   the camera ran with no owner and the `#reader` element already unmounted.
   The pass-1 `cancelled` flag guarded only the rejection path. (b) A decode
   callback firing after cleanup, or `stop()` settling after the user
   navigated away, still called `searchUniversal`, hijacking navigation back
   to the product/error view. Fix: `.then()` on `start()` stops the camera
   when cancelled and scanning; the decode entry guard now includes
   `cancelled`, and both `stop().then`/`catch` paths search only when
   `!cancelled`. Pinned by 2 new tests; the pass-1 double-decode pin was
   updated to the new guard string.

S3. **13+-digit barcodes fetched the identical OpenFacts URL twice.**
   Mechanism (probe-verified): `padStart(13)` and `padStart(12)` coincide for
   any code of 13+ digits (e.g. `4006381333931`), so step 1 queried
   openfoodfacts.org twice with the same URL and the fallback loop queried
   beauty/products domains twice each — up to 3 wasted requests (8 s timeout
   each) on the waterfall's critical path for the most common EAN-13 case.
   Fix: skip the second step-1 fetch when `upcQuery === eanQuery`, and dedupe
   `fallbackQueries` with the same `(v,i,a) => a.indexOf(v)===i` pattern the
   FDA query list already used. Pinned by 1 new test.

S4. **Bottom-nav highlight read `window.location.hash` during render**
   (pass-1 found-not-fixed; now fixed). Mechanism as pass 1 stated: the
   highlight refreshed only when a state change re-rendered, so a
   hashchange whose handler set already-equal state left it stale. Fix: a
   `currentHash` state initialized from `window.location.hash` and synced in
   `onHashChange` (which also runs on mount); the three nav comparisons now
   read state. Pinned by 1 new test.

S5. **CDN failure with JavaScript enabled still spun forever** (residual of
   pass-1 fix 2, whose `<noscript>` covers only JS-off). Mechanism: with JS
   on but React/Babel CDN blocked, nothing replaced the loading spinner and
   nothing explained why. Fix: a small vanilla watchdog `<script>` after the
   Babel script — after 10 s, if `#root` still contains the initial
   "Loading Magnifier" loader, it is replaced with reload advice. No app
   view contains that text, so the watchdog cannot fire once React renders;
   if React mounts later it replaces the advice. Tradeoff disclosed: a CDN
   slower than 10 s shows the advice until mount completes. Pinned by 1 new
   test, including a parse check (`new Function`) of the extracted watchdog.

S6. **Loading and error views were silent for assistive tech.** Mechanism:
   view swaps (spinner → product/error) produced no announcement, so a
   screen-reader user got no signal that a search started or failed. Fix:
   `role="status"` on the loading container and `role="alert"` on the error
   container (non-visual attributes, same class as pass-1 fixes 11/13).
   Pinned by 1 new test (markup only; see Unverified).

S7. **Allergen join rendered stray commas for malformed entries.**
   Mechanism (probe-verified): the pass-1 `typeof` guard maps non-strings to
   `''`, so `['en:milk', 42, 'en:']` joined to `"milk, , "`. Fix:
   `.filter(Boolean)` before `.join(', ')`; output unchanged for well-formed
   data. Pinned by 1 new test.

S8. **`cleanFdaText` left a stray colon when the heading had a space before
   it.** Mechanism (probe-verified): `"ACTIVE INGREDIENT : Oxygen"` →
   `": Oxygen"` pre-fix, `"Oxygen"` post-fix. Fix: `\s*:?` in the heading
   regex. Pinned behaviorally by 1 new test; all pass-1 `cleanFdaText`
   tests still pass unchanged.

### Reviewed in pass 2, intentionally unchanged (restated)

- Pass-1 restatements stand: no XSS sink (all API text renders as React
  text); leading zeros preserved via `type="text"`; −6/+6 clamp to 16–54px
  matches the README; `formatIngredients` parenthesised groups pinned;
  `currentSearchId` stale-result guard works; header title click has the
  labelled Home button beside it. README remains accurate (its waterfall
  list omits UPCitemdb — an omission, not a falsehood; left unchanged).
- **`safeBack` 100 ms race: still not fixed.** Pass-1 mechanism stands; a
  deterministic Back policy per view is a product decision needing a real
  browser to verify.
- **Waterfall latency / no abort on navigate-away: still not fixed.**
  `fetchWithTimeout` still owns a private controller nothing cancels;
  fixing needs signal plumbing and/or parallel fallbacks. S3 removes only
  the provably duplicate requests.
- **Unbounded history growth / retry duplicates: still not fixed.** Cap or
  dedup policy changes the `Found (n)` counts — a product choice. S1 drops
  only blank-query zombies from malformed storage.
- **CDN runtime assumptions: still not fixed.** Tailwind Play CDN runtime
  class generation and Babel standalone transpilation remain; a build-step
  migration is a redesign. S5 covers only the dead-loader symptom. SRI
  hashes are absent on CDN scripts; correct hashes require fetching and
  verifying the CDN files, which was not done — not guessed.
- New notes, left as-is: reload/deep-link to `#product`/`#error` falls back
  to home (in-memory product data is lost; acceptable); `resetApp` resets
  text size to 24px via Home/title/product-Home (reset semantics); after a
  camera-permission denial, the error view's Back returns to the scanner,
  which auto-retries `start()` (browsers suppress repeat prompts after
  denial; UX wart only); `fetchOpenFacts` does not check `res.ok`
  (non-JSON error bodies throw at `res.json()` and are caught per step);
  name search tries only FDA + Open Food Facts (a missing
  beauty/products name search is a feature gap, out of scope);
  `cleanFdaText` mid-string headings, nested-paren ingredient groups, and
  non-string `ingredients_text` are unverified API-shape edges.

### Tests (pass 2)

`tests/fixes.test.js` extended from 23 to **34 tests** (11 new; 1 pass-1 pin
updated for S2). Exact results on this machine (Node v24.21.0):

- Command: `cd Universal-Magnifier-App && node --test tests/fixes.test.js`
- Result: **tests 34, pass 34, fail 0**, exit code 0. (First post-fix run
  piped through `tail` reported all 34 pass; the wrapper shell then failed
  on a `PIPESTATUS` expansion, so the suite was rerun cleanly for the true
  exit code above.)
- Pre-fix reproduction: throwaway probe `/tmp/pass2probe.js` (not in tree)
  extracted the real helpers and ran pre- and post-fix; quoted in S1/S3/S7/S8.
- No build command exists (single-file CDN app); none was faked.
- HTML sanity: Python `html.parser` fed the full file without error; doctype
  present; 7 `<script>` opens and 7 closes (watchdog added); `createRoot`
  intact; CRLF line endings preserved throughout (574 CRLF, 0 LF-only).
- Secret scan over the tree: only hit is the pass-1 line above describing
  the scan pattern itself. No credentials or keystores in tree.

### Unverified (pass 2, plainly)

- Scanner S2 timing (late `start()` resolution, decode-after-leave) under a
  real camera: **not verified** — pinned statically; no camera/browser
  session, per instructions.
- Watchdog S5 DOM replacement in a real browser: **not verified** — syntax
  parse-checked in tests only.
- Live-region announcements (S6) and bottom-nav sync (S4): **not verified**
  with assistive technology or browser back/forward; markup pins only.
- Everything pass 1 listed remains unverified: live API responses, browser
  back-button/`safeBack` timing, screen-reader behavior, Tailwind runtime
  class generation, and browser JSX compilation after the edits. The app
  was not executed in a browser in either pass.
