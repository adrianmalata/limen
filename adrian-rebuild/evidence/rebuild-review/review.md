<!-- PL: Kontrole raportu z przeglądu przebudowy (D-294): niezależna kontrola próbki 18 werdyktów (AC-4), w której
wszystkie 18 stanów się zgadza, a 5 poprawek cytatów i uwaga o A-004 są naniesione w tabeli raportu, oraz cold read
(AC-11): 36 uwag świeżego czytelnika, każda poprawiona w report.md. Stan: obie kontrole zamknięte, żadna uwaga nie
została otwarta. -->

# Checks of the review

## Spot check (AC-4)

A fresh subagent that wrote no row of `report.md` checked 18 rows again from scratch at `a1.0.1`: for each it read the
finding and its Decision in `adrian-rebuild/audit.md`, then the code and tests where the mechanism is, opened every
cited `path:line`, and decided the state before it read the table's. The 18 hold every critical finding (A-001–A-004,
A-086, A-098, A-113) and 11 more drawn across the ID range. It ran the tests of the rows one file at a time with
`--test-name-pattern`: `test/cli/seat-sweep.test.ts` (A-001, A-002), the four fork tests of `test/cli/github.test.ts`
(A-003), `test/job/synthesis.test.ts` (A-113), three A-005 tests of `test/runtime/reap.test.ts`,
`test/hook/communication.test.ts` (A-086), ten tests of `test/cli/spawn.test.ts` (A-001, A-004, A-015, A-073, A-086),
and `test/test-project.test.ts` with `test/structure.test.ts` (A-098). All passed.

| ID | Severity | Table's state | Spot check's state | Agree |
|---|---|---|---|---|
| A-001 | critical | resolved | resolved | yes |
| A-002 | critical | resolved | resolved | yes |
| A-003 | critical | resolved | resolved | yes |
| A-004 | critical | partly | partly | yes |
| A-005 | high | resolved | resolved | yes |
| A-015 | high | resolved | resolved | yes |
| A-026 | medium | resolved | resolved | yes |
| A-027 | medium | resolved | resolved | yes |
| A-029 | medium | resolved | resolved | yes |
| A-045 | medium | resolved | resolved | yes |
| A-057 | low | rejected | rejected | yes |
| A-068 | low | resolved | resolved | yes |
| A-073 | low | partly | partly | yes |
| A-079 | low | resolved | resolved | yes |
| A-086 | critical | resolved | resolved | yes |
| A-098 | critical | resolved | resolved | yes |
| A-100 | medium | partly | partly | yes |
| A-113 | critical | resolved | resolved | yes |

**Result: 18 of 18 states agree.** No state changed. The check found five citations or wordings to correct and one
cell to clarify; all are applied in `report.md` → §2.1:

1. **A-029**: "job scope `src/platform/linux.ts:271`" pointed at `scopedCommand`, which builds the coordinator's scope
   (its only caller is `seat/coordinator.ts:159`). A job's scope starts through `startInScope`, called with
   `jobScope(id)`: the row now cites `src/runtime/launcher.ts:206`.
2. **A-045**: "a clean board gets nothing (`src/spec/spec-fix.ts:47`)" cited the definition of `specFixOperation`; the
   check that writes nothing is `if (!plan.stale)`: the row now cites `src/spec/spec-fix.ts:64`.
3. **A-057**: "a hidden folder and a rename (`src/job/creation.ts:133`)" cited the `CREATION_PREFIXES` constant; the
   mechanism is `createJob`: the row now cites `src/job/creation.ts:140` and the rename at `src/job/creation.ts:178`.
4. **A-068**: `test/hook/wake.test.ts:1240` is a line inside the helper `owedAfterLimitTurn`, not a test: the row now
   cites the test at `test/hook/wake.test.ts:1255`.
5. **A-027**: "no code sends a job's final message off the seat" overstated: the GitHub module, off by default, posts a
   bounded fragment of a job's result in a private repository after the secret scan, which is A-026's decision. The row
   now says "no code sends a job's whole final message off the seat" and cites `src/integrations/github-outbound.ts:99`.

