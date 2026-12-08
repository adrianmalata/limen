<!-- PL: Ticket R-182 (T-07, A-044, A-051; D-238 (3), D-242 (2), D-224 (2)): po R-181 zadanie joba ticketu to tylko
linia `Ticket:` i ewentualnie notatka koordynatora, a T-07 chce zadania budowanego przez kod ze stałego szablonu.
Zmiana: sekcje Ticket, Outcome, Scope i Out of scope z commita bazowego, Criteria z rekordu dosłownie ze zdaniem A-044
(i wariantem ankiety), Seam (`--seam`, sprawdzany przy commicie bazowym) i Lead from the coordinator; test golden;
sekcja "Tasks" podręcznika koordynatora wychodzi; do tego dwie uwagi recenzji R-181. Stan: zrobiony w nocy 7/8.12
(delegated); Decisions (1)–(4) to ustawienia nocne do potwierdzenia rano. -->

# R-182 Limen builds a job's task from its ticket

## Problem

T-07, quoted from `taste.md`: "Code builds a job's task from a fixed template: the ticket's Outcome, Scope and Out of
scope sections from the base commit on `main`, the criteria from the record verbatim (A-031, A-044), the owner's
decisions for the ticket (A-034), and the prior-findings path for a repair (A-035). The coordinator gives only an
optional `--seam <path>` (code checks that it exists at the base commit) and an optional `--note` with a hard limit of
120 words, inserted as a section "Lead from the coordinator (a lead, not a fact)"." Its Check: "a golden test of the
template (A-051); `--seam` with a missing path and `--note` over the limit refuse (exit code 1); a test that the task
carries the record's criteria and the ticket sections from the base commit."

D-238 (3), quoted from `plan.md`: "R-182 (M, after R-181) "Limen builds a job's task from its ticket" (T-07): the fixed
template from the base commit's Outcome, Scope and Out of scope, the record's criteria verbatim with A-044's sentence and
a survey's variant (D-224 (2)), R-064 Decision 9's block, `--seam` checked at the base commit, `--note` within 120 words,
and T-07's golden test (A-051); T-07's owner decisions for the ticket are R-179's". D-238 also gives R-182 "the criteria
in the task and the survey's sentence (R-042, R-064 Decision 9, R-157, D-224 (2)) and the "## Tasks" list", and R-067's
commit turned the manual's `removed by R-067 (T-07)` marks into `removed by R-182 (T-07)`.

