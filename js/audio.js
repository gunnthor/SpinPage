/* ══════════════════════════════════════
   Audio
   ─────────────────────────────────────
   Everything is synthesized; nothing is downloaded. Three layers:

     the desk        - one output every sound goes through (glue compressor,
                       then a soft ceiling), and two rooms to send it to
     the instruments - struck things (pegs, wood, metal, mallets, bells,
                       coins) baked once into buffers, plus tones, air,
                       brass and a voice built live
     the sounds      - play...(), one per moment in the app

   Random numbers here come from rnd(), never Math.random(), so whether
   sound is on can't touch the sequence the draws are made from.
══════════════════════════════════════ */
let audioCtx = null;

function ensureAudio() {
    if (!soundOn) return;                    // muted: don't even wake the context
    try {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            // Rooms and instruments take a moment to build: do it now, while
            // names are being typed, rather than on top of the first winner.
            setTimeout(() => { if (soundOn) try { warmAudio(); } catch (e) {} }, 300);
        }
        if (audioCtx.state !== 'running') audioCtx.resume();
        if (desk) desk.out.gain.setTargetAtTime(1, audioCtx.currentTime, 0.01);
    } catch (e) { audioCtx = null; }         // no Web Audio: play silently
}

// Muting: anything still ringing fades at once. The context keeps running,
// because suspending it would queue sounds up and fire them all on unmute.
function hushAudio() {
    if (audioCtx && desk) desk.out.gain.setTargetAtTime(0, audioCtx.currentTime, 0.02);
}

// Every sound asks this first, so muting also stops new ones at the source.
function sfx() { return !!audioCtx && soundOn; }

let rndState = 0x2f6e2b1;
function rnd() {
    rndState ^= rndState << 13; rndState ^= rndState >>> 17; rndState ^= rndState << 5;
    return (rndState >>> 0) / 4294967296;
}
function vary(amount) { return 1 + (rnd() * 2 - 1) * amount; }

/* ------------------------------------------------------------------
   The desk
------------------------------------------------------------------ */
let desk = null;

function getDesk() {
    if (desk) return desk;
    const mix  = audioCtx.createGain();
    const comp = audioCtx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 3;
    comp.attack.value = 0.006; comp.release.value = 0.18;
    // Straight through up to 0.6, then bending towards 0.95: a pile-up of
    // sounds gets rounder rather than crackling.
    const lid = audioCtx.createWaveShaper(), curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
        const x = (i / 1024 - 1) * 2, a = Math.abs(x);
        curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35));
    }
    lid.curve = curve;
    const pre = audioCtx.createGain(); pre.gain.value = 0.5;   // the curve spans -2..2
    const out = audioCtx.createGain();
    mix.connect(comp); comp.connect(pre); pre.connect(lid); lid.connect(out); out.connect(audioCtx.destination);

    const space = (seconds, dark, level) => {
        const c = audioCtx.createConvolver(), g = audioCtx.createGain();
        c.buffer = makeRoom(seconds, dark); g.gain.value = level;
        c.connect(g); g.connect(mix);
        return c;
    };
    desk = { mix, out, hall: space(2.2, 0.5, 0.9), room: space(0.35, 0.35, 0.9) };
    return desk;
}

// A room is a few distinct early bounces, then a tail that gets darker as it
// dies, because air and walls eat the top end first. (Plain fading noise,
// with neither, is what makes a synthetic reverb hiss.)
function makeRoom(seconds, dark) {
    const sr = audioCtx.sampleRate, len = Math.floor(sr * seconds);
    const buf = audioCtx.createBuffer(2, len, sr);
    const gap = Math.min(0.018, seconds * 0.04);
    for (let ch = 0; ch < 2; ch++) {
        const d = buf.getChannelData(ch);
        let lp = 0;
        for (let i = Math.floor(gap * sr); i < len; i++) {
            const u = i / len;
            lp += (rnd() * 2 - 1 - lp) * (dark * Math.pow(1 - u, 1.5) + 0.03);
            d[i] = lp * Math.pow(10, -3 * u) * Math.min(1, (i / sr - gap) / 0.01);
        }
        for (let k = 0; k < 7; k++) {
            d[Math.floor((0.004 + gap * (0.3 + k * 0.55 + rnd() * 0.4)) * sr)] += (k % 2 ? -1 : 1) * 0.5 * Math.pow(0.75, k);
        }
    }
    return buf;                              // the convolver evens out the level
}

// Send a voice to the desk: placed left to right, with some of it to a room.
function route(node, { pan = 0, hall = 0, room = 0 } = {}) {
    const d = getDesk();
    if (pan) {
        const p = audioCtx.createStereoPanner();
        p.pan.value = Math.max(-1, Math.min(1, pan));
        node.connect(p); node = p;
    }
    node.connect(d.mix);
    [[hall, d.hall], [room, d.room]].forEach(([amount, to]) => {
        if (!amount) return;
        const g = audioCtx.createGain(); g.gain.value = amount;
        node.connect(g); g.connect(to);
    });
}

// Up to `level` in `attack`, hold, then an even fade: natural decay is
// exponential, so everything here is.
function shape(param, t, level, attack, dur, hold) {
    param.setValueAtTime(0.0001, t);
    param.exponentialRampToValueAtTime(level, t + attack);
    if (hold) param.setValueAtTime(level, t + attack + hold);
    param.exponentialRampToValueAtTime(0.0003, t + dur);
}

