/* ══════════════════════════════════════
   UI
   ─────────────────────────────────────
   Everything on screen is rebuilt from game state by render(), which only
   ever runs through commit(). Gameplay code changes state and commits; it
   never touches a panel directly, so no counter can be left behind.
══════════════════════════════════════ */

// The stylesheet decides the layout; this just asks which one is showing.
function layout()    { return getComputedStyle(app).getPropertyValue('--layout').trim() || 'desktop'; }
function sheetMode() { const l = layout(); return l === 'phone' || l === 'landscape'; }

// Small DOM helper: text and <b> runs, never HTML, so a name can't inject markup.
function setParts(el, parts) {
    el.textContent = '';
    parts.forEach(p => {
        if (p == null || p === '') return;
        if (typeof p === 'string') el.append(p);
        else { const b = document.createElement(p.tag || 'b'); b.textContent = p.text; if (p.cls) b.className = p.cls; el.append(b); }
    });
}

/* ══════════════════════════════════════
   Render
══════════════════════════════════════ */
function render() {
    // Anything that changes the table ends the winner moment, and retires an
    // Undo toast that would now put back a table older than the change.
    const key = tableKey();
    if (plateHold && plateHold.key !== key) endWinnerMoment();
    if (toastKey !== null && toastKey !== key) hideToast();
    const st = draftStats();
    // Setup lasts until the first spin: the guide and the phone quick-add stay
    // up while the table fills.
    app.dataset.phase = (draftOrder.length === 0 && spinLog.spins === 0 && !isSpinning && !isBusy) ? 'setup' : 'play';
    app.dataset.wheel = names.length < 2 && !seatWheel ? 'empty' : 'ready';
    renderScore(st);
    renderTicker(st);
    renderControls(st);
    renderPlayers(st);
    renderBoard(st);
    renderDock(st);
    renderWheelState(st);
    freshPick = '';
}

/* ── Scoreboard ── */
function renderScore(st) {
    if (st.complete) { statNext.textContent = 'Done'; statNextSub.textContent = ''; }
    else if (st.total === 0) { statNext.textContent = '—'; statNextSub.textContent = ''; }
    else { statNext.textContent = '#' + st.next; statNextSub.textContent = 'of ' + st.total; }

    statLeftNum.textContent = st.left;
    statLeftSub.textContent = st.total ? '/ ' + st.total : '';

    // While a nameplate is up, its pick is already the latest: the room has
    // seen it, so the scoreboard says so before the seat is formally filled.
    const latest = landed || st.latest;
    if (latest) {
        statLatestName.textContent = latest.name;
        statLatestSub.textContent  = '#' + latest.pick;
        statLatestDot.style.setProperty('--dot', latest.color);
    } else {
        statLatestName.textContent = '—';
        statLatestSub.textContent  = '';
        statLatestDot.removeAttribute('style');
    }
    statSpins.textContent = st.spins;
    statSpinsSub.textContent = st.illegal ? st.illegal + ' void' : '';

    scoreFill.style.width = st.total ? (st.picked / st.total * 100) + '%' : '0';
    const showCut = st.total > 1 && st.slots < st.total;
    scoreCut.style.display = showCut ? 'block' : 'none';
    if (showCut) scoreCut.style.left = (st.slots / st.total * 100) + '%';

    if (freshPick || landed) hot(statLatest);
}
function hot(el) { el.classList.remove('hot'); void el.offsetWidth; el.classList.add('hot'); }

/* ── Status line ── */
let readout = null;     // { name, color } under the pointer while spinning

function riggedOn() { return riggedEnabled && !!riggedValue.trim(); }

function oddsSummary() {
    if (names.length < 2) return [];
    const flat = names.map(() => 1);
    const each = pct(chanceOf(flat, 0));
    const seg  = buildSegments(flat);
    const tight = layout() === 'phone' || layout() === 'landscape';
    if (seg.panicIndex < 0) return [tight ? 'Each ' : 'Odds ', { text: each }, tight ? '' : ' each'];
    const total = seg.weights.reduce((a, b) => a + b, 0);
    const p = pct(seg.weights[seg.panicIndex] / total);
    return tight ? ['Each ', { text: each }, ' · Panic ', { text: p }]
                 : ['Odds ', { text: each }, ' each · PANIC ', { text: p }];
}

function renderTicker(st) {
    let kind = 'ready', text = [], odds = [];
    ticker.style.removeProperty('--pu');
    if (phase === 'nois') {
        kind = 'nois';
        const sw = seatWheel, roomy = layout() === 'desktop' || layout() === 'tablet';
        text = sw && sw.victim ? [{ text: sw.victim }, ` loses pick #${sw.seat}`, sw.by ? ` — ${sw.by.name} takes it` : '']
             : sw && sw.by && roomy ? [{ text: 'No one is safe' }, ` — ${sw.by.name} is taking a drafted seat`]
             : roomy ? [{ text: 'No one is safe' }, ' — a drafted seat is up for grabs']
             :         [{ text: 'No one is safe' }];
    } else if (phase === 'panic') {
        kind = 'panic'; text = [{ text: 'PANIC' }, ' — the drafted field is racing for their seats'];
    } else if (phase === 'illegal') {
        kind = 'void'; text = [{ text: 'Illegal spin' }, autoSpin ? ' — no pick. Re-spinning…' : ' — no pick. Spin again.'];
    } else if (phase === 'landed' && landed) {
        kind = 'win'; text = [{ text: landed.name }, ` takes pick #${landed.pick}`, landed.winner ? ' — winner!' : ''];
    } else if (isSpinning) {
        if (stunt === 'gremlin')       { kind = 'gremlin';  text = [{ text: 'Gremlin!' }, ' Something has the wheel…']; }
        else if (stunt === 'windback') { kind = 'windback'; text = [{ text: 'Wind-back!' }, ' Going round the other way']; }
        else if (activePowerUp) {
            const pu = activePowerUp;
            kind = 'powerup'; ticker.style.setProperty('--pu', pu.color);
            // The name is the part that gives way on a narrow screen, never the odds.
            const who = { text: pu.who, tag: 'span', cls: 'who' };
            text = pu.type === 'wildcard'
                ? [{ text: pu.emoji + ' Wildcard' }, ' best ', who, ` ${pct(pu.from)} → ${pct(pu.to)}`]
                : [{ text: pu.emoji + ' ' + pu.label }, ' ', who, `: ${pct(pu.from)} → ${pct(pu.to)}`, layout() === 'desktop' || layout() === 'tablet' ? ' this spin' : ''];
        } else {
            kind = 'spinning'; text = [`Spinning for pick #${st.next}`, autoSpin ? ' · auto' : ''];
        }
    } else if (st.complete) {
        kind = 'complete'; text = [{ text: 'Draft complete' }, ` — ${st.picked} picks`]; odds = ['Copy it from the board'];
    } else if (names.length === 0) {
        kind = 'setup'; text = ['Add names to begin'];
    } else if (names.length === 1) {
        kind = 'setup'; text = [draftOrder.length ? 'One name left — add another or undo' : 'Add one more name to spin'];
    } else {
        kind = 'ready';
        text = (layout() === 'phone' || layout() === 'landscape') ? [{ text: 'Ready' }, ` · pick #${st.next}`, autoSpin ? ' · auto' : '']
                                    : [{ text: 'Ready' }, ` — spin for pick #${st.next}`, autoSpin ? ' · autospin on' : ''];
        // Rigged: the fair odds would be a lie, so none are shown at all.
        odds = riggedOn() ? [] : oddsSummary();
    }
    ticker.dataset.kind = kind;
    setParts(tickerText, text);
    if (readoutLive() && readout) paintReadout();
    else setParts(tickerOdds, odds);
}

