<!-- PL: Wynik R-175 (A-106, D-234 (5)), zamknięty 7.12 przez `limen-rebuild-87` (bramka zielona, recenzja PASS): przy zainstalowanej regule egress (istnieje
/etc/limen-egress/rules.nft) narzędzie startu koordynatora odmawia powłoki bez którejkolwiek z siedmiu nazw proxy kodem
PROXY_NAMES_MISSING (wyjście 4), zaraz po wymaganiach systemowych i przed odczytem folderu projektu; komunikat wymienia
brakujące nazwy i plik reguł, a `next` to `exec bash -l, then <polecenie startu>`. Lista nazw pochodzi z jednego
miejsca, `PROXY_NAMES` w src/config.ts, a docs/seat/README.md opisuje nową odmowę. Trzy nowe testy padają na HEAD
i przechodzą po zmianie; zachowanie na seacie pozostaje niezmierzone do kroku 7.8. -->

# R-175 outcome

## Done

1. **Tests first** (Change 1), `test/seat/coordinator.test.ts` (38 tests at `d41fdfe0`, 43 now):
   - The fixture gets `rules`, an egress rules file in its own folder (`<fixture>/limen-egress/rules.nft`) that only
     the new helper `installRule` writes. `input()` gives it as `egressRulesFile`, so every earlier test runs with no
     rule installed and behaves as before. `PROFILE_PROXY` holds the seven names of the agents' profile with dummy
     values, written out in the test rather than imported, and `without()` drops names from an environment.
   - `PROXY_NAMES_MISSING: while the egress rules file exists, a shell that lacks proxy names exits 4 naming each and
     the file, with exec bash -l and the start next, and writes and runs nothing`: the test shell holds only
     `HTTPS_PROXY` and `NO_PROXY`. The first line starts with the code, the rules file and "5 proxy names:
     https_proxy, HTTP_PROXY, http_proxy, no_proxy, NODE_USE_ENV_PROXY;". The second line is
     `next: exec bash -l, then /usr/bin/node /opt/limen/seat/coordinator.ts start <project>`, and there is no third
     line. The runner gets no call, and no `.limen` folder exists in the project or in the home folder.
   - `PROXY_NAMES_MISSING: while the egress rules file exists, a shell that lacks any one of the seven proxy names
     exits 4 naming that one, and runs nothing`: each of the seven names is left out alone, and each start refuses
     with "lacks 1 proxy name: <that name>;". This proves R-175 Decision's "every one of the seven names is required".
   - `PROXY_NAMES_MISSING: the start checks the proxy names before it reads the project folder`: a folder that does
     not exist gets this refusal, not `BAD_PROJECT_ROOT`.
   - `while the egress rules file exists, a shell with all seven proxy names starts the coordinator`: exit 0, and the
     runner gets only `systemd-run`.
   - `with no egress rules file, a shell with no proxy name starts the coordinator`: exit 0, and the runner gets only
     `systemd-run`.
2. **`seat/coordinator.ts`** (Change 2):
   - `CoordinatorInput` gets `egressRulesFile`, and the entry point passes `EGRESS_RULES_FILE`, imported from
     `seat/egress.ts`. Importing that module runs nothing: its entry point checks `process.argv[1]`, and
     `seat/egress-proxy.ts` imports it in the same way.
   - `checkProxyNames(input, retry)` runs right after the requirements and before `namedRoot`, so before any folder
     is read. It refuses when `existsSync(egressRulesFile)` is true and a name of `PROXY_NAMES` is `undefined` in the
     shell's environment. The refusal is `SeatFailure(4, …, "exec bash -l, then <start command>")`. Its first line
     is `PROXY_NAMES_MISSING: the egress rule is installed (<file> exists), and this shell lacks <n> proxy name[s]:
     <names in the list's order>; the rule leaves the agents' account only the proxy that the names point at, and
     only a login shell reads the profile that exports them, so a coordinator started here would fail every turn`.
     A name counts as held when it is set, even to an empty value, which is how `proxyValues` and
     `coordinatorEnvironment` count it.
   - The module header lists the new step in the order of steps. The comment is re-wrapped to 120 columns, and its
     other text is unchanged.
3. **`src/config.ts`**: `PROXY_NAMES` is exported as `readonly ProxyName[]`. It stays the one list (T-25), and the
   tool filters it instead of keeping a copy. Its comment and the module header now name the start's use of it.
