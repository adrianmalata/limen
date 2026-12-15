<!-- PL: Wynik R-086 (15.12, szkic implementera): budżety tokenów tekstu stałego z pomiaru po zmianie plus 10 %, liczone
jedną funkcją `overBudget` w `test/references.ts`, której używają trzy testy budżetów; tabele trzymają zmierzone
rozmiary pięciu ról, dwóch zadań badawczych i, nowo, stałej części pakietu członka grupy oraz każdej rundy. Szablon
workera stracił dwa zdania, które gwarantuje kod, a zdanie o findings nazywa sekcję `Prior findings` (Decyzja 4).
Nagłówek wake'a checków ma granicę `check-wake-runs` (5) z rejestru limitów. Testy padały przed zmianą, bramka
sesji głównej zielona (4280/4280), recenzja PASS w rundzie 1 z trzema uwagami. Stan: zamknięty 15.12. -->

# R-086 outcome

## What was done

1. **Tests first** (Change 1). They were written and run on the unchanged `src/` and `templates/` of `72b253ec` before
   any code changed (see Failing before the change).
   - `test/project/project-wake.test.ts`, four tests on the check wake's header:
     - "T-10: … the first check-wake-runs failed runs, then how many more there are and that the checks page lists
       them all": a record of `check-wake-runs` + 3 runs gives the commit part, the checks page, the jobs command of
       the first `check-wake-runs` runs in the record's order, `3 more failed runs: the checks page lists them all`,
       the job log's part and `open a fix ticket`;
     - one run past the bound gives `1 more failed run: the checks page lists them all`;
     - a record of exactly `check-wake-runs` runs names the command of each and has no such part.

     `checkRecordText` takes the record's `failed` count, and one `jobsCommand` serves the R-196 test and the new
     tests. The existing header tests stay.
   - The goldens `test/runtime/context-message/worker.md`, `worker-continuation.md` and `worker-picture.md` hold
     Change 2's text. No other golden holds the worker's preamble: `git grep` found these three alone.
   - `test/job/group-packet.test.ts`:
     - "T-09: the fixed part of a group member's packet and of each round's continuation is at most its budget",
       against `GROUP_SIZES`, which has an entry `contract` (a worker's packet) and one per round of
       `templates/group-member.md`;
     - "the group's budget table holds the contract and every round of templates/group-member.md, so a new round
       gets a budget" (keys equal `contract` then `roundNames()`);
     - "every member's place starts with the contract that memberContract gives, a blank line and the run's root"
       (Deviation 2).

     `groupFixedTexts` builds each measured text with the functions the packet and the continuation use:
     `memberContract()`; for a round, the contract, a blank line, `roundInstruction`, a blank line, in `final`
     `synthesisRule()` and a blank line, `RESULTS_HEADING`, then `roundEnd`, in `roundPrompt`'s order. It holds no run
     value: the run is a fixture with every round of the template, which numbers each instruction `n of 4`.
2. **`templates/worker.md`** (Change 2, Decision 4):
   - Line 9 now reads: "Before the first edit, read the ticket, the findings file that the task names under `Prior
     findings` when it names one, and the file that the task names, because they hold the asked outcome and where to
     start. Read the findings file with `git show main:<path>`, because your branch does not hold it. After ten reads
     …". The `<!-- judgment -->` mark stays.
   - Lines 14 (job shapes) and 17 (a missing spec path) are removed.
   - The section's source comment is Decision 4's: `<!-- source: AU-112, AU-125, AU-127, T-08, T-14, T-28, A-044,
     T-05, D-215, A-035, removed by R-086 (T-07) -->`.

   The notes that led to this change are R-182 OP 1 (lines 14 and 17) and R-183 OP 4 (line 9). "slice" stays in the
   seam line, and `templates/registers/glossary.md` defines it.
3. **Budgets** (Change 3, Decision 5 (2)). `test/references.ts` gains `overBudget(text, measured)`, the one place of
   the ≈token count (UTF-8 bytes / 4, rounded) and of the margin (`Math.ceil(measured × 11 / 10)`, integer arithmetic
   so that no float rounds a whole budget up). The three tables now hold the measured sizes (see Measurement):
   - `ROLE_SIZES` in `test/runtime/context-message.test.ts` (was `BUDGETS`);
   - `TASK_SIZES` in `test/research/engine-run.test.ts` (was `TASK_BUDGETS`);
   - `GROUP_SIZES` in `test/job/group-packet.test.ts` (new).

   Each comment says that its entries are the sizes R-086 measured at its tree, and that the budget is the size plus
   10 % rounded up. It also states T-09's rule: a text that would pass the budget enters only when another leaves, or
   with a raise recorded in `adrian-rebuild/plan.md` → `## Decisions`. "R-086 sets the final values" and "no
   headroom" are gone (`git grep` finds neither in `src test docs hook seat templates`).
4. **The check wake's bound** (Change 4, Decisions 2 and 5 (3)):
   - `src/limit-registry.ts` has the entry `check-wake-runs`: 5 `runs`, enforced at `src/project/project-wake.ts`
     `checkHeader`, source T-10, test "T-10: the check wake's header names the jobs commands of the first
     check-wake-runs failed runs".
   - `checkHeader` reads it with `limitValue`. It names the jobs commands of the record's first 5 runs, then, when the
     record holds more, `<k> more failed run(s): the checks page lists them all`, where `<k>` is `runs.length` − 5.
     The header's `<n> failed` still comes from `failed`.
   - `docs/setup.md`'s table is regenerated from `limitTable()`, which adds one row.
   - `docs/commands.md` → **Checks** says the header names the first 5 ids (`check-wake-runs`, linked to the
     registry) and the count part.
5. **Exports** (Decision 5 (1)):
   - `src/job/group-packet.ts` exports `memberContract()`, which `memberPlace` now uses for its first line;
   - `src/job/group-rounds.ts` exports `RESULTS_HEADING`, which `roundPrompt` pushes.

   The text of a packet or a continuation is unchanged: the group tests of AC-2 pass with their goldens untouched.

## Sizes

Every size is ≈tokens as the budget tests count them: `Math.round(UTF-8 bytes / 4)`, every module on, the bridge not
isolated. Each budget is ⌈size × 1.1⌉. The group entries are new, so they had no budget before.

| Text | Size at `72b253ec` | Budget at `72b253ec` | Size after Change 2 | Budget now |
| --- | ---: | ---: | ---: | ---: |
| coordinator | 7,659 | 8,156 | 7,659 | 8,425 |
| worker | 2,637 | 2,804 | 2,549 | 2,804 |
| reviewer | 2,201 | 2,202 | 2,201 | 2,422 |
| quality | 1,550 | 1,551 | 1,550 | 1,705 |
| team | 1,525 | 1,546 | 1,525 | 1,678 |
| researcher's task, fixed part | 302 | 302 | 302 | 333 |
| judge's task, fixed part | 551 | 551 | 551 | 607 |
| group `contract` (a worker's packet) | 212 | none | 212 | 234 |
| group `draft` | 291 | none | 291 | 321 |
| group `critique` | 340 | none | 340 | 374 |
| group `revise` | 300 | none | 300 | 330 |
| group `final` | 579 | none | 579 | 637 |

Change 2 moves only the worker: −88 ≈tokens. Every new budget is above the one it replaces, as T-09's 10 % over the
final measurement gives. The coordinator's rises most (+269), since its old budget was its size at R-182's commit and
the manual has shrunk since.

How each column was read:
- **Before, by the tests' own count.** A scratch copy of `72b253ec` (`git archive 72b253ec src templates test bin hook
  seat package.json | tar -x`) had every entry of `BUDGETS` and `TASK_BUDGETS` set to 0. Then `node --test
  --test-name-pattern='T-09: the' test/runtime/context-message.test.ts test/research/engine-run.test.ts` printed
  `7659`, `2637`, `2201`, `1550`, `1525 ≈tokens, over the budget of 0`, and `researcher: 302`, `judge: 551`.
- **After, by the same method.** A scratch copy of this working tree had every entry of `ROLE_SIZES`, `TASK_SIZES` and
  `GROUP_SIZES` set to 0, and the same command plus `test/job/group-packet.test.ts` printed:
  - `7659`, `2549`, `2201`, `1550`, `1525 ≈tokens, over the budget of 0, 0 measured + 10 %`;
  - `researcher: 302`, `judge: 551`;
  - `contract: 212`, `draft: 291`, `critique: 340`, `revise: 300`, `final: 579`.
- **The group entries at `72b253ec`.** No export existed there, so a scratch script built them the same way. It took
  the contract as `withoutComments(template)` before the first `## Round: ` (what the private `memberTemplate` does)
  and the heading line as the literal `roundPrompt` pushed. The script gave the same twelve sizes on both trees, three
  runs with one checksum, and equals the tests' count on every entry they share.

## Proof

Run from the repository root at this tree (D-161 (a): scope tests only; the main session runs the gate):

- AC-1: `node --test test/runtime/context-message.test.ts` → exit 0; tests 54, pass 54, fail 0.
- AC-2: `node --test test/job/group-packet.test.ts test/job/group-rounds.test.ts test/research/engine-run.test.ts` →
  exit 0; tests 41, pass 41, fail 0.
- AC-3: `node --test test/project/project-wake.test.ts test/limit-registry.test.ts test/templates.test.ts
  test/structure.test.ts` → exit 0; tests 183, pass 183, fail 0.
- AC-4: `git grep -n -e 'Match the shape of the task' -e 'A spec path in the task that does not exist' -e 'the
  findings file if there is one' -- templates test/runtime/context-message` → exit 1, no output.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src/project/project-wake.ts src/limit-registry.ts src/job/group-packet.ts
  src/job/group-rounds.ts test/references.ts test/runtime/context-message.test.ts test/research/engine-run.test.ts
  test/job/group-packet.test.ts test/project/project-wake.test.ts` → exit 0, "Checked 9 files".
- Other tests the change reaches (the continuation goldens, the references, the groups scenario, the help and the
  registry): `node --test --test-concurrency=4 test/references.test.ts test/help.test.ts test/s8-groups.test.ts
  test/cli/continue.test.ts test/registry.test.ts` → exit 0; tests 132, pass 132, fail 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, "Checked 46 files".

## Failing before the change

All of these ran on the working tree whose `src/` and `templates/` were still `72b253ec`'s, with the new tests and
goldens in place:

1. `node --test test/project/project-wake.test.ts` → exit 1; tests 53, pass 51, fail 2: the "T-10: …" test and the
   "exactly check-wake-runs" test, each with
   `TypeError [Error]: Cannot read properties of undefined (reading 'value')`, because `limitValue("check-wake-runs")`
   names no limit at `72b253ec`. The singular-run test was added later and fails there the same way. The
   "exactly" test fails at `72b253ec` only through the missing limit: a record of 5 runs already had no count part.
2. `node --test test/runtime/context-message.test.ts` → exit 1; tests 54, pass 52, fail 2:
   - "A-051: the context message of the worker for a project as limen init leaves it is its reference file,
     worker.md";
   - "A-051: the worker's context message with the picture module on is its reference file, worker-picture.md".

   The diff:
   ```
   +   '- Before the first edit, read the ticket, the findings file if there is one, and the file that the task names, …
   -   '- Before the first edit, read the ticket, the findings file that the task names under `Prior findings` when it …
   +   "- Match the shape of the task, because each shape ends at a different point: a slice wants a first edit …
   ```
3. `node --test --test-name-pattern="continuation after a styleguide change" test/cli/continue.test.ts` → exit 1;
   tests 4, pass 3, fail 1: "A-051: a worker's continuation after a styleguide change opens its first model call with
   the worker's message, then the task and one notice, worker-continuation.md".
4. `node --test test/job/group-packet.test.ts` → exit 1; the file does not load:
   `SyntaxError: The requested module '../../src/job/group-rounds.ts' does not provide an export named
   'RESULTS_HEADING'`. `memberContract` is missing at `72b253ec` too. The group's budget cannot fail otherwise there:
   the group template's texts do not change, and no budget bounded them.

## Deviations from the ticket

1. Change 2's "names R-182, R-183 and R-086" is replaced by Decision 4's comment, which the implementer's `BLOCKED`
   reply asked for. R-182 and R-183 are named here as the notes' origin.
2. One test more than Change 1 lists: "every member's place starts with the contract that memberContract gives, a blank
   line and the run's root". It ties the measured contract to the packet, so the group entries keep counting the text
   a member gets (AC-7) if `memberPlace` ever stops using `memberContract`.
3. The tables are renamed to what they hold (`BUDGETS` → `ROLE_SIZES`, `TASK_BUDGETS` → `TASK_SIZES`), since they hold
   sizes and not budgets (Decision 5 (2)). Each comment says its entries are the measured sizes, and it does not
   repeat the numbers, so each size exists once (T-25).
4. In `test/project/project-wake.test.ts`, the R-196 test's local `jobs` lambda became the file's `jobsCommand`, which
   the new tests share, and `checkRecordText` gained a `failed` parameter (default 2, so the existing tests are
   unchanged).

## Unmeasured

- Removing the worker's two sentences and renaming its findings line may change how a worker opens a task: unmeasured
  (`plan.md` → `## Measurement`: M-05; seat step 9.1).
- How often a real check record exceeds 5 failed runs: no metric of `## Measurement` counts it; unmeasured, no M-NN.

## Open points

1. `test/s8-groups.test.ts:393` still holds the literal "Team results (read them; check claims against the code):" and
   does not use `RESULTS_HEADING`. As an independent check of the text it stays, and it is outside this ticket's files.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-086.fails`
(2026-12-15) → exit 0: "test/job/group-packet.test.ts, test/project/project-wake.test.ts,
test/research/engine-run.test.ts, test/runtime/context-message.test.ts fail at HEAD (exit 1)"; at `72b253ec` 136
tests, 130 pass, 6 fail: `test/job/group-packet.test.ts` on its import (`RESULTS_HEADING`, `memberContract`), the
three header tests of `check-wake-runs`, and A-051's `worker.md` and `worker-picture.md`. Its gate, `node
adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-086.gate` → exit 0 (4280/4280, tools 872/872).

## Review

Round 1: PASS with three notes (`review.md`): note 1, the singular `1 more failed run` in `docs/commands.md` →
**Checks**, fixed by the main session (D-053 (2)); notes 2 and 3 unchanged, with their reasons.

## Measurement

measured (`plan.md` → `## Measurement`: M-13): every budget is the size measured at this ticket's tree plus 10 %,
rounded up (`## Sizes`). The worker's two removed sentences and its findings line:
unmeasured (M-05, seat step 9.1). Whether Claude Code reads `AGENTS.md` a second time under the bridge (Decision 1):
unmeasured (M-02, seat step 9.1).