// The name under the pointer shows while a wheel is moving: the table's,
// or the seats' during No One Is Safe.
function readoutLive() { return (isSpinning && phase !== 'landed') || !!(seatWheel && seatWheel.spinning); }

// The name under the pointer, every time it changes during a spin.
function setReadout(name, color) {
    readout = { name, color };
    if (readoutLive()) paintReadout();
}
function paintReadout() {
    tickerOdds.textContent = '';
    const pip = document.createElement('i');
    pip.className = 'pip'; pip.style.setProperty('--pip', readout.color);
    const b = document.createElement('b'); b.textContent = readout.name;
    tickerOdds.append(pip, b);
}

/* ── Console ── */
function describeUndo(ev) {
    if (!ev) return 'Nothing to undo';
    if (ev.t === 'pick') {
        const seatNo = draftOrder.findIndex(p => p.name === ev.names[0]) + 1;
        return `Undo pick ${seatNo || draftOrder.length}: ${ev.names.join(' and ')} back on the wheel`;
    }
    if (ev.t === 'steal') return `Undo the stolen seat: ${ev.victim} back in pick ${ev.seat + 1}`;
    if (ev.t === 'panic') return `Undo the panic: ${ev.out.length} back in their seats`;
    return 'Undo';
}

function renderControls(st) {
    const busy = isSpinning || isBusy;
    spinBtn.setAttribute('aria-disabled', String(!st.canSpin || busy));
    spinBtn.classList.toggle('busy', busy);
    spinLabel.textContent = (isSpinning && phase !== 'landed') ? 'Spinning' : isBusy ? 'Wait' : 'Spin';
    // Auto is never locked out: it can be called off mid-spin, or switched
    // on mid-spin or mid-event to carry on from the next pick.
    autoBtn.setAttribute('aria-disabled', String(!(autoSpin || canArmAuto())));
    const ev = nextUndo();
    undoBtn.setAttribute('aria-disabled', String(!ev || busy));
    const undoText = describeUndo(ev);
    undoBtn.setAttribute('aria-label', undoText);
    undoBtn.title = undoText;
    canvas.classList.toggle('locked', !st.canSpin || busy);
    rigDot.hidden = !riggedOn();
    [optionsBtn, tabSettings].forEach(b => {
        if (riggedOn()) b.setAttribute('aria-label', 'Settings, rigged mode on'); else b.removeAttribute('aria-label');
    });
    soundBtn.setAttribute('aria-pressed', String(soundOn));
    soundBtn.title = soundOn ? 'Sound on — click to mute' : 'Sound off — click to turn on';
    soundBtn.setAttribute('aria-label', 'Sound');
    soundToggle.checked = soundOn;
    canvas.setAttribute('aria-label', wheelSummary());
}

function wheelSummary() {
    if (seatWheel) return `No one is safe: the wheel holds the ${seatWheel.seg.labels.length} drafted seats.`;
    if (names.length < 2) return 'The wheel. Add at least two names to spin.';
    const seg = buildSegments(getWeights());
    const panic = seg.panicIndex >= 0 ? ', plus a Panic wedge' : '';
    return names.length > 15
        ? `Wheel with ${names.length} names${panic}.`
        : `Wheel with ${names.length} names: ${names.join(', ')}${panic}.`;
}

/* ── Players ──
   Each row is a name (a button: rename it) and × (remove it). The list is
   one Tab stop: the arrows move between rows and across a row, F2 renames,
   Delete removes. */
let hintError = '', hintTimer = null, rovingIdx = 0, rovingCol = 0, listKey = '';
const coarsePointer = () => !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);

function renderPlayers(st) {
    playerCount.textContent = draftOrder.length ? `${st.left} / ${st.total}` : String(st.left);
    playerCount.title = `${st.total} in the draft — ${st.left} on the wheel, ${st.picked} drafted`;
    shareBtn.setAttribute('aria-disabled', String(st.total === 0));
    resetBtn.setAttribute('aria-disabled', String(isSpinning || isBusy || st.total === 0));

    if (!hintError) {
        starterHint.classList.remove('error');
        starterHint.textContent =
            names.length === 0 ? (st.total ? 'The wheel is empty — add names or undo.' : 'Type a name and press Enter — or paste a whole list.') :
            names.length === 1 ? 'Add 1 more name to unlock the wheel.' :
            (draftOrder.length ? `${st.left} on the wheel, ${st.picked} drafted.` : `${st.left} ready to spin.`) +
            (coarsePointer() ? ' Tap a name to rename it.' : ' Click a name to rename it.');
    }
    const canSpin = names.length >= 2;
    const steps = [canSpin ? 'done' : 'current', canSpin ? 'current' : '', canSpin ? 'current' : '', ''];
    setupSteps.forEach((el, i) => {
        el.classList.toggle('done', steps[i] === 'done');
        el.classList.toggle('current', steps[i] === 'current');
    });

    // Only rebuild the list when the names actually changed, so entrance
    // animations play once and keyboard focus isn't thrown away.
    const key = names.join('\u0001') + '|' + names.map(colorOf).join(',');
    if (key !== listKey) {
        listKey = key;
        const hadFocus = nameListEl.contains(document.activeElement);
        nameListEl.textContent = '';
        if (names.length === 0) {
            const li = document.createElement('li'); li.className = 'empty-msg';
            li.textContent = st.total ? 'Everyone is on the board.' : 'No players at the table yet.';
            nameListEl.appendChild(li);
        }
        rovingIdx = Math.min(rovingIdx, Math.max(0, names.length - 1));
        names.forEach((name, i) => {
            const li = document.createElement('li'); li.className = 'name-item';
            const pip = document.createElement('i'); pip.className = 'name-pip'; pip.style.setProperty('--c', colorOf(name));
            const txt = document.createElement('button');
            txt.type = 'button'; txt.className = 'name-text'; txt.dataset.index = i;
            txt.textContent = name; txt.title = 'Rename';
            txt.setAttribute('aria-label', `Rename ${name}`);
            txt.setAttribute('aria-keyshortcuts', 'F2');
            const btn = document.createElement('button');
            btn.type = 'button'; btn.className = 'remove-btn'; btn.dataset.index = i;
            btn.setAttribute('aria-label', `Remove ${name}`); btn.title = 'Remove';
            btn.setAttribute('aria-keyshortcuts', 'Delete');
            btn.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-close"/></svg>';
            li.append(pip, txt, btn); nameListEl.appendChild(li);
        });
        setRoving(rovingIdx, rovingCol, hadFocus);
        renderRiggedSuggestions();
    }
}

