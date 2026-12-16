const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n');

function loadSingleLine(name) {
  const line = html.split('\n').find(l => l.includes(`const ${name} =`));
  assert.ok(line, `${name} not found in index.html`);
  (0, eval)(line.replace(`const ${name} =`, `globalThis.${name} =`));
  return globalThis[name];
}
const cleanFdaText = loadSingleLine('cleanFdaText');
const formatIngredients = loadSingleLine('formatIngredients');

const parseBlock = html.match(/const parseStoredHistory = [\s\S]*?\n        \};/);
assert.ok(parseBlock, 'parseStoredHistory not found in index.html');
(0, eval)(parseBlock[0].replace('const parseStoredHistory =', 'globalThis.parseStoredHistory ='));
const parseStoredHistory = globalThis.parseStoredHistory;

const fdaLine = html.split('\n').find(l => l.includes('const fdaPhrase ='));
assert.ok(fdaLine, 'fdaPhrase line not found in index.html');
(0, eval)(`globalThis.makeFdaPhrase = (cleanQuery) => { ${fdaLine.trim()} return fdaPhrase; }`);
const makeFdaPhrase = globalThis.makeFdaPhrase;

test('viewport does not block pinch zoom', () => {
  assert.ok(!html.includes('user-scalable'), 'user-scalable must not restrict zoom');
  assert.ok(!html.includes('maximum-scale'), 'maximum-scale must not restrict zoom');
});

test('noscript fallback is present', () => {
  assert.ok(html.includes('<noscript>'), 'noscript message missing');
  assert.ok(html.includes('enable JavaScript'), 'noscript text missing');
});

test('cleanFdaText strips plural ACTIVE INGREDIENTS heading', () => {
  assert.equal(cleanFdaText(['ACTIVE INGREDIENTS: Oxygen']), 'Oxygen');
  assert.equal(cleanFdaText(['ACTIVE INGREDIENTS IN EACH TABLET: Oxygen']), 'IN EACH TABLET: Oxygen');
});

test('cleanFdaText strips singular and other FDA headings', () => {
  assert.equal(cleanFdaText(['ACTIVE INGREDIENT: Oxygen']), 'Oxygen');
  assert.equal(cleanFdaText(['INACTIVE INGREDIENTS: Water']), 'Water');
  assert.equal(cleanFdaText(['WARNINGS: Keep out of reach']), 'Keep out of reach');
  assert.equal(cleanFdaText(['PURPOSE: Pain reliever']), 'Pain reliever');
});

test('cleanFdaText returns null for missing or non-string input', () => {
  assert.equal(cleanFdaText(null), null);
  assert.equal(cleanFdaText(undefined), null);
  assert.equal(cleanFdaText([]), null);
  assert.equal(cleanFdaText([42]), null);
});

test('allergen labels replace every hyphen, not just the first', () => {
  assert.ok(html.includes(".replace(/-/g,' ')"), 'global hyphen replace missing');
  assert.ok(html.includes(".replace(/^en:/,'')"), 'anchored en: strip missing');
});

test('parseStoredHistory accepts a valid stored history', () => {
  const raw = '{"success":[{"query":"0049","name":"Cola","type":"food","date":"2026-01-01"}],"failed":[]}';
  const parsed = parseStoredHistory(raw);
  assert.equal(parsed.success.length, 1);
  assert.equal(parsed.success[0].name, 'Cola');
  assert.deepEqual(parsed.failed, []);
});

test('parseStoredHistory falls back to empty on garbage', () => {
  assert.deepEqual(parseStoredHistory(null), { success: [], failed: [] });
  assert.deepEqual(parseStoredHistory('not json'), { success: [], failed: [] });
  assert.deepEqual(parseStoredHistory('"just a string"'), { success: [], failed: [] });
});

test('parseStoredHistory falls back per-list on wrong shapes', () => {
  assert.deepEqual(parseStoredHistory('{"success":null,"failed":"x"}'), { success: [], failed: [] });
  assert.deepEqual(parseStoredHistory('{"foo":1}'), { success: [], failed: [] });
});

test('parseStoredHistory drops entries without a string query', () => {
  const raw = '{"success":[null,42,{"name":"NoQuery"},{"query":"123"}],"failed":[{"query":"999"}]}';
  const parsed = parseStoredHistory(raw);
  assert.deepEqual(parsed.success.map(i => i.query), ['123']);
  assert.deepEqual(parsed.failed.map(i => i.query), ['999']);
});

test('history persistence write is guarded', () => {
  assert.ok(html.includes('try { localStorage.setItem('), 'setItem must be inside try/catch');
});

test('scanner reports an error when the scanner library failed to load', () => {
  assert.ok(html.includes('Barcode scanner failed to load'), 'missing-library error missing');
  assert.ok(html.includes('else if (scanning)'), 'missing-library branch missing');
});

test('scanner handles a decoded barcode only once', () => {
  assert.ok(html.includes('if (cancelled || scanHandled || !html5QrCode.isScanning) return;'), 'double-decode guard missing');
});