And the note, not a disagreement:

6. **A-004**: `partly` is right, since part of the finding's problem is still there, but that remainder (one account
   for every job, a Claude login a job can read) is accepted at gate 2 (`SECURITY.md:7`, `SECURITY.md:40`; G2, A-067).
   The cell now says so, and `report.md` → §2.3 states the one rule that sets `resolved` or `partly` for both rows. The
   cold read (1c below) then found two parts of A-004's remainder that no record accepts; the cell and §2.3 say so.

## Cold read (AC-11)

A fresh subagent read only `report.md` and listed claims without evidence and unclear places. Each remark, by its id,
and how it was settled in `report.md`:

- 1a — fixed: §5.1's audit row says A-086 was added in `037f791b` (14:25), before gate 2's acceptance in `7bdc164a`
  (14:33), and that D-003 decides all 86, with A-086 among the 76 fixes.
- 1b — fixed: §2.4 and §6.4 say A-091's acceptance is its own Decision in `audit.md`; `SECURITY.md:27-41` holds G2,
  B2c's token, A-067's login and H-18.
- 1c — fixed: §2.3 splits A-004's remainder in four parts with their records: the shared account is G2's design
  (`adrian-rebuild/audit.md:223`), the Claude login is accepted (A-067, `SECURITY.md:40`); the readable gh token file
  (`docs/seat/agent-setup.md:144`) and the keyring path (`src/config.ts:606`) are accepted by no record, the keyring
  path placed by gate 5.3 as "step 3.10 shows which" and found unused at step 3.10 (state-log.md, lines 2331–2345). The
  table row and Verdict 2 carry it; §2.5's disposition is proposed for the two parts.
- 1d — fixed: §4.3 names the `.md` subset (31 → 29 files, 130,040 → 60,593 B) and gives §4.1's 36 → 33 files and 130,930
  → 60,593 B.
- 1e — fixed: §5.1 (gate 5.7) and §5.6 (seat windows) give R-192–R-196 to D-247 and R-197 (A-111) to D-248.
- 1f — fixed: §5.6's list opens with what holds: the method from D-133 on, items 1–2 before it, item 3 never named, item
  13 gates cut by time.
- 1g — fixed: the A-091 row and §2.4 list A-092, A-097, A-099, A-100, A-112, A-118, A-121 and A-122.
- 1h — fixed: §5.4 says 494 is the sum of each ticket's highest round and 495 sections count R-124's "Round 1, run
  again" (`adrian-rebuild/R-124-watch-ended-state/review.md:28`).
- 1i — fixed: §5.7 explains the overlap: the windows were read minutes after the total; the total less stages 2–9 is 6.0
  M of this review's runs, 7.5 M by the windows' reading, so they exceed the total by 1.5 M.
- 1j — fixed: the cause split of the stage 3 → 7/9 fall is dropped (no record splits it); the 12 % and 29 % are given as
  `cost-2026-12-10.md`'s reading of the daily drop; the reviewer's per-stage cost (0.81, 0.77, 0.63 M; then 0.36, 0.36,
  0.39, 0.31, 0.33 M) is given with the `rebuild-cost.mjs --since/--until` window command.
- 1k — fixed: §6.1 names the units: the gate-5.9 inventory's items within outcomes (41 in 31 tickets, read 12-19)
  against `changes.md`'s one entry a ticket (17 `unmeasured` in stage 9).
- 1l — fixed: V-4 says the managed projects' own work has not landed since D-113, and the lands since were deployment
  checks (F013 at 4.8, state-log.md line 4172; F007 at 6.8, line 7579).
- 1m — fixed: §3.2's I-5 row and §3.5 mark the "mostly Adrian's departures" reading as the intents reader's, not
  measured.
- 1n — fixed: the readers' notes are in `sources/` (the six `findings-*.md` with their test runs in `## Notes`, and
  `spotcheck.md`), cited in §1 and §7.
