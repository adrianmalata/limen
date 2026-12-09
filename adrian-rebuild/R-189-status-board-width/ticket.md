<!-- PL: Ticket R-189 (T-10, T-18, A-085, D-244 (0), (10), (11), (14)): linie `limen status` i `limen board` poza
częściami ograniczonymi przez R-068 i R-073 przekraczają 100 znaków, porzucony job wisi w „Candidates to inspect”,
`limen status` w worktree joba czyta worktree zamiast projektu, a linie jobów tablicy i wake'a biorą ticket z tekstu
etykiety, nie z rekordu. Zmiana: jedno zawijanie każdej linii obu widoków (reszta 4 spacje głębiej), porzucony job
tylko w „Abandoned work” z etykietą, korzeń projektu przez wspólny folder Gita, ticket z rekordu, głowa statusu zgłasza
część, której nie przeczyta, i idzie dalej, oraz linia oczekiwania z ticketem także w części „Open questions”. Stan:
done, tryb pair z `Run` night (D-054 (3)), zrobił `rebuild-implementer`; BLOCKED o testach `github` rozstrzygnięty
bramką (decyzja (5)); recenzja PASS w rundzie 1. -->

# R-189 Every line of `limen status` and `limen board` fits 100 characters; an abandoned job leaves Candidates

## Problem

D-244 (0), quoted from `plan.md`: "R-189 (M, `pair`, after R-073, so `pair` by D-011 as R-165 and R-166 were): every
line of `limen status` and `limen board` within 100 characters with a width test, the abandoned job, the project root
in a worktree for every line, the board's and the wake's job lines by the record's ticket". Adrian's choices (D-244,
"wszystko zgodnie z rekomendacjami"): "10 (a), long lines of `limen status` and `limen board` wrap, the rest 4 spaces
deeper, a decision's text keeps its cut with "…"; 11 (a), an abandoned job leaves Candidates and its Abandoned work line
gains the label"; "14 (a), a question's waiting line names its ticket, `(Q-NNN, FNNN)`". The variants as the sheet
rendered them (`evidence/inventories/R-073.md` → 73.10, 73.11):
```
  - last job landed: F001 worker (`2026-12-06-f001-worker-1a2b3c4d`, 2h ago); nothing runs. If the ticket
      is finished: limen ticket done F001
```
and `  limen/abandon/<id> · 1a2b3c4 · F002 worker`. T-10: "Every generated view (the help, the board, the footer,
`limen status`) has lines of at most 100 characters"; its Check: "a width test for every generated view".

The notes of `## Tickets` that D-244 and D-092 send here:
- R-073 (seen on the seat at a0.5.2 and a0.5.3): "after `limen abandon` of F002 (its record keeps state `done` with
  the `abandoned` marker; the work on `limen/abandon/<id>`, the worktree gone), `limen status` still lists the job under
  "Candidates to inspect", since `sortUnlandedBranches` (`src/project/summary.ts`) reads only whether the job's own
  branch, which abandon leaves, holds commits HEAD lacks, not the marker".
- R-073 (R-051 OP 6; R-132 OP 3; R-133 OP 1): "`limen status` in a job's worktree takes the worktree as its root …, so
  its copy line names the worktree's missing copy (`NO_PUBLISHED_COPY`, "see deployment step 5.1"), where it should
  take the project's root".
