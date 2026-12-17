<!-- PL: Ticket R-255 (etap 9, z podziału R-082 przez D-278): lista wyjątków handlerów staje się ostateczna. Każdy wpis
`HANDLER_EXCEPTIONS` dostaje liczbę handlerów, które zwalnia; dwa catch-all z R-251 (`fileOwners`, `takenState`) zawężają
się do błędów środowiska, a dwa (`readOnlyEffect`, `startRound`) zostają z powodem; `branchTip` odróżnia brak gałęzi
od nieudanego odczytu. Stan: napisany 17.12, sprawdzony przy `ae60fadf`, `ready`. -->

# R-255 The handler exceptions are final: each entry holds its count, R-251's catch-alls are narrowed or keep a reason, and `branchTip` tells a missing branch from a failed read
Vision: V-3

## Problem

- D-278 (1) gives R-255 two notes of `## Tickets` that name R-082, quoted:
  - (R-238 review round 1 notes 1 and 5; R-238 `outcome.md` → Open points 2 and 7) "R-238 lists three handlers in
    `HANDLER_EXCEPTIONS` (`test/structure.test.ts`: `attempt` and `parseJson` of `src/boundary.ts`, `signalTarget` of
    `src/platform/linux.ts`), which exempts every handler of a listed function, and its staleness test asks for at least
    one counted site, so a second throwless handler in one of them moves no ratchet; R-082, which settles the exception
    lists, pins each entry's count."
  - (R-251 review round 1 notes 3 and 5) "`branchTip` (`src/project/git.ts`) reads every non-zero exit of git's
    `rev-parse` as no branch, so a failed read drops the branch from a damaged record's step with no word (T-01); and
    R-251 lists `startRound`, `takenState`, `readOnlyEffect` and `fileOwners` in `HANDLER_EXCEPTIONS` with their code
    unchanged, each giving any error back as a value, defects included. R-082, which settles the exception lists,
    narrows them to the environment's failures (R-250's `isSystemError`) or keeps each with its reason."
- The code at `a1d69592`:
  - `test/structure.test.ts`: `type HandlerException = { readonly path: string; readonly function: string; readonly
    reason: string }`, 48 entries in `HANDLER_EXCEPTIONS`; `throwlessHandlers(path, text, exceptions)` skips every
    handler of a listed function; the staleness test fails an entry only when its function has no counted site.
  - `branchTip` (`src/project/git.ts`): `git rev-parse --verify --quiet refs/heads/<branch>^{commit}`, then `return
    result.status === 0 ? result.stdout.trim() : undefined;`. Git exits 1 for a missing ref and 128 outside a
    repository or on another fatal error (checked on this laptop's git). 37 references in 15 files of `src/`
    (`git grep -n -w branchTip -- src`); `src/job/migration.ts` and `src/project/owner-view.ts` may call it on a path
    that is no repository.
  - `fileOwners` (`src/runtime/foreign-work.ts`) catches any error of `lstatSync`/`statSync` into `{ kind: "failed" }`;
    `takenState` (`src/job/read-only.ts`) catches any error of `startState` into its words; `readOnlyEffect` catches any
    error of `comparedState` into `unproven` ("A check that throws would reject every end of the job", R-045 Decision 12,
    Decision 17 F4); `startRound` (`src/job/group-rounds.ts`) catches any error of a team's continuation into that team's
    round file `(round not started: …)`, so the other teams' rounds still start. Each has an entry with that reason.
  - `isSystemError` (`src/system-error.ts`) tells a Node system error; `LimenError` (`src/outcome.ts`) is Limen's own.
- T-01: no error vanishes; a catch that gives an error back as a value names an expected failure, not a defect.

## Change

1. **Counts.** `HandlerException` gains `count`, the number of throwless handlers the entry exempts in its function;
   each of the entries gets its count from the scan at the start commit (`throwlessSites` filtered by function), and
   the staleness test fails an entry whose function holds another number of throwless handlers, more or fewer. A
   fixture test of the scan shows that a second throwless handler in a listed function fails it (it passes at the start
   commit's form, which is the failure before the change).
2. **`branchTip`.** Exit 0 gives the commit, exit 1 (no such branch) `undefined`, any other result throws Limen's git
   failure with git's words (the error `requireGit` gives, or its code). Each caller is read: one that may run on a path
   that is no repository checks that first, or handles the named failure where its doc says what it reads then; none
   reads a failed read as a missing branch. A test in `test/project/git.test.ts` shows both readings (a missing branch
   `undefined`; a folder that is no repository throws), and fails before the change. Five other functions of
   `src/project/git.ts` end the same way, `result.status === 0 ? result.stdout.trim() : undefined` (`gitCommonDir`,
   `mergeBase`, `headRef`, `firstParent`, `commitDiffstat`), each with its own git command and exit codes: no note names
   them, so `outcome.md` lists them as an open point with what a failed read means for each one's callers.
3. **The four catch-alls** (settled in `## Decisions` 1): `fileOwners` and `takenState` give back only the environment's
   failures (`isSystemError`, and for `takenState` also Limen's own git failure) and rethrow any other error; a test per
   function shows a defect (a `TypeError` from a stubbed step) rethrown, and fails before the change.
   `readOnlyEffect` and `startRound` keep their catch of any error; their entries' reasons say why a defect too is
   given back there (a job's end that a check cannot reject; the other teams' rounds), each with its count.
4. The comments above `HANDLER_EXCEPTIONS` say that each entry is final, with its count and reason, and that R-082
   asserts the list as it stands.

## Out of scope

- Turning the other scans of `test/structure.test.ts` into zero assertions, `UNTYPED` and `src/system-error.ts`'s
  header (R-082).
- Any other entry's catch beyond its count, unless the count shows it exempts a handler its reason does not cover;
  then `outcome.md` names it.

## Acceptance

- AC-1: `node --test test/structure.test.ts test/project/git.test.ts test/runtime/foreign-work.test.ts test/job/read-only.test.ts test/job/group-rounds.test.ts` → exit 0.
- AC-2: `npx tsc --noEmit` → exit 0.
- AC-3: `npx biome check --error-on-warnings src test` → exit 0.
- AC-4 (judgment): every `HANDLER_EXCEPTIONS` entry holds the count the scan finds and a reason that covers each
  handler it counts; no caller of `branchTip` reads a failed read as no branch; the two narrowed functions rethrow a
  defect, and the two kept ones say why they do not.

## Migration

None: no on-disk format, command or hook changes.

## Risk

- `branchTip` now throws where it returned `undefined`: a caller that runs it on a path no repository holds, or during a
  git failure that used to pass as "no branch", now refuses. Change 2 reads every caller; the gate covers the commands
  that reach them.
- A narrowed catch that met a non-system error in a path no test drives now ends a command with exit 5 instead of a
  value; that is T-01's intent (D-269 (5) 11), listed in `outcome.md`.

## Rollback

`git revert $(git log --format=%H --grep='^R-255:' adrian-rebuild --)`.

## Decisions

1. (2026-12-17, settled by `limen-rebuild-127` under D-183 and D-186; Adrian's to overturn) Of the four catch-alls,
   `fileOwners` and `takenState` narrow to the environment's failures: their callers name a reading that failed (the
   timer's unread line, the job's launch end), which a defect is not. `readOnlyEffect` and `startRound` keep their catch
   of any error: R-045 Decisions 12 and 17 F4 chose that a read-only check never rejects a job's end, and a team whose
   continuation fails must not stop the other teams' rounds; a defect there still shows, in `unproven: <words>` and in
   the team's round file.
