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

---

## Third pass — targeted (clean-checkout buildability, README accuracy, security)

Scope per Ember-Plan-Dec15.md lane 4: themes only. Pass-1 fixes 1–14 and
pass-2 fixes S1–S8 were read and left in place, not redone. Tree read whole
again: `index.html` (562 lines after pass-3 fixes), `README.md` (49 lines
after), `tests/fixes.test.js` (255 lines after). Every fix below has
live evidence gathered this pass before the edit (quoted inline). No commit,
push, or remote touched (this tree is not a git checkout); no emulator or
browser started; the only network use was read-only probes against the
CDN/API URLs the app itself uses (HEAD/GET, recorded below). A throwaway
`python3 -m http.server` on a clean copy (port 18765) was started for the
serve check and stopped after (pid verified by cmdline, then killed).

Disclosures: one removal — the step-4 UPCitemdb block in `index.html`
(T2; it was already incapable of succeeding, evidence below). `renderGeneral`
and the `foundType === "general"` branches are now unreachable and were
deliberately retained to keep the diff minimal (zero runtime cost; nothing
sets type `"general"` anymore). No layout, content, or row-order/visibility
changes in `index.html`: T1 deletes two navigation lines and extends the
camera-failure message by one bullet (failure path only, same class as
pass-2 S5's disclosed message); T3 adds non-visual `integrity`/`crossorigin`
attributes. `README.md` changes: one rewritten sentence (T5) and one added
short section (T4). Nothing else was removed.

### New findings and fixes

T1. **Camera-permission denial trapped the user in a Back-button loop with
   no recovery guidance (security: camera permission handling).** Mechanism
   (traced in code): tapping Scan pushes `#scanner`; when `start()` rejects
   (denied permission, no camera, non-HTTPS), the catch set the error and
   pushed `#error`. The error view's Back calls `safeBack` →
   `history.back()` → `#scanner`, whose handler re-runs the scanner effect →
   `start()` rejects again → pushes `#error` again. Back therefore cycles
   scanner↔error forever; the only exits were the unlabeled header Home icon
   or guessing browser controls, and the message never said how to re-allow
   the camera (browsers suppress repeat prompts after denial, so the scanner
   stayed dead for that site until settings were changed blind). The
   missing-library branch had the identical loop. Fix (smallest): both
   scanner-failure branches now only `setError(...)` + `setScanning(false)`
   with no hash push — the error view already renders from error state alone
   (hash-independent), so Back now traverses `#scanner` → home, and manual
   search on home remains available. The search-error path keeps its single
   `#error` push (Back from a failed search returning to a working scanner
   is a sensible retry path, unchanged). The camera message gains one
   bullet: "Camera is allowed in browser site settings, then reload".
   `safeBack` itself is untouched (pass-1/2 race note stands for other
   paths). Pinned by 2 new tests (exactly one `'error'` hash push remains;
   settings guidance present).

T2. **The UPCitemdb fallback (step 4, via corsproxy.io) is dead: the proxy
   now requires an API key the app does not have.** Evidence (live probes,
   Dec 15 2026, urls exactly as the app builds them): the app's bare-query
   proxy URL returned HTTP 403 with body `{"success":false,"status":403,
   "error":"keyless_legacy_url","message":"Anonymous legacy proxy URLs are
   no longer supported. Use the CORSPROXY API with an API key."}`; the
   current `?url=` form returned HTTP 401 "A valid API key is required";
   calling UPCitemdb directly returned 200 but with
   `Access-Control-Allow-Origin: https://www.upcitemdb.com` only, so any
   browser fetch from the app origin is CORS-blocked (the proxy was
   load-bearing, and it no longer works keylessly). Runtime effect before
   the fix: every barcode miss paid one doomed proxy request (fast 403,
   JSON parsed, `code === "OK"` false, fell through to "not found") and
   leaked the barcode to the proxy operator for zero benefit. Fix: step 4
   deleted (10 lines). This also resolves pass-2's noted README omission by
   making code match the README waterfall list exactly, with no README
   waterfall edit. Pinned by 1 new test (no `corsproxy.io` /
   `api.upcitemdb.com` reference remains).

T3. **Pinned CDN scripts/styles had no Subresource Integrity (security).**
   Mechanism: lines 8–12 loaded five version-pinned cdnjs assets with no
   `integrity`, so a compromised CDN response would execute with full page
   privileges (camera permission, stored history). Fix: added
   `integrity="sha384-…"` + `crossorigin="anonymous"` to all five pinned
   assets (Font Awesome 6.4.0 CSS, React 18.2.0, ReactDOM 18.2.0, Babel
   7.23.6, Html5Qrcode 2.3.8). Evidence before edit: each file fetched from
   cdnjs and hashed with openssl and Python independently (identical
   results); react and babel refetched and rehashed identically; the
   ReactDOM value matches the widely published cdnjs SRI for 18.2.0
   (`bm7MnzvK++ykSw…`); cdnjs sends `Access-Control-Allow-Origin: *` so
   CORS-mode SRI checks pass. Full hashes are pinned in the new test.
   Excluded deliberately: the Tailwind Play CDN script (line 7) — its URL
   is unpinned (302 → `/3.4.17` today), so a hash would break on the next
   publish; version-pinning it is a separate deliberate change
   (found-not-fixed below). Pinned by 1 new test (all five hashes present,
   exactly five integrity attributes).

T4. **A fresh checkout gave no way to know how to run the app, and the
   camera silently needs HTTPS/localhost (clean-checkout buildability +
   README accuracy).** Evidence: README had no run instructions at all;
   the app needs the internet for all six CDN assets and every API (clean
   copy has zero local references — verified by grep — so offline it cannot
   load); the code's own camera error requires HTTPS, and plain HTTP on a
   network address is not a secure context, so `python3 -m http.server`
   bound to a LAN IP (the obvious self-host try) shows a scanner that can
   never start. Fix: added a short "Running it" section to README.md
   (open `index.html`; internet needed; serve over HTTPS or localhost with
   the exact `python3 -m http.server` → `http://localhost:8000` recipe,
   which was exercised on the clean copy this pass: index 200, 38,574
   bytes). Manual search unaffected (noted in the section). Pinned by
   1 new test.

T5. **README promised manual name search covers every product type; the
   code only searches FDA + Open Food Facts by name (README accuracy).**
   Evidence: README said typing "the brand name" pulls up "the exact same"
   information for any product, but the name branch tries only
   `openfda.brand_name` then the Open Food Facts name search — a beauty or
   general-products brand typed by name always missed, even though its
   barcode would have been found via steps 2. Fix: the README sentence now
   reads "the barcode number for any product, or a medicine or food brand
   name". Extending name search to the other domains would be a feature,
   out of scope. Pinned by 1 new test.

### Reviewed in pass 3, intentionally unchanged (restated)

- **Exported components: none exist to harden.** Grep sweep found no
  Android manifest, no web app manifest, no service worker, no iframe/
  embed, no `postMessage`, no `dangerouslySetInnerHTML` in the tree (this
  is a single static HTML file, not an installable app). The web-equivalent
  exported surface is the CDN loads (T3), the API calls, and plaintext
  `localStorage` history (readable by any script on the origin; Clear
  History exists; no XSS sink found in passes 1–2). No secrets in tree
  (rescan this pass: no matches). Camera frames are decoded locally by
  Html5Qrcode; only decoded text/queries leave the device, to the product
  APIs above (by design).
- **Clean-checkout buildability otherwise holds.** Fresh copy of the tree:
  `node --test tests/fixes.test.js` passes with no install step (zero
  dependencies; no package.json by design), and the copy serves correctly
  over localhost HTTP (index/README/tests 200). All six CDN URLs answered
  (200s; Tailwind 302→3.4.17 is its normal Play-CDN behavior). The only
  missing local file is the optional `favicon.ico` (404; browsers degrade
  gracefully — cosmetic, left). CRLF endings in `index.html` preserved
  (562 CRLF, 0 LF-only after edits).
- **Other README claims verified against code:** up-to-54px clamp ✓;
  allergen/warning alert boxes ✓; single-file/no-install ✓ (with T4's
  internet/HTTPS caveats now stated); waterfall list now matches code
  exactly after T2 ✓. "Traditional 1D barcodes": the fetched
  Html5Qrcode 2.3.8 bundle contains CODE_128/CODE_39/EAN_13/EAN_8/UPC_A/
  UPC_E/CODABAR decoders, so the claim is supported by the library;
  runtime scanning remains unverified (below). Left as marketing-true:
  "instantly" (waterfall latency already disclosed in pass 1).
- **Camera handling left as-is:** deep-linking to `#scanner` auto-prompts
  on load (user followed a link to the app; gating on a gesture tap would
  be a redesign); one generic failure message for all `start()` rejections
  (insecure context vs denied vs missing camera now includes the settings
  bullet, T1); `facingMode: "environment"` preference unchanged.
- **Pass-1/2 found-not-fixed items all stand**, except T1 removes the
  camera-failure instance of the Back-loop symptom (the general `safeBack`
  100 ms race, waterfall latency/no-abort, unbounded history growth, CDN
  runtime assumptions, and unverified API semantics are unchanged).
  New note: Tailwind Play CDN SRI/version-pin (see T3 exclusion) and
  third-party image hosts learning the viewer's IP from product images
  are inherent to the current design; left.

### Tests (pass 3)

`tests/fixes.test.js` extended from 34 to **40 tests** (6 new: T1×2, T2,
T3, T4, T5). Exact results on this machine (Node v24.21.0):

- Command: `cd Universal-Magnifier-App && node --test tests/fixes.test.js`
- Result: **tests 40, pass 40, fail 0**, exit code 0 (run cleanly after a
  first run whose wrapper shell mangled `PIPESTATUS` — same artifact
  pass 2 hit; the clean rerun is the true exit code above).
- Clean-checkout proof: fresh copy to `/tmp/final-check`, same command →
  **40/40, exit 0**, no install performed. Pre-fix baseline this pass was
  34/34 (`/tmp/clean-checkout` copy, also served 200 over
  `python3 -m http.server` before being stopped).
- Live probes (read-only): six CDN HEADs (200 ×5, Tailwind 302→/3.4.17);
  corsproxy bare form 403 `keyless_legacy_url`, `?url=` form 401,
  UPCitemdb direct 200 with origin-pinned CORS (quoted in T2); SRI hashes
  computed by openssl + Python independently, refetch-stable (T3).
- HTML sanity: Python `html.parser` fed the full file without error;
  doctype present; 7 `<script>` opens and 7 closes; `createRoot` intact;
  exactly 1 remaining `'error'` hash push; 0 proxy references;
  5 integrity attributes matching the fetched files byte-for-byte.
- Secret scan over `index.html` + `README.md`: no matches.
- No build command exists (single-file CDN app); none was faked. The
  clean-copy serve + test run above is the buildability check.

### Unverified (pass 3, plainly)

- T1's Back traversal after camera denial in a real browser (history
  stack behavior, suppressed reprompt): **not verified** — traced in code
  and pinned statically; no browser session, per instructions.
