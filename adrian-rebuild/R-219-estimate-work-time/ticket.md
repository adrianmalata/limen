<!-- PL: Ticket R-219 (etap 9, D-263 (3), (4) i D-267 (2)): estymata ticketu przestaje znaczyć czas od startu do
lądowania i znaczy czas pracy (przebiegi jobów, recenzje i kryteria z rekordów), a ticket trzyma jej podstawę w
sekcji `## Estimate`, której kod wymaga przy pierwszym commicie estymaty. `limen ticket new --estimate` pokazuje
ostatnie zamknięte tickety z ich faktycznym czasem pracy, a `limen forecast` liczy błąd estymat względem czasu pracy.
Stan: napisany 14.12 przy `55ded854`, do pracy delegowanej. -->

# R-219 An estimate of work time with a basis
Vision: V-1

## Problem

- D-263 (3) and (4), quoted from `plan.md`: "(3) **The estimate is work time.** It is the expected time of the
  ticket's job runs, checks and reviews, from the job records (the parts of `LEAD_PARTS`, `src/job/statistics.ts`;
  R-219's inventory sets which), not the elapsed time from start to land, which holds the queue, the quota stops and
  the owner's waits and so measures waiting more than complexity; this amends R-145 Decision (3). Schedules stay
  R-146's: its forecast of elapsed lead time from the project's history (D-204 (2)). (4) **A basis.** The coordinator
  writes an estimate after reading the ticket's topic and the code it changes, as a specialist does, and the ticket
  holds its basis: the parts that change and, once the history holds them, the closed tickets it compares with and
  their actual work time, which Limen shows when a ticket is made."
- D-267 (2), quoted: "R-219 (M) builds the estimate of work time with its basis (D-263 (3), (4)). The threshold
  `groupMinEstimate` (D-263 (2)) and the learning (D-263 (5): the correction and the error metric) are `rejected`
  together, as D-263 (2)'s condition ties them; the estimate and the job records keep what the learning needs."
- D-204 (1), quoted: "an optional estimate set when the ticket is made and never changed after, so estimates can be
  checked against what happened"; (2): `limen forecast` gives "the estimates' error where tickets have one".
- Adrian's words in D-263: "to `estimate` musi być na jakiejś podstawie określane, nie na zasadzie wybrania losowej
  wartości, tylko na przykład na podstawie historii albo jakiejś sugestii czegoś, co może zastąpić doświadczenie
  specjalisty".
- R-146 `outcome.md` → Open point 1: "`readStatistics` reads every job's transcripts and prices them, because it is
  `limen stats`' one read. The forecast uses only its lands. … A records-only read would change
  `src/job/statistics.ts` beyond Change 5."
- No note of `plan.md` → `## Tickets` names R-219.

Facts at `55ded854`:
1. `src/spec/tickets.ts:34-40`: `ESTIMATE = /^[1-9]\d*[hd]$/`, "the expected elapsed time from its start to its land";
   `ESTIMATE_FORM` "<n>h or <n>d, such as 6h or 3d". `src/spec/ticket-folders.ts:120-128` (`checkEstimate`) refuses
   another form with `BAD_ESTIMATE` (exit 2) before anything is written; `newFields` (line 134) writes `estimate:`
   after `opened:`; `newTicketSuccess` (line 84) prints the path alone, with `next` null unless `--survey`.
