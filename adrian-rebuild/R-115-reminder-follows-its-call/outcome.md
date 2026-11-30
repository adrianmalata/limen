<!-- PL: Wynik R-115 (30.11, przy `d914bb1`; recenzja PASS w rundzie 1): hook komunikacji czyta polecenie Bash przez
`simpleCommands` z `src/job/session-commands.ts`, więc koniec linii rozdziela wywołania jak `;`, a tekst w cudzysłowie
(notatka spawn) jest argumentem wywołania, nie osobnym wywołaniem `limen`; `ticket new` i `--lane active` są czytane
tylko ze słów tego samego wywołania (R-043 Open points 6 i 7). Plik pakietu z samym komentarzem źródłowym nie daje już
nagłówka przypomnienia bez tekstu, bo pustość pliku pakietu ocenia się na tekście bez komentarzy (`withoutComments`,
R-046 Open point 8). Cztery nowe testy padają przy `HEAD` i przechodzą po zmianie; bramka sesji głównej 1622/1622, a `## Fails before` pochodzi
z jej przebiegu `fails-before.mjs`; trzy uwagi recenzji zostają w Open points 1–3. -->

# R-115 outcome

## Done

1. `hook/communication.ts`, `createsPlannedTicket` (`:505`, Change 1):
   - The command is read through `simpleCommands` (imported from `src/job/session-commands.ts`, `:5`); the hook holds
     no splitter of its own (T-25 (1)).
   - Three constants beside `VISION_ASK` (`:96-101`) name the rules, each read on one simple command as `simpleCommands`
     gives it (words squashed to single spaces, quotes kept): `RUNS_LIMEN` (`/^(?:\S*\/)?limen(?: |$)/`, the first word
     is `limen` or a path ending in `/limen`), `TICKET_NEW` (`/^\S+ ticket new(?: |$)/`, the next two words are `ticket`
     and `new`) and `ACTIVE_LANE` (`/ --lane(?: |=)(["']?)active\1(?: |$)/`, `--lane` followed by the word `active`,
     quoted or not, or `--lane=active`).
   - When one or more simple commands are limen calls, the command creates a planned ticket exactly when one of them
     matches `TICKET_NEW` and not `ACTIVE_LANE`. When none is, the creation pattern over the whole command is unchanged
     (R-043 Decision 14 F3).
   - The first constant was named `LIMEN_CALL`. The first gate run failed on it: the T-03 scan of `test/config.test.ts`
     reads every `LIMEN_` identifier in `hook/` as an environment name (see `## Proof`). It is `RUNS_LIMEN` now.
   - The comment above the function says this and cites T-25 (1), H-12 and R-043 Open points 6 and 7.
2. `hook/communication.ts`, `guideOf` (`:594`, Change 2): a packaged guide (`packaged` true) is empty when
   `trimmedLines(withoutComments(text))` holds no line; a project file is judged on its text, as at `HEAD`. Its new doc
   comment says so and cites R-046 Open point 8. The doc comment of `guidance` (`:573-578`) now also names the register
   that holds no line beyond its source comments as a case that gives undefined, since `guidance` returns what
   `guideOf` returns (T-30).
3. `src/job/session-commands.ts` (Change 3): the header comment (`:1-3`) and the doc comment of `simpleCommands`
   (`:11-16`) name both users: `limen stats` through `src/job/statistics.ts`, and the communication hook's vision
   reminder through `hook/communication.ts`. No code changed.
