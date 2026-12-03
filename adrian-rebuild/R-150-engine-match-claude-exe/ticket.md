<!-- PL: Ticket R-150 (A-029, T-42, D-207): naprawa etapu 5 znaleziona w bloku `coordinator` przy wdrożeniu a0.5.2.
Raport obcej pracy rozpoznaje silnik po nazwie programu `pi` albo `claude` albo po pliku CLI pod Node, a Claude Code
z instalacji roota działa od R-141 jako `bin/claude.exe`, więc taki silnik uruchomiony poza scope'em joba i
koordynatora nie trafiłby do raportu. Zmiana: dopasowanie przyjmuje też `claude.exe`, z testem, który pada przed
zmianą. Stan: napisany 3.12 przez `limen-rebuild-72`; `BLOCKED` implementera rozstrzygnięty przez `limen-rebuild-73`
(Decision 1: poprawka testu seat-check, docs i wspólny helper w `test/plant.ts`); po nim tag a0.5.3. -->

# R-150 The foreign-work report's engine match takes Claude Code's `claude.exe`

## Problem

Seen on the seat at a0.5.2 (`plan.md` → `## State` → "`limen-rebuild-72`", D-207 (2)): block `coordinator`'s 5.19
check "every Claude Code process of a scope has a form the engine match takes" failed: "pid 3106338 runs
/opt/limen-engine/node_modules/@anthropic-ai/claude-code/bin/claude.exe --output-format: a finding, the match takes
that form" (R-060 Open point 3's case).

Facts at `7b7496a`:
1. `engineOf` (`src/runtime/foreign-work.ts:128-135`) takes a program whose base name is `pi` or `claude`
   (`ENGINE_PROGRAMS`, `:110-114`), or Node with Pi's or Claude Code's `cli.js`/`cli.mjs` among its words
   (`CLI_FILES`, `:117-121`); `claude.exe` is neither.
2. Since R-141 (D-199) the engine's Claude Code is the platform package's native program, hard-linked as
   `/opt/limen-engine/node_modules/@anthropic-ai/claude-code/bin/claude.exe`, and both agent folders name that file;
   the bridge runs it under that name (the block's line above).
3. `gatherForeignWork` lists each process of the account that `engineOf` names and that runs in no job's scope and
   no live coordinator's scope (`:300-304`), so a `claude.exe` started outside every scope is not reported.
4. The seat check reads the same function (`adrian-rebuild/tools/seat-check.mjs:105`, `:2266-2278`), so its 5.19
   line passes once the match takes the form.

Rules: T-42 and A-029 (work outside Limen's checks is reported), R-060 Open point 3, T-01, D-207 (2).

## Change

1. `src/runtime/foreign-work.ts`: `ENGINE_PROGRAMS` takes `claude.exe` as Claude Code; the comment of `engineOf`
   names the native program's form (fact 2).
2. Test first, failing at `7b7496a`: in `test/runtime/foreign-work.test.ts`, `engineOf` of
   `["/opt/limen-engine/node_modules/@anthropic-ai/claude-code/bin/claude.exe", "--output-format", "stream-json"]` is
   `"claude"`, and a process of that argv outside every scope is listed by the report while one inside a job's scope
   is not.
3. `adrian-rebuild/tools/test-seat-check.mjs` (Decision 1): the 5.19 case's example of a form the match does not take
   becomes another program of Claude Code's package, `bin/claude-native`, and a new case passes 5.19 with a
   `claude.exe` in a scope.
4. `docs/commands.md` → Foreign work (Decision 1): the engine's forms name `claude.exe` beside `pi` and `claude`.
5. `test/plant.ts` (Decision 1, T-25 (2)): the process-tree writer `treeProcess` and its constants (the boot time, a
   process's start, the session scope) move there from `test/cli/sweep.test.ts`, which imports them, as does
   `test/runtime/foreign-work.test.ts`.

## Out of scope

- Any other program name: none is seen on the seat.
- The seat check's own detection of Claude Code (`runsClaudeCode`), which already takes the package path.

## Acceptance

- AC-1: `node --test test/runtime/foreign-work.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-150.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-150.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5: `git grep -n -e '"claude.exe"' -- src/runtime/foreign-work.ts` → exit 0 (exit 1 at `7b7496a`).
- AC-6: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0 (Decision 1; the gate does not run it).
- AC-7: `node --test test/cli/sweep.test.ts` → exit 0.
- AC-8: `git grep -n -e 'claude.exe' -- docs/commands.md` → exit 0.

## Migration

No format on disk changes. On the seat: a0.5.3's deployment, then block `coordinator` (its 5.19 line).

## Risk

- A program of another tool named `claude.exe` would be reported as an engine; the report only lists, it ends
  nothing (T-42).

## Rollback

`git revert $(git log --format=%H --grep='^R-150:' adrian-rebuild --)`; on the seat, the deployment of a0.5.2.

## Decisions

1. 2026-12-03, settled by the session under D-183 and D-186 (`limen-rebuild-73`), on the implementer's `BLOCKED`:
   the change makes `test-seat-check.mjs`'s 5.19 case fail (280 tests, 279 pass), since its example of a form the
   match does not take is `bin/claude.exe` (`NATIVE_CLAUDE`, R-060 Open point 3), and `npm run check` does not run that
   file. Option (a) of three: the ticket's commit fixes the case (another program of the package, `bin/claude-native`,
   which `runsClaudeCode` still takes by its path) and adds one where a `claude.exe` in a scope passes 5.19, so every
   test passes at the commit and 5.19's failure path stays tested. Rejected: (b) a later `Tools:` commit, which leaves
   the file failing at R-150's commit while the gate is green; (c) deleting the case, which loses 5.19's only failing
   case. The same decision takes the implementer's two open points: `docs/commands.md` → Foreign work names the new
   form (the docs say what the code does), and the second copy of `treeProcess` in `test/runtime/foreign-work.test.ts`
   moves with the first into `test/plant.ts` (T-25 (2): a second user moves it to the module that owns the concept).
   `## Change` 3–5 and AC-6–AC-8.
