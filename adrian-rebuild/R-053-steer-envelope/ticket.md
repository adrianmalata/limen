<!-- PL: Ticket R-053: każdy wpis skrzynki steer ma kopertę z polem `from` (`coordinator` albo `limen-deadline`), hook
dostarcza go z prefiksem pochodzenia, a plik bez poprawnej koperty trafia tylko do logu joba; `limen steer` wolno
wywołać tylko zarejestrowanemu koordynatorowi (funkcja R-131) i odmawia celu, który jest jobem recenzji, a hook
recenzenta dostarcza tylko powiadomienie o terminie. Napisany 1.12 w dzień (`limen-rebuild-60`) z A-028 i kodu przy
`59e6b2c`; odczytania sesji w `## Decisions`. Stan: `active` od 2.12 (`limen-rebuild-66`), fakty sprawdzone przy
`309642b`: numeracja liczy też odrzucone, odrzucony wpis nie zatrzymuje doręczania (Decisions 3–6). -->
# R-053 Steer entries carry an envelope; only the coordinator steers

## Problem

Any process of the agents' account can drop a file into a running job's steer inbox, and the job receives it as an
owner's correction with no sign of where it came from; `limen steer` itself refuses only inside a group member
(A-028).

Sources (each quoted as decided):
- A-028 Decision: "`limen steer` is a registered-coordinator command (§2) and refuses when the target is a review job;
  the hook of a review job delivers only the `limen-deadline` envelope. Every inbox entry has an envelope with `from`
  (`coordinator` or `limen-deadline`); the hook prefixes the origin; a file without a valid envelope is not delivered
  and goes to the job log. Role prompts: a coordinator steer is a correction; a Limen notice is information. A
  different reviewer focus = a new review with another brief. `accepted-risk` (G2): a job writing into another job's
  inbox."
- §2: one function "the caller is the registered coordinator" for every coordinator-only command (R-131).
- D-179 (1): R-053 depends on R-131.

Facts at `59e6b2c`:
- `enqueueSteer(jobDir, message)` writes the plain text into `<job>/steer/inbox/<seq>` (`src/job/steer-inbox.ts:5-21`);
  its two writers are `steerJobs` for `limen steer` (`src/job/steer-delivery.ts`) and the wrapper's deadline nudge
  `deadlineSteerText` (`src/runtime/wrapper.ts:79-81`, `:363`).
- `steerJobs` refuses only under `LIMEN_GROUP_ID` ("group peer messages are informational"), an empty message and a
  job that is not running (`src/job/steer-delivery.ts`); `limen steer` takes one job or `--running`
  (`src/commands/steer.ts:6-9`).
- The steering hook reads an inbox file's text and sends it as is with `pi.sendUserMessage(text, { deliverAs: "steer" })`,
  claims and moves it to `delivered`, and logs `steered: …` (`hook/steering.ts:111-144`).
- The job register says "Treat a steer as a correction of the current work" (`templates/registers/job.md:6`); the role
  table names the review role `reviewer` (`src/runtime/roles.ts:47`).

## Change

1. The envelope: an inbox entry is one JSON object `{"from": "coordinator" | "limen-deadline", "text": "…"}`;
   `enqueueSteer` takes the origin and writes it; `steerJobs` writes `coordinator`, the wrapper's nudge `limen-deadline`.
2. Delivery: the hook parses the entry at the boundary; a valid one is sent with its origin first, `Coordinator
   correction:` or `Limen notice:` (Decision 1); an entry without a valid envelope is not sent: it moves to
   `steer/rejected/` and the job log gets one line naming the file and why.
3. Review jobs: the hook of a job whose role is `reviewer` sends only `limen-deadline` entries and rejects others the
   same way; `limen steer` refuses a `reviewer` target (exit 1), naming a new review with another brief as the way.
4. Only the coordinator steers: `limen steer` asks R-131's function first and refuses any other caller (exit 1), naming
   R-050's start tool; the `LIMEN_GROUP_ID` refusal goes, since a group member runs in a job scope, which the function
   refuses.
5. Texts: the job register's steer line says a coordinator correction corrects the current work and a Limen notice is
   information; `docs/commands.md` and `docs/jobs.md` describe the envelope and the refusals.
6. Tests: `test/hook/steering.test.ts` (an entry of each origin with its prefix; a plain-text entry and a forged
   `from` rejected and logged; a reviewer gets only the deadline notice), `test/s4-steering.test.ts` (end to end through
   the fake engine), `test/job/steer-delivery.test.ts` (new): the function's refusal, a reviewer target refused, the
   envelope written.