4. `test/hook/communication.test.ts` (Change 4), four new tests, each with a comment that cites its open point; `cp`
   joins the `node:fs/promises` import:
   - R-043 Open point 6 (`:615`), one test with both results: "H-12: in a multi-line Bash call a limen spawn on the
     second line gets no vision, and a limen ticket new there appends it". It uses the two commands of the ticket
     (`cd /repo` + newline + the spawn with the `touch` note; `cd /repo` + newline + `limen ticket new "x"`), each in
     its own coordinator with a vision, and expects `[undefined, "Done.\n\n" + the vision reminder]`.
   - R-043 Open point 7, two tests, one mechanism each (T-29 (3)): "H-12: a Bash limen spawn whose note names limen
     ticket new gets no vision" (`:627`, the call's `ticket new` is read from its own words) and "H-12: a Bash limen
     ticket new followed by one with --lane active appends the vision" (`:634`, the lane is read from the call it
     belongs to).
   - R-046 Open point 8 (`:734`): "A-041: with the picture module on, a picture specs file that holds only its source
     comment adds no header to the specs reminder". It copies `templates/` into a temporary package as
     `test/runtime/context-message.test.ts` does and points `LIMEN_PACKAGE` at it (through the file's own `environment`
     helper, which gives the variable back after the test). There `templates/modules/picture/specs.md` is
     `<!-- source: G1.4 -->` and a line end. The test switches the picture module on as the test above it does, and
     asserts that an edit of `spec/notes.md` gives a result that ends with the `## Specs` section's reminder and holds
     no `Picture module`.
   - The tests of `:580-612` are unchanged and pass.

## Proof

All commands run from the repository root on the final tree.

- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-115.gate` (AC-8): exit 0; tests 1622, pass
  1622, fail 0, cancelled 0, skipped 0. This was the second gate run. The first run (same command) exited 1, tests
  1622, pass 1621, fail 1: "T-03: in src/, hook/, bin/ and seat/ only src/config.ts reads the environment by a Limen
  name, and every LIMEN_ name is registered" (`test/config.test.ts:67`), with `actual: [ 'hook/communication.ts:97:
  unregistered LIMEN_CALL', 'hook/communication.ts:506: unregistered LIMEN_CALL' ]`. The failure came from this change:
  the scan reads `hook/communication.ts`, and the new constant's name started with `LIMEN_`. So it was no D-029
  finding. The constant became `RUNS_LIMEN`, `node --test test/config.test.ts` then passed 17/17, and the gate ran
  once more. During the first run the implementer also edited two doc comments in `hook/communication.ts` (those of
  `guidance` and `guideOf`); the second run covers the final text.
- `node adrian-rebuild/tools/check.mjs` (AC-9): exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild`: exit 0 (36 files).
- `npx biome check --error-on-warnings .` (AC-9): exit 0 (311 files).
- `node --test test/hook/communication.test.ts` (AC-1): exit 0, tests 60, pass 60.
- `node --test test/job/session-commands.test.ts` (AC-2): exit 0, tests 4, pass 4.
- `node --test test/job/statistics.test.ts` (AC-3): exit 0, tests 7, pass 7.
- `git grep -q 'simpleCommands' -- hook/communication.ts` (AC-4): exit 0.
- `git grep -q 'Open point 8' -- hook/communication.ts test/hook/communication.test.ts` (AC-5): exit 0.
- `git grep -q 'communication' -- src/job/session-commands.ts` (AC-6): exit 0.
- AC-7 (`fails-before.mjs`) is the main session's run (see `## Fails before`).
- AC-10 (judgment), for the reviewer: `hook/communication.ts` imports `simpleCommands` and has no splitter of its own.
  `TICKET_NEW` and `ACTIVE_LANE` are tested on one limen call at a time. `guideOf` judges a packaged guide on
  `withoutComments(text)`. Of `src/`, only the comments of `src/job/session-commands.ts` changed.
- Extra probe, outside the repository (a scratch script with the same three patterns over `simpleCommands`):
  `--lane="active"`, `--lane 'active'` and `--lane=active` give no vision; `--lane activex` gives the vision. A call by
  `/opt/limen/bin/limen`, `./limen` or `CI=1 limen` is a limen call, and so is one inside `( … )`, after `;`, before a
  pipe, or in backticks. `xlimen` and `limen ticketnew` are not. `git -C /home/u/limen mv … spec/features/planned/…`
  still gives the vision, and `mkdir -p spec/features/planned/F1 && limen spawn worker F1` still gives none (Out of
  scope, R-043 Decision 14 F3).

## Fails before

The main session's run (AC-7), `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-115.fails` → exit 0, "fails-before: test/hook/communication.test.ts fail at HEAD (exit
1)"; from the file: `ℹ tests 60`, `ℹ pass 56`, `ℹ fail 4`, the failing tests:

```
✖ H-12: in a multi-line Bash call a limen spawn on the second line gets no vision, and a limen ticket new there appends it
✖ H-12: a Bash limen spawn whose note names limen ticket new gets no vision
✖ H-12: a Bash limen ticket new followed by one with --lane active appends the vision
✖ A-041: with the picture module on, a picture specs file that holds only its source comment adds no header to the specs reminder
```

The main session's gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-115.gate` → exit 0,
`ℹ tests 1622`, `ℹ pass 1622`, `ℹ fail 0` (419.3 s).

The implementer's earlier run of the four new tests on the unchanged source (the test file already changed,
`hook/communication.ts` and `src/job/session-commands.ts` as at `HEAD`):

```
$ node --test --test-name-pattern="multi-line Bash call|note names limen ticket new|followed by one with --lane active|holds only its source comment adds no header" test/hook/communication.test.ts
exit 1
✖ H-12: in a multi-line Bash call a limen spawn on the second line gets no vision, and a limen ticket new there appends it
✖ H-12: a Bash limen spawn whose note names limen ticket new gets no vision
✖ H-12: a Bash limen ticket new followed by one with --lane active appends the vision
✖ A-041: with the picture module on, a picture specs file that holds only its source comment adds no header to the specs reminder
ℹ tests 4
ℹ pass 0
ℹ fail 4
```

Each failed for the reason its open point names:
- Open point 6: actual `[{ content: [the vision reminder] }, '']`: the spawn on the second line got the vision (no
  limen call was found, so the creation pattern matched `touch` and the planned path), and the `ticket new` on the
  second line got none.
- Open point 7, spawn: actual `{ content: [the vision reminder] }`: `limen ticket new` inside the note matched over the
  whole command.
- Open point 7, lane: actual `''`: the second call's `--lane active` cancelled the first call's `ticket new`.
- Open point 8: actual `[false, true]`: the result ended with `[limen] Picture module
  (limen/templates/modules/picture/specs.md lines 1-1): check this edit against these rules.` and an empty line under
  it.

## Deviations from the ticket

None.

## Unmeasured

None: every change is checked by tests in this repository; no change needs the seat.

## Open points

1. `ACTIVE_LANE` reads the call's text as `simpleCommands` gives it, with quotes kept and no split into shell words. So
   a ticket title that holds ` --lane active ` followed by a space, as in `limen ticket new "use --lane active here"`,
   still reads as an active lane and brings no vision (a title that ends in `--lane active` does bring it, since the
   closing quote stops the match; review round 1, note 1). `HEAD`'s rule had the same gap over the whole command.
   Closing it would need a reader of a call's shell words, which `simpleCommands` does not give (out of scope: its
   splitting rules).
2. Review round 1, note 2: a bare `limen` or `limen --flag` is now a limen call (Change 1: its first word is `limen`),
   where `HEAD` needed `limen` followed by a lowercase letter, so `limen --version && mkdir -p
   spec/features/planned/F1` brings no vision now, where `HEAD` brought it (R-043 Decision 14 F3, kept by Decision 2).
3. Review round 1, note 3: a `powershell` call's command is read by `simpleCommands`, which reads POSIX shell (a
   backtick splits, a backslash escapes), so a PowerShell line continuation or a path ending in `\"` can split or join
   its calls otherwise than PowerShell does; no test covers it. Out of scope (`simpleCommands`' own rules); the seat runs
   the agents on Linux, where Pi's `bash` tool is the one that runs.