/* ------------------------------------------------------------------
   Struck things
   ------------------------------------------------------------------
   Hit something and it rings at a handful of pitches of its own, the high
   ones dying first, with a knock from the contact on top. Which pitches, and
   how fast they die, is the whole difference between wood, brass and glass:
   each row of modes is [frequency, strength, seconds to silence].

   Pitched ones (base) are played at any note by changing the speed.
------------------------------------------------------------------ */
const STRUCK = {
    // leather flapper on a wheel pin, and the fatter one that ends a slice
    peg:    { takes: 8, knock: 0.9, modes: [[430, 0.5, 0.13], [960, 0.75, 0.085], [1780, 0.55, 0.055], [3150, 0.5, 0.034], [5300, 0.34, 0.02]] },
    slice:  { takes: 6, knock: 0.9, modes: [[196, 0.6, 0.19], [330, 0.65, 0.15], [720, 0.85, 0.11], [1390, 0.6, 0.065], [2600, 0.45, 0.036], [4700, 0.3, 0.02]] },
    wood:   { takes: 4, knock: 0.6, modes: [[240, 0.6, 0.2], [415, 1, 0.17], [905, 0.7, 0.1], [1650, 0.45, 0.06], [2900, 0.25, 0.03]] },
    latch:  { takes: 4, knock: 0.5, modes: [[620, 0.4, 0.07], [1320, 0.6, 0.1], [2210, 0.5, 0.08], [3460, 0.3, 0.055], [5120, 0.15, 0.03]] },
    clank:  { takes: 4, knock: 0.4, modes: [[410, 0.6, 0.4], [733, 0.7, 0.45], [1187, 0.6, 0.4], [1790, 0.4, 0.28], [2655, 0.25, 0.2], [4010, 0.12, 0.12]] },
    coin:   { takes: 5, knock: 0.2, modes: [[3120, 0.6, 0.38], [3151, 0.35, 0.36], [5230, 0.45, 0.25], [7870, 0.2, 0.13]] },
    mallet: { takes: 1, knock: 0.1, base: 523.25, modes: [[1, 1, 1.3], [3.93, 0.34, 0.3], [9.2, 0.14, 0.08]] },
    bell:   { takes: 1, knock: 0.05, base: 1046.5, modes: [[1, 0.8, 2.2], [1.0025, 0.5, 2.2], [2, 0.3, 1.4], [2.76, 0.28, 1], [5.4, 0.2, 0.5]] },
    gong:   { takes: 1, knock: 0.2, base: 660, modes: [[0.5, 0.35, 1.6], [1, 0.9, 1.5], [1.004, 0.5, 1.5], [1.19, 0.4, 1.1], [2, 0.45, 0.8], [2.74, 0.35, 0.6], [3.76, 0.2, 0.35]] }
};
const baked = {};

function bake(name) {
    if (baked[name]) return baked[name];
    const { takes, knock, base = 1, modes } = STRUCK[name];
    const sr = audioCtx.sampleRate, len = Math.ceil(sr * (Math.max(...modes.map(m => m[2])) + 0.01));
    baked[name] = Array.from({ length: takes }, () => {
        const buf = audioCtx.createBuffer(1, len, sr), d = buf.getChannelData(0);
        const loose = takes > 1 ? 1 : 0;     // no two pegs are quite the same peg
        for (const [f, amp, ring] of modes) {
            // A decaying sine by recurrence: no Math.sin per sample.
            const w = 2 * Math.PI * f * base * vary(0.03 * loose) / sr;
            const r = Math.pow(10, -3 / (ring * sr)), c = 2 * r * Math.cos(w), rr = r * r;
            let y1 = 0, y0 = Math.sin(w) * r * amp * vary(0.25 * loose);
            for (let i = 1; i < len; i++) { d[i] += y0; const y = c * y0 - rr * y1; y1 = y0; y0 = y; }
        }
        let lp = 0;
        for (let i = 0; i < sr * 0.008; i++) {
            lp += (rnd() * 2 - 1 - lp) * 0.65;
            d[i] += lp * knock * Math.exp(-i / (sr * 0.0012)) * Math.min(1, i / 8);
        }
        let peak = 0;
        for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i]));
        for (let i = 0; i < len; i++) d[i] /= peak;
        return buf;
    });
    return baked[name];
}

// f = the note for a pitched one; rate = speed for the rest. dur cuts the
// ring short.
function strike(name, t, level, { f, rate = 1, dur, ...where } = {}) {
    const takes = bake(name), src = audioCtx.createBufferSource(), g = audioCtx.createGain();
    src.buffer = takes[Math.floor(rnd() * takes.length)];
    src.playbackRate.value = f ? f / STRUCK[name].base : rate;
    g.gain.setValueAtTime(level, t);
    src.connect(g); route(g, where);
    src.start(t);
    if (dur) { g.gain.exponentialRampToValueAtTime(level * 0.003, t + dur); src.stop(t + dur + 0.01); }
}

function mallet(t, f, dur, level, pan) { strike('mallet', t, level, { f, dur, pan, hall: 0.22 }); }
function bell(t, f, dur, level, pan)   { strike('bell', t, level, { f, dur, pan, hall: 0.4 }); }

/* ------------------------------------------------------------------
   Tones, air, brass, voice
------------------------------------------------------------------ */
// f slides to `to` over `glide`. wobble = [times a second, depth in Hz].
function tone(t, f, dur, level, { to, glide = dur * 0.6, type = 'sine', attack = 0.004, hold, lp, lpTo, q = 0.7, wobble, detune = 0, ...where } = {}) {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.detune.value = detune;
    o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + glide);
    if (wobble) {
        const l = audioCtx.createOscillator(), lg = audioCtx.createGain();
        l.frequency.value = wobble[0]; lg.gain.value = wobble[1];
        l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + 0.05);
    }
    shape(g.gain, t, level, attack, dur, hold);
    if (lp) {
        const filt = audioCtx.createBiquadFilter();
        filt.type = 'lowpass'; filt.Q.value = q;
        filt.frequency.setValueAtTime(lp, t);
        if (lpTo) filt.frequency.exponentialRampToValueAtTime(lpTo, t + dur);
        o.connect(filt); filt.connect(g);
    } else o.connect(g);
    route(g, where);
    o.start(t); o.stop(t + dur + 0.03);
}

// Weight: a low note falling away fast. A phone speaker can't play it, so
// two octaves up there is a short knock that it can: the same shape, and the
// ear fills in the bottom.
function thump(t, from, to, dur, level, pan) {
    tone(t, from, dur, level * 0.8, { to, pan });
    tone(t, from * 4.2, dur * 0.45, level * 0.42, { to: to * 4.2, glide: dur * 0.2, type: 'triangle', attack: 0.002, pan });
}

let noiseBuffer = null;
function getNoiseBuffer() {
    if (!noiseBuffer) {
        const len = Math.floor(audioCtx.sampleRate * 2);
        noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
        const d = noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = rnd() * 2 - 1;
    }
    return noiseBuffer;
}

