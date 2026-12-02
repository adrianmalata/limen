<!-- PL: Wynik R-125 (noc 2.12, przy `1fb706a`; implementer rundy 1, potem poprawki F1–F3 po recenzji rundy 1):
polski status line jest hookiem koordynatora `hook/statusline.ts` w liście `hookSet`, więc ładuje go tylko koordynator
startowany narzędziem R-050; limity czyta wyłącznie z `usage.json` przez `readUsage` i wspólną regułę wieku `isFresh`
(brak, nieczytelny albo starszy niż 10 min odczyt daje `?`), nie ma części „Koszt”, a drugi wiersz pokazuje statusy
hooków. Adapter `src/runtime/pi-api.ts` deklaruje stopkę, gałąź sesji, model, poziom i użycie kontekstu ze strażnikami
i kontraktem typów; `docs/seat/statusline.ts` usunięty przez `git rm`. Poprawki z decyzji 6: nieczytelny `usage.json`
jest nazwany jednym ostrzeżeniem, dopóki znów się nie przeczyta (nowy test padał przed poprawką), komentarz kontraktu
nazywa `PiTui` i `PiFooter` niesprawdzanymi w kopii vendor (sprawdza je krok 5.18), a linie tego pliku mają najwyżej
120 znaków. Bramka sesji głównej 2164/2164, po poprawkach 2166/2166, `fails-before` exit 0 w obu; recenzja PASS w
rundzie 2; stan: zamknięty. -->

# R-125 outcome

## Done

1. The hook (Change 1, Decision 5). `hook/statusline.ts` (new) follows R-044's factory pattern: its factory asks
   `ownHooks(process.cwd())` and registers nothing outside its set, so a job gets no handler; `Hook` gains `statusline`,
   and `hookSet`'s coordinator list is `wake`, `communication`, `statusline`, then `group-peer` with the group module on
   (`src/runtime/hook-set.ts`). `coordinatorHooks` maps that list, so R-050's start tool passes
   `/opt/limen/hook/statusline.ts` to Pi with the other coordinator hooks; the project stub's fixed list is unchanged
   (Decision 5). `docs/seat/statusline.ts` is removed with `git rm` (staged deletion).
2. The limits (Change 2, Decision 1). The hook reads `usage.json` only through `readUsage` of
   `src/project/provider-usage.ts`: no login file, no request, no shared cache, no lock. The module gains
   `isFresh(reading, now)`, the one age rule (a request succeeded and its reading is at most `USAGE_FRESH_MS`, 10
   minutes, old and not from the future); `usageReset` now calls it, so the quota resume and the line share one
   function. A missing file, a file that does not read (`BAD_DATA`, `USAGE_UNREADABLE`), a reading with no request that
   succeeded, a stale reading, and a fresh reading whose window is null each show that limit as `?` (`5h: ?, 7d: ?`).
   The age is judged when the line is drawn, so a reading turns to `?` as it ages without a new read. The hook reads
   the file at the session's start and then every 5 s (`USAGE_READ_MS`).
3. The lines (Change 3, D-178 (5), (6)). The first line is the old line without "Koszt", in Polish: the model's name
   without a leading `Claude `, with its thinking level unless it is `off` (`brak modelu` without a model); `Czas:`
   from the first entry of the session's branch, as before; `Sesja:` with the context's percent and its bar while Pi
   knows the percent; `5h (HH:MM):` with the reset in Europe/Warsaw time, or `5h:` without a reset; `7d:`. The whole
   line is in Pi's dim colour. The second line, only while any status is set, holds `footerData.getExtensionStatuses()`
   as Pi 1.5.1's own footer makes it (`modes/interactive/components/footer.js:253-260`): sorted by key, each text with
   tabs and line breaks made spaces and runs of spaces made one, joined by a space, not dimmed, cut with dim dots.
