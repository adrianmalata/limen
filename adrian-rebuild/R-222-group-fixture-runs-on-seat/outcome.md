<!-- PL: Wynik R-222 (14.12, zrobiony): fikstura dowodu grupy (`bin/limen-group-fixture.mjs`) pisze teraz
ticket z front matter, sekcjami i jednym kryterium `npm test`, który przechodzi ścisłe sprawdzenie ticketu, oraz tablicę
wygenerowaną z folderów ticketów w tym samym commicie (decyzja 2). Ustawia `gateCommand` `npm test` i `maxJobs` 4, drukuje
start grupy z `--workers 1`, a lista zespołów to trzy kopie trasy workera zapisanej przez `limen init`. Cztery nowe testy
i zmieniony test startu grupy padały przed zmianą; bramka sesji głównej 4178/4178 i narzędzia 872/872, recenzja PASS w
rundzie 1. -->

# R-222 outcome

## What was done

1. **The ticket** (`bin/limen-group-fixture.mjs`, Change 1): `spec/features/active/F001-clamp/ticket.md` now has front
   matter with `opened:` and `started:` set to the day the fixture runs (`localDay()` of `src/spec/lanes.ts`, the same
   function that `limen ticket start` uses for `started`). It has a `# F001 · …` title, an `## Outcome` and four
   `## Scope` bullets with the same task as before (`clamp(value, min, max)` in `src/clamp.ts`, no dependencies, the
   nearer bound, `RangeError`, commit with a passing `npm test`, keep it short), two `## Out of scope` bullets, an
   `## Acceptance` whose one line is ``- AC-1 Check: `npm test` ``, and a one-sentence `## Notes`.
2. **The board** (Change 1, Decision 2): after it writes its files, the fixture writes `spec/build.md` again from
   `generateBoard` (`src/spec/board.ts`). The repository has no commit yet at that point, so the board is generated from
   the checkout's ticket folders, and its "## Now" names F001. The board goes into the fixture's one commit.
3. **The limits** (Change 2, Decision 1): `limits.json` now also holds `gateCommand: "npm test"`, and `maxJobs` is
   `TEAMS + 1` = 4. The printed group start ends with `--workers 1`. The printed summary line names `maxJobs 4`, the
   gate command and the worker's route.
4. **The teams** (Change 3): `TEAMS` is now the number 3. The team list is three copies of `{ provider, model,
   thinking }` from the `worker` entry of the `routes.json` that `limen init` wrote, which the fixture reads back. The
   worker's `timeout` is left out because a team's entry has no time limit (R-208 Decision 1). The fixture names no
   provider. Its comment cites D-268 (1), not D-254 (2). One constant, `TESTS = "npm test"`, gives the ticket's Check,
   the gate command and the summary line.