// Filtered noise: whooshes, scrapes, splashes. The filter can travel to
// `to`, and on to `then`.
function air(t, dur, f, level, { to, then, peak = 0.5, q = 0.8, type = 'bandpass', attack = 0.002, ...where } = {}) {
    const src = audioCtx.createBufferSource(), filt = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
    src.buffer = getNoiseBuffer(); src.loop = true;
    filt.type = type; filt.Q.value = q;
    filt.frequency.setValueAtTime(f, t);
    if (to) filt.frequency.exponentialRampToValueAtTime(to, t + dur * peak);
    if (then) filt.frequency.exponentialRampToValueAtTime(then, t + dur);
    shape(g.gain, t, level, attack, dur);
    src.connect(filt); filt.connect(g); route(g, where);
    src.start(t, rnd() * 1.5); src.stop(t + dur + 0.03);
}

// Brass section: three players slightly out with each other, scooping up into
// the note, opening as they lean on it. No resonance on the filter: that
// squelch is what says "synthesizer".
function brass(t, f, dur, level, pan, bright = 1) {
    const filt = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
    filt.type = 'lowpass'; filt.Q.value = 0.6;
    filt.frequency.setValueAtTime(f * 1.5, t);
    filt.frequency.exponentialRampToValueAtTime(Math.min(f * 10 * bright, 9000), t + 0.06);
    filt.frequency.exponentialRampToValueAtTime(f * 3, t + dur);
    shape(g.gain, t, level, 0.022, dur, dur * 0.4);
    filt.connect(g); route(g, { pan, hall: 0.3 });
    [[-9, 'sawtooth'], [1, 'sawtooth'], [10, 'sawtooth'], [0, 'triangle']].forEach(([cents, type]) => {
        const o = audioCtx.createOscillator(), og = audioCtx.createGain();
        o.type = type; og.gain.value = type === 'triangle' ? 0.6 : 0.4;
        o.frequency.value = f;
        o.detune.setValueAtTime(cents - 45, t);
        o.detune.linearRampToValueAtTime(cents, t + 0.045);
        o.connect(og); og.connect(filt);
        o.start(t); o.stop(t + dur + 0.03);
    });
}

// A small creature's throat: a rasping source through three resonances that
// move from one vowel to another.
const VOWEL = { ee: [420, 2700, 3500], eh: [800, 2250, 3200], ah: [1050, 1650, 3100], oo: [430, 1000, 2700] };
function voice(t, dur, f0, f1, level, from, to, where) {
    const g = audioCtx.createGain();
    shape(g.gain, t, level, Math.min(0.02, dur * 0.2), dur, dur * 0.35);
    const o = audioCtx.createOscillator(), breath = audioCtx.createBufferSource(), bg = audioCtx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const rasp = audioCtx.createOscillator(), rg = audioCtx.createGain();
    rasp.frequency.value = 38 + rnd() * 14; rg.gain.value = f0 * 0.09;
    rasp.connect(rg); rg.connect(o.frequency);
    breath.buffer = getNoiseBuffer(); breath.loop = true; bg.gain.value = 0.25;
    breath.connect(bg);
    VOWEL[from].forEach((hz, i) => {
        const bp = audioCtx.createBiquadFilter(), fg = audioCtx.createGain();
        bp.type = 'bandpass'; bp.Q.value = 5 + i * 2;
        bp.frequency.setValueAtTime(hz, t);
        bp.frequency.exponentialRampToValueAtTime(VOWEL[to][i], t + dur);
        fg.gain.value = [2.4, 1.6, 0.8][i];
        o.connect(bp); bg.connect(bp); bp.connect(fg); fg.connect(g);
    });
    route(g, where);
    [o, rasp].forEach(n => { n.start(t); n.stop(t + dur + 0.03); });
    breath.start(t, rnd()); breath.stop(t + dur + 0.03);
}

function warmAudio() {
    getDesk(); getNoiseBuffer();
    Object.keys(STRUCK).forEach(bake);
}

// Many machines can stop inside the same few milliseconds: one sound of a
// kind per window is plenty, and keeps a big table from turning to mush.
const lastPlayed = {};
function throttled(key, sec) {
    const now = audioCtx.currentTime;
    if (now - (lastPlayed[key] ?? -1) < sec) return true;
    lastPlayed[key] = now;
    return false;
}

// C major pentatonic, two octaves up from C5: anything climbing it sounds
// like progress.
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093];

function coins(t, count, spread, level) {
    for (let i = 0; i < count; i++) {
        // They thin out as the last few land.
        const at = t + spread * Math.pow((i + rnd()) / count, 1.4);
        strike('coin', at, level * (0.5 + rnd() * 0.5), { rate: 0.8 + rnd() * 0.5, pan: (rnd() * 2 - 1) * 0.8, hall: 0.15 });
    }
}

// The hit under a big chord: weight, a crack, and a cymbal breathing out.
function impact(t, level = 1) {
    thump(t, 150, 46, 0.5, 0.75 * level);
    strike('wood', t, 0.35 * level, { rate: 0.7, hall: 0.2 });
    air(t, 1.1, 10000, 0.2 * level, { to: 6000, peak: 1, q: 0.5, hall: 0.3 });
}

/* ------------------------------------------------------------------
   The wheel
   ------------------------------------------------------------------
   Pegs are timed, not just triggered. A fast wheel passes two or three pegs
   between one frame and the next; clicking them all when the frame arrives
   makes a stutter at the screen's refresh rate. Here each one sounds at the
   moment the wheel actually crossed it, so flat out they run together into
   a purr that comes apart, evenly, into single clicks.
------------------------------------------------------------------ */
const PEG_LOOKAHEAD = 0.028;     // seconds: enough to place a click inside the last frame
let pegSync = null;              // audio clock minus page clock, smoothed

function pegTime(ms) {
    const off = audioCtx.currentTime - performance.now() / 1000;
    // The audio clock moves in steps, so follow it slowly; jump only if the
    // two have really come apart (a hidden tab, a suspended context).
    pegSync = pegSync === null || Math.abs(off - pegSync) > 0.06 ? off : pegSync + (off - pegSync) * 0.05;
    return Math.max(audioCtx.currentTime, pegSync + ms / 1000 + PEG_LOOKAHEAD);
}

