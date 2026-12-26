// What the 2.1 quality pass fixed and added, pinned down: the phone results
// sheet, the plate and the panels agreeing, the wake lock, Undo after a
// removal, renaming, sharing a list by link, tabs that converge, a browser
// that won't save, the service worker and the security headers.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { ROOT, serve, launch, open, saved, scriptRandom, table } = require('./helpers');

const N12 = ['Ada', 'Ben', 'Cleo', 'Dmitri', 'Esme', 'Farouk', 'Gwen', 'Hiro', 'Ines', 'Jonas', 'Kaia', 'Luca'];
const DRAFT = table(N12.slice(5), N12.slice(0, 5), { winnerSlots: 3 });

let browser, site;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser.close(); site.server.close(); });

async function done(p, allow = []) {
  const errors = p.errors.filter(e => !allow.some(a => e.includes(a)));
  assert.deepEqual(errors, [], 'console errors');
  await p.context().close();
}
async function land(p) {
  for (let i = 0; i < 80 && !(await p.evaluate(() => phase === 'landed')); i++) await p.clock.runFor(250);
  assert.equal(await p.evaluate(() => phase), 'landed');
}

/* ── Bugs from the audit ─────────────────────────────────────── */

test('the results sheet spans a phone at any number of picks', async () => {
  for (const vp of ['m320', 'm375', 'm430']) {
    for (const n of [12, 30]) {
      const all = Array.from({ length: n }, (_, i) => 'Player ' + (i + 1));
      const p = await open(browser, site.url, { viewport: vp, state: table(all.slice(-2), all.slice(0, -2), { winnerSlots: 3 }) });
      await scriptRandom(p);
      await p.evaluate(() => spin());
      await p.clock.runFor(30000);
      const r = await p.evaluate(() => { const b = splashOverlay.getBoundingClientRect(); return { open: splashOverlay.open, l: b.left, w: b.width, vw: innerWidth }; });
      assert.ok(r.open, `${vp}/${n}: open`);
      assert.ok(Math.abs(r.l) < 1 && Math.abs(r.w - r.vw) < 1, `${vp}/${n}: sheet at ${r.l}+${r.w} of ${r.vw}`);
      await done(p);
    }
  }
});

test('while a losing pick is on the plate, the board says Loser and the dock shows it as the latest', async () => {
  const p = await open(browser, site.url, { viewport: 'm375', state: DRAFT });
  await scriptRandom(p);
  await p.evaluate(() => spin());
  await land(p);
  const got = await p.evaluate(() => ({
    landed: landed.name,
    tag: draftGrid.querySelector('.pick.next .pick-tag').textContent,
    latestChip: dockStrip.querySelector('.chip.latest span').textContent,
    chips: [...dockStrip.querySelectorAll('.chip:not(.ghost) span')].map(s => s.textContent),
  }));
  assert.equal(got.tag, 'Loser');
  assert.equal(got.latestChip, got.landed);
  assert.equal(got.chips[got.chips.length - 1], got.landed, 'the newest chip is the pick on the plate');
  await done(p);
});

test('autospin takes the wake lock back when the page comes back into view', async () => {
  const p = await open(browser, site.url, { viewport: 'm375', state: table(N12) });
  await p.evaluate(() => {
    window.__locks = 0; window.__vis = 'visible';
    Object.defineProperty(document, 'visibilityState', { get: () => window.__vis, configurable: true });
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: () => {
      window.__locks++;
      const l = new EventTarget();
      l.release = () => { l.dispatchEvent(new Event('release')); return Promise.resolve(); };
      window.__lock = l;
      return Promise.resolve(l);
    } } });
  });
  await p.evaluate(() => setAutoSpin(true));
  await p.clock.runFor(50);
  assert.equal(await p.evaluate(() => window.__locks), 1);
  // Hidden: the browser drops the lock. Visible again: it is asked for again.
  await p.evaluate(() => { window.__vis = 'hidden'; window.__lock.release(); document.dispatchEvent(new Event('visibilitychange')); });
  await p.evaluate(() => { window.__vis = 'visible'; document.dispatchEvent(new Event('visibilitychange')); });
  await p.clock.runFor(50);
  assert.equal(await p.evaluate(() => window.__locks), 2);
  await p.evaluate(() => setAutoSpin(false));
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await p.clock.runFor(50);
  assert.equal(await p.evaluate(() => window.__locks), 2, 'not while autospin is off');
  await done(p);
});

