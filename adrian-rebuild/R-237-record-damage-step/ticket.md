<!-- PL: Ticket R-237 (etap 9, część R-082 według D-269): błąd `BAD_DATA` czytnika rekordu zadania przy uszkodzonym
`record.json` niesie jeden bezpieczny krok, ten sam dla każdego polecenia: nazywa folder zadania, worktree i gałąź,
które trzymają pracę, i nigdy nie każe wynosić folderu żywego zadania poza `.limen/` (D-269 (4) (b)); wywołujący nie
dokładają własnych kroków. Moduły zadań (finalize, job, kontynuacja, spawn, stop, lista, unlanded, rundy) nazywają swoje
błędy: cztery gołe `throw new Error` dostają kody, handlery bez rzutu dostają formę z R-236. Stan: napisany 16.12 przy
`240d0f48`, `ready`. -->

# R-237 The record reader's damage names one safe step, and the job modules name their failures
Vision: V-3

## Problem

- T-01 (`taste.md`): an error on the main path propagates; a side channel goes only through the one best-effort
  function; an expected absence is an explicit condition; one error type (class, code, message, next). T-25 (1): one
  module per concept, record reading among them.
- D-269, quoted from `plan.md`: (1) the R-082 inventory's R-225–R-239 "with its titles, scopes and dependencies, each
  also on R-240"; (3) "Each part lowers the baselines of the sites it removes; R-082 asserts zero"; (4) (b) "the record
  reader's step for a damaged record loses no work (V-3): it never sends a live job's folder out of `.limen/` while its
  process runs, and it names the worktree and the branch that hold the work; R-237's `ticket.md` words it from the
  commands that read a damaged record"; open point 7: "the session names the codes, as earlier tickets did".
- `evidence/inventories/R-082.md` §7, row R-237: "`src/job/record.ts` (reader, `:920`), `unlanded.ts`, `rounds.ts`,
  `src/runtime/pruning.ts:174`, `src/owner/decision-changes.ts`, `continuation.ts`, `spawning.ts`, `stopping.ts`,
  `listing.ts`, `finalize.ts`, `job.ts` | N14; 4(a)2 | R-227 (`record.ts`), R-236 (`pruning.ts`)".
