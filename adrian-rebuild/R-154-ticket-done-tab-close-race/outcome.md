<!-- PL: Wynik R-154 (noc 3–4.12, trzeci przebieg, przy `f77eefc`), szkic implementera. Przyczyną A-097 nie jest
wyścig: token joba z bramki R-141 (`f0205518`, F i siedem cyfr) czytał się jako numer ticketu `F0205518`, który nigdy
nie jest zamknięty, więc `closedJobFeatures` nie zwracał żadnej cechy i `ticket done` nie zamykał kart; dowodem jest id
joba w wyjściu bramki z logu nocy. Poprawka: cechy joba czytane z etykiety i z id bez końcowych znaków hex
(`src/job/job.ts`, dla `closedJobFeatures` i `jobFeatures`), z testem, który pada przed zmianą. Stan: zamknięty;
bramka 2699/2699 i `fails-before` exit 0, recenzja PASS w pierwszej rundzie. -->

# R-154 outcome: a job whose token reads as a ticket number no longer keeps its tabs past its ticket's close

## What was done

1. `src/job/job.ts`: a new private function `namedFeatures(label, id)` reads the ticket numbers of the label and of the
   id without the hex characters that end it (`hexEndOf`, `src/job/id.ts`: the 8-character token, or the 4 characters
   of an id of the older form). `closedJobFeatures` and `jobFeatures` both read through it, in place of
   `ticketNumbersIn(`${label}\n${id}`)` each.
2. `test/job/job.test.ts` (new; `src/job/job.ts` had no test file of its own): three tests.
   - "closedJobFeatures reads no ticket number from the hex characters that end a job's id, of either form": the
     reproduction, with the id of the job of R-141's failed gate, and an id of the older form that ends in `f123`.
   - "closedJobFeatures reads the ticket number that a job's id names before its token, for a job with no label": the
     fix still reads the id's slug; it passes before the change too, by design.
   - "jobFeatures reads no ticket number from the token that ends a job's id".
3. `docs/commands.md`, land's sentence on the tickets a job works on: "(the hex characters that end the ID, its token or
   the 4 of an older ID, name none)", as the section "Ticket numbers" of the same file already says for the next ticket
   number; the implementer's "(the token that ends the ID names none)" was widened by the main session after review
   note 1 (`review.md`, D-053 (2)), since the token is only the 8 characters.

No `git rm` or `git mv` was used; the index is untouched. New untracked files: `test/job/job.test.ts`, this file.

## Cause

AC-5. Of fact 3, the condition that failed is the one of fact 2: `closeTicketTabs` closes a job's tabs only when every
feature the job names is closed (`closedJobFeatures(record.label, id, closedFeatures(root))`). It names the features of
the label and of the whole id, and the id's token read as a second ticket number, which is never closed, so the job had
no closed features and its tabs were not asked about. `F001` was in `closedFeatures(root)`; the record was terminal; the
places were recorded; Herdr was never called.

Evidence (`proven`):
- The failing gate's own output names the job. The night's run log that read R-141's gate file (local, untracked:
  `adrian-rebuild/.night/2026-12-03-run-1.log`, line 4597) quotes the assertion message, `run.stdout` of
  `limen ticket done F001`: "closed spec/features/done/2026-12/F001-demo in 70885e2", then "job
  2026-12-04-f001-demo-work-f0205518 stays without a landed marker: it holds unlanded work (limen status)", then the
  final line `{"class":"ok","code":null,…}`. The test ran 3742 ms in that gate.
- The token `f0205518` is F and seven digits. `ticketNumbersIn` (`src/spec/ticket-number.ts`) matches `\bF\d{3,}\b` in
  any case, and the dash before the token is a word boundary, so it reads `F0205518`. The reproduction below shows
  `closedJobFeatures("F001 demo work", "2026-12-04-f001-demo-work-f0205518", {F001})` is `[]` at `HEAD`, so
  `closeTicketTabs` (`src/integrations/herdr.ts:156-170`) calls no `closeJobTabs` for the job: no line, no Herdr call,
  `[false, []]`, exit 0.
- The rest of the quoted output follows from the same reading: `ticket done`'s validate finds the jobs to mark with
  `jobFeatures` (`ticketDoneJobs`, `src/job/landing.ts:542-565`), which takes a job when any of its features is one of
  the closed codes, so it found the job (it read `{F001, F0205518}`) and named it as holding unlanded work, as the
  test's job always does.

No interleaving is involved. The failure depends only on the token that spawn draws (`jobToken`,
`randomBytes(4).toString("hex")`): a token is F and seven digits with probability (1/16) · (10/16)^7 ≈ 0.233 %, about
once in 430 runs of the test, under any load. That fits one failure across many gates and 10 of 10 passes alone (D-211
(1)); the gate's load only made the test slower (3.7 s against about 1.9 s).