## Out of scope

- `steer --running`, cut by R-132 with per-session subscriptions; a job writing a valid envelope into another job's
  inbox (A-028's accepted risk).

## Acceptance

- AC-1: `node --test test/hook/steering.test.ts test/s4-steering.test.ts` → exit 0.
- AC-2: `node --test test/job/steer-delivery.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-053.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-053.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n 'group peer messages are informational' -- src hook` → exit 1.
- AC-7 (judgment): every delivered steer names its origin; nothing without a valid envelope reaches a model; a
  reviewer never receives a coordinator steer.

## Migration

The inbox format changes: deployment waits until no job runs (D3), so no plain-text entry is in flight; one left by
an older run is rejected and logged, never delivered (a fixture test, Change 6).

## Risk

- A job can still write a valid `coordinator` envelope into another job's inbox (A-028's accepted risk, G2); the
  prefix and the log line make it visible, not impossible.

## Rollback

`git revert $(git log --format=%H --grep='^R-053:' adrian-rebuild --)`; entries written meanwhile are JSON, which the
reverted hook would deliver as text, so revert only with no job running.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-60`; the main session's readings, none of them
taste):
1. The two prefixes take A-028's own words, "a coordinator steer is a correction; a Limen notice is information", so
   the origin reads the same in the prompt and in the decision.
2. A rejected entry is moved, not deleted, so the job log's line points at a file that still shows what was refused.

Settled at protocol step 2 (2026-12-02, by day, `limen-rebuild-66`, by the session under D-183 and D-186):
3. The facts at `309642b`: the cited files changed since `59e6b2c`, moving places without changing what the facts
   say: `steerJobs` is at `src/job/steer-delivery.ts:17-27`, its group refusal at `:18-20`; `limen steer` takes one
   job only, since R-132 cut `--running` (`src/commands/steer.ts:6-9`, `{ removed: "running" }` in its registry
   entry); `deadlineSteerText` is at `src/runtime/wrapper.ts:77-80`, its enqueue at `:355`; the hook's `deliver` at
   `hook/steering.ts:111-144`, its send at `:134`. R-131's function is `registeredCoordinator(root)`
   (`src/runtime/coordinator-registration.ts:168-190`): its NOT_COORDINATOR (exit 1) already names the start command
   (`COORDINATOR_START`, `:46`) and refuses a process in a job's scope, and the registry declares it through
   `COORDINATOR_ONLY` (`src/registry.ts:144`). `LIMEN_ROLE` is removed (`src/config.ts:223`), so the hook reads its
   job's role from the job's record. AC-6 finds one line at `HEAD` (`src/job/steer-delivery.ts:19`), which Change 4
   removes.
4. The numbering: `enqueueSteer` numbers past `inbox`, `claims` and `delivered` (`src/job/steer-inbox.ts:23-31`), so
   with `steer/rejected/` a rejected entry of the highest number would see its number reused, and the next rejection
   of that number would find the file there; the numbering counts `rejected` too.
5. A rejected entry does not stop delivery: today `deliver` returns false on an empty text, and the sweep stops at the
   first false (`hook/steering.ts:121-124`, `:51-54`), so one invalid entry would hold every later one; a rejected
   entry is moved to `steer/rejected/` and the sweep goes on to the next entry.
6. Tests outside Change 6 that run `limen steer` from a process that is no registered coordinator
   (`test/cli/spawn.test.ts:572`, `test/s4-steering.test.ts:136` and `:146`) register the test's process as the
   coordinator, as `test/hook/wake.test.ts:343-356` does, or assert the refusal; `test/job/finalize.test.ts:72-74`
   writes plain entries, which finalize counts by name only, so it stays. No record field is added (a reverted reader
   would refuse an unknown field).

Review round 1 (2026-12-02, `review.md` → Round 1; settled by the session under D-183 and D-186):
7. Fix: F1, an inbox entry that is a regular file but cannot be read is rejected like an invalid envelope (moved to
   `steer/rejected/`, one log line with the read's error), so it never holds the entries after it (Decision 5), with a
   test that fails before; F2, the two new comment lines wider than 120 columns are wrapped; F3, the two rejection
   tests assert that the next entry was delivered, not its exact prefixed text, which the prefix test owns (T-29 (3)).
   No change: a missing record at the session's start (note 4), since a job's record exists before its session.