// The wheel went from rot0 to rot1 between page times t0 and t1.
function playPegs(rot0, rot1, t0, t1, ring) {
    if (!sfx() || rot0 === rot1) return;
    const dt = Math.max(t1 - t0, 1);
    // 0.03 rad/ms is about a full-blooded flick, where the tone tops out.
    const speed = Math.min(Math.abs(rot1 - rot0) / dt / 0.03, 1);
    wheelAir(speed);
    const pegs = pegsCrossed(rot0, rot1, ring.arc);
    // A jump (an event skipped to its end) is one click, not a volley.
    (pegs.length > 12 ? pegs.slice(-1) : pegs).forEach(({ k, u }) => {
        playTick(isAccentPeg(k, ring.per), pegTime(t0 + u * dt), speed);
    });
}

// speed 0 = crawling, 1 = flat out. A fast click is small, tight and high; a
// slow one is given its full ring, its weight and the room around it. That
// contrast is what makes the last few land. accent = a whole slice went by.
function playTick(accent, t, speed) {
    const slow  = Math.pow(1 - speed, 3);
    const level = (accent ? 0.75 : 0.42) * (0.3 + 0.7 * slow) * vary(0.12);
    strike(accent ? 'slice' : 'peg', t, level, {
        rate: (1.2 - 0.26 * slow) * vary(0.025),
        dur:  0.03 + 0.17 * slow,
        room: 0.1 + 0.3 * slow
    });
    // Slow enough to hear it, the flapper slaps back against the pin.
    if (speed < 0.12) strike('peg', t + 0.028 + rnd() * 0.01, level * 0.22, { rate: 1.25, dur: 0.05, room: 0.2 });
}

// The air a turning wheel drags with it. Every frame pushes its own ending a
// little further off, so when frames stop coming, for whatever reason, it
// fades by itself: nothing has to remember to turn it off.
let rush = null;
function wheelAir(speed) {
    const now = audioCtx.currentTime;
    if (!rush) {
        const src = audioCtx.createBufferSource(), bp = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
        src.buffer = getNoiseBuffer(); src.loop = true;
        bp.type = 'bandpass'; bp.Q.value = 0.7; bp.frequency.value = 250;
        g.gain.value = 0;
        src.connect(bp); bp.connect(g); route(g);
        const mine = rush = { src, bp, g };
        src.onended = () => { if (rush === mine) rush = null; };
        src.start(now);
    }
    const { src, bp, g } = rush;
    g.gain.cancelScheduledValues(now);
    g.gain.setTargetAtTime(0.16 * Math.pow(speed, 1.3), now, 0.05);
    g.gain.setTargetAtTime(0, now + 0.12, 0.08);
    bp.frequency.setTargetAtTime(220 + 900 * speed, now, 0.06);
    src.stop(now + 0.8);
}

// Letting it go: the heave, and the air it moves. power 0..1.
function playLaunch(power) {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.005;
    strike('latch', t, 0.2 + 0.1 * power, { rate: 0.8, room: 0.3 });
    thump(t + 0.01, 120, 52, 0.28, 0.26 + 0.3 * power);
    air(t, 0.5 + 0.25 * power, 320, 0.34 + 0.3 * power,
        { to: 1700 + 1700 * power, then: 480, peak: 0.45, attack: 0.16, hall: 0.12 });
}

/* -- Illegal spin: the game-show "wrong", then the stamp comes down -- */
function playBuzzer() {
    if (!sfx()) return;
    const t0 = audioCtx.currentTime + 0.01;
    [[0, 0.16], [0.2, 0.42]].forEach(([at, dur]) => {
        [116.54, 123.47, 233.08].forEach((f, i) => tone(t0 + at, f, dur, [0.14, 0.14, 0.12][i],
            { type: 'sawtooth', attack: 0.008, hold: dur * 0.7, lp: 2600, room: 0.25 }));
    });
}

function playStampSound() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.005;
    thump(t, 130, 40, 0.42, 0.8);
    strike('wood', t, 0.7, { rate: 0.62, room: 0.5 });
    air(t, 0.09, 1500, 0.8, { q: 0.5, room: 0.4 });              // rubber on paper
}

/* -- Wind-back --
   A ratchet letting go, then the wheel groaning backwards against it.
   The peg clicks carry the clatter on their own, so these two only have
   to supply the mechanism underneath them. */
function playWindBack() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.005;
    strike('clank', t, 0.4, { rate: 0.75, dur: 0.35, hall: 0.25 });
    strike('latch', t, 0.45, { room: 0.4 });
    [0.05, 0.095, 0.135, 0.17].forEach((at, i) => strike('latch', t + at, 0.22 - i * 0.035, { rate: 1.15 - i * 0.06, room: 0.3 }));
    // old timber under strain: two strands, wobbling out of step
    tone(t + 0.02, 196, 1.65, 0.2, { to: 55, glide: 1.5, type: 'sawtooth', attack: 0.12, hold: 0.75, lp: 1100, lpTo: 170, q: 2.5, wobble: [6.5, 8], pan: -0.2, hall: 0.2 });
    tone(t + 0.02, 197.5, 1.65, 0.16, { to: 57, glide: 1.45, type: 'sawtooth', attack: 0.12, hold: 0.75, lp: 900, lpTo: 150, q: 2.5, wobble: [9.1, 11], pan: 0.2, hall: 0.2 });
}

/* -- The shove --
   What the wind-back is given to send it the other way. */
function playShove() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.005;
    thump(t, 170, 44, 0.45, 0.7);
    air(t, 0.7, 260, 0.42, { to: 3000, then: 600, peak: 0.5, attack: 0.18, hall: 0.25 });
    tone(t, 70, 0.6, 0.14, { to: 560, glide: 0.45, type: 'sawtooth', attack: 0.12, lp: 900, lpTo: 3200, hall: 0.2 });
}

/* -- The gremlin --
   Him landing on the rim, one grunt per shove, and the laugh he leaves on.
   The shoves stay deliberately quiet: the peg ticks are the star of a creep
   this slow, and a grunt on top of each one is enough to tell you the wheel
   isn't moving on its own. */
function playGoblinArrive() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.005;
    thump(t, 150, 42, 0.34, 0.6);
    strike('wood', t, 0.45, { rate: 0.8, room: 0.4 });
    // a squeal sliding UP, which is the wrong direction for anything friendly
    voice(t + 0.05, 0.2, 230, 560, 0.3, 'oo', 'ee', { hall: 0.25 });
    voice(t + 0.24, 0.24, 580, 420, 0.24, 'ee', 'ah', { hall: 0.25 });
}

