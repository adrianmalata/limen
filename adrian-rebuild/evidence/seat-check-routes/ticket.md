<!-- PL: Specyfikacja zmiany narzędzia `seat-check.mjs` po R-152 i R-142: narzędzie od R-152 w ogóle się nie ładowało
(import usuniętej stałej pliku trasy koordynatora roota), blok engine sprawdzał plik, którego od a0.6.0 nic nie czyta,
a linie LOOK 5.4 i 5.10 nazywały start koordynatora gołym `node`. Kształt ticket.md dla recenzji rebuild-reviewer
(forma D-105), bez numeru R-NNN. Stan: zamknięty 4.12 przez `limen-rebuild-75`: recenzja FAIL w rundzie 1, PASS
w rundzie 2 (review.md), wynik w outcome.md. -->

# `seat-check.mjs` loads again and checks a0.6.0's coordinator start

## Problem

The seat checks of stage 5 run from the deployed tag, as root: `node /opt/limen/adrian-rebuild/tools/seat-check.mjs
<block>` (`adrian-rebuild/tools/seat-check.mjs:27`). From a0.6.0 they would not run at all, and two of their lines
would describe a start that a0.6.0 refuses.

Facts at `518dabc`:
1. R-152 (`da5ee74`) removed `COORDINATOR_ROUTE_FILE` from `seat/units.ts` (it stood at `seat/units.ts:23` in
   `da5ee74^`: `export const COORDINATOR_ROUTE_FILE = "/etc/limen/coordinator-route.json";`), while
   `adrian-rebuild/tools/seat-check.mjs:60` and `adrian-rebuild/tools/test-seat-check.mjs:47` still import it. `node
   adrian-rebuild/tools/seat-check.mjs` ends with `SyntaxError: The requested module '../../seat/units.ts' does not
   provide an export named 'COORDINATOR_ROUTE_FILE'`, and `node --test adrian-rebuild/tools/test-seat-check.mjs` →
   tests 1, pass 0. The gate (`npm run check`) runs no test of `adrian-rebuild/tools/`, so R-152's gate and review did
   not see it. The seat runs a0.5.3 today, whose copy of the tool loads, so today's blocks are not affected.
2. The engine block's `routeChecks` (`adrian-rebuild/tools/seat-check.mjs:1693-1710`, called at `:1662`) checks root's
   `/etc/limen/coordinator-route.json`: root's alone, readable by the agents' account, three one-word fields. From
   a0.6.0 no code reads that file: the coordinator's route is the published copy's `routes.json`, and `## Deployment`
   6.1 has root remove the file after the coordinators start from the copy (R-152 `outcome.md` → Open point 2).
3. R-142's review note 4: the 5.4 LOOK line (`adrian-rebuild/tools/seat-check.mjs:1953`, "a second node
   /opt/limen/seat/coordinator.ts start <project> …") and the 5.10 text (`:2142`, "from node ${RELEASE}/seat/
   coordinator.ts start …") name a start with the account's `node`, which from a0.6.0 exits 4 with `ENGINE_UNSAFE`
   before `COORDINATOR_LIVE`. The start's one source is `COORDINATOR_START` (`src/runtime/coordinator-registration.ts:48`,
   `` `${ROOT_NODE} /opt/limen/seat/coordinator.ts start` ``, `ROOT_NODE` = `/usr/bin/node` at
   `src/platform/engine-install.ts:79`).
4. `COORDINATOR_SESSIONS`'s comment cites `src/runtime/coordinator-session.ts:31` (`adrian-rebuild/tools/
   seat-check.mjs:135`), where R-152 moved the literal to line 33; F10's test checks every such citation
   (`adrian-rebuild/tools/test-seat-check.mjs`, "F10: a literal the module copies from another file …").

Rules: z. 31 (a regression the checks must see), T-29 (one test, one mechanism), D-105's form (a `Tools:` change with
its test first and a review), D-186 (a false `FAIL` of a seat tool is a `Tools:` commit).

## Change

1. `adrian-rebuild/tools/seat-check.mjs`: no import of `COORDINATOR_ROUTE_FILE`; `routeChecks` and `ROUTE_FIELDS` go,
   with a comment at the engine block's end naming R-152; the 5.4 LOOK line and the 5.10 text name
   `COORDINATOR_START`, imported from `src/runtime/coordinator-registration.ts`; `COORDINATOR_SESSIONS`'s comment cites
   line 33. The Polish summary names the change.
2. Tests first, in `adrian-rebuild/tools/test-seat-check.mjs`: no import of `COORDINATOR_ROUTE_FILE`; the engine
   fixture holds no route file; the three engine cases of the route file and its `READ_ALONE` entry go; the
   `READ_ONLY` test's example path is the agents' store of logins; the placed 5.10 line names `COORDINATOR_START`;
   two new tests: the coordinator block's LOOK lines 5.4 and 5.10 start with `COORDINATOR_START`, and no line of the
   engine block names `coordinator-route`. The Polish summary names them.

## Out of scope

- A gate that runs the tests of `adrian-rebuild/tools/`, which would have caught fact 1 in R-152's gate: a change of
  the protocol, proposed separately (`outcome.md` → Open points).
- The seat checks of a0.6.0's own steps (6.0–6.4): written at the close of stage 6, as stage 5's were.
- `## Deployment`: 5.4 already names `/usr/bin/node` (R-142) and 6.1 the removal of the route file (R-152).

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-2: `npx biome check --error-on-warnings adrian-rebuild/tools` → exit 0; `node adrian-rebuild/tools/check.mjs` →
  exit 0.
- AC-3: `git grep -n -e 'COORDINATOR_ROUTE_FILE' -e 'coordinator-route.json' -- adrian-rebuild/tools/seat-check.mjs
  adrian-rebuild/tools/test-seat-check.mjs` → exit 1 (exit 0 at `518dabc`).
- AC-4: `git grep -n -e 'node /opt/limen/seat/coordinator.ts start' -- adrian-rebuild/tools/seat-check.mjs
  adrian-rebuild/tools/test-seat-check.mjs` → exit 1 (exit 0 at `518dabc`).

## Migration

None: the seat gets the tool with a0.6.0's tag; a0.5.3's copy stays as it is.

## Risk

- Until a0.6.0 is deployed, a run of this tool against an a0.5.x seat no longer checks root's route file, which
  a0.5.x reads; the seat runs the tool of its own tag, so that run does not happen.

## Rollback

`git revert` of the `Tools:` commit.

## Decisions

1. 2026-12-04, settled by the session under D-183 and D-186 (`limen-rebuild-75`): the route file's three checks go
   without a replacement in the engine block: a coordinator whose copy lacks a `coordinator` route refuses to start
   (`COORDINATOR_ROUTE`, exit 4), which the coordinator block's checks of a started coordinator see, and `limen migrate
   --dry-run` names a missing routes file or entry at step 6.1. Fact 1 shows by the test run before the change: at
   `518dabc` the whole test file fails at its import; with only the import replaced by the old literal, 24 of 299
   tests fail, the two new ones among them (the rest are the fixture's missing route file and F10's citation).
2. 2026-12-04, review round 1 (`review.md`), fixes by the main session: F1 (finding 1) `ROUTE_FIELDS`'s JSDoc goes
   with it; F2 (finding 2) the engine block's coverage text, which the usage prints, and its JSDoc name 5.3 and 5.20's
   root parts, no route file. Note 4 (`plan.md` → `## Deployment`, stage 5's block `engine` "checks … the route
   file") no change: those steps describe a0.5.x's tool, which the seat runs from its own tag.