The reproduction (Change 2), test first, with nothing under `src/` changed (`git diff --stat 884b444 HEAD --
src/job/job.ts src/job/id.ts src/integrations/herdr.ts src/spec/ticket-number.ts src/spec/ticket-folders.ts
src/spec/lanes.ts` prints nothing, so these files are `884b444`'s): `node --test test/job/job.test.ts` → exit 1,
3 tests, 0 pass, 3 fail (the second test then used the failing gate's id too; it now uses an ordinary token, so it
checks only that the slug is read):

```
✖ closedJobFeatures reads no ticket number from the hex characters that end a job's id, of either form
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: [ [], [] ],
    expected: [ [ 'F001' ], [ 'F001' ] ],
✖ closedJobFeatures reads the ticket number that a job's id names before its token, for a job with no label
    actual: [],
    expected: [ 'F001' ],
✖ jobFeatures reads no ticket number from the token that ends a job's id
    actual: [ 'F001', 'F0205518' ],
    expected: [ 'F001' ],
```

The fix removes the cause: the hex characters that end a job's id name no ticket, which `highestTaken`
(`src/spec/series.ts:115-117`) already holds for the next ticket number. No test waits longer, retries or has a
raised timeout; `test/cli/ticket.test.ts` is unchanged and now passes for every token.

## Proof

The implementer's runs after the change (D-161 (a): the scope's tests, `tsc`, `check.mjs`, Biome; not the gate):

- AC-1: `node --test test/cli/ticket.test.ts` → exit 0, 20 tests, 20 pass (21.9 s).
- `node --test test/job/job.test.ts test/job/id.test.ts test/u7-job-ids.test.ts test/integrations/herdr.test.ts
  test/runtime/resuming.test.ts` → exit 0, 44 tests, 44 pass (the three new tests among them).
- `node --test test/structure.test.ts test/references.test.ts test/spec/imports.test.ts` → exit 0, 89 tests, 89 pass
  (the T-20 matcher scan and the T-25 scan of id patterns outside `src/job/id.ts` among them).
- `node --test test/help.test.ts` → exit 0, 15 tests, 15 pass (after the change of `docs/commands.md`).
- `npx tsc --noEmit` → exit 0, no output.
- AC-4: `npx biome check --error-on-warnings .` → exit 0, "Checked 400 files in 1014ms. No fixes applied.";
  `node adrian-rebuild/tools/check.mjs` → exit 0, "… PL summaries: 584 files; ticket folders: 125; changes: 124
  entries; 0 errors" (with this file in place).
- AC-3: the main session's `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-154.gate` → exit 0,
  2699 tests, 2699 pass (576.6 s); `test/cli/ticket.test.ts`'s close test among them.
- AC-2: the main session's run, in `## Fails before`.
- After review note 1's docs fix: `node --test test/help.test.ts test/references.test.ts` → exit 0, 19/19; review round 1
  `PASS` (`review.md`), AC-1–AC-5 met.

## Fails before

AC-2: the main session's run of `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-154.fails` → exit 0 ("test/job/job.test.ts fail at HEAD (exit 1)"; 2 of 3 tests fail at
`f77eefc`, whose `src/` files of `## Cause` are `884b444`'s; the second test passes before the change by design):

```
✖ closedJobFeatures reads no ticket number from the hex characters that end a job's id, of either form (1.884879ms)
    actual: [ [], [] ],
    expected: [ [ 'F001' ], [ 'F001' ] ],
✔ closedJobFeatures reads the ticket number that a job's id names before its token, for a job with no label (0.170266ms)
✖ jobFeatures reads no ticket number from the token that ends a job's id (0.333889ms)
    actual: [ 'F001', 'F0205518' ],
    expected: [ 'F001' ],
ℹ tests 3
ℹ pass 1
ℹ fail 2
fails-before: test/job/job.test.ts fail at HEAD (exit 1)
fails-before: exit 0
```

The implementer's own run before the change, with the earlier form of the second test, is in `## Cause`.

## Deviations from the ticket

1. The cause is no race. Change 1 asks for the condition of fact 3 that failed and keeps a candidate only when a forced
   interleaving shows it; the failure has no interleaving, it follows from the token that spawn draws. The
   reproduction forces that token instead: it runs the reading of the job's features on the failing gate's own job id,
   in the test file of the module at fault, which Change 2 allows. Change 4 (stop with `BLOCKED`) was not taken: the
   reproduction is deterministic, fails at `HEAD` (whose `src/` files above are `884b444`'s) and passes after the fix,
   and the failing gate's output names the token, so the cause is `proven`, not a guess.
2. Change 1's run "under load in the ways the gate does" was not made: the night's log already named the job, and the
   main session's call said to reproduce without the full gate.
3. The fix is in the reading `closedJobFeatures` shares with `jobFeatures` (land's tickets, `limen board`'s job lines,
   a quota resume's task, `ticket done`'s marks), not in `closeTicketTabs`'s rule, which stays: one way to read a
   job's features (T-25), and a resume's task no longer names a ticket its token made up. The docs sentence of item 3
   follows it.

## Open points

1. `hook/wake.ts:1525-1526` passes `record.label || id` as the label, so for a record with no label the id, token
   included, is read as a label. Spawn always records one (`src/job/spawning.ts:285`: the label, else the task's first
   line, else `job`), and migrated records are skipped there, so no job of this version reaches it; left as it is,
   outside the readers of this ticket.
2. `src/spec/series.ts:117` drops the last part of an id or a branch by its own pattern for the next ticket number;
   for an id it agrees with `namedFeatures`, and it also reads branch names (a keeper's short commit), so it stays.
3. On the seat, a job whose id ends in a ticket-like token (about 0.23 % of tokens, and about 1.5 % of ids of the older
   form, f and three digits) kept its tabs, stayed on the coordinator's list of finished jobs and named a made-up
   ticket in a resume's task; after this change it behaves as any other job.

## Unmeasured

None: the change is code with its tests here; no metric of `plan.md` → `## Measurement` covers it.
