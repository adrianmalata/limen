<!-- PL: Ticket R-063 (A-031, T-06, T-12, D-217): typowana sekcja `## Acceptance`, czyli gramatyka linii (`AC-N
Check: ...` i `AC-N Judgment: ...`), jej parser w `src/spec/`, walidacja w `limen ticket check`, odmowa spawnu dla
nietypowanego ticketu, kopia kryteriów z opublikowanej kopii do rekordu joba (także przy `continue`), teksty szablonu i
rejestru oraz raport `limen migrate` o otwartych ticketach bez typów. Runner checków i komenda bramki projektu to
R-159, rejestr limitów to R-160 (podział D-217). Stan: napisany 4.12 przez `limen-rebuild-77` z inwentarza;
`ready`. -->

# R-063 Typed acceptance: the line grammar, `ticket check`, and the criteria copied into the record at spawn

## Problem

A-031 (medium, determinism, `fix`), Decision quoted: "(1) Every line of a ticket's `## Acceptance` has an ID and a
type: `Check: \`<command>\`` (run by Limen) or `Judgment: <criterion>` (judged by the reviewer). `limen ticket check`
validates: section present and non-empty, every line typed, no filler; a spawn for a ticket without a valid section
refuses. (2) At spawn Limen copies the criteria from `main` (published copy) into the record; the job's branch cannot
change what is checked; a change after spawn needs a ticket change on `main` and `continue`, and the wake shows it. …
Existing tickets with prose `## Acceptance` are rewritten at their next spawn." Parts (3) and (6)–(8), the runner and
the gate command, are R-159's; the per-ID answers of (4) and the fixed judgments of (5) are R-064's (D-217, Decision 8
below).

- T-06: "A `Judgment` may declare a path scope in the ticket (`Judgment [paths: …]: …`) … `limen ticket check`
  validates the scopes."
- T-12 (1): "Markdown is parsed only for section headings and the fixed line format of `## Acceptance` (A-031);
  shorter parsers with tests on synthetic fixtures." Its Check: "parser tests (valid input, every refusal, edge cases)".
- T-10: the ticket's limits are enforced "(prose sections, Acceptance excluded) in `limen ticket check`".
- D-217 (2026-12-04): R-063 keeps the grammar, `ticket check`, the spawn's refusal and copy, the copy at `continue`,
  the texts and the migration report.

Facts at `fda16e2`, from `evidence/inventories/R-063.md` (read at `d0c93d1`), the lines below checked again by the main
session (D-161 (b)):
1. No code reads `## Acceptance` (inventory §1). The one section parser is `sections`/`sectionNamed`
   (`src/spec/sections.ts:18`, `:30`). It ignores headings inside fences and imports nothing.
2. `limen ticket check` (`checkBranchTickets`, `src/spec/ticket-check.ts:26-60`) and land's check (`landTicketCheck`,
   `:65-…`) read the front matter, titles and duplicate numbers of the tickets a branch changes. `TICKET_CHECK_FAILED`
   puts the lines on stderr and names `next`. Diagnostic codes have the form `ticket.duplicate-id`
   (`src/spec/tickets.ts:139`, `ID_PATTERN` `:26`).
3. Spawn refuses `TICKET_NOT_AT_BASE` for a `Ticket:` path under `spec/` that is missing from the base commit
   (`assertTicketsAtBase`, `src/job/spawning.ts:595-601`, called at `:330`). It reads the pointers with `ticketPointers`
   (`src/project/planning.ts:19-25`), each the path of a `ticket.md`.
4. The published copy: `promptRoot(root)` (`src/project/published-copy.ts:126-133`) gives the copy's folder or throws
   `NO_PUBLISHED_COPY` (exit 4). `copiedCommit(root)` (`:340-348`) gives its commit. `continue` already calls
   `promptRoot(root)` before any write (`src/job/continuation.ts:259`).
5. The record: `RECORD_VERSION = 1`, "a field added later is optional for a record of this version"
   (`src/job/record.ts:43-44`). `JobRecord` is at `:205`. It has no field for the ticket or the criteria; `openChecks`
   (`:232`) is history only. `limen show` prints `open-checks` (`src/job/view.ts:111`).
6. `limen migrate [--dry-run]` reports owner settings through `settingLines` (`src/project/owner-drift.ts:179`) after its
   ticket step (R-140).
7. Texts:
   - The ticket template's section is `## Acceptance` and `- <!-- One observable result or check per line. -->`
     (`templates/spec/features/_template/ticket.md:21-23`).
   - The specs register says "Acceptance: three to six bullets, …" (`templates/registers/specs.md:12`).
   - `templates/manual.md:122` marks its Own work section "removed by R-063 (A-031)", on the sentence that ends "there
     is no configured check registry". That stays true until the gate command exists, which is R-159's.
8. The plant fixture's ticket (`test/plant.ts:123-136`) has no `## Acceptance`, and no test file holds one (inventory
   §7).
9. Corpus (inventory §6): none of the author's 200 tickets at `rebuild-base` is typed, and none can be typed
   mechanically. The seat projects' tickets are not in this repository.

