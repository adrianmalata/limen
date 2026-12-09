<!-- PL: Wynik R-191: skrót tablicy koordynatora bierze tekst z nowej części ticketów
`ticketPart` w rendererze `src/project/owner-view.ts`, czyli z sekcji `## Now` i `## Next` tablicy w opublikowanej
kopii, bez stanu jobów; `digestText` w hooku zniknął. Gdy po wcześniejszym skrócie opublikowana tablica nie ma żadnej
z dwóch sekcji albo jej nie ma, następny przebieg dostaje raz jedną linię `Board digest: none; …`, a sesja bez
wcześniejszego skrótu nie dostaje nic. Nowe testy padały przed zmianą (fails-before: oba pliki), dodano też test, że
wake w gałęzi sesji nie przesuwa okna Done stopki. Stan: zamknięty; bramka sesji głównej 3616/3616, narzędzia 800/800; recenzja PASS w rundzie 1, trzy
uwagi przyjęte. -->

# R-191 outcome

## What was done

- Change 2, `src/project/owner-view.ts`: a new exported function `ticketPart(root: string): string[]`, the ticket part.
  It reads the board through `projectText(root, BOARD)`, the one reader of a project file for a prompt, which reads the
  published copy (`promptRoot`) and never the checkout (A-011 (a)). It takes the `## Now` and `## Next` sections with
  `markdownSection`, the wrapper of the one section reader (`src/spec/sections.ts`). It returns their lines, with one
  blank line between the two sections. It returns `[]` when the copy has no board, or when the board has neither
  section. It reads nothing of `.limen/` and starts no process. The module's header comment now names the part, says
  that it has no job state, and says that `limen status` does not print it (Decision (1)). The function's doc comment
  gives the reasons (T-37 (3), D-244 (12), Decision (2)). `limen status` and the owner parts do not change.
- Change 3, `hook/communication.ts`:
  - `boardDigest` takes its text from `ticketPart`, under the same heading `## Board digest (spec/build.md)` and the
    same line bound (`boundText`), in the `limen-board` tag pair. The text comparison with the last digest of the
    context does not change.
  - When the ticket part gives no line and the context already holds a digest, the hook returns one line in the tag
    pair: `Board digest: none; the published spec/build.md holds no Now or Next section.` (`NO_BOARD_DIGEST`). It is
    compared as text like every digest, so it comes once. A context with no earlier digest gets nothing. This is the
    form of `Owner decisions: none active.` (R-179 Decision (2), Decision (3)).
  - `digestText` is removed. The doc comment of `boardDigest` names the ticket part, in place of the comment of fact 1.
  - The local constant `BOARD_FILE` is removed. The hook imports `BOARD` from `src/spec/board.ts`, the generator's
    name for the same path, which the ticket part also uses (see Deviations). `markdownSection` is no longer imported.
- Change 4, `docs/setup.md` (the one hit of `git grep -n "board digest" -- docs`): the board digest is the ticket part
  of the renderer that gives `limen status` and the footer their owner parts. It holds no job state, and
  `limen status` does not print it. The paragraph also gives the one line for a copy with no board or with neither
  section, which a session gets only when it already got a digest.
- Change 1, tests:
  - `test/project/owner-view.test.ts`: 4 new tests. (1) T-37: the ticket part of a published board that
    `commitWithBoard` wrote (the generator) is `["## Now", "", "- The import reads both forms (F004)", "", "## Next",
    "", "- Login works (F008)"]`. (2) D-244: a running job of F004 adds no line. (3) A-011: a checkout board that
    differs from the published one is not read. (4) T-37: a copy with no board, and a copy whose board has only
    Milestone and Proven, each give `[]`. The file's header names the part.
  - `test/hook/communication.test.ts`: 5 new tests.
    - T-37: the digest equals `["<limen-board>", "## Board digest (spec/build.md)", ...ticketPart(project),
      "</limen-board>"]`. The existing A-037 tests keep their expected texts (`digest(…)`), and they pass.
    - A-037, a loop over two cases: after a digest, a published board with neither section, and a published copy
      with no board. The next run returns `["limen-turn-cue", "limen-board"]` with the one line, and the run after it
      returns only the cue.
    - A-037: a context with no earlier digest and a published board with neither section gets no digest (fact 4's
      form).
    - T-16: a wake (a `limen-wake` custom message, `type: "custom_message"`) in the session's branch after the owner's
      message. The project's `main` closes F001 by `ticket done` at 09:10, between the owner's message (09:00) and the
      wake (09:20). The footer the hook appends equals `ownerParts(project, { since: OWNER_AT })`, and that text holds
      `  The export writes dates in UTC (F001): done`. So the wake did not move the Done window (T-16's Check, the note
      of R-073).

## Proof

From the repository root, on 2026-12-09, after the last change (D-161 (a): the tests of the scope, tsc, `check.mjs`
and Biome; the main session runs the full gate):