- The notes of `## Tickets` this ticket takes:
  - N14: "a damaged live record that review's or continue's older checks read first (`newestOnBranch` and
    `worktreeJobs`, `src/job/unlanded.ts` …) ends `BAD_DATA` naming the record's path and no step, while the round
    count's `countedRecord` (`src/job/rounds.ts`) adds "move the job folder <dir> out of .limen/, then run the command
    again", a step that for a live job would leave its worktree to the daily prune as no job's (…; `deleteLandedBranches`
    of `src/runtime/pruning.ts` lacks the step too …). R-082 … gives the record reader's `BAD_DATA` one step for a
    damaged record, and a safe one for a live job, so that its callers add none of their own. `limen decide --answers`
    wraps a failure of its ticket's `limen ticket commit` in `notOpened` (`src/owner/decision-changes.ts`) …; for
    `CHECKOUT_BEHIND` the commit is made and that error's own message names git's two commands, so the wrapper
    contradicts it …; R-082 makes such a failure keep the error's own message and `next` after the decision's words".
  - R-237 (R-219 `review.md` → Round 1, note 2): "a record of `.limen/jobs/` that does not parse makes every `limen
    ticket new` refuse with `BAD_DATA`, since the numbering reads each job's label (`src/spec/series.ts` …), while the
    closed tickets' list of `ticket new --estimate` names such a record of the archive on `Not read:` and writes the
    ticket; R-237 … counts the numbering among them."
  - R-237 (R-236 `review.md` → Round 2, note 1): the trash line of `src/runtime/pruning.ts` (`trashLine`) says "the
    next daily prune deletes it", which holds only for trash inside the worktree root; "R-237, which rewrites
    `pruning.ts`, makes the line true: its words, or what the prune empties."
- At `240d0f48`:
  - `src/job/record.ts`: `readRecord` `:844` gives `BAD_DATA` for a damaged `record.json` and names its path, no step;
    `recordOrDamage` `:852` (R-236) gives that damage as a value; `readRecordSync` `:857`.
  - `src/job/rounds.ts:123` `countedRecord` rewraps `BAD_DATA` with "move the job folder ${jobDir} out of .limen/, then
    run the command again" (`:133`), the one such step in `src/`.
  - `src/job/unlanded.ts`: `worktreeJobs` `:184` and `newestOnBranch` `:213` read through `readRecord` (`RECORDS`,
    `:23`).
  - `src/runtime/pruning.ts`: `deleteLandedBranches` `:190` and the record reads at `:312`, `:353`, `:387`, `:393`,
    `:429`, `:497`, `:824`; `trashLine` `:113`.
  - `src/spec/series.ts:155`: the numbering reads each job's label through `readRecordSync`.
  - `src/owner/decision-changes.ts:577` `notOpened` puts its own words before the failure's message and its own `next`.
  - `throw new Error(`: `src/job/finalize.ts:375` (no worktree, so no commit is counted), `:380` (`git log` failed),
    `src/job/job.ts:69` (empty id, label or branch), `:93` (an unknown state).
  - `THROWLESS_HANDLERS` (`test/structure.test.ts`): `src/job/continuation.ts` 3, `finalize.ts` 6, `listing.ts` 6,
    `record.ts` 7, `spawning.ts` 4, `stopping.ts` 1, `unlanded.ts` 1.
  - The worktree and the branch of a job are fields of its record; without it they are found from the job's id, the
    project's worktree root (`worktreeRootOf`, `src/runtime/pruning.ts:753`) and git's worktree list.

## Change

1. **One step for a damaged record.** `readRecord`'s `BAD_DATA` for a damaged `record.json` carries one step, made in
   `src/job/record.ts` and the same for every command: it names the job folder, and the worktree and the branch that
   hold the job's work as git's worktree list gives them without the record (or says that none is found), and asks for
   `record.json` to be repaired by hand from the job's log; it never asks to move or remove the folder (D-269 (4) (b)).
   `countedRecord` and every other caller add no step of their own, so "out of .limen/" leaves `src/`.
2. **The commands that read a damaged record** (`limen review` and `limen continue` through `unlanded.ts`, the round
   count, the prune's `deleteLandedBranches`, `limen ticket new`'s numbering through `series.ts`, and any other the
   implementer finds) end with that `BAD_DATA`; `outcome.md` lists each command with what it prints.
3. **`notOpened` (N14).** A failure of the ticket's commit keeps its own message and `next` after the decision's words,
   so a `CHECKOUT_BEHIND` names git's two commands and no `limen ticket commit`.
4. **Typed throws.** The four `throw new Error(` sites become typed errors with codes the implementer names (D-269 (5)
   open point 7), each with its class by T-02 (a missing worktree and a failed `git log` are the environment's, exit 4;
   an empty id, label or branch and an unknown state of a record are internal, exit 5, or `BAD_DATA` where they come
   from a file); `outcome.md` lists each with its site.
5. **Handlers.** Each counted handler of the files of Problem takes R-236's forms: (a) a rethrow, (b) an explicit
   condition (`missingPath`, `EEXIST`, the pair `EEXIST`/`ENOTEMPTY`, a read that returns the condition as a value),
   or (c) a side channel through `bestEffort` with a sink of R-234 Decision 1; `outcome.md` gives each its form and
   reason.
6. **The trash line** (the R-236 note): it promises only what happens: the words say which run empties the folder, or
   the prune empties every folder that holds Limen's trash.
7. **Tests**, each failing at the commit this ticket starts from: a damaged record read by `limen continue`, by the
   round count and by `limen ticket new` ends `BAD_DATA` with the one step, naming the worktree and the branch, and the
   job folder stays; `notOpened` keeps a `CHECKOUT_BEHIND`'s message and `next`; each new code's `CODE:` test; the
   trash line of a moved worktree outside the worktree root.
8. The ratchets fall by the sites removed (`UNTYPED_THROWS`, `THROWLESS_HANDLERS`, `CASTS`, `JSON_PARSE`); none rises.

## Out of scope

- What a command does with a record that reads; the record's fields and files; the migration of records.
- Herdr, the status summary and the remaining sites (R-238); the codes without a `CODE:` test outside this ticket (R-239).

## Acceptance

- AC-1: `node --test test/job/record.test.ts test/job/rounds.test.ts test/runtime/pruning.test.ts test/job/finalize.test.ts test/job/job.test.ts test/job/continuation.test.ts test/job/spawning.test.ts test/job/listing.test.ts test/cli/continue.test.ts test/cli/ticket.test.ts test/cli/decide.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-3: `git grep -n -e 'throw new Error(' -e 'out of .limen/' -- src/job src/owner/decision-changes.ts src/runtime/pruning.ts` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src test docs` → exit 0.
- AC-6 (judgment): every new test of Change 7 fails at the commit this ticket starts from (the main session's
  `fails-before.mjs` run in `outcome.md` → `## Fails before`); no step of a damaged record moves or removes a job
  folder, and each names the worktree and the branch or says none is found; each former handler's form stands in
  `outcome.md` with its reason; no main-path failure moved onto `bestEffort`.

## Migration

None: no file, command or name changes. A damaged record's message gains its step; four failures move from `UNTYPED`
to their own codes.

## Risk

- Reading git's worktree list on a damaged record runs git in the failure's path; a failure of that read must not hide
  the `BAD_DATA` (the step then says the worktree and the branch could not be read).

## Rollback

`git revert $(git log --format=%H --grep='^R-237:' adrian-rebuild --)`.

## Decisions