2. `src/spec/ticket-check.ts:72-97` (`checkTicketText`): T-22's rules run on an open ticket whose text changed;
   `keptEstimate` (lines 106-121) runs when the caller passes `held`, the text of the ticket's number a commit already
   holds, and refuses `ticket.estimate-fixed` when the estimate differs from it, its absence included; with no `held`
   (no commit holds the number yet, as at a ticket's first `limen ticket commit`, or a branch that adds the ticket) any
   estimate stands. So an estimate appears only in the ticket's first commit.
3. `src/job/statistics.ts:95-102`: `LEAD_PARTS` = `total`, `queue`, `runs` (the run parts of the jobs but the
   reviewers, each its run time less its queue wait, `runPart`), `review` (the reviewers' run parts), `checks` (the
   times of the jobs' own criteria runs, `checkTime`), `owner`. `leadTimeOf` (line 480) returns undefined for a land
   by `limen ticket done` (a day-only `landed` time), whose jobs' parts the records still give. A migrated record has
   no queue wait and no criteria run (`queueTime` line 572, `checkTime`), so its parts are undefined.
4. `src/job/criteria-runs.ts:148-158` (`startPendingRun`): a job's criteria run starts after the job's record is
   terminal, in its own scope, so `checks` does not overlap `runs`; a quota stop ends a job (`quota` kind,
   `src/job/record.ts:177`) and its resume is another job, so neither part holds the wait for the reset.
5. `src/job/statistics.ts:278-299` (`readStatistics`): reads every record, the archive's included
   (`readProjectJobs`), each job's transcripts and their cost at a price file, and the questions; `limen forecast`
   calls it (`src/job/forecasting.ts:79`).
6. `src/job/forecasting.ts:261-271` (`estimateError`): over the history's lands (each with a lead time), a ticket's
   lead time over its estimate; `estimateLines` (line 310) prints `Estimates (<n> tickets): median lead time over
   estimate <x> · a day counts 24 hours of elapsed time`, or `Estimates: none of the history's tickets has one`.
7. `src/registry.ts:1101-1106`: `--estimate`, value `Nh|Nd`, "the expected time from its start to its land, in whole
   hours or days, such as 6h or 3d". `docs/jobs.md:40` (the key `estimate`) and `docs/commands.md:387` (`ticket new`)
   describe the elapsed-time meaning.
8. `templates/` names no estimate: the coordinator's manual tells it to create a ticket with `limen ticket new`
   (`templates/manual.md:28`) and nothing about `--estimate`.

## Change

1. Tests first, each failing at `55ded854`:
   - `test/cli/ticket.test.ts`:
     - `limen ticket new --estimate 45m` writes `estimate: 45m`; `--estimate 0m`, `90s` and `1.5h` exit 2 with
       `BAD_ESTIMATE` and leave the snapshot identical.
     - A golden test of the whole output of `limen ticket new "…" --estimate 3h` on a plant whose job records hold
       closed tickets (in `done/`) with lands: a heading line, then one line per closed ticket with a work time, the
       latest last land first: its number, its work time in `limen stats`' duration form, its estimate as written or
       `no estimate`, and its title cut at a word to the view's width; then a line with the number of closed tickets
       that have no work time in the records (a ticket whose records are migrated, and one with no land); then the
       last line, which says to write the estimate's basis in the ticket's `## Estimate` and names `limen ticket
       commit FNNN`, which is also `next`. The new ticket ends with a `## Estimate` section that holds only a
       placeholder comment.
     - With more closed tickets with a work time than the limit `estimate-tickets` (Change 7), the output lists that
       many, the latest by their last land.
     - With no closed ticket with a work time, one line says so, and the ticket is written.
     - A damaged record is named on a `Not read:` line, and the ticket is written; a folder of an older Limen refuses
       with `NOT_MIGRATED` before anything is written (the snapshot identical).
     - `limen ticket new` without `--estimate` prints the path alone, with no `## Estimate` section (the existing
       tests stay as they are).
     - `ticket.estimate-basis` (Change 6): `limen ticket commit FNNN` of a ticket no commit holds yet, with an
       estimate and a `## Estimate` that holds only its placeholder, or none, refuses with `TICKET_CHECK_FAILED` and
       the rule's line, its line number and its fix; with a basis written there it commits; a ticket a commit already
       holds with an estimate and no `## Estimate` commits after an edit of its Outcome (the rule binds only the
       estimate's first commit); a ticket with no estimate needs no `## Estimate`.
   - `test/job/statistics.test.ts`: a land's work time is the sum of its parts `runs`, `review` and `checks`;
     undefined when one of them is; a land by `limen ticket done` has a work time though it has no lead time.
   - `test/job/forecasting.test.ts` and `test/cli/forecast.test.ts`: the estimates' error is the median of work time
     over estimate, over the closed tickets with an estimate and a work time, a ticket's work time the sum over all its
     lands, with `m` as a minute, `h` an hour and `d` 24 hours; a closed ticket with an estimate and no work time is
     named on `Not read:`; the golden outputs take the new words of Change 4.
   - `test/limit-registry.test.ts` and `test/help.test.ts`, as the new limit and the new usage need.
2. `src/spec/tickets.ts`: `ESTIMATE` takes `<n>m`, `<n>h` or `<n>d`, a whole number above 0 (`/^[1-9]\d*[mhd]$/`),
   and `ESTIMATE_FORM` names the three, such as `45m`, `6h` or `2d`; the comments of `ESTIMATE` and of
   `TicketRecord.estimate` say it is the expected work time of the ticket (Decision 1).
3. `src/job/statistics.ts`:
   - One function gives a land's work time, the sum of its parts `runs`, `review` and `checks`, undefined when one
     is unknown, and it needs no lead time; `leadTimeOf` takes those three parts from the same code, so they are
     computed in one place (T-25 (2)); `limen stats`' output does not change (its tests pass as they are).
   - One function gives each closed ticket's work time (a ticket in `done/`): the sum over every land that names it
     (`landTicket`), undefined when it has none or one land's work time is unknown, with the time of its last land;
     both readers of Changes 4 and 5 call it.
   - `readStatistics` gains a read of the records alone, which reads no transcript and no price file (R-146 OP 1);
     `limen forecast` and `limen ticket new --estimate` use it, and `limen stats` keeps its read.
4. `src/job/forecasting.ts`: the estimates' error compares work time with the estimate over the closed tickets that
   have both (Change 3); its line is `Estimates (<n> tickets): median work time over estimate <x> · a day counts 24
   hours of work time`, or `Estimates: none of the closed tickets with a work time has one`; `Not read:` also names
   the closed tickets with an estimate and no work time. The lead-time percentiles and the simulation do not change.
5. `src/spec/ticket-folders.ts` (and `src/commands/ticket.ts` where its options pass): with `--estimate`, `limen
   ticket new` reads the records (Change 3) before it writes anything, appends to the new ticket a `## Estimate`
   section whose only line is a placeholder comment that names what the basis holds (the parts that change, and the
   closed tickets it compares with as `(FNNN)` and their work time), and prints the output of Change 1, every line
   within the view's width (T-10); `Not read:` names, as `limen forecast` does through `readParts`, the records and
   folders the read left out, and no question file, since no work time reads one. Without `--estimate` nothing of
   this runs. The ticket that `limen decide --answers` writes takes no estimate, as today.
6. `src/spec/ticket-rules.ts` and `src/spec/ticket-check.ts`: a rule `ticket.estimate-basis`: a ticket whose text
   holds an estimate that no commit holds yet (no `held`, Fact 2) and that has no `## Estimate` section with a line
   outside an HTML comment refuses, at the `estimate:` key's line, with the fix "write the estimate's basis in its
   ## Estimate: the parts that change, and the closed tickets it compares with (FNNN) and their work time"; it runs
   where T-22's rules run (an open ticket whose text changed).
7. `src/registry.ts`: `--estimate` takes the value `Nm|Nh|Nd`, about "the expected work time of its job runs, reviews
   and checks, in whole minutes, hours or days, such as 45m, 6h or 2d"; `src/limit-registry.ts`: a limit
   `estimate-tickets`, 10 tickets, enforced in the code of Change 5, with its test (T-10).
8. Docs whose words this change makes false: `docs/jobs.md` (the key `estimate`, its meaning and form; the `##
   Estimate` section and `ticket.estimate-basis` among the body rules), `docs/commands.md` (the sentences of `ticket
   new`'s `--estimate`; the generated registry sections), `docs/setup.md` (the generated limits table). Comments in
   `src/` that call the estimate the time from start to land take the new meaning.

## Out of scope

- The threshold `groupMinEstimate` and the learning: a correction, an error metric, a record at land of estimate and
  work time (`rejected` by D-267 (2)).
- A required estimate, or a sentence of the coordinator's manual that asks for one (Decision 4).
- A check of what the basis says or of the work times it quotes: the basis is the coordinator's judgment (V-1).
- `limen stats`' output, and `limen forecast`'s lead-time percentiles and simulation.

## Acceptance

- AC-1: `node --test test/cli/ticket.test.ts test/cli/forecast.test.ts` → exit 0.
- AC-2: `node --test test/job/statistics.test.ts test/job/forecasting.test.ts test/spec/tickets.test.ts test/spec/ticket-rules.test.ts` → exit 0.
- AC-3: `node --test test/cli/stats.test.ts test/limit-registry.test.ts test/registry.test.ts test/help.test.ts test/structure.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src/spec/tickets.ts src/spec/ticket-folders.ts src/spec/ticket-rules.ts src/spec/ticket-check.ts src/job/statistics.ts src/job/forecasting.ts src/registry.ts src/limit-registry.ts src/commands/ticket.ts test/cli/ticket.test.ts test/cli/forecast.test.ts test/job/statistics.test.ts test/job/forecasting.test.ts` → exit 0.
- AC-6 (judgment): the estimate means the expected work time of the ticket's job runs, reviews and checks everywhere
  it is defined, read or described (code, help and docs), never the time from start to land; a work time is computed
  in one place (T-25 (2)).

## Migration

None. Estimates came with R-145 at a0.7.0, and the projects have been paused since D-113, so no project's ticket holds
one (D-263 (5): "a1.0.0 starts with none"); the old forms `<n>h` and `<n>d` stay valid, and `ticket.estimate-basis`
binds only an estimate that no commit holds yet, so a ticket committed with an estimate keeps passing every check.

## Risk

- The history's work time is unknown for migrated records, so at a1.0.0 the list shows no closed ticket with a work
  time; its count line says how many have none, so the coordinator sees why.
- An estimate written as `<n>d` counts 24 hours of work time, which the forecast's line says.
- After a revert, a ticket committed with an `<n>m` estimate reads as `ticket.bad-field` and cannot be changed
  (`ticket.estimate-fixed`); a revert needs none to exist, which `git grep -n 'estimate: [0-9]*m$' -- spec` in each
  project shows.

## Rollback

`git revert $(git log --format=%H --grep='^R-219:' adrian-rebuild --)`; nothing on disk changes but the tickets written
after it.

## Decisions

1. 2026-12-14 (settled by `limen-rebuild-117` under D-183 and D-186, Adrian's to overturn; the inventory D-263 (3)
   names): the work time is the parts `runs`, `review` and `checks` of `LEAD_PARTS`, not `queue`, `owner` or `total`,
   as D-263 (3) excludes the queue, the quota stops and the owner's waits; a criteria run starts after its job's end
   (Fact 4), so the three parts do not overlap, and a quota stop's wait lies between two jobs. A ticket's work time is
   the sum over all its lands, a land by `limen ticket done` included, since its parts do not need its day-only time.
2. 2026-12-14 (settled under D-183): the form also takes whole minutes, `<n>m`, since a ticket's work time can be under
   an hour, and the basis quotes work times in minutes (`limen stats`' `0 h 45`); `<n>h` and `<n>d` stay, so no
   written estimate changes (D-204 (1)).
3. 2026-12-14 (settled under D-183): the basis lives in the ticket's `## Estimate` section, which code requires
   (T-22: a rule code can check is checked by code) where the estimate is first committed, the one commit that can
   hold it (Fact 2); what it says is judgment. Limen shows the closed tickets' work times at `limen ticket new
   --estimate` (D-263 (4): "which Limen shows when a ticket is made"), only with the flag, so a ticket with no estimate
   costs no context; the coordinator may change the estimate until the ticket's first commit (Fact 2). The list holds
   the latest closed tickets, at most the limit `estimate-tickets` (10, as the board's PROVEN section holds 10, T-23),
   with their titles, since the coordinator compares by topic.
4. 2026-12-14 (settled under D-183): the estimate stays optional (D-204 (1) "an optional estimate"; D-263 (2), which
   required it with the groups module on, is `rejected` by D-267 (2)), and the coordinator's manual gains no sentence
   (T-09): `limen ticket new --help` names the flag, and the refusal of `ticket.estimate-basis` names the basis.
5. 2026-12-15 (review round 1, `review.md`; the fixes of round 2): (a) note 1: `limen ticket new --estimate` reads the
   closed tickets and the job records from the project root that `limenRoot(cwd)` gives (`src/project/git.ts`, the
   `LIMEN_CONTEXT_ROOT` of a job's worktree), as `limen forecast` and `limen stats` read them, never from the
   worktree's `repoRoot(cwd)`; a test that fails before runs `ticket new --estimate` from a checkout other than the
   project's with `LIMEN_CONTEXT_ROOT` naming the project and asserts the project's closed tickets in the list. (b)
   note 5: the comment of `heldAtHead` (`src/spec/ticket-moves.ts`) says that a first commit takes any estimate with
   its basis (`ticket.estimate-basis`). The other notes: 2 to R-237's notes, 3, 4 and 6 unchanged (`review.md`).
6. 2026-12-15 (round 2's implementer, `outcome.md` → Round 2, Deviation 1; settled by `limen-rebuild-117` under
   D-183): Decision 5 (a) misread `limenRoot`, which reads `LIMEN_CONTEXT_ROOT` only with `LIMEN_GROUP_ID` set
   (`src/project/git.ts`) and else gives the checkout's own root; the list reads from `transport("LIMEN_CONTEXT_ROOT")
   ?? limenRoot(cwd)`, the root `checkBranchTickets` takes for its `plant` (`src/spec/ticket-check.ts`) and where the
   numbering of `writeNewTicket` reads, which keeps (a)'s intent and its test. `limen forecast` and `limen stats`,
   which call `limenRoot(cwd)` alone, are an open point of `outcome.md`, outside this ticket.