test('a finished draft: tapping the wheel brings the results back', async () => {
  const p = await open(browser, site.url, { viewport: 'm375', state: table([], N12, { winnerSlots: 3 }), clock: false });
  await p.click('#wheelEmpty');
  assert.equal(await p.evaluate(() => splashOverlay.open), true);
  assert.equal(await p.evaluate(() => splashList.children.length), 12);
  await done(p);
});

test('a wheel ripped off its hub stays inside the part of the page on screen, after a pinch-zoom too', async () => {
  const p = await open(browser, site.url, { viewport: 'm375', state: table(N12), clock: false });
  const edges = await p.evaluate(() => {
    const fit = () => {
      popOff.rect = { left: 100, top: 200, width: 100, height: 100 }; popOff.sx = popOff.sy = 1;
      const b = popBounds(), cx = 150, cy = 250;
      return { left: cx + b.left - b.halfW, right: cx + b.right + b.halfW, floor: cy + b.floor + b.halfH };
    };
    const plain = fit();
    // Zoomed in on the middle of the page: 200x300 of it on screen, from (50, 80).
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: { offsetLeft: 50, offsetTop: 80, width: 200, height: 300 } });
    return { plain, zoomed: fit(), w: innerWidth, h: innerHeight };
  });
  assert.deepEqual(edges.plain, { left: 12, right: edges.w - 12, floor: edges.h - 12 });
  assert.deepEqual(edges.zoomed, { left: 62, right: 238, floor: 368 });
  await done(p);
});

/* ── Players: Undo after removing, and renaming ──────────────── */

test('removing a name can be undone from the toast: same place, same colour', async () => {
  const p = await open(browser, site.url, { state: table(['Ada', 'Ben', 'Cleo']), clock: false });
  const colour = await p.evaluate(() => colorOf('Ben'));
  await p.click('#nameList .remove-btn >> nth=1');
  assert.deepEqual(await p.evaluate(() => names.slice()), ['Ada', 'Cleo']);
  assert.match(await p.evaluate(() => toastText.textContent), /Removed Ben/);
  await p.click('#toastUndo');
  assert.deepEqual(await p.evaluate(() => names.slice()), ['Ada', 'Ben', 'Cleo']);
  assert.equal(await p.evaluate(() => colorOf('Ben')), colour);
  assert.deepEqual((await saved(p)).names, ['Ada', 'Ben', 'Cleo']);
  await done(p);
});

test('rename: click a name, type, Enter — the colour, the wheel and the save follow', async () => {
  const p = await open(browser, site.url, { state: table(['Ada', 'Ben', 'Cleo']), clock: false });
  const colour = await p.evaluate(() => colorOf('Ben'));
  await p.click('#nameList .name-text >> nth=1');
  assert.equal(await p.evaluate(() => document.activeElement.className), 'name-edit');
  await p.keyboard.type('Benedikt');
  await p.keyboard.press('Enter');
  assert.deepEqual(await p.evaluate(() => names.slice()), ['Ada', 'Benedikt', 'Cleo']);
  assert.equal(await p.evaluate(() => colorOf('Benedikt')), colour);
  assert.deepEqual((await saved(p)).names, ['Ada', 'Benedikt', 'Cleo']);
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Rename Benedikt', 'focus back on the row');
  assert.match(await p.evaluate(() => canvas.getAttribute('aria-label')), /Benedikt/);
  await done(p);
});

