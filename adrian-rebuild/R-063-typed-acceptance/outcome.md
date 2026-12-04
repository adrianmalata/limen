<!-- PL: Wynik R-063 (dzień 4.12, szkic implementera). `## Acceptance` ma gramatykę linii (`- AC-<n> Check:` z poleceniem
w backtickach i `- AC-<n> Judgment: <kryterium>`, z nawiasami `[timeout: <minuty>m]` i `[paths: …]`) i jeden parser w
`src/spec/acceptance.ts`; `ticket check` i sprawdzenie przy land odrzucają nietypowaną sekcję otwartego ticketu, spawn
czyta kryteria jednego ticketu z opublikowanej kopii do rekordu (z commitem kopii) albo odmawia, `continue` czyta je
ponownie i nazywa zmienione ID, `limen show` je wypisuje, a `limen migrate` wymienia otwarte tickety bez typów.
Odstępstwa: sprawdzane są tylko tickety w `planned/` i `active/`, a rejestr specs podaje dwie formy bez nawiasów, bo
budżet T-09 keepera ma jeden token zapasu. Poprawki rundy 1 recenzji: F1 (zawinięte nagłówki komentarzy) i F2
(`continue` znajduje ticket rodzica po nazwie folderu w `planned/` i `active/` kopii, gdy ścieżka zniknęła). Stan:
zamknięty; bramka sesji głównej po rundzie 1 zielona (2739/2739, narzędzia 689/689), `fails-before` exit 0
(20 nowych lub zmienionych testów pada na HEAD), recenzja PASS w rundach 1 i 2. -->

# R-063 outcome: typed acceptance, the line grammar, `ticket check`, and the criteria copied into the record at spawn

## What was done

1. The grammar and its one parser (Change 1, Decision 1, Decision 2): new `src/spec/acceptance.ts`, on top of
   `sectionNamed`. `ticketAcceptance(text)` returns `{ valid: true, criteria }` or `{ valid: false, problems }`, each
   problem with its code `ticket.acceptance-<rule>`, its line in the ticket's text, the problem with the refused
   fragment quoted, and the fix. The rules: `missing` (no section, line 1), `empty` (no criterion, at the heading),
   `untyped` (prose, an HTML comment, an indented line, another bullet, an item with no valid `AC-<n>` ID or type, a
   bracket of the other kind, a Judgment with no criterion), `duplicate-id`, `bad-command` (not one backtick span with
   nothing after it), `bad-timeout` (not a positive whole number of minutes with `m`), `bad-path` (empty, absolute,
   `..`, a glob, an empty or `.` part). The parser goes on after a refused line, so each is named. `criterionLine`
   writes a criterion back in the grammar (the one writer, used by `limen show` and by the continuation's comparison),
   and `acceptanceMessage` is the one text of a problem (`<code>: <problem>; fix: <fix>`). No count limit (T-10).
2. `limen ticket check` and land's check (Change 2, Decision 3), `src/spec/ticket-check.ts`: `landTicketCheck` reads
   the `## Acceptance` of each changed ticket in `planned/` or `active/` at the branch's tip and adds one
   `error <path>:<line>: <message>` per refused line. A done or dropped ticket is not read (see Deviations 1). When only
   acceptance errors refuse, no `fix: limen keeper …` line follows, since a keeper never rewrites an Acceptance
   (`templates/keeper.md:8`).
3. Spawn (Change 3, Decisions 4, 5, 6, 13): new `src/job/criteria.ts`. `taskTicket(task)` takes the one `Ticket:`
   pointer under `spec/` (a path named twice counts once) and refuses `SEVERAL_TICKETS` (exit 1, naming them) for more.
   `copiedCriteria(root, ticket, again)` reads the ticket through the new `copiedTree` and `copiedText` of
   `src/project/published-copy.ts`: one reading of the link gives the tree and its commit, and the file is read from
   that tree, so the text and the commit belong together. It refuses `TICKET_NOT_PUBLISHED` (exit 1, its message says the owner channel publishes
   main on its next run, `next` the same command) and `ACCEPTANCE_INVALID` (exit 1, one `error <path>:<line>:
   <code>: …` line per refused line, `next` null, since the fix is an edit on main). `validateSpawn` calls both through
   `taskCriteria`, right after the check of the pointers at the base, so every refusal comes before any write (T-38).
   The names say "copied", as `copiedCommit` does, since T-18's scan keeps "publish" in identifiers for the owner
   channel's modules (R-136). `createJob` writes the three new optional record fields `ticket`, `criteria` (`id`,
   `kind`, `text`, `timeoutMinutes` or `paths`) and `criteriaCommit`; `RECORD_VERSION` stays 1 (D-079), and `Fields` excludes them, so
   no transition changes them. A task with no ticket pointer records none and is refused for none.
