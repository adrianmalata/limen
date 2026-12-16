<!-- PL: Ticket R-238 (etap 9, część R-082 według D-269, zawężona przez D-275): Herdr, podsumowanie statusu, Picture,
platforma, konfiguracja, blokada, moduł granicy i fikstura grupy nazywają swoje błędy i czytają dane przez walidatory.
Każde miejsce, które liczą zapadki R-240 w tych plikach (handlery bez rzutu, nietypowane `throw new Error(`,
`JSON.parse` poza `src/boundary.ts`, rzutowania, linie `NodeJS.ErrnoException`), dostaje formę z R-236 albo walidator,
a bazy zapadek spadają. Reszta miejsc poza tymi plikami przechodzi do R-249–R-251 (D-275). Stan: napisany 16.12 przy
`92767a73`, `ready`. -->

# R-238 Herdr, the status summary, Picture and the platform name their failures and parse through validators
Vision: V-3

## Problem

- T-01 (`taste.md`, with D-269 (2)'s dated form): no error vanishes; the scan counts "every catch clause and every
  rejection handler (`.catch(h)`, `.then(_, h)`) that can end without a throw, outside `bestEffort` and outside an
  explicit absence check; a catch that rethrows or wraps the error stays where it is". T-27 (2): data from outside
  becomes a typed value only in `src/boundary.ts`; "Only `as const` is free". T-02: a failure has a class and a code.
- D-269, quoted from `plan.md`: (1) R-238 is a part of R-082 "with its titles, scopes and dependencies, each also on
  R-240"; (3) "Each part lowers the baselines of the sites it removes; R-082 asserts zero"; (5) open point "7 the
  session names the codes, as earlier tickets did"; "10 the part that removes a code changes `docs/commands.md` in its
  commit"; "11 is T-01's intent (a permission error no longer passes silently), listed in that part's `outcome.md`".
- D-275 (this ticket's narrowing; quoted once recorded): R-238 keeps the files of its inventory row; the sites R-240's
  scans count elsewhere go to R-249 (`seat/`), R-250 (GitHub, research and project) and R-251 (runtime, hooks and the
  rest), and its four notes go with their files.
- `evidence/inventories/R-082.md` §7, row R-238: "`src/integrations/herdr.ts`, `src/project/summary.ts`, `inherit.ts`,
  `src/picture/activity.ts`, `picture-check.ts`, `picture-serve.ts`, `primary-checkout.ts`, `ticket-map.ts`,
  `dataset.ts`, `picture-model.ts`, `src/platform/linux.ts`, `systemd-units.ts`, `src/config.ts`, `src/lock.ts`,
  `src/boundary.ts:382`, `src/project/git.ts:226`, `bin/limen-group-fixture.mjs` | — (E1, E3, E5–E7 remainder)". §2:
  "E3 `UNTYPED_THROWS`: 0"; "E5 `JSON_PARSE`: 0 outside `src/boundary.ts`"; "E6 `CASTS`: runtime 0 …"; "E7
  `ERRNO_TYPED`: empty, each line through `hasCode`".
- At `92767a73` (`test/structure.test.ts` ratchets; counts by `git grep -c` and a TypeScript cast walk):
  - `THROWLESS_HANDLERS`: `src/integrations/herdr.ts` 9, `src/project/summary.ts` 8, `src/project/inherit.ts` 2,
    `src/picture/activity.ts` 6, `src/picture/picture-check.ts` 1, `src/picture/picture-serve.ts` 2,
    `src/platform/linux.ts` 6, `src/platform/systemd-units.ts` 1, `src/lock.ts` 1, `src/boundary.ts` 3 (39).
  - `throw new Error(`: `src/integrations/herdr.ts` 4, `src/platform/systemd-units.ts` 3, `src/platform/linux.ts` 1,
    `src/picture/primary-checkout.ts` 1, `src/picture/picture-serve.ts` 1, `src/config.ts` 1 (11 of `UNTYPED_THROWS`
    16; the rest are `src/job/`'s, R-237's, and `src/runtime/wrapper.ts`'s, R-251's).
  - `JSON.parse` outside `src/boundary.ts`: `src/integrations/herdr.ts` 2, `src/project/summary.ts` 2,
    `src/picture/activity.ts` 1, `bin/limen-group-fixture.mjs` 1 (6 of `JSON_PARSE` 6 but `src/runtime/pi-api.ts`'s, R-251's).
  - Casts: `src/integrations/herdr.ts` 1, `src/project/summary.ts` 2, `src/picture/activity.ts` 1,
    `src/picture/picture-model.ts` 1, `src/project/git.ts` 1 (`stack.pop() as string`, `:227`) (6 of `CASTS.runtime` 11;
    `src/picture/frontmatter.ts`'s is R-082's).
  - `ERRNO_TYPED`: `src/picture/dataset.ts` (the `readdir` rejection handler) and `src/picture/picture-serve.ts` (the
    server's `error` listener), the list's two lines.
  - R-237 `outcome.md` → Open point 3 (review round 1, note 1), for the ticket that next edits that reading: "`limen
    show` of a job whose record names a workspace repository that is gone ends with exit 2 `BAD_REPO`, the usage error
    `workspaceRepository` (`src/project/git.ts`) gives … A gone repository is the environment's, not a usage error of a
    `show` with no `--repo`: the ticket that next edits that reading gives it its own code." This ticket edits
    `src/project/git.ts`.
  - Tests of these modules: `test/integrations/herdr.test.ts`, `test/picture/activity.test.ts`,
    `test/picture/picture-serve.test.ts`, `test/picture/dataset.test.ts`, `test/picture/ticket-map.test.ts`,
    `test/picture/picture-model.test.ts`, `test/platform/linux.test.ts`, `test/platform/systemd-units.test.ts`,
    `test/config.test.ts`, `test/lock.test.ts`, `test/boundary.test.ts`, `test/project/git.test.ts`,
    `test/bin/limen-group-fixture.test.ts`; `src/project/summary.ts` is tested through `test/cli/status.test.ts`.

## Change

1. **Handlers.** Each counted handler of these files takes R-236's forms: (a) a rethrow, (b) an explicit condition
   (`missingPath`, `EEXIST`, the pair `EEXIST`/`ENOTEMPTY`, a read that returns the condition as a value), or (c) a side
   channel through `bestEffort` or `bestEffortSync` with a sink of R-234 Decision 1; `outcome.md` gives each its form
   and reason, and names every failure that no longer passes silently (D-269 (5) open point 11).
2. **Typed throws.** Each `throw new Error(` site becomes Limen's error with a class by T-02 and a code the implementer
   names (D-269 (5) open point 7); `docs/commands.md` gains each new code (open point 10); each new code has its `CODE:`
   test.
3. **Parses and casts.** Each `JSON.parse` of these files reads through a validator of `src/boundary.ts`, the group
   fixture's included; each cast becomes a validator's value, a type guard or a typed value.
4. **`ERRNO_TYPED`.** Its two lines read the code through `hasCode`, and the list goes, its test asserting none.
5. **Ratchets.** `THROWLESS_HANDLERS` loses these files' entries, and `UNTYPED_THROWS`, `JSON_PARSE` and
   `CASTS.runtime` fall by the sites removed; none rises.
6. **A gone workspace repository (R-237's open point 3).** `workspaceRepository` names a repository that is gone with
   a code of its own, class environment (exit 4), not `BAD_REPO`; `docs/commands.md` gains it.
7. **Tests**, each failing at the commit this ticket starts from, for every changed mechanism: a failure that a handler
   swallowed is now named or rethrown, and a file that a validator refuses ends `BAD_DATA` naming it.

## Out of scope

- The sites in other files: `seat/` (R-249), GitHub, research and project (R-250), runtime, hooks and the rest
  (R-251), `src/picture/frontmatter.ts` and the lint configuration (R-082).
- What Herdr, the summary or Picture show when they read.

## Acceptance

- AC-1: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-2: `node --test test/integrations/herdr.test.ts test/picture/activity.test.ts test/picture/picture-serve.test.ts test/picture/dataset.test.ts test/picture/ticket-map.test.ts test/picture/picture-model.test.ts` → exit 0.
- AC-3: `node --test test/platform/linux.test.ts test/platform/systemd-units.test.ts test/config.test.ts test/lock.test.ts test/boundary.test.ts test/project/git.test.ts test/bin/limen-group-fixture.test.ts test/cli/status.test.ts` → exit 0.
- AC-4: `git grep -n -e 'throw new Error(' -e 'NodeJS.ErrnoException' -- src/integrations/herdr.ts src/platform/linux.ts src/platform/systemd-units.ts src/picture src/config.ts` → exit 1.
- AC-5: `git grep -n -e 'JSON.parse' -- src/integrations/herdr.ts src/project/summary.ts src/picture/activity.ts bin/limen-group-fixture.mjs` → exit 1.
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings src hook bin seat test` → exit 0.
- AC-8 (judgment): each handler's form and reason in `outcome.md` follows R-236's forms; each new code has a class by
  T-02 and its `CODE:` test; no failure of these files ends as `INTERNAL` where its cause is the environment's.

## Migration

None: no on-disk format changes; a file a validator now refuses was malformed before.

## Risk

- A read that a handler made silent may now fail a command on a seat whose file is damaged; that is T-01's intent, and
  `outcome.md` names each such read.

## Rollback

`git revert $(git log --format=%H --grep='^R-238:' adrian-rebuild --)`.

## Decisions
