<!-- PL: Recenzja R-273 (`block` fake engine'a przeżywa TERM do grupy procesów, A-124). Runda 1 (20.12): PASS,
kryteria AC-1–AC-5 spełnione (recenzent sam potwierdził, że nowy test pada na kopii HEAD z samym nowym plikiem testu),
dwie uwagi bez blokującej: odłączone `mkfifo` może skończyć po silniku i trzyma jego stderr (już w otwartych punktach
`outcome.md`) oraz ścieżka błędu działa jak przy `execFileSync` (bez działania). Stan: zamknięta w rundzie 1. -->

# Review of R-273

## Round 1 (2026-12-20, `limen-rebuild-134`)

- Before: `rebuild-implementer` → `DONE` (draft `outcome.md` with its in-tree run of the new test failing before the
  change, D-276 (4)); `compare --git` → "within its limits"; `fails-before.mjs` → exit 1 (34 of 34 pass, the fix of
  `test/fake-engine.mjs` copied over HEAD, as for every change of tests only); the main session's gate → exit 0,
  4655/4655, tools 874/874; then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-5 met (AC-5 also by the reviewer's own run in a copy of HEAD with only the new test file,
  exit 1 with `[1, false]` against `[143, true]` at `block`); two notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the wrapper's group TERM, or a later group SIGKILL, no longer reaches a detached `mkfifo` still running, which can finish after the engine exits, make `fake-gate` and hold the engine's stderr until it ends | no action: `outcome.md` → Open points records it; `mkfifo` on a local folder ends at once, and the wrapper's `close` waiting for every holder of the engine's pipes is the behaviour the `linger` test already relies on |
| 2 | note · observed: a non-zero status and a failed start of `mkfifo` still end the engine with exit 1, as `execFileSync` did | no action: it confirms Change 1's "failing as before" |

Closed in round 1: PASS, and no finding needs a fix (D-053 (2), D-092).