function playGoblinShove(kind) {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.005;
    const heave = kind === 'release', snatch = kind === 'gotcha', back = kind === 'tease';
    const hard  = heave || snatch;      // both are him yanking, not nudging
    // A normal shove falls away; the last heave pushes up, because he means it.
    const f0  = (back ? 170 : 215) * vary(0.1);
    const lvl = heave ? 0.34 : snatch ? 0.3 : back ? 0.2 : 0.17;
    voice(t, hard ? 0.34 : 0.2, f0, hard ? f0 * 1.55 : f0 * 0.68, lvl, back ? 'oo' : 'eh', hard ? 'ah' : 'oo', { hall: 0.12, room: 0.2 });
    // claws dragging along the rim
    air(t, hard ? 0.4 : 0.24, hard ? 1200 : 1900, hard ? 0.2 : 0.1, { to: hard ? 3200 : 1100, peak: 0.6, q: 1.6, attack: 0.03, room: 0.3 });
    if (hard) strike('wood', t + 0.02, 0.35, { rate: 0.9, room: 0.3 });
}

/* Him taking his hands off: claws unhooking from the rim, and the little
   ring of a wheel left to its own devices. Deliberately small: the point of
   the fake stop is that nothing is happening. */
function playGoblinLetGo() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.005;
    [0, 0.035, 0.08].forEach((at, i) => strike('peg', t + at, 0.14 - i * 0.03, { rate: 1.5 + i * 0.15, dur: 0.04, room: 0.3 }));
    strike('bell', t + 0.03, 0.05, { f: 1108.7, dur: 0.8, hall: 0.5 });
}

// A laugh is a rhythm, not a tone: short syllables tumbling down in pitch,
// each with an "h" pushed out in front of it. Four is a snigger, eight is
// the one he leaves on.
function playGoblinCackle(count) {
    if (!sfx()) return;
    const n = count || (7 + Math.floor(rnd() * 3));
    let t = audioCtx.currentTime + 0.01;
    for (let i = 0; i < n; i++) {
        const u = i / Math.max(n - 1, 1), last = i === n - 1 && n > 5;
        const f = 520 * Math.pow(0.9, i) * vary(0.06), dur = last ? 0.24 : 0.085 + rnd() * 0.03;
        const pan = Math.sin(i * 1.3) * 0.25;
        air(t, 0.05, 2300, 0.09 * (1 - u * 0.4), { q: 0.7, attack: 0.02, pan });
        voice(t + 0.028, dur, f * 1.18, f * (last ? 0.6 : 0.86), 0.32 * (1 - u * 0.4), 'eh', last ? 'oo' : 'ah', { pan, hall: 0.28 });
        t += dur + 0.055 + rnd() * 0.02;
    }
}

/* ------------------------------------------------------------------
   Winner fanfare
   ------------------------------------------------------------------
   For a decided PANIC game: a rising call on mallets and brass, a C major
   chord with the 9th in it (which is what stops it sounding like a doorbell),
   a run of bells over the top, and coins falling after it.

   windowMs = how long the result is up for. Big tables autospin through in
   600ms, so the tail is trimmed rather than left ringing over the next spin.
------------------------------------------------------------------ */
function playFanfare(windowMs) {
    if (!sfx()) return;
    const t0   = audioCtx.currentTime + 0.02;
    const room = Math.max(600, windowMs || 2000);
    const full = room >= 1200;

    impact(t0, 0.6);
    [392.00, 523.25, 659.25, 783.99].forEach((f, i) => {
        const t = t0 + i * 0.09, pan = i % 2 ? 0.28 : -0.28;
        mallet(t, f * 2, 0.6, 0.26, pan);
        brass(t, f, 0.13, 0.13, pan);
    });

    const at = t0 + 0.38, hold = full ? 1.9 : 0.8;
    impact(at, 0.75);
    [130.81, 196.00, 261.63, 329.63, 392.00, 587.33].forEach((f, i) => brass(at, f, hold, i > 1 ? 0.21 : 0.08, (i - 2.5) * 0.16));
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => mallet(at + i * 0.035, f, 1.1, 0.34, (i - 2) * 0.25));
    [1046.5, 1174.7, 1318.5, 1568, 1760, 2093, 2349, 2637].forEach((f, i) => bell(at + 0.1 + i * 0.04, f, full ? 1.1 : 0.5, 0.12, (i / 7 - 0.5) * 1.2));
    if (full) coins(at + 0.35, 16, Math.min(1.4, room / 1000 - 0.45), 0.11);
}