Rules: z. 14 and z. 21 (the criteria are code's, not prose), T-01 and T-03 (typed refusals), T-25 (one parser), T-28 (1)
(a test per refusal), T-29.

## Change

1. The grammar (Decision 1) and its parser, in a new `src/spec/acceptance.ts` on top of `sectionNamed` (Decision 2).
   It returns the criteria or diagnostics with codes of the form `ticket.acceptance-<rule>`.
2. `limen ticket check` and land's check validate the `## Acceptance` of each ticket they check (Decision 3).
3. Spawn, for a task that names a ticket (Decision 4), reads that ticket from the published copy (Decision 6).
   - It refuses an untyped or missing section, naming the ticket, the line and the rule.
   - Otherwise it writes the ticket's path, the criteria and the copy's commit into the record (Decision 13).
   - A task that names no ticket is unchanged (Decision 5).
4. `continue` reads the parent's ticket from the published copy again (Decision 7).
5. `limen show <id>` prints the recorded criteria and the copy's commit (Decision 12).
6. `limen migrate` and `limen migrate --dry-run` report the open tickets whose section is missing or untyped
   (Decision 11).
7. The texts (Decision 9). The plant fixture's ticket gains a typed section, so existing spawns with `Ticket:` keep
   passing.
8. Tests first: the parser's tests on synthetic fixtures (valid lines, every refusal, edge cases) in a new
   `test/spec/acceptance.test.ts` (T-29), and a test per new refusal and per path of Changes 2–6. Each fails at
   `fda16e2`.

## Out of scope

- Running a `Check`, the gate command, the review spawn's refusal, the wake's line and the steer's text (R-159).
- The reviewer's per-ID answers, the fixed judgments and the carry-over of a `met` (R-064; Decision 8).
- Whether the published copy holds the ticket's last commit (R-065, Change 8; Decision 6).
- T-10's registry of limits (R-160).

## Acceptance

- AC-1: `node --test test/spec/acceptance.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/ticket.test.ts test/cli/migrate.test.ts
  test/cli/show.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-063.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-063.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): the grammar is Decision 1's, with one parser. Every refusal the change declares in the registry has
  a test. The criteria come from the published copy, never from the job's worktree. A task that names no ticket spawns
  as before.

## Migration

`limen migrate --dry-run` and `limen migrate` name each open ticket whose `## Acceptance` is missing or untyped
(Decision 11). Each one is rewritten by hand at its next spawn, which refuses until then (A-031; step 6.2). The test runs
the report on a fixture with a typed, an untyped and a done ticket. Records need no migration: the new fields are
optional (fact 5).

## Risk

- Every open ticket in the seat projects must be typed before its next spawn. The report of Change 6 lists them at step
  6.2's dry run, and the refusal names the line to fix.
- A spawn whose task names more than one ticket now refuses (Decision 4). If an existing flow or test does so, the
  implementer stops with `BLOCKED` and the cases, before changing it.
- A workspace without Git has no published copy (D-181 (3)), so a spawn there that names a ticket refuses with
  `NO_PUBLISHED_COPY`, as its prompts already do.

## Rollback

`git revert $(git log --format=%H --grep='^R-063:' adrian-rebuild --)`. After a revert, a record this change wrote
holds `ticket`, `criteria` and `criteriaCommit`, which the older reader refuses as `BAD_DATA` (`object(RECORD_FIELDS)`,
`src/boundary.ts:339`; D-079), as R-152's and R-068's new fields are; the rollback of that format is the snapshot of
`## Deployment` 0.1 (`## Stages` → conventions). Tickets typed by hand stay typed, which the older release reads as
prose.

## Decisions

Settled by the main session under D-183 and D-186 on 2026-12-04 (`limen-rebuild-77`), from the inventory's open points;
each is Adrian's to overturn.

- Decision 1 (points 1 and 13, the syntax only): one criterion per line, each a list item:
  - `- AC-<n> Check: \`<command>\`` passes when the command exits 0. A negation is the command's own, run by `sh`
    (R-159). No `→ exit` form: that is the rebuild's allow-list form (D-025), not Limen's.
  - `- AC-<n> Check [timeout: <minutes>m]: \`<command>\`` overrides the run's default timeout (A-031 (3)). The default,
    and any upper bound, are R-159's.
  - `- AC-<n> Judgment: <criterion>`.
  - `- AC-<n> Judgment [paths: <path>, …]: <criterion>` (T-06). A path is relative to the repository, with no `..`, no
    leading `/` and no glob. A trailing `/` makes it a folder.
  - `<n>` is a positive integer with no leading zero, and IDs are unique within the section. The command is one
    backtick span with no backtick inside it.
  - Blank lines may stand between items. Any other line is refused: prose, an HTML comment, a nested item, a
    continuation.
  - Why: A-031 fixes the words `Check:` and `Judgment:` and an ID; T-06 fixes the bracket. The `AC-<n>` ID is the form
    of every rebuild ticket and of `tools/review-verdict.mjs`'s answers, which R-064 parses as `<ID>: met | …`. One
    bracket form serves both kinds.
- Decision 2 (point 2): the parser is `src/spec/acceptance.ts`, the one reader of the section (T-25, T-12 (1)).
- Decision 3 (point 3): the check covers the tickets the checks read today (those a branch changes) and, at spawn, the
  job's ticket. It refuses a missing section, a section with no criterion, any untyped line (the template's
  placeholder is filler), a duplicate ID, a bad scope path and a bad timeout. There is no count limit (T-10: Acceptance
  excluded).