5. **The docs** (`docs/groups.md` → Reproducible proof setup, Change 4): the paragraph now says that the generator
   commits these files: the active ticket, which passes the check that `limen ticket commit` runs, with its one typed
   criterion; its acceptance test; the generated board; `limits.json` with the group module on, gate command
   `npm test` and `maxJobs` 4 (one slot more than the teams, for a team's worker); and `routes.json` with three copies
   of the worker's route that `limen init` wrote. The printed start is named with `--workers 1`. The old "`maxJobs` 3"
   and "a `team` list of three routes" are gone.
6. **Tests** (`test/bin/limen-group-fixture.test.ts`, Change 5, written first):
   - (a) "R-222: the group fixture commits a ticket that the strict ticket check passes, with npm test as its one
     Check". `checkTicketText(path, text, "changed")` gives `{ errors: [], warnings: [], acceptance: [] }`, and
     `ticketAcceptance` gives `{ valid: true, criteria: [{ id: "AC-1", kind: "check", text: "npm test" }] }`.
   - (b) "R-222: the group fixture commits the gate command npm test and one job slot more than its teams".
   - (c) "R-222: every team of the group fixture runs on the provider, model and reasoning level of the worker's
     route". The committed team list equals three copies of the committed worker's three fields.
   - (d) "R-222: the group fixture commits the board that its ticket folders generate": `boardDiffers` is `false`.
   - The existing test of the printed seat steps and group start now expects `--workers 1`.
   - Supporting changes: a `committedText` helper (which `committed` now uses), a `jsonField` reader that uses
     `Reflect.get` so that the new tests add no cast to the test/ cast ratchet, and the first test reads its paths from
     `PLANT_LIMITS` and `PLANT_ROUTES` instead of literals.

## Proof

Run from the repository root on the working tree. Per D-161 (a), the main session runs the full gate.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/bin/limen-group-fixture.test.ts` (AC-1) | 0 | 7 tests, 7 pass |
| `npx tsc --noEmit` (AC-2) | 0 | no output |
| `npx biome check --error-on-warnings bin/limen-group-fixture.mjs test/bin/limen-group-fixture.test.ts` (AC-3) | 0 | 2 files, no fixes |
| `git grep -n -e openai-codex -e gpt-6.1-sol -e "D-254 (2)" -- bin/limen-group-fixture.mjs` (AC-4) | 1 | no match |
| `node --test test/structure.test.ts test/help.test.ts` (the tree's structure, cast, JSON.parse and help scans) | 0 | 101 tests, 101 pass |
| `node --test test/templates.test.ts` (the source-comment and word scans) | 0 | 16 tests, 16 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

AC-5 (judgment): `docs/groups.md` → Reproducible proof setup names the ticket's typed acceptance, the generated board,
the gate command `npm test`, `maxJobs` 4 and the teams' route (three copies of the worker's route from `limen init`).
It no longer names `maxJobs` 3 or a list of three different routes. Its example of a Sol and two Opus is in the
module's `team` key description (line 15), outside the section, and that example is still true of the routes file.

What the fixture commits now (a probe run in the scratchpad, folder removed afterwards): `limits.json` is
`{"maxJobs": 4, "modules": {…, "group": true, …}, "gateCommand": "npm test"}`. The `team` of `routes.json` is three
copies of `{"provider": "pi-claude", "model": "claude-opus-5-5", "thinking": "high"}`. The printed start is
`limen group start spec/features/active/F001-clamp --detached --timeout 30m --rounds draft,critique,final --workers 1`.

## Failing before the change

The tests were written first and run before any change to `bin/` or `docs/`:

```
node --test test/bin/limen-group-fixture.test.ts
exit 1 · tests 7 · pass 2 · fail 5
```

- (a): `check.errors` held `active ticket has no front matter; fix: add a fenced block with "opened: YYYY-MM-DD"
  before the heading`, `check.acceptance` held `ticket.acceptance-missing: the ticket has no ## Acceptance section`,
  and `ticketAcceptance` returned `valid: false`.
- (b): actual `{ gateCommand: undefined, maxJobs: 3 }`, expected `{ gateCommand: 'npm test', maxJobs: 4 }`.
- (c): team-1 actual `{ provider: 'openai-codex', model: 'gpt-6.1-sol', thinking: 'high' }`, expected the worker's
  `{ provider: 'pi-claude', model: 'claude-opus-5-5', thinking: 'high' }`.
- (d): `boardDiffers` actual `true`, expected `false`.
- "R-208: the group fixture prints the seat steps …": the printed start had no `--workers 1`, so its line was not
  found (`order: false`).

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-222.fails`
(2026-12-14) → exit 0: the changed test file at `HEAD` `eaf63503` (`test/bin/limen-group-fixture.test.ts`) → 7 tests,
2 pass, 5 fail, the five named under "Failing before the change": the four R-222 tests (a)–(d) and "R-208: the group
fixture prints the seat steps by their sections of the docs, then the start tool's command, then the coordinator's
group start". The main session's gate, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-222.gate` → exit 0 (4178/4178, tools 872/872).

## Deviations from the ticket

The board (item 2 and test (d)) was not in the first version of the ticket. The implementer's `BLOCKED` raised it, and the
main session's answer added it as Decision 2. With that, there are no deviations. Not touched (`## Out of scope`): the
group module, the group start's checks, `checkTicketText`, and the seat's 8.1 repository.

## Unmeasured

- `unmeasured`: that a new fixture, on a seat with only the Max login, starts its group, runs every team, lets a team
  launch its worker, and lands through `limen group land` and its review with no hand fix. No M-NN of `plan.md` →
  `## Measurement` covers this. It is shown on the seat by the group steps of 9.2 (Decision 1: R-207's hold, R-213's
  steer and R-221's worker finding, each with a team's worker) and 9.3. M-15 (synthesis share) reads the group's final
  result there too, but it does not measure this change.