4. `continue` (Change 4, Decision 7), `src/job/continuation.ts`: for a parent whose record names a ticket, the
   validate reads it from the published copy again through `continuedCriteria` of `src/job/criteria.ts` (the same
   refusals, `next` the same continue). Decision 7 reads "the parent's ticket", not its path (review round 1, F2): when
   the copy no longer holds the recorded path, `continuedCriteria` looks for the ticket folder of the same `FNNN-slug`
   name in the copy's `planned/` and `active/` lanes (`laneFolders` of `src/spec/tickets.ts`, on the copy's tree),
   reads the criteria there and records the path it found; only a ticket found in neither refuses
   `TICKET_NOT_PUBLISHED`. The continuation records the ticket, the criteria and the copy's commit, and, when the
   criteria differ from the parent's, prints one line after its record exists: `criteria of <ticket> changed since job
   <parent>: added …; removed …; changed …`, each part only when it has IDs. The group round driver and the sweep's
   quota resume take the same path.
5. `limen show <id>` (Change 5, Decision 12), `src/job/listing.ts` and `src/job/view.ts`: a `criteria` block in the
   detail of both views, `<ticket> in the published copy at <commit>`, then each criterion by `criterionLine`, its ID
   and kind first. `limen status` shows none.
6. `limen migrate` and `--dry-run` (Change 6, Decision 11): `untypedTickets(root)` in `src/spec/tickets.ts` reads the
   checkout's `planned/` and `active/` tickets; `reportLines` prints, after the settings lines, one line per ticket:
   `acceptance: <path>:<line>: <code>: <problem>; fix: <fix>; until then a spawn of it refuses`. It writes nothing and
   changes no exit code or `next`.
7. Texts (Decision 9): `templates/registers/specs.md:12` states the two forms of a criterion and drops "three to six";
   its source comment adds A-031 and T-10. The ticket template's placeholder is one HTML comment that shows the grammar,
   brackets included, and that `ticket check` refuses as filler. `templates/manual.md:122`'s marker names R-159. The
   three context-message references that hold the specs register were rewritten with `node --test
   test/rewrite-references.ts` (one line each). `templates/worker.md` and `templates/reviewer.md` are unchanged.
8. Registry (`src/registry.ts`): `spawn` declares `ACCEPTANCE_INVALID`, `SEVERAL_TICKETS` and `TICKET_NOT_PUBLISHED`,
   `continue` `ACCEPTANCE_INVALID` and `TICKET_NOT_PUBLISHED` (the group `TICKET_CRITERIA`); the commands that run
   spawn's or continue's operation declare none of them (D-075).
9. Fixtures: the plant's ticket (`test/plant.ts`) gains `## Acceptance` with one Judgment, so existing spawns with
   `Ticket:` keep passing. Two other fixtures name a ticket a job now reads: the second group of
   `test/s8-groups.test.ts` (its `F002-rounds` ticket typed, and the copy published after its commit), and R-140's test
   "limen ticket check passes every ticket the migration converted on a branch" (each converted open ticket gets a typed
   section, since the tickets step converts no Acceptance). `test/plant.ts` gains `copiedSha(plant)`, the commit of the
   plant's copy, which the spawn and continue tests share.
10. Review round 1 (`ticket.md` → `## Decisions`): F1, the header comments of `src/job/spawning.ts` (a line of 156
    columns) and of `test/cli/show.test.ts` (broken off mid-paragraph) are wrapped at 120 as one paragraph each; every
    comment line this change adds is at most 120 columns. F2, the moved ticket of item 4, with its test first: "a
    continuation of a job whose ticket moved from planned/ to active/ on main reads it in active/ and records that path"
    (`test/cli/continue.test.ts`): a parent spawned on a `planned/` ticket, then a commit on `main` that moves the folder
    to `active/` and changes its criterion, published; the continuation records the `active/` path, the `active/`
    criterion and the copy's commit. `copiedFile` became `copiedTree` and `copiedText` for that lookup.