- Decision 4 (point 4): the job's ticket is the one `Ticket:` pointer under `spec/` in the task (fact 3). A task with
  more than one such pointer refuses at spawn, naming them, since the record holds one ticket's criteria. A-073's
  "exactly one" for worker and repair spawns, which also refuses none, stays R-067's.
- Decision 5 (point 5): a task with no ticket pointer records no criteria and is not refused (A-031 (1) speaks of "a
  spawn for a ticket").
- Decision 6 (point 6): the criteria come from the ticket's file in the published copy (`promptRoot`, `copiedCommit`).
  A copy without that file refuses the spawn, and its `next` says that the owner channel publishes `main` on its next
  run, so the spawn can be repeated then. Whether the copy holds the ticket's last commit is R-065's Change 8. Of R-063
  and R-065, the one that lands second reuses the other's refusal for a ticket missing from the copy (T-25).
- Decision 7 (point 7): `continue` reads the parent's ticket from the published copy again. The continued record holds
  the criteria and that commit. When they differ from the parent's, `continue` prints one line naming the IDs added,
  removed or changed. The wake's line is R-159's.
- Decision 8 (points 19 and 20): the fixed judgments of A-031 (5), with T-06's automatic scopes, and the carry-over of a
  `met` outside a scope are R-064's, which parses the answers and knows the diff. A-031 (5)'s `docs/` judgment depends
  on the diff, which is known only at review. R-063 parses and records `[paths: …]`. Changed on 2026-12-04 by R-064
  Decision 3 (`limen-rebuild-78`, under D-183): the carry-over of a `met` is R-069's, which knows the previous review
  of a ticket; the fixed judgments stay R-064's.
- Decision 9 (point 25):
  - `templates/registers/specs.md:12` states the grammar and drops "three to six" (T-10).
  - The template's placeholder becomes a comment that shows the grammar. `ticket check` refuses it as filler, so a new
    ticket cannot keep it.
  - `templates/manual.md:122`'s marker names R-159 in place of R-063 (fact 7).
  - `templates/worker.md` and `templates/reviewer.md` are unchanged until R-159's runner makes their "full checks"
    sentences untrue (T-09).
- Decision 10 (point 26): the ticket keeps the word `Check:` (A-031 (1)), and the record's field is `criteria`, which no
  name of R-122's GitHub checks uses.
- Decision 11 (point 27): both runs of `limen migrate` print one line per ticket in `planned/` or `active/` whose
  section is missing or untyped, naming the ticket and its first refused line, after the settings lines. The report
  rewrites nothing and changes no exit code. Done and dropped tickets are not read.
- Decision 12 (point 34): `limen show <id>` prints each recorded criterion with its ID and kind, and the copy's commit.
  `limen stats`' check results and times stay with R-076.
- Decision 13 (point 15, R-063's part): the record gains three optional fields: `ticket` (the pointer's path),
  `criteria` (each with `id`, `kind` `check` or `judgment`, `text`, and `timeoutMinutes` or `paths` when given) and
  `criteriaCommit` (the copy's commit). Its version stays 1 (fact 5). The runs per tip are R-159's.
- Decision 14 (point 33): R-157's `--survey` already depends on R-063 (D-215), so nothing changes.
- Review round 1 (2026-12-04, `review.md`), the findings to fix, by the resumed implementer:
  - F1 (note 10): the header comment of `src/job/spawning.ts` (line 5, 156 columns) is wrapped at 120, and the header
    of `test/cli/show.test.ts` no longer breaks off mid-paragraph.
  - F2 (note 6; Decision 7 reads "the parent's ticket", not its path): when the published copy no longer holds the
    parent's recorded `ticket` path, `continue` looks for the same ticket folder (its `F…-slug` name) in the copy's
    `planned/` and `active/` lanes, records the path it finds and reads the criteria there; only a ticket found in
    neither refuses `TICKET_NOT_PUBLISHED` as now. A test first: a parent spawned on a `planned/` ticket that a later
    commit on `main`, published, moved to `active/` continues and records the `active/` path; it fails at `8dd06ee5`.
- Review round 1, the notes kept as they are, each with its reason in `review.md`: Deviations 1–3 confirmed; the
  keeper's refusal (R-066 cuts the keeper); criteria read at validate, not again under the jobs lock (one reading of
  the link gives the text and its commit together); `limen show`'s criteria line over 100 characters (T-10 names
  `status`); `status --ticket` placed in R-067, which owns T-24 and depends on R-063 (D-061's assignment was the
  session's reading, settled again under D-183).
