<!-- PL: Ticket R-067 (T-24; D-238): etykietę joba (nazwę karty Herdr, listy i slug id) pisze dziś koordynator flagą
`--label` albo bierze ją z pierwszej linii zadania (80 znaków). Zmiana: jedna funkcja buduje etykietę z rekordu i
tytułu ticketu, `<tytuł> · <rola> r<runda> · FNNN` w 40 znakach, `--label` w `spawn` i `continue` kończy się kodem 2,
`limen status --ticket FNNN` filtruje po polu rekordu, sekcja „## Tabs” wychodzi z manuala, a hook wake nazywa kartę
koordynatora nazwą folderu projektu. Spawn po numerze to R-181, zadanie z ticketu R-182, ścieżka ustaleń R-183.
Stan: zrobiony 7.12, tryb delegated, recenzja PASS w rundzie 1. -->

# R-067 The job label is built by code

## Problem

T-24 (`adrian-rebuild/taste.md`): "Code builds a job's label from the record; the `--label` flag is cut (as the route
flags in A-030: given, it exits with code 2 and a `next`). Format: "<ticket title> · <role> r<round> · FNNN", the title
cut at a word boundary with a visible "…", the whole at most 40 characters (the full title stays in the ticket, T-10).
Every part is data: the title is the "what becomes true" sentence, role and ticket come from the record, the round from
the A-015 counter (z. 21). Instead of a refusal (T-10), a test of the building function. The root-owned start script
names the coordinator's Herdr tab (A-025, A-033); job tabs take their names from the label. The "Jobs and Herdr"
section leaves the coordinator manual … The list filter is `status --ticket FNNN`, by the record's field instead of the
label text (amends T-19 and T-20)." Its Check: "a golden test of the building function (worker, repair r2, review r2,
a cut with "…", length ≤ 40); a test that spawn with `--label` exits with code 2; a test that `status --ticket` filters
by the record field; the coordinator manual's tokens measured before and after". 2026-12-01 (D-179 (6)): "the start
script names the coordinator's tab with the project's folder name (`synchronizer · 2 running`), with no role word; the
wake hook keeps its tail".

D-238 (`plan.md`, settled by `limen-rebuild-90` under D-183): R-067 keeps "one builder from the record and the
ticket's title, `<title> · <role> r<round> · FNNN` within 40 characters, the title cut at a word with "…", the round
always (R-069 Decision (2): a first worker is r1), a form for a job with no ticket; `--label` refused on `spawn` and
`continue` with exit 2 and a `next`; Herdr's ` · running` tail outside the label; `shortLabel` and the hand-written
ticket-number patterns through `src/spec/ticket-number.ts`; `limen status --ticket FNNN` by the record's `ticket`; the
whole "## Tabs" section out of the manual …, with a test that a coordinator's tab keeps the project's name; seat step
7.4"; "R-067's commit turns `templates/manual.md`'s two `removed by R-067 (T-07)` marks into `removed by R-182
(T-07)`". The spawn by ticket number is R-181, the task's template R-182, the findings path R-183.

