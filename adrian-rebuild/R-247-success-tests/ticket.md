<!-- PL: Ticket R-247 (etap 9, część R-083 według D-270): każde polecenie rejestru ma test sukcesu nazwany
`limen <słowa polecenia>: …`, a dla polecenia `read` jest to złoty test całego wyjścia. Lista `WITHOUT_SUCCESS_TEST`
(13 poleceń) znika, a testy trafiają do plików swoich poleceń. Rozstrzyga punkty otwarte 7 i 8 inwentarza R-083: fikstura
seata, na której `github doctor` przechodzi w całości, i test `picture serve`, który czyta podaną odpowiedź serwera.
Zmienia tylko `test/`. Stan: napisany 16.12 przy `92767a73`; 17.12 w nocy Decyzja 3 (D-277): `github doctor` nie
przejdzie na fiksturze bez zmiany `src/`, więc zostaje jedynym wpisem listy, a jego test sukcesu dostaje ticket R-253. -->

# R-247 Every registry command has its success test
Vision: V-7

## Problem

- D-076: "a success test of a registry command is recognised by its name, which starts with the command: `limen
  <command words>: …`; a scan requires one for every registry command, and for a `read` command it is its golden test
  of the whole output; the commands without one start as a ratchet list that may only shrink, which R-083 brings to
  zero." T-28: every mechanism has its test.
- D-270, quoted from `plan.md`: (1) "R-247 (M) the 13 success tests, after R-230, R-231, R-239, R-241, R-243 and
  R-244". (2) (b) "`test/cli/<name>.test.ts` names a registry command or a registry group, its words joined by `-`";
  (d) "a test that runs a `limen` command goes to that command's file". (2) (a) T-29 (5)'s one opening line binds
  "every file a part writes or moves". (3) "Its technical choices §4 1–8 stand as recommended"; "7 and 8 R-247's
  `ticket.md` (the doctor's fixture; `picture serve`'s success test reads its served answer, as a server has no other
  output)".
- `evidence/inventories/R-083.md`:
  - §7, row R-247: "`test/registry.test.ts:781-799` → `[]`, comment `:781-783`; tests in `cli/board`, `show`, `ticket`,
    `stop`, `steer`, `group`, `github`, `workspace`, `picture`, a `seat queue` file | D-076".
  - §1.4: the 13 commands, their kinds and what each needs: `board`, `show`, `ticket check`, `seat queue`, `github
    doctor`, `github ensure`, `picture serve` (read); `steer`, `stop`, `group share`, `group stop`, `group advance`,
    `workspace init` (change).
  - §4 item 8: "**Success tests of reads** compare `stdout` whole, as `limen status:` and `limen stats:` tests do
    (`cli/status.test.ts:431`, `cli/stats.test.ts:167`); a reference file only where the output is long
    (`test/references.ts`)."
  - §8 open point 7: "`github doctor`'s success test needs a seat fixture that passes every line in test mode; whether
    `integrations/github-doctor.test.ts:310`'s fixture gives a whole passing run through the CLI was not checked."
    Open point 8: "`picture serve` cannot be golden-tested like the other reads (it never ends, …); what 'its golden
    test of the whole output' means for a server (D-076) is not settled by a source."
- At `92767a73`:
  - `test/registry.test.ts:779-803`: the comment "The list may only shrink, and R-083 brings it to zero.",
    `WITHOUT_SUCCESS_TEST` (the 13 names) and the test "T-28: every registry command has a success test named limen
    <command words>: …, except the listed ones, and no listed one has" (`commandsWithoutSuccessTest`, `test/coverage.ts`).
  - `test/registry.test.ts:805-808` `READS_NOT_RUN` holds `picture serve`; `READ_REFUSALS` names `github doctor` (exit 4,
    `GITHUB_DOCTOR_FAILED`: "a test project is no seat") and `github ensure` (exit 1, `GITHUB_DISCONNECTED`).
  - `test/integrations/github-doctor.test.ts:372`: "a full doctor run in test mode …" runs `githubDoctor` in-process with
    stubs of `getent`, `id`, `sudo` and `systemctl` (`stubbedPath`, `:355`) and still rejects with "need repair": no
    fixture today gives a whole passing run.
  - `test/cli/` holds a file for each command's file but `seat queue` (`test/cli/seat-sweep.test.ts` is the seat's other
    command's).

## Change

1. **A success test per command.** Each of the 13 commands but `github doctor` (Decision 3) gets a test named `limen
   <command words>: …` in its file
   (D-270 (2) (b), (d)): `test/cli/board.test.ts`, `test/cli/show.test.ts`, `test/cli/ticket.test.ts` (`ticket check`),
   `test/cli/seat-queue.test.ts` (new), `test/cli/github.test.ts` (`ensure`), `test/cli/picture.test.ts`
   (`serve`), `test/cli/steer.test.ts`, `test/cli/stop.test.ts`, `test/cli/group.test.ts` (`share`, `stop`, `advance`)
   and `test/cli/workspace.test.ts` (`init`). A read's test compares its whole `stdout` (§4 item 8); a change's test
   checks its exit 0, its final line and the state it wrote.
2. **`github doctor` (open point 7, Decisions 1 and 3).** No fixture passes every line without a change of `src/`, so
   its success test is R-253's (Decision 3).
3. **`picture serve` (open point 8, Decision 2).** Its test starts the command, reads its served answer whole and stops
   it, bounded by its test.
4. **The list keeps one entry (Decision 3).** `WITHOUT_SUCCESS_TEST` holds `github doctor` alone, with its reason
   (the CLI runs the doctor on its default seat, whose root-owned paths and uids no test can make) and R-253, which
   brings it to zero; its comment says so. `READS_NOT_RUN` and `READ_REFUSALS` keep their reasons, as the T-04 read
   test still runs on a test project that is no seat.
5. **Openings (T-29 (5), D-270 (2) (a)).** Every test file this change writes opens with one comment line on what it
   tests.

## Out of scope

- Any change in `src/`, `hook/`, `bin/` or `seat/`: a command whose success the tests cannot reach without one is
  named in `outcome.md` and stops the ticket (`BLOCKED`), since the list must reach zero.
- The `CODE:` tests and snapshots (R-239); the waiting in tests (R-246); the splits of R-248.

## Acceptance

- AC-1: `node --test test/registry.test.ts` → exit 0.
- AC-2: `node --test test/cli/board.test.ts test/cli/show.test.ts test/cli/ticket.test.ts test/cli/seat-queue.test.ts test/cli/github.test.ts` → exit 0.
- AC-3: `node --test test/cli/picture.test.ts test/cli/steer.test.ts test/cli/stop.test.ts test/cli/group.test.ts test/cli/workspace.test.ts` → exit 0.
- AC-4 (judgment): by Decision 3, `WITHOUT_SUCCESS_TEST` (`test/registry.test.ts`) lists `github doctor` alone, with
  its reason and R-253; AC-1's rule, which compares the list with the commands that lack a success test, holds that no
  other command lacks one.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings test` → exit 0.
