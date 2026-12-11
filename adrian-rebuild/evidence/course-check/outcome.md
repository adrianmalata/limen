<!-- PL: Wynik zmiany narzędzi przebudowy z D-259 (1) (kontrola kursu): nowy moduł tools/course.mjs z testem
tools/test-course.mjs i podłączenie w check.mjs. check.mjs wymaga teraz ponumerowanych zdań `## Vision` i linii
`Vision:` w ticket.md każdego otwartego ticketu, a przed linią podsumowania wypisuje linię `course:` z dystansem do
zamknięcia, która nie zmienia kodu wyjścia. Liczby tej linii zgadzają się z §1 pierwszej kontroli kursu poza tym, co
zamknął R-210. Po recenzji (PASS, runda 1) sesja główna dodała wspólną funkcję `isFix` i odmowę etykiety
powtórzonej w linii `Vision:`. Stan: zrobione, bramka zielona na ostatecznym drzewie. -->

# Course check in the rebuild's checker: outcome

## What was done

- `adrian-rebuild/tools/course.mjs` (new): pure functions, no I/O.
  - `visionIds(planText)` returns `{ ids, errors }`. `ids` holds the labels of the `- V-<n>: <sentence>` lines of `## Vision`, in order. One error is given when the section has none. One error is given for the first label out of place, as a repeat or as a gap or a break in the order.
  - `checkVisionLines(tickets, files, ids)` returns `{ errors, none }`. Each row whose `Status` is neither `done` nor `dropped (…)` and that has a `ticket.md` in `files` must have exactly one line `Vision: <labels>` or `Vision: none — <why>`. The labels are joined by `, ` and each one must be in `ids`. Every error names the file and D-259 (1). `none` lists the tickets whose line is `none — …`.
  - `distance({ tickets, findings, entries })` returns one line that starts with `course:` and has three parts:
    - (a) `fix` findings, read as `checkCoverage` reads them (`/^(fix|rejected \/ fix)\b/`). A finding is closed when at least one ticket that is not `dropped (…)` names it and every such ticket is `done`. The open IDs are listed.
    - (b) The `unmeasured` entries out of all entries, in total and for each stage of the entry's ticket.
    - (c) The tickets of each stage by the first kind of source that applies: `gate`, then `finding`, then `taste`, then `decision`.
- `adrian-rebuild/tools/test-course.mjs` (new): 25 `node:test` tests on strings and rows, with no repository.
- `adrian-rebuild/tools/check.mjs`:
  - The new `checkVision` reads `## Vision` with `visionIds` and runs `checkVisionLines` on the ticket rows and `ticketFiles(folders)`, which is now built once and shared with `checkPlan`. Both functions' errors go to `errors`.
  - `checkChanges` returns the parsed entries.
  - The `course:` line is printed on its own line before the summary line, with `; Vision none: R-NNN, …` added when there are such tickets.
  - The exit code still comes from `errors` alone.
  - The Polish summary comment names the new checks.

## Proof

All commands were run from the repository root.

- AC-1: `node --test adrian-rebuild/tools/test-course.mjs` → exit 0 (tests 25, pass 25, fail 0).
- AC-2: `npx biome check --error-on-warnings adrian-rebuild/tools/course.mjs adrian-rebuild/tools/test-course.mjs adrian-rebuild/tools/check.mjs` → exit 0 (3 files checked).
- AC-3: `node adrian-rebuild/tools/check.mjs` → exit 0, `0 errors`. Its standard output starts with this line:
  ```
  course: fix findings 98 closed, 4 open (A-016, A-046, A-050, A-084); unmeasured 162 of 201 changes (S1 9/17, S2 11/19, S3 16/18, S4 20/22, S5 37/41, S6 23/29, S7 24/33, S8 22/22); 213 tickets by source gate/finding/taste/decision (S1 14/0/2/1, S2 6/0/13/0, S3 17/0/1/0, S4 16/3/3/0, S5 34/4/3/0, S6 15/5/6/3, S7 18/6/8/1, S8 18/6/1/2, S9 1/0/6/0)
  ```
- AC-4: `node --test adrian-rebuild/tools/test-ticket-rules.mjs adrian-rebuild/tools/test-changes-entries.mjs adrian-rebuild/tools/test-state-log.mjs` → exit 0 (tests 77, pass 77, fail 0).
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0 (46 files).
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/course-check.gate` → exit 0. `npm run check`: tests 4026, pass 4026, fail 0. The tests of `adrian-rebuild/tools` (D-213): tests 867, pass 867, fail 0, and `test-course.mjs`'s 25 are among them.
- AC-5 (change 4, which the main session made; checked here as a reading only): the words of `## Vision` at HEAD and in the working tree were compared with the `- V-N: ` labels and the line breaks removed, from "Limen after the rebuild" on. Result: identical, 1,799 characters each. The one sentence added after "Derived from …" is outside the nine.
- `visionIds` and `checkVisionLines` were run on the real `plan.md` rows with a synthetic `ticket.md` for R-077 (`planned`), from a script in the session's temporary directory:

  | R-077's line | Result |
  |---|---|
  | none | one error ("no line …, expected exactly one (D-259 (1))") |
  | `Vision: V-2, V-5` | passes |
  | `Vision: V-10` | one error naming `"V-10"` and V-1 to V-9 |
  | `Vision: none — groups wait for Q-169` | passes, `none: ["R-077"]` |

  `visionIds` read V-1 to V-9 with no error, and R-001 (`done`, a `ticket.md` without the line) was not checked.

### AC-6: the `course:` line against `evidence/course-2026-12-11.md` §1