4. No Pi package (Change 4, T-32 (1)). `src/runtime/pi-api.ts` declares what the line reads: `PiFooterUi`
   (`setFooter`), `PiFooterFactory`, `PiFooter`, the factory's three values `PiTui`, `PiTheme`, `PiFooterData`
   (`PiFooterParts`), the session branch `PiSessionBranch` and `PiBranchEntry`, and the context's new fields `model`
   (`PiCurrentModel`), `thinkingLevel` and `getContextUsage` (`PiContextUsage`). Guards: `piContext` checks the three
   new fields; `piFooterUi`, `piFooterParts`, `piExtensionStatuses`, `piContextUsage` and `piBranchStart` check the
   rest and throw `BAD_DATA` naming the place and the field; `PiPlace` gains the form `footer <name>`
   (`Pi footer statusline` in a refusal). `PiFooterUi` and `PiSessionBranch` stand apart from `PiUi` and
   `PiSessionManager`, so the guards of the hooks that only notify, set a status or read the session's id and context
   check nothing new (see Deviations 2). The contract of `test/runtime/pi-contract.ts` checks each new declaration:
   the fields check something in Pi's types (`footerUiFields`, `footerParts`, `themeFields`, `footerDataFields`,
   `currentModelFields`, `usageFields`, `branchFields`, `branchEntryFields`, and `tuiFields` where pi-tui resolves,
   which it does not in the vendor copy, as with a model's cost), and Pi's values fit them (`footerUiFits`, `tuiFits`,
   `themeFits`, `footerDataFits`, `branchFits`, and `contextFits` for the context fields). The cut to the terminal's
   width is the hook's own `cutToWidth`: an escape sequence (CSI, OSC) takes no column and is kept, a reset comes before
   the dots after a coloured text, every other code point takes one column.
5. Reading Pi's values without ending its terminal UI (T-32 (4)). Pi calls a footer's factory inside `setFooter` and
   draws it from its terminal's timers (`process.nextTick`, `setTimeout` in its TUI, `dist/bundle/chunks/`), with no
   `catch` in the code I read (observed), so a guard that threw while drawing would end the UI and reach no record.
   So the footer reads Pi's values through the guards when it is made, inside the recorded `session_start` handler,
   and then every second in a function wrapped by `recorded`, which writes a guard's refusal to the coordinator
   process's refusal file that `limen status` reads; `render` only formats what those reads kept. A refresh that fails
   stops its timer and is noted once with `ui.notify` (the pattern of `hook/group-peer.ts`); the line keeps what it
   last read. Pi disposes the footer at `/reload` and before a session switch, before it makes the old context stale
   (`interactive-mode.js:382-384`, `:5491`), and `dispose` stops both timers.
6. Texts (Change 5, Decision 4). `seat/usage-poll.ts`, `src/project/provider-usage.ts`, `src/platform/systemd-units.ts`
   and `docs/jobs.md` say the timer is Limen's one caller of the endpoint and the coordinator's status line only reads
   `usage.json`. The comments of `seat/usage-poll.ts` (`USAGE_URL`) and `test/seat/usage-poll.test.ts` name the seat's
   Polish status line as the caller whose requests the poll replaced, without the removed path. `docs/seat/README.md`:
   the files beside it, the usage poll's paragraph, and "Pi extensions" (one extension left, its link and diff
   commands, "neither of these two", and a paragraph on the hook: what each line holds, `usage.json` only, the 5 s
   read, `?` and the 10-minute age, the second line, the cut, and step 5.5's removal of the old link and the shared
   cache it kept in `~/.pi/agent/`).
