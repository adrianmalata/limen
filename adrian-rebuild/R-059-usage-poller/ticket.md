<!-- PL: Ticket R-059 (po podziale D-174): jeden poller endpointu zużycia subskrypcji. Timer użytkownika konta agentów
co 2 minuty uruchamia `seat/usage-poll.ts`, który zapisuje odpowiedź do `~/.limen/usage.json` atomowo; krok wznowienia
po limicie i zwolnienie zaległej pobudki biorą z tego pliku reset, gdy tekst błędu go nie podał (A-016 (4), D-165).
Status line (R-125) i setup dzwonka (R-126) są poza zakresem. Stan: w nocy 1.12 aktywny przy `c21d4db`; po `BLOCKED`
implementera dwie domyślne decyzje nocy (Decision 6: nagłówek ≤ 100 znaków wg T-10; Decision 7: odczyt sprzed
zatrzymania joba nie wznawia go) dla świeżego implementera; po recenzji poprawki F1–F5 (Decisions 8 i 9); zamknięty
w nocy po rundzie 3 (PASS). -->
# R-059 One usage poller: a user timer writes `usage.json` and the quota resume reads it

## Problem

A job stopped by the subscription limit whose error text names no readable reset is never resumed, and a coordinator
wake owed on such a limit waits a fixed hour, because nothing reads the usage endpoint that A-016 (4) names.

Sources (each quoted as decided):
- A-016 Decision: "(1) … The reset time is read only from the provider's error field in the engine result, never from
  model text. … (4) If the message is unreadable: try hourly via the usage endpoint (shared poller, A-047) and notify
  me once. (5) At most 3 quota resumes per job; then `failed`, kind `quota-exhausted`, and the bell."
