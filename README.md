# SpinPage

> A dramatic spinning wheel and random name picker for draft orders, giveaways, party games, and any moment that deserves a little spectacle.

SpinPage turns a simple random picker into a casino-style show on a dark stage: a brass wheel with marquee bulbs, fanfare, confetti, an undoable draft board, autospin, plot twists, and a second-chance wheel where no one is ever completely safe. It is a static site with no dependencies and no build step.

Made by [Gunnþór Karl Rafnsson](https://www.gunnthor.is).

![SpinPage preview](https://img.shields.io/badge/SpinPage-Spinning%20Wheel-e2b94a?style=for-the-badge)
![Static site](https://img.shields.io/badge/Static%20HTML-No%20build%20required-3fbf86?style=for-the-badge)
![Vanilla JS](https://img.shields.io/badge/Vanilla-JavaScript-c8352a?style=for-the-badge)

## One screen

The wheel, SPIN and the live numbers are on screen together and the page never scrolls, from a 320px phone to a 4K monitor:

- **Desktop:** Players | wheel | Draft board, under a scoreboard.
- **Tablet portrait:** the wheel on top, players and board side by side beneath it.
- **Phone:** the wheel takes the full width, SPIN sits in the thumb zone, and a tab bar opens Players, Board and Settings as bottom sheets.
- **Phone on its side:** the wheel on the left, everything else on the right.

The **scoreboard** always shows the next pick, how many are left on the wheel, the latest pick and the spin count (with illegal spins). The **status line** under it says what the wheel is doing: ready (with each name's real odds), spinning (with the name under the pointer), a power-up and what it did to the odds, a stunt, the result.

## Highlights

- **Spinning wheel picker** drawn at your screen's real resolution, with rim pegs you can see and hear and a flapper pointer that kicks on every peg.
- **Grab-to-spin**: drag the wheel with a mouse or finger and let go. Your flick sets the speed, the lap count and the drama — never the winner, which is drawn after your hand leaves the wheel. Only the wheel itself is grabbable; a second finger or a resting finger does nothing.
- **Pop-off**: a violent enough hand-flick can rip the wheel off its hub. It either ricochets around the screen or drops to the floor and rolls away, then hops back onto the hub to finish the very same spin. Half the time it stays on instead and spins so fast it strobes like a car wheel on film: it seems to stop, crawl backwards and surge forwards again while the pegs scream, then catches up with the real wheel exactly.
- **The winner's moment**: the winning slice lights up, the rest dim, and a nameplate rises over the wheel with the pick number. Nothing blacks out the board or the scoreboard.
- **Draft board**: every seat from first to last — the picks so far, the one on the clock, the empty ones still to come — with the winner cut drawn where it falls.
- **Autospin** for hands-free draft generation. Auto can be switched on or off at any moment — mid-spin, mid-event, even from inside a PANIC game — and takes over from the next pick. The phone stays awake while it runs.
- **Undo** reverses whatever happened last: a pick, a stolen seat or a whole PANIC game. **Restore all**, **Delete picks** and **Reset table** act at once and offer an Undo for ten seconds.
- **Paste a list**: a column copied from a spreadsheet or a notes app becomes one player per line.
- **Rename in place**: tap a name (or press F2) to fix a typo. The player keeps their colour, and the undo history follows the new name. Removing a name offers Undo for ten seconds, like every other destructive button.
- **Share a list by link**: *Share list* makes a link that opens the same names and winner slots on a fresh wheel anywhere. The names ride in the part of the link after `#`, which a browser never sends to a server, and the page removes them from the address bar before analytics loads. A link never replaces a table in progress without asking, and opening one can be undone. On phones the results can go straight to the system share sheet.
- **Works offline, installs like an app**: after one visit the page loads without a connection, and it can be added to a home screen. Online it always fetches the latest version first.
- **Chaos**: one slider in Settings, from Tame through Normal to Mayhem, sets how often every twist below turns up. At any level the odds lean away from repeats: a twist that has just happened gets rarer for a while (the more often, the rarer), the PANIC wedge visibly shrinks each time it hits (further the more seats it cost), and once a draft has taken more spins than it has names, the twists that undo picks ease off. Nothing is forced and nothing switches off; the odds only lean. A draft back to nobody seated starts with a clean slate. At Normal a twenty-name draft takes about 30 spins and almost never more than 45, where it used to average 58 and could run past 300.
- **Wind-back**: the wheel runs an ordinary spin, creeps to a stop on a slice — and then gets dragged backwards, held, and thrown forward again onto the real winner.
- **The Gremlin**: as the wheel crawls through its last degree, something climbs onto the rim, creeps it round by hand, fakes the stop, looks innocently away — and grabs it again. A slow burn from ten seconds to a minute and a half; rare at a full table, up to about one spin in four with three names left. Until he has turned up once on a device he is a little likelier (10% of spins at a full table, 40% near the end, against 5% and 30% after), so a new table gets to meet him.
- **Power-up slices** (Hot Seat, Cursed, Wildcard) swell or shrink a slice before a spin and genuinely shift the odds; the status line spells out the change (`14% → 33%`) for the whole spin, on every screen.
- **PANIC slice** that throws every drafted player into one of two games, on a coin flip, where only the majority keep their seats:
  - a **horse race** over 2-4 hurdles: the first across the line are safe;
  - the **slot machines**: everyone gets a one-armed bandit and they all pull together. Any 7 that lands stays held, so every machine wears its score, and the first to line up **7-7-7** are safe. A last reel with two 7s showing teases before it stops.

  Both run at a fixed 60 steps a second, so a 120Hz phone plays the same game as a 60Hz monitor, and both can be skipped to the result (Skip, or Esc). Skip ignores presses for the first second, and focus is not put on it, so the Space, Enter or click that spun the wheel can't skip the game as it opens.
- **Illegal spin moments** with a stamped invalid result and retry.
- **No One Is Safe**: after a pick, the wheel can turn over to show the drafted seats under a red light and spin once to steal one. It plays on the stage, so the scoreboard, the board (seats at risk, then the one lost) and the console stay up; Esc skips to the result (SPIN doesn't: it's the button everyone presses to spin again), and Auto stays live.
- **Sound**: all synthesized, nothing downloaded: a whoosh as the wheel is let go, peg clicks timed to the moment each peg passes (a purr flat out, coming apart into full, woody clicks as the wheel slows), a reveal as the name comes up (the wheel locking, a swoosh with the nameplate, then a ta-DAA for a winner, a step higher each time, or a lighter ding-ding for a later pick), a marimba-and-brass fanfare with a coin shower when a PANIC game is decided, a bugle call, hoofbeats and a bell for every safe finisher in the race, lever, reel whirr, clunks, 7 dings, a drum roll, the sad trombone and a jackpot at the slots, a sound for each power-up, a buzzer on an illegal spin, and a pop for every name added. The mute is remembered.
- **Calm effects**: follows your system's reduce-motion setting (or the switch in Settings) — no confetti, fire, shaking or flashing, a three-second spin to the same result, and the PANIC games at double speed.
- **Accessible**: every result is announced to screen readers, everything works from the keyboard (Space spins), dialogs and sheets manage focus, and phone targets are at least 44px.
- **Local persistence** through `localStorage`, so your table survives refreshes — including in the middle of an event. Two tabs on the same table keep each other up to date, and a browser that refuses to save (some private modes) says so once instead of losing the table on reload.
- **Zero runtime dependencies.**

## Quick Start

```bash
git clone https://github.com/gunnthor/SpinPage.git
cd SpinPage
```

Open `index.html` in your browser — it works straight from disk. Or serve the folder:

```bash
python -m http.server 8000
```

## How To Use

1. Add names in the Players panel (on a phone, in the box under the wheel). Paste a whole list if you have one.
2. Set the winner slots on the board: how many of the first picks count as winners.
3. Press **SPIN** or Space, or grab the wheel and flick it — a quick tap on the wheel spins it too.
4. Watch the winner take the next seat on the board. **Auto** keeps spinning until the wheel is empty.
5. Copy the finished draft order from the board, or from the results card at the end.

Settings has a Chaos slider for how often the twists turn up, and every twist as a switch: wind-back, gremlin, pop-off, power-ups, the Panic slice and No One Is Safe, plus winner display timing, sound, calm effects and the Rigged house rule. Turn them all off and you have a plain, fast wheel spinner.

**Is it fair?** Every spin draws its winner, weighted by slice size, before the wheel has moved a degree. Power-ups change slice sizes and the real odds, and say so. Hand flicks, wind-backs, the gremlin and pop-offs only change the *route* the wheel takes to get there. The one exception is **Rigged**, which you have to switch on yourself and which switches itself off when you reload.

## Project Structure

```text
SpinPage/
├── index.html            # Markup, SEO metadata and the About/FAQ copy
├── css/spinpage.css      # The whole design system and all four layouts
├── js/                   # Classic scripts, loaded in this order:
│   ├── core.js           #   pure game maths: selection, chaos odds, easings, gremlin, hurdles
│   ├── dom.js            #   element references
│   ├── state.js          #   game state, derived stats, undo history, save/migrate, commit()
│   ├── audio.js          #   Web Audio synthesis
│   ├── fx.js             #   confetti, sparks, fire, flash, shake
│   ├── wheel.js          #   rendering, spin flow, grab-to-spin, pop-off, strobe
│   ├── events.js         #   illegal spins, No One Is Safe, PANIC race, gremlin, the winner's moment, autospin
│   ├── slots.js          #   PANIC's other game: the slot machines
│   ├── ui.js             #   render(), panels, sheets, dialogs, keyboard, settings, boot
│   └── share.js          #   share a list by link, open a shared link, the system share sheet
├── fonts/                # Cinzel and Oswald (SIL Open Font License), latin + latin-ext
├── icons/                # App icons, rendered from favicon.svg by tests/make-icons.js
├── sw.js                 # Service worker: network first, cached copy offline
├── manifest.webmanifest  # Name, colours and icons for "add to home screen"
├── vercel.json           # Response headers: Content-Security-Policy and friends, caching
├── tests/                # node:test + playwright-core + axe-core (dev only)
├── docs/                 # Design notes, the feature audit and the roadmap (not deployed)
├── .github/workflows/    # CI: every test suite on each push and pull request
├── favicon.svg, apple-touch-icon.png, og-image.png, robots.txt, sitemap.xml
└── README.md
```

The scripts are ordinary `<script>` tags rather than modules so the page still opens from `file://`, and their top-level functions stay reachable for browser tests. Every change to the table goes through `commit()`, which saves once and re-renders everything from state, so no panel can be left showing stale numbers.

## Tech Notes

- **Rendering:** HTML5 Canvas at device resolution; the wheel face is cached and rotated, under a fixed lighting layer
- **Sound:** Web Audio API
- **State:** `localStorage` (`spinpage`), save format v2 — additive, so an older build can still read it
- **Hosting:** static files on Vercel (`.vercelignore` keeps `tests/`, `docs/` and `.github/` off the site). `vercel.json` sets a strict Content-Security-Policy (scripts from the site only, plus the one-line analytics bootstrap by hash), `nosniff`, a referrer policy and a permissions policy, and caches the fonts for a year
- **Offline:** `sw.js` answers from the network whenever it can and keeps a copy of the shell for when it can't; it never touches analytics
- **Build step:** none
- **Runtime dependencies:** none

## Tests

```bash
cd tests
npm install            # playwright-core and axe-core; the site itself has no dependencies
npm test
```

175 checks in ten suites:

- `gameplay.test.js` — every mechanic, written against the original single-file page and still passing unchanged: selection odds, illegal spins, rigged, flicks, wind-back, gremlin, pop-off, power-ups, the PANIC wedge, race and slots, No One Is Safe, autospin, undo/restore/clear/reset, copy, persistence.
- `stats.test.js` — the scoreboard against the game state through every kind of event and reload.
- `layout.test.js` — no scroll and nothing off screen at 14 viewports from 320x568 to 1920x1080 and phone landscape; touch targets, keyboard, dialogs, announcements, calm effects.
- `labels.test.js` — the names on the wheel, read back from what is drawn: every slice named, long names shortened by the rule in `wheel.js`, no two slices saying the same thing.
- `review.test.js` — what the final review found, pinned down: the result agrees with the draw, no save loses a player, the live numbers stay whole at every width.
- `unit.test.js` — the pure logic in Node, no browser: odds, history, renaming, share links, and a check that no two scripts declare the same global.
- `quality.test.js` — what the 2.1 quality pass fixed and added: the phone results sheet, renaming, Undo after a removal, share links (and that analytics never sees the names), tabs that converge, a browser that won't save, the wake lock, the service worker offline and after a deploy, the security headers.
- `a11y.test.js` — axe-core (WCAG 2.1 A/AA and best practice) on every screen and dialog, at desktop and phone sizes. Any violation fails.
- `lint.test.js` — static checks, no browser: every script parses, every id a script asks for exists, every ARIA reference and file reference resolves, the JSON is valid, the CSP hash matches the inline script, the service worker precaches everything the page needs, and CI's Playwright image matches the installed playwright-core.
- `balance.test.js` — thousands of whole drafts played through the game's own odds in Node: how long a draft runs at each Chaos level, and that the twists still turn up. `node tests/balance.test.js --table` prints the lot.

The browser suites need a Chromium: they use one already downloaded by Playwright, or set `CHROME_PATH`, or run `npx playwright-core install chromium`. The test server sends the same headers as the live site (from `vercel.json`), so every browser test runs under the real Content-Security-Policy, and a violation fails it. `node tests/make-icons.js` re-renders the app icons after a change to `favicon.svg`.

## Versions

- **2.1** (December 2026), tag `v2.1`: the quality pass. Rename a player in place, Undo after removing one, share a list by link, the system share sheet for results, offline and add-to-home-screen, tabs that keep each other up to date, security headers, and fixes for the phone results sheet, the wake lock and every accessibility failure axe found. The audit, the roadmap and the log are in [docs/FEATURE_AUDIT.md](docs/FEATURE_AUDIT.md), [docs/IMPROVEMENT_ROADMAP.md](docs/IMPROVEMENT_ROADMAP.md) and [docs/PROGRESS.md](docs/PROGRESS.md).
- **2.0** (October 2026), tag `v2.0`: the one-screen redesign. The wheel, the controls, the scoreboard and the draft board all fit on one screen with no scrolling, on desktop and on phones. It also brings a new wheel and winner moment, No One Is Safe played on the main wheel, Auto that works at any moment, accessibility and performance work, and the test suite. The full write-up is in [docs/redesign-plan.md](docs/redesign-plan.md).
- **1.0**, tag `v1.0`: the original single-file page. To look at it, run `git checkout v1.0` (and `git checkout master` to come back), or browse the `v1.0` tag on GitHub.

## Roadmap Ideas

See [TODO.md](TODO.md) for the running backlog (including the proposed multiplayer "host a room" feature).

- Import/export name lists (a share link covers sending one).
- Custom color themes.
- Optional seeded randomness for repeatable draws.
- Screenshot/export for final draft orders.

## License

No license has been added yet. If you plan to reuse SpinPage publicly, add a license file first. The bundled fonts are under the SIL Open Font License (see `fonts/`).

---

Built for the sacred moment when everyone says, "Just spin it already."