// The list's one Tab stop: row i, column 0 (the name) or 1 (remove).
function setRoving(i, col, focus) {
    const rows = [...nameListEl.querySelectorAll('.name-item')].map(li => [li.querySelector('.name-text'), li.querySelector('.remove-btn')]);
    if (!rows.length) { if (focus) nameInput.focus(); return; }
    rovingIdx = Math.max(0, Math.min(i, rows.length - 1));
    rovingCol = col ? 1 : 0;
    rows.forEach((r, k) => r.forEach((b, c) => { if (b) b.tabIndex = k === rovingIdx && c === rovingCol ? 0 : -1; }));
    const target = rows[rovingIdx][rovingCol] || rows[rovingIdx][1];
    if (focus && target) target.focus();
}
function focusRemove(i) { setRoving(i, 1, true); }

/* Rename in place: the name becomes a text box. Enter or leaving the box
   keeps the change, Esc drops it. A refused name (already in the draw, or
   with a comma in it) keeps the box open on Enter so it can be fixed. */
function startRename(i) {
    if (isSpinning || isBusy) { showHint('Names can be changed when the wheel stops.', true); return; }
    const row = nameListEl.querySelectorAll('.name-item')[i];
    const btn = row && row.querySelector('.name-text');
    if (!btn || !names[i]) return;
    const old = names[i];
    const input = document.createElement('input');
    input.type = 'text'; input.className = 'name-edit'; input.value = old;
    input.spellcheck = false; input.autocomplete = 'off';
    input.setAttribute('enterkeyhint', 'done');
    input.setAttribute('aria-label', `Rename ${old}`);
    input.setAttribute('aria-describedby', 'starterHint');
    btn.replaceWith(input);
    row.classList.add('editing');
    input.focus(); input.select();
    let over = false;
    const finish = (save, fromKey) => {
        if (over) return;
        let result = null;
        // A spin starting takes the keyboard away (and so ends the edit)
        // before it reads the wheel, so the change still lands; once the
        // spin has its slices, it is too late.
        if (save && !isBusy && !(isSpinning && spinSeg)) {
            result = renameName(old, input.value);
            if (!result.ok && (result.why === 'dupe' || result.why === 'split')) {
                const msg = result.why === 'dupe' ? `“${result.name}” is already in the draw.`
                                                  : 'One name at a time: a comma or a semicolon splits names.';
                showHint(msg, true); alertNow(msg);
                if (fromKey) { input.setAttribute('aria-invalid', 'true'); input.select(); return; }
            }
        }
        over = true;
        listKey = '';                        // the row goes back to a button
        if (result && result.ok) {
            hintError = '';
            announce(`Renamed ${old} to ${result.name}.`);
            commit();
        } else commit({ save: false });
        const at = names.indexOf(result && result.ok ? result.name : old);
        if (fromKey) queueMicrotask(() => setRoving(at < 0 ? i : at, 0, true));
    };
    input.addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); finish(true, true); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false, true); }
    });
    input.addEventListener('input', () => input.removeAttribute('aria-invalid'));
    input.addEventListener('blur', () => finish(true, false));
}

// Suggest current players in the rigged input's dropdown (free text still allowed).
function renderRiggedSuggestions() {
    const dl = document.getElementById('riggedNames');
    if (!dl) return;
    dl.innerHTML = '';
    names.forEach(name => {
        const opt = document.createElement('option');
        opt.value = name;
        dl.appendChild(opt);
    });
}

/* ── Draft board ──
   Every seat from first to last: the filled ones, the seat on the clock,
   and the empty ones still to come, with the winner cut drawn where it
   falls. A long draft scrolls inside the board, never the page. */
let boardKey = '';
const PINNED_WINNERS = 3;
function renderBoard(st) {
    boardCount.textContent = `${st.picked} / ${st.total}`;
    draftSubtitle.textContent = st.slots === 1 ? 'First pick wins. Everyone after loses.' : `First ${st.slots} picks win. Everyone after loses.`;
    syncSlotInputs(st);

    const busy = isSpinning || isBusy;
    [copyBtn, restoreBtn, draftClear].forEach(b => b.setAttribute('aria-disabled', String(busy || st.picked === 0)));

    // While a pick is on the nameplate it is the new one, not the seat before it.
    const latestName = landed ? '' : st.latest ? st.latest.name : '';
    // No One Is Safe: every seat is at risk until the wheel picks one.
    const seats = phase === 'nois' && seatWheel, lost = seats ? seatWheel.victim : null;
    const key = [draftOrder.map(p => p.name + p.color).join(','), st.total, st.slots, latestName,
                 phase, landed ? landed.name : '', freshPick, seats ? 'seats|' + lost : ''].join('|');
    if (key === boardKey) return;
    boardKey = key;

    draftGrid.textContent = '';
    if (st.total === 0) {
        const li = document.createElement('li'); li.className = 'board-empty';
        li.textContent = 'No one at the table yet. Picks line up here, seat by seat.';
        draftGrid.appendChild(li);
    }
    // Pin the winners when the list can spare the room for all of them —
    // pinning some and letting the rest scroll away would mislead — and
    // never on a short list, where they would cover the seat on the clock.
    const rows = Math.floor(draftGrid.clientHeight / 38);
    const pinMax = st.slots <= Math.min(PINNED_WINNERS, Math.floor((rows - 3) / 2)) ? st.slots : 0;
    let nextRow = null;
    for (let i = 0; i < st.total; i++) {
        if (i === st.slots && st.slots < st.total) {
            const cut = document.createElement('li'); cut.className = 'cutline';
            cut.textContent = st.slots === 1 ? 'Winner above' : 'Winners above';
            draftGrid.appendChild(cut);
        }
        const pick = draftOrder[i];
        const li = document.createElement('li');
        const num = document.createElement('span'); num.className = 'pick-num'; num.textContent = i + 1;
        const pip = document.createElement('i'); pip.className = 'pick-pip';
        const nm  = document.createElement('span'); nm.className = 'pick-name';
        const tag = document.createElement('span'); tag.className = 'pick-tag';
        const winner = i < st.slots;
        // The first few winners stay pinned to the top of the board while a
        // long draft scrolls under them.
        const pin = winner && i < pinMax && st.slots < st.total ? ' pin' : '';
        if (pin) li.style.setProperty('--pin', i);
        if (pick) {
            li.className = 'pick' + (winner ? ' winner' : '') + pin + (pick.name === latestName ? ' latest' : '') + (pick.name === freshPick ? ' fresh' : '')
                         + (seats ? (pick.name === lost ? ' lost' : lost ? '' : ' at-risk') : '');
            pip.style.setProperty('--c', pick.color);
            nm.textContent = pick.name;
            tag.textContent = seats && pick.name === lost ? 'Out' : winner ? 'Winner' : 'Loser';
        } else if (seats && i === draftOrder.length && pendingPick) {
            // The pick that set it off, waiting for a seat to come free.
            li.className = 'pick next stealer' + pin;
            nm.textContent = pendingPick.name;
            pip.style.setProperty('--c', pendingPick.color);
            tag.textContent = lost ? 'Takes #' + seatWheel.seat : 'Stealing';
        } else if (i === draftOrder.length && st.left > 0) {
            li.className = 'pick next' + (winner ? ' winner' : '') + pin + (landed ? ' latest' : '');
            nm.textContent = landed ? landed.name : isSpinning ? 'Spinning…' : 'On the clock';
            if (landed) pip.style.setProperty('--c', landed.color);
            tag.textContent = winner ? 'Winner' : landed ? 'Loser' : '';
            nextRow = li;
        } else {
            li.className = 'pick empty' + pin;
            nm.textContent = '—';
        }
        li.append(num, pip, nm, tag);
        draftGrid.appendChild(li);
    }
    // Keep the action in view: the seat on the clock, or the newest pick,
    // in the part of the list the pinned winners don't cover.
    const focusRow = nextRow || draftGrid.querySelector('.pick.latest');
    if (focusRow && !focusRow.classList.contains('pin')) {
        const pins = draftGrid.querySelectorAll('.pick.pin');
        const cover = pins.length ? pins.length * (pins[0].offsetHeight + 2) : 0;
        const top = focusRow.offsetTop - draftGrid.offsetTop, h = draftGrid.clientHeight;
        if (top < draftGrid.scrollTop + cover || top + focusRow.offsetHeight > draftGrid.scrollTop + h) {
            draftGrid.scrollTop = Math.max(0, top - cover - (h - cover - focusRow.offsetHeight) / 2);
        }
    }

    const log = [];
    if (st.spins)   log.push(`${st.spins} spin${st.spins === 1 ? '' : 's'}`);
    if (st.illegal) log.push(`${st.illegal} illegal`);
    if (st.panics)  log.push(`${st.panics} panic${st.panics === 1 ? '' : 's'}`);
    if (st.steals)  log.push(`${st.steals} seat${st.steals === 1 ? '' : 's'} stolen`);
    if (st.undos)   log.push(`${st.undos} undone`);
    boardLog.textContent = log.join(' · ');
}

