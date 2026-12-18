<!-- PL: Wynik R-085 (szkic implementera, 18.12, przy f3e37a0c; dokończenie przebiegu przerwanego limitem o 06:48):
tabela starych nazw zniknęła z parsera, więc usunięte polecenie kończy się UNKNOWN_COMMAND, a usunięta flaga
BAD_ARGUMENT; `limen migrate` wypisuje linie tekstów projektu, które je nazywają, z obecnym poleceniem. Pomoc ma
podsumowania z Decyzji 1, linie narzędzi egress mieszczą się w 100 znakach, CHECKOUT_BEHIND nazywa przesuniętą gałąź,
a RUN_NOT_PASSED dla przebiegu "not run" nazywa krok z jego powodu. Skan T-18 w test/structure.test.ts i test słownika
są gotowe; testy z zakresu, tsc, biome i check.mjs przechodzą. Po bramce głównej sesji wpis `github ensure` zapisuje
swój argument root w pełni, bo rozwinięcie ROOT po zmianie typów parsera poszerzało `true` do boolean. -->

# R-085 outcome

## What was done

The earlier run (cut by the usage limit at 06:48) left 58 changed paths in the working tree. Each was read against
`## Change` and `## Decisions` 1 and 2; two of its edits were corrected (see "Corrections to the earlier run"), the
rest kept. The index holds only the two deletions of Change 1: `git rm src/old-names.ts` and `git rm
test/old-names.test.ts`. `src/project/removed-names.ts` is new and untracked.

1. **The table goes.** `src/old-names.ts` and `test/old-names.test.ts` are deleted. `src/parser.ts` reads no removed
   name or flag (the `Removed` schema part, `oldNext` and `removedFlagRefusal` go), `src/registry.ts` drops every
   `{ removed: … }` part and `COMMAND_NAMES`, `src/help.ts` counts a module's words by its schema alone,
   `REMOVED` leaves `SHARED_CODES` (`src/operation.ts`) and `docs/commands.md`. The table's other readers go with
   it: `hook/wake.ts` (`/limen <removed word>`), `src/runtime/engine.ts` (a removed engine is `ENGINE_UNKNOWN`, exit
   1) and `src/runtime/roles.ts` (a removed role is `ROLE_UNKNOWN`; `NameSource` moves here). New tests in
   `test/parser.test.ts` show `limen jobs` → `UNKNOWN_COMMAND`, `limen spawn --role worker` and `limen land --yes` →
   `BAD_ARGUMENT`, all exit 2; the tests of removed names in `test/cli/continue.test.ts`, `spawn.test.ts`,
   `seat-sweep.test.ts`, `ticket.test.ts` now assert the unknown command or flag.
2. **Migration report.** `src/project/removed-names.ts` holds its own list `REMOVED_NAMES` (every command and flag of
   the old table, each with what to use now) and `removedNameLines(root)`: for each file the index tracks below
   `CLAUDE.md`, `AGENTS.md`, `.agents/limen`, `docs` and `spec`, but `spec/features/done/` and
   `spec/features/dropped/`, one line `removed name: <path>:<line>: limen <name> (<instead>)` per line that names one,
   as `limen` followed by the command's words (a word that is no command, such as "Limen jobs", is no match). It writes
   nothing; only `src/job/migration.ts` imports it, so no parser reads the list. `MigrationReport.removedNames` is read
   in `validate` and again after the tickets step in `apply`; `reportLines` prints it after the map's lines.
   `trackedFiles` (`src/project/git.ts`) lists the index (`ls-files -z`). Fixture test: `test/cli/migrate.test.ts` →
   "limen migrate names each tracked line that names a removed command or flag, and changes none" (dry run and run,
   a false friend "Limen jobs" and `limen seat sweep`, the tickets' history and an untracked file skipped, every file
   byte-identical).
3. **The final help.** `src/registry.ts`: the summaries of `seat sweep`, `migrate` and `github connect` are Decision 1's
   words; `test/help.test.ts` (golden lines, and a new test of `limen github connect --help`) and the generated part
   of `docs/commands.md` follow.
4. **The seat tools' lines.** `seat/egress.ts`: the proxy's install line counts names and patterns through
   `listedHosts()`, which `seat/egress-proxy.ts`'s start line uses too ("… of listed hosts (names: N, patterns: M)");
   the install's proxy line and its `next:` line take two lines each; uninstall says one `removed <path>` per line and
   its summary on two lines; "no limen-egress-resolver.service was in place …" becomes "no entry on <socket>: no
   limen-egress-resolver.service was in place". `asAtHead` leaves `test/seat/egress.test.ts`, whose T-10 test now runs
   install twice and uninstall twice with two 32-character accounts and admits no line over 100 characters; a new T-10
   test of `test/seat/egress-proxy.test.ts` checks the start line at port 65535.