test('rename from the keyboard: F2 opens, Esc drops the change, a duplicate keeps the box open', async () => {
  const p = await open(browser, site.url, { state: table(['Ada', 'Ben', 'Cleo']), clock: false });
  await p.focus('#nameList .name-text');
  await p.keyboard.press('ArrowDown');
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Rename Ben');
  await p.keyboard.press('ArrowRight');
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Remove Ben');
  await p.keyboard.press('ArrowLeft');
  await p.keyboard.press('F2');
  await p.keyboard.type('Zed');
  await p.keyboard.press('Escape');
  assert.deepEqual(await p.evaluate(() => names.slice()), ['Ada', 'Ben', 'Cleo'], 'Esc keeps the old name');
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Rename Ben');
  await p.keyboard.press('F2');
  await p.keyboard.type('cleo');
  await p.keyboard.press('Enter');
  assert.equal(await p.evaluate(() => document.activeElement.className), 'name-edit', 'still editing');
  assert.equal(await p.evaluate(() => document.activeElement.getAttribute('aria-invalid')), 'true');
  assert.match(await p.evaluate(() => starterHint.textContent), /already in the draw/);
  await p.keyboard.type('Cleon');
  await p.keyboard.press('Enter');
  assert.deepEqual(await p.evaluate(() => names.slice()), ['Ada', 'Cleon', 'Cleo']);
  // The list is still one Tab stop.
  assert.equal(await p.evaluate(() => [...nameListEl.querySelectorAll('button')].filter(b => b.tabIndex === 0).length), 1);
  await done(p);
});

test('rename waits for the wheel: refused mid-spin, and a spin starting keeps an edit in progress', async () => {
  const p = await open(browser, site.url, { state: table(['Ada', 'Ben', 'Cleo']) });
  await scriptRandom(p);
  await p.evaluate(() => startRename(0));
  await p.keyboard.type('Adele');
  await p.evaluate(() => spin());          // the spin takes the keyboard away first
  assert.deepEqual(await p.evaluate(() => names.slice()), ['Adele', 'Ben', 'Cleo']);
  await p.evaluate(() => startRename(1));
  assert.equal(await p.evaluate(() => !!nameListEl.querySelector('.name-edit')), false, 'no editing mid-spin');
  assert.match(await p.evaluate(() => starterHint.textContent), /when the wheel stops/);
  await p.clock.runFor(20000);
  await done(p);
});

/* ── Sharing a list ──────────────────────────────────────────── */

