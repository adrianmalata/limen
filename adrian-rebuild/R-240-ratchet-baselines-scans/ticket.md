<!-- PL: Ticket R-240 (etap 9, pierwsza z siedemnastu części R-082 według D-269): każdy licznik naruszeń w
`test/structure.test.ts` porównuje się z równością do liczby z dnia tego commitu, więc żadna część nie doda miejsca, a
każda obniża liczby tych, które usuwa. Dochodzą dwa skany: komentarze `biome-ignore` z powodem i bez słów długu (lista
siedmiu długów) oraz skan `catch` i handlerów odrzucenia, które mogą się skończyć bez rzucenia błędu, poza `bestEffort`
i jawnym sprawdzeniem braku (D-269 (2)), z licznikiem na plik. `appendFile` staje się zapisem skanu zapisów, a miejsca,
które zostają, mają powód. Stan: napisany 15.12 przy `c0f92729`, zrobiony tego samego dnia
w dwóch rundach. -->

# R-240 The ratchets count today's sites, and two scans join them: `biome-ignore` debt and catches that end without a throw
Vision: V-1

## Problem

- T-01 (`taste.md`), Rule: "An error on the main path always propagates … A side channel may keep the work going only
  through one best-effort function … An expected absence (`ENOENT`, a dead process) is an explicit condition, never a
  catch-all." Its entry of 2026-12-14 (D-269 (2)): "the Check's `catch` scan takes T-25's form. It counts every catch
  clause and every rejection handler that can end without a throw, outside `bestEffort` and outside an explicit
  absence check, and brings that count to zero; a catch that rethrows or wraps the error stays where it is."
- T-27 (1): "A `biome-ignore` only with the reason why the rule is wrong at that place …; the scan rejects a missing
  reason and debt words (its own list: pending, TODO, split, and the postponement words of T-17). A ratchet …; a stage
  6 condition: zero debt suppressions". T-17's postponement words are `check.mjs`'s `FILLER`: backlog, deferred, later,
  tbd. T-25 (1): one module writes files (A-022).
- D-269, quoted from `plan.md`: (1) "R-240 (S) first; then the inventory's R-225–R-239 (M) …, each also on R-240; …
  R-240 is new and takes the value-handler scan from R-236"; (3) "**R-240** (S, `test/structure.test.ts`): every
  ratchet's baseline falls to its count at R-240's commit, so no part can add a site …; a `biome-ignore` scan: a reason
  is present, no debt word (pending, TODO, split and T-17's postponement words), and the debt suppressions stay at
  most a baseline (7 at `601ca06d`); and (2)'s scan, a ratchet whose failure lists the sites by file. Each part lowers
  the baselines of the sites it removes; R-082 asserts zero, or an exception list with a reason per entry where T-27
  allows one"; (5) "The inventory's technical choices §4 1–9 stand as recommended, 5 in R-240 in (2)'s form".
- `evidence/inventories/R-082.md` §4 item 5: "an AST scan beside `castsIn` … that finds `.catch(h)` and `.then(_, h)`
  whose handler takes no parameter or never reads it"; item 9: "`test/structure.test.ts` (it runs in `npm run check`;
  every other scan lives there)". §1.1: "every baseline is above today's count …, so a ticket may add sites without
  failing a ratchet until R-082's end state."
- The note of `## Tickets` (R-244 `review.md` → Round 1, note 1; D-092; T-25): "the write scan of
  `test/structure.test.ts` (`WRITE_PRIMITIVES`) has no `appendFile`, so the appends of two job logs
  (`src/job/record.ts`, `src/integrations/herdr.ts`) and of R-244's test-mode sign (`src/lock.ts`,
  `LIMEN_LOCK_WAITERS`) pass it by its gap, not by an exception. R-240 … decides whether an append counts and lists
  those that stay with a reason."