/* ------------------------------------------------------------------
   The reveal
   ------------------------------------------------------------------
   The wheel stops and the name comes up. Three beats, timed to the
   nameplate rising (340ms, with an overshoot):

     lock    - the wheel dropping into place: wood, weight and a latch
     swoosh  - air rushing up as the plate rises
     ta-DAA  - a pickup note, then a big D major add9 on brass, with
               mallets and bells strummed up it, glitter falling after

   A pick past the winner slots gets the same lock and swoosh but a
   lighter "ding-ding", so the room can hear a winner without looking.
   The PANIC results keep the C major fanfare above, so the two moments
   never sound alike.
------------------------------------------------------------------ */
// windowMs = how long the plate is up: a fast autospin trims the tail.
// pick = which pick it is, so a draft moves instead of repeating itself: each
// winner lands a step higher than the last, and the ding-dings walk a tune.
const WIN_LIFT = [0, 2, 4, 5, 7];
const PICK_TUNE = [[880, 1174.66], [987.77, 1318.51], [1174.66, 1479.98], [987.77, 1174.66], [880, 1479.98], [1174.66, 1760], [1318.51, 1479.98], [880, 1318.51]];
function playReveal(windowMs, winner, pick = 1) {
    if (!sfx()) return;
    const t0   = audioCtx.currentTime + 0.01;
    const room = Math.max(600, windowMs || 2000);
    const full = room >= 1200;
    const hit  = t0 + 0.17;                  // the plate is all but up

    strike('slice', t0, 0.7, { rate: 0.8, room: 0.45 });
    thump(t0, 170, 62, 0.2, 0.45);
    strike('latch', t0 + 0.045, 0.28, { room: 0.35 });
    air(t0 + 0.02, 0.28, 450, 0.2, { to: 4200, peak: 0.55, attack: 0.13, hall: 0.15 });

    if (!winner) {
        // Ding-ding: always upwards, on mallets with a bell over each.
        PICK_TUNE[(pick - 1) % PICK_TUNE.length].forEach((f, i) => {
            const t = hit + i * 0.12, pan = i ? 0.2 : -0.2;
            mallet(t, f, full ? 1 : 0.5, 0.42, pan);
            bell(t, f, full ? 1.3 : 0.5, 0.13, pan);
        });
        [293.66, 440].forEach((f, i) => brass(hit + 0.12, f, full ? 0.8 : 0.4, 0.05, i ? 0.2 : -0.2, 0.5));
        return;
    }

    const up = Math.pow(2, WIN_LIFT[Math.min(pick, WIN_LIFT.length) - 1] / 12);
    brass(hit - 0.12, 440 * up, 0.1, 0.13, -0.15);
    mallet(hit - 0.12, 880 * up, 0.3, 0.2, -0.15);
    impact(hit, 0.65);
    const hold = full ? 1.8 : 0.75;
    [146.83, 220, 293.66, 369.99, 440, 659.25].forEach((f, i) => brass(hit, f * up, hold, i > 1 ? 0.17 : 0.08, (i - 2.5) * 0.17));
    [587.33, 739.99, 880, 1174.66, 1479.98].forEach((f, i) => mallet(hit + i * 0.03, f * up, 1.1, 0.34, (i - 2) * 0.25));
    [1174.66, 1479.98, 1760].forEach((f, i) => bell(hit + 0.06 + i * 0.05, f * up, full ? 1.8 : 0.8, 0.2, (i - 1) * 0.4));

    // Glitter over the tail, side to side: falling for one winner, rising
    // for the next.
    if (full) {
        const fall = [2349.3, 2217.5, 1760, 1480, 1318.5, 1174.7, 880];
        if (pick % 2 === 0) fall.reverse();
        const span = Math.min(1, room / 1000 - 0.5);
        fall.forEach((f, i) => bell(hit + 0.34 + i * span / fall.length, f * up, 0.8, 0.11 - i * 0.005, i % 2 ? 0.5 : -0.5));
    }
}

/* -- Pop-off: off the hub, around the room, and back on -- */
function playPopSound() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.005;
    // a cork, a spring let go, and the air after it
    tone(t, 190, 0.13, 0.6, { to: 900, glide: 0.07 });
    strike('clank', t, 0.4, { rate: 1.1, hall: 0.25 });
    tone(t + 0.04, 330, 0.6, 0.2, { to: 210, glide: 0.55, type: 'triangle', wobble: [23, 70], hall: 0.25 });
    air(t, 0.45, 600, 0.4, { to: 3000, then: 800, peak: 0.3, attack: 0.02, hall: 0.2 });
}

function playClank() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.003;
    strike('clank', t, 0.4, { rate: 0.9 + rnd() * 0.35, pan: rnd() - 0.5, room: 0.4 });
    strike('wood', t, 0.35, { rate: 1.1, room: 0.3 });
}

// Heavy, wooden landing when the wheel meets the floor.
function playThud() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.003;
    thump(t, 115, 36, 0.42, 0.7);
    strike('wood', t, 0.75, { rate: 0.8, room: 0.5 });
    strike('clank', t + 0.01, 0.1, { rate: 0.6, dur: 0.3, room: 0.3 });
}

// Low looping rumble while it rolls, tracked to how fast it is going.
function startRumble() {
    if (!sfx() || popOff.rumble) return;
    const src = audioCtx.createBufferSource(), lp = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
    src.buffer = getNoiseBuffer(); src.loop = true;
    src.playbackRate.value = 0.6;
    lp.type = 'lowpass'; lp.frequency.value = 230; lp.Q.value = 1.5;
    g.gain.value = 0;
    src.connect(lp); lp.connect(g); route(g, { room: 0.3 });
    src.start();
    popOff.rumble = { src, g };
}

function setRumble(speed) {
    if (!popOff.rumble) return;
    const target = Math.min(Math.abs(speed) * 0.5, 0.5);
    popOff.rumble.g.gain.setTargetAtTime(target, audioCtx.currentTime, 0.04);
}

function stopRumble() {
    if (!popOff.rumble) return;
    const { src, g } = popOff.rumble;
    popOff.rumble = null;
    try {
        g.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
        src.stop(audioCtx.currentTime + 0.3);
    } catch (err) {}
}

function playReseatSound() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.003;
    thump(t, 150, 50, 0.34, 0.65);
    strike('slice', t, 0.6, { rate: 0.7, room: 0.5 });
    strike('latch', t + 0.07, 0.4, { room: 0.4 });
}

/* -- Strobe: the whine of a wheel going far too fast --
   The pitch tells the truth: it tracks the real speed and falls as the
   wheel slows. The filter goes along with the lie, opening up each time the
   wheel seems to run backwards, so every reversal you see is also a wah you
   hear. */
function startWhine() {
    if (!sfx() || strobe.whine) return;
    const now = audioCtx.currentTime;
    const lp = audioCtx.createBiquadFilter(), g = audioCtx.createGain();
    lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 4;
    g.gain.setValueAtTime(0, now);
    const oscs = [[1, 'sawtooth'], [1.006, 'sawtooth'], [0.5, 'triangle'], [0.502, 'triangle']].map(([mult, type]) => {
        const o = audioCtx.createOscillator();
        o.type = type; o.frequency.value = 300 * mult;
        o.connect(lp); o.start(now);
        return { o, mult };
    });
    lp.connect(g); route(g, { hall: 0.25 });
    strobe.whine = { oscs, lp, g };
}

function setWhine(speed, mix, swing) {
    if (!strobe.whine) return;
    const now = audioCtx.currentTime, f = 60 + speed * 9000;
    strobe.whine.oscs.forEach(({ o, mult }) => o.frequency.setTargetAtTime(f * mult, now, 0.03));
    strobe.whine.lp.frequency.setTargetAtTime(600 + 1500 * (1 - swing) / 2, now, 0.05);
    strobe.whine.g.gain.setTargetAtTime(0.09 * mix, now, 0.05);
}

function stopWhine() {
    if (!strobe.whine) return;
    const { oscs, g } = strobe.whine;
    strobe.whine = null;
    try {
        g.gain.setTargetAtTime(0, audioCtx.currentTime, 0.08);
        oscs.forEach(({ o }) => o.stop(audioCtx.currentTime + 0.6));
    } catch (err) {}
}