// Two inputs, one number: Settings and the board. The number the player
// chose is kept; only what is SHOWN is clamped to the table, so adding
// players back never finds the setting quietly shrunk.
function syncSlotInputs(st) {
    const max = Math.max(1, st.total);
    [winnerSlotsInput, draftSlotsInput].forEach(input => {
        input.max = max;
        if (document.activeElement === input) return;
        input.value = st.slots;
    });
    slotsMinus.disabled = st.slots <= 1;
    slotsPlus.disabled  = st.slots >= max;
}

/* ── Phone dock and tab bar ── */
function renderDock(st) {
    dockStrip.textContent = '';
    // The pick on the nameplate is already the latest, as on the scoreboard.
    const seats = landed ? draftOrder.concat(landed) : draftOrder;
    const latest = landed ? landed.name : st.latest ? st.latest.name : '';
    const recent = seats.slice(-4);
    const first = seats.length - recent.length;
    recent.forEach((p, k) => {
        const i = first + k;
        const chip = document.createElement('span');
        chip.className = 'chip' + (i < st.slots ? ' winner' : '') + (p.name === latest ? ' latest' : '');
        const b = document.createElement('b'); b.textContent = i + 1;
        const dot = document.createElement('i'); dot.style.setProperty('--c', p.color);
        const nm = document.createElement('span'); nm.textContent = p.name;
        chip.append(b, dot, nm);
        dockStrip.appendChild(chip);
    });
    if (!st.complete && st.left > 0) {
        const ghost = document.createElement('span');
        ghost.className = 'chip ghost';
        ghost.textContent = draftOrder.length ? `#${st.next} next` : 'No picks yet';
        dockStrip.appendChild(ghost);
    }
    tabPlayersBadge.textContent = st.left || '';
    tabBoardBadge.textContent = st.picked || '';
}

/* ── The wheel's own state ── */
function renderWheelState(st) {
    const where = layout();
    if (names.length < 2) {
        $('wheelEmptyTitle').textContent = st.complete ? 'Draft complete' : names.length === 1 ? 'One more name' : (st.total ? 'Wheel empty' : "Who's playing?");
        $('wheelEmptySub').textContent =
            st.complete ? (sheetMode() ? 'Tap for the results' : 'Click for the results, or Restore all to go again') :
            st.total && names.length === 0 ? 'Add a name, or undo the last pick' :
            where === 'phone'     ? 'Type names below — or paste a list' :
            where === 'landscape' ? 'Type names on the right' :
            where === 'tablet'    ? 'Add names in the Players panel below' :
                                    'Add names in the Players panel';
    }
    const mode = phase === 'landed' ? 'win'
               : (phase === 'panic' || phase === 'nois') ? 'danger'
               : isSpinning ? 'spin' : 'idle';
    if (wheelFrame.dataset.mode !== mode) wheelFrame.dataset.mode = mode;
    // The bulbs chase whichever wheel is moving: the seats' run red.
    const chasing = mode === 'spin' || !!(seatWheel && seatWheel.spinning);
    if (!chasing) { delete wheelFrame.dataset.chase; chaseStep = -1; }
    if (calmEffects() && chasing) wheelFrame.dataset.chase = '0';
    if (!isSpinning) redraw();
}

/* ── Winner nameplate ── */
function showWinCallout(name, color, pickNo, winner, quip) {
    winCallout.classList.remove('danger');
    winCallout.style.setProperty('--win', color);
    wheelFrame.style.setProperty('--win-jewel', color);
    setParts(winKicker, [`${ordinal(pickNo)} pick · `, { text: winner ? 'Winner' : 'Loser', tag: 'span', cls: winner ? '' : 'tag-loser' }]);
    winName.textContent = name;
    winSub.textContent = quip || '';
    winCallout.classList.add('show');
}
function hideWinCallout() { winCallout.classList.remove('show'); }
function flashBulbs(color) { wheelFrame.style.setProperty('--win-jewel', color); }

function buildBulbs() {
    const size = wheelStage.offsetWidth || 400;
    const n = size < 420 ? 20 : 28;
    if (wheelFrame.childElementCount === n) return;
    wheelFrame.textContent = '';
    for (let i = 0; i < n; i++) {
        const b = document.createElement('i');
        b.className = 'bulb' + (i < 2 || i >= n - 2 ? ' near' : '');
        b.style.setProperty('--i', i); b.style.setProperty('--n', n);
        wheelFrame.appendChild(b);
    }
}

/* ══════════════════════════════════════
   Screen-reader announcements
   ─────────────────────────────────────
   One polite region, said once per event, at most one message every 1.2s.
   A newer message in the same slot replaces one not yet spoken, so a fast
   result drops the stale "Spinning." rather than queueing behind it.
══════════════════════════════════════ */
let announceQ = [], announceTimer = null, announcedAt = 0;
function announce(text, slot) {
    if (slot) announceQ = announceQ.filter(m => m.slot !== slot);
    announceQ.push({ text, slot });
    pumpAnnounce();
}
function pumpAnnounce() {
    if (announceTimer || !announceQ.length) return;
    const wait = Math.max(0, announcedAt + 1200 - Date.now());
    announceTimer = setTimeout(() => {
        announceTimer = null;
        const m = announceQ.shift();
        if (!m) return;
        announcer.textContent = '';
        setTimeout(() => { announcer.textContent = m.text; }, 50);
        announcedAt = Date.now();
        pumpAnnounce();
    }, wait);
}
function alertNow(text) {
    alerter.textContent = '';
    setTimeout(() => { alerter.textContent = text; }, 50);
}