- 1o — fixed: sources added for A-103 (state-log.md line 8413), A-089 (lines 3775–3789), A-098 (`R-158-…/outcome.md:66`,
  19 of 65 and 0 of 24), A-073 (`src/integrations/github-claims.ts:373`), the 24 size and 2 mode changes (the history
  reader's comparison, `sources/history.md` B.2), the 16 tickets (D.5), the `BLOCKED` count (heuristic with its method,
  D.6) and the round tallies (two commands in §5.6, which recount the verdicts as 437 PASS and 55 FAIL in 47 tickets;
  the reader's 403 and 52 in 46 stay cited).
- 1p — fixed: §5.6's kinds table marks A-089 and A-090 high each, 7 in all.
- 1q — fixed: §5.6 says the 11 are items 1–5 and 7–12, and item 6 (A-098) counts with the reads.
- 1r — fixed: §4.3 states that rebuild-base's job roles include the 259 B `finish` schema and adds a column with it at
  both ends (worker −58.0 %, reviewer −52.9 %, quality −61.3 %, team −63.7 %; judge and researcher load no tool at
  a1.0.1).
- 1s — fixed: §4.1 explains the 10 lines: 10 golden files in `test/runtime/context-message/` end without a newline,
  which `git diff --numstat` counts and `wc -l` does not (listed with `git cat-file` at a1.0.1).
- 1t — fixed: §4.5 (g) prints the name-status command with both exclusions; rerun, it gives 455 A, 116 D, 88 M.
- 1u — fixed: §5.5 says sessions settled more than Adrian from 2026-12-04 on, in every period of the table.
- 2a — fixed: Verdict 1 names the four priorities in order and their source (`adrian-rebuild/input/prompt.md` →
  `## Priorytety`).
- 2b — fixed: A-015's sentence says "the alert follows the coordinator's `limen escalate`, not the `ROUNDS_SPENT`
  refusal".
- 2c — fixed: §4.3's table has a "B: a1.0.1" column.
- 2d — fixed: §4.5 labels (a)–(g): (a)–(d), (f) and (g) in the command block, (e) and the help in the list.
- 2e — fixed: §6.2 says 9.3 runs before 9.2 (step 9.3's text, D-268) and orders the table so.
- 2f — fixed: R-228's doctor is no longer under 9.2; it stays under the seat checks with no step (`Next` 5).
- 2g — fixed: §6.4 explains D-012 (stage 5's risks accepted with a deadline until a0.5.0, not live under D-113, ended
  with a0.5.0) and names D-097 (Q-52) for R-034's rollback risk.
- 2h — fixed: §6.3 names gate 5.9's cold read (`evidence/cold-read-5.9.md`, D-285 (1)); N-3 is named once as R-267 OP 1,
  placed by D-285 (8) before this review.
- 2i — fixed: §5 writes `adrian-rebuild/.night/…`.
- 2j — fixed: §5.6 says the FAIL count is of tickets with at least one FAIL round (47 by the recount), and that 150
  tickets had more than one round because a round follows every fixed finding, a PASS's notes included (prompt, protocol
  step 4), so 103 of them had no FAIL.
- 3.1 — fixed: Verdict 1 no longer says the problems are gone; it says 2 are partly, their remainders still in the code.
- 3.2 — fixed: Verdict 2 names the gh token file and the keyring path as accepted by no record.
- 3.6 — fixed: Verdict 6 calls 188 a count of committed labels and says M-10 (75 entries) and M-01 (37) are measured at
  a1.0.1.
- 3.8 — fixed: Verdict 8 says M-03 and M-04 have no recorded "before", so 9.1 gives their "after", not an effect.
- 3.10 — fixed: Verdict 10 says the rebuild is not closed (D-293) and gives 2,414.8 M for the stage windows up to
  a1.0.1; §5 and §5.7 say the 2,420.8 M total includes this review's runs.

Result: 36 remarks, 36 fixed, 0 not changed; none is left open.