- SRI enforcement in a real browser (a wrong byte would blank the app):
  hashes verified by fetching the exact pinned URLs and hashing with two
  independent tools plus refetch stability, but **not** by a browser load.
- Camera scanning itself (1D decode defaults, `facingMode` fallback,
  permission prompts): **not verified** with any camera/browser.
- Live product APIs (OpenFacts domains, FDA) beyond the CDN/proxy probes
  quoted in T2/T3: **not verified** this pass.
- `file://` opening and Safari camera behavior: **not verified**; README
  now steers camera users to HTTPS/localhost without claiming file://
  behavior either way.
- Everything passes 1–2 listed remains unverified: browser back-button
  timing on non-camera paths, screen-reader behavior, Tailwind runtime
  class generation, and browser JSX compilation after the edits. The app
  was not executed in a browser in any pass.

---

## Fourth pass — performance and accessibility only (Ember fourth session)

Scope per the pass-4 prompt and Ember-Plan-Dec15.md bar: NEW theme only.
Pass-1 fixes 1–14, pass-2 fixes S1–S8, and pass-3 fixes T1–T5 above were
read and left in place, not redone. Tree read whole again: `index.html`
(567 lines after edits), `README.md`, `tests/fixes.test.js`. Every fix
below carries evidence gathered this pass before the edit (quoted inline):
a full handler inventory (18 `onClick` sites traced), WCAG contrast
ratios computed from the Tailwind palette hex values, cold-connection
timings per API host, and CDN download sizes. No commit, push, or remote
touched (this tree is not a git checkout); no emulator or browser started;
the only network use was read-only size/timing probes against the CDN/API
URLs the app itself uses.