- A-047 Decision (the poller half; the status line is R-125's, the doorbell's files R-126's, D-174): "One shared
  poller of the usage endpoint serves the status line and A-016 (4), with one request budget (the endpoint accepts
  about one request per 2 min per account)."
- D-165: "one systemd user timer on the agents' account runs `seat/usage.ts` every 2 minutes, which writes the usage
  endpoint's answer to `usage.json` atomically; the status line and Limen's quota resume (A-016 (4)) only read that file
  and check its age. Rejected: (b) the status line's lock-and-cache moved to `seat/` and called by Limen too".
- D-174: R-059 is "One usage poller: a user timer writes `usage.json` and the quota resume reads it" (A-016 (4), A-047,
  D-165; deps R-020, R-034; step 5.18's poller half); R-125 takes the status line and R-126 the doorbell's setup, its
  units, D-107's deploy gap and the six `LIMEN_GITHUB_*` exceptions.
- D-097 (5) (b): "a `quota` job with `resetAt` `null` is not resumed until R-059's hourly reading …, and A-016 (4)'s
  »notify me once« is the existing alert `failed:quota`"; (h): the sweep releases an owed wake "one hour after `since`
  when no reset was read" (`docs/jobs.md:177`).
- D-010: seat tools are TypeScript; units call `node /opt/limen/seat/<tool>.ts` by absolute path; units are generated
  from typed definitions with golden tests; deploy runs `systemd-analyze verify`.
- T-02: exit codes are failure classes (0 success; 1 refusal, a normal state; 3 transient: the network, a rate limit;
  4 environment: the file system, permissions; 5 internal). T-25 (1): one module owns each file. T-27 (2): data read
  from outside goes through the validators of `src/boundary.ts`. T-13: code and comments in English.

Facts at `cb5fee1` (`evidence/inventories/R-059.md`, read at `6e7f65a`; the files below did not change since):
- The endpoint as today's status line calls it (`docs/seat/statusline.ts:154-178`): `GET
  https://api.anthropic.com/api/oauth/usage`, headers `Authorization: Bearer <token>` and `anthropic-beta:
  oauth-2025-04-20`, a 10 s timeout; the token is `claudeAiOauth.accessToken` of `~/.claude/.credentials.json` of the
  account that runs it, given up when `claudeAiOauth.expiresAt` (epoch ms) is past; no refresh. Parsed fields:
  `five_hour.utilization` (a percentage, shown rounded at `:237-247`), `five_hour.resets_at` (ISO), and
  `seven_day.utilization`; `seven_day.resets_at` is not read. No recorded response exists in the repository.
- The seat folder is `seatDir()` = `~/.limen`, moved by the test knob `LIMEN_HOME` (`src/project/seat.ts:8-10`).
- The resume: `quotaResume` gives `at: null` when `failure.resetAt` is null (`src/job/quota.ts:32`); `dueResumes`
  needs `resume.at !== null` (`src/runtime/resuming.ts:72`); `owedWakeDue` releases an owed wake with a `null` reset
  `NO_RESET_MS` (one hour) after `since` (`src/job/quota.ts:11-12`, `:66-68`), called only at
  `src/runtime/resuming.ts:155` and `:160`; the resume's task says "The limit reset at ${record.failure?.resetAt ??
  "an unknown time"}" (`src/runtime/resuming.ts:144`). `quotaRings` rings `failed:quota` at once for a `null` reset
  (`src/job/quota.ts:52-56`) and runs in the alerts, on another account that reads records only.
- The sweep's user units: `sweepUnits` (`src/platform/systemd-units.ts:54`), placed by `installSweepUnits` (`:188`)
  and removed by `uninstallSweepUnits` (`:213`), run by `limen seat sweep --install/--uninstall`; `sweepLines`
  (`src/project/summary.ts:221`) is `limen status`'s "Sweep not working" and `limen seat sweep --status`; deploy
  renders and verifies them from the new checkout (`seat/sweep-units.ts`).
- `src/job/usage.ts` exists, so a `seat/usage.ts` breaks the unique-basename test (`test/structure.test.ts:19-31`);
  `usage-poll` and `provider-usage` are free basenames.
- Seat tools share `SeatFailure` and `SeatOutcome` (`seat/tool-outcome.ts:10-23`) and the entry pattern of
  `seat/sweep-units.ts:57-69` (run only when executed, never when imported).

## Change

1. `src/project/provider-usage.ts` (new), the one module of `usage.json` (T-25 (1)): its path `join(seatDir(),
   "usage.json")`; its format, version 1: `{ "version": 1, "attemptedAt": <ISO>, "failure": null | { "code": <string>,
   "detail": <string> }, "readAt": <ISO> | null, "windows": { "fiveHour": <window> | null, "sevenDay": <window> | null
   } }`, a window `{ "utilization": <number ≥ 0>, "resetsAt": <ISO> | null }`; its writer, through
   `src/atomic-write.ts`; its reader, through `src/boundary.ts` (`parseJson`), which gives undefined when the file is
   missing and the typed `BadData` when it does not parse; and `usageReset(reading, now)`: null unless `readAt` is at
   most `USAGE_FRESH_MS` (10 minutes) before `now`; else the latest `resetsAt` among the windows whose `utilization` is
   100 or more, null when one of them has no `resetsAt`, and `readAt` when none is at 100 (the limit is over as of
   that reading).
2. `seat/usage-poll.ts` (new), the timer's tool, with subcommand `run` only, in the pattern of `seat/sweep-units.ts`: a
   pure `runUsagePoll(input): Promise<SeatOutcome>` whose input holds the credentials path, the fetch function, the
   clock and the seat folder; the entry point gives `homedir()`'s `.claude/.credentials.json`, the global `fetch` and
   `Date.now`. One run reads the credentials file through `src/boundary.ts`, sends the one request above, parses the
   answer's `five_hour` and `seven_day` objects (`utilization` required, `resets_at` optional, so `seven_day`'s is read
   when present), and writes the file: on success `attemptedAt` = `readAt` = now, `failure` null and the new windows;
   on any failure `attemptedAt` = now, the failure, and the `readAt` and windows of the file before (null and nulls
   when there was none or it did not read). Its line on stdout names the two utilizations and resets, or the failure
   and the age of the reading kept. Failure classes (T-02), each with its code and next step: no credentials file, an
   unreadable one, no token, an expired token, or an answer 401 or 403, 4, as `github poll`'s credential failures
   (`docs/commands.md:19`; next: log in to Claude Code on this account); the network, the timeout, 429, 5xx, any
   other status, or an answer without the required fields, 3. The token never appears in the file, on stdout, on
   stderr or in an error's message.
3. Units, in `src/platform/systemd-units.ts`: `USAGE_SERVICE` = `limen-usage.service` (oneshot, `ExecStart=/usr/bin/node
   <package root>/seat/usage-poll.ts run`, `TimeoutStartSec=60`) and `USAGE_TIMER` = `limen-usage.timer`
   (`OnBootSec=1min`, `OnUnitActiveSec=2min`, `AccuracySec=1s`, `WantedBy=timers.target`), with the sweep units'
   header. `installSweepUnits` places, verifies and enables both pairs, `uninstallSweepUnits` disables and removes both,
   and `seat/sweep-units.ts` renders and verifies all four; their output lines name the four units.
4. The resume, in `src/job/quota.ts` and `src/runtime/resuming.ts`: `quotaResume(record, usage)` and `owedWakeDue(owed,
   usage)` take the reset `usageReset` gave (null when none), used only where the record's own reset is null:
   `at` = that reset + 5 minutes; an owed wake is due 5 minutes after it, else one hour after `since` as today. The
   record's `failure.resetAt` and `owedWake.resetAt` stay the provider's text only (A-016 (1)); nothing is written into
   a record. `resumeAfterQuota` reads the file once per call; a missing, unreadable or stale file is today's rule, and
   an unreadable one also adds a line naming it. The resume's task names the reset it used, and that it came from
   the usage reading when it did. `src/job/wake-text.ts` and the alerts keep calling without a reading.
5. `limen status` and `limen seat sweep --status`: a `usageLines()` beside `sweepLines()`, "Usage not read (N); a job
   stopped by the limit with no reset time waits for the hourly rule until each is fixed:", with the lines
   `limen-usage.timer is not active` (install the sweep) and `limen-usage.service failed` (read its journal), in
   `sweepLines`'s form.
6. Texts that named R-059 as the reader to come: the comment of `src/job/record.ts:1096-1101` and the test comments of
   `test/job/record.test.ts:226`, `test/job/wake-text.test.ts:59` and `test/runtime/resuming.test.ts:106` name the usage
   reading of `src/project/provider-usage.ts`; the six `until: "R-059"` of `src/config.ts:124-149`, the expected
   values of `test/config.test.ts:195-200`, `docs/commands.md:196` and the comment of `seat/tool-outcome.ts:5` name
   R-126 (D-174).
7. Docs: `docs/jobs.md` → "Subscription limit" (a job and an owed wake with no reset in the text take the reset of a
   usage reading at most 10 minutes old); `docs/seat/README.md` → "Sweep" (the install also writes the usage units;
   `~/.limen/usage.json`; the status line keeps its own poll until R-125); `docs/commands.md` where it lists what `limen
   seat sweep --install` writes.
8. Tests: `test/project/provider-usage.test.ts` (new): the format's round trip, a stale, missing and unreadable file,
   and `usageReset`'s rules; `test/seat/usage-poll.test.ts` (new): a run with a fake fetch answering a recorded-shape
   fixture of the fields above writes the file and its line, the request's URL and headers, each failure class with
   the earlier reading kept, and no token in the file or the outcome; `test/platform/systemd-units.test.ts`: the golden
   texts of both usage units; `test/cli/sweep.test.ts`: install and uninstall handle four units; `test/seat/deploy.test.ts`:
   the verification renders four; `test/runtime/resuming.test.ts`: a `quota` job with a `null` reset is resumed 5
   minutes after a fresh reading's reset, not with a stale one, and an owed wake with a `null` reset is released by a
   fresh reading; `test/cli/status.test.ts`: the "Usage not read" lines.

## Out of scope

- The status line, its own poll and lock, its files in `~/.pi/agent/` and loading it only in coordinators (R-125).
- The doorbell's setup script and units in TypeScript, `poller.env`, R-044 OP 9's grants and D-107's deploy gap
  (R-126); this ticket only renames their `until`.
- The proxy of the agents' account: the poll reaches the endpoint directly until R-056 gives the account's network
  users the proxy (D-175; R-056 depends on this ticket, `## Decisions` 5).
- The alerts: `failed:quota` still rings at once for a `null` reset (D-097 (5) (b)); the alerts' account cannot read the
  agents' `~/.limen`.
- A usage poller for the research account (R-078).

## Acceptance

- AC-1: `node --test test/project/provider-usage.test.ts` → exit 0.
- AC-2: `node --test test/seat/usage-poll.test.ts` → exit 0.
- AC-3: `node --test test/runtime/resuming.test.ts` → exit 0.
- AC-4: `node --test test/platform/systemd-units.test.ts` → exit 0.
- AC-5: `node --test test/cli/sweep.test.ts` → exit 0.
- AC-6: `node --test test/cli/status.test.ts` → exit 0.
- AC-7: `node --test test/seat/deploy.test.ts` → exit 0.
- AC-8: `node --test test/config.test.ts` → exit 0.
- AC-9: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-059.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-10: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-059.gate` → exit 0.
- AC-11: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-12: `git grep -n -e 'R-059' -- src/config.ts src/job/record.ts seat/tool-outcome.ts test/config.test.ts
  test/job/record.test.ts test/job/wake-text.test.ts test/runtime/resuming.test.ts docs/commands.md` → exit 1.
- AC-13 (judgment): the endpoint is called by one unit on a 2-minute timer and by nothing else in `src/`, `hook/` or
  `seat/`; a reset from the usage reading is used only where the provider's text gave none and only from a reading at
  most 10 minutes old; no record field holds it; the OAuth token reaches only the request's header.

## Migration

None on disk: `usage.json` is a new file, and no record, job folder or project file changes. The seat installs the new
units by running `limen seat sweep --install` again on the agents' account (deploy writes no home), step 5.18.

## Risk

- The answer's shape is known only from today's status line; the fixture is built from those fields, and step 5.18
  compares one real answer's field names with it. A window the answer holds beyond `five_hour` and `seven_day` (for
  example a model-specific weekly one) is not read, so a job stopped by it may be resumed early; that resume stops on
  the limit again and counts toward the 3 of A-016 (5).
- Until R-125 the status line keeps its own poll every 60 s beside this timer, so the account would exceed the
  endpoint's budget; both reach the seat together at a0.5.0 (D-174), so the seat never runs both.
- An expired token stops the readings until Claude Code on the account refreshes it; the resume then falls back to
  today's rules and `limen status` says why.

## Rollback

`git revert $(git log --format=%H --grep='^R-059:' adrian-rebuild --)`; on the seat, `limen seat sweep --install` again
writes the sweep units only, and the usage units stay until `systemctl --user disable --now limen-usage.timer` and their
files are removed by hand; `~/.limen/usage.json` is then unused.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-58`; the main session's readings of the
inventory's open points that D-174 left to R-059, none of them taste):
1. The file lives in the seat folder `~/.limen/usage.json` (`seatDir()`, test knob `LIMEN_HOME`), where both readers
   run as the agents' account: the sweep's step and, after R-125, the coordinator's status line (open point 1).
2. The tool reads its own account's login and never refreshes it; a failed read keeps the last good windows and records
   why, so a reader knows the reading's age from `readAt` (open points 2, 3).
3. The resume takes a reset from a fresh reading at each step instead of writing it into the record, because A-016 (1)
   keeps the record's reset to the provider's text; "fresh" is at most 10 minutes, five periods of the timer; A-016
   (4)'s "try hourly" was a budget for a poll Limen made itself, and the shared timer reads every 2 minutes at no cost
   to the resume (open points 4, 15).
4. The tool's basename is `usage-poll`, since `seat/usage.ts` collides with `src/job/usage.ts`; its units are installed
   and verified with the sweep's, one install the seat already runs, and `limen status` warns in the sweep's form
   (open point 10).
5. Egress: the request goes to `api.anthropic.com`, already on B2c's list ("Claude and Anthropic"); R-056 gives the
   agents' account's network users the proxy (D-175), so R-056 now depends on R-059 and sees this unit (open point 11;
   `## Tickets` row R-056).

At `c21d4db` (2026-12-01, night run, protocol step 2): of the cited files `src/config.ts`, `test/config.test.ts`,
`test/structure.test.ts`, `docs/commands.md` and `docs/jobs.md` changed since `cb5fee1`, by R-048 and R-057, without
changing what the facts say: the six `until: "R-059"` are now `src/config.ts:132-155` (were `:124-149`), the expected
values `test/config.test.ts:198-203` (were `:195-200`), D-097 (h)'s sentence `docs/jobs.md:176` (was `:177`);
`docs/commands.md:196` and the unique-basename test (`test/structure.test.ts:19-31`) stay where they were. R-057 made
`docs/seat/github-setup.sh` and the poller's state its own; this ticket still only renames the `until` (Change 6).

Night run of 2026-12-01: the first `rebuild-implementer` replied `BLOCKED` with its change otherwise complete (scope
checks exit 0): Change 5's header is 112 characters, against T-10's "Every generated view (… `limen status`) has lines
of at most 100 characters". Night defaults, for Adrian to confirm in the morning (D-054 (2) (b): a technical choice
inside `## Change` of a `delegated` ticket, whose bound T-10 settles; the ticket's texts were the main session's
readings, not Adrian's):
6. The header is `Usage not read (N); a job stopped with no reset time waits for the hourly rule until each is fixed:`
   (99 characters while N < 10; the implementer's option (a), the smallest change: "no reset time" and the usage
   context already name the kind of stop). Its two tests (`test/cli/status.test.ts`, `test/cli/sweep.test.ts`)
   assert it; a test checks that every line `usageLines` gives is at most 100 characters for N < 10.
7. The implementer's Open point 3 (a reading taken before the job stopped can resume it early): `usageReset` takes
   the time of the stop as well, and a reading whose `readAt` is before it gives null: for a `quota` job its record's
   `finishedAt`, for an owed wake its `since`. A reading before the stop cannot say when the limit that stopped the job
   ends, and its "none at 100 → `readAt`" branch would resume a job whose limit was reached after it; the next reading,
   at most 2 minutes later, serves instead. A test for each (a fresh reading older than the stop is not used, for a job
   and for an owed wake), each failing first. If the record holds no such time in some case, the implementer stops with
   `BLOCKED`.

Review round 1 (2026-12-01, night; `review.md` → Round 1), findings to fix, for a fresh `rebuild-implementer`:
8. F1 (note 1): the warning's function of `src/project/summary.ts` gets a name no other file uses (for instance
   `usagePollLines`), since `src/parser.ts` exports a `usageLines` of its own (T-18, T-25); Change 5's name was an
   error of the ticket. F2 (note 2): `docs/jobs.md`'s sentence "Nothing else in Limen calls the endpoint" names the
   status line's own poll until R-125, as `docs/seat/README.md` does. F3 (note 4): the sweep's resume step reads
   `usage.json` only when a `quota` job or an owed wake whose record holds no reset is there, so an unreadable file
   adds its line only to a run that needed the reading; a test that a run with no such job reads no file and prints no
   line, failing first. `outcome.md` follows (Done, Proof, `## Fails before`, Deviations, Open points: T-04's dated
   line now names the two new probes, written by the main session under D-107 (3)).

Review round 2 (2026-12-01, night; `review.md` → Round 2), the last round of fixes, for a fresh `rebuild-implementer`:
9. F4 (note 1): the comments of `seat/usage-poll.ts` (its header, "nothing else calls the endpoint"),
   `src/platform/systemd-units.ts` (around "the endpoint's one caller on the account") and
   `src/project/provider-usage.ts` (its header, "one request per 2 minutes") name the status line's own poll until
   R-125, as `docs/jobs.md` does since F2. F5 (note 2): the test helper `usageFile(seat, reading)` of
   `test/runtime/resuming.test.ts`, which writes a reading, gets a name no other file uses, since
   `src/project/provider-usage.ts` exports `usageFile(folder)`, the path (T-18, T-25). `outcome.md` follows.

Confirmed by Adrian on 2026-12-01 (D-176): the night's defaults of Decisions 6 and 7 stand.
