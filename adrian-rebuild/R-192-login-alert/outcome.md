<!-- PL: Wynik R-192: poll użycia zapisuje przy TOKEN_EXPIRED czas wygaśnięcia `expiredAt`
w `usage.json`, a jako następny krok każdej awarii loginu podaje polecenie odnowienia (plik wykonywalny Claude Code z
instalacji roota, z `bin.claude` jego package.json, z `auth login`, w powłoce logowania konta). Alerty czytają
`usage.json` obok rejestru i wysyłają `seat login <KOD>`: cztery kody od razu, raz na serię awarii, a TOKEN_EXPIRED
dopiero, gdy job albo koordynator ruszył po wygaśnięciu i 5 minut później token jest wciąż ten sam. Nowe testy padały
przed zmianą (fails-before: 27 z 139), bramka sesji głównej zielona (3640/3640), recenzja PASS w rundzie 1 z czterema
uwagami przyjętymi z powodem. Stan: zamknięty. -->

# R-192 outcome

## What was done

- Change 1, `src/project/provider-usage.ts`: `UsageFailure` gains the optional `expiredAt` (an ISO time).
  `usageFailureOf` accepts the three fields `code`, `detail` and `expiredAt`, reads `expiredAt` with
  `optional(isoTime)`, and leaves the key out when the file has none, so a file written before this ticket reads as
  before. The type's comment says that only `TOKEN_EXPIRED` sets it; the format's comment says the field came later,
  as an optional field, and the format stays version 1. The module's header names the alerts as a reader of the
  failure.
- Change 2, `seat/usage-poll.ts`:
  - `LOGIN_CODES` (exported, with the type `LoginCode`) names the five login codes of exit 4 in one place: the poll's
    `loginFailure` takes only a `LoginCode`, and the alerts import the list (T-25 (1)). `TOKEN_REFUSED` now goes
    through `loginFailure` too.
  - A `TOKEN_EXPIRED` failure carries `expiredAt`, the instant its detail names (`new Date(expiresAt).toISOString()`),
    and the run writes it into `usage.json` (`keptFailure`). No other failure writes it.
  - `PollFailure` loses its `next` field: the next step follows from the exit class. Exit 3 keeps `AGAIN`. Exit 4 gets
    `renewal(input.claudeCode)`: `log in to Claude Code on this account: as this account, in a login shell (bash -l,
    so its profile sets the proxy names), run <executable> auth login and open the link it prints`. `<executable>` is
    `join(<package folder>, <bin.claude>)`, read from the package.json in Claude Code's package folder. A package.json
    that does not read is named in the step, after `its path is unknown:`, in place of the path.
  - The input gains `claudeCode`, Claude Code's package folder; the entry point gives `engineInstall().claudeCode`, so
    the seat's line names `/opt/limen-engine/node_modules/@anthropic-ai/claude-code/bin/claude.exe`. The header names
    R-192.
- `src/platform/engine-install.ts` and `seat/engine-setup.ts` (see Deviations): the validator `claudeEntry` of the
  `bin.claude` entry moves from the seat tool to the engine-install module and is exported. The seat tool imports it.
- Change 3, `seat/alerts.ts`:
  - `EVENTS` gains `{ from: "usage", kind: "login", event: "login" }` (type `UsageEvent`), with its reason in a
    comment.
  - `RENEWAL_GRACE = 5 * 60_000`, with the reason in its comment: Claude Code renews an expired token before its first
    request, and the poll reads every 2 minutes.
  - `Scan` gains `work`: the `startedAt` and `finishedAt` of every job record the run read (`projectAlerts`).
  - `loginAlerts(scan, now)` reads `usageFile(dirname(registry))` for each registry the run read, with `readUsage`. A
    missing file holds none. A reading that does not read is a problem, `cannot read the usage reading <path>: …`,
    which fails the run (exit 4) after the other alerts go. A failure whose code is in `LOGIN_CODES` gets an
    occurrence from `loginOccurrence`. An alert is `alertLine(SEAT_PROJECT, "login", code)`, keyed by
    `<path>/<code>/<occurrence>/login`:
    - `NO_CREDENTIALS`, `CREDENTIALS_UNREADABLE`, `NO_TOKEN` and `TOKEN_REFUSED`: the occurrence is the reading's
      `readAt`, or `none`, so the alert rings once per run of failures.
    - `TOKEN_EXPIRED`: the occurrence is `expiredAt`, but only when `workAfter` finds engine work, so the alert rings
      once per token. A reading with no `expiredAt` rings nothing. `workAfter` returns true when a record time in
      `scan.work`, or else the `startedAt` of a registered project's last coordinator registration
      (`lastRegistration`), lies in `(expiredAt, now − RENEWAL_GRACE]`. The registrations are read only when no record
      settles it. A registration that does not read is named in the run's problems.
    - Any other code (the poll's exit-3 codes) rings nothing.
  - The login alerts go with the report's alerts through `sendUnreadAlerts`, as seat-wide news (A-054 does not hold
    them back).
  - `grantsOfRegistries` adds the folders above `usageFile(dirname(registry))` to the `--x` set. They are the folders
    above the report of foreign work, so the set gives the same grants and no seat install runs again. The comments of
    `grantsOf` and `SEAT_PROJECT` and the module's header name the new event and source.
