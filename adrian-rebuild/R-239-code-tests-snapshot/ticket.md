<!-- PL: Ticket R-239 (etap 9, część R-082 według D-269): każdy zadeklarowany kod odmowy dostaje własny test `CODE: …`,
który uruchamia polecenie i porównuje migawkę stanu, a skan (b)3 rozpoznaje test po poleceniu, które uruchamia, a nie po
kodzie, więc testy jednostkowe parsera, blokady, runnera i resolvera schodzą z listy. Listy `WITHOUT_CODE_TEST` (34)
i `WITHOUT_SNAPSHOT` (29) znikają, trzy testy, które dowodzą kodu w tabeli albo w całym przebiegu, dzielą się, a rzutowania
w testach przechodzą na `satisfies`. Zmienia tylko `test/`. Stan: napisany 16.12 przy `240d0f48`; zamknięty 17.12 w
nocy D-274 po dwóch rundach, z Decyzjami 2–5 (zawężenie skanu do kodów zadeklarowanych, skan zawodzący bezpiecznie,
odczyty JSON przez walidatory, nagłówek testu `stop`). -->

# R-239 Every declared code has its `CODE:` test, and every refusal test of a change command compares the snapshot
Vision: V-9

## Problem

- T-28 (1) (`taste.md`): every declared code has a test named `CODE: …`; T-38 (4): "The refusal tests of T-28 (1) use
  one shared state-snapshot function …: a refusal leaves the snapshot identical"; T-27 (2): "Only `as const` is free".
- D-269, quoted from `plan.md`: (1) the R-082 inventory's R-225–R-239 "with its titles, scopes and dependencies, each
  also on R-240"; (3) "Each part lowers the baselines of the sites it removes; R-082 asserts zero".
- `evidence/inventories/R-082.md` §7, row R-239: "`test/` only: `registry.test.ts` scan (b)3 by command run,
  `WITHOUT_CODE_TEST` 44 → 0, `WITHOUT_SNAPSHOT` 29 → 0, the three split tests, test casts → `satisfies` | N2; E8, E9,
  E6 (test) | R-230, R-231, R-232". §2: "E8 `WITHOUT_CODE_TEST`: empty; the three codes proved inside tables or whole
  runs get their own tests"; "E9 `WITHOUT_SNAPSHOT`: empty; scan (b)3 recognises a test by the command it runs, so the
  unit tests of the parser, lock, runner and resolver leave the list, and their codes are proved by a command's refusal
  test comparing the snapshot (N2, D-075, T-38 (4))"; "E6 `CASTS`: … test fixtures use `satisfies`".
- The note of `## Tickets` this ticket takes, N2: "R-082 (D-080; R-025 `outcome.md` → Open points): scan (b)3 holds a
  test by the command it runs, not by its code, so the unit tests that run no command (the parser's, the lock's, the
  runner's, the resolver's) leave `WITHOUT_SNAPSHOT` and their codes are proved by a command's refusal test that
  compares the snapshot."
- D-270 (2) (d): "a test that runs a `limen` command goes to that command's file" (T-29 (1)).
- At `240d0f48`:
  - `test/registry.test.ts:685` `WITHOUT_CODE_TEST`: 34 codes (R-230 took six GitHub codes off); its comment (`:680-683`):
    "Three of them are proved inside a test of other mechanisms (a table of spawn's refusals, a group's whole run, the
    group extensions test), which R-082 splits."
  - `test/registry.test.ts:734` `WITHOUT_SNAPSHOT`: 29 tests (`test/old-names.test.ts` 8, `test/operation.test.ts` 5,
    `test/job/reference.test.ts` 4, `test/parser.test.ts` 3, `test/outcome.test.ts` 4, `test/lock.test.ts` 2 and
    others); the test of `:766` compares it with `codeTestsWithoutSnapshot` (`test/coverage.ts:189`), which holds a test
    to the snapshot by its code alone (a code a `change` entry declares, or a shared code) and counts a test that takes
    the snapshot fewer than twice.
  - `test/structure.test.ts:387` `CASTS = { runtime: 11, test: 6 }`; the test casts are those `castsBelow(["test"])`
    counts.
  - The commands' test files: `test/cli/spawn.test.ts`, `test/cli/continue.test.ts`, `test/cli/group.test.ts`,
    `test/cli/picture.test.ts` and the other files of `test/cli/`, one per registry command or group (D-270 (2) (b)).

## Change

