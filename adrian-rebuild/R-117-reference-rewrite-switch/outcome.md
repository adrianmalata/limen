<!-- PL: Wynik R-117 (szkic implementera, 30.11, przy `c76f913`): nowy pomocnik testów `test/references.ts` z
`matchReference` jest jedynym porównaniem pliku referencyjnego wiadomości kontekstu i goldenów kontynuacji, a jego
przełącznik włącza tylko `rewriteReferences()`, wołane wyłącznie przez `test/rewrite-references.ts` spoza globu bramki.
`node --test test/rewrite-references.ts` przepisał wszystkie 16 plików bajt w bajt (`git diff` pusty). Nowy test
`test/references.test.ts` pada na HEAD (brak modułu): `fails-before.mjs` ze ścieżką tego testu (Decision 2 ticketu,
bo bez ścieżek kopiuje też nowy moduł) kończy się kodem 0, a bramka sesji głównej daje 1637/1637. -->

# R-117 outcome

## Done

1. `test/references.ts` (new, Change 1): `matchReference(path, actual)`, the one comparison of a reference file. With
   the switch off, a missing file is written (its folder made when missing) and the call fails with "wrote the missing
   reference <path>; read it, then run the test again"; a present one is compared with `assert.equal(actual, <file>)`.
   With the switch on, the file is written with `actual` whatever it held, its folder made when missing, and the call
   passes. The switch is the module-level `let rewriting = false`, set only by `rewriteReferences()` of the same
   module; nothing reads an environment variable, a file or an argument.