- Change 4, tests:
  - `test/project/provider-usage.test.ts`: 2 new tests. (1) A failure with `expiredAt` reads back the same, and a file
    whose failure has none reads too. (2) BAD_DATA: an `expiredAt` that is a number is refused with
    `failure.expiredAt: expected an ISO time, got 1764590400000`.
  - `test/seat/usage-poll.test.ts`: the fixture gets a Claude Code package folder
    (`engineInstallAt(<tmp>/engine).claudeCode`) with `{"bin":{"claude":"bin/claude.exe"}}`. The `LOG_IN` prefix of
    the existing loop is now the start of the renewal step. New tests: (1) one test per exit-4 case (6 cases): the
    next line is exactly `next: log in … run <folder>/bin/claude.exe auth login and open the link it prints`. (2) A
    login failure with no package.json names `its path is unknown:` and the file. (3) TOKEN_EXPIRED writes `expiredAt`
    equal to the expiry its detail names.
  - `test/seat/alerts.test.ts`: 14 new tests, all titled `login: …`. (1) The four immediate codes each ring once over
    two runs (4 tests). (2) A refused login rings again after a newer `readAt`. (3) TOKEN_EXPIRED with work only
    before the expiry (a job and a coordinator registration) rings nothing. (4) A job started after the expiry, more
    than the grace ago, rings once over two runs. (5) A job that started before and finished after the expiry rings
    once. (6) A job started 2 minutes ago rings nothing, and the same reading rings at a run time 4 minutes later.
    (7) A coordinator registration after the expiry rings once. (8) A registration that does not read is named, and
    the run exits 4. (9) A reading with TOKEN_EXPIRED and no `expiredAt` rings nothing. (10) ENDPOINT_UNREACHABLE rings
    nothing. (11) A reading that does not read is named, the run exits 4, and the failed-job line still goes.