- At `c0f92729`, `test/structure.test.ts`:
  - Five ratchets assert `count <= baseline`: `SWALLOWED` (`:217`, `"catch {"` 67 and `".catch(() => {})"` 15, over
    `src/` and `hook/`; 44 and 13 at HEAD by `git grep -o -F`), `UNTYPED_THROWS` (`:231`, 82; 58 at HEAD),
    `JSON_PARSE` (`:274`, 32; 23 at HEAD), `CASTS.runtime` and `CASTS.test` (`:401`, 50 and 7; counted by `castsBelow`).
    The list ratchets (`OUTSIDE_RUNNER`, `ERRNO_TYPED`, `MANY_IDENTIFIERS`, and `WITHOUT_CODE_TEST`, `WITHOUT_SNAPSHOT`
    and `WITHOUT_SUCCESS_TEST` of `test/registry.test.ts`) already compare both ways.
  - No scan reads a `biome-ignore`: the comment scan skips them (`SUPPRESSION`, `:2614`, "whose reason T-27 (1)'s scan
    reads"). Eight stand in code: seven say "split pending" or "same split" (`hook/wake.ts:198`,
    `src/picture/frontmatter.ts:36`, `:132`, `:325`, `src/runtime/recovery.ts:10`, `src/runtime/wrapper.ts:120`,
    `:121`), one gives a reason (`src/picture/markdown.ts:257`).
  - The write scan (`WRITE_PRIMITIVES`, `:457`) holds no `appendFile`; `WRITE_EXCEPTIONS` (`:494`) is empty, its type's
    `ticket` field "the ticket that removes them". Fourteen calls of `appendFile` or `appendFileSync` stand in `src/`,
    `hook/` and `seat/`: the job log's (`hook/steering.ts:397`, `src/integrations/herdr.ts:243`, `:677`,
    `src/job/record.ts:1744`, `src/research/engine-run.ts:549`, `src/runtime/wrapper.ts:367`, `:641`, `:650`, `:657`,
    `:661`), `hook/wake.ts:384`, the wake claim's attempts (`src/job/wake-delivery.ts:235`, "Append atomically:
    competing subscribers must not overwrite each other's failure"), the lock's test-mode sign (`src/lock.ts:319`), and
    the project's `.gitignore` (`src/project/setup.ts:198`, `ensureIgnored`).
  - `hasCode` and `codeOf` read a system error's code (`src/system-error.ts:11`, `:19`); `src/side.ts` does not exist
    (R-235 makes `bestEffort`, inventory §4 item 4).

## Change

1. The four count ratchets that stay (`UNTYPED_THROWS`, `JSON_PARSE`, `CASTS.runtime`, `CASTS.test`) take as baseline
   their count at this commit and assert that the count equals it. A failure names the count and the baseline and what
   to do: lower the baseline in the commit that removed sites, or remove the site added. Each comment says what the
   baseline is and that the parts of R-082 lower it to zero; the arithmetic of earlier tickets goes.
2. A scan of handlers that can end without a throw (Decision 1) over the files git knows below `src/`, `hook/`, `bin/`
   and `seat/` replaces `SWALLOWED` and its test. Its baseline is a map from each file with such handlers to their
   count at this commit, compared both ways, so a failure names each file whose count differs, with its count; R-082
   empties it. A test of the scan on fixture code covers each form Decision 1 names, counted and not counted.