/* -- No One Is Safe --
   The fanfare's own brass, turned sour: two stabs on D, then a diminished
   chord that hangs while the wheel turns over to the drafted seats. Same
   voices and room as the win, so it sounds like the same show going wrong. */
function playSeatAlarm() {
    if (!sfx()) return;
    const t0 = audioCtx.currentTime + 0.02;
    [0, 0.21].forEach((at, i) => {
        [146.83, 220, 293.66].forEach(f => brass(t0 + at, f, 0.17, 0.14, i ? 0.2 : -0.2));
        thump(t0 + at, 110, 48, 0.18, 0.4);
    });
    const at = t0 + 0.46;
    impact(at);
    [146.83, 174.61, 207.65, 293.66, 349.23].forEach((f, i) => brass(at, f, 1.9, 0.12, (i - 2) * 0.2));
    strike('gong', at, 0.22, { f: 207.65, hall: 0.5 });
}

/* -- PANIC --
   The floor drops out: a hit, two blasts of a klaxon bending up, and a
   sub falling away under them. */
function playPanicSound() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.01;
    impact(t);
    [0, 0.32].forEach(at => {
        [[392, -0.25], [394.5, 0.25], [196, 0]].forEach(([f, pan]) => tone(t + at, f, 0.3, 0.2,
            { to: f * 1.42, glide: 0.16, type: 'sawtooth', attack: 0.015, hold: 0.2, lp: 4200, q: 1, pan, hall: 0.25 }));
    });
    tone(t, 110, 1.2, 0.16, { to: 34, glide: 1.1, attack: 0.01, hold: 0.3 });
    tone(t, 440, 1.2, 0.07, { to: 136, glide: 1.1, type: 'sawtooth', attack: 0.01, hold: 0.3, lp: 1400, lpTo: 400, hall: 0.2 });
}

/* -- The horse race -- */
// The call to the post, more or less: a bugle figure on the brass, then
// the bell as the gates open.
function playStartBell() {
    if (!sfx()) return;
    const t0 = audioCtx.currentTime + 0.03;
    [[392, 0, 0.12], [523.25, 0.12, 0.12], [659.25, 0.24, 0.12], [783.99, 0.36, 0.26],
     [659.25, 0.64, 0.11], [783.99, 0.75, 0.5]].forEach(([f, at, d]) => brass(t0 + at, f, d, 0.2, 0, 1.2));
    for (let i = 0; i < 6; i++) strike('gong', t0 + 1.25 + i * 0.085, i ? 0.17 : 0.26, { f: 1174.7, dur: i === 5 ? 1.2 : 0.4, hall: 0.25 });
    strike('clank', t0 + 1.25, 0.3, { rate: 0.8, dur: 0.3, room: 0.4 });      // the gates
}

// One hoof on turf: a dull thud and a scuff of dirt. Three and a gap is a
// gallop (the race keeps the rhythm).
function playHoofbeat(weight) {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.003 + rnd() * 0.006, pan = (rnd() - 0.5) * 0.4;
    thump(t, 115 * vary(0.1), 52, 0.11, 0.42 * weight, pan);
    strike('wood', t, 0.3 * weight, { rate: 0.95 * vary(0.1), dur: 0.07, pan });
    air(t, 0.05, 650 + rnd() * 400, 0.16 * weight, { type: 'lowpass', pan });
}

// A rail knocked flat: wooden knocks tumbling over each other, and dirt.
function playHurdleHit() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.005;
    [0, 0.055, 0.125, 0.17].forEach((at, i) => strike('wood', t + at, 0.6 - i * 0.13,
        { rate: (1.25 - i * 0.1) * vary(0.08), pan: (rnd() - 0.5) * 0.6, room: 0.35 }));
    air(t, 0.2, 600, 0.3, { q: 0.7, room: 0.2 });
}

// Home and safe: a note per place, climbing the scale as the safe seats
// fill, so the race sounds like it is getting somewhere.
function playFinishBell(rank) {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.01;
    const f = PENTA[Math.min(Math.max(rank, 1) - 1, PENTA.length - 1)];
    mallet(t, f, 0.9, 0.45, 0);
    bell(t, f, 1.3, 0.16, 0);
    mallet(t + 0.07, f * 1.5, 0.6, 0.16, 0.2);
}

/* -- Power-ups --
   Each one sounds like what it does: a hot seat climbs, a curse sinks,
   and a wildcard rattles the dice before it chimes. */
function playPowerUpSound(type) {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.01;
    if (type === 'cursed') {
        [783.99, 659.25, 554.37, 466.16].forEach((f, i) => mallet(t + i * 0.085, f, 0.6, 0.27, (1.5 - i) * 0.3));
        [233.08, 164.81].forEach((f, i) => tone(t + 0.3, f, 0.8, 0.13,
            { to: f * 0.67, glide: 0.75, type: 'sawtooth', attack: 0.06, hold: 0.15, lp: 900, lpTo: 220, q: 1.5, wobble: [5.5, 4], pan: i ? 0.3 : -0.3, hall: 0.35 }));
        return;
    }
    if (type === 'wildcard') {
        for (let i = 0; i < 9; i++) strike('wood', t + i * 0.034 + rnd() * 0.018, 0.2 + rnd() * 0.14, { rate: 2.1 + rnd() * 0.9, pan: rnd() - 0.5, room: 0.3 });
        [0, 1, 2].forEach(i => {
            const f = PENTA[2 + Math.floor(rnd() * 7)];
            mallet(t + 0.36 + i * 0.075, f, 0.7, 0.26, (i - 1) * 0.4);
            bell(t + 0.36 + i * 0.075, f, 0.8, 0.07, (i - 1) * 0.4);
        });
        return;
    }
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => mallet(t + i * 0.055, f, 0.7, 0.25, (i - 2) * 0.25));
    [1568, 2093].forEach((f, i) => bell(t + 0.28 + i * 0.05, f, 1.2, 0.11, i ? 0.3 : -0.3));
    air(t, 0.42, 600, 0.13, { to: 4500, peak: 0.75, attack: 0.25, hall: 0.2 });
}

/* -- The names --
   Adding a name is a little bubble that pops a note higher for every
   name on the wheel, so filling a table plays up a scale. Taking one off
   drops back down. */
