<!-- PL: Wynik R-067 (T-24, T-25 (1); D-238), szkic implementera z 7.12. Jedna funkcja `jobLabel` w nowym
`src/job/label.ts` buduje etykietę joba z rekordu i tytułu ticketu (`<tytuł> · <rola> r<runda> · FNNN`, w 40 znakach,
tytuł cięty na słowie z „…” przez wspólne `fitted` z `src/word-cut.ts`), dla joba bez ticketu z pierwszej linii zadania;
`--label` w `spawn` i `continue` kończy się kodem 2, `limen status --ticket FNNN` filtruje po polu `ticket` rekordu, a
hook wake nadaje karcie koordynatora nazwę folderu projektu przy każdej zmianie ogona. Sekcja „## Tabs” wyszła z
manuala (≈tokeny koordynatora 9 575 → 8 516). Bramka 3263/3263, recenzja PASS w rundzie 1 z czterema uwagami nieblokującymi. Stan: zamknięty. -->

# R-067 outcome: the job label is built by code

Draft by the implementer on 2026-12-07 (D-161 (a)): the tests of the ticket's scope, `npx tsc --noEmit`, `check.mjs`
and Biome; the full gate, `fails-before.mjs` and the review are the main session's.

## Done

1. **The one builder, `src/job/label.ts` (new; Change 2, T-25 (1)).** `jobLabel(facts)` builds
   `<title> · <word> r<round> · FNNN` for a job of a ticket, `<title> · <word> · FNNN` when its record holds no round,
   and `<subject> · <word>` for a job of no ticket, the subject being the task's first line. The word comes from the
   record's role and round only (Decision (5)): `review` for a reviewer, `worker` for a worker of round 1 or none,
   `repair` for a worker of a later round, any other role's own name. Runs of white space in the title are one space.
   The title (or subject) is cut by `fitted` so that the whole is at most `label-characters`; Herdr's ` · running` is
   added to the tab, outside the label (Decision (1)).
2. **The one word cut, `src/word-cut.ts` (new).** `fitted(text, room)` and `width(text)` moved unchanged from
   `src/spec/board.ts`, which now imports them.
3. **`label-characters` (Change 6).** 40 characters, enforced at `src/job/label.ts` `jobLabel`, its reason the whole
   label, its test `test/job/label.test.ts`; `docs/setup.md`'s generated row follows.
