# SpinPage — Progress

Branch: `quality/production-polish` (from `master` at `ab6ea30`), merged
into `master` as `f60f33d` and deployed to www.ruglad.com on 2026-12-25.
Follow-up CI fixes are on `ci/playwright-container`.

## Current task

All six milestones of `docs/IMPROVEMENT_ROADMAP.md` are implemented,
tested and live. The CI workflow failed on its first GitHub run; the fix
is green on `ci/playwright-container` and waits for the owner to merge it
(see Next steps).

## Scores

Scored with the method in `docs/FEATURE_AUDIT.md`; the reasons for each
new score are in its "After this pass" section.

| Feature | Original | Now | Status |
|---|---:|---:|---|
| Players: add, paste, remove, rename | 8.3 | 9.1 | Done |
| Wheel rendering | 9.0 | 9.1 | Done (size fallback) |
| Spin and fairness | 9.1 | 9.1 | Unchanged |
| Grab-to-spin, pop-off, strobe | 8.7 | 9.0 | Done |
| Winner moment | 8.6 | 9.1 | Done |
| Draft board | 8.5 | 9.0 | Done |
| Scoreboard and status line | 8.5 (capped) | 9.2 | Done |
| Autospin | 8.9 | 9.2 | Done |
| Undo and recovery | 8.7 | 9.0 | Done |
| Draft complete splash | 8.0 | 9.2 | Done |
| Wind-back and the Gremlin | 9.1 | 9.1 | Unchanged |
| PANIC: horse race and slots | 8.9 | 8.9 | Accepted below 9 (OS emoji art; out of scope) |
| No One Is Safe | 9.1 | 9.1 | Unchanged |
| Power-ups and illegal spins | 9.1 | 9.1 | Unchanged |
| Chaos slider | 9.1 | 9.1 | Unchanged |
| Rigged house rule | 8.9 | 8.9 | Accepted below 9 (session-only by design) |
| Settings dialog | 9.0 | 9.1 | Done |
| About, help and FAQ | 8.5 | 9.0 | Done |
| Sound | 9.0 | 9.0 | Unchanged |
| Calm effects | 9.2 | 9.2 | Unchanged |
| Persistence | 8.3 | 9.0 | Done |
| Responsive layout and navigation | 8.7 | 9.0 | Done |
| Sharing a wheel | 4.3 | 9.1 | Done (new) |
| Offline and install | 4.3 | 9.0 | Done (new) |
| SEO and social sharing | 8.9 | 9.0 | Done |
| Security and privacy | 8.2 | 9.0 | Done; live headers checked |
| Performance | 8.8 | 9.0 | Done |
| Testing and code quality | 8.4 | 9.0 | Done |

## Test results

| When | Where | Result |
|---|---|---|
| Baseline (`ab6ea30`) | Windows, local Chromium | 137 / 137 passing, 107 s |
| After Milestones 1, 2 and 4, before the new suites | Windows | 137 / 137 passing |
| All milestones, first full run | Windows | 169 / 170: the old history probe injected an inline script, which the CSP now (rightly) refuses. Probe now loads from the site. |
| All milestones, before the last three tests | Linux (`mcr.microsoft.com/playwright:v1.56.1-noble`, Node 22.20, what CI runs) | 171 / 171 passing, 116 s |
| All milestones | Windows, local Chromium | 173 / 173 passing, 129 s |
| All milestones | Linux, same image | 172 / 173: a shared link's Open did nothing. A real race, not a flaky test: a dialog's `close` event arrives a task later, and on Linux a second link's `hashchange` beat it, so the late event wiped the new offer (11 of 12 tries in a loop). Fixed in the dialog code and in share.js; a deterministic test now fails without the fix on both systems. |
| After that fix | Linux, same image | 173 / 174: the slots gameplay test asserted the order the two losers go back on the wheel. The game ranks them by 7s held, and per-frame effects (confetti) share `Math.random` with the reels, so that order moves with frame timing. Pre-existing; seen in 1 Linux run of 3. The test now checks who is out, not their order. |
| Final (`62a8437`) | Windows, local Chromium | 174 / 174 passing, 131 s |
| Final (`62a8437`) | Linux, same image | 174 / 174 passing, 117 s |
| First GitHub run, on `master` after the deploy (`f60f33d`) | GitHub Actions, `ubuntu-latest` | Failed before any test: `ubuntu-latest` is now 26.04, where playwright-core 1.56.1 can't install its browser. The job now runs in the Playwright image the suite was verified in; a lint test keeps its tag in step with playwright-core. |
| Second GitHub run (`8729cef`) | GitHub Actions, Playwright image | 174 / 175: "l667: wheel in reach" in No One Is Safe. Pre-existing test race: the wheel's turn-over is half a second of CSS on real time, and edge-on its box reaches 3px past the bottom of a 375px-tall screen; the slower runner got to the check mid-turn. A 200 ms delay reproduces it locally, and the page from before this pass (`ab6ea30`) behaves the same. The check now waits for the turn to finish. |
| CI fixes (`5092c51`) | Linux, same image, local | 175 / 175 passing |
| CI fixes (`19c67db`) | GitHub Actions | 175 / 175 passing, about 5 minutes |

Performance, same machine, phone viewport at 4x CPU throttle, local
server (no compression), median of 5: first visit FCP 500 ms / LCP
500 ms, repeat visit (service worker in control) FCP 160 ms / LCP 164 ms,
CLS 0 in every run. The baseline figure (780 ms) was a single run with an
earlier script, so the two are not directly comparable; nothing got
slower. The worker registers after `load` and is network first, so it
cannot delay a first paint.

## Completed

Milestone 1 — bugs and accessibility
- B1: every phone sheet spans the screen (`:is()` out-ranks the many-picks
  rule). Tested at 320/375/430 wide with 12 and 30 picks.