/* ══════════════════════════════════════
   Names
══════════════════════════════════════ */
function showHint(text, isError) {
    hintError = text;
    starterHint.textContent = text;
    starterHint.classList.toggle('error', !!isError);
    // On a phone the hint lives in the Players sheet; typed into the dock,
    // nobody would see it there.
    if (sheetMode() && openSheet !== playersPanel) showToast(text, null, { quiet: true });
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => { hintError = ''; nameInput.removeAttribute('aria-invalid'); quickInput.removeAttribute('aria-invalid'); commit({ save: false }); }, 4000);
}

function addNames(input) {
    const parts = splitNames(input.value);
    if (!parts.length) return;
    ensureAudio();
    if (isSpinning || isBusy) {
        showHint('Names can be added when the wheel stops.', true);
        alertNow('Names can be added when the wheel stops.');
        return;
    }
    const added = [], dupes = [];
    parts.forEach(n => {
        if (isNameInUse(n) || added.some(a => a.toLowerCase() === n.toLowerCase())) dupes.push(n);
        else { added.push(n); names.push(n); colorOf(n); }
    });
    if (added.length) input.value = '';
    if (!added.length) {
        input.setAttribute('aria-invalid', 'true');
        input.select();
        const msg = dupes.length === 1 ? `“${dupes[0]}” is already in the draw.` : 'Those names are all in the draw already.';
        showHint(msg, true);
        alertNow(msg);
        return;
    }
    input.removeAttribute('aria-invalid');
    playAddPop(names.length);
    if (dupes.length) showHint(`Added ${added.length}. Skipped ${dupes.length} already in the draw.`, false);
    else { hintError = ''; }
    announce(added.length === 1 ? `Added ${added[0]}. ${names.length} on the wheel.`
                                : `Added ${added.length} names. ${names.length} on the wheel.`);
    commit();
    input.focus();
}

function removeName(i) {
    if (isSpinning || isBusy || !names[i]) return;
    // One tap (or Delete) removes, so it can be taken back, like every
    // other action that takes something off the table.
    const snap = snapshotTable();
    const gone = names.splice(i, 1)[0];
    ensureAudio();
    playRemovePop();
    if (names.length < 2 && autoSpin) setAutoSpin(false);
    rovingIdx = Math.min(i, Math.max(0, names.length - 1));
    commit();
    showToast(`Removed ${gone}. ${names.length} on the wheel.`, () => restoreTable(snap));
    queueMicrotask(() => { if (names.length) setRoving(rovingIdx, rovingCol, true); else nameInput.focus(); });
}

addForm.addEventListener('submit', e => { e.preventDefault(); addNames(nameInput); });
quickAdd.addEventListener('submit', e => { e.preventDefault(); addNames(quickInput); });
// Keep the keyboard up on a phone: the + button shouldn't steal focus.
document.querySelectorAll('.add-btn').forEach(b => b.addEventListener('pointerdown', e => e.preventDefault()));
// A text box drops line breaks, so a list pasted from a spreadsheet or a
// notes app would arrive as one long name. Catch the paste and turn the
// breaks into commas; Enter then adds every name in it.
[nameInput, quickInput].forEach(inp => inp.addEventListener('paste', e => {
    const text = (e.clipboardData || window.clipboardData)?.getData('text') || '';
    if (!/[\r\n\t]/.test(text)) return;
    e.preventDefault();
    const list = splitNames(text).join(', ');
    const a = inp.selectionStart ?? inp.value.length, b = inp.selectionEnd ?? inp.value.length;
    inp.value = inp.value.slice(0, a) + list + inp.value.slice(b);
    inp.setSelectionRange(a + list.length, a + list.length);
    showHint(`${splitNames(inp.value).length} names ready — press Enter to add them all.`, false);
}));
[nameInput, quickInput].forEach(inp => inp.addEventListener('input', () => {
    if (inp.getAttribute('aria-invalid')) { inp.removeAttribute('aria-invalid'); hintError = ''; commit({ save: false }); }
}));

nameListEl.addEventListener('click', e => {
    const rm = e.target.closest('.remove-btn');
    if (rm) { removeName(+rm.dataset.index); return; }
    const nm = e.target.closest('.name-text');
    if (nm) startRename(+nm.dataset.index);
});
// Wherever focus lands in the list, by click or by key, becomes its Tab stop.
nameListEl.addEventListener('focusin', e => {
    const b = e.target.closest('.name-text, .remove-btn');
    if (b) setRoving(+b.dataset.index, b.classList.contains('remove-btn') ? 1 : 0, false);
});
nameListEl.addEventListener('keydown', e => {
    const btn = e.target.closest('.name-text, .remove-btn');
    if (!btn) return;                    // the rename box handles its own keys
    const i = +btn.dataset.index, col = btn.classList.contains('remove-btn') ? 1 : 0;
    const moves = { ArrowDown: [i + 1, col], ArrowUp: [i - 1, col], Home: [0, col], End: [names.length - 1, col],
                    ArrowLeft: [i, 0], ArrowRight: [i, 1] };
    if (e.key in moves) { e.preventDefault(); setRoving(moves[e.key][0], moves[e.key][1], true); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeName(i); }
    else if (e.key === 'F2') { e.preventDefault(); startRename(i); }
});

/* ══════════════════════════════════════
   Draft actions
══════════════════════════════════════ */
undoBtn.addEventListener('click', () => {
    if (isSpinning || isBusy) return;
    const ev = undoLast();
    if (!ev) return;
    if (names.length < 2 && autoSpin) setAutoSpin(false);
    announce(ev.t === 'pick' ? `Undone. ${ev.names.join(' and ')} back on the wheel.`
           : ev.t === 'steal' ? `Undone. ${ev.victim} has their seat back.`
           : `Undone. ${ev.out.length} back in their seats.`);
    commit();
});

// Restore, Delete picks and Reset act at once and offer a way back, rather
// than asking "are you sure?" every time.
let toastTimer = null, toastUndo = null, toastKey = null;
const toast = $('toast'), toastText = $('toastText'), toastUndoBtn = $('toastUndo');
function showToast(text, undoFn, opts) {
    toastText.textContent = text;
    toastUndo = undoFn;
    toastUndoBtn.hidden = !undoFn;
    // Its Undo puts back the table as it was before this action, so it is
    // retired the moment the table changes again (see render()).
    toastKey = undoFn ? tableKey() : null;
    placeToast();
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, undoFn ? 10000 : 4000);
    if (!(opts && opts.quiet)) announce(text + (undoFn ? ' Undo is available.' : ''));
}
function hideToast() { toast.classList.remove('show'); toastUndo = null; toastKey = null; }
// Just above whatever is in front: an open sheet, or else the console, so
// it never covers SPIN, the tab bar or the board's own buttons. A drawer
// (a phone on its side) leaves the toast the space beside it. Sheets are
// measured by offsetTop, which ignores the slide-in transform.
function placeToast() {
    let bottom, x = '', max = '';
    if (openSheet && layout() === 'phone') bottom = innerHeight - openSheet.offsetTop;
    else if (openSheet) { bottom = 0; x = Math.round((innerWidth - openSheet.offsetWidth) / 2) + 'px'; max = (innerWidth - openSheet.offsetWidth - 24) + 'px'; }
    else bottom = innerHeight - controls.getBoundingClientRect().top;
    toast.style.setProperty('--toast-bottom', Math.max(8, Math.round(bottom + 10)) + 'px');
    toast.style.left = x; toast.style.maxWidth = max;
}
toastUndoBtn.addEventListener('click', () => {
    const fn = toastUndo;
    hideToast();
    if (fn && !isSpinning && !isBusy) { fn(); commit(); announce('Put back.'); }
});
toast.addEventListener('focusin', () => clearTimeout(toastTimer));
toast.addEventListener('focusout', () => { toastTimer = setTimeout(hideToast, 4000); });