## Proof

- AC-4, the main session's `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-063.gate2` on the
  tree after review round 1's fixes → exit 0: product tests 2739, pass 2739 (798.9 s, with the round 2 review running
  beside it), the tools' 689 of 689. Before the fixes the gate gave 2738 of 2738 (630.8 s).
- AC-3: `## Fails before`. Review: PASS in rounds 1 and 2 (`review.md`).

The implementer's runs after the change (D-161 (a): the scope's tests, `tsc`, `check.mjs`, Biome; not the gate):

- AC-1: `node --test test/spec/acceptance.test.ts` → exit 0, 18 tests, 18 pass.
- AC-1, AC-2 and every other test file that runs a module the change touches, after the last change of `src/` and
  `test/`, with the concurrency and the timeout `package.json` runs the suite with: `node --test --test-concurrency=4
  --test-timeout=180000` over 32 files (the AC-1 and AC-2 files; `test/job/record.test.ts`, `spawning.test.ts`,
  `creation.test.ts`; `test/project/published-copy.test.ts`; `test/s1-spawn.test.ts`, `test/operation.test.ts`,
  `test/cli/keeper.test.ts`, `test/s6-keeper.test.ts`, `test/cli/group.test.ts`, `test/s8-groups.test.ts`;
  `test/templates.test.ts`, `test/runtime/context-message.test.ts`, `test/references.test.ts`; `test/registry.test.ts`,
  `test/structure.test.ts`; `test/spec/sections.test.ts`, `front-matter.test.ts`, `ticket-migration.test.ts`,
  `imports.test.ts`; `test/cli/status.test.ts`, `land.test.ts`, `land-refusals.test.ts`, `sweep.test.ts`;
  `test/runtime/resuming.test.ts`, `test/job/group-control.test.ts`, `test/u1-ticket-diagnostics.test.ts`) → exit 0,
  809 tests, 809 pass (315 s). An earlier run of the six AC-1 and AC-2 files alone gave 201 of 201 (166 s). Two scans
  of `test/structure.test.ts` failed once in between, on this change's own names, and were fixed before the run above:
  a `"code" in read` that the T-25 scan of error codes read as a check of an error's code by hand (now `"id" in read`),
  and the identifier `publishedCriteria`, which T-18's scan keeps out of non-owner-channel modules (now
  `copiedCriteria`).
- After review round 1's F1 and F2, the same flags over 15 files: the AC-1 and AC-2 files,
  `test/project/published-copy.test.ts`, `test/job/record.test.ts`, `test/structure.test.ts`, `test/registry.test.ts`,
  `test/s8-groups.test.ts` (a group round continues through `continuedCriteria`), `test/runtime/resuming.test.ts`,
  `test/s1-spawn.test.ts`, `test/cli/keeper.test.ts`, `test/cli/group.test.ts` → exit 0, 473 tests, 473 pass (182 s).
  F2's test alone, `node --test --test-name-pattern='moved from planned' test/cli/continue.test.ts` → 1 run, 1 pass.
- `node --test test/rewrite-references.ts` → 98 tests, 98 pass; it rewrote the three references of What was done,
  item 7, one line each, read in `git diff`.
- The T-09 budgets, measured with the budget test's own reading (UTF-8 bytes / 4, every module on) in a scratch test
  outside the repository: keeper 3,062 of 3,063 ≈tokens before and after, coordinator 9,860 → 9,861 of 11,832.
- `npx tsc --noEmit` → exit 0, no output (after the last edit).
- AC-5, run again after review round 1: `npx biome check --error-on-warnings .` → exit 0, "Checked 403 files …
  No fixes applied."; `npx biome check --error-on-warnings adrian-rebuild` → exit 0, "Checked 38 files … No fixes applied.";
  `node adrian-rebuild/tools/check.mjs` → exit 0, "… PL summaries: 611 files; ticket folders: 134; changes: 126
  entries; 0 errors" (with this file in place).
- AC-3 (`fails-before.mjs`) and AC-4 (the gate): the main session's runs.

## Fails before

The implementer's runs of the new and changed tests on the source as at `HEAD` (`8dd06ee5`), before any change of
`src/` or `templates/` follow the main session's run.

