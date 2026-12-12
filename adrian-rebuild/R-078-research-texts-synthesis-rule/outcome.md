<!-- PL: Wynik R-078 (12.12; bramka sesji głównej zielona, recenzja PASS w rundzie 1): nowy plik reguły syntezy
`templates/synthesis.md`, który runner dokleja do zadania sędziego po preambule, oraz teksty sędziego, badacza
i instrukcji modułu badań z arkusza Q-173 słowo w słowo. Parser syntezy eksportuje `RESOLVED_FORM` i `OPEN_FORM`, a test
szablonów sprawdza, że reguła je pokazuje; cztery goldeny badań usunięte, a budżet T-09 przeszedł na stałą część zadania
badawczego (badacz 302, sędzia 551 ≈tokenów). Bramka, `fails-before.mjs` i recenzja przeszły; dwa otwarte punkty
(komentarz `synthesisRule()` dla R-077 i luka sprawdzenia T-10). -->

# R-078 outcome

## What was done

1. **The package texts** (Change 1–4), each copied from the ticket's fenced block, with the block's three-space
   indent removed and one newline at the end:
   - `templates/synthesis.md` (new): the source comment `T-35, A-113, D-262` and the one paragraph of the rule. It has
     no heading.
   - `templates/judge.md`, `templates/researcher.md` and `templates/modules/research/manual.md`: the new texts. The
     `removed by R-078 (…)` markers go with the old texts.
2. **The parser** (`src/job/synthesis.ts`): it exports `RESOLVED_FORM` (`<ID>: resolved: <evidence>`) and `OPEN_FORM`
   (`<ID>: open: <A> / <B>`). Both are built from `DIVERGENCE_WORDS`, and the open form also from `SEPARATOR`, which
   now stands above them. `FORMS` is built from the two constants and keeps its exact text, so every reason reads as
   before. The header comment says why each form is a constant (D-262 (7)).
3. **The reader** (`src/runtime/context-message.ts`): `SYNTHESIS_RULE` (`"templates/synthesis.md"`) and
   `synthesisRule()`, which is `packageText(SYNTHESIS_RULE).trim()`, stand beside `packageSource` and `packageText`.
   `bodyParts` is unchanged, so no context message holds the rule. The header comment and the doc comments name the
   judge's task as the rule's one reader at this commit. R-077 adds the group's final round.
4. **The runner** (`src/research/engine-run.ts`):
   - `Launch` is the role and `TaskParts` (`rule`, `inputs`). `launchOf` gives a researcher `rule: ""` and the judge
     `synthesisRule()`.
   - `jobFolder` joins the task with a blank line between parts: the preamble, the rule when it is not empty, the
     question, and the inputs when they are not empty.
   - So the judge's task is its preamble, the rule, the question and the reports part, and a researcher's task is still
     its preamble and the question.
   - The header comment and `jobFolder`'s doc comment say so.
5. **The goldens** (Change 8): `git rm` of `test/runtime/context-message/judge.md`, `researcher.md`,
   `judge-continuation.md` and `researcher-continuation.md`. `ROLES` and `BUDGETS` of
   `test/runtime/context-message.test.ts` no longer list `judge` and `researcher`. The comments on both say that a
   research run gets no context message, so these two roles are bounded by their task's fixed part (D-262 (4)).
6. **Tools** (Change 10):
   - `adrian-rebuild/tools/role-context.mjs`: `NOT_ROLES` gains `synthesis`. Biome puts the longer set one name per
     line.
   - `adrian-rebuild/tools/test-context-size.mjs`: `ROWS` gives `null` as the reference of judge and researcher. The
     size test compares only the rows with a reference (`REFERENCED`: coordinator, quality, reviewer, team, worker).
     The row-list test and the cue test still use every row, judge and researcher included.
   - Both files' `PL:` summaries follow the change.