function destructive(btn, action) {
    btn.addEventListener('click', () => {
        if (isSpinning || isBusy || btn.getAttribute('aria-disabled') === 'true') return;
        const snap = snapshotTable();
        const msg = action();
        if (!msg) return;
        commit();
        showToast(msg, () => restoreTable(snap));
    });
}

destructive(restoreBtn, () => {
    if (!draftOrder.length) return null;
    const n = draftOrder.length;
    draftOrder.forEach(pick => { if (!onWheel(pick.name)) names.push(pick.name); });
    draftOrder = [];
    newDraftLog();
    return `${n} pick${n === 1 ? '' : 's'} back on the wheel.`;
});

destructive(draftClear, () => {
    if (!draftOrder.length) return null;
    const n = draftOrder.length;
    draftOrder = [];
    newDraftLog();
    return `Deleted ${n} pick${n === 1 ? '' : 's'} from the table.`;
});

destructive(resetBtn, () => {
    const a = names.length, b = draftOrder.length;
    if (!a && !b) return null;
    names = []; draftOrder = []; rotation = 0; nameColors = {};
    panicCooldown = false; activePowerUp = null;
    newDraftLog();
    setAutoSpin(false);
    return `Table cleared: ${a + b} name${a + b === 1 ? '' : 's'}.`;
});

// Text to the clipboard: the async API where it is allowed, else the old
// way (plain http, a refused permission). Resolves true if it got there.
function copyText(text) {
    const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
        // Inside an open modal dialog, or the rest of the page is inert.
        (document.querySelector('dialog[open]') || document.body).appendChild(ta);
        ta.select();
        let done = false;
        try { done = document.execCommand('copy'); } catch (e) {}
        ta.remove();
        return done;
    };
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(() => true, fallback);
    } catch (e) { /* fall through */ }
    return Promise.resolve(fallback());
}
// A copy button says it worked, for two seconds.
function copied(btn) {
    const label = btn.querySelector('span');
    if (!label.dataset.label) label.dataset.label = label.textContent;
    label.textContent = 'Copied'; btn.classList.add('done');
    clearTimeout(btn.copiedTimer);
    btn.copiedTimer = setTimeout(() => { label.textContent = label.dataset.label; btn.classList.remove('done'); }, 2000);
}
function copyDraft(btn) {
    if (!draftOrder.length) return;
    copyText(formatDraftCopy()).then(ok => {
        if (ok) { copied(btn); announce(`Draft order copied: ${draftOrder.length} picks.`); }
        else { alertNow("Couldn't copy. Open the board and copy the names by hand."); showToast("Couldn't reach the clipboard.", null); }
    });
}
copyBtn.addEventListener('click', () => { if (copyBtn.getAttribute('aria-disabled') !== 'true') copyDraft(copyBtn); });

/* ── Winner slots ── */
function setWinnerSlots(value) {
    winnerSlots = normalizeWinnerSlots(value);
    commit();
}
let slotsAnnounce = null;
function slotsChanged() {
    clearTimeout(slotsAnnounce);
    slotsAnnounce = setTimeout(() => {
        const n = getWinnerSlots();
        announce(n === 1 ? 'First pick is the winner.' : `First ${n} picks are winners.`);
    }, 500);
}
winnerSlotsInput.addEventListener('input', () => { if (winnerSlotsInput.value !== '') { setWinnerSlots(winnerSlotsInput.value); slotsChanged(); } });
draftSlotsInput.addEventListener('input',  () => { if (draftSlotsInput.value !== '') { setWinnerSlots(draftSlotsInput.value); slotsChanged(); } });
// A half-typed value leaves the field empty; snap it back on the way out.
[winnerSlotsInput, draftSlotsInput].forEach(inp => inp.addEventListener('blur', () => commit({ save: false })));
slotsMinus.addEventListener('click', () => { setWinnerSlots(getWinnerSlots() - 1); slotsChanged(); });
slotsPlus .addEventListener('click', () => { setWinnerSlots(getWinnerSlots() + 1); slotsChanged(); });

/* ══════════════════════════════════════
   Sheets (phone) and drawers (compact landscape)
══════════════════════════════════════ */
let openSheet = null, sheetReturn = null;

function openPanel(panel, invoker) {
    if (!sheetMode()) {
        // Desktop and tablet show the panels already: just take you there.
        if (panel === playersPanel) nameInput.focus();
        else { draftSlotsInput.focus({ preventScroll: true }); }
        return;
    }
    if (openSheet === panel) { closeSheets(); return; }
    closeSheets(false);
    openSheet = panel;
    sheetReturn = invoker || document.activeElement;
    panel.classList.add('open');
    if (toast.classList.contains('show')) requestAnimationFrame(placeToast);
    scrim.hidden = false;
    requestAnimationFrame(() => scrim.classList.add('show'));
    [...app.children].forEach(el => { if (el !== panel) el.inert = true; });
    (panel === playersPanel ? tabPlayers : tabBoard).setAttribute('aria-expanded', 'true');
    setTimeout(() => {
        const target = panel === playersPanel ? nameInput : panel.querySelector('.sheet-close');
        try { target.focus({ preventScroll: true }); } catch (e) {}
    }, 60);
}

function closeSheets(returnFocus = true) {
    if (!openSheet) return;
    openSheet.classList.remove('open');
    openSheet.style.transform = '';
    [...app.children].forEach(el => { el.inert = false; });
    scrim.classList.remove('show');
    setTimeout(() => { if (!openSheet) scrim.hidden = true; }, 230);
    tabPlayers.setAttribute('aria-expanded', 'false');
    tabBoard.setAttribute('aria-expanded', 'false');
    const back = sheetReturn;
    openSheet = null; sheetReturn = null;
    if (toast.classList.contains('show')) placeToast();
    if (returnFocus && back && document.contains(back)) { try { back.focus({ preventScroll: true }); } catch (e) {} }
}

scrim.addEventListener('click', () => closeSheets());
document.querySelectorAll('[data-close-sheet]').forEach(b => b.addEventListener('click', () => closeSheets()));
tabPlayers.addEventListener('click', e => openPanel(playersPanel, e.currentTarget));
tabBoard.addEventListener('click', e => openPanel(boardPanel, e.currentTarget));
statLeft.addEventListener('click', e => openPanel(playersPanel, e.currentTarget));
statLatest.addEventListener('click', e => openPanel(boardPanel, e.currentTarget));
dockPicks.addEventListener('click', e => openPanel(boardPanel, e.currentTarget));

