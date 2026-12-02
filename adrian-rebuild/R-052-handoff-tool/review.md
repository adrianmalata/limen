<!-- PL: Recenzja ticketu R-052 (narzędzie `handoff(note)` hooka koordynatora, archiwum `.limen/handoffs/`, polecenie
`limen handoff show` ze sprawdzeniem SHA-256, przypomnienie co 10 punktów od `handoffPercent`). Runda 1 (2.12, dzień,
recenzent na effort high): PASS z trzema uwagami; poprawki F1–F2 w Decyzji 10 ticketu (test cięcia sprawdza `.limen/`
bajt w bajt, test pozostałości rozdzielony na listę i usunięcie), jedna bez zmiany, do otwartych punktów `outcome.md`
(okno między `lstat` a zapisem, wzorzec plików odmów). Runda 2: PASS z dwiema uwagami, bez zmian (awaria między
dowiązaniem a usunięciem pliku tymczasowego do otwartych punktów). Stan: recenzja zamknięta po dwóch rundach. -->

# R-052 review

## Round 1 (2026-12-02, by day, `limen-rebuild-66`)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main
  session ran `gate.mjs` → exit 0, 2274/2274 (441.4 s), and `fails-before.mjs` → exit 0 (29 of 262 tests in 12 files
  fail at `HEAD`), and put both runs into `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 30 tool calls, 233 s, 145,576 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; three notes, no blocking finding. Taste questions: T-29 yes but one test (note 3);
  T-30 yes; T-40 no owner wait added; T-41 no owner-channel action; T-18 yes.
- The implementer's deviations accepted: 1 (two slots, `pending` and `due`, since Pi runs a command sent during
  `agent_settled` after the event, E-20), 2 (the empty note is `BAD_DATA` with no `place`: a code of its own would need a
  registry entry, and the tool is no command), 3 (the names the ticket left open: `BAD_HANDOFF_NAME`, the `next` lines,
  the help group's header), 4 (the archive name by a round trip through `toISOString`, T-25), 5 and 6 (docs and tests
  that Change 5 and the new field made wrong), 7 (the note trimmed and written `exclusive`), 8 (AC-7 finds 5 lines at
  `HEAD`; Decision 6 is corrected).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: the 8,000-character cut test never asserts that `.limen/` is unchanged, which Change 8 asks of each `show` test (`test/cli/handoff-show.test.ts:166`) | fix F1 (`ticket.md` → Decision 10) |
| 2 | note, observed: the archive writer checks the folder with `lstat` and then writes through the path, so a job that swaps the folder for a link in between gets the write through the link (`src/project/handoff-archive.ts:80-87`) | no change: the same window as `writeCoordinatorRefusal`, the pattern Decision 8 takes; `outcome.md` → Open points |
| 3 | note, observed: one test covers `listLeftovers` and `dropLeftovers`, so a failure does not show which broke (T-29 (3); `test/project/leftovers.test.ts:268`) | fix F2 |

## Round 2 (2026-12-02, by day, `limen-rebuild-66`)

- Before: the resumed implementer replied `DONE` with F1 and F2 and the open point of note 2; `review-guard.mjs compare
  --git` (after a new snapshot, since the main session had changed reserved paths, D-035) → within its limits, exit 0.
  The main session ran `gate.mjs` → exit 0, 2275/2275 (439.4 s), and `fails-before.mjs` → exit 0 (30 of 263 tests in
  the same 12 files fail at `HEAD`), both in `outcome.md`.
- Reply: `rebuild-reviewer` at effort `high`: 28 tool calls, 245 s, 142,755 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; two notes, no blocking finding. Taste questions: T-29, T-30, T-41 and T-18 yes;
  T-40 no owner wait added.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: the exclusive write links the temporary file to the archive and then unlinks it, so a crash between the two leaves an archive with two names that `show` refuses as BAD_DATA (`src/atomic-write.ts:77-78`, `src/project/handoff-archive.ts:114`) | no change: crash-only, no note lost, the next handoff writes a new archive; a change belongs to the shared `src/atomic-write.ts`; `outcome.md` → Open point 6 |
| 2 | note, observed: round 1's fixes F1 and F2 confirmed | no change |

The review is closed after two rounds, with one round of fixes.