| Count | §1 (at `1981002f`) | `course:` line now (`86e0b338` + this change) | Difference |
|---|---|---|---|
| `fix` findings | 102: 97 closed; open A-004, A-016, A-046, A-050, A-084 | 102: 98 closed; open A-016, A-046, A-050, A-084 | A-004 is closed: its only ticket, R-210, is `done` (`763a83e0`). A-016 stays open because R-202 is `planned`. |
| `unmeasured` | 161 of 200; S1 9/17 … S7 24/33, S8 21/21 | 162 of 201; S1–S7 the same, S8 22/22 | R-210's entry (`unmeasured`) came with `763a83e0` |
| Tickets with only decisions or engine facts | 7: R-088, R-141, R-144, R-163, R-138, R-195, R-213 | 7: the same IDs; the other 206 are gate, finding or taste | none |
| The 127 tickets added since gate 4 (`36b92265`) | 73 gate, 24 finding (A-087–A-112), 23 taste, 7 decision | 73 / 24 / 23 / 7 | none |

The last row and the decision-only IDs come from a script in the session's temporary directory. The script took the rows of `## Tickets` that are not in the plan at `36b92265` and passed them to `distance` as one stage. §1 gives no counts per stage for the sources, so the per-stage figures of the line have nothing to compare with.

## Fails before

`node --test adrian-rebuild/tools/test-course.mjs` was run with the test written and before `course.mjs` existed → exit 1 (tests 1, pass 0, fail 1):
```
code: 'ERR_MODULE_NOT_FOUND',
url: 'file:///…/adrian-rebuild/tools/test-course.mjs' → …/adrian-rebuild/tools/course.mjs
✖ adrian-rebuild/tools/test-course.mjs
```
The same test file was then run, in the session's temporary directory, against a stub `course.mjs` that exports the three names with no behaviour (`{ ids: [], errors: [] }`, `{ errors: [], none: [] }`, `""`) → exit 1 (tests 25, pass 4, fail 21). The 4 that pass are the tests that expect no error: a `done` ticket, a `dropped` ticket, a ticket without a `ticket.md`, and `Vision: V-2, V-5`. Every test that expects an error, a `none` entry or a line content fails.

## Deviations

None from `## Change`. These are readings of points the ticket leaves open:
1. Tickets with `Vision: none` are added to the end of the `course:` line as `; Vision none: R-NNN, …`, not printed on a separate line. The course check reads "`check.mjs`'s `course:` line" (`## Stages` → Closing a stage), so the list goes with that line.
2. A `Vision:` line inside a fenced code block does not count. Without this, a ticket that quotes the template would have two lines. A test covers it.
3. The form is strict: `Vision:` must be followed by one space. `Vision:V-2` and an empty `Vision:` are errors that name the fix.
4. The open `fix` findings are listed by ID only, as the ticket says. §1 also named their tickets ("A-016 (R-202, R-210)").
5. `visionIds` reports only the first label out of place, since every label after a gap would also be out of place.
6. Tests added beyond the ticket's list:
   - a `dropped` ticket is not checked;
   - a ticket without a `ticket.md` is not checked;
   - a finding with a `done` ticket and a `dropped` one is closed;
   - a finding that no ticket names is open;
   - every gate-2 source kind (`G1.N`, `G2`–`G4`, `§N`, `S1+`, `H-NN`) gives `gate`;
   - the fenced line of item 2;
   - the distance is one line that starts with `course:`.
7. `check.mjs` now runs the Vision checks and the `changes.md` check before it builds the summary array, so their errors come earlier on standard error. The summary line's text is unchanged.
8. `course.mjs` is a module with no command line, like `ticket-rules.mjs`. Its `// Usage:` line says that `check.mjs` imports it.

## Open points

- `check.mjs` itself was not run with a not-done ticket's `ticket.md` present, because none exists in the tree. A run in a local clone in the temporary directory was refused by the permission system. The module tests and the script above cover the two functions. In `check.mjs`, the path is the six lines of `checkVision`.
- An entry of `changes.md` whose ticket is not a row of `## Tickets` counts under `S?`. `checkEntries` already reports such an entry as an error.
- The `course:` line is about 400 characters long on one line, as the ticket asks. T-10's 100-character width applies to Limen's generated views, not to the rebuild's tools.
- Measurement: none is needed. The change is a deterministic check of the rebuild's files and its tests cover it. No claim about model behaviour is made, so there is no M-NN.

## After the review

Review round 1: PASS with six notes (`review.md`). The main session fixed four:
- Note 1 (T-25 (2)): `isFix(decision)` in `course.mjs` is the one rule of a fix finding; `distance` and `check.mjs`'s
  `checkVia` and `checkCoverage` call it, so the three copies of the regular expression are one. Test: "A Decision is
  a fix when it is fix, fix (via …), fix (removal) or rejected / fix"; before the change `isFix` was no export of
  `course.mjs`, so the test file failed to load.
- Note 2: a `Vision:` line that names a label twice is an error ("names "V-1" twice"). Test: "A Vision line that
  names one sentence twice is an error"; before the change the reviewer's probe gave `{"errors":[],"none":[]}`.
- Notes 3 and 4 (`plan.md`): the course check is a sub-item of Closing a stage's step 2, before step 3; the Vision
  intro says "neither `done` nor `dropped`".

Proof after the fixes (main session):
- AC-1: `node --test adrian-rebuild/tools/test-course.mjs` → exit 0 (tests 27, pass 27, fail 0).
- AC-2, AC-3, AC-4 and the gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/course-check-final.gate`
  → exit 0; `npm run check`: tests 4026, pass 4026, fail 0; the tests of `adrian-rebuild/tools` (D-213): tests 869,
  pass 869, fail 0. AC-2, AC-3 (`course:` line first, `0 errors`) and AC-4 → exit 0 each, run on the same tree.