- B2/B3: while a pick is on the plate the board says Winner/Loser and the
  phone dock shows that pick as the latest.
- B4: autospin takes the wake lock back when the page is visible again.
- B7: the scoreboard buttons and the phone dock are named by their visible
  text plus a hidden suffix ("Left 7 / 12, show players"); the phone
  "Next" label is no longer hidden from screen readers.
- B8/B9: the board, the About body and the results list are focusable,
  named scroll regions; the phone dock is a landmark.
- B10: the wheel has a size without container-query units.
- B12: Settings says 2.1. A contrast failure found by the new axe suite
  (the grey labels during the scoreboard's gold flash) is fixed too.

Milestone 2 — data safety
- Tabs converge: a `storage` event loads the other tab's table, unless this
  tab is mid-spin or mid-event, which finishes on its own table and saves;
  the other tab then takes that up. The last change wins, and the tab
  whose table changed is told.
- A browser that won't save says so once.
- Removing a name offers Undo for ten seconds.

Milestone 3 — headers
- `vercel.json`: Content-Security-Policy (scripts from the site plus the
  analytics bootstrap by hash; no inline script, no eval), nosniff,
  Referrer-Policy, Permissions-Policy (wake lock left allowed),
  Cross-Origin-Opener-Policy; fonts cached a year, icons a week, `sw.js`
  never cached.
- The test server sends the same headers, so every browser test runs under
  the real policy and a violation fails it.

Milestone 4 — features
- Rename in place: tap a name or press F2; Enter saves, Esc cancels;
  duplicates keep the box open with the reason; colour kept; every history
  entry rewritten, so undo can never bring the old name back. Refused
  mid-spin; an edit in progress when a spin starts is saved first.
- Share list: a link with the names and winner slots in the fragment;
  removed from the address bar before analytics loads; opens at once on an
  empty table, asks first over a table in progress, and can be undone;
  malformed links are ignored. System share sheet where it exists, for the
  link and for the finished results.
- The empty wheel at the end of a draft opens the results.
- A dialog closed and opened again before its `close` event arrives keeps
  its focus and its new contents (found by the Linux run).

Milestone 5 — offline and install
- `manifest.webmanifest` with 192, 512 and maskable icons
  (`tests/make-icons.js` renders them from `favicon.svg`).
- `sw.js`: network first for everything, the shell precached at install,
  the cached copy only when the network fails; analytics never touched.
  Tested offline and after a changed deploy.

Milestone 6 — quality gates
- `tests/lint.test.js` (9 static checks), `tests/a11y.test.js` (axe on 8
  screens at desktop and phone sizes), `tests/quality.test.js` (20 browser
  tests for everything above), 4 unit tests for rename and share links.
- `.github/workflows/test.yml` runs every suite on push and pull request,
  inside `mcr.microsoft.com/playwright:v1.56.1-noble` (on
  `ci/playwright-container` until merged).
- Pop-off bounds come from the visual viewport (tested with a stubbed
  pinch-zoom).

## Outstanding issues

- Deployed 2026-12-25 and checked live: the Content-Security-Policy and the
  other headers are sent, `sw.js` is served uncached, `tests/`, `docs/`
  and `vercel.json` return 404, and a desktop and a phone browser on
  www.ruglad.com showed no CSP violations or console errors. The service
  worker took control, a spin worked, a share link opened the list in a
  fresh browser, and the analytics script loaded and sent its pageview
  beacon under the policy, with the address already stripped of the names
  (the beacon was answered locally, so the check added no pageview).
- `master`'s CI is red until `ci/playwright-container` is merged: the
  workflow on `master` still uses `ubuntu-latest` (see Test results).
- PANIC (8.9) and Rigged (8.9) stay just under 9 by decision, as the audit
  recorded: PANIC's horses and power-ups are OS emoji and look different on
  every platform (replacing them with drawn art is out of scope for this
  pass); Rigged is session-only by design.
- Two tabs changing the same table at the same moment, while one of them
  is spinning: the spinning tab's table wins and the other tab is told
  ("Updated from another tab"). Merging two edits is not attempted.
- PANIC's draws share `Math.random` with cosmetic per-frame effects, so a
  seeded test can't fix the exact order of a slots game. Fairness is
  unaffected (every draw is still random); only test determinism is.

## Architectural decisions

- Stay a zero-dependency static site with no build step: sharing, the
  service worker and the headers all work within that.
- Share links carry the list in the URL fragment, which browsers never send
  to a server; the page strips it with `history.replaceState` before the
  deferred analytics script runs. No backend, nothing stored anywhere.
- The service worker is network first with no timeout: online, a visitor
  always gets the deployed files, so the HTML and the scripts can never
  come from two versions. The cost — no faster repeat loads online — is
  small next to that guarantee for a 180 KB app.
- No `frame-ancestors` / `X-Frame-Options`: embedding the wheel in a page
  (a stream overlay, a Notion or Google Sites page) is a real use, and
  there is nothing to clickjack (no account, no data on a server). This
  departs from the audit's first plan on purpose.
- The analytics bootstrap is one line so its CSP hash can't change with
  line endings; `lint.test.js` fails if the hash and the script drift.
- Browser tests block the service worker unless they test it, because
  `page.route()` can't see requests a worker passes on.

## Next steps

1. Owner: merge `ci/playwright-container` into `master` (CI and test
   changes only; the deployed files don't change, since `.github/` and
   `tests/` are not deployed).
2. Optional: tag the release `v2.1` on the merge commit, like `v1.0` and
   `v2.0`.
3. Optional follow-ups (not needed for the targets): drawn art for the
   PANIC horses; a QR code in the share dialog for a room of phones.
