// axe-core (WCAG 2.0/2.1 A and AA, plus its best-practice rules) on every
// screen a player meets, at a desktop and a phone size. Any violation fails.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { serve, launch, open, table, scriptRandom } = require('./helpers');

const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const N12 = ['Ada', 'Ben', 'Cleo', 'Dmitri', 'Esme', 'Farouk', 'Gwen', 'Hiro', 'Ines', 'Jonas', 'Kaia', 'Luca'];
const DRAFT = table(N12.slice(5), N12.slice(0, 5), { winnerSlots: 3, panicEnabled: true });

let browser, site;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser.close(); site.server.close(); });

async function audit(p, where) {
  // Injected through the DevTools protocol, like code typed in the console:
  // the page's own CSP (rightly) refuses inline scripts and eval.
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Runtime.evaluate', { expression: AXE });
  await cdp.detach();
  const found = await p.evaluate(async () => {
    const r = await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] });
    return r.violations.map(v => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`);
  });
  assert.deepEqual(found, [], where);
}

for (const vp of ['d1366', 'm375']) {
  test(`${vp}: the main screen, empty and mid-draft, and every dialog`, async () => {
    let p = await open(browser, site.url, { viewport: vp, state: null, clock: false });
    await audit(p, `${vp} empty`);
    await p.context().close();

    p = await open(browser, site.url, { viewport: vp, state: DRAFT, clock: false });
    await audit(p, `${vp} draft`);
    for (const dlg of ['settingsDialog', 'aboutDialog']) {
      await p.evaluate(id => openDialog(document.getElementById(id)), dlg);
      await p.waitForTimeout(300);
      await audit(p, `${vp} ${dlg}`);
      await p.evaluate(id => closeDialog(document.getElementById(id)), dlg);
    }
    await p.evaluate(() => openShare(shareBtn));
    await p.waitForTimeout(300);
    await audit(p, `${vp} share`);
    await p.evaluate(() => closeDialog(shareDialog));
    if (vp.startsWith('m')) {
      for (const panel of ['playersPanel', 'boardPanel']) {
        await p.evaluate(id => openPanel(document.getElementById(id)), panel);
        await p.waitForTimeout(400);
        await audit(p, `${vp} ${panel} sheet`);
        await p.evaluate(() => closeSheets());
      }
    }
    await p.context().close();
  });

  test(`${vp}: renaming, opening a shared list, the winner's plate and the results`, async () => {
    let p = await open(browser, site.url, { viewport: vp, state: DRAFT, clock: false });
    if (vp.startsWith('m')) { await p.evaluate(() => openPanel(playersPanel)); await p.waitForTimeout(400); }
    await p.evaluate(() => startRename(0));
    await audit(p, `${vp} renaming`);
    await p.goto(site.url + '#names=Zed,Yara,Xavier');
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => incomingDialog.open), true);
    await audit(p, `${vp} incoming`);
    await p.context().close();

    p = await open(browser, site.url, { viewport: vp, state: DRAFT });
    await scriptRandom(p);
    await p.evaluate(() => spin());
    for (let i = 0; i < 60 && !(await p.evaluate(() => phase === 'landed')); i++) await p.clock.runFor(250);
    await audit(p, `${vp} landed`);
    await p.context().close();

    p = await open(browser, site.url, { viewport: vp, state: table(['Kaia', 'Luca'], N12.slice(0, 10), { winnerSlots: 3 }) });
    await scriptRandom(p);
    await p.evaluate(() => spin());
    await p.clock.runFor(30000);
    assert.equal(await p.evaluate(() => splashOverlay.open), true);
    await p.waitForTimeout(1600);         // the rows fade in on real time
    await audit(p, `${vp} results`);
    await p.context().close();
  });
}