7. Tests (Change 6). `test/hook/statusline.test.ts` (new, 7 tests): the first line's golden with no status (one line);
   the second line's golden from two statuses; `?` for a missing file, a file that is not JSON, a reading 11 minutes
   old and one with no request that succeeded; a reading exactly `USAGE_FRESH_MS` old shows its limits and 1 ms later
   `?`; a new reading shows after the next read (bounded by a 10 s test timeout); the cut at width 40 with a coloured
   status; no handler in a job (two more since review round 1, Done 8). `test/runtime/hook-set.test.ts` (the
   coordinator's list). `test/runtime/pi-contract.test.ts` (the fixture gains the footer, the branch and the three
   context fields; five new failing cases: `setFooter`, `getExtensionStatuses`, `fg`, `getBranch`,
   `getContextUsage`). `test/structure.test.ts` ("T-32: no file of src/, hook/, seat/ or bin/ imports a package of
   Pi", through the syntax tree of `test/imports.ts`, with a fixture test of the scan). `test/runtime/pi-api.test.ts`
   (seven guard tests, Deviations 1).
8. Review round 1's fixes (`ticket.md` → Decision 6, `review.md` → Round 1), by a second implementer run.
   - F1 (note 1). The hook keeps `readUsage`'s whole result, and the local `usageReading` that dropped its error goes.
     A file that does not read (`BAD_DATA`, `USAGE_UNREADABLE`) still shows both limits as `?`, and the hook now names
     it in a `ui.notify` warning, `The status line shows the limits as ?: <the error's message>`. It goes through the
     same path as a refresh of Pi's values that fails: one function `note` in `statusFooter` that warns once per
     failure (`refresh` or `usage`) while the footer lives. A read that gives a reading clears the `usage` failure, so
     a file damaged again later is named again; a missing file is no reading yet, unnamed, and clears nothing. The
     read at the session's start passes through the same rule, so a file damaged at the start is named at once.
     `test/hook/statusline.test.ts` gains two tests (9 in all), and its fake UI now records each `notify`: "T-01: a
     usage.json that does not read is named in one warning over two reads" (Decision 6's test) and "a usage.json that
     reads again and then does not read is named again" (Deviations 6).
   - F2 (note 2). The header comment of `test/runtime/pi-contract.ts` names the terminal UI (`PiTui` against `TUI`)
     and the component the footer's factory returns (`PiFooter` against `Component`) as unchecked in the vendor copy,
     both typed through `@earendil-works/pi-tui`, which it does not hold, and seat step 5.18 as their check (Open
     point 5).
   - F3 (note 4). The four lines over 120 columns (Done 5 and 7, AC-8, the second mutation) are wrapped; no line of
     this file passes 120 columns.

## Proof

All from the repository root, at `HEAD` `1fb706a`, on the tree before review round 1's fixes. As D-161 (a) says, I ran
the tests of the scope, `npx tsc --noEmit`, `check.mjs` and Biome, not the gate (AC-5) and not `fails-before.mjs`
(AC-4). Counts are from `node --test`'s summary lines.

- AC-1 `node --test test/hook/statusline.test.ts`: tests 7, pass 7, fail 0.
- AC-2 `node --test test/runtime/hook-set.test.ts test/runtime/pi-contract.test.ts test/structure.test.ts`: tests 108,
  pass 108, fail 0; "the contract passes the real types of Pi 1.5.1 in the vendor copy" ran (the vendor copy is
  present here) and passed.
- AC-3 `node --test test/project/provider-usage.test.ts`: tests 13, pass 13, fail 0.
- The other tests of the changed modules and of the adapter's users: `node --test --test-concurrency=4
  test/runtime/pi-api.test.ts test/seat/coordinator.test.ts test/seat/usage-poll.test.ts
  test/platform/systemd-units.test.ts test/runtime/roles.test.ts test/runtime/resuming.test.ts test/job/record.test.ts
  test/job/wake-text.test.ts test/hook/wake.test.ts test/hook/communication.test.ts test/hook/group-peer.test.ts
  test/hook/steering.test.ts test/hook/finish.test.ts`: tests 319, pass 319, fail 0.
- `npx tsc --noEmit`: exit 0, no output.
- AC-6 `npx biome check --error-on-warnings .`: exit 0 ("Checked 356 files … No fixes applied."; its first run asked
  for formatting in four files, applied with `npx biome format --write` on those files, and named `escape`, a shadowed
  global, renamed `sequence`). `node adrian-rebuild/tools/check.mjs`: exit 0 ("… 0 errors"), before and after this file
  was written; `npx biome check --error-on-warnings adrian-rebuild`: exit 0 after it.
- AC-7 `git grep -n 'R-125\|statusline-limits\|@earendil-works/pi-tui' -- src seat hook docs`: no line (git grep's
  exit 1); the same with `--untracked`, which also reads the new `hook/statusline.ts`: no line.
- Comment widths: no added comment line passes 120 characters; the lines over 120 that a byte count finds in the
  changed files are string literals (the golden lines, the contract's template) and lines that `HEAD` already has.
- The main session's runs (they count, D-130): AC-5 `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-125.gate` exit 0, tests 2164, pass 2164, fail 0 (427.8 s); AC-4 `node
  adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-125.fails` exit 0 (`## Fails before`).
  After the fixes F1–F3 (Decision 6): `gate.mjs` exit 0, tests 2166, pass 2166, fail 0 (426.8 s); `fails-before.mjs`
  exit 0, the same seven files named.
- AC-8 (judgment), for the reviewer: the limits come only from `readUsage` (`hook/statusline.ts` calls no `fetch`,
  names no credentials file and takes no lock); the hook loads only where `hookSet`'s coordinator list holds it, which
  only the start tool passes (Decision 2); the Polish words `Czas`, `Sesja`, `5h`, `7d`, `brak modelu` and the bars
  are the old line's, and "Koszt" is gone.

After review round 1's fixes (Done 8), on the tree with them, at the same `HEAD`, again by D-161 (a):

- AC-1 `node --test test/hook/statusline.test.ts`: exit 0, tests 9, pass 9, fail 0.
- The tests of the fixes' scope and the comment scans: `node --test --test-concurrency=4 test/hook/statusline.test.ts
  test/runtime/pi-contract.test.ts test/structure.test.ts test/references.test.ts`: exit 0, tests 118, pass 118,
  fail 0, skipped 0, so the vendor contract test ran.
- Two mutations of the fixed hook, each put back after its run, both with `node --test --test-name-pattern="named"
  test/hook/statusline.test.ts`: with the clearing of the `usage` failure disabled, tests 2, pass 1, fail 1 ("… is
  named again"); with `note` warning on every failure, tests 2, pass 1, fail 1 ("T-01: … in one warning over two
  reads").
- `npx tsc --noEmit`: exit 0, no output.
- AC-6 `npx biome check --error-on-warnings .`: exit 0 ("Checked 356 files in 817ms. No fixes applied.").
  `node adrian-rebuild/tools/check.mjs` and `npx biome check --error-on-warnings adrian-rebuild`: exit 0, after this
  file was written.
- F3: `grep -n '.\{121,\}'` on this file finds no line.

## Fails before

The main session's `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-125.fails` (AC-4),
after the gate's exit 0: exit 0, "test/runtime/hook-set.test.ts, test/runtime/pi-api.test.ts,
test/runtime/pi-contract.test.ts, test/seat/coordinator.test.ts, test/seat/usage-poll.test.ts, test/structure.test.ts,
test/hook/statusline.test.ts fail at HEAD"; tests 163, fail 12. Every failure the file names:
- `test/hook/statusline.test.ts` and `test/runtime/pi-api.test.ts` do not load at `HEAD` (the hook and the adapter's
  new guards do not exist), so none of their tests run.
- `test/runtime/hook-set.test.ts`: "a coordinator's session gets wake, communication and statusline, and group-peer
  only with the group module on".
- `test/runtime/pi-contract.test.ts`: "the contract passes Pi types that fit the adapter"; "the contract passes a union
  payload whose field one member types, and fails one whose every member's field is any, naming it"; "the contract
  passes a catalog model whose cost is any, as Pi's types give it without the schema package"; "the contract fails Pi
  types whose UI lacks setFooter, and names it"; "… whose footer data lacks getExtensionStatuses …"; "… whose theme
  lacks fg …"; "… whose session manager lacks getBranch …"; "… whose context lacks getContextUsage …".
- `test/seat/coordinator.test.ts`: "the start runs Pi from root's install through systemd-run in the project's
  coordinator scope, with the coordinator's words, in the project root, on the terminal" (`HEAD` passes no
  `hook/statusline.ts` extension).

No test of `test/seat/usage-poll.test.ts` (a comment changed) or of `test/structure.test.ts` fails at `HEAD`: the two
new structure tests guard that no file of `src/`, `hook/`, `seat/` or `bin/` imports a Pi package, and at `HEAD` the
one importer, `docs/seat/statusline.ts`, is outside those folders, so they hold before and after.

What I saw fail first, before the hook existed: `node --test test/hook/statusline.test.ts` → tests 1, pass 0, fail 1:

```
  code: 'ERR_MODULE_NOT_FOUND',
  url: 'file:///…/hook/statusline.ts'
✖ test/hook/statusline.test.ts (70.534449ms)
```

Two mutations of the first round's hook, each put back after its run:
- With the age rule made always true (`isFresh(reading, now) || now > 0`), `node --test test/hook/statusline.test.ts`
  → tests 7, pass 5, fail 2: the `?` test (`'11 minutes old'` drew `5h (23:40): 32% ███░░░░░░░, 7d: 12% █░░░░░░░░░`
  where `5h: ?, 7d: ?` is expected) and the boundary test (1 ms past `USAGE_FRESH_MS` still drew the limits).
- With the periodic read kept from changing the reading (`held = (await usageReading()) && held`),
  `node --test --test-name-pattern="the line follows usage.json" test/hook/statusline.test.ts` → tests 1, cancelled 1:
  "test timed out after 10000ms". Without a bound the wait would never end, so the test now carries
  `{ timeout: 10_000 }`.

With both back, the file passes, tests 7, pass 7, fail 0.

What I saw fail first for F1 (Done 8), with the two new tests in place and `hook/statusline.ts` as round 1 left it:
`node --test test/hook/statusline.test.ts` → tests 9, pass 7, fail 2, the two new tests, each for want of the warning:

```
✖ T-01: a usage.json that does not read is named in one warning over two reads (3.328957ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

  + []
  - [
  -   [
  -     'The status line shows the limits as ?: /tmp/limen-statusline-…/.limen/usage.json: expected JSON, got "{"',
  -     'warning'
  -   ]
  - ]
```

"a usage.json that reads again and then does not read is named again" failed the same way: `+ []` against that
warning twice. Both tests' waits for the read's draw ended, so each failed at its assertion, not at its 10 s bound.

## Deviations from the ticket

1. Files outside those `## Change` names, each where the change has to live: `biome.jsonc` (its `includes` excluded
   the removed `docs/seat/statusline.ts` by name; the line goes and the comment says one extension);
   `test/seat/coordinator.test.ts` (the start tool's exact argv now names `hook/statusline.ts` between
   `communication.ts` and `group-peer.ts`); `test/runtime/pi-contract.ts` (the contract file itself, which Change 4's
   "covered by its type contract" needs); `test/runtime/pi-api.test.ts` (one test per new guard and for the new
   context fields, T-32's "a type-guard test on an event of the wrong shape").
2. Where the declarations live: `setFooter` is in `PiFooterUi` and `getBranch` in `PiSessionBranch`, beside `PiUi` and
   `PiSessionManager` rather than in them. In them, `piContext`'s check of `ui` and `sessionManager` would require
   both methods in every hook that asks for those fields (the wake, communication and group-peer hooks) and in their
   tests' fakes, though only the status line calls them. Pi has both in every mode (`core/extensions/runner.js:144`,
   `core/session-manager.d.ts:178`), so either choice passes on the seat.
3. `PiPlace` gains `footer <name>`, so a refusal from the footer's reads names `Pi footer statusline`, not an event.
4. `src/project/provider-usage.ts` changes code, not only text: `isFresh` is the age rule Decision 1 names, shared by
   `usageReset` and the hook (T-25 (1)); `usageReset`'s results are unchanged (its 7 tests pass).
5. Small differences from the old line, none in its words: a fresh reading whose window is null shows `?` where the old
   line left the part out; a limit's part is always present (`?` when unknown); a branch time after now shows `0s`, not
   a negative count; the first line is cut, then coloured, so its dots are dim too (the old line was coloured first,
   then cut by pi-tui's `truncateToWidth`).
6. F1 has one test more than Decision 6 names: besides the warning once over two reads of a damaged file, a test shows
   its "until the file reads again" (a reading clears the warning, and the next damage is named again).

## Unmeasured

- The line on the seat (only the coordinator shows it, its limits move with `usage.json`, no request leaves the hook,
  and a `usage.json` that does not read shows a warning once): `unmeasured`, no M-NN fits; deployment steps 5.5 and
  5.18 check it.

## Open points

1. Plan step 5.5 (reserved) names no path of the old shared cache. `docs/seat/README.md` cannot name it, since AC-7
   forbids `statusline-limits` in `docs`; the files are `~/.pi/agent/statusline-limits.json` and
   `~/.pi/agent/statusline-limits.json.lock` (the old extension's `SHARED` and `LOCK`), and the old link is
   `~/.pi/agent/extensions/statusline.ts`. The main session may add the two paths to step 5.5.
2. A guard's refusal while the footer is made (inside `setFooter`) is recorded, but Pi has already emptied the footer's
   container, so that session shows no footer at all, Pi's own included, until `/reload`. Only a Pi whose values differ
   from the declared shapes gets there.
3. A wide character (CJK, emoji) counts one column in `cutToWidth`, so a status holding one can make the second line
   wider than the terminal; Pi's TUI cuts every line at the terminal's width again before it writes it.
4. Between two polls a reading is up to 2 minutes old (`## Risk`); the line reads the file every 5 s, so a new reading
   shows within 5 s of the poll's write.
5. Seat step 5.18 is the only check of the two footer types the contract cannot compare in the vendor copy (Done 8,
   F2): that Pi's `TUI` gives the footer `requestRender`, and that Pi draws the `PiFooter` the factory returns as its
   `Component` (`render`, `invalidate`, `dispose`), seen as the line drawn in a coordinator's terminal and redrawn as
   `Czas` counts. Step 5.18 (reserved, `plan.md` → `## Deployment`) names the line moving with `usage.json`; the main
   session may add that it also checks these two types.