D-242 (2), quoted from `plan.md`: "R-182: the task's sections in T-07's order, each heading literal: `Ticket` (the
path), `Outcome`, `Scope` and `Out of scope` from the base commit, `Criteria` (the record's, verbatim, then A-044's
sentence for the kinds present, "Limen will run the Checks" and "the reviewer will judge the Judgments", and for a
survey "the coordinator reads the notes" in place of the reviewer's part, D-224 (2)), `Seam` (one `--seam <path>`,
checked at the base commit, exit 1 when it is absent there) and `Lead from the coordinator (a lead, not a fact)`
(R-181's `--note`, R-181 Decision (5)); no empty section, so the owner's decisions are a section R-179 adds (D-237 (2)),
not an empty slot (R-067's point 14); `limen continue` keeps the coordinator's instruction, with no template (point 8);
the write-once label keeps the title at the spawn (point 9); T-07's golden test (A-051)."

The note of `## Tickets` (R-182, moved from R-067 by D-238): "A-044's task sentence "the reviewer will judge them" is
false for a survey ticket, whose `AC-2` no review judges (D-224 (2)); the task built for a survey says who reads the notes
instead."

R-181's review, round 1 (`adrian-rebuild/R-181-spawn-by-ticket-number/review.md`), notes 2 and 3, given to this ticket
under D-092: "`templates/modules/group/manual.md:2` still says "never use `spawn --role coordinator`", and
`templates/spec/workspace.md:3` shows `limen spawn --repo <directory>` with no role word"; "`SpawnRequest.role` is set by
no caller now, and `askedSubject` still reads it with no validation".

Facts at the commit of R-181 (read by the main session with `git grep` and `sed -n`, D-161 (b)):
1. `src/job/spawning.ts`: a worker's or reviewer's task is `ticketTask(path)`, the line `Ticket: <path>` (R-181:
   "which R-182 builds out from the ticket"); `--note` becomes the section under `LEAD_HEADING` ("## Lead from the
   coordinator (a lead, not a fact)", `leadSection`, `BAD_NOTE` over 120 words); a review's task ends with
   `reviewTail` (R-064 Decision 9: the candidate, the answer's form, one line per Judgment asked and per one carried
   over, no Check); the record holds the ticket's criteria copied at the spawn (`RecordedCriteria`, R-063, read at the
   base commit through the published copy).
2. `src/spec/sections.ts` `sectionNamed` finds a ticket's `## <name>` section; a ticket's criteria are written by
   `criterionLine` (T-25 (1)).
3. `templates/manual.md` holds the section marked `<!-- source: AU-127, AU-107, removed by R-182 (T-07) -->` (the job
   shapes and "A good handoff carries the outcome, a verified `Ticket:` path, …"), and a passage of the "Default loop"
   whose source comment names `removed by R-182`; `test/templates.test.ts` checks that a `removed by R-NNN` mark names a
   ticket of the plan's table, and the coordinator's context message is at its budget
   (`test/runtime/context-message.test.ts`, T-09).
4. `SpawnRequest.role` (`src/job/spawning.ts`) is set by no caller since R-181.

Rules: T-07, A-044, A-051, D-224 (2), T-09 (budget), T-10 (limits where the artefact is made), T-25, T-29, T-37.

## Change

1. Tests first, failing at the commit of R-181:
   - `test/job/spawning.test.ts`: the task of a worker of a ticket with all sections (golden, A-051): `## Ticket` (its
     path), `## Outcome`, `## Scope`, `## Out of scope` (each the ticket's section text at the base commit, verbatim),
     `## Criteria` (the record's criteria lines verbatim, then "Limen will run the Checks." when a Check is present and
     "The reviewer will judge the Judgments." when a Judgment is), `## Seam` (with `--seam`), and the lead section
     (with `--note`), in that order; a section the ticket lacks or leaves empty is left out, never an empty heading; a
     survey ticket's criteria end with "The coordinator reads the notes." in place of the reviewer's sentence.
   - `test/job/spawning.test.ts`: a reviewer's task holds `## Ticket`, `## Outcome`, `## Scope`, `## Out of scope`, then
     R-064 Decision 9's block as today (candidate and the Judgments to answer), with no `## Criteria` section of its own
     (Decision (1)).
   - `test/cli/spawn.test.ts`: `--seam <path>` of a path that does not exist at the base commit exits 1 (`NO_SEAM`,
     naming the path and the commit) and leaves the snapshot identical; one that exists is in the task; a second
     `--seam` is a usage error (exit 2); a change of the ticket in the checkout after the base commit does not reach the
     task (the sections come from the base commit).
   - `test/cli/continue.test.ts`: `limen continue <job> "<instruction>"` keeps the coordinator's instruction as the
     task's text, with no template (D-242 (2), point 8).
   - `test/runtime/context-message.test.ts`: the coordinator's message holds no "Every job has a shape" section and
     stays within its budget.
2. `src/job/spawning.ts`: `ticketTask` becomes the template of D-242 (2), built from the ticket's file at the spawn's
   base commit (the published copy that R-063 reads the criteria from) and the record's criteria; `--seam` (registry
   entry `spawn`, one value, a path relative to the repository) checked at that commit; `SpawnRequest.role` and its
   read in `askedSubject` go (R-181 note 3).
3. `templates/manual.md`: the section marked `removed by R-182 (T-07)` goes, and the Default loop's passage marked so
   loses the hand-written handoff it describes, within the budget (T-09); `templates/modules/group/manual.md:2` and
   `templates/spec/workspace.md:3` name the forms R-181 left (R-181 note 2).
4. `docs/commands.md` (`limen spawn`'s `--seam` and the task), `docs/jobs.md` (what a job's task holds).

## Out of scope

- The owner's decisions for the ticket in the task: R-179 (D-237 (2)), which adds its section.
- The prior-findings path of a repair and a re-review: R-183.
- The job label: R-067 (done).

## Acceptance

- AC-1: `node --test test/job/spawning.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts` → exit 0.
- AC-3: `node --test test/cli/continue.test.ts` → exit 0.
- AC-4: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-5: `node --test test/templates.test.ts` → exit 0.
- AC-6: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-182.fails
  test/job/spawning.test.ts test/cli/spawn.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-7: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-182.gate` → exit 0.
- AC-8: `npx biome check --error-on-warnings src/job/spawning.ts src/registry.ts test/job/spawning.test.ts
  test/cli/spawn.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-9 (judgment): the task of a ticket's job is built by code only, from the base commit's ticket and the record's
  criteria; the coordinator adds only `--seam` and `--note`; no section is empty; the manual no longer teaches a
  hand-written handoff.

## Migration

None: a job's task is written at its spawn; jobs spawned before keep theirs.

## Risk

- A ticket whose sections are long makes a long task: the ticket check bounds the ticket's prose (T-10), so the task
  is bounded by it.

## Rollback

`git revert $(git log --format=%H --grep='^R-182:' adrian-rebuild)`; nothing on disk changes format.

## Decisions

- 2026-12-08 (settled by the night run of 2026-12-07/08 under D-183 and D-186 while writing this ticket from D-242 (2)
  and the notes; night defaults, for Adrian to confirm in the morning):
  (1) A reviewer's task takes the ticket's sections and keeps R-064 Decision 9's block in place of a `## Criteria`
  section, since that block already lists the Judgments it answers and Checks are Limen's (D-238 (3) names the block).
  (2) Headings are literal (`## Ticket`, `## Outcome`, `## Scope`, `## Out of scope`, `## Criteria`, `## Seam`, and
  R-181's lead heading), each section's text verbatim from the base commit's ticket.
  (3) `--seam`'s refusal is `NO_SEAM`, exit 1, naming the path and the base commit; `next` null (T-37: only new words
  mend it).
  (4) R-181's review notes 2 and 3 are fixed here (D-092).