1. **Scan (b)3 by the command a test runs (N2).** `codeTestsWithoutSnapshot` holds to the snapshot the `CODE: …` tests
   that run a `change` command (through the plant's `limen` call), whatever their code, and no test that runs no
   command; a fixture test shows a unit test of a shared code uncounted and a change command's refusal test without
   two snapshots counted.
2. **Every declared code has its test (E8).** Each of the 34 codes gets a test named `CODE: …` that runs the command
   that refuses with it and, for a change command, compares the shared snapshot before and after; it sits in that
   command's file (D-270 (2) (d)). The three codes proved inside a table of spawn's refusals, a group's whole run and
   the group extensions test get tests of their own, and those three tests keep only their other checks.
3. **Every refusal test of a change command compares the snapshot (E9).** Each test of `WITHOUT_SNAPSHOT` that runs a
   change command takes the snapshot before and after; a unit test that runs no command leaves the list by Change 1,
   and its shared code is proved by a command's refusal test that compares the snapshot.
4. **The lists go.** `WITHOUT_CODE_TEST` and `WITHOUT_SNAPSHOT` and their comments go; the two tests assert that no
   code lacks its test and that no change command's refusal test lacks the snapshot.
5. **Test casts (E6).** Each cast `castsBelow(["test"])` counts becomes `satisfies` or a typed value; `CASTS.test` falls
   to the count left, with a reason for each site left, and `CASTS.runtime` stays.

## Out of scope

- Any change in `src/`, `hook/`, `bin/` or `seat/`: a code whose refusal the tests cannot reach is named in
  `outcome.md` and goes to the notes of R-082, not changed here.
- The success tests of the registry commands (R-247); the placement scans of the test files (done by R-083).

## Acceptance

- AC-1: `node --test test/registry.test.ts test/structure.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/group.test.ts test/cli/picture.test.ts` → exit 0.
- AC-3: `git grep -n -e 'WITHOUT_CODE_TEST' -e 'WITHOUT_SNAPSHOT' -- test` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings test` → exit 0.
- AC-6 (judgment): each new `CODE:` test runs the command that refuses and, for a change command, compares the
  snapshot; the fixture test of Change 1 fails against the old `codeTestsWithoutSnapshot` (the implementer's run in
  `outcome.md`); every split test checks one mechanism (T-29 (3)); `outcome.md` lists each code with its test's file.

## Migration

None: only tests change.

## Risk

- A code the tests cannot reach through its command (a refusal behind a check that a plant cannot fail) has no
  `CODE:` test; `outcome.md` names it, and the note goes to R-082, which asserts zero.
- About 34 command runs more lengthen the gate by a few minutes.

## Rollback

`git revert $(git log --format=%H --grep='^R-239:' adrian-rebuild --)`.

## Decisions

1. (2026-12-16, settled by `limen-rebuild-124` under D-183, as R-230 Decision 2) The new `CODE:` tests prove refusals
   the code gives at `240d0f48`, so they pass there: they are coverage (T-28 (1)), not proof of a changed mechanism.
   The main session's `fails-before.mjs` runs on the file of Change 1's fixture test, which fails at `240d0f48` only if
   the fixture's file is new or its scan is; `outcome.md` → `## Fails before` records the run and the implementer's
   run of the fixture against the old `test/coverage.ts`.
2. (2026-12-16, settled by the night run of D-274 under D-183 from T-28 (1) and T-38 (3), (4); the implementer's
   Deviation 3) Change 1's "whatever their code" reads as "whichever entry declares it": the scan holds to the snapshot
   the `CODE:` tests of the declared codes (an entry's refusal and usage codes and the shared ones, D-075) that run a
   change command, not the tests of codes no entry declares (39 at `88d88f0d`, transient and environment failures such
   as `MISSING_TOOL` and `CHECKOUT_BEHIND`). T-38 (4) asks the snapshot of "the refusal tests of T-28 (1)", whose codes
   are the declared ones, and an environment failure may write by design (T-38 (3)). What changes against the old scan
   is that the command a test runs decides, not the entry that declares its code (N2).
3. (2026-12-16, review round 1 note 1, to fix in round 2) The scan fails safe on a run it cannot see: a `CODE:` test of
   a declared code in which the scan reads no run of the plant's `limen` (a run through a method such as `f.start(…)` or
   a closure inside a called fixture, as `test/cli/group.test.ts`'s `BAD_EXTENSION:` test makes) is held to the
   snapshot by its code, as the old scan held it, when a `change` entry declares that code and it is no shared code
   (D-075); a unit test of a shared code stays held to nothing (N2). Following such calls instead is the implementer's
   choice if it is no larger. A fixture case in `test/registry.test.ts` shows a change command's refusal test run
   through a fixture's method, with fewer than two snapshots, named by the scan, and fails against the round-1 scan.
4. (2026-12-16, review round 1 note 2, to fix in round 2) The three reads of JSON that annotate `JSON.parse`'s result
   (`test/picture/picture-serve.test.ts` two, `test/structure.test.ts` one) read it through guards, as
   `test/bin/limen-group-fixture.test.ts` does (`jsonField`, `Array.isArray`), or through a validator of
   `src/boundary.ts`; no type annotation or cast rests on an `any` (T-27 (2)). `CASTS.test` stays 0.
5. (2026-12-16, review round 1 note 6, to fix in round 2) The opening comment of `test/cli/stop.test.ts` is reflowed so
   no line breaks short; its words stay, and the one opening line of T-29 (5) is R-248's.