- AC-1: `node --test test/project/owner-view.test.ts` → exit 0; 11 tests, 11 pass, 0 fail.
- AC-2: `node --test test/hook/communication.test.ts` → exit 0; 107 tests, 107 pass, 0 fail.
  `node --test test/s4-steering.test.ts` → exit 0; 9 tests, 9 pass, 0 fail.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-191.fails
  test/project/owner-view.test.ts test/hook/communication.test.ts` → exit 0 (see `## Fails before`).
- The scans and the other readers of the changed modules: `node --test --test-concurrency=4 test/structure.test.ts
  test/references.test.ts test/limit-registry.test.ts test/project/owner-files.test.ts test/cli/status.test.ts
  test/templates.test.ts` → exit 0; 184 tests, 184 pass, 0 fail. `node --test --test-concurrency=4
  test/group-extensions.test.ts test/runtime/hook-set.test.ts test/spec/sections.test.ts test/spec/board-view.test.ts`
  → exit 0; 32 tests, 32 pass, 0 fail. These two runs had `TMPDIR` set to a private folder.
- `npx tsc --noEmit` → exit 0, no output.
- AC-5: `npx biome check --error-on-warnings src/project/owner-view.ts hook/communication.ts
  test/project/owner-view.test.ts test/hook/communication.test.ts` → exit 0, 4 files, no fixes.
  `node adrian-rebuild/tools/check.mjs` → exit 0. `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- AC-4 (`gate.mjs`) is the main session's run. I did not run the full gate (D-161 (a)).

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-191.fails
test/project/owner-view.test.ts test/hook/communication.test.ts` → exit 0:

```
fails-before: test/project/owner-view.test.ts, test/hook/communication.test.ts fail at HEAD (exit 1)
SyntaxError: The requested module '../../src/project/owner-view.ts' does not provide an export named 'ticketPart'
✖ test/hook/communication.test.ts
SyntaxError: The requested module '../../src/project/owner-view.ts' does not provide an export named 'ticketPart'
✖ test/project/owner-view.test.ts
ℹ tests 2
ℹ pass 0
ℹ fail 2
fails-before: exit 0; the whole run is in node_modules/.rebuild-review/R-191.fails
```

The main session ran the same command itself after `DONE` (protocol step 4, its run counts) → exit 0, the same two
files failing at HEAD; its gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-191.gate` →
exit 0, the product's tests 3616/3616, the tools' 800/800.

At HEAD both files fail to load, because `ticketPart` does not exist. To see the behaviour fail too, I ran the hook
tests after Change 2 (the ticket part) and before Change 3 (the hook):
`node --test test/hook/communication.test.ts` → exit 1; 107 tests, 105 pass, 2 fail. The 2 failures are the two cases
of the one-line test. The run returned only the cue where the test expects the one line:

```
✖ A-037: after a digest, a board that holds neither Now nor Next in the published copy makes the next run return one line that says so, once
  actual:   [ [ 'limen-turn-cue' ], '<limen-turn-cue>\nAudience: owner. …\n</limen-turn-cue>', [ 'limen-turn-cue' ] ]
  expected: [ [ 'limen-turn-cue', 'limen-board' ], '<limen-board>\nBoard digest: none; the published spec/build.md holds no Now or Next section.\n</limen-board>', [ 'limen-turn-cue' ] ]
✖ A-037: after a digest, no board in the published copy makes the next run return one line that says so, once
  (the same actual and expected)
```

Three of the new hook tests pass with the old hook. They guard behaviour that already held, and the ticket asks for
them: the T-37 digest text (the old `digestText` gave the same text), the A-037 test with no earlier digest (fact 4's
form, which the old hook kept by sending nothing), and the T-16 wake test (`ownerText` already skips a custom message,
fact 5). The four owner-view tests cannot run at HEAD, since the function is new.

## Deviations from the ticket

- `hook/communication.ts`: the hook's own constant `BOARD_FILE = "spec/build.md"` is replaced by the generator's
  exported `BOARD` (`src/spec/board.ts`), which the ticket part also imports. This gives one name for one path (T-18,
  T-25 (2)). The ticket does not name this change. The digest's heading and its truncation notice keep the same text.
- The one-line test also covers a published copy with no board. Change 1 names only a board with neither section.
  The ticket part gives no line in both cases (R-110 OP 2's note in Problem names both), so a loop runs both.
- `ticketPart` reads through `projectText` and `markdownSection` (`src/runtime/context-message.ts`), not through
  `promptRoot` and `sectionNamed` directly. `projectText` calls `promptRoot`, and its comment names it as the reader of
  every project file for a prompt. `markdownSection` is the wrapper of the one section reader that the old digest
  used. So `src/project/owner-view.ts` now imports `src/runtime/context-message.ts`. The structure scans, the T-04 read
  walk among them, pass.

## Unmeasured

- The tokens of the one line on the seat: unmeasured (M-04). It is a few tokens, sent at most once per session, and
  only after a published board loses both sections. The generator writes both sections into every board, so only a
  project with no board, or with an older hand-written board, sends it.
- Whether the coordinator's model drops an earlier digest after it gets the one line is model behaviour. The fake
  engine does not show it, and no `plan.md` → `## Measurement` ID covers it.

## Open points

- None.
