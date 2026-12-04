<!-- PL: Ticket R-154 (A-097, D-211): test „ticket done closes the recorded tabs…” w `test/cli/ticket.test.ts`
raz nie przeszedł w bramce R-141 (2661/2662, `[false, []]`), choć R-141 nie dotyka niczego, co ten test wykonuje, a 10
osobnych przebiegów przeszło. Zmiana: najpierw reprodukcja, która wymusza przeplot i pada przed poprawką, potem
naprawa wyścigu, który pokaże (w kodzie albo w helperze testów), bez dłuższego czekania ani ponawiania w teście. Stan:
napisany 4.12 w nocy przez `limen-rebuild-74`; aktywny od `c0da119` w trzecim przebiegu nocy (Decision 1: miejsca
faktów po R-152; Decision 2: przyczyną nie jest wyścig, tylko token id joba czytany jako numer ticketu). -->

# R-154 A `ticket done` test closes its recorded tabs under the gate's load: a reproduction and the fix

## Problem

A-097 (medium, `fix`, `audit.md`), evidence: "on 2026-12-04 the main session's gate of R-141 (`gate.mjs --out`) exited
1, 2661 of 2662: \"ticket done closes the recorded tabs of the finished jobs of the ticket it closed and names each\"
(`test/cli/ticket.test.ts`) got `[false, []]` where it expects the two close lines and the fake Herdr's closes `w1:t1`,
`w1:t2`; `ticket done` itself exited 0 and named the job as one that \"stays without a landed marker: it holds
unlanded work\", as the test's job always does. R-141 changes nothing that test executes …, the five gates of R-062
and R-140 passed it, and 10 runs of the test alone on R-141's tree passed 10 of 10 (about 1.9 s each).
`closeTicketTabs` … closes the tabs of a job only when its record reads as finished and every feature of its label is
closed; which of these failed under the gate's load is not shown". Direction: "a reproduction that forces the
interleaving and fails before the change, then the fix of the race it shows (R-154, D-211)".

D-211 (settled by the night under D-183 and D-186, by D-133's method), quoted: "(3) a new ticket R-154 (stage 6, S,
`delegated`, `night`, `planned` …): a reproduction that forces the interleaving and fails before the change, then the
fix of the race it shows". D-029: a test that failed once without a change of the code it runs is a finding, never run
again for a green gate (z. 17).