Disclosures: nothing was removed. No layout, content, or row-order/
visibility changes. Visible changes are limited to one shade darker text
(P4-4: `text-slate-400` → `text-slate-500` at 11 text sites; the decorative
chevron icon keeps slate-400). Everything else is non-visual: preconnect
hints (P4-1), `aria-current`/`aria-pressed` attributes (P4-2/P4-3), and a
`prefers-reduced-motion` rule that only takes effect for users who set
that OS/browser preference (P4-5). Five lines added (4 preconnects, 1 CSS).

### New findings and fixes (all in `index.html` unless noted)

P4-1. **Performance: the waterfall paid cold connection setup per API host,
   sequentially.** Mechanism (traced in code + timed probes): the first
   fetch to each of the four API origins pays DNS + TCP + TLS on the
   search critical path, and the sequential waterfall (food → beauty →
   products → FDA) pays it one host at a time. Measured cold TLS-ready
   times on this machine (`curl -w time_appconnect`, Dec 15 2026):
   world.openfoodfacts.org 0.300 s, world.openbeautyfacts.org 0.807 s,
   world.openproductsfacts.org 0.542 s, api.fda.gov 0.704 s — up to ~2.4 s
   of pure setup stacked across a full miss path, before any request
   bytes. Fix: four `<link rel="preconnect" … crossorigin>` hints (lines
   7–10) so setup happens during page load, off the search path;
   `crossorigin` matches the CORS-mode `fetch` calls that reuse the
   sockets. Benefit is deliberately modest and stated as such: it hides
   setup, it does not remove sequential-request latency (see
   found-not-fixed). Pinned by 1 new test.

