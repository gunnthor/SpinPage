// Static checks, no browser: the contract between the markup, the scripts,
// the stylesheet and the hosting config. Each of these would otherwise only
// fail at runtime, in the one place that uses it.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html');
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
const js = Object.fromEntries(scripts.map(f => [f, read(f)]));

test('every script the page loads exists and parses', () => {
  assert.ok(scripts.length >= 9, 'scripts found: ' + scripts.join(', '));
  for (const [f, src] of Object.entries(js)) {
    assert.doesNotThrow(() => new vm.Script(src, { filename: f }), f);
  }
  assert.doesNotThrow(() => new vm.Script(read('sw.js'), { filename: 'sw.js' }), 'sw.js');
});

test('no stray debugging left in the scripts', () => {
  for (const [f, src] of Object.entries({ ...js, 'sw.js': read('sw.js') })) {
    assert.doesNotMatch(src, /\bconsole\.(log|debug)\(|\bdebugger\b/, f);
  }
});

test('ids: none duplicated, and every id a script asks for exists', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  const dupes = ids.filter((id, i) => ids.indexOf(id) !== i);
  assert.deepEqual(dupes, [], 'duplicate ids');
  const have = new Set(ids);
  const missing = [];
  for (const [f, src] of Object.entries(js)) {
    for (const m of src.matchAll(/(?:\$|getElementById)\('([^']+)'\)/g)) {
      if (!have.has(m[1])) missing.push(`${f}: ${m[1]}`);
    }
    for (const m of src.matchAll(/querySelector(?:All)?\('#([\w-]+)/g)) {
      if (!have.has(m[1])) missing.push(`${f}: #${m[1]}`);
    }
  }
  // dom.js builds step ids from numbers
  for (const n of [1, 2, 3, 4]) if (!have.has('step' + n)) missing.push('step' + n);
  assert.deepEqual(missing, [], 'ids used by the scripts but not in index.html');
});

test('every reference in the markup resolves: ARIA, labels, lists, icons', () => {
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  const bad = [];
  for (const attr of ['aria-controls', 'aria-labelledby', 'aria-describedby', 'for', 'list']) {
    for (const m of html.matchAll(new RegExp(`\\s${attr}="([^"]+)"`, 'g'))) {
      for (const id of m[1].split(/\s+/)) if (!ids.has(id)) bad.push(`${attr}="${id}"`);
    }
  }
  for (const m of html.matchAll(/<use href="#([^"]+)"/g)) if (!ids.has(m[1])) bad.push('icon #' + m[1]);
  for (const [f, src] of Object.entries(js)) {
    for (const m of src.matchAll(/<use href="#([^"]+)"/g)) if (!ids.has(m[1])) bad.push(`${f}: icon #${m[1]}`);
    for (const m of src.matchAll(/'(aria-describedby|aria-labelledby)',\s*'([\w-]+)'/g)) if (!ids.has(m[2])) bad.push(`${f}: ${m[1]}=${m[2]}`);
  }
  assert.deepEqual(bad, []);
});

test('every file the page, the stylesheet and the manifest point at exists', () => {
  const css = read('css/spinpage.css');
  const refs = [
    ...[...html.matchAll(/\s(?:href|src)="\/?([^"#:][^"]*)"/g)].map(m => m[1]),
    ...[...css.matchAll(/url\(([^)]+)\)/g)].map(m => path.posix.join('css', m[1].replace(/["']/g, ''))),
  ].filter(r => !r.startsWith('_vercel/') && !/^https?:/.test(r));
  const manifest = JSON.parse(read('manifest.webmanifest'));
  manifest.icons.forEach(i => refs.push(i.src.replace(/^\//, '')));
  const missing = refs.filter(r => !fs.existsSync(path.join(root, r)));
  assert.deepEqual(missing, []);
});

test('the structured data, the manifest and the hosting config are valid JSON', () => {
  const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(() => JSON.parse(ld), 'JSON-LD');
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.start_url, '/');
  assert.ok(manifest.icons.some(i => i.sizes === '192x192') && manifest.icons.some(i => i.sizes === '512x512'), 'install needs 192 and 512 icons');
  assert.ok(manifest.icons.some(i => i.purpose === 'maskable'), 'a maskable icon');
  assert.doesNotThrow(() => JSON.parse(read('vercel.json')), 'vercel.json');
});

test('the Content-Security-Policy allows the page\'s one inline script, by hash, and nothing else inline', () => {
  const cfg = JSON.parse(read('vercel.json'));
  const all = cfg.headers.find(h => h.source === '/(.*)').headers;
  const csp = all.find(h => h.key === 'Content-Security-Policy').value;
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  assert.equal(inline.length, 1, 'one inline script (the analytics bootstrap)');
  assert.doesNotMatch(inline[0], /\n/, 'kept on one line, so line endings cannot change its hash');
  const hash = "'sha256-" + crypto.createHash('sha256').update(inline[0]).digest('base64') + "'";
  const scriptSrc = csp.split(';').map(s => s.trim()).find(s => s.startsWith('script-src'));
  assert.ok(scriptSrc.includes(hash), `script-src must carry ${hash}`);
  assert.doesNotMatch(scriptSrc, /unsafe-inline|unsafe-eval/);
  for (const k of ['X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy']) assert.ok(all.some(h => h.key === k), k);
  // The screen wake lock keeps a phone awake through autospin: never denied.
  assert.doesNotMatch(all.find(h => h.key === 'Permissions-Policy').value, /screen-wake-lock/);
  // Only the subset of Vercel's source syntax the test server understands.
  for (const h of cfg.headers) assert.match(h.source, /^\/[\w./-]*(\(\.\*\))?$/, h.source);
});

test('the service worker precaches exactly the files the page needs to start', () => {
  const sw = read('sw.js');
  const shell = JSON.parse(sw.match(/const SHELL = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"').replace(/,\s*\]/, ']'));
  const missing = shell.filter(f => f !== '/' && !fs.existsSync(path.join(root, f)));
  assert.deepEqual(missing, [], 'precached but missing');
  const needed = ['/', '/css/spinpage.css', ...scripts.map(s => '/' + s),
                  ...[...read('css/spinpage.css').matchAll(/url\(\.\.\/(fonts\/[^)]+)\)/g)].map(m => '/' + m[1])];
  const absent = needed.filter(f => !shell.includes(f));
  assert.deepEqual(absent, [], 'needed offline but not precached');
});

test('nothing private or dev-only is deployed', () => {
  const ignored = read('.vercelignore').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  for (const p of ['tests/', 'docs/', '.claude/', '.github/']) assert.ok(ignored.includes(p), `.vercelignore keeps ${p} off the site`);
});

test('CI runs in the Playwright image that matches the installed playwright-core', () => {
  const ci = read('.github/workflows/test.yml');
  const image = ci.match(/image: mcr\.microsoft\.com\/playwright:v([\d.]+)-/);
  assert.ok(image, 'the workflow names a Playwright image');
  const pinned = JSON.parse(read('tests/package.json')).devDependencies['playwright-core'];
  assert.equal(image[1], pinned, 'bump the image tag with playwright-core: its browser is the one the tests launch');
});
