<!-- PL: Recenzja R-068 (`limen ask` i `limen answer`, pytania do właściciela jako rekordy). Runda 1 (4.12, noc): FAIL
tylko przez AC-5 bez zapisanego przebiegu `check.mjs` (sesja główna uruchomiła go potem: exit 0). Z pięciu uwag trzy
idą do poprawki (wrapper kończy sesję po `ask`, jak mówi Change 3; wybór `needs-decision` pod blokadą; linie `limen
status` do 100 znaków także przy długim słowie), jedna odrzucona (symlinki w `copiedText`, kod sprzed zmiany).
Runda 2: PASS z trzema uwagami; dwie idą do ostatniej rundy poprawek (koniec silnika po `ask` według kolejności
zdarzeń, nie ich porcji; pusta asercja testu), jedna bez zmian (wyciszenia biome to zapadka R-082). Runda 3
(5.12): PASS bez znalezisk. Stan: recenzja zamknięta. -->


# R-068 review

## Round 1 (2026-12-04, night run)

- Before: the implementer's `DONE`; `review-guard.mjs compare --git` → "within its limits"; the gate → exit 1 (1 of
  2872: `test/s3-finish-wake.test.ts:143`, ticket `## Decisions` (7)), fixed by a fresh implementer, `compare --git` →
  "within its limits", the gate → exit 0 (product 2872/2872, tools 722/722); `fails-before.mjs` → exit 0 (21 files
  fail at `HEAD`); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **FAIL**: AC-1, AC-2, AC-3, AC-4, AC-6 and AC-7 met; AC-5 unknown; one blocking finding, four
  notes. T-41: both commands are the coordinator's, neither an owner-channel action; T-14: the new role sentences are
  literal.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: AC-5 unknown, no run of `check.mjs` on record after `ticket.md` changed | no change in the code: the main session ran `node adrian-rebuild/tools/check.mjs` after the review → exit 0 ("0 errors"), in `outcome.md` → `## Proof` |
| 2 | note · observed: Deviation 1 leaves the session running after `ask`; `answer` refuses the running job while `escalation` may already ring | fix: `ticket.md` → Decisions (8) 1, Change 3 as written (the wrapper ends the session) |
| 3 | note · observed: `finalizeJob` chooses `needs-decision` from a record read outside the lock; a concurrent `ask` can end the job `done` with an open question | fix: Decisions (8) 2 |
| 4 | note · observed: a word longer than 100 characters in a question line of `limen status` breaks T-10's 100-character limit | fix: Decisions (8) 3, for `limen status` only (T-10 names the help, the board, the footer and `limen status`) |
| 5 | note · guessed: `copiedText` follows symlinks, so a symlink on `main` pointing outside the copy could make `answer` check text outside the tree | rejected for this ticket: `copiedText` (`src/project/published-copy.ts:379`) is unchanged and read the same way by `src/job/criteria.ts:97` at `HEAD`; the reviewer could not prove it; `outcome.md` → Open points |

## Round 2 (2026-12-04, night run)

- Before: a fresh implementer's `DONE` on Decisions (8); `review-guard.mjs compare --git` → "within its limits"; the
  gate → exit 0 (product 2875/2875, tools 722/722); `fails-before.mjs` → exit 0 (22 files fail at `HEAD`);
  `check.mjs` → exit 0; `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1 to AC-7 met; no blocking finding, three notes. T-29: each new test fails before
  its fix for one reason; T-30: the new comments say why; T-18, T-41, T-14: no change since round 1.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the wrapper test's check that `after-ask.md` does not exist cannot fail, since `block` never returns | fix: `ticket.md` → Decisions (9) 2 |
| 2 | note · observed: `runInternalJob` changes and keeps its two `split pending` suppressions, which T-27 (1) says a ticket that changes it removes | no change: the plan's conventions (`## Stages`) make `biome-ignore` a ratchet that R-082 brings to zero; this round adds none, and R-108 and R-152 changed the function and kept them; `outcome.md` → Deviation 8 |
| 3 | note · guessed: when the ask's end and the next call's start reach the wrapper in one chunk, `seen.pending` is not empty after the batch and the next call runs to its end first | fix: Decisions (9) 1. The main session read `src/runtime/wrapper.ts:606-612`: `askedQuestion` checks `seen.pending` after the whole batch, so the end depends on the chunking, and a next call that never returns (the test's `block`) would hold the job `running` |

## Round 3 (2026-12-05, night run)

- Before: a fresh implementer's `DONE` on Decisions (9); `review-guard.mjs compare --git` → "within its limits"; the
  gate → exit 0 (product 2876/2876, tools 722/722); `fails-before.mjs` → exit 0 (22 files fail at `HEAD`);
  `check.mjs` → exit 0; `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1 to AC-7 met; no findings. T-29: the new test fails before its fix for one
  reason (the job stays `running`), and its `bash sleep 600` check shows the two events came in one chunk; T-30: the
  new comments say why; T-31: no test waits on a clock; T-41, T-14, T-18: no change. The review is closed.