2. `test/rewrite-references.ts` (new, Change 2): calls `rewriteReferences()`, then imports
   `./runtime/context-message.test.ts` and `./cli/continue.test.ts`, in that order, with `await import`, so the switch
   is on before the first test file loads (a static import would load both files before the call). A file's top-level
   tests run one at a time in their declared order (observed on Node 26.13.1 with two dynamically imported files), so
   the context message's references are rewritten before the continuation tests, which read them, run. Its header says
   when to run it (a text change of a context message part: a package text, a part's heading or its place) and that the
   rewritten files are read in `git diff` before they are committed. The file is not `*.test.ts`, so the gate's glob
   `test/**/*.test.ts` (`package.json:23`, `:26`) and `fails-before.mjs`'s `TEST_FILE` never run it.
3. `test/runtime/context-message.test.ts` and `test/cli/continue.test.ts` (Change 3): the eight role references
   (the role loop), `worker-picture.md` and the seven `<role>-continuation.md` goldens now go through `matchReference`;
   the comments above them, and the doc comment of `REFERENCES` in the first file, name `node --test
   test/rewrite-references.ts` and `git diff` instead of "delete a reference". `test/cli/spawn.test.ts:493` and
   `test/cli/continue.test.ts:127` (fact 3) still only read `worker.md` and are unchanged. The continuation test still
   reads `<role>.md` as the expected first message, as before.
4. `test/references.test.ts` (new, Change 4), four tests, each in its own folder under the OS temporary folder:
   - "with the switch off, a reference that differs from the text fails the comparison and keeps its bytes": the call
     rejects with `ERR_ASSERTION`, `actual` the text and `expected` the file; the file is byte for byte as before.
   - "with the switch off, a missing reference is written from the text and the call fails, so it is read before a
     commit": the call rejects with the "wrote the missing reference" message; the file holds the text.
   - "D-146 (3): the rewrite command rewrites a differing reference of each test file it runs with the text, and its
     calls pass", and "with the rewrite command's switch on, a missing reference is written in its new folder and the
     call passes": each copies `test/references.ts` and `test/rewrite-references.ts` into its temporary folder, writes
     the two files the entry imports (`runtime/context-message.test.ts`, `cli/continue.test.ts`) as small test files
     that call `matchReference` on references in that folder, and runs `node --test rewrite-references.ts` there in a
     child process, without `NODE_TEST_CONTEXT` (with it, an inner `node --test` runs no file). The child exits 0 and
     the references hold the new text. So the switch is on only as the rewrite command itself turns it on, and only in
     that child process (see Deviations 1).
5. `CONTRIBUTING.md:35` (Change 5): it had no sentence on the reference files, so one sentence follows the token budget
   sentence of `## Registers and cues`, where the context message's tests are described: the two test files hold each
   role's message and the first call of its continuation to a reference file in `test/runtime/context-message/`; after
   a text change, `node --test test/rewrite-references.ts` rewrites every one of them, and `git diff` shows the new text
   before it is committed.

## Proof

All commands from the repository root, on the final tree unless noted. By D-161 (a) the implementer did not run the
full gate (AC-7); the main session runs it, and `fails-before.mjs` (AC-6) is the main session's.

- `node --test test/references.test.ts` (AC-1): exit 0, tests 4, pass 4, fail 0.
- `node --test test/runtime/context-message.test.ts` (AC-2): exit 0, tests 45, pass 45, fail 0.
- `node --test test/cli/continue.test.ts` (AC-3): exit 0, tests 29, pass 29, fail 0 (49.9 s).
- `node --test test/rewrite-references.ts` (AC-4): exit 0, tests 74, pass 74, fail 0 (50.7 s; the 45 + 29 tests of the
  two files). `find test/runtime/context-message -type f -newer test/rewrite-references.ts` then listed all 16 files,
  so every reference and golden was written.
- `git diff --exit-code -- test/runtime/context-message` (AC-5), right after AC-4: exit 0, and `git status --porcelain
  -- test/runtime/context-message` printed nothing: the rewrite reproduces every file byte for byte.
- `npx tsc --noEmit`: exit 0.
- `npx biome check --error-on-warnings .` (AC-8): exit 0 (314 files).
- `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- `node adrian-rebuild/tools/check.mjs` (AC-8): exit 0 ("0 errors").
- `node --test test/structure.test.ts test/registry.test.ts test/final-line.test.ts` (the scans that read `test/`:
  unique basenames, casts, test names, final-line readers): exit 0, tests 141, pass 141, fail 0.
- A mutation of the rewrite entry: a scratch copy of `test/references.test.ts` and `test/references.ts` beside a copy
  of `test/rewrite-references.ts` without its `rewriteReferences();` line, run with `node --test` on the copied test →
  the two switch-on tests fail and the two switch-off tests pass, so the switch-on tests depend on the entry turning
  the switch on.
- AC-9 (judgment): `grep -rn 'rewriteReferences\|rewriting = ' test src hook seat bin` → the definition and the one
  assignment in `test/references.ts:11-16`, and the import and the one call in `test/rewrite-references.ts:6`, `:10`;
  nothing else sets the switch. Every reference and golden of facts 1 and 2 goes through `matchReference`
  (`test/runtime/context-message.test.ts:96`, `:151`; `test/cli/continue.test.ts:257`).

## Fails before

`node --test test/references.test.ts`, with the test written and no `test/references.ts` → exit 1:

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/home/…/test/references.ts' imported from /home/…/test/references.test.ts
…
✖ test/references.test.ts (59.391449ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
```

The main session's run (AC-6, in the form of `ticket.md` → Decision 2), `node adrian-rebuild/tools/fails-before.mjs
--out node_modules/.rebuild-review/R-117.fails test/references.test.ts` → exit 0; from the file (the home path
shortened):

```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/home/…/.cache/limen-rebuild-gate/fails-before-0eAfQm/test/references.ts' imported from /home/…/.cache/limen-rebuild-gate/fails-before-0eAfQm/test/references.test.ts
…
✖ test/references.test.ts (61.247553ms)
ℹ tests 1
ℹ pass 0
ℹ fail 1
…
fails-before: test/references.test.ts fail at HEAD (exit 1)
fails-before: exit 0
```

The main session's gate (AC-7), `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-117.gate` →
exit 0: tests 1637, pass 1637, fail 0 (366.4 s); again on the final tree, after review round 2's comment fix (round
3, note 1): exit 0, tests 1637, pass 1637, fail 0 (369.1 s).

## Deviations

1. The two switch-on cases of Change 4 run a byte copy of `test/rewrite-references.ts` in a child `node --test` in
   their temporary folder, instead of calling `rewriteReferences()` in `test/references.test.ts`. A call there would
   be a second file that sets the switch, against AC-9, and in a run with `--test-isolation=none` the switch would
   reach the other test files of that process and rewrite committed references in the gate. The copy also tests the
   entry itself: that it turns the switch on before its imported files' tests run.
2. A fourth test beyond the three cases of Change 4: with the switch on, a missing reference is written in a folder
   that does not exist yet, which Change 1 states ("its folder made when missing").
3. With the switch off, a missing reference's folder is also made when missing, in all three call sites; at `HEAD` only
   the role loop made it (`mkdir(REFERENCES)`), and the picture and continuation sites would have thrown `ENOENT`.
4. The continuation goldens' failure text now says "reference" instead of "golden" (one message for one helper).

## Open points

1. Settled by `ticket.md` → Decision 2 (AC-6 names the test file); kept as the implementer wrote it. AC-6 as first
   written could not exit 0 for this ticket. Without paths, `fails-before.mjs` takes every new or changed file
   under `test/` (`adrian-rebuild/tools/fails-before.mjs:49`, `:112`) and copies them over `HEAD`
   (`fails-before.mjs:66`), the new module `test/references.ts` and `test/rewrite-references.ts` included, and runs the
   three changed test files; with the module present they pass, so the tool reports "pass at HEAD" and exits 1
   (guessed from the code; the implementer does not run the tool). The ticket's mechanism is all under `test/`, and
   its one other file, `CONTRIBUTING.md`, no test reads, so no test can fail at `HEAD` in that form. With the path, `node adrian-rebuild/tools/fails-before.mjs --out
   node_modules/.rebuild-review/R-117.fails test/references.test.ts` copies only the test, which fails at `HEAD` with
   `ERR_MODULE_NOT_FOUND` as above (the form R-002's `## Fails before` used).
2. Nothing here is `unmeasured`: the change is test code only and touches no seat behaviour.
3. Line 5 of the header of `test/rewrite-references.ts` runs to 154 characters, past the 120 the other comment lines
   keep: the main session's fix of review round 2's note 1 joined two lines (`review.md` → Round 3, note 2). Biome does
   not wrap comments, so no check fails. The two rounds of fixes are spent, so it waits for the next change of that
   file (D-092).