- Change 5, docs:
  - `docs/seat/README.md` → Alerts: the list names `seat login <CODE>`. A new paragraph says when each code rings,
    gives the renewal command as the poll prints it, and says that the journal names the same command. The run's
    paragraph names the usage reading among what it reads.
  - `docs/seat/README.md` → Sweep: `usage.json` keeps an expired token's `expiredAt`. An expired or refused login
    needs the command the journal names.
  - `docs/seat/agent-setup.md` phase 4 (A-108's location): a new bullet. The login has a time limit, and the alerts
    ring `seat login <CODE>` when it is gone. It gives the renewal command as `WORKER` in a login shell.
  - `docs/seat/agent-setup.md` phase 6: the list of what the alerts send gains the lost login.

## Proof

From the repository root, on 2026-12-09, after the last change. D-161 (a): the tests of the scope, tsc, `check.mjs`
and Biome; the main session runs the full gate.

- AC-1: `node --test test/project/provider-usage.test.ts` → exit 0; 15 tests, 15 pass, 0 fail.
- AC-2: `node --test test/seat/usage-poll.test.ts` → exit 0; 29 tests, 29 pass, 0 fail.
- AC-3: `node --test test/seat/alerts.test.ts` → exit 0; 95 tests, 95 pass, 0 fail, 0 skipped.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-192.fails` → exit 0 (see
  `## Fails before`).
- AC-6: `npx biome check --error-on-warnings src/project/provider-usage.ts seat/usage-poll.ts seat/alerts.ts
  seat/engine-setup.ts src/platform/engine-install.ts test/project/provider-usage.test.ts test/seat/usage-poll.test.ts
  test/seat/alerts.test.ts` → exit 0, 8 files, no fixes. `node adrian-rebuild/tools/check.mjs` → exit 0, 0 errors.
- AC-7: `git grep -n "RENEWAL_GRACE" -- seat/alerts.ts` → exit 0 (the constant at line 105, its two references in
  comments).
- The modules the move of `claudeEntry` touches, and the scans: `node --test test/seat/engine-setup.test.ts
  test/references.test.ts test/structure.test.ts test/config.test.ts test/platform/*.test.ts` → exit 0; 253 tests,
  253 pass, 0 fail. The tests that read the changed docs or registries: `node --test test/templates.test.ts
  test/limit-registry.test.ts test/seat/coordinator.test.ts test/cli/replay.test.ts` → exit 0; 83 tests, 83 pass,
  0 fail.
- `npx tsc --noEmit` → exit 0, no output.
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, 44 files, no fixes.
- AC-4, the main session's run: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-192.gate` →
  exit 0; 3640 tests, 3640 pass, 0 fail; the tools' tests 800/800.

## Fails before

The main session's own run (protocol step 4) gave the same: `fails-before.mjs` → exit 0, 139 tests, 112 pass, 27
fail, the same 27 as the implementer's run below.

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-192.fails` → exit 0. It found the
three changed test files and ran them at HEAD: 139 tests, 112 pass, 27 fail. The 27 that fail:

- `test/project/provider-usage.test.ts` (2): the new tests. At HEAD the validator refuses the field:

  ```
  ✖ a failure with its expiredAt reads back the same, and a file whose failure has none still reads
    LimenError: …/usage.json: failure.expiredAt: expected one of the fields code or detail, got "2026-12-01T11:30:00.000Z"
  ✖ BAD_DATA: a failure whose expiredAt is no ISO time reads as the typed error that names the field
    + '…/usage.json: failure.expiredAt: expected one of the fields code or detail, got 1764590400000'
    - '…/usage.json: failure.expiredAt: expected an ISO time, got 1764590400000'
  ```

- `test/seat/usage-poll.test.ts` (14): the 6 exit-4 cases of the existing loop (the next line is only `next: log in
  to Claude Code on this account`), the 6 new next-step tests, the package.json test, and the `expiredAt` test:

  ```
  ✖ TOKEN_EXPIRED: a run with a token past its expiresAt records that instant as the failure's expiredAt
      code: 'TOKEN_EXPIRED',
      detail: 'the token of …/.credentials.json expired at 2026-12-01T11:00:00.000Z, and the poll does not refresh it',
  -   expiredAt: '2026-12-01T11:00:00.000Z'
  ```

- `test/seat/alerts.test.ts` (11): every new test that expects a ring or a named problem. At HEAD no run sends a
  login line or reads `usage.json`:

  ```
  ✖ login: a usage reading that failed with NO_CREDENTIALS sends one seat login line, and a second run sends nothing more
    + []
    - [ 'seat login NO_CREDENTIALS' ]
  ✖ login: a usage reading that does not read is named, and the run exits 4 after its other alerts
    0 !== 4
  ```

  Three alerts tests pass at HEAD: TOKEN_EXPIRED with work only before the expiry, TOKEN_EXPIRED with no
  `expiredAt`, and ENDPOINT_UNREACHABLE. They guard against rings that must not happen, and the ticket names them. The
  grace test pairs its quiet run with a ring 4 minutes later, so it fails at HEAD.

## Deviations from the ticket

- `src/platform/engine-install.ts` and `seat/engine-setup.ts` are not named in `## Change`. Change 2 makes the usage
  poll a second reader of `bin.claude`. The seat tool's local validator `claudeEntry` therefore moves to the module
  that owns the engine's paths (T-25 (2), Rules: T-25 (1)), and both now import it. The seat tool behaves the same,
  and its tests pass.
- In `seat/alerts.ts`, `grantsOfRegistries` also adds the folders above the usage reading to the traverse set. The
  ticket says that the reading is read "as the report of foreign work is" and that the install already grants the
  rights. The folders are the same, so the grants do not change. This line keeps the reading's passage from depending
  on the report's place.
- The ticket lists more tests than it requires, and three tests here are extra: a refused login that rings again
  after a newer `readAt` (the key), a job that started before the expiry and ended after it (`finishedAt`), and a
  registration that does not read while an expired token is weighed (T-01).
- The poll's `PollFailure` no longer carries `next`. The next step follows from the exit class (4: the renewal, read
  from the package.json after the file is written; 3: `AGAIN`). So a package.json that does not read never stops
  `usage.json` from being written.

## Unmeasured

- The alert on the seat: unmeasured here. This covers ntfy delivery from the alerts account, the alerts account's
  read of the real `usage.json` through the granted passage, a real token's expiry, Claude Code's renewal within the
  grace, and the renewal command on the seat's install. No `plan.md` → `## Measurement` ID covers it. Seat step 8.3
  provokes it (the ticket's Risk).

## Open points

- Engine work counts across the seat, not per agents' account. Every registered project's records and registrations
  count for every usage reading the run reads. On a seat with one agents' account, as now, the result is the same. With
  several such accounts, work on one account could make another account's idle expired token ring. The ticket's rule
  does not say which, so I followed its wording.
- A coordinator registration counts even when the coordinator sent no request after it started (the ticket's rule).
  As the Risk says for a job that fails before its first turn, this may ring for a login that would have renewed.
- `docs/jobs.md:199` still says only "log in to Claude Code on the account" for exit 4. The ticket's docs list does not
  name that file, and the sentence stays true. It links to neither the alerts nor the renewal command.
- Review round 1's notes, accepted by the main session (`review.md` → Round 1): a job's `startedAt` is written at
  spawn, so a job that waits in the start queue, or one abandoned from it, counts as engine work although Claude Code
  never ran for it (note 1); a job can rewrite `~/.limen/usage.json` and ring the line again with each new key, the
  same account's exposure as `foreign-work.json`, and no text of the file reaches the relay (note 2); a reading left
  stale by a stopped `limen-usage.timer` still rings once work is past the grace, which seat step 8.3 uses (note 3).
  No ticket rewrites this part; a later ticket that does weighs notes 1 and 3 against seat step 8.3's reading.