AC-3, the main session's `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-063.fails2`
on the tree after review round 1's fixes → exit 0: the 8 new and changed test files at `8dd06ee5` (`test/cli/continue`,
`migrate`, `show`, `spawn`, `ticket`, `test/job/record`, `test/s8-groups`, `test/spec/acceptance`), tests 246, pass
226, fail 20, every failure a new or changed test of this ticket: the parser file (module not found), the three
refusals of spawn and two of continue, two of `ticket check`, the records' validators and their read, the copy and its
commit at spawn and at continue, F2's moved ticket, the migrate report, the show block and the keeper-continuation
golden; no `WRAPPER_NOT_READY`. Before round 1 the same tool gave 245 tests, 19 fail (F2's test was not yet written).

The implementer's runs:

- `node --test test/spec/acceptance.test.ts`: 1 failing, `Error [ERR_MODULE_NOT_FOUND]: Cannot find module
  '…/src/spec/acceptance.ts'`.
- `node --test --test-name-pattern='ticket|TICKET|ACCEPTANCE|SEVERAL' test/cli/spawn.test.ts`: 8 run, 6 failing.
  The record held no criteria (`actual: [ undefined, undefined, undefined ]` for the ticket, criteria and commit), and
  each refusal test's spawn started its job (`SEVERAL_TICKETS`: `+ 0, + null` against `- 1, - 'SEVERAL_TICKETS'`).
  Passing: the unchanged "a worker's edit of a planned ticket …", which the pattern matched, and the Decision 5 guard
  (deviation 4).
- `node --test --test-name-pattern='criteria|TICKET_NOT|ACCEPTANCE' test/cli/continue.test.ts`: 4 run, 4 failing,
  each on `{"class":"environment","code":"BAD_DATA"}`: the parent's record names `ticket`, `criteria` and
  `criteriaCommit`, fields the record at `HEAD` does not know.
- `node --test --test-name-pattern='Acceptance|ticket new, its template' test/cli/ticket.test.ts`: 3 run, 2 failing
  (the check passed the untyped line; the template's comment was still `- <!-- One observable result … -->`), 1
  passing (the done-lane guard, deviation 4).
- `node --test --test-name-pattern='both runs of migrate|ticket check passes every ticket' test/cli/migrate.test.ts`:
  2 run, 1 failing (no `acceptance:` line after the `maxJobs:` line), 1 passing (R-140's test, whose fixture only
  gained typed sections).
- `node --test --test-name-pattern='names a ticket shows' test/cli/show.test.ts`: 1 run, 1 failing (no `criteria:`
  block).
- `node --test --test-name-pattern='criteria|criterion' test/job/record.test.ts`: 3 run, 3 failing (the record refused
  the unknown field `criteria`).
- Review round 1, F2's test, written before its fix and run on this change's tree as it stood after round 0: `node
  --test --test-name-pattern='moved from planned' test/cli/continue.test.ts` → 1 run, 1 failing, the continuation
  refused: `Error: the final line names no job: ticket spec/features/planned/F002-moves/ticket.md is not in the
  published copy of main at e4fd105…, which a job's criteria come from; …` and
  `{"class":"refused","code":"TICKET_NOT_PUBLISHED","next":"limen continue 2026-12-04-say-first-eee5b46c 'say next'"}`.
  At `8dd06ee5` the parent's spawn records no ticket, so the continuation records none either and the test fails on
  the parent's `ticket` (the main session's `fails-before.mjs` run shows it).

## Deviations from the ticket

1. Lanes of the check (Decision 3): `ticket check` and land's check read the `## Acceptance` of the changed tickets in
   `planned/` and `active/` only. Decision 3 names "the tickets the checks read today (those a branch changes)", and
   the checks read a done ticket too; but a done or dropped ticket is history that no spawn reads again (R-061
   Decision 4, which lets it have no front matter, and Decision 11, which does not read it). Checking it would refuse a
   branch that touches any of the corpus's 173 done tickets with prose sections. The test "ticket check passes a branch
   that changes a done ticket whose ## Acceptance is prose" holds the reading. The spawn reads its ticket in any lane.
2. The specs register states the two forms of a criterion and the refusal, not the brackets (Decision 9: "states the
   grammar"). The keeper's T-09 budget leaves one ≈token: its message was 12,246 bytes, 3,062 of 3,063 ≈tokens, with
   every module on; the new line keeps it at 12,249 bytes, 3,062 ≈tokens (the coordinator: 39,439 to 39,442 bytes,
   9,860 to 9,861 of 11,832). The brackets cost about 60 bytes more, which a raise in `plan.md` → `## Decisions` would
   need, a reserved path. The ticket template's comment, which `limen ticket new` copies into every new ticket, shows
   the whole grammar, brackets included.
3. `bad-path` also refuses an empty or `.` part of a path (`src//spec/`, `./src/`), besides Decision 1's leading `/`,
   `..` and glob: such a path never equals a path a diff names, so its scope would match nothing.
4. Two new tests pass before the change by design, against Change 8's "Each fails at `fda16e2`": they hold what stays
   unchanged, "a spawn whose task names no ticket starts its job and records no ticket and no criteria" (Decision 5)
   and "ticket check passes a branch that changes a done ticket whose ## Acceptance is prose" (deviation 1).
5. Tests outside AC-2's files: `test/job/record.test.ts` (the three record fields read, and two `BAD_DATA` tests of the
   criterion validator, T-27), and two fixtures the new reads reach (What was done, item 9).
6. When only acceptance errors refuse, land's and `ticket check`'s output names no keeper (What was done, item 2).
7. Readings the ticket leaves open, each recorded here for the review: the report of `limen migrate` reads the
   checkout's tickets, as its tickets step does (R-140), not the published copy, since the coordinator types a ticket
   in the checkout; `continue` refuses with spawn's two codes when the parent's ticket is gone from the copy's open
   lanes (after review round 1, F2: not only from its recorded path) or its section is now untyped, also for the group
   round driver and the sweep's resume; `TICKET_NOT_PUBLISHED` names the
   same command in `next` and says in its message that the owner channel publishes main on its next run (Decision 6's
   "its `next` says", read with D-046 (1), since `next` holds a command or null); `ACCEPTANCE_INVALID` has `next` null,
   since its fix is an edit on main.
8. Review round 1, F2 (`ticket.md` → `## Decisions`), changes deviation 7's reading of `continue`: the parent's ticket
   is looked up by its folder's `FNNN-slug` name in the copy's `planned/` and `active/` lanes when its recorded path is
   gone. A folder whose slug was renamed, or a ticket that moved to `done/` or `dropped/`, is not followed and refuses
   `TICKET_NOT_PUBLISHED`, naming the recorded path. The spawn keeps the exact path its task names, which
   `TICKET_NOT_AT_BASE` already holds to the base commit. Review round 1 confirmed deviations 1–3.

## Open points

1. `status --ticket FNNN` (T-20 (2), T-24): D-061 places it with "the ticket that first records the job's ticket",
   which is R-063 now, but R-063's `## Change` does not name it and T-24, whose Check holds its test, is R-067's. Left
   out here; review round 1 placed it in R-067 (`ticket.md` → `## Decisions`).
2. `docs/` describes neither the grammar, the three new refusals, the `criteria` block of `limen show`, nor the new
   `limen migrate` lines; `## Change` names no docs. R-081 writes the docs from the final code, or the main session
   places a note.
3. `copiedText` reads a ticket path that is a symbolic link on `main` through the link. The path must also be a file at
   the job's base commit (`TICKET_NOT_AT_BASE`), and the copy is `main`'s tree; the text only becomes criteria.
4. R-065 (T-22 (2)) also refuses a spawn whose ticket's commit is not yet published; by Decision 6 it reuses
   `TICKET_NOT_PUBLISHED`.
5. The plant's ticket has one Judgment and no Check, so R-159's runner will run no command in the suite's every job
   that names it.
6. A keeper's task names the ticket at its candidate's tip, so a keeper of a ticket that only the branch holds now
   refuses `TICKET_NOT_PUBLISHED`; the keeper is cut by R-066.
7. For R-064: the record's criterion validator takes only `AC-<n>` IDs (`CRITERION_ID` of `src/spec/acceptance.ts`),
   so R-064's fixed judgments `AC-tests` and `AC-docs` (its Decision 3) need it widened where they are recorded; and
   R-064 Decision 1 stops R-063's copy for a reviewer's `Ticket:` pointer, which spawn makes for every role now.

## Unmeasured

- The seat projects' open tickets are not in this repository: how many the report of step 6.2 names, and their typing
  by hand, are seen at step 6.2's dry run (no M-NN).
- The specs register's line changes the coordinator's and the keeper's fixed context by 3 bytes each (deviation 2):
  `unmeasured` here as M-01 and M-13, which the main session measures at the stage's close.