function playAddPop(count) {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.005;
    const f = PENTA[Math.max(0, count - 1) % 8];
    tone(t, f * 0.45, 0.1, 0.3, { to: f, glide: 0.05, room: 0.15 });
    mallet(t + 0.018, f, 0.5, 0.2, 0);
}

function playRemovePop() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.005;
    tone(t, 520, 0.13, 0.32, { to: 170, glide: 0.09, room: 0.2 });
    strike('wood', t, 0.14, { rate: 1.5, dur: 0.06 });
}

/* -- The slot machines --
   The lever's ratchet and clunk, one whirr for every reel in the room,
   a clunk as each reel stops, a bell for a 7 (higher for the second), a
   drum roll under a last reel with two 7s showing, the sad trombone when
   it misses, and the payout when it doesn't. */
function playLeverPull() {
    if (!sfx()) return;
    const t = audioCtx.currentTime + 0.005;
    for (let i = 0; i < 5; i++) strike('latch', t + i * 0.027, 0.2 + i * 0.03, { rate: 0.95 + i * 0.05, room: 0.25 });
    thump(t + 0.15, 140, 55, 0.24, 0.6);
    strike('clank', t + 0.15, 0.32, { rate: 0.7, dur: 0.3, room: 0.4 });
}

let whirr = null;
function startReelWhirr() {
    if (!sfx() || whirr) return;
    const t = audioCtx.currentTime;
    const src = audioCtx.createBufferSource(), bp = audioCtx.createBiquadFilter();
    src.buffer = getNoiseBuffer(); src.loop = true;
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.8;
    // the symbols flapping past the window, ~26 a second
    const am = audioCtx.createGain(), lfo = audioCtx.createOscillator(), depth = audioCtx.createGain();
    am.gain.value = 0.55; depth.gain.value = 0.4;
    lfo.type = 'triangle'; lfo.frequency.value = 26;
    lfo.connect(depth); depth.connect(am.gain);
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(0.13, t + 0.17, 0.05);
    src.connect(bp); bp.connect(am); am.connect(g); route(g, { room: 0.25 });
    src.start(t); lfo.start(t);
    whirr = { src, lfo, g };
}

function stopReelWhirr() {
    if (!whirr) return;
    const { src, lfo, g } = whirr;
    whirr = null;
    try {
        const t = audioCtx.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(0, t, 0.04);
        src.stop(t + 0.3); lfo.stop(t + 0.3);
    } catch (e) {}
}

function playReelStop(reel) {
    if (!sfx() || throttled('reel', 0.035)) return;
    const t = audioCtx.currentTime + 0.003, pan = (reel - 1) * 0.35;
    thump(t, 170 - reel * 12, 70, 0.13, 0.3, pan);
    strike('slice', t, 0.6, { rate: 1.15 - reel * 0.06, pan, room: 0.35 });
    strike('latch', t + 0.012, 0.28, { rate: 0.9, pan, room: 0.25 });
}

function playSevenHold(sevens) {
    if (!sfx() || throttled('seven', 0.06)) return;
    const t = audioCtx.currentTime + 0.005, second = sevens >= 2;
    thump(t, 170, 70, 0.13, 0.35);
    strike('latch', t, 0.2, { room: 0.3 });
    const f = second ? 1046.5 : 783.99;
    mallet(t, f, 0.9, 0.36, 0);
    bell(t, f, 1.2, 0.16, 0);
    if (second) { mallet(t + 0.08, 1318.51, 0.8, 0.28, 0.2); bell(t + 0.08, 1318.51, 1.2, 0.12, 0.2); }
}

let teaseUntil = 0;
function playSlotTease(sec) {
    if (!sfx()) return;
    const now = audioCtx.currentTime + 0.005;
    if (now < teaseUntil) return;                    // one drum roll at a time
    sec = Math.min(Math.max(sec, 0.3), 3);
    teaseUntil = now + sec;
    // Two hands, getting louder; a string note climbing over them.
    for (let at = 0, k = 0; at < sec; at += 0.048, k++) {
        const u = at / sec, pan = k % 2 ? 0.15 : -0.15, lvl = (0.05 + 0.2 * u * u) * vary(0.15);
        air(now + at, 0.07, 1500, lvl, { q: 0.5, pan, room: 0.3 });
        tone(now + at, 190, 0.06, lvl * 0.9, { to: 150, pan });
    }
    [220, 221.6, 330].forEach((f, i) => tone(now, f, sec + 0.06, 0.05,
        { to: f * 2, glide: sec, type: 'sawtooth', attack: sec * 0.9, lp: 700, lpTo: 2200, pan: (i - 1) * 0.3, hall: 0.3 }));
}

// Wah, waaah: a plunger closing over the bell of a trombone.
function playNearMiss() {
    if (!sfx() || throttled('miss', 0.4)) return;
    const t0 = audioCtx.currentTime + 0.02;
    [[311.13, 0, 0.26, 0.97], [277.18, 0.27, 0.75, 0.84]].forEach(([f, at, d, sag], i) => {
        [-6, 6].forEach(detune => tone(t0 + at, f, d, 0.1,
            { to: f * sag, glide: d, type: 'sawtooth', attack: 0.035, hold: d * 0.45, lp: 2400, lpTo: 450, q: 2.2,
              detune, wobble: i ? [5.5, f * 0.02] : undefined, hall: 0.15 }));
    });
}

// 7-7-7: ka-ching, up the arpeggio (a step higher for every seat already
// claimed), and coins tumbling into the tray.
function playJackpot(rank) {
    if (!sfx()) return;
    const t0 = audioCtx.currentTime + 0.01;
    strike('latch', t0, 0.4, { room: 0.3 });
    strike('coin', t0 + 0.06, 0.24, { rate: 0.75, hall: 0.3 });
    strike('coin', t0 + 0.075, 0.2, { rate: 0.95, hall: 0.3 });
    thump(t0, 150, 52, 0.35, 0.5);
    const lift = Math.pow(2, Math.min(Math.max(rank, 1) - 1, 6) * 2 / 12);
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) => {
        mallet(t0 + 0.08 + i * 0.065, f * lift, 0.9, 0.28, (i - 2) * 0.25);
        if (i > 1) bell(t0 + 0.08 + i * 0.065, f * lift, 1.1, 0.09, (i - 2) * 0.25);
    });
    coins(t0 + 0.32, 18, 1.1, 0.13);
}
