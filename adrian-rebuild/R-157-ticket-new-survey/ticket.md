<!-- PL: Ticket R-157 (T-34 (2), D-214, D-215, D-224): `limen ticket new --survey` pisze kryteria ticketu survey w
gramatyce R-063 (`AC-1` Check, że `notes.md` istnieje, i `AC-2` Judgment, że notatki odpowiadają na pytania), a runner
R-159 nie uruchamia bramki projektu, gdy zmiana joba dotyka tylko `spec/` (157.2 (a)). Wyjątek landu bez `met` na
Judgmentach dla zmiany tylko w `spec/` (157.1 (a)) zapisze R-071; tu stoi jako fakt. Stan: napisany 5.12 przez
`limen-rebuild-82` z inwentarza `evidence/inventories/R-157.md` i odpowiedzi Adriana na arkusz wariantów (D-224),
sprawdzony przy `616b2591`; noc 5/6.12 sprawdziła go ponownie przy `a9b31d6b` (po R-160–R-162) i ticket jest `active`. -->

# R-157 `limen ticket new --survey` writes a survey ticket's criteria

## Problem

Sources (`evidence/inventories/R-157.md`, read-only at `5756e053`; the code it cites is unchanged at `616b2591`):
- T-34 (2): "A question the coordinator cannot answer from a few files is a survey ticket (`limen ticket new
  --survey`) ... its Acceptance holds `Check: notes.md exists` and `Judgment: the notes answer the ticket's questions`;
  the worker writes the notes in the ticket folder, a change only in `spec/`, so no review (A-013 V2)."
- D-215 (notes under `## Tickets`): the flag, the file `notes.md`, the Judgment's words, the questions in the Outcome,
  "survey ticket" everywhere (`templates/registers/specs.md`, `src/old-names.ts`).
- D-224 (2), Adrian 2026-12-05 (157.1 (a)): "a survey ticket's `AC-2` Judgment needs no review; the land of a
  `spec/`-only change needs no `met` on the ticket's Judgments, an exception R-071 writes beside A-012's "every
  Judgment met" (T-34 (2), A-013 V2)."
- D-224 (3), Adrian 2026-12-05 (157.2 (a)): "the project gate (`AC-gate`, A-031 (6)) does not run when a job's change
  against its base touches only `spec/`; the record says "AC-gate not run: the change touches only spec/", a rule in
  R-159's runner and R-071's land conditions, which R-157 carries." D-224 (6): the sheet's settled points stand.