7. **Docs** (Change 11, Decision 8):
   - `docs/seat/README.md`, bullet "A run.": the task is "the role's preamble, for the judge then the synthesis rule
     (`templates/synthesis.md`), and the question, nothing else", then the judge's reports part as before.
   - `docs/jobs.md` line 25, last sentence: the research roles take no task words, since the research runner alone
     starts them, and `limen spawn researcher` and `limen spawn judge` exit 2 with `ROLE_BY_RUNNER`. It links to
     [Start and continue jobs](commands.md#start-and-continue-jobs), where `docs/commands.md` line 169 stands. A
     group's member and the rest of the sentence are unchanged.

### Tests (Change 9)

- `test/templates.test.ts`: "T-35: the synthesis rule shows the divergence lines in the forms the synthesis parser
  reads" checks that `templates/synthesis.md` holds `` `${RESOLVED_FORM}` `` and `` `${OPEN_FORM}` ``. The comment
  above it names A-031's pattern (R-064 Decision 11), per Decision 7. The file's header comment names the rule.
- `test/runtime/context-message.test.ts`: "D-262: with every module on no role's context message holds a line of the
  synthesis rule". It also asserts that the rule has a non-empty line, so the test cannot pass on an empty rule.
- `test/research/engine-run.test.ts`:
  - The judge's two task tests (the task test and the A-008 fence test) expect `judgeFixedPart()`, which is the
    preamble, a blank line and `synthesisRule()`, before the question. The task test's name now says "the synthesis
    rule".
  - The researcher's task test (line 123) is unchanged. It pins the exact task, so the rule reaches no researcher.
  - The new test "T-09: the fixed part of each research task is at most its budget" counts ≈tokens as UTF-8 bytes / 4,
    rounded. Its budgets, `TASK_BUDGETS`, equal the sizes at R-078 with no headroom, and its comment says that R-086
    sets the final values (M-13).
  - The helpers `preambleOf` and `judgeFixedPart` build these texts as the runner does. The file's header comment
    names the budget test.

### Values asked for

| Value | Before (HEAD `6844313e`) | After |
| --- | --- | --- |
| Researcher task's fixed part (preamble) | — | 1,209 B, **302** ≈tokens = budget |
| Judge task's fixed part (preamble + blank line + rule) | — | 2,205 B, **551** ≈tokens = budget (preamble 305, rule 246) |
| Coordinator's context message, every module on | 7,794 | **7,790** ≈tokens (budget 8,156) |
| Team's context message, every module on | 1,540 | **1,540** ≈tokens (budget 1,546) |

The coordinator's message is 4 ≈tokens smaller because the new research manual is 881 B without comments, against
897 B before. I measured the coordinator and team values the way the T-09 budget test counts them: a project as
`limen init` leaves it, published, with every module on. For the before column I ran the same script on
`git archive HEAD`, in a temporary folder.

## Proof

All commands ran from the repository root on the working tree. D-161 (a): the full gate and AC-7 (`npm run check`)
are the main session's. AC-1's four files pass in the first three runs below: 34 + 24 + 54 = 112 tests.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/templates.test.ts test/job/synthesis.test.ts` | 0 | 34 tests, 34 pass |
| `node --test test/research/engine-run.test.ts` | 0 | 24 tests, 24 pass |
| `node --test test/runtime/context-message.test.ts` | 0 | 54 tests, 54 pass |
| `node --test adrian-rebuild/tools/test-context-size.mjs` (AC-2) | 0 | 6 tests, 6 pass, 0 skipped |
| `npx tsc --noEmit` (AC-3) | 0 | no output |
| `npx biome check --error-on-warnings src test` (AC-4) | 0 | 428 files, no fixes |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |
| `git grep -n "removed by R-078" -- templates` (AC-5) | 1 | no line |
| `git ls-files --error-unmatch` of the four goldens (AC-6) | 1 | none tracked |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `node --test test/rewrite-references.ts`, then `git status --short test/` | 0 | 114 tests, 114 pass; no reference or continuation golden changed and none was added |
| `node --test test/structure.test.ts test/registry.test.ts test/limit-registry.test.ts` (the tree's scans) | 0 | 138 tests, 138 pass |

### The tests that failed before the change

The tests were written first and run before any code or text change:

```
$ node --test test/templates.test.ts test/runtime/context-message.test.ts test/research/engine-run.test.ts
SyntaxError: The requested module '../../src/runtime/context-message.ts' does not provide an export named 'synthesisRule'
✖ test/research/engine-run.test.ts
SyntaxError: The requested module '../../src/runtime/context-message.ts' does not provide an export named 'synthesisRule'
✖ test/runtime/context-message.test.ts
SyntaxError: The requested module '../src/job/synthesis.ts' does not provide an export named 'OPEN_FORM'
✖ test/templates.test.ts
ℹ tests 3
ℹ pass 0
ℹ fail 3
exit 1
```

All three files fail at their imports. The exports `OPEN_FORM`, `RESOLVED_FORM` and `synthesisRule` are new in this
change, and `templates/synthesis.md`, which the T-35 test reads, does not exist at HEAD.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-078.fails`
(2026-12-12) → exit 0: the three changed test files at `HEAD` `6844313e` (`test/research/engine-run.test.ts`,
`test/runtime/context-message.test.ts`, `test/templates.test.ts`) → 3 files, 0 pass, 3 fail, each at its import of an
export this change adds (`synthesisRule`, `OPEN_FORM`), as under "The tests that failed before the change". The main
session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-078.gate` → exit 0:
`npm run check` 4,161 tests, 4,161 pass, then the tools' tests 869, 869 pass.

## Deviations from the ticket

None in substance. Two choices of form:

1. The judge's rule reaches `jobFolder` as a field of the launch (`TaskParts.rule`), set in `launchOf`, the one place
   that already tells the judge from a researcher. `jobFolder` does not test the role a second time.
2. The two `engine-run` helpers (`preambleOf`, `judgeFixedPart`) are shared by the judge's task tests and the budget
   test, so "built as the runner builds it" is the same text that the task tests compare with the runner's real task.

## Unmeasured

- Whether a real judge writes the rule's forms, and whether a real researcher cites in the exact form, is model
  behaviour. The fake engine cannot show it: `unmeasured`, M-11, observed by the first question of seat step 8.2
  (the ticket's Risk).
- The two task budgets are the sizes at R-078, not a measurement: `unmeasured`, M-13 (R-086 sets the final values).

## Open points

1. `synthesisRule()`'s doc comment (`src/runtime/context-message.ts`) names the judge's task as its one reader; R-077,
   which appends the rule to a group's final round, adds that reader to the comment (its Change 4).
2. Review round 1, note 2: "7 to 40 lower-case hexadecimal digits" (`templates/modules/research/manual.md`) is a
   bound that code enforces (`REPOSITORY_AT`, `src/research/sources.ts`) but that carries no T-10 mark, and T-10's
   scan (`test/templates.test.ts`, `UNIT_WORD`) misses it because "digits" is no unit it reads. No ticket rewrites
   T-10's scan; R-086 (budgets and the texts' final values, M-13) is the nearest, D-092.
