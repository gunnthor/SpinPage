# SpinPage — Improvement roadmap

Ordered by: user impact, critical bugs, security, quick wins, UX and visual
design, performance, new functionality, technical debt. Scores and evidence
are in `docs/FEATURE_AUDIT.md`; the running log is `docs/PROGRESS.md`.

Work happens on `quality/production-polish`. Nothing is pushed to `master`
(which deploys www.ruglad.com) without the owner's go-ahead.

## Milestone 1 — Verified bugs and accessibility failures

| # | Item | Fixes | Effort | Status |
|---|---|---|---|---|
| 1.1 | Phone draft-complete sheet full width at any pick count | B1 | S | Done — `:is()` rule spans every phone sheet; quality test at 320/375/430 × 12/30 picks |
| 1.2 | Board tag and phone dock agree with the nameplate | B2, B3 | S | Done — tag reads Loser/Winner, dock includes the landed pick; quality test |
| 1.3 | Wake lock taken back after the tab returns | B4 | S | Done — `keepAwake()` on `visibilitychange`; quality test with a stubbed wake lock |
| 1.4 | Accessible names contain the visible label (scoreboard, dock) | B7 | S | Done — names come from the visible text plus a hidden suffix; axe clean |
| 1.5 | Focusable, named scroll regions (board, About); quick-add in a landmark | B8, B9 | S | Done — board, About and results list focusable and named; dock is a landmark; axe clean |
| 1.6 | Wheel size fallback without container queries | B10 | S | Done — `min(88vw, 58vh)` before the `cq` size |
| 1.7 | Version label consistent with the README | B12 | XS | Done — Settings reads 2.1 |

## Milestone 2 — Data safety

| # | Item | Fixes | Effort | Status |
|---|---|---|---|---|
| 2.1 | Tabs converge on the latest save | B5 | M | Done — `storage` event reloads the table unless a spin is mid-flight; quality test with two tabs |
| 2.2 | One-time notice when the browser won't save | B6 | S | Done — one toast per page; quality test |
| 2.3 | Undo after removing a player | Feature 1, 9 | S | Done — "Removed X" with Undo; quality test |

## Milestone 3 — Security headers and caching

| # | Item | Effort | Status |
|---|---|---|---|
| 3.1 | `vercel.json`: CSP, nosniff, referrer and permissions policy, frame-ancestors | S | Done — no frame-ancestors (embedding is a use case; nothing to clickjack); lint pins the hash |
| 3.2 | Long cache for fonts and icons | XS | Done — fonts a year, immutable; icons a week; sw.js no-cache |
| 3.3 | Test server applies `vercel.json` headers, so the suite runs under the CSP | S | Done — `hostHeaders()` in `tests/helpers.js` |

## Milestone 4 — Features people expect

| # | Item | Effort | Status |
|---|---|---|---|
| 4.1 | Rename a player in place (tap or F2), history-safe | M | Done — tap or F2; unit and browser tests |
| 4.2 | Share a wheel by link (fragment only, stripped before analytics; confirm before replacing a table) | M | Done — unit and browser tests, incl. analytics never seeing the names |
| 4.3 | System share sheet for results and links where available | S | Done — Share… in the share dialog and on the results card, only where `navigator.share` exists |
| 4.4 | Empty wheel at draft end opens the results, not the name box | XS | Done — quality test |

## Milestone 5 — Offline and install

| # | Item | Fixes | Effort | Status |
|---|---|---|---|---|
| 5.1 | Web app manifest and icons (192, 512, maskable) | — | S | Done — icons rendered by `tests/make-icons.js` |
| 5.2 | Network-first service worker with a precached shell | B11 | M | Done — offline reload and deploy-freshness tests |

## Milestone 6 — Quality gates

| # | Item | Effort | Status |
|---|---|---|---|
| 6.1 | Static lint suite (syntax, id contract, ARIA references, JSON) | S | Done — `tests/lint.test.js` |
| 6.2 | axe-core checks in the browser suite | S | Done — `tests/a11y.test.js`, 8 screens × 2 sizes |
| 6.3 | GitHub Actions workflow running the tests | S | Added; runs on the first push (verified locally in the Playwright Linux image, see PROGRESS) |
| 6.4 | Pop-off bounds from the visual viewport | S | Done |

## Out of scope for this pass (and why)

- **Multiplayer rooms** (TODO.md): needs a backend and a design decision; it
  already has its own plan and branch (`feature/multiplayer-rooms`).
- **Custom art for horses and power-ups** instead of OS emoji: art work, not a
  defect; noted in the 2.0 review.
- **Translations** (the author is Icelandic; the domain is Icelandic): worth
  doing, but every string is in prose throughout the scripts and the copy is
  written with care — a translation pass deserves its own plan.
- **Gremlin choosing a side** (TODO.md): a nice touch, not a defect.