Facts at `884b444` (gathered by the main session, D-161 (b); the gate's failing output was overwritten by R-141's second
gate, so only the night's quote above is left):
1. The test (`test/cli/ticket.test.ts:286-305`): `ticketJob(p)` spawns a job labelled `F001 demo work` and waits with
   `waitJob(p, id)` for `done` (`:194-198`; `waitJob` waits for the record's `state` and then for `pid` to go, A-088,
   D-034); `recordTab` writes the job's log tab `w1:t1` into `<job>/herdr/` and its diff tab `w1:t2` into
   `<job>/herdr/diff/` (`test/plant.ts:1295-1301`); then `limen ticket done F001` with `LIMEN_HERDR` set to the fake
   Herdr; it asserts both close lines in the output and the fake's closes `["w1:t1", "w1:t2"]`.
2. `ticket done`'s close step (`src/spec/ticket-folders.ts:145-161`) marks the jobs, then prints each line of
   `closeTicketTabs(root, codes)` (`src/integrations/herdr.ts:156-170`): for each job folder it reads the record and
   computes `closedJobFeatures(record.label, id, closedFeatures(root))` only when `isTerminal(record.state)`; then
   `closeJobTabs` (`:136-150`) reads the recorded places (`recordedTabs`, `:227-236`, a place counts unless its
   `closed` mark names the same tab) and closes each through `closeRecordedTabs` (Herdr's `tab get` with its bound and
   one retry; a tab Herdr does not list is marked closed with no line; a failed `tab get` gives a "stays open" line).
3. `[false, []]` with no "stays open" line in the night's quote means `closeTicketTabs` returned no line: the record
   did not read as terminal, the feature `F001` was not in `closedFeatures(root)`, no place was recorded or each carried
   a `closed` mark, or Herdr listed neither tab.
4. A job's end starts processes outside the job's scope (`startOutsideJob`, `src/runtime/launcher.ts`;
   `src/job/finalize.ts`), which `waitJob` does not wait for; since R-140 the close commits through `commitOnHead`
   (`src/spec/lanes.ts`) before the checkout follows.

Rules: z. 17 (a flaky test is a defect), z. 31, T-28 (4) (a test that fails before the change), T-29 (one mechanism per
test), A-087, A-089, A-092 (earlier one-off gate failures, each fixed by its own ticket).

## Change

1. Find which condition of fact 3 failed: read the code of fact 2 and fact 4, and run the test under load in the
   ways the gate does (`node adrian-rebuild/tools/gate.mjs` runs files in parallel); a candidate is kept only when a
   forced interleaving shows it. Write it into `outcome.md` → `## Cause` with the evidence.
2. Test first: a reproduction that forces that interleaving deterministically (holding or ordering the racing step
   through the code's existing seams or a test knob read only in test mode, T-03), in `test/cli/ticket.test.ts` or
   the test file of the module at fault; it fails at `884b444` and passes after the fix.
3. The fix of the race at its cause: in the code when Limen itself races (a reader that takes a state another process
   is still writing), or in the test helper when only the test's wait is short of what it relies on (for example a
   wait that ends before a process the job's end started has written). No longer sleep, no retry of the assertion, no
   raised timeout in the test.
4. If no forced interleaving reproduces the failure, stop with `BLOCKED: <what was tried, with the evidence>` and the
   options (a test-only guard of the observed condition, or leaving A-097 open with its measurement), not a guess.

## Out of scope

- Other tests that failed once (A-087, A-089, A-092 have their own tickets).
- `closeTicketTabs`'s rule (which jobs' tabs close) beyond the race.

## Acceptance

- AC-1: `node --test test/cli/ticket.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-154.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-154.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (judgment): `outcome.md` → `## Cause` names the condition of fact 3 that failed and the interleaving that makes
  it fail, with the reproduction's run at `884b444`; the fix removes that interleaving and adds no sleep, retry or
  longer timeout to a test.

## Migration

None: no format on disk, command or file name changes.

## Risk

- The failure may not reproduce by any forced interleaving; Change 4 stops the ticket rather than guess.
- A fix in a reader shared with the seat sweep (`closeRecordedTabs`, the record reader) changes its behaviour on the
  seat; the existing tests of those readers stay green.

## Rollback

`git revert $(git log --format=%H --grep='^R-154:' adrian-rebuild --)`.

## Decisions

- Decision 1 (2026-12-04, in the night, at `c0da119`, protocol step 2, settled by the session under D-183 and D-186):
  the facts are `c0da119`'s. Of the files the ticket names, only `test/plant.ts` changed after `884b444`, by R-152 (the
  fixture's routes file, `writeRoutes`, and `spawnJob` without route flags); `recordTab` of fact 1 moved from
  `:1259-1265` to `:1295-1301`, rewritten above, and what it does holds. No criterion is a grep.
- Decision 2 (2026-12-04, in the night, after the implementer's `DONE`; night default, D-054 (2) (b), settled under
  D-183 and D-186, for Adrian to confirm in the morning): the implementer's deviations 1–3 (`outcome.md`) are accepted.
  (1) The cause is no race: the failed gate's job id, `2026-12-04-f001-demo-work-f0205518` (R-141's first gate output
  under `✖ failing tests`, quoted in the untracked night log `adrian-rebuild/.night/2026-12-03-run-1.log`, since a
  second gate overwrote that file), ends in a token of F and seven
  digits, which `ticketNumbersIn` reads as the ticket `F0205518`, never closed, so `closedJobFeatures` returns `[]`
  (fact 3's "the feature … was not in `closedFeatures(root)`", for the second feature the id names). The reproduction
  forces that token rather than an interleaving, in the test file of the module at fault (`test/job/job.test.ts`), as
  Change 2 allows; Change 4's `BLOCKED` is for a failure no reproduction shows, and this one is deterministic and named
  by the gate's own output, so it is no guess. (2) No run under the gate's load: the job id settles the cause.
  (3) The fix is in the reading `closedJobFeatures` shares with `jobFeatures` (land's tickets, the board, a resume's
  task, `ticket done`'s marks), one rule for a job's features (T-25); `closeTicketTabs`'s rule is unchanged (Out of
  scope). The title's "under the gate's load" stays as the symptom's place. Rejected: `BLOCKED` for a reproduction
  that is not an interleaving (the night would leave a proven fix for the day with nothing for Adrian to weigh).