// Pull a sheet down by its head to close it.
document.querySelectorAll('.app > .panel .panel-head').forEach(head => {
    let y0 = null, id = null;
    head.addEventListener('pointerdown', e => {
        if (!openSheet || layout() !== 'phone' || e.target.closest('button, input')) return;
        y0 = e.clientY; id = e.pointerId; head.setPointerCapture(id);
    });
    head.addEventListener('pointermove', e => {
        if (y0 === null || e.pointerId !== id) return;
        const dy = Math.max(0, e.clientY - y0);
        openSheet.style.transition = 'none';
        openSheet.style.transform = `translateY(${dy}px)`;
    });
    let lastDy = 0;
    head.addEventListener('pointermove', e => { if (y0 !== null && e.pointerId === id) lastDy = e.clientY - y0; });
    const end = e => {
        if (y0 === null || e.pointerId !== id) return;
        // A cancelled pointer has no trustworthy position: go by the last move.
        const dy = e.type === 'pointercancel' ? lastDy : e.clientY - y0;
        y0 = null; lastDy = 0;
        if (!openSheet) return;
        openSheet.style.transition = '';
        if (dy > 80) closeSheets(); else openSheet.style.transform = '';
    };
    head.addEventListener('pointerup', end);
    head.addEventListener('pointercancel', end);
});

/* ══════════════════════════════════════
   Dialogs
══════════════════════════════════════ */
const dialogReturn = new Map();
function openDialog(dlg, invoker) {
    if (dlg.open) return;
    closeSheets(false);
    dialogReturn.set(dlg, invoker || document.activeElement);
    if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
}
function closeDialog(dlg) {
    if (!dlg.open) return;
    if (typeof dlg.close === 'function') dlg.close(); else { dlg.removeAttribute('open'); dlg.dispatchEvent(new Event('close')); }
}
document.querySelectorAll('dialog').forEach(dlg => {
    dlg.addEventListener('close', () => {
        // The close event comes a task later. If the dialog was opened again
        // in between (a second shared link, a quick double tap), it belongs
        // to that opening now: leave its focus and return target alone.
        if (dlg.open) return;
        const back = dialogReturn.get(dlg);
        dialogReturn.delete(dlg);
        const target = back && document.contains(back) && !back.closest('[inert]') ? back : spinBtn;
        try { target.focus({ preventScroll: true }); } catch (e) {}
    });
    // A click on the backdrop (the dialog element itself) closes it.
    dlg.addEventListener('click', e => { if (e.target === dlg) closeDialog(dlg); });
    dlg.querySelectorAll('[data-close-dialog]').forEach(b => b.addEventListener('click', () => closeDialog(dlg)));
});
optionsBtn.addEventListener('click', e => openDialog(settingsDialog, e.currentTarget));
tabSettings.addEventListener('click', e => openDialog(settingsDialog, e.currentTarget));
aboutBtn.addEventListener('click', e => openDialog(aboutDialog, e.currentTarget));

// Setup guide: step 2 takes you to the winner slots on the board, step 4
// opens Settings.
$('step2').addEventListener('click', () => {
    if (sheetMode()) openPanel(boardPanel);
    slotsControl.classList.remove('flash');
    void slotsControl.offsetWidth;
    slotsControl.classList.add('flash');
    setTimeout(() => { try { draftSlotsInput.focus({ preventScroll: true }); draftSlotsInput.select(); } catch (e) {} }, sheetMode() ? 300 : 0);
});
$('step4').addEventListener('click', e => openDialog(settingsDialog, e.currentTarget));

wheelEmpty.addEventListener('click', () => {
    // A finished draft: the wheel is the way back to the results.
    if (draftStats().complete) { showSplash(true); return; }
    const target = getComputedStyle(quickAdd).display !== 'none' ? quickInput : nameInput;
    if (target === nameInput && sheetMode()) openPanel(playersPanel);
    else target.focus();
});

/* ══════════════════════════════════════
   Keyboard
   ─────────────────────────────────────
   Space spins unless you are typing, or a control has keyboard focus and
   wants Space for itself. A button focused by a CLICK doesn't keep it:
   otherwise Space after clicking Undo would undo again instead of spinning.
══════════════════════════════════════ */
// How focus last moved: by pointer or by keyboard. (:focus-visible can't
// tell: Chromium turns it on for the focused button the moment any key is
// pressed, Space included.)
let swallowKeyup = false, keyboardNav = false;
document.addEventListener('pointerdown', () => { keyboardNav = false; }, true);
document.addEventListener('keydown', e => {
    if (/^(Tab|Arrow|Home|End|Page)/.test(e.key)) keyboardNav = true;
}, true);
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
        // Esc on a takeover, or on No One Is Safe, is Skip, as About promises.
        const skip = document.querySelector('.takeover.show .skip-btn:not([hidden]):not([data-auto-toggle])');
        // ...but not in its first beat, when an Esc is still about the spin.
        if (skip && !skipReady()) { e.preventDefault(); return; }
        if (skip) { e.preventDefault(); skip.click(); return; }
        if (canSkipSeats() && !document.querySelector('dialog[open]')) { e.preventDefault(); skipSeats(); return; }
        if (openSheet) { e.preventDefault(); closeSheets(); return; }
    }
    if (e.code !== 'Space' && e.key !== ' ') return;
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (document.querySelector('dialog[open]')) return;
    const t = e.target instanceof Element ? e.target : document.body;
    // A PANIC game is up. Space is what spins, so it is pressed out of habit
    // here: it only presses a control that was reached with the keyboard,
    // never one the mouse happened to leave focused.
    if (app.inert) {
        if (!(keyboardNav && t.closest('button'))) { e.preventDefault(); swallowKeyup = true; }
        return;
    }
    if (e.repeat) return;
    if (t.closest('input, textarea, select, [contenteditable]')) return;
    // A control, or a scrolling list, reached by keyboard keeps Space for
    // itself. Clicked, it doesn't: Space after clicking Undo spins.
    const scroller = t !== document.body && t !== document.documentElement &&
                     (t.matches('[tabindex]:not([tabindex="-1"])') || t.scrollHeight > t.clientHeight + 1);
    const ctl = t.closest('button, a, summary, [role="button"]') || (scroller ? t : null);
    if (ctl && keyboardNav) return;
    e.preventDefault();
    if (ctl) swallowKeyup = true;
    // Mid-event the wheel can briefly hold one name (No One Is Safe has the
    // other in hand): busy comes first, so that isn't reported as a problem.
    if (isSpinning || isBusy) return;
    if (names.length < 2) { alertNow('Add at least 2 names to spin.'); return; }
    spin();
});
document.addEventListener('keyup', e => {
    if (swallowKeyup && (e.code === 'Space' || e.key === ' ')) { e.preventDefault(); swallowKeyup = false; }
});

/* ══════════════════════════════════════
   Settings
══════════════════════════════════════ */
// Each switch is named by its title and described by its explanation,
// rather than read out as one thirty-word label.
document.querySelectorAll('.setting').forEach((row, i) => {
    const sw = row.querySelector('.switch'), nm = row.querySelector('.set-name'), desc = row.querySelector('.set-desc');
    if (!sw || !nm) return;
    nm.id = nm.id || 'set-name-' + i;
    sw.setAttribute('aria-labelledby', nm.id);
    if (desc) { desc.id = desc.id || 'set-desc-' + i; sw.setAttribute('aria-describedby', desc.id); }
});

