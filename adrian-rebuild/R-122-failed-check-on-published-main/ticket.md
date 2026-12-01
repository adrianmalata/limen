<!-- PL: Ticket R-122 (D-154): sprawdzenie Windows synchronizera (i każdy workflow GitHub Actions) biegnie na opublikowanym
`main`; sweep na koncie agentów co 5 minut czyta tokenem tylko do odczytu wynik przebiegów dla SHA kopii opublikowanej,
a nieudany przebieg zapisuje w `.limen/checks/`, skąd alerty dzwonią raz na SHA, i zostawia koordynatorowi wake projektu
z R-134, po którym koordynator otwiera ticket naprawczy. Napisany 1.12 w dzień (`limen-rebuild-62`). Stan:
`ready (D-184)`, po R-055, R-051 i R-134. -->
# R-122 A failed check run on the published `main` rings the phone and wakes the coordinator

## Problem

Synchronizer's Windows check ran on a candidate branch the agents' account pushed, which step 5.1 ends when that
account gets a read-only token (D-154). Nothing in Limen reads the result of a workflow run on the published `main`, so
a failure there would go unseen.

Sources (each quoted as decided):
- D-154: "The Windows check runs after publication instead: the project's GitHub Actions run it on the published
  `main`, Limen reads the run's conclusion with the read-only token, and a failed run rings the phone and wakes the
  coordinator, which opens a fix ticket; no candidate is pushed before land, and the owner channel gets no request
  queue."
- Step 5.22: "a published `main` whose check run fails rings the phone and wakes its coordinator once, and a passing
  run does neither".
- D-184 (4): R-122's wake is R-134's project wake. D-084: an alert is one line of at most 100 characters; T-25 (1): the
  alerts' one list of events and one sender; z. 15: GitHub text is data.

Facts at `efce0c6`:
- R-055 gives the published copy and its SHA through `src/project/published-copy.ts`, and the state file beside it,
  written by the owner channel from root's entries (R-055 `ticket.md`, Change 4–5); R-134 gives the project's wake
  (R-134 `ticket.md`, Change 4).
- The sweep's per-project steps: `src/runtime/sweeping.ts:1-13`. The alerts' events: `seat/alerts.ts:120-152`; their
  install grants `r-x` on each `.limen/jobs` (`seat/alerts.ts:630-641`).
- The agents' account reaches GitHub through its `gh` login (`docs/seat/agent-setup.md:135`); a job's environment has
  none (A-004).

## Change

1. The owner channel's state file also names the repository (`owner/name`) from root's `<project>.remote` entry, so no
   file the agents' account writes decides which repository is read (D-117 (3)'s rule).
2. The sweep's checks step (a new step module), per project with a published copy, at most once every 5 minutes per
   project: reads the copy's SHA and the state file's repository, and lists the workflow runs of that SHA through `gh
   api` (`/repos/<owner>/<name>/actions/runs?head_sha=<sha>`, the account's read-only token). While any run is not
   completed it waits; when all are completed and any concluded `failure`, `timed_out` or `startup_failure`, it writes
   `.limen/checks/<sha>` (the SHA, the time, the count of failed runs and the runs' URL on GitHub, no run name or log
   text) once, and leaves the project's coordinator a wake whose header holds those fields and says a fix ticket is
   expected. A passing SHA, a SHA with no runs and a failed API call write nothing; a failed call is named in the
   sweep's output and tried again at the next interval.
3. `seat/alerts.ts`: the event `<project> check:failed <sha12>` in the one list, read from `.limen/checks/`, once per
   SHA through the one sender; the install also grants read on each `.limen/checks` (with default ACLs).
4. Texts: `docs/seat/README.md` names the event and the read-only token's `Actions: read` permission; the manual's
   line on the wake; step 5.22 names the permission.
5. Tests: `test/runtime/checks-step.test.ts` (new), with a fake `gh`: a failed run writes the record and one wake, a
   second sweep adds neither; a run in progress waits; a passing SHA and a SHA with no runs write nothing; a failed
   call is named and changes nothing; no run name reaches the wake; the interval holds. `test/seat/alerts.test.ts`
   (the event once per SHA; the grant), `test/seat/owner-channel.test.ts` (the repository in the state file).

## Out of scope

- The project's own workflow on every push to `main` and its instruction to push a `limen/windows/*` branch (step
  5.22, the project's tickets); the fix ticket itself, which the coordinator opens.

## Acceptance

- AC-1: `node --test test/runtime/checks-step.test.ts test/seat/alerts.test.ts test/seat/owner-channel.test.ts` → exit 0.
- AC-2: `node --test test/cli/sweep.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-122.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-122.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): a failed workflow run on the published `main` rings the phone once and wakes the coordinator once,
  with no GitHub text in the wake, and the repository read is the one root's entry names.

## Migration

New on disk: `.limen/checks/`; the state file gains a field the owner channel writes at its next run. Step 5.22 gives
the agents' token `Actions: read` and runs the check on a scratch repository; the alerts' install runs again for the
new grant.

## Risk

- A job that rewrites `.limen/checks/` can silence one alert; that is G2's accepted risk of tampering with Limen's own
  files, and the wake is written by the same step.

## Rollback

`git revert $(git log --format=%H --grep='^R-122:' adrian-rebuild --)`; `.limen/checks/` can stay.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-62`), each by the session under D-183 (D-184
(7)):
1. The agents' account reads the runs, as D-154 says ("with the read-only token"), in its sweep, which can also write
   the wake; the repository comes from the owner channel's state file, which only root's entry decides.
2. Workflow runs through the Actions API, since the check is a GitHub Actions workflow and a fine-grained token's
   `Actions: read` covers it.
3. The interval is 5 minutes per project, so the sweep's one-minute run does not call GitHub each minute.