3. A scan of `biome-ignore` comments in the files git knows below `src/`, `hook/`, `bin/`, `seat/` and `test/`, read as
   comments (a fixture's string holds none): each gives its rule and a reason after `: `; a reason that holds a debt
   word (`pending`, `TODO`, `split`, `backlog`, `deferred`, `later`, `tbd`, as whole words in any case) makes a debt
   suppression; the debt suppressions are exactly the list `DEBT_SUPPRESSIONS` (`<path>: <rule>`, once per comment),
   compared both ways, which R-082 empties (T-27 (1)'s stage-6 condition). A test of the scan on fixture code covers a
   missing reason, a debt word and a reason. `SUPPRESSION`'s comment names the new scan.
4. Appends (Decision 2): `appendFile` and `appendFileSync` join `WRITE_PRIMITIVES`; the fourteen sites stay on
   `WRITE_EXCEPTIONS`, each with why it appends; the type's `ticket` field gives way to `why`, which names the ticket
   that removes a site or the reason a site stays. The test that every listed primitive keeps a call reads `why`.
5. `test/structure.test.ts` is the only file of the repository's code this ticket changes; the doc comments of its
   ratchets name R-082 as the ticket that ends them.

## Out of scope

- Removing any site, suppression or append (R-225–R-239, R-082); `bestEffort` itself (R-235).
- The list ratchets of `test/registry.test.ts`, which already compare both ways.

## Acceptance

- AC-1: `node --test test/structure.test.ts` → exit 0.
- AC-2: `git grep -n -E 'assert\.ok\([a-zA-Z.]+ <= ' -- test/structure.test.ts` → exit 1.
- AC-3: `git grep -n -e 'SWALLOWED' -- test/structure.test.ts` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings test/structure.test.ts` → exit 0.
- AC-6 (judgment): no mechanism of Limen changes, so no test fails at HEAD and the main session runs no
  `fails-before.mjs` (protocol step 4 asks it for a change of mechanism); instead `outcome.md` lists one mutation run
  per scan, as R-114 and R-242 did: a site planted in the working tree (a `throw new Error(`, a `JSON.parse`, a cast,
  a swallowing catch, a `.catch(() => {})`, a `.then(f, () => undefined)`, a `biome-ignore` without a reason, one with
  a debt word, an `appendFile`), `node --test --test-name-pattern=<the scan's name> test/structure.test.ts` failing
  and naming the site's file, then the site taken out and the same run passing; and one run with a site removed (a
  baseline above the count) failing for the baseline. The fixture tests of Change 2 and 3 cover every form of
  Decision 1 and Change 3, and the baselines equal the counts at this commit.

## Migration

None: one test file.

## Risk

- A scan that counts a form wrongly makes a later part fight it: the fixture tests and Decision 1's forms keep the
  definition in one place, and a part that finds a form the definition misreads changes the scan with its fixture.
- Equality makes every part touch `test/structure.test.ts`: the parts edit different baselines and files of the map.

## Rollback

`git revert $(git log --format=%H --grep='^R-240:' adrian-rebuild --)`.

## Decisions

1. 2026-12-15 (settled by `limen-rebuild-120` under D-183 and D-269 (2), (3), (5)): the handlers the scan counts.
   - A handler is a catch clause, or a rejection handler: the argument of `.catch(h)` or the second argument of
     `.then(f, h)`. Inventory §4 item 5's value handlers (`.catch(h)` and `.then(_, h)` whose handler takes no
     parameter or never reads it) are among them (D-269 (5)).
   - A handler is not counted when it ends in a throw: every way out of its block other than a `throw` is reached only
     when an absence check of the caught error holds. A way out is the block's end, a `return`, or a `break` or
     `continue` that leaves it; a nested function's body is no way out. The forms: the last statement is a `throw`; an
     `if` and `else` whose branches each end in a throw; `if (<absence check>) { … return/continue … }` before a final
     `throw`; and `if (!<absence check>) { throw … }` as the last statement.
   - An absence check tests the caught error's code for an expected absence, the conditions T-01 names: `hasCode(<the
     caught error>, c)`, or `codeOf(<it>) === c`, or `<it>.code === c`, with `c` one of `"ENOENT"` and `"ENOTDIR"`
     (a missing path) and `"ESRCH"` (a dead process), alone or joined by `||`. Another code (`EEXIST`, `EACCES`, …)
     is no absence: a handler that ends without a throw on it counts, and a part that keeps one lists it with its
     reason under R-082's exception list (D-269 (3)).
   - A rejection handler that is no inline function (a name, `failLog`) counts, since the call site decides the
     swallow; an arrow with an expression body counts unless the expression is a call that throws by its name, which
     the scan cannot see, so it counts.
   - A handler inside the body of a function named `bestEffort` of `src/side.ts` is not counted (T-01's one
     best-effort function, which R-235 makes).
   - A form the scan cannot read counts: a counted site is one a part looks at, a missed one is lost (V-3).
   Basis: D-269 (2), whose figures are "217 of 329 blocks throw or test an absence" in the six lines after a `catch`;
   T-01's "explicit condition"; the existing AST scans (`castsIn`, `writeSites`). Rejected: a scan of literals, which
   misses a handler with a parameter that returns a default (N15's `knobReading`, D-269 (2) (b)).
2. 2026-12-15 (settled under D-183 and T-25 (1), from the note of R-244's review): an append counts as a write, so a
   new `appendFile` meets the scan as every other write does. The fourteen sites at this commit stay, each with its
   why, since an append is the one write that keeps another process's line, which a whole-file rename would lose:
   the job log's appends (lines that the wrapper, the hooks and Herdr's close write at once, read line by line); the
   wake claim's attempts (its comment's reason); the lock's waiter sign (test mode only, one line per wait,
   D-029); `hook/wake.ts:384`'s note in the project's `.limen/log`, a log as the job's; and `ensureIgnored`'s line in the project's own `.gitignore`,
   a file of the owner's that Limen extends in place and never replaces. A site whose code shows no such reason is
   not listed: the implementer returns `BLOCKED` with it. Rejected: (a) appends left out of the scan, which lets a new
   in-place write of a file pass by its primitive's name; (b) one append function in `src/atomic-write.ts`, a code
   change in eight modules that R-234–R-236 rewrite.
3. 2026-12-15 (the implementer's `BLOCKED` on Decision 1; settled by `limen-rebuild-120` under D-183 and D-186, not
   asked, since the sources settle it): **(a)** `missingPath(<the caught error>)` of `src/system-error.ts` is an absence
   check, alone or joined by `||` with the others of Decision 1. Its body is `hasCode(error, "ENOENT") ||
   hasCode(error, "ENOTDIR")`, two codes Decision 1 lists, and its doc names it "the one rule of a missing path (T-25
   (2)) …, so an expected absence is one explicit condition (T-01)"; the R-082 inventory's E2 names "an explicit
   `ENOENT` (`missingPath`/`hasCode`) condition". The implementer's prototype counts 363 handlers in 96 files by the
   letter of Decision 1 and 325 in 87 with `missingPath`; the 38 between are Decision 1's own forms with that helper
   (`src/project/published-copy.ts:197`, `src/research/engine-run.ts:277`). Rejected: (b) the letter, which makes R-082's
   parts copy the one rule into each handler (T-25 (1)) or list 38 handlers that meet T-01; (c) a check that the name
   is imported from `src/system-error.ts`, code for a local namesake that does not exist.
4. 2026-12-15 (the implementer's Deviation 2, settled by `limen-rebuild-120` under D-183): AC-6's "naming the site's
   file" holds for the scans that read sites by file (the handler scan, the suppression scan and the write scan); the
   four count ratchets of Change 1 count a total over their folders, so their failure names the count, the baseline
   and what to do, as Change 1 says. D-269 (3) asks the failure to list the sites by file only of (2)'s scan.
5. 2026-12-15 (round 1 of the review, notes 1 and 2; `review.md` → Round 1): the findings to fix in round 2. (1) The
   handler ratchet's failure lists, for each file whose count differs from its baseline, the count, the baseline and
   the line of each handler the scan counts there (`<path>:<line>`), as D-269 (3)'s "lists the sites by file" says;
   a file whose count fell may give its lines too. (2) T-29 (3): the fixture test "the handler scan does not count …"
   becomes two tests, the forms that end in a throw or under an absence check, and the `bestEffort` exclusion of
   `src/side.ts`; the suppression ratchet's test becomes two, the suppressions with no rule or reason, and the debt
   suppressions against `DEBT_SUPPRESSIONS`. Names, baselines and counts stay as round 1 left them.