4. **Spawn (Change 3, `src/job/spawning.ts`).** `validateSpawn` builds the label after `taskCriteria` and `spawnRound`
   (`spawnLabel`): from the number of the ticket the criteria name, the title of the same published text the criteria
   came from, the role and the round; else from the task's first line. `taskCriteria` returns the criteria with the
   title: `copiedCriteria` (`src/job/criteria.ts`) now returns `CopiedTicket`, `{ criteria, title }`, both from one
   `copiedText`; a review, whose criteria come from the reviewed job's record, reads the title with `copiedTitle`
   (the copy's text at the ticket's path, or its folder in the open lanes after a move, else the slug's words). The
   label is a field of `SpawnPlan`, which the id's slug, the record, the watch tab, `LIMEN_LABEL` and the output lines
   read. `taskLabel`, `normalizeLabel` (`BAD_LABEL`), `warnLabel` and `TITLE_TWICE` are gone; task words beside
   `--task-file` refuse with `TASK_TWICE` (usage, exit 2) in `checkTask`. `SpawnRequest.label` stays for the GitHub
   module and a group's start, which build their own forms (Out of scope).
5. **Continue (Change 4, `src/job/continuation.ts`).** `continuationLabel` builds the label from the continuation's
   own record: the number and title that `continuedCriteria` (now `CopiedTicket`) read, the parent's role and the
   round it records; a parent that names no ticket gives its own label (Decision (6)); ` · continue` is gone
   (Decision (8)). `ContinueRequest.label` stays for the group round driver. `src/runtime/resuming.ts`: a resume
   passes no label, so ` · resume N` and `RESUME_LABEL` are gone; the attempt stays in `quotaAttempt`.
6. **The removal and the filter (Change 5).** `src/registry.ts`: `--label` is a removed part of `spawn`'s and
   `continue`'s schemas (`LABEL_REMOVED`); `--task-file`'s text no longer says the words become the label; `BAD_LABEL`
   and `TITLE_TWICE` leave the refusal lists and `TASK_TWICE` joins spawn's; `status` gains
   `--ticket <FNNN>`. `src/old-names.ts`: one `LABEL` entry for each command, ticket R-067, `next` null, the line
   `limen spawn --label was removed with labels built from the record (R-067); Limen builds a job's label from its
   record, <title> · <role> r<round> · FNNN; run the command again without --label`. `src/parser.ts`: a flag of
   `type: "ticket"` takes only a ticket number (the positional's `TICKET` form), else `BAD_ARGUMENT`.
7. **`limen status --ticket FNNN` (Change 8).** `src/commands/status.ts` upper-cases the number;
   `projectStatus(cwd, { all, ticket })` (`src/project/summary.ts`) keeps, in the parts that list jobs (Running,
   candidates and failed ones, Unconfirmed, the jobs the sweep cannot end, Unlanded work, `Older:` and the `--all`
   rows), only the jobs whose record's `ticket` names that number (`ticketNumberOf`); a job of another ticket still
   counts for the coordinator tabs, the worktrees and the branches that run (Decision (10)). `Older:` names
   `limen status --all --ticket FNNN`.
8. **Ticket-number patterns (Change 7).** `makeJobId` (`src/job/job.ts`) hoists `ticketNumbersIn(label)[0]` and
   takes every number of `TICKET_FORM` out of the slug's words; `teamJobLabel` (`src/job/group-rounds.ts`) and `shortLabel` (`hook/wake.ts`) read
   `TICKET_FORM`. A built label passes `shortLabel` unchanged; an older `F123-slug words` label reads as before.
9. **The coordinator's tab (Change 9; Decision (3), D-179 (6)).** `coordinatorTabName(root)` (`basename`) in
   `src/runtime/coordinator-session.ts` is the one name: `seat/coordinator.ts` renames the tab with it at start, and
   `updateTabTail` in `hook/wake.ts` writes `<name><tail>` at each tail change, whatever the tab held. The read of the
   tab's current label (`tabLabel`), its `record` helper and `TAB_TAIL` are gone.
10. **Texts (Change 10).** `templates/manual.md`: the whole "## Tabs" section goes (Decision (2)); steps 2, 5 and 6 lose
    `--label` and the pointer to the label rule; the marks of "## Default loop" and "## Tasks" read `removed by R-182
    (T-07)` (D-238). `templates/modules/research/manual.md`: both spawns lose `--label "…"`. `docs/commands.md`: the
    synopses lose `--label`, a **Label.** paragraph says how the label is built, `status [--all] [--ticket FNNN]` and
    a paragraph on `--ticket`; its two registry sections are regenerated. `docs/jobs.md`: the three examples, the
    Labels bullets and `limen status --ticket F001`. `docs/setup.md`: the two examples and a line on the built label.
    `docs/seat/agent-setup.md`: the smoke spawn without `--label`, read back by its token. `docs/herdr-status.md`:
    the wake hook writes the tab's whole name (deviation 3).
11. **Tests (Changes 1, 11).** New: `test/job/label.test.ts`; in `test/cli/spawn.test.ts`, `continue.test.ts`,
    `status.test.ts`, `test/hook/wake.test.ts`, `old-names.test.ts`, `parser.test.ts`, `limit-registry.test.ts`,
    `templates.test.ts`. The tests that passed `--label` now give the job a first line or a ticket
    (`test/cli/{ask,land,land-refusals,status,ticket}.test.ts`, `test/project/main-guard.test.ts`,
    `test/runtime/wrapper.test.ts`, `test/s1-spawn.test.ts`, `test/s2-herdr.test.ts`, `test/s3-finish-wake.test.ts`);
    the two old-names tests that read a removed flag as `--label`'s value read it as `--task-file`'s and `--priority`'s;
    the parser's `--help` as a value goes through spawn's `--prepare`; the old 80-character test goes.
    `test/registry.test.ts`: `BAD_LABEL` and `TITLE_TWICE` leave `WITHOUT_CODE_TEST`, and the continue test of a value
    flag given twice (now `--priority`) compares the snapshot and leaves `WITHOUT_SNAPSHOT`. `test/help.test.ts`: the
    status line. `test/runtime/resuming.test.ts`: a resume's request has no `label`. The coordinator's golden is
    rewritten (`node --test test/rewrite-references.ts`), and its T-09 budget falls to the measured 8,516.

## Tests written first

Run at HEAD `1239a5dc` with only the new tests in the tree, before any change of `src/`, `hook/` or `seat/`; each
failed for the expected reason:

- `node --test test/job/label.test.ts` → exit 1: `Error [ERR_MODULE_NOT_FOUND]: Cannot find module
  '…/src/job/label.ts' imported from …/test/job/label.test.ts`.
- `node --test --test-name-pattern="REMOVED: spawn --label|records the label built from the ticket|records its task's
  first line|TASK_TWICE" test/cli/spawn.test.ts` → 4 tests, 0 pass, 4 fail: `--label` and the words beside
  `--task-file` started a job (`[0, null, false, …]` and a new `.limen/jobs/2026-12-07-a-title-…` folder in the
  snapshot, where `[2, 'TASK_TWICE' | 'REMOVED', …]` and an unchanged snapshot were expected); the ticket's worker
  recorded `'say done'`, its tab `'say done · running'` and its slug `'say-done'`, where `'A ticket of the test ·
  worker r1 · F002'`, `'… · running'` and `'f002-a-ticket-of-the-test-worker'` were expected; the job of no ticket
  recorded `'say done'`, not `'say done · worker'`.
- `node --test --test-name-pattern="REMOVED: continue --label|records the label built from its own record|records its
  parent's label|--priority given twice" test/cli/continue.test.ts` → 4 tests, 1 pass (the adapted `--priority`
  test), 3 fail: `--label` continued the job (exit 0 and a `2026-12-07-my-label-…` folder); both continuations
  recorded `'say first · continue'`, where `'The demo plant has… · repair r2 · F001'` and the parent's `'say first'`
  were expected.
- `node --test --test-name-pattern="--ticket" test/cli/status.test.ts` → 3 tests, 0 pass, 3 fail: `limen status:
  unknown flag --ticket` (exit 2) where exit 0, the older-records line and the rows were expected, and where the
  form's message `limen status: --ticket takes a ticket number such as F012, not "12"` was expected.
- `node --test --test-name-pattern="coordinator's tab renamed" test/hook/wake.test.ts` → 1 test, 0 pass, 1 fail: the
  renames were `['tab-1 quotes · 1 running', 'tab-1 quotes · 2 running']`, where `['tab-1 limen-wake-tab-… · 1
  running', 'tab-1 limen-wake-tab-… · 2 running']` were expected.

## Proof

The acceptance commands, each run alone on the final tree:

| AC | Command | Exit | Tests |
|---|---|---|---|
| AC-1 | `node --test test/job/label.test.ts` | 0 | 3 of 3 pass |
| AC-2 | `node --test test/cli/spawn.test.ts` | 0 | 89 of 89 pass |
| AC-2 | `node --test test/cli/continue.test.ts` | 0 | 51 of 51 pass |
| AC-3 | `node --test test/cli/status.test.ts` | 0 | 54 of 54 pass |
| AC-4 | `node --test test/hook/wake.test.ts` | 0 | 54 of 54 pass |
| AC-4 | `node --test test/integrations/herdr.test.ts` | 0 | 15 of 15 pass |
| AC-5 | `node --test test/cli/old-names.test.ts` | 0 | 42 of 42 pass |
| AC-5 | `node --test test/registry.test.ts` | 0 | 35 of 35 pass |
| AC-5 | `node --test test/parser.test.ts` | 0 | 17 of 17 pass |
| AC-5 | `node --test test/limit-registry.test.ts` | 0 | 10 of 10 pass |
| AC-6 | `node --test test/runtime/context-message.test.ts` | 0 | 54 of 54 pass |
| AC-6 | `node --test test/templates.test.ts` | 0 | 14 of 14 pass |
| AC-9 | `npx biome check --error-on-warnings src/job/label.ts … test/job/label.test.ts` (its nine files) | 0 | 9 files |
| AC-9 | `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |

Also: `npx tsc --noEmit` → exit 0; `npx biome check --error-on-warnings src hook seat test adrian-rebuild` → exit 0
(452 files); `node --test test/help.test.ts` → exit 0, 15 of 15. The new wake test run three times alone: 3 of 3 pass.

Wider runs of the test files the label reaches (the full gate is the main session's):

- 19 files (`test/s1-spawn`, `s2-herdr`, `s3-finish-wake`, `test/cli/{land-refusals,land,ticket,ask}`,
  `test/runtime/{wrapper,resuming}`, `test/project/main-guard`, `test/structure`, `test/u7-job-ids`,
  `test/job/{job,group-rounds,id,continuation}`, `test/spec/board-view`, `test/seat/coordinator`, `test/references`):
  452 tests, 450 pass, 2 fail, both tab-close tests whose fake tabs carried the old label `F001 demo work`; they now
  carry the built one, and `--test-name-pattern` of the two → 2 of 2 pass.
- 30 files (`test/cli/{abandon,github,migrate,old-hosted,stop,sweep,group,show,board,land,ticket}`,
  `test/group-extensions`, `test/hook/{communication,steering}`, `test/job/{criteria-runs,filing,landing}`,
  `test/outcome`, `test/plant`, `test/runtime/{coordinator-registration,job-setup,launcher,pruning}`, `test/s4`, `s8`,
  `s9`, `s10`, `test/u11-live-activity`, `test/picture/activity`, `test/integrations/github-claims`): 685 tests, 659
  pass, 26 fail, every one a test of `limen github poll` or `work` in `test/cli/github.test.ts` and the S10 doorbell,
  with `unsafe owner or permissions on /tmp`: the poller refuses state under a `/tmp` of mode 1777, which is why
  `gate-env.mjs` gives the gate a private `TMPDIR`. With that `TMPDIR`
  (`TMPDIR=~/.cache/limen-rebuild-gate node --test test/cli/github.test.ts test/s10-doorbell.test.ts`) → exit 0, 82
  of 82 pass.
- The first run of the scope's six files (305 tests) had 6 fails: five `status` tests that still passed `--label` and
  the review spawned with `--task-file` beside a task word (now `TASK_TWICE`); both were fixed, and the AC runs above
  are after the fix.

## Fails before

AC-7, run by the main session: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-067.fails test/job/label.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts
test/cli/status.test.ts test/hook/wake.test.ts` → exit 0, "test/job/label.test.ts, test/cli/spawn.test.ts,
test/cli/continue.test.ts, test/cli/status.test.ts, test/hook/wake.test.ts fail at HEAD (exit 1)"; at HEAD 249 tests,
235 pass, 14 fail:

- `test/job/label.test.ts` fails as a file: `src/job/label.ts` does not exist at HEAD.
- `test/cli/spawn.test.ts`, 4: "REMOVED: spawn --label exits 2, …", "TASK_TWICE: a spawn with task words beside
  --task-file exits 2, …", "a worker of a ticket records the label built from the ticket's title, its role and round,
  …", "a spawn whose task names no ticket records its task's first line and its role word as its label".
- `test/cli/continue.test.ts`, 3: "REMOVED: continue --label exits 2, …", "a continuation of a ticket's job records the
  label built from its own record: …", "a continuation of a job whose record names no ticket records its parent's
  label".
- `test/cli/status.test.ts`, 5: the three `--ticket` tests ("T-24: limen status --ticket F001 lists the running jobs
  whose record names F001, …", "limen status --ticket F001 counts only F001's older records, …", "BAD_ARGUMENT: limen
  status --ticket with a word that is no ticket number exits 2, …") and two changed tests that now expect the built
  label of a job with no ticket ("limen status names a running job's note by its file, advisory" and "limen status
  lists a done job whose older record holds open checks as a candidate, as any done job": HEAD prints `noted` and
  `checked`, the first line alone).
- `test/hook/wake.test.ts`, 1: "T-24: in Herdr a coordinator's tab renamed to another name is named the project's
  folder with its running tail, …": HEAD renamed to `tab-1 quotes · 1 running` and `tab-1 quotes · 2 running`, keeping
  the coordinator's stem.

The gate on the working tree: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-067.gate` →
exit 0; 3263 tests, 3263 pass; the tools' tests 800/800.

## Deviations

1. **The refusal of task words beside `--task-file` has a code of its own, `TASK_TWICE`** (usage, exit 2), declared in
   spawn's entry and proved by `TASK_TWICE: a spawn with task words beside --task-file …` with the snapshot. The ticket
   names the refusal, not its code; `TITLE_TWICE`, which said the opposite, is gone. The parser still gives such
   words to the task, so the command judges them (its comment and the parser test's title follow).
2. **The coordinator's T-09 budget falls to the measured size, 8,516 ≈tokens** (from 11,832), read as Change 10's "the
   budget falls"; the comment of `BUDGETS` says the coordinator's is R-067's size. Every other role's budget stays.
3. **Two texts outside Change 10's list:** `docs/herdr-status.md` said the hook writes the tab's suffix only, which the
   new tail update makes false, so it now says the hook writes the folder's name with the suffix;
   `docs/seat/agent-setup.md`'s smoke check read the job back as `limen show seat-smoke`, a label, which no command
   takes since T-20, so it now reads it by its token, and says the label Limen builds.
4. **Two code comments that named R-067 for work D-238 moved to R-181** (`Ticket:` required, A-073's "exactly one")
   now name R-181: `src/job/criteria.ts` (`taskTicket`) and `src/job/spawning.ts` (`checkNoUnlandedWork`).
5. **A review's title is read from the published copy at its spawn** (`copiedTitle`), since its criteria come from the
   reviewed job's record, not from a copy (Decision (9) speaks of the copy the criteria come from); a ticket the copy
   no longer holds gives its folder's slug in words.
6. **Test changes beyond Change 1:** the parser's test of `--help` as a flag's value goes through spawn's `--prepare`
   (refused as `BRANCH_MISSING`, exit 1), since continue has no flag left that takes a value starting with `--`; the
   continue test of a value flag given twice uses `--priority` and now compares the snapshot, so it leaves
   `WITHOUT_SNAPSHOT`; two tab-close tests (`test/cli/land.test.ts`, `test/cli/ticket.test.ts`) give their fake tabs
   the job's built label.

## Unmeasured

- `unmeasured`: Herdr's real behaviour, a job's watch tab named `<label> · running` and the coordinator's tab renamed
  to `<project folder> · N running` by the wake hook after a rename by hand: proven on the fake Herdr only (Risk 4);
  seat step 7.4, no metric of `## Measurement`.
- `unmeasured` (M-01): `node adrian-rebuild/tools/context-size.mjs <ref>` reads a commit, so the after side is the
  main session's at R-067's commit. Before, at HEAD `1239a5dc`, by that script: the coordinator's context message
  31,120 B ≈7,780, its manual part 21,228 B ≈5,307 (Tabs 3,951 B ≈988). After, measured on the working tree: the
  coordinator's reference message (`owner-facing-coordinator.md`, the same text with every module off) 26,915 B
  ≈6,729, so the manual part ≈17,023 B ≈4,256. With every module on, as the T-09 test counts (M-13): 9,575 → 8,516
  ≈tokens (a script in the OS temporary folder that builds the message as the budget test does, with HEAD's
  `templates/` for before).

## Open points

1. `src/spec/ticket-moves.ts:6` still says `startOperation` is the move "which R-067's spawn takes"; since D-238 that
   spawn is R-181's. The file is outside this ticket's change, so its comment is left for R-181.
2. A continuation of a ticket's job of a role whose rounds Limen does not count (a researcher's or a judge's with a
   `Ticket:`) still takes a round from `continuationRound`, as before R-067, so its label shows `r<round>` while its
   spawn's shows none (Decision (1)). The label reads the record as written; which round such a continuation records
   is R-069's rule, not changed here.
3. A ticket title that names another ticket number puts it in the built label, so the readers of tickets from label
   text (`jobFeatures`, `closedJobFeatures`, `makeJobId`, `shortLabel`) count it as the job's (review round 1, note
   4); R-071 moves land's reading to the record's `ticket` and R-073 renders the wake's job line, each with a note of
   `## Tickets`.
