# SpinPage (ruglad.com) — Feature audit

Audit started 2026-12-25 on `master` at `ab6ea30` (SpinPage 2.0 plus the
chaos slider, slots and strobe work). Branch for the fixes:
`quality/production-polish`.

## Method

Evidence for every score below came from one of these, never from reading
the README:

- **The code**: all nine scripts, the stylesheet and `index.html`, read in full
  or in the parts that implement the feature.
- **The test suite**: `cd tests && npm test` — 137 checks, 137 passing,
  107 s (baseline, before any change).
- **Rendered screens**: headless Chromium through `tests/helpers.js` at
  1366x768, 1920x1080, 768x1024, 375x667, 320x568 and 844x390, in four table
  states (empty, ready, mid-draft, complete), plus Settings, About, both
  phone sheets, a spin in flight, the winner plate and the draft-complete
  splash.
- **axe-core 4** (WCAG 2.0/2.1 A and AA plus best practice) on the main
  screen, Settings, About and the board sheet, desktop and phone.
- **Load metrics**: FCP/LCP/CLS at 390x844 with 4x CPU throttling; asset
  sizes raw and gzipped; the live site's response headers
  (`curl -sI https://www.ruglad.com/`).

## Scoring

Each feature is scored 1–10 in nine categories and weighted:

| Category | Weight | Column |
|---|---:|---|
| Functionality and reliability | 20% | F |
| User experience | 20% | UX |
| Visual design | 15% | VD |
| Performance | 10% | P |
| Mobile responsiveness | 10% | M |
| Code quality and maintainability | 10% | C |
| Security and privacy | 5% | S |
| Accessibility | 5% | A |
| Feature completeness | 5% | FC |

A feature cannot be called 9 with an unresolved significant bug, poor
mobile behaviour, a serious accessibility failure or untested essential
behaviour, whatever the arithmetic says. Where a category barely applies
(the visual design of the sound engine) it is scored against the nearest
thing it affects.

## Baseline summary (before this pass)

| Feature | F | UX | VD | P | M | C | S | A | FC | Score |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Players: add, paste, remove | 9 | 7 | 8.5 | 9 | 8.5 | 9 | 9 | 8 | 6 | **8.3** |
| Wheel rendering | 9.5 | 9 | 9 | 9 | 8.5 | 8.5 | 10 | 8.5 | 9 | **9.0** |
| Spin and fairness | 9.5 | 9 | 9 | 9 | 9 | 9 | 9.5 | 9 | 9 | **9.1** |
| Grab-to-spin, pop-off, strobe | 9 | 8.5 | 9 | 8.5 | 8.5 | 8.5 | 10 | 8 | 9 | **8.7** |
| Winner moment | 8.5 | 8 | 9 | 9 | 8.5 | 8.5 | 10 | 9 | 9 | **8.6** |
| Draft board | 9 | 8 | 8.5 | 9 | 8.5 | 8.5 | 10 | 6.5 | 8 | **8.5** |
| Scoreboard and status line | 9.5 | 9 | 9 | 9 | 9 | 9 | 10 | 5 | 9 | **8.9** |
| Autospin | 8.5 | 9 | 9 | 9 | 8.5 | 9 | 10 | 9 | 9 | **8.9** |
| Undo and recovery | 9 | 8 | 8.5 | 9 | 9 | 9 | 10 | 9 | 7.5 | **8.7** |
| Draft complete splash | 9 | 8 | 7 | 9 | 5.5 | 8.5 | 10 | 8.5 | 7 | **8.0** |
| Wind-back and the Gremlin | 9.5 | 9 | 9 | 9 | 9 | 9 | 10 | 8.5 | 8.5 | **9.1** |
| PANIC: horse race and slots | 9.5 | 9 | 8.5 | 9 | 8.5 | 8.5 | 10 | 8.5 | 9 | **8.9** |
| No One Is Safe | 9.5 | 9 | 9 | 9 | 9 | 8.5 | 10 | 9 | 9 | **9.1** |
| Power-ups and illegal spins | 9.5 | 9 | 8.5 | 9 | 9 | 9 | 10 | 9 | 9 | **9.1** |
| Chaos slider | 9.5 | 8.5 | 8.5 | 10 | 9 | 9.5 | 10 | 9 | 9 | **9.1** |
| Rigged house rule | 9 | 8.5 | 8.5 | 10 | 9 | 9 | 10 | 9 | 8 | **8.9** |
| Settings dialog | 9 | 8.5 | 8.5 | 10 | 9 | 9 | 10 | 9.5 | 8 | **9.0** |
| About, help and FAQ | 8.5 | 8 | 8.5 | 9 | 8.5 | 9 | 10 | 6.5 | 8 | **8.5** |
| Sound | 9 | 9 | 9 | 9 | 9 | 8.5 | 10 | 9 | 9 | **9.0** |
| Calm effects (reduced motion) | 9.5 | 9 | 9 | 9.5 | 9 | 9 | 10 | 9.5 | 9 | **9.2** |
| Persistence | 7.5 | 7.5 | 9 | 9 | 9 | 9 | 9 | 9 | 6.5 | **8.3** |
| Responsive layout and navigation | 9 | 8.5 | 9 | 9 | 8 | 8.5 | 10 | 7 | 9 | **8.7** |
| Sharing a wheel | 2 | 3 | 5 | 8 | 3 | 7 | 8 | 6 | 1 | **4.3** |
| Offline and install | 2 | 3 | 6 | 6 | 3 | 7 | 8 | 8 | 1 | **4.3** |
| SEO and social sharing | 9 | 9 | 8.5 | 9 | 9 | 9 | 10 | 9 | 8 | **8.9** |
| Security and privacy (platform) | 7 | 9 | 9 | 9 | 9 | 8.5 | 5 | 9 | 6 | **8.2** |
| Performance (platform) | 9 | 9 | 9 | 8 | 8.5 | 8.5 | 9 | 9 | 8 | **8.8** |
| Testing and code quality | 9 | 8 | 8 | 9 | 8.5 | 8.5 | 9 | 8.5 | 7 | **8.4** |