function bindToggle(input, set) {
    input.addEventListener('change', () => { set(input.checked); commit(); });
}
bindToggle(windBackToggle, v => { windBackEnabled = v; });
bindToggle(goblinToggle,   v => { goblinEnabled = v; });
bindToggle(popOffToggle,   v => { popOffEnabled = v; });
bindToggle(noisToggle,     v => { noisEnabled = v; });
bindToggle(panicToggle,    v => { panicEnabled = v; });
bindToggle(powerUpToggle,  v => { powerUpsEnabled = v; });
bindToggle(soundToggle,    v => setSound(v));
bindToggle(calmToggle,     v => { calmPref = v; applyCalm(); });
// The rigged switch never reaches storage: a rigged draw must not carry
// over into a fresh session. The typed name does persist.
riggedToggle.addEventListener('change', () => { riggedEnabled = riggedToggle.checked; commit({ save: false }); });
riggedInput.addEventListener('input', () => { riggedValue = riggedInput.value; commit(); });

autoDisplayToggle.addEventListener('change', () => {
    autoDisplay = autoDisplayToggle.checked;
    displayManual.hidden = autoDisplay;
    commit();
});
displaySlider.addEventListener('input', () => {
    displayDuration = parseFloat(displaySlider.value) * 1000;
    displayValEl.textContent = displaySlider.value + 's';
    displaySlider.setAttribute('aria-valuetext', displaySlider.value + ' seconds');
    commit();
});

// What each Chaos level does, against the odds the settings below quote.
const CHAOS_SAY = [
    'Twists turn up about a third as often as the odds below, and seldom twice.',
    'Twists turn up about two-thirds as often as the odds below.',
    'The odds as each twist below describes them.',
    'Half as often again as the odds below, and a repeat comes round sooner.',
    'Twice as often as the odds below, and repeats are barely held back. Drafts run longer.',
];
function showChaos() {
    const name = CHAOS.levels[chaosLevel];
    chaosSlider.value = chaosLevel;
    chaosValEl.textContent = name;
    chaosSlider.setAttribute('aria-valuetext', name);
    chaosDescEl.textContent = CHAOS_SAY[chaosLevel];
}
chaosSlider.addEventListener('input', () => {
    chaosLevel = parseInt(chaosSlider.value, 10);
    showChaos();
    commit();                             // the PANIC wedge resizes to match
});

function setSound(on) {
    soundOn = on;
    if (on) ensureAudio(); else hushAudio();
}
soundBtn.addEventListener('click', () => {
    setSound(!soundOn);
    announce(soundOn ? 'Sound on.' : 'Sound off.');
    commit();
});

function applyCalm() {
    document.documentElement.classList.toggle('calm', calmEffects());
    calmToggle.checked = calmEffects();
}
if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const follow = () => { if (calmPref === null) { applyCalm(); commit({ save: false }); } };
    mq.addEventListener ? mq.addEventListener('change', follow) : mq.addListener(follow);
}

/* ══════════════════════════════════════
   Viewport
══════════════════════════════════════ */
// iOS keeps the layout viewport when the keyboard opens, so sheets ride on
// the visual viewport instead: --kb is how much the keyboard covers.
function syncViewport() {
    const vv = window.visualViewport;
    if (!vv) return;
    const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
    document.documentElement.style.setProperty('--kb', kb + 'px');
}
if (window.visualViewport) {
    visualViewport.addEventListener('resize', syncViewport);
    visualViewport.addEventListener('scroll', syncViewport);
}

// Keep a wheel in mid-flight bouncing off the CURRENT viewport edges
const refreshPopRect = () => { if (popOff.active) popOff.rect = wheelWrap.getBoundingClientRect(); };
let lastLayout = '';
window.addEventListener('resize', () => {
    resizeFire(); resizeOverlay(); refreshPopRect();
    if (toast.classList.contains('show')) placeToast();
    const now = layout();
    if (now !== lastLayout) {
        lastLayout = now;
        if (openSheet && !sheetMode()) closeSheets(false);
        commit({ save: false });
    }
    // Keep the PANIC game fitted if the window changes shape mid-game
    if (marbleOverlay.classList.contains('show')) refitPanicGame();
});
if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => {
        buildBulbs();
        if (sizeWheelCanvas() && !isSpinning) redraw();
        refreshPopRect();
    }).observe(wheelStage);
}


/* ══════════════════════════════════════
   Storage
══════════════════════════════════════ */
let saveWarned = false;
function saveRefused() {
    if (saveWarned) return;
    saveWarned = true;
    showToast("This browser isn't saving your table — it will be gone if you reload.", null);
}

/* Another tab on the same table saved. Idle, this one takes that table, so
   two tabs converge on the latest change instead of each overwriting the
   other's work unseen. Mid-spin or mid-event it carries on: its own save
   lands when the spin ends, and the other tab takes that one. */
window.addEventListener('storage', e => {
    if (e.key !== 'spinpage' && e.key !== null) return;
    if (isSpinning || isBusy || drag.active) return;
    loadState();
    syncSettings();
    sliceWeights = null;
    if (names.length < 2 && autoSpin) setAutoSpin(false);
    commit({ save: false });
    showToast('Updated from another tab.', null, { quiet: true });
});

/* ══════════════════════════════════════
   Init
══════════════════════════════════════ */
// The Settings controls, from state: at boot, and when another tab saves.
function syncSettings() {
    noisToggle.checked       = noisEnabled;
    powerUpToggle.checked    = powerUpsEnabled;
    panicToggle.checked      = panicEnabled;
    popOffToggle.checked     = popOffEnabled;
    windBackToggle.checked   = windBackEnabled;
    goblinToggle.checked     = goblinEnabled;
    soundToggle.checked      = soundOn;
    riggedToggle.checked     = riggedEnabled;
    if (document.activeElement !== riggedInput) riggedInput.value = riggedValue;
    displaySlider.value      = displayDuration / 1000;
    displayDuration          = parseFloat(displaySlider.value) * 1000;   // honor step snapping
    displayValEl.textContent = displaySlider.value + 's';
    displaySlider.setAttribute('aria-valuetext', displaySlider.value + ' seconds');
    autoDisplayToggle.checked = autoDisplay;
    displayManual.hidden      = autoDisplay;
    showChaos();
    applyCalm();
}
resizeFire(); resizeOverlay();
loadState();
syncSettings();
buildBulbs();
sizeWheelCanvas();
syncViewport();
lastLayout = layout();
render();
if (document.fonts && document.fonts.ready) {
    // The face is cached, so repaint it once the label font has arrived —
    // and again whenever another subset arrives (a name with Þ or Ł in it).
    const repaint = () => { faceKey = ''; if (!isSpinning) redraw(); };
    document.fonts.ready.then(repaint);
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', repaint);
}
// Offline after the first visit (sw.js). Not from a file: there is nothing
// to install there, and the page works from disk as it always has.
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
// Dragged to a sharper screen at the same CSS size: the ResizeObserver
// doesn't fire, so watch the pixel ratio itself.
(function watchDpr() {
    if (!window.matchMedia) return;
    const mq = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    const on = () => { mq.removeEventListener ? mq.removeEventListener('change', on) : mq.removeListener(on);
                       if (sizeWheelCanvas() && !isSpinning) redraw(); watchDpr(); };
    mq.addEventListener ? mq.addEventListener('change', on) : mq.addListener(on);
})();