P4-2. **Accessibility: bottom-nav current page was conveyed by colour
   alone.** Mechanism (traced): the three nav buttons switch only
   `text-indigo-600`/`text-slate-500` classes from `currentHash` state
   (pass-2 S4); no `aria-current` anywhere (`grep` count 0 pre-fix), so
   assistive tech announced three identical buttons with no current-page
   state. Fix: `aria-current={…?'page':undefined}` on all three buttons
   (lines 542, 545, 548), driven by the same `currentHash` state.
   Non-visual attribute, same class as pass-1 fix 11. Pinned by 1 new test.

P4-3. **Accessibility: history tab state was conveyed visually only.**
   Mechanism (traced): Found/Missed buttons signal the active tab only
   via border/text colour classes; no pressed state was exposed
   (`grep aria-pressed` count 0 pre-fix). Fix: `aria-pressed={historyTab===…}`
   on both buttons (lines 461–462). Pinned by 1 new test.

P4-4. **Accessibility: slate-400 text failed WCAG AA contrast — in an app
   built for low-vision users.** Evidence (computed from palette hex,
   pre-fix): `text-slate-400` (#94a3b8) on white = **2.56:1**, below AA
   for normal text (4.5:1) and even for large text (3:1). It carried real
   text at 11 sites: the three inactive bottom-nav labels (12 px),
   inactive history-tab labels, both empty-history messages, and the
   "Not listed" / "Ingredient list not public yet." / "No description."
   placeholders. Fix: those 11 sites now use `text-slate-500` (#64748b =
   **4.76:1** on white, 4.55:1 on slate-50 — AA pass for normal text).
   The one remaining `text-slate-400` is the decorative chevron icon on
   history rows (467→472), whose row already carries its name/query as
   text; icons that are decoration are not text and were left alone.
   Pinned by 1 new test (exactly one slate-400 remains, on the chevron).

P4-5. **Accessibility: the loading spinner spun with no reduced-motion
   guard.** Evidence: `grep prefers-reduced-motion` count 0 pre-fix; the
   `fa-spin` loader (initial loader line 32, loading view) rotates
   continuously for the whole search — which on a waterfall miss can last
   tens of seconds (see found-not-fixed). Fix: one CSS rule in the
   existing `<style>` block — `@media (prefers-reduced-motion: reduce)
   { .fa-spin { animation: none; } }` (line 31). The page `<style>` sits
   after the Font Awesome `<link>`, so at equal specificity this wins
   when the media matches; users without the preference see no change.
   Pinned by 1 new test.

### Reviewed in pass 4, intentionally unchanged (restated)

- **Handler inventory, no other unreachable controls found.** All 18
  `onClick` sites traced: every control except the header `<h1>` title
  (next bullet) and the two history rows is a native `<button>` (Scan,
  Find Details, Back ×3, Clear History, text-size ×2, Home ×3, Scan Next
  Item, nav ×3, tabs ×2) or the search `<input>` — all keyboard-operable,
  with the pass-1 focus-visible CSS covering `button`/`a`/`[role=button]`.
  The two history-row `<div role="button">` rows already carry tabIndex +
  Enter/Space from pass 1. No new unreachable control was found beyond
  P4-2/P4-3's missing state exposure.
- **Header `<h1 onClick>` title click: still not keyboard-focusable —
  pass-1 decision restated, not redone.** Its function (`resetApp`) is
  reachable by keyboard at all times via the adjacent labelled Home
  button (line 418 post-edit), and on the product view via the text Home
  button. The function is reachable; the duplicate title affordance is
  not, and adding a second adjacent tab stop was pass 1's stated reason
  to leave it. Nothing in pass 4 changes that balance.
- **Passes 1–3 restatements stand** (not re-litigated, per instructions):
  no XSS sink; leading zeros preserved via `type="text"`; −6/+6 clamp to
  16–54 px matches the README; `currentSearchId` stale-result guard and
  the S2 scanner races work as pinned; `safeBack` 100 ms race, unbounded
  history growth, and unverified API semantics unchanged. README needed
  no pass-4 edit (no behaviour it describes changed).

### Found, not fixed (mechanism stated)

- **Sequential waterfall latency; no abort on navigate-away (restated,
  arithmetic updated).** A barcode miss now tries up to 9 sequential
  fetches (2 food + up to 4 beauty/products + up to 3 FDA) × 8 s timeout
  ≈ **72 s worst case** under the spinner (pass 1 quoted ~87 s including
  the 15 s proxy step deleted in pass 3 T2), and navigating home discards
  results via `searchId` while the fetches keep running (each
  `fetchWithTimeout` owns a private `AbortController`). Parallelising
  the fallback steps would cut miss latency but changes winner semantics
  when two databases both hit (sequential order is the priority) and
  fires requests the sequential path skips after an early hit; verifying
  either needs browser timing. P4-1 hides only connection setup. Not
  restructured blind.
- **CDN load weight dominates first paint (restated with fresh
  measurements).** `curl` sizes today: Babel standalone 2,844,761 bytes
  (transpiled in-browser on every load), Tailwind Play CDN 407,279,
  Html5Qrcode 375,364, ReactDOM 131,882, Font Awesome CSS 102,025, React
  10,737 as measured — ~3.87 MB total, all parser-blocking in `<head>`
  (the inline spinner itself cannot paint until they download). The real
  fix is a build step (precompiled JSX, compiled CSS, bundled/subset
  icons), which is a redesign and out of scope for every pass so far.
  Adding `defer` was not attempted: script order versus Babel's
  DOMContentLoaded transform and Tailwind's early DOM observation cannot
  be verified without a browser, and a wrong guess blanks the app.
- **Focus drops to `<body>` on view swaps; the product view has no
  announcement.** When Home unmounts for the scanner/product views, the
  focused button disappears and keyboard focus resets to the top; the
  product view (unlike loading `role="status"` and error `role="alert"`,
  pass-2 S6) is silent. The product remains browseable by headings, so
  nothing is unreachable, but a proper fix (focus management and/or a
  live region that exists before insertion) needs a browser plus
  assistive-technology verification. Not changed blind.
- **`safeBack` 100 ms race; unbounded history (restated).** Pass-4
  performance footnote only: with no cap, every search re-stringifies the
  whole history into `localStorage` and the history view renders every
  row — cost grows linearly with use. A cap/dedup choice changes the
  `Found (n)` counts and remains a product decision (passes 1–3).
- **Scanner decode rate (fps 10) is a CPU/battery cost; library-injected
  `#reader` buttons unverified.** Both need a real camera/browser to
  measure or even see; neither was guessed at.

### Tests (pass 4)

`tests/fixes.test.js` extended from 40 to **45 tests** (5 new: P4-1,
P4-2, P4-3, P4-4, P4-5; no pass-1–3 test needed changing — the pass-2
bottom-nav pin still passes because the class comparisons it checks are
untouched). Exact results on this machine (Node v24.21.0):

- Command: `cd Universal-Magnifier-App && node --test tests/fixes.test.js`
- Result: **tests 45, pass 45, fail 0**, exit code 0 (run cleanly, no
  pipe, so the exit code is the suite's own). Pre-edit baseline this
  pass: 40/40, exit 0.
- Clean-copy proof: fresh copy to `/tmp/pass4-check`, same command →
  **45/45, exit 0**; the copy also served `index.html` HTTP 200
  (39,024 bytes, preconnects present) via an in-process
  `python3 -m http.server` equivalent, stopped after.
- No build command exists (single-file CDN app); none was faked.
- HTML sanity: Python `html.parser` fed the full file without error;
  doctype present; 7 `<script>` opens and 7 closes; `ReactDOM.createRoot`
  intact; CRLF line endings preserved throughout (567 CRLF, 0 LF-only;
  +5 lines = 4 preconnects + 1 CSS rule).
- Secret scan over `index.html` + `README.md`: no matches (empty list).

### Unverified (pass 4, plainly)

- Preconnect socket reuse for the CORS-mode API fetches, and any actual
  millisecond saving in a real browser: **not verified** — setup times
  were measured with `curl`, reuse was not observed in a browser.
- `aria-current` / `aria-pressed` announcements and the reduced-motion
  stop: **not verified** with assistive technology or a browser; pinned
  by markup/CSS tests only. Contrast ratios are computed from palette
  hex values, not sampled from rendered pixels.
- Everything passes 1–3 listed remains unverified: real camera scanning,
  live API responses, browser back-button/`safeBack` timing, Tailwind
  runtime class generation, and browser JSX compilation after the edits.
  The app was not executed in a browser in any pass, pass 4 included.