- AC-7 (judgment): each read's success test compares its whole output (a reference file only for a long one), and
  `picture serve`'s its whole served answer; each change's test checks the state the command wrote; every file the
  change writes opens with one line on what it tests (T-29 (5)).

## Migration

None: only tests change.

## Risk

- About 13 command runs and one served read lengthen the gate by a minute or two.
- A golden output that holds a time or a path of the plant must be built from the plant's values, or the test breaks
  on another machine.

## Rollback

`git revert $(git log --format=%H --grep='^R-247:' adrian-rebuild --)`.

## Decisions

1. (2026-12-16, settled by `limen-rebuild-125` under D-183; open point 7) `github doctor`'s success test runs `limen
   github doctor` through the plant on a seat fixture built from `test/integrations/github-doctor.test.ts`'s (`seat`,
   `stubbedPath`), whose stubs answer as a healthy seat (`id` names the poller's account, `systemctl` reports the
   units active, a live registered coordinator in the fake Herdr pane), so every line is OK and the command exits 0;
   the fixture's helpers move to `test/plant.ts` when two files use them (T-25). A line that no fixture can pass without
   a change of `src/` is a `BLOCKED` question, not a listed exception.
2. (2026-12-16, settled by `limen-rebuild-125` under D-183, from D-270 (3); open point 8) A server has no other output,
   so `picture serve`'s golden test is its served answer: the test starts `limen picture serve` on a plant with Picture
   on, waits through `until` for the address it serves, compares the whole body of `/activity.json` with the expected
   one, and stops the process in `t.after`; `READS_NOT_RUN` keeps it, since the T-04 read test still cannot run it to
   an end.
3. (2026-12-17, settled by the night run of D-274 under D-183 and D-186, `plan.md` D-277; the implementer's
   `BLOCKED`, Decision 1's last sentence) `limen github doctor` cannot exit 0 on any test fixture without a change of
   `src/`: `githubDoctorCommand` (`src/commands/github-read.ts`) runs `githubDoctor(repoRoot(cwd), out)` on the default
   seat (`src/integrations/github-doctor.ts`, `release: "/opt/limen"`, `cli: "/usr/local/bin/limen"`, `service:
   "/etc/systemd/system/limen-github.service"`, `sudoers: "/etc/sudoers.d/limen-github"`), whose checks ask for files
   owned by uid 0 (`service.uid === 0`, `sudoers.uid === 0`) and for a poller's uid distinct from the worker's that
   owns the poller's files, which a test's own account cannot make. (a) R-247 lands the other twelve success tests,
   and `WITHOUT_SUCCESS_TEST` keeps `github doctor` alone with that reason (Change 4, AC-4); a new ticket R-253 gives
   the doctor a seat a test can build and adds its success test, which brings the list to zero. Rejected: (b) R-247
   waits for R-253, which holds twelve tests that need nothing of it; (c) R-247 changes the doctor's checks in `src/`,
   outside its scope, a change of a security check in a ticket of tests. Why: a split is the session's (D-183), every
   source predicts it (the list may only shrink, D-076; one change per ticket), and the doctor's test seat is a change
   of what a security check reads, which needs its own ticket and review.
4. (2026-12-17, the main session, review round 1, `review.md`) The findings to fix in round 2: (1) the `limen group
   share:` test (`test/cli/group.test.ts`) asserts that its group's events folder holds exactly the one event whose id
   the share printed (note 1); (2) the live stand-in child with its identity, now written in both
   `test/cli/steer.test.ts` and `test/cli/group.test.ts`, becomes one helper of `test/plant.ts` that both use (T-25
   (2), note 2). Note 3 is rejected (`review.md`).
