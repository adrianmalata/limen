<!-- PL: Ticket R-122 (D-154): sprawdzenie Windows synchronizera (i każdy workflow GitHub Actions) biegnie na opublikowanym
`main`; sweep na koncie agentów co 5 minut czyta tokenem tylko do odczytu wynik przebiegów dla SHA kopii opublikowanej,
a nieudany przebieg zapisuje w `.limen/checks/`, skąd alerty dzwonią raz na SHA, i zostawia koordynatorowi wake projektu
z R-134, po którym koordynator otwiera ticket naprawczy; nieudane odczyty z rzędu dzwonią osobno. Repozytorium zapisuje
kanał właściciela w osobnym pliku obok kopii, z wpisu roota. Napisany 1.12 w dzień, fakty odświeżone 3.12 w nocy na
`1ae66fd` (decyzje 4–10); decyzja 11 po recenzji: `gh` w zadeklarowanych wymaganiach systemu. Stan: `done`. -->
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
- D-184 (4): "R-134 builds a project's wake (one that belongs to a project, not a job, delivered as R-051's
  `limen-wake`), so it is L, and R-122 depends on R-134 to reuse it". D-184 (7): "R-122's sweep step on the agents'
  account reads the workflow runs of the published SHA through the Actions API with the read-only token (D-154), at
  most every 5 minutes per project, the repository named by the owner channel's state file from root's entry; the
  alerts ring `check:failed` from `.limen/checks/`."
- D-084: an alert is one line of at most 100 characters; T-25 (1): the alerts' one list of events and one sender; T-01:
  no failure is silent; z. 15: GitHub text is data. R-134 Decision 9: a project wake's header is computed by Limen, "so
  … no text from `.limen/` reaches the model". R-051 Decision 7: a new field in a file whose reader refuses unknown
  fields is a rollback hazard.

Facts at `1ae66fd`:
- The state file (`src/project/published-copy.ts:239-275`): its validator takes "each field of this version, and none
  other" (`:266`), so a new field would make a reverted owner channel and alerts refuse every state file. Beside it
  R-134 put the hold record `<id>.hold` (`holdRecordPath`, `:377`), which the copy's writer and `copyStateFiles`
  (`:308`, only `<12 hex>.state`) ignore.
- The owner channel's entries (`seat/owner-channel.ts:161`, `:465-523`): `{ project, checkout, remote }`, the remote an
  `https://github.com/` address (`GITHUB_ADDRESS`, `:94`), read only by the run under the service.
- The project wake (`src/project/project-wake.ts`): `leaveProjectWake(root, kind, sha)` leaves
  `.limen/project-wakes/<kind>-<sha12>/` once (`:59`); the table `KINDS` holds `hold` with a header builder `(root,
  sha) => string | undefined` that the hook calls at delivery (`:34-35`, `projectWakeHeader` `:164`); its header says
  "R-122 adds the kind `check`" (`:10`).
- The sweep's per-project steps (`src/runtime/sweeping.ts:280-327`): the hold step (`:303`), `ringUnheard` (`:312`),
  `dailySteps` (`:314`). Its unit's `PATH` is `SWEEP_PATH` (`src/platform/systemd-units.ts:50`), which holds `/usr/bin`.
- The alerts (`seat/alerts.ts`): one list `EVENTS` (`:151-214`), events read from records, the `main` watcher, the
  copies' state files, the sweep's report and the project; failed runs ring once per run of 15 in a row
  (`publish:failed`, `main:unwatched`, `UNWATCHED_AFTER`); the install grants `--x` on each folder above a project's
  `.limen/jobs`, `.limen` included, and `r-x` on `.limen/jobs` (`grantsOfRegistries`, `:936-975`), and the alerts read
  each file by its own mode through that passage.
- The agents' account reaches GitHub through its `gh` login (`docs/seat/agent-setup.md`, phase 4); a job's environment
  gives gh a configuration folder that does not exist (A-004), and the sweep refuses to run inside a job's scope.

## Change