5. **Two refusals.** `CHECKOUT_BEHIND` (`checkoutNotFollowed`, `src/project/main-move.ts`) names `MainMove.branch`,
   which `mergeStep` (`src/job/landing.ts`) sets to land's target; the hold step and replay leave it `main`.
   `RUN_NOT_PASSED` for a run `not run` (`runRefusal`, `src/job/land-conditions.ts`) reads the run's reason through
   `notRunCauses` (`src/job/criteria-output.ts`, which now holds `ROOT_TOOLS`, the words the runner ends a refused
   command's reason with, and reads `GATE_SETTING` of `src/project/limits.ts`, the words of a limits file with no gate
   command): a refused Check names its change in the ticket and `limen ticket commit FNNN` in `next`; a refused or
   unset gate command names the owner's step through the owner channel, with the ready `limen ask --kind request` in
   `next` (T-21 (1)); both are followed by the continuation once the published copy holds the step (a continuation
   reads its ticket's criteria from the published copy again, `continuedTicket`, `src/job/continuation.ts`). Any other
   reason keeps `limen continue` and `limen show <id>`. No on-disk format changes.
6. **T-18's scan.** `test/structure.test.ts`: `OLD_WORDS` (plant, pulse, cabinet, doorbell, bell, keeper, each also
   with an s), `wordsOf` (camelCase and `_` split, so `planTicketMigration` is plan, Ticket, Migration), a scan of the
   identifiers, strings, templates, regular expressions and comments of every code file and every line of other files
   below `src/`, `hook/`, `seat/`, `bin/`, `templates/` and `test/`, and of `generalHelp()`. A site is allowed
   only inside a listed top-level holder, each with its reason: `OLDER_GITHUB_MARKER`, `OLDER_PROJECT_KIND`,
   `CUT_ROUTE` (now exported), `ROLE_COPIES`, `REMOVED_NAMES`, and the fixtures of older data `OLD_BOARD` and
   `printedProse` (`test/cli/migrate.test.ts`), `CUT_ROLE` (`test/cli/stats.test.ts`,
   `test/hook/communication.test.ts`), `REMOVED_ROLES` (`test/project/leftovers.test.ts`); and the two word lists
   `OLD_WORDS` and T-14's `METAPHORS`. A holder that holds no old word fails the scan (`unused`). A fixture test
   covers the scan itself. `test/templates.test.ts`: the glossary test (seat, land, wake), and T-18's package-text test
   leaves plant to the scan. Decision 2's renames: the demo ticket's text and every text that compares it ("The demo
   project has one ticket", "The project holds this one ticket"), the reviewer fixtures, the README text `project\n`,
   the synthetic test name of `test/registry.test.ts`, the place ids `project.*` of `test/spec/`, the Picture fixture
   ids `demo.project2`, `demo.project3`, `demo.to-project` (and `dataset-model.json`), the bell comment of
   `test/seat/alerts.test.ts`, and the folder prefixes `lim-project-` and `lim-project-write-`, which keep the 12 and
   18 characters of the old ones; the older-data values read `CUT_ROUTE` (`test/cli/migrate.test.ts`,
   `test/project/routes.test.ts`) or stand beside a named constant listed in the scan.
7. **Comments.** The comments of `hook/statusline.ts` and `src/runtime/pi-api.ts` that R-073 wrote or reflowed (`git log
   -S` names R-073 for each) break evenly and fit 120 columns; `PiFooter*` and `footer statusline` keep Pi's word.

### Corrections to the earlier run

- `src/registry.ts`: the earlier run had pulled `github ensure`'s root out into a new constant `ENSURE_ROOT`, which no
  part of the ticket asks for; it is back as at HEAD, with its root written out (deviation 7).
- `src/project/main-move.ts`: the comment of `MainMove` said the `next` of CHECKOUT_BEHIND names the branch; it is the
  message that names it. Reworded and rewrapped.

## Proof

Run at the working tree over `f3e37a0c`, by D-161 (a) the tests of the scope only (no gate, no `fails-before.mjs`):

| Command | Exit | Tests |
| --- | --- | --- |
| `npx tsc --noEmit` (AC-5) | 0 | — |
| `node --test --test-concurrency=4 --test-timeout=180000` on `test/structure.test.ts test/help.test.ts test/registry.test.ts test/parser.test.ts test/operation.test.ts test/templates.test.ts test/test-project.test.ts test/spec/front-matter.test.ts test/spec/ticket-migration.test.ts test/spec/tickets.test.ts test/project/git.test.ts test/project/routes.test.ts test/project/limits.test.ts test/picture/picture-model.test.ts test/seat/egress.test.ts test/seat/egress-proxy.test.ts test/hook/statusline.test.ts test/runtime/engine.test.ts test/runtime/roles.test.ts test/runtime/pi-api.test.ts test/runtime/pi-contract.test.ts test/job/criteria-runs.test.ts test/job/land-conditions.test.ts test/job/migration.test.ts test/references.test.ts test/seat/alerts.test.ts test/project/leftovers.test.ts` | 0 | 789 pass, 0 fail |
| the same on `test/cli/migrate.test.ts test/cli/land.test.ts test/job/landing.test.ts test/cli/abandon.test.ts test/cli/board.test.ts test/cli/continue.test.ts test/cli/seat-sweep.test.ts test/cli/spawn.test.ts test/cli/spec-fix.test.ts test/cli/stats.test.ts test/cli/status.test.ts test/cli/ticket.test.ts test/hook/communication.test.ts test/job/filing.test.ts test/hook/wake.test.ts` | 0 | 992 pass, 0 fail |
| AC-1's seven files are inside the two runs above | 0 | — |
| `git grep -n -w REMOVED -- src docs/commands.md` (AC-2) | 1 | no match |
| `git grep -n -F 'asAtHead' -- test/seat/egress.test.ts` (AC-3) | 1 | no match |
| `node bin/limen jobs` (AC-4) | 2 | `{"class":"usage","code":"UNKNOWN_COMMAND","next":"limen --help"}` |
| `npx biome check --error-on-warnings src hook seat test` (AC-6) | 0 | 473 files |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | — |

## Tests that failed before the change

The earlier run wrote the tests; they are in the tree. Their failure at `f3e37a0c` was shown here without touching the
repository's index or refs: `git archive f3e37a0c | tar -x` into a scratch folder, `node_modules` linked, `git init`
there (so `knownFiles` lists the files), the working tree's `test/` copied over it, and one change to HEAD's code:
`export` on `CUT_ROUTE` (`src/project/routes.ts`), since `test/cli/migrate.test.ts` imports it and would otherwise not
load (a load error is no failure for the expected reason). Then `node --test --test-name-pattern …` on each test:

- `test/parser.test.ts`, 3 tests, 3 fail: `limen jobs` gives `{"class":"usage","code":"REMOVED","next":"limen status
  --all"}` and "limen jobs was split into limen status --all, …" where `UNKNOWN_COMMAND` with `limen --help` and
  `unknown command "jobs"` are expected; `spawn --role worker` and `land --yes` give `REMOVED` where `BAD_ARGUMENT` is
  expected.
- `test/cli/migrate.test.ts`, "limen migrate names each tracked line …": 1 fail, both runs print no `removed name:`
  line where the four are expected.
- `test/help.test.ts`: 5 of 18 fail, the four golden help tests on "move older job records and tickets …" and "…,
  prune and retire daily; --install runs it every minute", and the `github connect --help` test on its summary.
- `test/seat/egress.test.ts` and `test/seat/egress-proxy.test.ts`: 5 of 54 fail: the proxy's start line "… of the
  listed hosts (names: 10, patterns: 1)" (102 characters at port 65535); install's last lines "… and tunnels port 443
  of 10 hosts" and the one-line `next:`; the T-10 test, whose 100-character check meets the proxy's and the `next:`
  lines of two 32-character accounts; uninstall's one-line `removed …` and summary; and "no … was in place, so no
  entry of it is on …".
- `test/cli/land.test.ts`, the three `RUN_NOT_PASSED` tests: 3 fail, each `next` is `limen show <id>` and the text
  names `limen continue` where the owner's request, `limen ticket commit F001` and the owner's gate request with their
  steps are expected.
- `test/job/landing.test.ts`, "CHECKOUT_BEHIND: a land onto another checked-out branch …": 1 fail, the message starts
  "main of <root> moved from …" for a land onto `feature`.
- `test/structure.test.ts`, "T-18: no code, package text or line of limen --help holds an old word, but the listed
  holders": 1 fail, `words` lists `keeper` in `OLD_NAMES` and `OLD_ROLES` of `src/old-names.ts` and in
  `test/old-names.test.ts`, and `unused` names `src/project/removed-names.ts: REMOVED_NAMES`. (In the copy `test/` is
  already the renamed one, so the plant values of HEAD's tests do not show; at HEAD itself they add to `words`.)
- Not failing before, by design: the scan's fixture test, "the old-word scan finds an old word in code and text with its
  holder, and skips a longer word", tests the scan function, which lives in the test file itself, so it passes on
  HEAD's code; and the glossary test of `test/templates.test.ts` checks a state HEAD's glossary already has (1 test, 1
  pass).

## Fails before

The main session's run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-085.fails` → exit 0, on the tree before Decision 3's one-line fix of `src/registry.ts`
(no test file changed with it); the new and changed test files copied over HEAD `f3e37a0c` ran there with
tests 1360, pass 1332, fail 28; 29 test files fail at HEAD, among them `test/parser.test.ts`, `test/help.test.ts`,
`test/cli/migrate.test.ts`, `test/cli/land.test.ts`, `test/job/landing.test.ts`, `test/seat/egress.test.ts`,
`test/seat/egress-proxy.test.ts` and `test/structure.test.ts`, as the section above names them. The main session's gate
after Decision 3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-085.gate` → exit 0, tests
4577/4577, tools 873/873.

## Deviations from the ticket

1. `docs/commands.md` changes outside its generated part and its `next` bullet too: the exit-code table's rows 1 and
   2 and the paragraphs on spawn's role flags, the label flag, the route flags, `land --yes` and `group start --team`
   named `REMOVED`; each now names the unknown flag or code (`BAD_ARGUMENT`, `ENGINE_UNKNOWN`, `ROLE_UNKNOWN`). AC-2
   needs no `REMOVED` left in the file; nothing else in those paragraphs changed.
2. `docs/groups.md:15` and `docs/setup.md:231`, `:234` still say `--team` and the route flags exit 2 with `REMOVED`;
   the ticket leaves `docs/` beyond `docs/commands.md`'s generated part and bullet to R-081 (planned, after R-085).
3. Uninstall's line "no limen-egress-resolver.service was in place, so no entry of it is on <socket>" is reworded to
   "no entry on <socket>: no limen-egress-resolver.service was in place", which fits 100 characters at the seat's
   socket path; the ticket names the line, not its words.
4. The scan's list holds no `OLDER_RUN_FIELDS`, `OLDER_COORDINATOR_ROLE` or `OLDER_GROUP_REGISTRATIONS`, which R-260's
   outcome names: they hold "lead", no word of T-18's scan, and the scan refuses a listed holder with no old word.
5. The list of removed names lives in its own module, `src/project/removed-names.ts`, which only the migration
   (`src/job/migration.ts`) imports, beside the migration's other project readers of `src/project/` (`owner-drift.ts`,
   `main-guard.ts`, `routes.ts`), rather than inside `src/job/migration.ts`.
6. Files outside the ticket's list that the change needs: `src/project/git.ts` (`trackedFiles`),
   `src/project/limits.ts` (`GATE_SETTING`), `src/job/criteria-runs.ts` (`ROOT_TOOLS` moved out),
   `src/project/routes.ts` (`CUT_ROUTE` exported for the tests, Decision 2), and the test files of Decision 2's renames.
7. `github ensure` (`src/registry.ts`, Decision 3) writes its optional root out (`positional: "root", type: "path"`),
   as the file's other optional positionals are, instead of `{ ...ROOT, optional: true, … }`: with `Removed` gone,
   `type` stands in both members of `Part` and tells them apart, and the spread gives the literal no own `type`, so tsc
   read it as a `Flag`, which has no `optional`, and widened `true` to `boolean` (TS2322 at 1399:23); behaviour and help
   text are unchanged (`npx tsc --noEmit` exit 0; `node --test test/registry.test.ts test/help.test.ts
   test/cli/github.test.ts` exit 0, 160 pass).
- Review round 1 note 1: Change 6 asks for a scan whose "fixture test fails before the change"; the fixture test tests a
  function defined in the test file, so it passes at HEAD, and the test that fails before is the real-tree scan ("T-18: no
  code, package text or line of limen --help …", on `keeper` in `src/old-names.ts`).

## Unmeasured

No change of this ticket has a metric in `plan.md` → `## Measurement`. `unmeasured` (no M-NN): what `limen migrate`
reports on the seat's real projects' text, which a deployment run shows.

## Open points

1. R-081: `docs/groups.md` and `docs/setup.md` (deviation 2), and the section "Migrate a project" of
   `docs/commands.md`, which the `next` bullet now links to and which does not yet describe the `removed name:` lines.
2. The reason of a run `not run` is read back by its words (`ROOT_TOOLS`, `GATE_SETTING`), held once each and shared
   by writer and reader; a structured cause in the record would change its format, which the ticket rules out.
3. In the owner's session, `/limen <removed command>` got the removal line from the table; it now toggles the wake
   display as every word but `on` and `off` does, and says so ("limen wake off" or "limen wake on",
   `registerLimenCommand`, `hook/wake.ts`). Whether an unknown word should toggle at all is outside this ticket.

4. Review round 1 note 2 (proven): a removed flag's pattern (`patternOf`, `src/project/removed-names.ts`) can span two
   commands on one line, so `limen migrate`'s report can name a flag of the wrong command; the report writes nothing.
5. Review round 1 note 6 (guessed): `apply` of `src/job/migration.ts` reads the removed names again after its writes, so
   a git failure there ends a migration whose writes are done with `GIT_FAILED`.