R-069 Decision (2) (`R-069-review-rounds/ticket.md`): each job's round is stored at the spawn or the continue, "so the
label (R-067) and the wake read data (T-24); a first worker is round 1, a review after it round 1, a repair after one
counted round round 2 (T-24's "repair r2, review r2")". D-057 (7.4): `label` is a fact written once at the job's
creation. `## Tickets` notes on R-067: the scratch coordinator on the seat renamed its tab from the project's name to
its subject and set an agent name, as `templates/manual.md` → "This conversation's tab" tells it, so R-067 "takes that
section out of the manual and checks that a coordinator's tab keeps the project's name"; hand-written ticket-number
patterns remain in `src/job/spawning.ts`, `src/job/group-rounds.ts`, `src/job/job.ts` and `hook/wake.ts`; `limen
status --ticket` is R-067's (R-063 `review.md`, note 8).

Facts at `168fbc33` (from `adrian-rebuild/evidence/inventories/R-067.md`, read at `f6e7450e` and checked again here):
1. Spawn's label: `src/registry.ts` `SPAWN` has `--label` ("the job's name in lists and tabs; default the task's first
   line") and `--task-file` ("the task words become the label"); `src/job/spawning.ts` `spawnLabel` (positional words
   with `--task-file` are the label, `TITLE_TWICE`, `NO_TASK`), `normalizeLabel` (`BAD_LABEL`), `taskLabel` (the
   first line cut to `label-characters`, 80, `src/limit-registry.ts`, test "a spawn with no --label takes the first 80
   characters …" in `test/cli/spawn.test.ts`); `validateSpawn` fixes the label before `taskCriteria` and `spawnRound`;
   `warnLabel` warns about a bare `/^F\d{3,}$/i` label and a label a live job holds. The label makes the id's slug
   (`newJobId`, `makeJobId` in `src/job/job.ts`, its own `/\bf\d{3,}\b/i`), the watch tab (`openWatchTab` in
   `src/integrations/herdr.ts`: `${label} · running`), `LIMEN_LABEL` and the output lines.
2. Continue's label: `CONTINUE` has `--label` ("default the parent's label and · continue"); `src/job/continuation.ts`
   `finalLabel = options.label ?? \`${parent.record.label || parentId} · continue\``, the round `continuationRound`.
   Other makers: the quota resume (`src/runtime/resuming.ts`, `· resume N`, `RESUME_LABEL`), GitHub claims
   (`src/integrations/github-claims.ts`, `issue|PR <n> task|review · <claim>`), group teams (`teamJobLabel` in
   `src/job/group-rounds.ts`, its own `/^F\d+/i`).
3. The record: `label` write-once; `ticket` the task's one `Ticket:` path; `round` written at creation (R-069).
   `ticketTitle(text, slug)` in `src/spec/tickets.ts`; the word cut with "…" exists privately as `fitted` in
   `src/spec/board.ts`. The criteria and the ticket's text come from the published copy (`copiedCriteria`,
   `copiedText` in `src/job/criteria.ts`); a review's ticket from the reviewed job's record.
4. Readers of labels: `shortLabel` (`hook/wake.ts`, its own patterns, reorders legacy `F123-…` labels);
   `namedFeatures`, `closedJobFeatures` and `jobFeatures` (`src/job/job.ts`, through `ticketNumbersIn`) for land, the
   board, the resume's task and `closeTicketTabs`; `closeRecordedTabs` closes a tab only when Herdr's label equals the
   recorded label or starts with `<label> · `.
5. The coordinator's tab: `seat/coordinator.ts` names it `basename(root)`; `hook/wake.ts` `updateTabTail` rewrites
   only the tail ("Limen owns the tab tail; the coordinator owns the stem"), keeps any stem and leaves a digits-only
   one. No test covers the tail's rename.
6. `limen status` takes only `--all` (`src/registry.ts`, `src/commands/status.ts`, `projectStatus` in
   `src/project/summary.ts`). Removed flags: a `{ removed: … }` part of a schema and an `OLD_FLAGS` entry
   (`src/old-names.ts`), refused in `src/parser.ts` with exit 2.
7. Texts: `templates/manual.md` "## Tabs" (its source comment `removed by R-067 (T-24)`: the `--label` rule with
   `limit: label-characters`, `--role`, closed features by label, "This conversation's tab", the Herdr layout table);
   "## Default loop" steps 2, 5 and 6 pass `--label` (step 2 "see the label rule above"), its comment `removed by
   R-067 (T-07)`; "## Tasks", comment `removed by R-067 (T-07)`. `templates/modules/research/manual.md` (two `--label
   "…"`), `docs/commands.md` (spawn and continue synopses), `docs/jobs.md` (three examples), `docs/setup.md` (the
   generated limits table and two examples), `docs/seat/agent-setup.md` (the seat smoke spawn). `--label` appears in
   the tests of 15 files; the coordinator's golden is `test/runtime/context-message/owner-facing-coordinator.md`.