1. The owner channel's run writes, for each project of root's entries, `<id>.repository` beside the state file
   (`src/project/published-copy.ts`: JSON `{ "version": 1, "project", "repository": "<owner>/<name>" }`, validated, mode
   0644 under umask 0022), from the entry's `https://github.com/<owner>/<name>[.git]` address, when it is missing or
   names another repository (Decision 4).
2. The sweep's checks step, `src/runtime/checks-step.ts` (new), called in `sweepProject` after `ringUnheard`, per
   project with a published copy and a repository file: at most once every 5 minutes per project, and not again for a
   SHA it settled, it reads the copy's SHA and lists the workflow runs of that SHA with `gh api
   /repos/<owner>/<name>/actions/runs?head_sha=<sha>&per_page=100` (bounded in time). While any run is not completed,
   or the SHA has no run yet, it waits for the next interval; when all are completed it settles the SHA, and when any
   concluded `failure`, `timed_out` or `startup_failure` it writes the record `.limen/checks/<sha>` (JSON: the SHA, the
   time, the count of failed runs; no run name, URL or log text) once, and leaves the project wake `check` for that SHA.
   A passing SHA writes no record. Its state is `.limen/checks/last-read` (the SHA, the time, whether settled, and the
   failed reads in a row with the first one's time). `.limen/checks/` is made with mode 0755 and its files 0644 whatever
   the umask (Decision 6). A failed call is a line of the sweep's output, counted, and tried again at the next interval.
3. `src/project/project-wake.ts`: the kind `check`, whose header the hook computes at delivery from the record's
   validated SHA and count and the repository file beside the copy: "check runs failed on the published main <sha12>:
   <n> failed; https://github.com/<owner>/<name>/commit/<sha>/checks; open a fix ticket" (Decision 5); a record or
   repository file that does not read gives no header, and the wake is not delivered, as a hold wake whose branch is
   gone.
4. `seat/alerts.ts`: two events in the one list, read from each project's `.limen/checks/`: `<project> check:failed
   <sha12>` once per record, and `<project> check:unread` once per run of 15 failed reads in a row (Decision 7), keyed
   by the first one's time; both through the one sender.
5. Texts: `docs/seat/README.md` (the events, the repository file, the read-only token's `Actions: read`),
   `docs/commands.md` (the checks step in "Seat sweep"), `templates/manual.md` (one line on a check wake), step 5.22's
   wording if it changes.
6. Tests: `test/runtime/checks-step.test.ts` (new), with a fake `gh` on `PATH`: a failed run writes the record and one
   wake, a second sweep adds neither; a run in progress and a SHA with no run wait; a passing SHA writes nothing and is
   not read again; a failed call is named, counted and changes nothing else; the interval holds; no run name reaches the
   record or the wake. `test/project/project-wake.test.ts` (the `check` header from the record and the repository
   file; a damaged record gives none), `test/seat/alerts.test.ts` (each event once; 14 failed reads ring nothing),
   `test/seat/owner-channel.test.ts` (the repository file, written again when the entry changes),
   `test/project/published-copy.test.ts` (its reader refuses a damaged file), `test/cli/sweep.test.ts` (the step runs).

## Out of scope

- The project's own workflow on every push to `main` and its instruction to push a `limen/windows/*` branch (step
  5.22, the project's tickets); the fix ticket itself, which the coordinator opens; the runs of a SHA the copy left
  before they completed (Decision 8).

## Acceptance

- AC-1: `node --test test/runtime/checks-step.test.ts test/seat/alerts.test.ts test/seat/owner-channel.test.ts` → exit 0.
- AC-2: `node --test test/cli/sweep.test.ts test/project/project-wake.test.ts test/project/published-copy.test.ts test/platform/requirements.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-122.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-122.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): a failed workflow run on the published `main` rings the phone once and wakes the coordinator once,
  with no GitHub text in the wake, the repository read is the one root's entry names, and reads that keep failing ring
  rather than stop the check silently.

## Migration

New on disk: `<id>.repository` beside each copy (the owner channel's next run writes it), `.limen/checks/`. Nothing
existing changes form. Step 5.22 gives the agents' token `Actions: read` and runs the check on a scratch repository;
the alerts read `.limen/checks/` through the passage their install already grants, so their install need not run again.

## Risk

- A job that rewrites `.limen/checks/` can silence one alert or one wake; that is G2's accepted risk of tampering with
  Limen's own files.
- GitHub's runs API or the token can fail for a long time; the reads are counted and ring as `check:unread`.

## Rollback

`git revert $(git log --format=%H --grep='^R-122:' adrian-rebuild --)`; `.limen/checks/` and `<id>.repository` can
stay, since the older version reads neither; a `.limen/project-wakes/check-<sha12>/` folder left meanwhile is named
once in the coordinator's chat as no project's wake by R-134's hook, which refuses nothing.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-62`), each by the session under D-183 (D-184
(7)):
1. The agents' account reads the runs, as D-154 says ("with the read-only token"), in its sweep, which can also write
   the wake; the repository comes from the owner channel's state file, which only root's entry decides.
2. Workflow runs through the Actions API, since the check is a GitHub Actions workflow and a fine-grained token's
   `Actions: read` covers it.
3. The interval is 5 minutes per project, so the sweep's one-minute run does not call GitHub each minute.

Settled at protocol step 2 (2026-12-03, in the night, at `1ae66fd`), each by the session under D-183 and D-186:
4. The repository goes into its own file `<id>.repository` beside the state file, not into the state file: the state
   file's validator refuses an unknown field, so a reverted owner channel and alerts would refuse every state file
   written meanwhile (R-051 Decision 7's hazard), while a sibling file is ignored as R-134's hold record is. Root's
   entry still decides it alone, as Decision 1 wants.
5. The wake's header holds only Limen's validated fields: the SHA, the count (an integer) and a URL Limen builds from
   the repository file and the SHA (GitHub's checks page of the commit), never a URL, name or text read from GitHub or
   from `.limen/` (R-134 Decision 9, z. 15); so the record holds no URL either.
6. `.limen/checks/` is world-readable by explicit modes (0755, 0644), and the alerts read it through the `--x` passage
   their install already grants to `.limen`, so the folder needs no ACL and no install run after it appears; it holds
   only commit ids, times and counts. Rejected: a default-ACL grant on `.limen/checks`, which the install could not
   give before the folder exists.
7. A failed read is a line of the sweep's output, as Change 2 of 2026-12-01 said, and is counted; 15 in a row ring
   `check:unread` once, the pattern of `publish:failed` and `main:unwatched`, so a token that lost `Actions: read` or
   expired does not stop the check silently (T-01, D-154's "a failed run rings the phone").
8. Only the copy's current SHA is read, and a SHA is settled once all its runs completed; a SHA with no run yet waits.
   Runs of a SHA the copy left before they completed are not read: the next SHA's runs check the same code and more.
9. The step runs after `ringUnheard`, last before the daily steps, since it moves nothing and only reads GitHub.
10. New TypeScript files have free basenames (D-189; `git ls-files` at `1ae66fd`): `src/runtime/checks-step.ts`,
    `test/runtime/checks-step.test.ts`; any other new file gets a basename no tracked file has. No job record or claim
    gains a field.

Review round 1 (2026-12-03, in the night): `PASS` with four notes (`review.md`); the implementer's deviations 1–8
accepted (among them `src/project/check-records.ts`, a free basename, and one line of `hook/wake.ts`); the fixes, by the
session under D-183 and D-186:
11. F1: `gh` joins the declared system requirements (T-12 (2)): `src/platform/requirements.ts` probes that it is
    present, naming why (the seat sweep reads the check runs of the published `main` with it) and how to get it, so
    `limen init` and the coordinator's start refuse a seat without it (exit 4) instead of the check failing silently
    for 75 minutes; tested in `test/platform/requirements.test.ts`; `plan.md` → `## System requirements` gains its row
    (the main session). The seat already has it: phase 4 of `docs/seat/agent-setup.md` requires `gh auth status`. F2:
    the Rollback names the check wake folders (the main session). Notes 2 and 4 no change (`review.md`).