The honest headline: SpinPage 2.0 is already a well-built product. The
gameplay core (spin, fairness, stunts, events) is at or near 9 and is
covered by a strong regression suite. What holds the product back is at the
edges: two missing capabilities people expect from a wheel spinner
(sharing a list, working offline), a handful of verified bugs, serious axe
failures on the scoreboard and scroll regions, data-safety gaps in
persistence, and no security headers.

**Verified bugs** (each reproduced, not inferred):

| # | Bug | Where | Severity |
|---|---|---|---|
| B1 | Draft-complete sheet on phones is 343px wide and pinned left once a draft has more than 8 picks: `.dialog.splash:has(.splash-list.cols)` out-ranks the phone rule | `css/spinpage.css` | High (every finished draft of 9+ on a phone) |
| B2 | A losing pick on the nameplate shows a dangling "New ·" tag on the board (the row's tag is empty for losers) | `renderBoard` | Low |
| B3 | Phone dock lags the nameplate: the scoreboard says the new pick, the dock still lights the previous one and leaves the new one out | `renderDock` | Low |
| B4 | The screen wake lock is dropped when the tab is hidden and never taken back, so an autospun draft on a phone can lock the screen after the first app switch | `setAutoSpin` | Medium |
| B5 | Two tabs on the same table overwrite each other's saves; neither ever sees the other's changes | persistence | Medium (silent data loss) |
| B6 | If storage is unavailable (private mode, quota, disabled) every save fails silently; the player finds out on reload | `saveState` | Medium |
| B7 | axe: `label-content-name-mismatch` (serious) on the On the wheel and Latest scoreboard buttons and the phone dock | `index.html`, `renderScore`, `renderDock` | Serious (WCAG 2.5.3) |
| B8 | axe: `scrollable-region-focusable` (serious) on the draft board and the About body: a long board can't be scrolled from the keyboard | `index.html` | Serious (WCAG 2.1.1) |
| B9 | axe: `region` — the phone quick-add sits outside every landmark | `index.html` | Moderate |
| B10 | The wheel is sized with container-query units and has no fallback: on a browser without them (Safari < 16) the wheel loses its size | `css/spinpage.css` | Low (old browsers) |
| B11 | The FAQ promises "offline once loaded"; a reload without a connection fails | `index.html` | Low (misleading copy) |
| B12 | Settings says "SpinPage v3"; the README and the git tags say 2.0 | `index.html` | Low |

---

## Features

### 1. Players: add, paste, remove — 8.3

**What it is.** The Players panel (a bottom sheet on phones) and the phone
quick-add: type a name and press Enter, paste a column from a spreadsheet,
remove with ×, arrow keys move through the list, Delete removes.

**Why this score.** Adding is excellent: pasted line breaks become one name
each, duplicates are refused case-insensitively against the wheel and the
board, names are clipped to 30 characters by code point, refusals are
announced and shown even when the hint is in a closed sheet. Two gaps cost
real points: **a typo can't be fixed** — the only way is remove and re-add,
which also changes the player's colour — and **removing is instant and
irreversible**, the one destructive action in the app with no Undo, on a
control that sits under the thumb and is also bound to Delete/Backspace.

**Bugs.** None beyond the two gaps.

**To reach 9.** Rename a player in place (tap the name, or F2), keeping their
colour and every reference to them in the undo history; an Undo toast after
a removal, like Restore/Delete/Reset have.

**Complexity.** Medium (rename must rewrite history entries so undo can never
duplicate a player).

**Acceptance criteria.**
- Tapping a name on the wheel list turns it into a text box; Enter saves,
  Esc or blur-with-no-change cancels; F2 on a focused row does the same.
- A rename keeps the colour, refuses a name already in the draw (case
  differences of the same name allowed), clips to 30 characters, is refused
  mid-spin, and updates every history entry, so undoing a steal or a PANIC
  after a rename never brings back the old name.
- Removing a name shows "Removed Ada" with Undo for 10 s; Undo puts the name
  back at its position with its colour.
- Unit tests for the rename rules; browser tests for both flows.

### 2. Wheel rendering — 9.0

**Why this score.** Drawn at device resolution, the face cached and rotated
(<1 ms a frame against 21–80 ms before 2.0), labels fitted from font
metrics and verified by `labels.test.js`, a 16-colour palette with every
label at 4.5:1 or better (unit-tested), pegs that match the click sound,
bulbs that chase with the speed. Docked for having no fallback for
container-query units (B10).

**To stay at 9 or above.** A plain `vmin` fallback before the `cqw` sizing.

**Acceptance criteria.** With container queries unsupported the wheel still
renders square and on screen (checked by forcing the fallback in a test).

### 3. Spin and fairness — 9.1

**Why this score.** The winner is drawn by `weightedPick` before the wheel
moves; every stunt changes the route, never the landing (pinned by unit and
gameplay tests); the status line shows the real odds, including the PANIC
wedge's share; Space and SPIN share one path with careful focus rules. No
changes needed.

### 4. Grab-to-spin, pop-off, strobe — 8.7

**Why this score.** Flicks are measured over recent samples, only the disc is
grabbable (a corner swipe or a second finger does nothing), the draw happens
after release, pop-off and strobe are spectacular and land exactly. Known
and documented limitation: pop-off bounds use the layout viewport, so after
a pinch-zoom the wheel can fly outside the visible area. Pointer-only by
nature (Space is the keyboard equivalent, which is correct).

**To reach 9.** Use `visualViewport` for pop-off bounds when it exists.

**Complexity.** Low.

**Acceptance criteria.** Pop-off bounds come from the visual viewport where
available; the existing pop-off tests still pass.

### 5. Winner moment — 8.6

**Why this score.** The landing lights the winning slice and dims the rest,
a nameplate rises with the pick number and WINNER/LOSER, the scoreboard moves
on the landing frame, the plate is held at least 2.4 s, everything is
announced once. Two consistency bugs between the plate and the panels
around it: B2 (dangling "New ·" for a losing pick on the board) and B3 (the
phone dock still shows the previous pick as the latest).

**To reach 9.** Fix B2 and B3 and pin both with tests.

**Acceptance criteria.** While a plate is up, the board row reads
"New · Loser"/"New · Winner" and the dock's newest chip is the landed pick,
marked latest.

### 6. Draft board — 8.5

**Why this score.** Every seat from first to last with the cut line, pinned
winners when there is room, auto-scroll to the seat on the clock, Copy with
a clipboard fallback, Restore/Delete with Undo. Accessibility fails axe:
the board scrolls but can't be reached by keyboard (B8). B2 shows here too.

**To reach 9.** Focusable, named scroll region; B2.

**Acceptance criteria.** `#draftGrid` is keyboard-focusable with a name; axe
reports no `scrollable-region-focusable`; Space on the focused board still
scrolls it rather than spinning (the existing keyboard rule).

### 7. Scoreboard and status line — 8.9 (capped at 8.5 by B7)

**Why this score.** Every number comes from `draftStats()`; the stats suite
checks them through every kind of event and a reload. The status line is
genuinely useful (odds, the name under the pointer, the power-up's effect).
But two of the four cells are buttons whose `aria-label` does not contain
their visible text — a serious WCAG 2.5.3 failure that breaks voice control
("click On the wheel" does nothing).

**To reach 9.** Accessible names that start with the visible label at every
layout ("Left" on phones, "On the wheel" elsewhere).

**Acceptance criteria.** axe reports no `label-content-name-mismatch` at
desktop or phone sizes, empty or mid-draft.

### 8. Autospin — 8.9

**Why this score.** Can be armed or called off at any moment, including
mid-event; every event hands on to it; keeps the phone awake. Except it
doesn't after the first app switch (B4): the browser releases a wake lock
when the page is hidden and the code never asks again.

**To reach 9.** Re-acquire the lock on `visibilitychange` while autospin is on.

**Acceptance criteria.** With a stubbed `navigator.wakeLock`, hiding and
showing the page while autospin runs requests the lock again; turning
autospin off releases it.

### 9. Undo and recovery — 8.7

**Why this score.** Undo reverses the last event, not the last seat — a
pick, a stolen seat or a whole PANIC game — and the final auto-pick goes
with the pick that caused it. Restore/Delete/Reset offer Undo for 10 s and
the toast retires itself when the table changes. Removing a name is the one
gap (see feature 1).

**To reach 9.** Undo toast after a removal.

### 10. Draft complete splash — 8.0

**Why this score.** The results card is good on desktop. On phones it is
broken for any draft over 8 picks (B1): the bottom sheet shrinks to 343px
and hugs the left edge. There is also no way to send the result anywhere
from a phone except Copy.

**To reach 9.** Fix B1 at every phone size; offer the system share sheet
(`navigator.share`) where it exists, keeping Copy everywhere.

**Complexity.** Low.

**Acceptance criteria.** At 320, 375 and 430 wide with 12 and 30 picks the
sheet spans the viewport; a Share button appears only where
`navigator.share` exists and shares the same text as Copy.

### 11. Wind-back and the Gremlin — 9.1

**Why this score.** Theatrical, long, and exactly on the drawn landing
(unit-tested across rounds and speeds). The TODO note that the Gremlin always
grips the lower-right rim stands, but it is an art choice, not a defect.
No changes needed.

### 12. PANIC: horse race and slots — 8.9

**Why this score.** Fixed-step simulation (same game at 60 and 120 Hz), skip
with a grace period, Calm runs at double speed with the same dice, verdict
layout tested at phone sizes. Horses and power-ups are OS emoji, so they
look different on every platform (documented as art, not a defect).
Accepted at 8.9: no change planned in this pass.

### 13. No One Is Safe — 9.1

Plays on the main wheel; pointer, nameplate and board agree on the seat
lost; Skip never changes the result; tested at five viewports. No changes.

### 14. Power-ups and illegal spins — 9.1

Real odds shown for the whole spin; illegal spins stamp, count and retry
under autospin. No changes.

### 15. Chaos slider — 9.1

One control, five levels, odds that lean away from repeats, a balance suite
playing thousands of drafts. No changes.

### 16. Rigged house rule — 8.9

Session-only by design, odds hidden while on, a dot on Settings. Accepted.

### 17. Settings dialog — 9.0

Every switch is named by its title and described by its explanation; focus
is managed. The footer's "v3" contradicts the README (B12).

### 18. About, help and FAQ — 8.5

**Why this score.** Clear copy, the FAQ doubles as the SEO text and shows
without JavaScript. The scrolling body isn't keyboard-focusable (B8), and
the FAQ claims offline use that doesn't exist (B11). The keyboard section
will need rename (F2) once it exists.

**Acceptance criteria.** axe clean on About; every claim in the FAQ is true.

### 19. Sound — 9.0

All synthesized, throttled, peak-checked, remembered mute. No changes.

### 20. Calm effects — 9.2

Follows the system setting until overridden; no confetti, fire, shake or
flash; tested. No changes.

### 21. Persistence — 8.3

**Why this score.** One key, an additive save format, a pure `migrate()`
with unit tests for every shape a save has had, a pending winner saved back
on the wheel so a reload mid-event can't lose anyone. But: B5 (two tabs
silently overwrite each other) and B6 (a failing save is silent), and there
is no way to move a list to another device (see Sharing).

**To reach 9.** Tabs converge on the latest save (a `storage` listener that
adopts another tab's table while this one is idle); a one-time notice when
the browser refuses to save.

**Complexity.** Medium.

**Acceptance criteria.** Two pages on one origin: a name added in one appears
in the other without a reload; a spin in progress in the second page is not
disturbed and the second page adopts the change once idle. With
`localStorage.setItem` throwing, the first change shows a notice once.

### 22. Responsive layout and navigation — 8.7

**Why this score.** One screen, no page scroll, from 320x568 to 4K, tested at
14 viewports and three table sizes. Docked for B1, B9 and B10.

### 23. Sharing a wheel — 4.3 (missing)

**Why this score.** The only way to give someone your list is to read it out.
Every popular wheel spinner lets you share a link to a wheel; for a draft
order tool, sending the league the roster is the whole first step.

**To reach 9.** "Share" in the Players panel creates a link carrying the
names (and winner slots) in the URL fragment — never sent to any server,
stripped from the address bar before analytics runs. Opening the link
loads that roster: straight away on an empty table; behind a clear choice
when it would replace a table in progress. Uses the system share sheet on
phones, Copy link elsewhere.

**Complexity.** Medium.

**Acceptance criteria.**
- The link round-trips any list the app accepts (Unicode, emoji, spaces,
  30-character names), and 100+ names.
- Opening it on an empty table loads the names and says so; on a table with
  names or picks it asks first, and "Keep mine" changes nothing.
- The fragment is gone from the address bar before the analytics script
  runs; a reload doesn't load it again.
- Malformed fragments are ignored without errors.

### 24. Offline and install — 4.3 (missing)

**Why this score.** No web app manifest, no service worker: a reload without
signal (a pub, a basement five-a-side) shows the browser's offline page,
while the FAQ says it works offline. Not installable to a home screen as an
app.

**To reach 9.** A manifest (name, colours, 192/512 and maskable icons) and a
network-first service worker that precaches the app shell, so a reload
offline works and online visitors always get the latest deploy.

**Complexity.** Medium.

**Acceptance criteria.** After one online visit, an offline reload renders
the full app with the saved table; online, a changed file is served fresh
on the next load; the manifest parses and its icons exist; analytics
requests are never cached.

### 25. SEO and social sharing — 8.9

**Why this score.** Title, description, canonical, Open Graph and Twitter
cards with a 1200x630 image, JSON-LD (WebApplication, HowTo, FAQPage), the
FAQ text indexable without JavaScript, robots and sitemap. Minor: no
manifest/`theme-color` pairing for installs, sitemap `lastmod` is a hand
edit. (Google no longer shows HowTo or most FAQ rich results; the markup is
harmless and is kept.)

### 26. Security and privacy (platform) — 8.2

**Why this score.** The app itself is sound: no backend, nothing leaves the
browser, every name is written with `textContent` (the four `innerHTML`
uses are static strings or clears), no `eval`. The hosting is not: the live
site sends **no** Content-Security-Policy, `X-Content-Type-Options`,
`Referrer-Policy`, `Permissions-Policy` or frame protection (only HSTS).

**To reach 9.** A `vercel.json` with a strict CSP (scripts from self plus
the one inline analytics bootstrap by hash), nosniff, a referrer policy,
a permissions policy, `frame-ancestors 'none'`; the test server applies
the same headers so every browser test runs under the real CSP and a
violation fails the suite.

**Acceptance criteria.** All suites pass with the headers applied; no CSP
violation in the console in any scenario.

### 27. Performance (platform) — 8.8

**Why this score.** About 180 KB gzipped in 13 requests, no framework, no
layout shift (CLS 0), FCP/LCP 0.78 s at 4x CPU throttle locally, spins at
60 fps (measured in 2.0). Every visit revalidates every file
(`max-age=0, must-revalidate` on fonts and images too).

**To reach 9.** Long-lived caching for the fonts and icons that never change
in place; the service worker serves the shell instantly when offline.

### 28. Testing and code quality — 8.4

**Why this score.** 137 tests across seven suites, a pure-logic suite in
Node, a duplicate-global check, a balance simulation. Missing: any static
check of the markup/script contract (an id renamed in `index.html` only
fails at runtime), an axe check in the suite, and CI.

**To reach 9.** A static lint suite (syntax of every script, every id the
scripts use exists, every ARIA reference resolves, no duplicate ids, JSON
files parse, no stray `console.log`); axe in the browser suite for the main
screens; a GitHub Actions workflow that runs the tests.

---

## After this pass

Rescored on `quality/production-polish` with the same method. Only the
categories that moved are listed; every other category keeps its baseline
value. Each claim below is backed by a test named in brackets (`q:` is
`tests/quality.test.js`, `u:` unit, `a11y:` the axe suite, `lint:` the
static suite).

| Feature | F | UX | VD | P | M | C | S | A | FC | Before | After |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Players | 9.5 | 9 | 9 | 9 | 9 | 9 | 9.5 | 9 | 9 | 8.3 | **9.1** |
| Wheel rendering | 9.5 | 9 | 9 | 9 | 9 | 8.5 | 10 | 8.5 | 9 | 9.0 | **9.1** |
| Grab-to-spin, pop-off, strobe | 9.5 | 8.5 | 9 | 8.5 | 9.5 | 8.5 | 10 | 9 | 9 | 8.7 | **9.0** |
| Winner moment | 9.5 | 9 | 9 | 9 | 9 | 8.5 | 10 | 9 | 9 | 8.6 | **9.1** |
| Draft board | 9.5 | 9 | 8.5 | 9 | 9 | 8.5 | 10 | 9 | 8.5 | 8.5 | **9.0** |
| Scoreboard and status line | 9.5 | 9 | 9 | 9 | 9 | 9 | 10 | 9 | 9 | 8.5 | **9.2** |
| Autospin | 9.5 | 9 | 9 | 9 | 9.5 | 9 | 10 | 9 | 9 | 8.9 | **9.2** |
| Undo and recovery | 9 | 9 | 8.5 | 9 | 9 | 9 | 10 | 9 | 9 | 8.7 | **9.0** |
| Draft complete splash | 9.5 | 9 | 9 | 9 | 9.5 | 8.5 | 10 | 9 | 9 | 8.0 | **9.2** |
| Settings dialog | 9.5 | 8.5 | 8.5 | 10 | 9 | 9 | 10 | 9.5 | 8 | 9.0 | **9.1** |
| About, help and FAQ | 9.5 | 9 | 8.5 | 9 | 8.5 | 9 | 10 | 9 | 9 | 8.5 | **9.0** |
| Persistence | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 8.3 | **9.0** |
| Responsive layout and navigation | 9 | 9 | 9 | 9 | 9 | 8.5 | 10 | 9 | 9 | 8.7 | **9.0** |
| Sharing a wheel | 9.5 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 8.5 | 4.3 | **9.1** |
| Offline and install | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 8.5 | 4.3 | **9.0** |
| SEO and social sharing | 9 | 9 | 8.5 | 9 | 9 | 9 | 10 | 9 | 9 | 8.9 | **9.0** |
| Security and privacy (platform) | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 9 | 8.2 | **9.0** |
| Performance (platform) | 9 | 9 | 9 | 9 | 9 | 8.5 | 9 | 9 | 9 | 8.8 | **9.0** |
| Testing and code quality | 9.5 | 9 | 8 | 9 | 9 | 9 | 9 | 9.5 | 9.5 | 8.4 | **9.0** |

Scores are rounded to one decimal, as in the baseline. Four of the 9.0s
are 8.95–8.98 before rounding: Undo and recovery (8.975), Offline and
install (8.975), SEO (8.975) and Performance (8.95). Each meets every
acceptance criterion set for it above; what keeps them off a clean 9 is
named in their categories (the toast's plain styling, no in-app install
prompt, HowTo/FAQ markup Google no longer shows, a codebase that is still
one global scope).

Unchanged and already at 9 or above: Spin and fairness 9.1, Wind-back and
the Gremlin 9.1, No One Is Safe 9.1, Power-ups 9.1, Chaos 9.1, Sound 9.0,
Calm effects 9.2. Unchanged below 9 by decision: PANIC 8.9 (OS emoji art,
out of scope) and Rigged 8.9 (session-only by design).

**Bugs.** B1–B12 are all fixed: B1 [q: results sheet spans a phone],
B2/B3 [q: losing pick on the plate], B4 [q: wake lock], B5 [q: two tabs],
B6 [q: browser that will not save], B7–B9 [a11y: all screens, both sizes],
B10 (CSS fallback, checked by reading: no browser in the suite lacks `cq`
units), B11 (the FAQ's offline claim is now true [q: service worker
offline]), B12 (Settings says 2.1). The axe suite found one more, fixed:
the scoreboard's small grey labels fell to 3.9:1 during the gold flash
after a pick; they brighten with the flash now.

**Why the new scores.**

- *Players.* A typo is fixed in place (tap or F2) and the player keeps
  their colour; removing offers Undo. Rename rewrites every history entry
  so undoing a steal or a PANIC after a rename brings back the new name,
  once [u: rename keeps the colour…; q: rename ×3; q: removing a name].
  The list is still one Tab stop, now two columns of roving focus.
- *Grab-to-spin.* Pop-off bounds come from the visual viewport [q: wheel
  ripped off its hub]. Accessibility rises to 9 on reflection: dragging
  has single-pointer and keyboard alternatives (tap, SPIN, Space), which
  is what WCAG 2.5.7 asks.
- *Winner moment, Draft board.* The plate, the board and the dock agree
  [q: losing pick on the plate]; the board is a focusable, named region.
- *Scoreboard.* Voice control can now say what it sees ("click Left");
  the phone "Next" label is read again; contrast holds during the flash.
- *Autospin.* The phone stays awake after an app switch [q: wake lock].
- *Splash.* Full width at every phone size and pick count; the finished
  wheel reopens it; Share where the system sheet exists.
- *Persistence.* Tabs converge; a refused save is said. Kept at 9, not
  higher: two tabs changing the table at the same moment while one spins
  resolve to the last change (the other tab is told), with no merge.
- *Sharing.* Every acceptance criterion above holds: Unicode, emoji,
  symbols and 30-character names round-trip [u: a shared list survives…];
  500-name cap, duplicates and bad escapes handled [u: held to the
  rules…]; asks before replacing a table, Keep changes nothing, Open can
  be undone [q: never replaces a table…]; the analytics script never sees
  the names, and a reload doesn't reopen it [q: Share list makes a link…].
  Feature completeness 8.5: no QR code for a room of phones.
- *Offline.* An offline reload after one visit opens the saved table with
  its fonts [q: service worker offline]; a changed deploy is served fresh
  on the next load [q: never serves an old file]; installable (manifest
  with 192/512/maskable icons [lint]). Feature completeness 8.5: install is
  left to the browser's own menu, with no in-app prompt.
- *Security.* `vercel.json` sends a strict CSP, nosniff, a referrer policy,
  a permissions policy and COOP; every browser test runs under them and
  would fail on a violation [q: security headers; lint: CSP hash]. One
  deliberate change from the plan above: no `frame-ancestors`, because
  embedding the wheel in another page is a real use and there is nothing
  to clickjack. The score holds for the branch; the live site gets it when
  deployed.
- *Performance.* Fonts are cached for a year (`immutable`), icons for a
  week; the service worker registers after `load`. Measured at 4x CPU on
  a phone viewport: first visit FCP/LCP 500 ms, repeat visit 160 ms,
  CLS 0 (median of 5; see PROGRESS).
- *Testing.* 9 static checks, axe on 8 screens at two sizes, 20 browser
  tests and 4 unit tests for this pass (174 in all, 175 with the CI image
  check), the suite under the real CSP, and a CI workflow, green on
  GitHub in Playwright's Linux image.
