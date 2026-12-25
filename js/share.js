/* ══════════════════════════════════════
   Share
   ─────────────────────────────────────
   A list travels as a link: the names (and the winner slots) ride in the
   URL fragment (see shareFragment in state.js), which a browser never
   sends to a server. Opening a link puts that list on a fresh wheel — at
   once on an empty table, after asking if it would replace one. The
   finished draft can go to the system share sheet where there is one.
══════════════════════════════════════ */
const SITE_URL       = 'https://www.ruglad.com/';
const shareDialog    = $('shareDialog');
const shareLinkEl    = $('shareLink');
const shareCount     = $('shareCount');
const shareCopyBtn   = $('shareCopy');
const shareNativeBtn = $('shareNative');
const incomingDialog = $('incomingDialog');
const splashShareBtn = $('splashShare');
const canShare = () => typeof navigator.share === 'function';

// Everyone at the table: on the wheel, then drafted, as a fresh roster.
function rosterNames() { return names.concat(draftOrder.map(p => p.name)); }

function shareUrl(list, slots) {
    // Opened from a file, a link to the file is no use to anyone else.
    const base = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : SITE_URL;
    return base + '#' + shareFragment(list, slots);
}

function openShare(invoker) {
    const all = rosterNames(), list = all.slice(0, SHARE_MAX);
    if (!list.length) return;
    shareLinkEl.value = shareUrl(list, winnerSlots);
    // A link opens at most SHARE_MAX names (parseShareFragment), so it never
    // carries more, and says so rather than dropping the rest unseen.
    shareCount.textContent = all.length > SHARE_MAX ? `first ${SHARE_MAX} of ${all.length} names`
                           : list.length === 1 ? '1 name' : `${list.length} names`;
    shareNativeBtn.hidden = !canShare();
    openDialog(shareDialog, invoker);
}
shareBtn.addEventListener('click', e => { if (shareBtn.getAttribute('aria-disabled') !== 'true') openShare(e.currentTarget); });
shareLinkEl.addEventListener('focus', () => shareLinkEl.select());
shareCopyBtn.addEventListener('click', () => {
    copyText(shareLinkEl.value).then(ok => {
        if (ok) { copied(shareCopyBtn); announce('Link copied.'); return; }
        // The link is selected in the box: copying by hand still works.
        shareLinkEl.focus(); shareLinkEl.select();
        alertNow("Couldn't reach the clipboard. The link is selected — copy it from the box.");
    });
});
shareNativeBtn.addEventListener('click', () => {
    const n = Math.min(rosterNames().length, SHARE_MAX);
    navigator.share({ title: 'SpinPage', text: `Spin the wheel: ${n} name${n === 1 ? '' : 's'}`, url: shareLinkEl.value }).catch(() => {});
});

// The finished draft, to a messaging app, where the system can.
splashShareBtn.hidden = !canShare();
splashShareBtn.addEventListener('click', () => {
    if (!draftOrder.length) return;
    navigator.share({ title: 'Draft results', text: formatDraftCopy() }).catch(() => {});
});

/* ── Opening a link ── */
let incoming = null;

function takeSharedLink() {
    const got = parseShareFragment(location.hash);
    if (!got) return;
    // Out of the address bar at once: the analytics script (deferred, so it
    // runs after this) never sees the names, and a reload doesn't reopen them.
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file: */ }
    offerShared(got);
}

function offerShared(got) {
    if (isSpinning || isBusy) { showToast('Open the link again when the wheel has stopped.', null); return; }
    const mine = rosterNames();
    if (!mine.length) { openShared(got); return; }
    if (mine.length === got.names.length && got.names.every(isNameInUse)) {
        showToast('That list is already on your table.', null);
        return;
    }
    incoming = got;
    const picks = draftOrder.length;
    $('incomingDesc').textContent =
        `The link has ${got.names.length} name${got.names.length === 1 ? '' : 's'}. Opening it replaces your table — ` +
        `${mine.length} name${mine.length === 1 ? '' : 's'}${picks ? `, ${picks} pick${picks === 1 ? '' : 's'} made` : ''}.`;
    const ul = $('incomingNames');
    ul.textContent = '';
    const show = got.names.slice(0, 12);
    show.forEach(n => { const li = document.createElement('li'); li.textContent = n; ul.appendChild(li); });
    if (got.names.length > show.length) {
        const li = document.createElement('li'); li.className = 'more';
        li.textContent = `and ${got.names.length - show.length} more`;
        ul.appendChild(li);
    }
    openDialog(incomingDialog, spinBtn);
}

function openShared(got) {
    const snap = snapshotTable();
    names = got.names.slice(); draftOrder = []; nameColors = {};
    winnerSlots = got.slots;
    panicCooldown = false; sliceWeights = null; activePowerUp = null;
    names.forEach(colorOf);
    newDraftLog();
    if (autoSpin) setAutoSpin(false);
    commit();
    const n = names.length;
    showToast(`Opened a shared list: ${n} name${n === 1 ? '' : 's'}.`, () => restoreTable(snap));
}

$('incomingOpen').addEventListener('click', () => {
    const got = incoming;
    incoming = null;
    closeDialog(incomingDialog);
    if (got && !isSpinning && !isBusy) openShared(got);
});
$('incomingKeep').addEventListener('click', () => { incoming = null; closeDialog(incomingDialog); });
// Late for a dialog already reopened by another link: that link stays offered.
incomingDialog.addEventListener('close', () => { if (!incomingDialog.open) incoming = null; });

window.addEventListener('hashchange', takeSharedLink);
takeSharedLink();