- R-073 (R-066 OP 5; R-152 OP 6): "`limen board`'s job lines under Now (`running: <label> …` and `last job landed: …;
  nothing runs. If the ticket is finished: limen ticket done FNNN`, built by `withJobs` in `src/spec/board-jobs.ts` …)
  have no bound, so a long label runs past T-10's 100 characters".
- R-073 (`limen-rebuild-90`): "the wake's job line (`shortLabel`, `hook/wake.ts`) moves the first ticket number of a
  label to its end, so a built label whose title names another ticket shows that number last instead of the job's;
  R-073, whose one renderer takes the job lines, reads the job's ticket from the record."
- Notes of R-073 (review round 1 note 5, `outcome.md` → Open points 1 and 2): "R-189: `limen status` now throws from its
  head when `ownerParts` (`src/project/owner-view.ts`) throws, as `commitsNotIn` does through `requireGit` for a
  published commit the local repository lacks, where before the copy line reported the copy's problem and the rest of
  the status printed; R-189, which rewrites the status lines, makes the head report a part it cannot read and go on
  (T-01), with a test. The head ignores `--ticket` and keeps the 7-day window under `--all`; the status's own "Open
  questions" part keeps the waiting line without the ticket, `(Q-NNN)` below the head's `(Q-NNN, FNNN)`: R-189 gives
  both the head's form (D-244 (14))."
- Notes of R-138 (review round 1 note 1): "R-189: no test pins that `limen status`, and `coordinatorQuestions` without
  its `unread` option, still refuse a question file that does not parse (`src/owner/questions.ts`), which R-138's
  Change 3 relies on; R-189, which rewrites the status lines, adds it."

Facts at `7aac9e3d` (read by the main session with `git grep` and `sed -n`, D-161 (b); the inventory §1.2, §1.8, §1.9
at `f44bf694`, rechecked):
1. `projectStatus` (`src/project/summary.ts`) joins its parts' lines as they come. Bounded today: the owner parts at the
   head (`src/project/owner-view.ts`, `wrapped` at the registry's `line-width`), the open questions (`questionLines`,
   `src/owner/questions.ts`, `wrapped`), the owner decisions (`fitted` with "…", `src/owner/decisions.ts`), the copy
   line and the usage header. Unbounded: the running line (`  <label> (<id>) · <tab> · <n>m · <activity> · <last tool> ·
   repo <r>`; a 40-character label and a 42-character id alone take 86), the candidate and failed lines (`sortUnlandedBranches`),
   the group, unlanded, abandoned, held, hook-on-main, unconfirmed, stuck, refusal, leftover and environment lines, the
   coordinator lines (`coordinatorLines`, with a pane's folder), and with `--all` the job rows (`renderJobDirectory`'s
   `compact`, each value cut at 160 characters, `status-value-characters`).
2. `wrapped(text, indent, width)` is exported by `src/owner/questions.ts` and imported by `src/project/owner-view.ts`,
   `src/job/signals.ts` and `hook/communication.ts`; `src/word-cut.ts` holds `fitted` and `width`, "the one cut of a text
   to a width at a word", which the board and a job's label share. The registry's `line-width` (`src/limit-registry.ts`)
   names `src/spec/board.ts` (`BOARD_WIDTH`) and `src/project/owner-view.ts` (`OWNER_WIDTH`) among its places, neither
   `src/project/summary.ts` nor `src/spec/board-jobs.ts`.
3. `projectBoard` (`src/spec/board-jobs.ts`) adds the job lines under each Now ticket (`withJobs`): `  - running: <label>
   (\`<id>\`, started <age>)`, `  - last job <state>: …`, `  - last job landed: …; nothing runs. If the ticket is
   finished: limen ticket done <code>`, `  - last job done, not landed: …; limen land <id>`, and under `Running without an
   active ticket:` a running job whose tickets name no Now line; no width bound. A job's tickets are
   `jobFeatures(label, id, task, subjects)` (`src/job/job.ts`), the numbers in its label, its `task.md` and its commit
   subjects, not its record's `ticket`; `projectBoard` is `jobFeatures`'s only caller in `src/` (`git grep`).
4. `sortUnlandedBranches` lists a `done` job whose branch Git calls unlanded under Candidates; `readJobFiles` reads no
   `abandoned` marker, which `limen abandon` writes into the record (`Abandoned`, `src/job/record.ts`: the branch that
   holds the whole worktree, its commit, when). `abandonLines` lists `  limen/abandon/<id> · <commit>[ · repo <repo>]`
   from Git alone (`abandonBranches`, `src/job/unlanded.ts`).
5. `projectStatus`'s root is `existsSync(<cwd>/.limen/jobs) ? cwd : limenRoot(cwd)`; `limenRoot` (`src/project/git.ts`)
   ends in `workspaceRoot(cwd) ?? repoRoot(cwd)`, and a job's worktree is a linked worktree at
   `<parent>/.<repo>-limen-worktrees/<id>` (`src/job/spawning.ts`), so in it every line reads the worktree. `gitCommonDir`
   (`src/project/git.ts`) gives the Git folder a primary checkout shares with its worktrees.
6. `ownerParts` throws when a read of its parts throws, as `doneLabel`'s `commitsNotIn` (`requireGit`, GIT_FAILED) does
   for a published commit the local repository lacks; `projectStatus` then prints nothing. The coordinator section's
   form for what it cannot read is `  unknown (<why>)` (`coordinatorLines`).
7. `questionLines` prints `waitingLine(question)` without the ticket; the head's `waitingLines` passes
   `questionTicket(entry)` (`src/job/rounds.ts`). `coordinatorQuestions(root)` without `unread` throws a question file's
   BAD_DATA, with `unread` it collects the path; `openQuestions` reads through it. No test pins either for status.
8. `ownerParts(root, window)` takes no ticket: `limen status --ticket FNNN` filters "the parts that list jobs" by the
   record's `ticket` (the header of `summary.ts`, R-067), but not the head's In progress, which lists jobs too.
9. The wake's job display (`jobDisplay`, `hook/wake.ts`) names each running and finished job by `shortLabel(label)`,
   which moves the first ticket number in the label (`ticketNumbersIn`) to the name's end; the record (`recordOf`) holds
   the job's `ticket`.

Rules: T-10, T-18, T-01, T-20 (2) and T-24 (the record's ticket, never a label's text), T-25 (one module per
guarantee), T-29 (a test file mirrors its subject), A-085, D-092.

## Change

1. Tests first, failing at `7aac9e3d`:
   - `test/cli/status.test.ts`: in a plant with a running job of a 40-character label in a workspace repository, a
     candidate with a long branch, a stuck job, a refusal and a long coordinator folder, every line of `limen status` and
     of `limen status --all` is at most 100 characters; a line past it goes on 4 spaces deeper than its own indent, its
     words whole; an owner decision's text keeps its cut with "…" (D-244 (10)). An abandoned job (record `done` with the
     `abandoned` marker) is under no Candidates line, and its Abandoned work line is `  limen/abandon/<id> · <commit> ·
     <label>` (D-244 (11)). Run in a job's worktree (a linked worktree of the plant), `limen status` opens with `Project
     <project root>` and its copy and job lines are the project's. A published commit the local repository lacks makes
     the head print `Done: unknown (GIT_FAILED: <git's words>)` and the rest of the status print, exit 0 (T-01). The
     status's own `Open questions` part shows a question of a ticket as `(Q-NNN, FNNN)` (D-244 (14)). With `--ticket
     FNNN` the head's In progress holds only that ticket's jobs. A question file that does not parse makes `limen
     status` exit with BAD_DATA naming the file.
   - `test/owner/questions.test.ts` (new, the mirror of `src/owner/questions.ts`, T-29 (1)): `coordinatorQuestions` of a
     folder with a file that does not parse throws BAD_DATA without `unread`, and with `unread` returns the others and
     puts the file's path there.
   - `test/cli/board.test.ts`: with a job of a 40-character label, every line of `limen board` is at most 100 characters,
     a long job line going on 4 spaces deeper; a job whose label names another ticket's number than its record's ticket
     shows only under its record's ticket; a running job whose record names no ticket shows under `Running without an
     active ticket:`.
   - `test/hook/wake.test.ts`: the status line of a job whose built label's title names F003 and whose record names F007
     ends its name with `· F007` and keeps F003 in the title; a job whose record names no ticket shows its label as it is.
   - `test/word-cut.test.ts` (new, the mirror of `src/word-cut.ts`): the view's wrap leaves a line within the width as it
     is and wraps a longer one 4 spaces deeper than its indent.
2. `src/word-cut.ts`: `wrapped` moves here from `src/owner/questions.ts` (its importers follow), with a function that
   wraps each line of a view past the registry's `line-width` by its own indent, the rest 4 spaces deeper (T-25 (2):
   five modules use it); `src/limit-registry.ts` → `line-width` names the place.
3. `src/project/summary.ts`: `projectStatus`'s lines go through that function, so every part, `--all`'s rows included,
   is within the width (D-244 (10)); an abandoned job (its record's marker) is no candidate, and `abandonLines` adds the
   label of the record that names the branch's id, read from the job folder or the archive, nothing when neither holds it
   (D-244 (11)); the root is the project's in a linked worktree, the primary checkout found through `gitCommonDir`,
   then as from there today (fact 5); `ownerParts` gets `--ticket`'s number.
4. `src/project/owner-view.ts`: a part whose read throws a `LimenError` prints its label and `unknown (<CODE>:
   <message>)`, wrapped, and the other parts still print (T-01); any other error still throws; with a ticket number the
   In progress part holds only the jobs whose record names that ticket (fact 8, R-067's rule); Done and Waiting for you
   stay whole, and `--all` leaves the head's window at `status-days`, as the footer's view.
5. `src/owner/questions.ts`: `questionLines`'s waiting line names the ticket, as the head's does (D-244 (14)).
6. `src/spec/board-jobs.ts`: a job's tickets are its record's `ticket` alone (T-24), so `task.md` and the commit subjects
   are no longer read for it; the output goes through the wrap of Change 2. `jobFeatures` (`src/job/job.ts`), left with
   no caller, goes with its test in `test/job/job.test.ts`.
7. `hook/wake.ts`: a job's short name moves its record's ticket number to the end and no other number; a job of no
   ticket shows its label as it is.
8. `docs/commands.md` (`limen status`, `limen board`): the wrap, the abandoned job, the worktree root, the head under
   `--ticket` and `--all`, an unreadable part.

## Out of scope

- The tab close by a job's closed tickets (`closedJobFeatures`, `hook/wake.ts`, `src/integrations/herdr.ts`), which reads
  a label's numbers: no line, so not this ticket's.
- `limenRoot` for every other command in a worktree.
- The board digest: R-191. `limen show` and `limen seat queue`: R-190 (done).

## Acceptance

- AC-1: `node --test test/cli/status.test.ts` → exit 0.
- AC-2: `node --test test/owner/questions.test.ts` → exit 0; `node --test test/word-cut.test.ts` → exit 0.
- AC-3: `node --test test/cli/board.test.ts` → exit 0; `node --test test/spec/board-view.test.ts` → exit 0.
- AC-4: `node --test test/hook/wake.test.ts` → exit 0; `node --test test/job/job.test.ts` → exit 0.
- AC-5: `node --test test/project/owner-view.test.ts` → exit 0; `node --test test/limit-registry.test.ts` → exit 0.
- AC-6: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-189.fails
  test/cli/status.test.ts test/cli/board.test.ts test/hook/wake.test.ts` → exit 0; its run in `outcome.md` →
  `## Fails before`.
- AC-7: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-189.gate` → exit 0.
- AC-8: `npx biome check --error-on-warnings src/word-cut.ts src/project/summary.ts src/project/owner-view.ts
  src/owner/questions.ts src/spec/board-jobs.ts hook/wake.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-9 (judgment): every line of both views is within 100 characters by one wrap, in the shapes D-244 (10), (11) and
  (14) set; no job's ticket is read from a label's text in these views.

## Migration

None: no on-disk format changes; a record before R-063, which names no ticket, shows on the board only while it runs,
under `Running without an active ticket:`, and in the wake by its label as it is.

## Risk

- A job of an older Limen whose label named its ticket but whose record names none no longer shows under its Now line:
  such records end with the daily retire; the seat's projects have run on records with `ticket` since a0.6.0 (R-063).
- A reader that matched an unwrapped line of `limen status` by a regular expression: the coordinator reads the text,
  and Limen's own readers take the records (T-37).

## Rollback

`git revert $(git log --format=%H --grep='^R-189:' adrian-rebuild)`.

## Decisions

- 2026-12-08 (Adrian, to `limen-rebuild-94`, about 09:55, "wszystko zgodnie z rekomendacjami", to R-073's variants
  sheet of 15 choices by D-054 (3); `plan.md` → D-244): (10) long lines of `limen status` and `limen board` wrap, the
  rest 4 spaces deeper, a decision's text keeps its cut with "…"; (11) an abandoned job leaves Candidates and its
  Abandoned work line gains the label, `  limen/abandon/<id> · 1a2b3c4 · F002 worker`; (14) a question's waiting line
  names its ticket, `(Q-NNN, FNNN)`, which the status's own Open questions part takes too (the note of R-073).
- 2026-12-09 (settled by `limen-rebuild-97` under D-183 while writing this ticket, technical choices from the sources,
  Adrian's to overturn): (1) one wrap of a whole view's lines, not one per part, so every part that comes later is
  within the width too; `wrapped` moves to `src/word-cut.ts`, the module of a text to a width, since five modules use it
  (T-25 (2)). (2) A part of the head that it cannot read prints `<label>: unknown (<CODE>: <message>)`, the coordinator
  section's form for an unread list (fact 6), and status goes on (T-01); only a `LimenError` is caught, so a defect still
  throws; the footer, which renders the same function, shows the same line. (3) Under `--ticket FNNN` the head's In
  progress holds only that ticket's jobs, by R-067's rule for the parts that list jobs; Done and Waiting for you stay
  whole, as the other parts that list no job do; under `--all` the head keeps `status-days`, since the board's Proven
  holds the older closes. (4) In a linked worktree the root is the primary checkout's, by `gitCommonDir`; a job's
  `LIMEN_CONTEXT_ROOT` is not read, so the owner in a worktree gets the same root as a job there.
- 2026-12-09 (the implementer's `BLOCKED` after its last edit; settled by `limen-rebuild-97` under D-183, Adrian's
  to overturn): (5) 25 tests of `test/cli/github.test.ts` failed in the implementer's own run, which had no gate
  TMPDIR, so the poller's `privatePath` refused `/tmp` (mode 1777, `GITHUB_CONFIG`); none of the changed files is on
  that path. Option (a): the main session's gate decides (protocol step 4), since it runs with a private TMPDIR at 0700
  (`gate-env.mjs`): `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-189.gate` → exit 0, the
  product's tests 3607/3607, the file among them. The implementer had finished every other step, so it was not resumed.