test('late camera-start failure does not hijack navigation after leaving scanner', () => {
  assert.ok(html.includes('if (cancelled) return;'), 'cancelled guard on start failure missing');
});

test('FDA name phrase escapes quotes and backslashes', () => {
  assert.equal(makeFdaPhrase('Tylenol'), 'Tylenol');
  assert.equal(makeFdaPhrase('Say "hi"'), 'Say \\"hi\\"');
  assert.equal(makeFdaPhrase('a\\b'), 'a\\\\b');
});

test('FDA name search URL-encodes the search parameter', () => {
  assert.ok(html.includes('encodeURIComponent(`openfda.brand_name:'), 'encoded FDA name search missing');
});

test('FDA barcode queries skip the empty all-zero variant', () => {
  assert.ok(html.includes('[cleanQuery, upcQuery, fdaQuery].filter(Boolean)'), 'empty FDA query filter missing');
});

test('icon-only header buttons have accessible names', () => {
  assert.ok(html.includes('aria-label="Decrease text size"'));
  assert.ok(html.includes('aria-label="Increase text size"'));
  assert.ok(html.includes('aria-label="Home"'));
});

test('search input has an accessible name', () => {
  assert.ok(html.includes('aria-label="Barcode or product name"'));
});

test('whitespace-only search input keeps the submit button disabled', () => {
  assert.ok(html.includes('disabled={!searchInput.trim()}'));
});

test('history rows are keyboard operable', () => {
  const rows = html.match(/<div key=\{i\} role="button" tabIndex=\{0\}/g) || [];
  assert.equal(rows.length, 2);
  assert.ok(html.includes('[role="button"]:focus-visible'), 'focus style for history rows missing');
});

test('product images carry an alt attribute', () => {
  const imgs = html.match(/<img[^>]*alt=""/g) || [];
  assert.equal(imgs.length, 2);
});

test('formatIngredients keeps parenthesised groups together (regression pin)', () => {
  assert.deepEqual(
    formatIngredients('Sugar, Water (contains: milk, soy), Salt'),
    ['Sugar', 'Water (contains: milk, soy)', 'Salt']
  );
  assert.deepEqual(formatIngredients('_Sugar_, _Water_'), ['Sugar', 'Water']);
});

test('parseStoredHistory sanitizes non-string name and error fields', () => {
  const raw = '{"success":[{"query":"123","name":{"x":1}},{"query":"456","name":42}],"failed":[{"query":"9","error":{"y":2}}]}';
  const parsed = parseStoredHistory(raw);
  assert.equal(parsed.success[0].name, '123');
  assert.equal(typeof parsed.success[0].name, 'string');
  assert.equal(parsed.success[1].name, '456');
  assert.equal(parsed.failed[0].error, '');
  assert.equal(typeof parsed.failed[0].error, 'string');
});

test('parseStoredHistory drops blank-query entries', () => {
  const parsed = parseStoredHistory('{"success":[{"query":"  "},{"query":"123"}],"failed":[{"query":""}]}');
  assert.deepEqual(parsed.success.map(i => i.query), ['123']);
  assert.deepEqual(parsed.failed, []);
});

test('parseStoredHistory normalizes invalid dates and history rows guard the date render', () => {
  const parsed = parseStoredHistory('{"success":[{"query":"1","date":"bad"},{"query":"2","date":"2026-01-01"}],"failed":[]}');
  assert.equal(parsed.success[0].date, '');
  assert.equal(parsed.success[1].date, '2026-01-01');
  assert.ok(html.includes('Number.isNaN(Date.parse(item.date))'), 'date render guard missing');
});

test('scanner does not search after leaving during camera stop', () => {
  const hits = html.split('if (!cancelled) searchUniversal(decodedText)').length - 1;
  assert.equal(hits, 2);
});

test('scanner stops the camera when start resolves after leaving the scanner view', () => {
  assert.ok(html.includes('if (cancelled && html5QrCode.isScanning)'), 'stop-on-late-start guard missing');
});

test('duplicate EAN/UPC barcode variants are fetched only once', () => {
  assert.ok(html.includes('upcQuery !== eanQuery'), 'step-1 duplicate fetch guard missing');
  assert.ok(html.includes('[eanQuery, upcQuery].filter(Boolean).filter((v,i,a) => a.indexOf(v)===i)'), 'fallback dedup missing');
});

test('bottom nav highlight tracks hash state instead of reading location during render', () => {
  assert.ok(html.includes('const [currentHash, setCurrentHash]'), 'hash state missing');
  assert.ok(html.includes('setCurrentHash(hash);'), 'hash state sync missing');
  assert.ok(html.includes("${currentHash==='#scanner'"), 'nav does not use hash state');
  assert.ok(!html.includes('window.location.hash==='), 'nav still reads location.hash in render');
});

test('loading and error views are announced to assistive tech', () => {
  assert.ok(html.includes('role="status"'), 'loading live region missing');
  assert.ok(html.includes('role="alert"'), 'error live region missing');
});

