<!-- PL: Wynik R-254 (17.12, przy a1d69592, szkic implementera): parser front matter Picture
(`src/picture/frontmatter.ts`) jest podzielony na nazwane kroki bez żadnego `biome-ignore`, a jedyne rzutowanie
(`Object.create(null) as LineMap`) zastąpiła funkcja `emptyLineMap`, której typ zwracany niesie typ. 25 nowych testów
charakteryzujących przechodzi przed podziałem i po nim bez zmian; zapadki R-240 spadły do zera (rzutowania 1 → 0,
długi tłumienia 3 → 0), a skan nazwisk czyta też `biome.jsonc`. Z `biome.jsonc` zniknął wpis `overrides` i komentarze
z nazwiskiem i usuniętą komendą; zdanie o `biome-ignore` w `CONTRIBUTING.md` mówi to samo co `biome.jsonc`. Stan:
zamknięty; bramka zielona, recenzja PASS w rundzie 1. -->

# R-254 outcome

## What was done

1. **Characterization first** (Change 1, `test/picture/frontmatter.test.ts`). 25 new tests, written and run against
   the parser at `a1d69592` before any change to `src/`, pin every branch of the three functions: the fences (no
   opening fence, an unclosed one, whitespace after a fence, a lone CR, the body after the first closing fence, BOM
   and CRLF); the top-level lines (comment and blank lines, a tab, an indentation, a line that is no `key: value`, a
   repeated key with a good and a bad value, a value that does not parse, an inline list's lines); blocks (an empty
   block is null, where a block ends, items at column 0, a repeated key's block still checked); the line map's null
   prototype with `__proto__`, `constructor` and absent names; block lists of maps (the keys' column, a repeated key,
   a bad value, a line with no key, a deeper line, a nested item, a bad first value, a scalar or empty item that
   closes a map item, a tab, a nested map, an item at another indentation, scalar items); the scalars (typed, quoted,
   each error); the inline lists (typed and quoted items, blanks, a trailing comment, and each error). Each error is
   compared whole, line and message. The two tests that were there stay as they were.
2. **The split** (Change 2, `src/picture/frontmatter.ts`). No `biome-ignore` is left. `parseFrontmatter` checks the
   fences and loops over `parseField`, which reads one top-level line through `topLevelKey`, takes its block through
   `blockBelow` and `parseBlock`, or its scalar, and keeps it with `keepField`. `parseBlock` loops over
   `parseBlockLine`, which hands an item to `parseListItem`, a key of the open map item to `setEntry`, and any other
   line to `misplacedReason`; each step returns the map item open after the line, so no state is shared. The
   inline list is `parseInlineList` → `readInlineItems` → `readInlineItem`, with `skipBlanks`. The line offset is
   `fileLine` (index + 2). The cast `Object.create(null) as LineMap` is now `emptyLineMap(): LineMap`, the pattern of
   `emptyMeta` in `src/picture/picture-model.ts`: no prototype, so prototype keys stay ordinary data. `fail` still
   gives `lines: {}`, as before.
3. **The ratchets** (Change 3, `test/structure.test.ts`). `CASTS = { runtime: 0, test: 0 }` and
   `DEBT_SUPPRESSIONS = []`, each comment saying R-254 removed the last sites and R-082 turns them into zero
   assertions. No other baseline changed.
4. **The lint configuration** (Change 4, `biome.jsonc`). The `overrides` entry and its comment are gone. The
   complexity limit's comment is the reader's reason ("A function the reader cannot hold at once. Split it into named
   steps.") and T-27 (1)'s rule ("A function over a limit carries a `biome-ignore` only where the rule is wrong at
   that place, with that reason."); the line limit's is one screen ("A function longer than one screen, 70 lines with
   blank lines not counted, makes the reader scroll to follow it."). The names scan reads `biome.jsonc` too: a list
   `NAMED_FILES = ["biome.jsonc"]` and a helper `rootSources`, since `knownSources` reads only folders; the test is
   now "T-21: no person's name in src/, hook/, seat/, bin/, templates/ and biome.jsonc, except the listed ones".
5. **`CONTRIBUTING.md`** (Change 5) → Formatter and linter: the sentence on the override is gone, and "a function over
   a limit carries a `biome-ignore` only where the rule is wrong at that place, with that reason" uses the words of
   `biome.jsonc`.
6. **`.agents/limen/styleguide.md`**: the bullet "Files that the `biome.jsonc` override lists follow the target
   style …" is gone (deviation 1).

## Fails before

**The characterization tests pass at the start commit.** Run before any change to `src/picture/frontmatter.ts`:
`node --test test/picture/frontmatter.test.ts` → exit 0, tests 27, pass 27. My first run showed one failure, a line
number I had counted wrong in the test's expected value (`1.b-c_d` on line 11, not 12). I fixed the expected value,
not the parser, and the run then passed 27 of 27. After the split the same file, unchanged → exit 0, 27 of 27.

**The ratchet and names-scan edits fail at the start commit.** Run with the new `test/structure.test.ts` before the
changes to `src/picture/frontmatter.ts` and `biome.jsonc`:
`node --test --test-name-pattern="^T-27: the casts in src/|^T-27: the biome-ignore comments|^T-21: no person's name"
test/structure.test.ts` → exit 1, tests 3, pass 0, fail 3:

```
✖ T-27: the casts in src/, hook/, bin/ and seat/ other than as const are as many as their baseline count
  AssertionError [ERR_ASSERTION]: 1 casts, baseline 0: remove the site added
✖ T-27: the biome-ignore comments in src/, hook/, bin/, seat/ and test/ whose reason holds a debt word are the listed ones
  + [
  +   'src/picture/frontmatter.ts: lint/complexity/noExcessiveCognitiveComplexity',
  +   'src/picture/frontmatter.ts: lint/complexity/noExcessiveCognitiveComplexity',
  +   'src/picture/frontmatter.ts: lint/complexity/noExcessiveCognitiveComplexity'
  + ]
  - []
✖ T-21: no person's name in src/, hook/, seat/, bin/, templates/ and biome.jsonc, except the listed ones
  +   found: [
  +     'biome.jsonc:26: Adam'
  +   ],
  -   found: [],
```

The main session's `fails-before.mjs` copies both changed test files over HEAD. There the 27 tests of
`test/picture/frontmatter.test.ts` pass, and these three tests of `test/structure.test.ts` fail.

**The main session's run** (night of D-279): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-254.fails` → exit 0, "test/picture/frontmatter.test.ts, test/structure.test.ts fail
at HEAD (exit 1)"; of 143 tests 140 pass and 3 fail at `a1d69592`, exactly the three above:

```
✖ T-27: the casts in src/, hook/, bin/ and seat/ other than as const are as many as their baseline count
✖ T-27: the biome-ignore comments in src/, hook/, bin/, seat/ and test/ whose reason holds a debt word are the listed ones
✖ T-21: no person's name in src/, hook/, seat/, bin/, templates/ and biome.jsonc, except the listed ones
```

The main session's gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-254.gate` → exit
0, tests 4592, pass 4592; the tools' tests 872 of 872.

## Proof

Each command was run from the repository root after the change. Test runs used the system's `/tmp`, because the
permitted command form allows no `TMPDIR=` prefix; nothing failed for that reason. The full gate and
`fails-before.mjs` are the main session's (D-161 (a)).

| Command | Exit | Tests |
| --- | --- | --- |
| AC-1 `node --test test/picture/frontmatter.test.ts test/structure.test.ts` | 0 | 143, pass 143 |
| AC-2 `git grep -n -F 'biome-ignore' -- src/picture/frontmatter.ts` | see below | no output |
| AC-3 `git grep -n -E 'keeper\|Adam\|overrides' -- biome.jsonc` | see below | no output |
| AC-4 `git grep -n -F 'The override in' -- CONTRIBUTING.md` | see below | no output |
| AC-5 `node --test test/picture` | 0 | 60, pass 60 |
| AC-6 `npx tsc --noEmit` | 0 | |
| AC-7 `npx biome check --error-on-warnings src test biome.jsonc` | 0 | 437 files |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |

AC-2 to AC-4: this session's shell does not show `git grep`'s exit code. A `git grep` for a string that is surely
absent also showed "no output" and no exit code. So the evidence is the empty output and the counts of the same
patterns with `grep -c`, each `0`: `grep -c -F "biome-ignore" src/picture/frontmatter.ts`,
`grep -c -E "keeper|Adam|overrides" biome.jsonc`, `grep -c -F "The override in" CONTRIBUTING.md`. The main session's
run of AC-2 to AC-4 gives their exit codes.

AC-8 (judgment): each branch of the three functions at `a1d69592` maps to a test in "What was done" item 1. Every
step is named after what it parses or gives (`parseField`, `topLevelKey`, `blockBelow`, `parseBlockLine`,
`parseListItem`, `misplacedReason`, `setEntry`, `readInlineItems`, `readInlineItem`, `skipBlanks`). The tests compare
whole error lists (line and message) and whole line maps, and they pass unchanged before and after the split.

Nothing here is `unmeasured`: the change has no seat behaviour, and the parser's behaviour is pinned by the tests.

The main session's runs of AC-2 to AC-4 printed nothing, and a control pattern in each file matched, so each
pattern has no match (exit 1). Review: round 1 PASS, AC-1–AC-8 met, five notes, none to fix (`review.md`).

## Deviations from the ticket

1. **`.agents/limen/styleguide.md:32` changed** (`ticket.md` → Decision 1). The ticket's Change does not name this file. Its bullet "Files that
   the `biome.jsonc` override lists follow the target style: no nested ternary, and cognitive complexity at most 20
   per function." became false when the override was removed. D-269 (5) 10, which Change 5 quotes ("a sentence the
   change makes false changes in its commit"), therefore removes it in this commit. No test reads the repository's
   own copy of the file; the tests that name it write fixture projects. If the main session wants the file out of
   this ticket, it reverts that one line.
2. **A small helper in `test/structure.test.ts`.** `knownSources` reads only folders, so the names scan reads
   `biome.jsonc` through `NAMED_FILES` and `rootSources`. The scan itself (`personNames`, `namesIn`) is unchanged and
   reads the `.jsonc` lines correctly (it found `biome.jsonc:26: Adam` at the start commit).
3. **A repeated key's dropped line map** is now `emptyLineMap()` instead of `{}`. The parser drops that map, so the
   change has no effect on the output.

## Open points

1. `.agents/limen/styleguide.md:31` still says "A function still over a limit carries a `biome-ignore` comment with
   its reason". The change does not make that false, so it was not changed. It is not in T-27 (1)'s words, as
   `biome.jsonc` and `CONTRIBUTING.md` now are.
2. `CONTRIBUTING.md` → Formatter and linter now says T-27 (1)'s rule twice: the existing sentence "A `biome-ignore`
   comment marks a site where the code is right and the rule is wrong, with that reason.", and the changed one about
   a function over a limit. Both are true. The ticket changes only the second.
3. The header comment of `src/picture/frontmatter.ts` names `picture-model.ts` as the caller. `picture-check.ts`
   calls `parseFrontmatter` too. Picture's callers are out of scope, so the comment is unchanged.
4. A scratch file, `node_modules/.rebuild-review/r254-explore.mjs`, stays in the ignored review folder. I wrote it to
   print the parser's outputs, but the shell refused to run it, so I derived the expected values by reading the code
   and checked them through the tests. `rm` is denied here.