- Today: `limen ticket new` has no `--survey` (`src/registry.ts:776-799`); `newTicket` keeps the template's
  `## Acceptance` comment (`src/spec/ticket-folders.ts:87-94`), which `ticket check` refuses until criteria are written
  (R-063 Decision 9); R-063's grammar wants a Check's command in backticks (`src/spec/acceptance.ts:99-100`) and no glob
  in a Judgment's paths (`:101-102`); the folder moves between `planned/` and `active/` while a job runs
  (`src/job/criteria.ts:4-5`) and no variable names it (`src/config.ts:671-679`); the runner runs the gate after the
  Checks of every writing job's `done` (`src/job/criteria-runs.ts:273-281`), so a notes-only answer waits for the whole
  gate (Limen's own about 580 s, D-213) and a red `main` keeps it from passing.
- Checked by the night run of 2026-12-05/06 at `a9b31d6b`, after R-160, R-161 and R-162: the facts hold, at these
  places. `ticket new` is `src/registry.ts:801`; the runner's gate branch is `src/job/criteria-runs.ts:276`–`:281`
  (`eachResult`), and `outcomeOf` (`:397`–`:406`) makes a run with a reason and no failed result `not run`, so a run
  whose gate was skipped is `not run` with Change 3's reason, as one with no gate command is. R-162 (done) holds the wake
  only while a run is `pending`, so it releases such a run as any other; its review spawn refuses `CRITERIA_NOT_RUN`
  for it, which D-224 (2) (157.1 (a): a survey's `AC-2` needs no review) leaves without effect for a survey. The
  manual's marker is `templates/manual.md:122`; `src/old-names.ts:386` and `test/cli/old-names.test.ts:81` are as
  cited; `templates/worker.md:20` and `:22`, `templates/registers/specs.md:7`, `:11` and `:20` hold the cited texts.
  R-160's templates check (`test/templates.test.ts`) asks a `<!-- limit: <id> -->` or `<!-- judgment -->` mark, after
  the line's last character, on a template line with a number of a bound; the lines Change 4 edits keep their marks.

## Change

1. `src/registry.ts` (`ticket new`, `:776-799`): a switch `--survey` (a `Flag` without `value`, as `DETACHED`, `:208`),
   which combines with `--touches`; its `about`: "a survey ticket: its criteria ask for notes.md answering the questions
   in its Outcome" (T-19, at most 100 characters; final words with R-085). `docs/commands.md` follows by its generator.
2. `src/spec/ticket-folders.ts` (`newTicket`, `:49-101`) and `src/commands/ticket.ts` (`:10-13`): with `--survey`, the
   written ticket's `## Acceptance` holds, in place of the template's comment, two lines written by `criterionLine`
   (`src/spec/acceptance.ts:146-154`, T-25 (1)):
   - ``- AC-1 Check: `test -s spec/features/*/FNNN-*/notes.md` `` (the ticket's number; `*` covers `planned/` and
     `active/` and not `done/<YYYY-MM>/`; no match or two matches fail in `sh`);
   - `- AC-2 Judgment: The notes answer the ticket's questions.` (no `[paths: …]`: a scope path holds no glob).
   The ticket at once passes `limen ticket check`. A project's own `_template/ticket.md` works the same, since only
   `## Acceptance` is replaced. The success line keeps the path and `ids.ticket`; with `--survey` its `next` is `write
   the survey's questions in its Outcome, then limen ticket commit FNNN` (z. 11; words listed for Adrian at gate 5.6).
   No marker of the kind (no front-matter key, no title prefix: T-22, `templates/registers/specs.md:6`).
3. `src/job/criteria-runs.ts` (`:273-281`, R-159's runner): when the job's change against its base commit names at
   least one path and every path is under `spec/` (`git diff --name-only <base> <tip>`), the gate does not run and the
   run records the reason `AC-gate not run: the change touches only spec/`, in the same way as today's reason for a
   project with no gate command, so every reader that accepts a run without a gate command (R-162's wait, once done)
   accepts this one alike. The ticket's own Checks run as today.
4. Texts (the session's words, listed for Adrian at gate 5.6):
   - `templates/registers/specs.md:7` (Outcome): one clause, "a survey ticket's Outcome holds its questions instead";
     `:11` and `:20`: the worker's notes file is `notes.md` in the ticket's folder (one name, T-18).
   - `templates/worker.md:20`: "a survey wants a map written to a notes file" → "a survey wants its map written to
     `notes.md` in the ticket's folder"; `:22`: "to a plain notes file" → "to `notes.md` in the ticket's folder".
   - `templates/manual.md` → Own work: T-34 (2)'s sentence names the command ("A question you cannot answer from a few
     files is a survey ticket, `limen ticket new --survey`: inline time is the owner's wait, and a job runs in
     parallel."); "Producing a deliverable a finished job failed to write, such as survey notes, is coordinator work,
     not a respawn." becomes "When a survey ticket's job fails its run for want of `notes.md`, give it `limen continue
     <id>` to write them, since its Check reads them on the job's tip." The section's marker (`:122`) loses `removed by
     R-157 (T-34)`, since nothing in it is left for R-157 to remove; T-09's budget test
     (`test/runtime/context-message.test.ts`) stays green or records the change as R-065 did.
   - `src/old-names.ts:386`: "a survey job" → "a survey ticket", with `test/cli/old-names.test.ts:81`.
5. Tests, the failing ones first (T-29): `test/cli/ticket.test.ts`: `ticket new --survey` writes both lines, `ticket
   check` passes them, `--touches` combines, the `next`; the Check fails with no `notes.md` and passes once a commit
   adds it, also after `limen ticket start` moved the folder to `active/`. `test/job/criteria-runs.test.ts`: a
   `spec/`-only change records the reason and runs no gate; a change with one path outside `spec/` runs it as today.
   `test/registry.test.ts`, `test/help.test.ts`, `test/templates.test.ts` as their checks need.

## Out of scope

- Land's conditions (R-071, stage 7): it writes beside A-012's "every Judgment met" the exception of D-224 (2) (a
  `spec/`-only change needs no `met` on the ticket's Judgments) and accepts the run of D-224 (3) without a gate; R-157
  only records the run's reason. A test "notes land without review" waits for R-071, since no land needs a review today
  (inventory §1.4).
- A-044's task sentence "the reviewer will judge them" (R-067): false for a survey; R-067's note.
- `limen ticket renumber` rewriting the number in a survey's Check: R-166.
- `templates/manual.md:115` (the Tasks list, removed by R-066 and R-067); `taste.md` and AU record texts that say
  "survey job".

## Acceptance

- AC-1: `node --test test/cli/ticket.test.ts test/job/criteria-runs.test.ts test/cli/old-names.test.ts
  test/registry.test.ts test/help.test.ts test/templates.test.ts test/runtime/context-message.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-157.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-157.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5: `git grep -n -e 'a survey job' -e 'such as survey notes, is coordinator work' -- src/old-names.ts
  templates/manual.md` → exit 1 (exit 0 at `616b2591`).
- AC-6 (judgment): the two criteria are written by `criterionLine` alone; the gate is skipped only when every changed
  path is under `spec/` and at least one path changed; the skip's reason is read as a run without a gate command is.

## Migration

None: the flag is new and existing tickets are untouched; hand-made survey tickets with prose Acceptance are named by
R-063's `limen migrate` report (R-063 Decision 11). A job's run that skips the gate is a new reason string in an
existing field.

## Risk

- A project whose gate checks files under `spec/` (a Markdown linter) no longer runs it for a `spec/`-only job; the next
  job that touches code runs it on the same files (D-224 (3)).
- The Check's glob depends on the lanes' layout (`spec/features/<lane>/FNNN-slug/`); a later layout change must rewrite
  it (R-166 for the number).

## Rollback

`git revert $(git log --format=%H --grep='^R-157:' adrian-rebuild --)`; survey tickets already written keep their two
criteria, which stay valid R-063 grammar.

## Decisions

From Adrian's answers to the variants sheet (D-224, 2026-12-05, about 18:05, "zgodnie z rekomendacjami"; the sheet:
`/tmp/claude-1000/s/128902914658/scratchpad/inv/R-157-sheet.md`, sent by `limen-rebuild-81`):
- 2026-12-05 (1) D-224 (2), R-157 157.1 (a): a survey ticket's `AC-2` needs no review; the land of a `spec/`-only
  change needs no `met` on its Judgments, an exception R-071 writes beside A-012 (T-34 (2), A-013 V2).
- 2026-12-05 (2) D-224 (3), R-157 157.2 (a): the project gate does not run when a job's change against its base touches
  only `spec/`; the record says "AC-gate not run: the change touches only spec/"; R-157 builds it in R-159's runner.
- 2026-12-05 (3) D-224 (6), settled by the sources as the sheet listed them (D-183): `--survey` a switch of `ticket
  new` with `--touches`; the Check `test -s spec/features/*/FNNN-*/notes.md`; the Judgment's words with no paths;
  `AC-1` Check, `AC-2` Judgment by `criterionLine`; `notes.md` in the ticket's folder; the questions in the Outcome,
  written by an edit and `limen ticket commit`, no `--question`; one clause in the specs register's Outcome line; no
  marker of the kind; the success `next` names `limen ticket commit FNNN`; the `about` within 100 characters, final
  with R-085; "survey ticket" in `src/old-names.ts`; the manual's T-34 (2) sentence stays and the sentence on notes a
  job failed to write is rewritten for the Check; the worker's text names `notes.md`; no migration; R-066's renumber
  (now R-166) rewrites the number in the Check.
- 2026-12-05 (4) Settled by `limen-rebuild-82` under D-183 (engineering, Adrian's to overturn): the worker's general
  notes file and the survey's are one file, `notes.md` in the ticket's folder (inventory open point 8, T-18); an empty
  change runs the gate as today (the skip needs at least one path); the size goes from S to M with the runner's rule.
- 2026-12-05 (5) D-054 (3): the ticket stays `pair`; with these answers its `Run` is `night`.
- 2026-12-06 (6) The night run; night default, for Adrian to confirm in the morning, D-054 (2) (b): the implementer's
  open point 1. Change 3's "the job's change against its base commit" read as the record's `base` makes a
  continuation's change the commits since its parent's tip (`src/job/continuation.ts:581`), so a continuation of a code
  ticket that adds only `notes.md` or another `spec/` file would skip the gate, its run would be `not run`, and R-162's
  review spawn would refuse `CRITERIA_NOT_RUN` until a commit outside `spec/`: a ticket stuck with nothing to change.
  So the change Change 3 reads is the branch's, what land merges (A-031 (7) ties a run to what is merged): `git diff
  --name-only <merge base> <tip>`, the merge base of the tip and the project's `main` (`git merge-base`); when no merge
  base can be read (no `main`, a Git failure), the gate runs, as for an empty change. A survey ticket's branch touches
  only `spec/`, so its gate is still skipped. The skip's reason and every other part of Change 3 stay. Rejected: (a)
  the record's `base`, as written (the stuck continuation above); (b) the base of the branch's first job, found through
  the records of the continuations (more moving parts for the same commits as the merge base while `main` holds no
  part of the branch). R-071's land condition reads the same change (its note).