4. **`docs/seat/README.md`** → Coordinator → "When it refuses" (Change 3) describes the new refusal:
   - when it applies: while the egress rule is installed, which means `/etc/limen-egress/rules.nft` exists;
   - what triggers it: a shell that lacks any of the seven names of [Egress](#egress), such as a tab that Herdr
     restores after a reboot as a plain shell;
   - what it does: it exits 4 with `PROXY_NAMES_MISSING` before it reads the project's folder, names each missing
     name and the rules file, and gives `exec bash -l` and then the start again as the next step;
   - why it refuses, and that without the rules file the names are not needed.
5. **`START_ENTRY` and `test/registry.test.ts`** are unchanged. `PROXY_NAMES_MISSING` is a `SeatFailure` of the
   tool, not a `LimenError` of `src/`. `START_ENTRY` declares only the codes of `src/` that the start's path throws,
   and the T-28 (1) scan reads only `src/` and `hook/`. The tests that start with the code prove it.

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-175.fails
test/seat/coordinator.test.ts` → exit 0. The run is copied from that file below. The gate's private TMPDIR is shown
as `<gate TMPDIR>`, and long values are cut where `[…]` stands.

```
ℹ tests 43
ℹ pass 40
ℹ fail 3

test at test/seat/coordinator.test.ts:417:1
✖ PROXY_NAMES_MISSING: while the egress rules file exists, a shell that lacks proxy names exits 4 naming each and the file, with exec bash -l and the start next, and writes and runs nothing (55.043685ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: [ 0, false, undefined, undefined, [ [Object] ], true, true ],
    expected: [ 4, true, 'next: exec bash -l, then /usr/bin/node /opt/limen/seat/coordinator.ts start <gate TMPDIR>/limen-coordinator-tool-vlI4s5/project', '', [], false, false ],
  [the one actual call is systemd-run … --unit=limen-coordinator-<id>.scope … with HTTPS_PROXY and NO_PROXY only]

test at test/seat/coordinator.test.ts:441:1
✖ PROXY_NAMES_MISSING: while the egress rules file exists, a shell that lacks any one of the seven proxy names exits 4 naming that one, and runs nothing (123.145622ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
        [
          'HTTPS_PROXY',
  +       0,
  +       false
  -       4,
  -       true
        ],
        [
          'https_proxy',
  +       1,
  +       false
  -       4,
  -       true
        ],
  […] HTTP_PROXY, http_proxy, NO_PROXY, no_proxy and NODE_USE_ENV_PROXY as https_proxy: 1, false

test at test/seat/coordinator.test.ts:455:1
✖ PROXY_NAMES_MISSING: the start checks the proxy names before it reads the project folder (37.931926ms)
  AssertionError [ERR_ASSERTION]: BAD_PROJECT_ROOT: <gate TMPDIR>/limen-coordinator-tool-[…]/gone does not exist
  next: name the project's folder: /usr/bin/node /opt/limen/seat/coordinator.ts start <project folder>
    actual: [ 2, false ],
    expected: [ 4, true ],

fails-before: test/seat/coordinator.test.ts fail at HEAD (exit 1)
fails-before: exit 0
```

Each test fails because the change is missing. At `HEAD` the tool ignores the rules file, so the first start runs
Pi with exit 0. In the second test the first start registers this process as the live coordinator, so every later
start there gets `COORDINATOR_LIVE` (exit 1). In the third test the folder check runs first. The two tests of a start
that goes ahead pass at `HEAD`, because they describe today's behaviour, which the change keeps.

## Proof

All commands ran from the repository root on the laptop, on the final tree. Under D-161 (a) the full gate (AC-3)
was not run, because the main session runs it.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/seat/coordinator.test.ts` (AC-1) | 0 | 43 / 43 pass |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-175.fails test/seat/coordinator.test.ts` (AC-2) | 0 | at `HEAD`: 43, 40 pass, 3 fail |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings seat/coordinator.ts test/seat/coordinator.test.ts src/config.ts` (AC-4, with `src/config.ts`) | 0 | 3 files |
| `node --test test/config.test.ts` (the exported list) | 0 | 29 / 29 pass |
| `node --test test/registry.test.ts` (`START_ENTRY`, T-28 (1)) | 0 | 35 / 35 pass |
| `node --test test/structure.test.ts` | 0 | 84 / 84 pass |
| `node --test test/references.test.ts` (identifiers in comments) | 0 | 4 / 4 pass |
| `node --test test/boundary.test.ts` (test names, comments) | 0 | 43 / 43 pass |
| `node --test test/seat/egress.test.ts` (the imported module) | 0 | 31 / 31 pass |
| `node --test test/cli/replay.test.ts` (reads `docs/seat/README.md`) | 0 | 16 / 16 pass |
| `node adrian-rebuild/tools/check.mjs` (AC-4) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | — |

## Deviations

None from Changes 1–3. The `next` line is the ticket's text, `exec bash -l, then <start command>`, word for word,
although the tool's other refusals say "then run <command>".

## Unmeasured

- `unmeasured`: on the seat, a coordinator started in a Herdr tab that is not a login shell exits with
  `PROXY_NAMES_MISSING` and `exec bash -l` as its next step, and a coordinator started after `exec bash -l` answers.
  `plan.md` → `## Deployment` 7.8 checks this. No M-NN of `## Measurement` names it.
- `unmeasured`: whether the agents' account can see `/etc/limen-egress/rules.nft` on the seat (ticket → Risk 2).
  `writeRules` makes the folder under root's umask, and `existsSync` reads a folder the account cannot pass through
  as no rule, which lets the start go ahead as today. Step 7.8 shows which case holds.

## Open points

1. Settled: the main session added the new step to both lists below (`ticket.md` → `## Decisions`), and fixed
   `docs/setup.md`'s words after review round 1, note 3. As drafted: two lists of the start's checks did not name the
   new step, because Change 3 names only "When it refuses":
   `docs/setup.md` → "Start a coordinator in a Herdr pane" lists the tool's steps "In order", and
   `docs/seat/README.md` → Coordinator → "What it does" lists its checks. One line in each would make both lists
   complete. Whether to add them, or to rule that "When it refuses" is enough, is the main session's decision.
2. `existsSync` treats a rules file it cannot see as absent (Risk 2), so on such a seat the check never fires. The
   alternative is a `stat` that ends the start with exit 4 on `EACCES`, which would instead refuse every start on
   that seat. The ticket's Risk describes the first, so the first is built.
3. A name set to an empty value (`HTTPS_PROXY=`) counts as held, because the check is about the name, as the ticket
   puts it, and `proxyValues` counts it the same way. A profile that exports empty values would still start a
   coordinator that cannot reach the model.

## Main session's runs

- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-175.fails
  test/seat/coordinator.test.ts` → exit 0 (3 of 43 fail at `HEAD`, the three `PROXY_NAMES_MISSING` tests).
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-175.gate` → exit 0 (3159/3159, the tools'
  tests 797/797).
- Review: round 1 `PASS` (`review.md`).