test('load-failure watchdog is present and parses', () => {
  assert.ok(html.includes("indexOf('Loading Magnifier')"), 'watchdog loader check missing');
  const m = html.match(/setTimeout\(function \(\) \{[\s\S]*?\}, 10000\);/);
  assert.ok(m, 'watchdog timeout missing');
  assert.doesNotThrow(() => new Function(m[0]));
});

test('allergen labels drop empty entries instead of rendering stray commas', () => {
  assert.ok(html.includes(".filter(Boolean).join(', ')"), 'allergen empty-filter missing');
});

test('cleanFdaText handles a space before the heading colon', () => {
  assert.equal(cleanFdaText(['ACTIVE INGREDIENT : Oxygen']), 'Oxygen');
  assert.equal(cleanFdaText(['WARNINGS : Keep away']), 'Keep away');
});

// Pass 3 (targeted: buildability, README accuracy, camera/exported security).
const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');

test('camera-start failure does not push an error entry that loops Back into the scanner', () => {
  const hits = html.split("window.location.hash = 'error'").length - 1;
  assert.equal(hits, 1, 'only the search-error path may push the error hash');
  assert.ok(html.includes('setError(msg);'), 'camera error state missing');
  assert.ok(html.includes('Barcode scanner failed to load'), 'missing-library error missing');
});

test('camera permission message tells the user how to re-allow the camera', () => {
  assert.ok(html.includes('browser site settings'), 're-allow guidance missing');
});

test('dead UPCitemdb proxy step is removed', () => {
  assert.ok(!html.includes('corsproxy.io'), 'corsproxy reference remains');
  assert.ok(!html.includes('api.upcitemdb.com'), 'UPCitemdb reference remains');
});

test('pinned CDN assets carry SRI hashes', () => {
  const hashes = [
    'iw3OoTErCYJJB9mCa8LNS2hbsQ7M3C0EpIsO/H5+EGAkPGc6rk+V8i04oW/K5xq0',
    'tMH8h3BGESGckSAVGZ82T9n90ztNXxvdwvdM6UoR56cYcf+0iGXBliJ29D+wZ/x8',
    'bm7MnzvK++ykSwVJ2tynSE5TRdN+xL418osEVF2DE/L/gfWHj91J2Sphe582B1Bh',
    'sw98ksifz4z7bpf5bssQYm0RlqkUsNXcYh7KqhO3+SIrvf3+mf0kQRNxaCWcgzjG',
    'c9d8RFSL+u3exBOJ4Yp3HUJXS4znl9f+z66d1y54ig+ea249SpqR+w1wyvXz/lk+',
  ];
  for (const h of hashes) assert.ok(html.includes(`integrity="sha384-${h}"`), `missing SRI ${h}`);
  assert.equal(html.split('integrity="sha384-').length - 1, 5);
});

test('README documents how to run the app from a clean checkout', () => {
  assert.ok(readme.includes('python3 -m http.server'), 'local-serve instruction missing');
  assert.ok(readme.includes('localhost'), 'localhost guidance missing');
  assert.ok(readme.includes('internet connection is needed'), 'internet requirement missing');
});

test('README scopes manual name search to the databases it actually queries', () => {
  assert.ok(readme.includes('medicine or food brand name'), 'name-search scope missing');
});

// Pass 4 (performance and accessibility only).
test('API origins are preconnected so the waterfall does not pay cold setup per host', () => {
  const hosts = ['https://world.openfoodfacts.org', 'https://world.openbeautyfacts.org', 'https://world.openproductsfacts.org', 'https://api.fda.gov'];
  for (const h of hosts) assert.ok(html.includes(`<link rel="preconnect" href="${h}" crossorigin>`), `missing preconnect for ${h}`);
  assert.equal(html.split('rel="preconnect"').length - 1, 4);
});

test('bottom nav marks the current page for assistive tech, not colour alone', () => {
  assert.equal(html.split('aria-current={currentHash===').length - 1, 3);
  assert.ok(html.includes("aria-current={currentHash===''?'page':undefined}"));
  assert.ok(html.includes("aria-current={currentHash==='#scanner'?'page':undefined}"));
  assert.ok(html.includes("aria-current={currentHash==='#history'?'page':undefined}"));
});

test('history tabs expose their pressed state', () => {
  assert.ok(html.includes('aria-pressed={historyTab==="success"}'));
  assert.ok(html.includes('aria-pressed={historyTab==="failed"}'));
  assert.equal(html.split('aria-pressed=').length - 1, 2);
});

test('spinner honours prefers-reduced-motion', () => {
  assert.ok(html.includes('@media (prefers-reduced-motion: reduce) { .fa-spin { animation: none; } }'));
});

test('low-contrast slate-400 is used only for the decorative chevron, not text', () => {
  assert.equal(html.split('text-slate-400').length - 1, 1);
  assert.ok(html.includes('fa-chevron-right text-slate-400'));
});
