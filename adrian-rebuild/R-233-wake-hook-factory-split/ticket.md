<!-- PL: Ticket R-233 (etap 9, część R-082 według D-269): fabryka hooka wake `limenWake` (`hook/wake.ts`, około
1200 linii w jednej funkcji z tłumieniem lintu „split pending”) dzieli się na nazwane części ze wspólnym stanem w
jednym typie, jak w `hook/steering.ts`, bez zmiany zachowania. Tłumienie znika z kodu i z listy długów
`DEBT_SUPPRESSIONS`; testy poza skanami `test/structure.test.ts` się nie zmieniają, bo zachowanie zostaje. Stan:
napisany 15.12 przy `e2f7d7f3`, zamknięty 16.12 w nocy D-273 (recenzja PASS w rundzie 1). -->

# R-233 The wake hook's factory is split into named parts
Vision: V-1

## Problem

- T-27 (`taste.md`): "The author's Biome limits stay (tabs, 120 columns, cognitive complexity ≤ 25, ≤ 70 lines per
  function) … (1) A `biome-ignore` only with the reason why the rule is wrong at that place …; the scan rejects …
  debt words (… pending, TODO, split …). … a ticket that changes a function with a debt suppression removes it in the
  same ticket; a stage 6 condition: zero debt suppressions".
- D-269, quoted from `plan.md`: (1) the R-082 inventory's R-225–R-239 "with its titles, scopes and dependencies, each
  also on R-240"; (3) "the debt suppressions stay at most a baseline …; Each part lowers the baselines of the sites it
  removes".
- `evidence/inventories/R-082.md` §7, row R-233: "`hook/wake.ts` (`limenWake` `:199-1396`, suppression `:198`),
  behaviour unchanged; E10 (1 of 7)"; independent start; R-234 (the wake hook's failures) depends on it.
- No note of `## Tickets` names R-233; the notes about the wake hook's failures (N8, N9's `watch`, N12's
  `registerProject`) are R-234's.
- At `e2f7d7f3`:
  - `hook/wake.ts` (1696 lines) holds `export default function limenWake(pi)` at `:199-1396`, under
    `// biome-ignore lint/complexity/noExcessiveLinesPerFunction: split pending: hook factory, handlers share its state`
    (`:198`). Its body declares about 30 `let` variables of the session's state (`:201-246`: the watcher and the
    timers, the session and its generation, the jobs folder, the Herdr pane and tab, the footer, the listing cache, the
    sweep's flags), about 90 inner functions and constants, seven `pi.on` handlers (`:1139`, `:1228`, `:1253`,
    `:1280`, `:1293`, `:1312`, `:1344`) and the `limen` command (`:1364`).
  - `test/structure.test.ts` lists the suppression in `DEBT_SUPPRESSIONS` (`:3229`, `"hook/wake.ts:
    lint/complexity/noExcessiveLinesPerFunction"`) and counts 20 handlers of `hook/wake.ts` in `THROWLESS_HANDLERS`
    (`:671`).
  - `hook/steering.ts` keeps its session's state in one type, `SteeringSession` (`:173`), and registers its handlers
    through named functions that take `pi` and that state (`steerInToolResults`, `steerWhileHeld`).
  - Every file in `hook/` is a hook with an entry in `hook/entry/` (`wake-entry.ts` among nine), which the projects'
    Pi loads by name.

## Change

1. `limenWake` keeps its name, its signature and its default export, and becomes a factory of at most 70 lines: it
   makes the session's state and registers each handler and the `limen` command through named functions.
2. The session's state lives in one type (as `SteeringSession`), which the named functions take; no `let` of the
   factory is shared by closure between handlers. A group of functions that serve one concern (the Herdr tab, the
   footer and status, the sweep and its timers, the delivery of wakes) may move to a module of `src/` whose subject it
   is, as `src/job/wake-delivery.ts` and `src/job/wake-text.ts` already are; no new file under `hook/`, since each file
   there is a hook with an entry.
3. Behaviour does not change: the same handlers, in the same order of registration, do the same work with the same
   text, the same timers and the same files; the `catch` blocks and their handling stay as they are (R-234 changes
   them). Every function meets the author's limits (70 lines, complexity 25) with no `biome-ignore`.
4. `test/structure.test.ts`: `DEBT_SUPPRESSIONS` loses the entry of `hook/wake.ts`; `THROWLESS_HANDLERS` moves the
   counts of handlers that move to another file, their sum unchanged; every other ratchet stays equal to its count
   (R-240 Change 1, 2). No other test file changes.

## Out of scope

- Any change of what the wake hook does, its failures (`catch {}`, `registerProject`, `watch`, `undamaged`: R-234)
  and its text.
- The other debt suppressions (`src/runtime/wrapper.ts`: R-235; `src/runtime/recovery.ts`: R-236;
  `src/picture/frontmatter.ts`: R-082).

## Acceptance

- AC-1: `node --test test/hook/wake.test.ts test/cli/group.test.ts test/runtime/pi-api.test.ts test/fake-engine.test.ts test/old-names.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-3: `git grep -n -e 'biome-ignore' -- hook/wake.ts` → exit 1.
- AC-4: `npx biome check --error-on-warnings hook src` → exit 0.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6 (judgment): no mechanism of Limen changes, so the main session runs no `fails-before.mjs` (protocol step 4
  asks it for a change of mechanism); `git diff --stat -- test` names only `test/structure.test.ts`, and the gate's
  full run passes with every test of the wake hook unchanged; the reviewer compares the handlers' registration order
  and each moved function's body with `e2f7d7f3`.

## Migration

None: the hook's file, its entry and its default export keep their names, and no file on disk changes.

## Risk

- A closure that read a `let` at call time reads the state's field after the split; a field copied into a local
  variable at registration would freeze a value the old code read fresh. The state is passed by reference, and the
  reviewer checks each read of a former `let`.
- A move to `src/` changes which file the handler ratchet counts a handler in, not the count.

## Rollback

`git revert $(git log --format=%H --grep='^R-233:' adrian-rebuild --)`.

## Decisions

1. 2026-12-15 (settled by `limen-rebuild-121` under D-183): the parts' place. A file under `hook/` would be a hook
   without an entry beside nine that have one (`hook/entry/`), so the parts stay in `hook/wake.ts` or go to a module of
   `src/` by subject, where the wake's delivery and texts already are. The state as one type follows `hook/steering.ts`,
   the hook of the same kind that already meets the limits. Rejected: a class with methods, a second form for the same
   pattern in the hooks.