Rules: z. 14, z. 21, T-24, T-25 (1) (one builder, one word cut, one tab name), T-10 (40 in the limit registry), T-19
(5), T-38 (validate before any write), T-09 (the manual's budget).

## Change

1. Tests first, failing at `168fbc33`:
   - `test/job/label.test.ts` (new), a golden of the builder: a worker of round 1 (`<title> · worker r1 · F001`), a
     repair (a worker of round 2), a review of round 2, a role other than worker and reviewer, a ticket job with no
     round, a long title cut at a word with "…" so the whole is exactly at most 40 characters, a title of one word
     longer than the room, and a job with no ticket (`<first line> · <role word>`, cut likewise).
   - `test/cli/spawn.test.ts`: `limen spawn --label x …` exits 2, names the removal and writes nothing; a worker of a
     ticket records the built label, which is its watch tab's stem and its id's slug; a spawn with no ticket records
     the first line form; positional words beside `--task-file` exit 2; the old 80-character test goes.
   - `test/cli/continue.test.ts`: `limen continue <id> --label x …` exits 2; a continuation of a ticket's job records
     the label built from its own record (its round); a continuation of a job with no ticket keeps the parent's label.
   - `test/cli/status.test.ts`: `limen status --ticket F001` lists the jobs whose record's `ticket` is F001's and none
     other, a job whose label names F001 but whose record names no ticket included among the left out; with `--all`
     the older records too; an unknown form of the number exits 2.
   - `test/hook/wake.test.ts`: in a coordinator's session with a fake Herdr, a tab renamed to another stem is named
     `<project folder> · 1 running` when a job starts, and the tail counts as before.
   - `test/cli/old-names.test.ts`, `test/registry.test.ts`, `test/parser.test.ts`, `test/limit-registry.test.ts`,
     `test/runtime/context-message.test.ts`, `test/templates.test.ts`: what they require of the removal, the limit's
     entry and the manual.
2. `src/job/label.ts` (new), the one builder (T-25 (1)): a job of a ticket is `<title> · <word> r<round> · FNNN`, a
   job of a ticket with no round `<title> · <word> · FNNN`, a job of no ticket `<subject> · <word>`; the word is
   `review` for a reviewer, `worker` for a worker of round 1, `repair` for a worker of a later round, and the role's own
   name for any other role; the title (or subject) is cut so the whole is at most `label-characters`, by the one word
   cut with "…", `fitted`, moved from `src/spec/board.ts` to a module both import.
3. `src/job/spawning.ts`: the label is built in `validateSpawn` after `taskCriteria` and `spawnRound`, from the ticket
   the criteria name, its title from the same published copy's text (`ticketTitle`), the role and the round, or from
   the task's first line when no ticket is named; `taskLabel`, `normalizeLabel`, `spawnLabel`'s label part and
   `warnLabel` go; positional words beside `--task-file` refuse (usage, exit 2), since they named only the label.
   Internal callers that build their own label from data (GitHub claims, group rounds) keep passing it in the request
   type, never as a flag.
4. `src/job/continuation.ts`: the label is built from the continuation's own record (the parent's ticket and role, its
   round) as a spawn's, or is the parent's label when the parent names no ticket; `src/runtime/resuming.ts`: a resume
   is such a continuation, so ` · resume N` and `RESUME_LABEL` go (the attempt stays in the record's `quotaAttempt`).
5. `src/registry.ts` and `src/old-names.ts`: `--label` becomes a removed part of `spawn`'s and `continue`'s schemas
   with an `OLD_FLAGS` entry (ticket R-067, `instead`: Limen builds a job's label from its record, `<title> · <role>
   r<round> · FNNN`; `next` null), as the route flags; `--task-file`'s text no longer says the words become the label;
   `status` gains `--ticket <FNNN>` (the parser's ticket-number value).
6. `src/limit-registry.ts`: `label-characters` is 40, enforced at the builder, its reason the whole label, its test
   in `test/job/label.test.ts`; `docs/setup.md`'s generated table follows.
7. Ticket-number patterns through `src/spec/ticket-number.ts`: `makeJobId` (`src/job/job.ts`), `teamJobLabel`
   (`src/job/group-rounds.ts`), `shortLabel` (`hook/wake.ts`, kept for older records' labels; a built label passes it
   unchanged).
8. `src/project/summary.ts` (and `src/commands/status.ts`): with `--ticket FNNN` the lines that name a job hold only
   the jobs whose record's `ticket` is that ticket's; the other sections stay as they are.
9. The coordinator's tab: one function names it with the project folder's name, which `seat/coordinator.ts` and
   `hook/wake.ts` share; `updateTabTail` writes that name as the stem with the tail, whatever stem the tab holds.
10. `templates/manual.md`: the whole "## Tabs" section goes; steps 2, 5 and 6 of "## Default loop" lose `--label` and
    the pointer to the label rule, keeping their other words for R-181–R-183; its and "## Tasks"' `removed by R-067
    (T-07)` become `removed by R-182 (T-07)` (D-238). `templates/modules/research/manual.md`, `docs/commands.md`,
    `docs/jobs.md`, `docs/setup.md` and `docs/seat/agent-setup.md` lose `--label` and say how the label is built where
    they described it. The coordinator's golden and T-09's measurement follow (the budget falls).
11. The tests that pass `--label` (Facts 7) give their jobs the ticket or first line they need instead.

## Out of scope

- `limen spawn <role> <FNNN>`, `Ticket:` required and free task text refused for ticket roles: R-181 (D-238).
- The task's template, `--seam` and `--note`, the "## Tasks" list and the task words of steps 2 and 5: R-182.
- The findings path of a repair and a re-review, step 6's `main:<path>`: R-183.
- Moving the readers of tickets from label text (Facts 4) to the record's `ticket`: land's is R-071's; the others keep
  the label, which names `FNNN` for every job of a ticket.
- The GitHub module's and the group module's own label forms (groups: R-077).

## Acceptance

- AC-1: `node --test test/job/label.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts` → exit 0; `node --test test/cli/continue.test.ts` → exit 0.
- AC-3: `node --test test/cli/status.test.ts` → exit 0.
- AC-4: `node --test test/hook/wake.test.ts` → exit 0; `node --test test/integrations/herdr.test.ts` → exit 0.
- AC-5: `node --test test/cli/old-names.test.ts` → exit 0; `node --test test/registry.test.ts` → exit 0; `node --test
  test/parser.test.ts` → exit 0; `node --test test/limit-registry.test.ts` → exit 0.
- AC-6: `node --test test/runtime/context-message.test.ts` → exit 0; `node --test test/templates.test.ts` → exit 0.
- AC-7: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-067.fails
  test/job/label.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/status.test.ts
  test/hook/wake.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-8: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-067.gate` → exit 0.
- AC-9: `npx biome check --error-on-warnings src/job/label.ts src/job/spawning.ts src/job/continuation.ts
  src/runtime/resuming.ts src/registry.ts src/old-names.ts src/project/summary.ts hook/wake.ts
  test/job/label.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-10 (judgment): one function builds every label of a spawn and a continue from data, one cuts at a word and one
  names the coordinator's tab; no `--label` or label rule is left in `templates/` or `docs/`; a refusal writes
  nothing.

## Migration

The refusal of an old CLI form: `--label` on `spawn` and `continue` exits 2 with an `OLD_FLAGS` line (R-152's route
flags the pattern), tested in `test/cli/old-names.test.ts`. Records keep their labels (written once); a label written
before this ticket is read as before (`shortLabel`, `jobFeatures`).

## Risk

1. A coordinator whose habit passes `--label` gets exit 2: the line names the removal and the spawn runs again
   without it; the manual no longer shows the flag.
2. A ticket's title longer than the room is cut, so two tickets with the same first words show the same stem; the
   number at the end tells them apart.
3. A job of no ticket whose task names a ticket number past the cut keeps it only in its task: land reads its
   `Ticket:` pointers and commit subjects as before (`jobFeatures`); R-181 refuses such free text for ticket roles.
4. Herdr's behaviour (the tab names, the tail's rename) is proven only on the fake: seat step 7.4.

## Rollback

`git revert $(git log --format=%H --grep='^R-067:' adrian-rebuild --)`; records written meanwhile keep their built
labels, which the older code reads as any label.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-90` under D-183 and D-186, how T-24 is built; the inventory's "Not settled"
  points 1–3, 5, 6, 8–12, none turning on what only Adrian knows or values): (1) T-24's form with the round always
  (R-069 Decision (2)), the role words `worker` (round 1), `repair` (a worker of a later round, T-24's "repair r2"),
  `review` (a reviewer) and any other role's own name; a ticket job of a role whose rounds Limen does not count has no
  `r<round>`; Herdr's ` · running` and the state tails are outside the 40, as Limen adds them to the tab, not to the
  label; (2) the whole "## Tabs" section goes, the Herdr layout table included, since T-24 says the section leaves and
  its source comment marks all of it; (3) the coordinator's tab keeps the project folder's name by code (D-179 (6)):
  the wake's tail update writes the stem, so a rename lasts only to the next tail change, besides the manual's text
  going, rather than a guard on `herdr tab rename`, which adds a moving part for the same end; (5) the role word comes
  from the record's role and round only, no other state; (6) a job of no ticket is `<the task's first line> · <role
  word>`, a continuation of one keeps its parent's label (so a legacy label keeps the number its readers parse), the
  quota resume is a continuation like any other, and the GitHub and group modules keep their own code-built forms
  (Out of scope); (8) a continuation's label is built from its own record like a spawn's, so `· continue` goes; (9)
  the title comes from the published copy's text, where the criteria come from, read once at creation; a later change
  of the title leaves the written label (D-057 (7.4)); (10) `status --ticket` reads the record's `ticket` only, so a
  record before R-063 is left out, and `--all` adds the older records; (11) the readers of tickets from label text stay
  (Out of scope), routed through `ticket-number.ts` where a hand pattern remains; (12) `shortLabel` stays for older
  labels. Also: `warnLabel` goes, since no label is the coordinator's choice any more; positional words beside
  `--task-file` refuse, since they named only the label.