test('Share list makes a link that opens the same names and winner slots on a fresh wheel', async () => {
  const names = ['Ada Lovelace', 'Þór', 'Zoë 🎉', 'A+B & C'];
  let p = await open(browser, site.url, { state: table(names.slice(2), names.slice(0, 2), { winnerSlots: 2 }), clock: false });
  await p.click('#shareBtn');
  assert.equal(await p.evaluate(() => shareDialog.open), true);
  const link = await p.evaluate(() => shareLinkEl.value);
  assert.match(link, /#names=/);
  assert.match(await p.evaluate(() => shareCount.textContent), /4 names/);
  await done(p);

  p = await open(browser, site.url, { state: null, clock: false });
  await p.route('**/_vercel/insights/script.js', r => r.fulfill({ contentType: 'text/javascript', body: 'window.__vaHref = location.href;' }));
  await p.goto('about:blank');             // a fresh load, as from a chat app, not a same-page hash change
  await p.goto(link.replace(/^https?:\/\/[^/]+\//, site.url));
  await p.waitForFunction(() => window.__vaHref !== undefined);
  assert.doesNotMatch(await p.evaluate(() => window.__vaHref), /#|names=/, 'the analytics script never sees the names');
  assert.equal(await p.evaluate(() => location.hash), '');
  assert.deepEqual(await p.evaluate(() => names.slice().sort()), names.slice().sort());
  assert.equal(await p.evaluate(() => winnerSlots), 2);
  assert.equal(await p.evaluate(() => draftOrder.length), 0);
  assert.match(await p.evaluate(() => toastText.textContent), /Opened a shared list: 4 names/);
  await p.reload();
  assert.equal(await p.evaluate(() => incomingDialog.open), false, 'a reload does not open it again');
  await done(p);
});

test('a shared link never replaces a table in progress without asking: Keep changes nothing, Open can be undone', async () => {
  const p = await open(browser, site.url, { state: DRAFT, clock: false });
  const before = JSON.stringify(await saved(p));
  await p.goto(site.url + '#names=Zed,Yara,Xavier');
  assert.equal(await p.evaluate(() => incomingDialog.open), true);
  assert.match(await p.evaluate(() => $('incomingDesc').textContent), /3 names.*replaces your table — 12 names, 5 picks made/);
  await p.click('#incomingKeep');
  assert.equal(JSON.stringify(await saved(p)), before, 'Keep my table: nothing changed');

  await p.goto(site.url + '#names=Zed,Yara,Xavier');
  await p.click('#incomingOpen');
  assert.deepEqual(await p.evaluate(() => names.slice()), ['Zed', 'Yara', 'Xavier']);
  assert.equal(await p.evaluate(() => draftOrder.length), 0);
  await p.click('#toastUndo');
  const back = await saved(p), was = JSON.parse(before);
  assert.deepEqual(back.draftOrder.map(d => d.name), was.draftOrder.map(d => d.name), 'Undo puts the draft back');
  assert.deepEqual(back.names, was.names);
  assert.equal(back.winnerSlots, 3);
  await done(p);
});

test('a dialog closed and opened again in one go keeps its new offer and its focus', async () => {
  // A dialog's close event arrives a task later. Found on Linux, where a
  // second link's hashchange beat it: the late event wiped the new offer.
  const p = await open(browser, site.url, { state: DRAFT, clock: false });
  await p.evaluate(() => {
    offerShared({ names: ['Ann', 'Bo'], slots: 1 });
    closeDialog(incomingDialog);
    offerShared({ names: ['Zed', 'Yara'], slots: 2 });
  });
  await p.waitForTimeout(100);              // the late close event has come and gone
  assert.equal(await p.evaluate(() => incomingDialog.open), true);
  assert.equal(await p.evaluate(() => incomingDialog.contains(document.activeElement)), true, 'focus stays in the dialog');
  await p.click('#incomingOpen');
  assert.deepEqual(await p.evaluate(() => names.slice()), ['Zed', 'Yara']);
  assert.equal(await p.evaluate(() => winnerSlots), 2);
  await done(p);
});

test('a long shared list on a small phone: the names scroll, the two buttons stay in view', async () => {
  const long = Array.from({ length: 40 }, (_, i) => `${i} Bartholomew Featherstonehaugh`.slice(0, 30));
  const p = await open(browser, site.url, { viewport: 'm320', state: table(['Ada', 'Ben']), clock: false });
  await p.goto(site.url + '#names=' + long.map(encodeURIComponent).join(','));
  await p.waitForTimeout(400);             // the sheet slides up on real time
  const r = await p.evaluate(() => {
    const ul = $('incomingNames'), b = $('incomingKeep').getBoundingClientRect();
    return { open: incomingDialog.open, bottom: b.bottom, vh: innerHeight, scrolls: ul.scrollHeight > ul.clientHeight, focusable: ul.tabIndex === 0,
             shown: ul.children.length, more: ul.lastElementChild.textContent };
  });
  assert.ok(r.open);
  assert.ok(r.bottom <= r.vh, `Keep my table at ${r.bottom} of ${r.vh}`);
  assert.ok(r.scrolls && r.focusable, 'the list scrolls, and can be scrolled from the keyboard');
  assert.equal(r.shown, 13);
  assert.equal(r.more, 'and 28 more');
  await done(p);
});

test('a table bigger than a link can carry shares its first 500 names and says so', async () => {
  const many = Array.from({ length: 520 }, (_, i) => 'P' + i);
  const p = await open(browser, site.url, { state: table(many), clock: false });
  await p.evaluate(() => openShare(shareBtn));
  assert.equal(await p.evaluate(() => shareCount.textContent), 'first 500 of 520 names');
  assert.equal(await p.evaluate(() => parseShareFragment(new URL(shareLinkEl.value).hash).names.length), 500);
  await done(p);
});

test('a link to the list already on the table, or a malformed one, changes nothing', async () => {
  const p = await open(browser, site.url, { state: table(['Ada', 'Ben']), clock: false });
  await p.goto(site.url + '#names=ben,ADA');
  assert.equal(await p.evaluate(() => incomingDialog.open), false);
  assert.match(await p.evaluate(() => toastText.textContent), /already on your table/);
  for (const bad of ['#names=', '#names=%2C%2C', '#faq', '#names=%E0%A4%A']) {
    await p.goto(site.url + bad);
    assert.deepEqual(await p.evaluate(() => names.slice()), ['Ada', 'Ben'], bad);
  }
  await done(p);
});

/* ── Persistence: tabs converge, a refused save is said ──────── */

test('two tabs on one table: a change in one appears in the other, and a spin in progress is left alone', async () => {
  const a = await open(browser, site.url, { state: table(['Ada', 'Ben', 'Cleo']), clock: false });
  const b = await a.context().newPage();
  b.errors = [];
  b.on('pageerror', e => b.errors.push(String(e)));
  await b.goto(site.url);
  await a.fill('#nameInput', 'Dmitri');
  await a.press('#nameInput', 'Enter');
  await b.waitForFunction(() => names.includes('Dmitri'));
  assert.match(await b.evaluate(() => toastText.textContent), /another tab/);
  assert.match(await b.evaluate(() => playerCount.textContent), /4/);

  // B spins; A removes a name meanwhile. B finishes its spin on its own table.
  await b.evaluate(() => { Math.random = () => 0.5; windBackEnabled = goblinEnabled = powerUpsEnabled = false; spin(); });
  const spinning = await b.evaluate(() => names.slice());
  await a.click('#nameList .remove-btn >> nth=0');
  await b.waitForTimeout(300);
  assert.deepEqual(await b.evaluate(() => names.slice()), spinning, 'mid-spin, B keeps its wheel');
  // B's spin ends and is saved; A takes up the table B saved. The two tabs
  // agree again (the last change wins, and A is told its table changed).
  await b.waitForFunction(() => !isSpinning && !isBusy && draftOrder.length === 1, null, { timeout: 30000 });
  const agreed = await b.evaluate(() => JSON.stringify({ names, picks: draftOrder.map(p => p.name) }));
  await a.waitForFunction(t => JSON.stringify({ names, picks: draftOrder.map(p => p.name) }) === t, agreed, { timeout: 5000 });
  assert.match(await a.evaluate(() => toastText.textContent), /another tab/);
  assert.deepEqual(b.errors, []);
  await a.context().close();
});

test('a browser that will not save says so once, instead of losing the table on reload', async () => {
  const p = await open(browser, site.url, { state: table(['Ada', 'Ben']), clock: false });
  await p.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
  await p.fill('#nameInput', 'Cleo');
  await p.press('#nameInput', 'Enter');
  assert.match(await p.evaluate(() => toastText.textContent), /isn't saving your table/);
  await p.evaluate(() => hideToast());
  await p.fill('#nameInput', 'Dmitri');
  await p.press('#nameInput', 'Enter');
  assert.equal(await p.evaluate(() => toast.classList.contains('show') && /isn't saving/.test(toastText.textContent)), false, 'only once');
  assert.deepEqual(await p.evaluate(() => names.slice()), ['Ada', 'Ben', 'Cleo', 'Dmitri'], 'the table itself carries on');
  await done(p);
});

/* ── Offline, install, headers ───────────────────────────────── */

test('the service worker: after one visit, an offline reload opens the saved table', async () => {
  const p = await open(browser, site.url, { state: table(['Ada', 'Ben', 'Cleo']), clock: false, serviceWorkers: 'allow' });
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload();                         // now controlled
  assert.equal(await p.evaluate(() => !!navigator.serviceWorker.controller), true);
  await p.context().setOffline(true);
  await p.reload();
  assert.deepEqual(await p.evaluate(() => names.slice()), ['Ada', 'Ben', 'Cleo']);
  assert.equal(await p.evaluate(() => document.fonts.check('16px "Oswald Variable"')), true, 'the fonts came from the cache');
  await p.context().setOffline(false);
  await done(p, ['ERR_INTERNET_DISCONNECTED']);   // the analytics script, which is never cached
});

test('the service worker never serves an old file when the network has a new one', async () => {
  // A private copy of the site, so a file can change between two loads.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spinpage-'));
  fs.cpSync(ROOT, dir, { recursive: true, filter: src => !/[\\/](tests|\.git|docs|\.claude)([\\/]|$)/.test(src.slice(ROOT.length)) });
  const copy = await serve(dir);
  const p = await open(browser, copy.url, { state: table(['Ada', 'Ben']), clock: false, serviceWorkers: 'allow' });
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload();
  assert.equal(await p.evaluate(() => !!navigator.serviceWorker.controller), true);
  const file = path.join(dir, 'index.html');
  fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace('<title>', '<title>Fresh — '));
  await p.reload();
  assert.match(await p.title(), /^Fresh — /);
  await done(p);
  copy.server.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test('every response carries the security headers, and the page runs under them without a violation', async () => {
  const p = await open(browser, site.url, { state: DRAFT, clock: false });
  const res = await p.goto(site.url);
  const h = res.headers();
  assert.match(h['content-security-policy'] || '', /script-src 'self' 'sha256-/);
  assert.equal(h['x-content-type-options'], 'nosniff');
  assert.ok(h['referrer-policy'] && h['permissions-policy']);
  const font = await p.evaluate(async () => (await fetch('fonts/oswald-latin-wght.woff2')).headers.get('cache-control'));
  assert.match(font, /immutable/);
  // A full spin and a settings round-trip under the policy.
  await p.evaluate(() => { Math.random = () => 0.5; windBackEnabled = goblinEnabled = powerUpsEnabled = false; });
  await p.click('#spinBtn');
  await p.waitForFunction(() => phase === 'landed', null, { timeout: 20000 });
  await p.evaluate(() => openDialog(settingsDialog));
  await done(p);
});

/* ── Sound ───────────────────────────────────────────────────── */

test('every sound is audible, never clips, and leaves the draw\'s random numbers alone', async () => {
  const p = await open(browser, site.url, { state: table(N12), clock: false });
  const src = fs.readFileSync(path.join(ROOT, 'js/audio.js'), 'utf8');
  const all = [...src.matchAll(/^function (play\w+)/gm)].map(m => m[1]);
  assert.ok(all.length > 25, 'sounds found: ' + all.length);
  const results = await p.evaluate(async all => {
    const args = {
      playPegs: [0, 0.5, 0, 16, pegRing(5)], playTick: [true, 0.01, 0], playLaunch: [1], playGoblinShove: ['release'],
      playFanfare: [2600], playReveal: [2600, true], playHoofbeat: [1], playFinishBell: [1], playPowerUpSound: ['hotseat'],
      playAddPop: [3], playReelStop: [0], playSevenHold: [2], playSlotTease: [1], playJackpot: [1],
    };
    let drawn = 0;
    const real = Math.random, out = [];
    Math.random = () => { drawn++; return real(); };
    for (const name of all) {
      audioCtx = new OfflineAudioContext(2, 44100 * 3, 44100);
      desk = null; noiseBuffer = null; rush = null; pegSync = null;
      for (const k in baked) delete baked[k];
      window[name](...(args[name] || []));
      const buf = await audioCtx.startRendering();
      let peak = 0;
      for (let ch = 0; ch < 2; ch++) for (const v of buf.getChannelData(ch)) peak = Number.isFinite(v) ? Math.max(peak, Math.abs(v)) : NaN;
      out.push([name, peak]);
    }
    Math.random = real; audioCtx = null;
    return { out, drawn };
  }, all).catch(e => { throw new Error('rendering failed: ' + e.message); });
  for (const [name, peak] of results.out) assert.ok(peak > 0.02 && peak < 0.97, `${name} peaks at ${peak}`);
  assert.equal(results.drawn, 0, 'Math.random calls');
  await done(p);
});
