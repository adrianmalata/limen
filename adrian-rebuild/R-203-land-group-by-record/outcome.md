<!-- PL: Wynik ticketu R-203: `limen land` odmawia joba, którego rekord nazywa grupę
(`LAND_IN_GROUP`, pierwszy z warunków merge'a, przed `JOB_NOT_DONE`), z każdej powłoki, także lidera, a stary strażnik
zmiennej `LIMEN_GROUP_ID` zostaje przed rozwiązaniem joba. Osiem plików dostaje komentarz, że strażnik oparty na
zmiennej albo nazwie narzędzia chroni przed pomyłką, a nie jest granicą, i nazywa warunek stanu albo mówi, że go nie ma
(G2). Trzy nowe testy z usuniętą zmienną (land po rekordzie pada przed zmianą, sloty `maxJobs`, rejestracja lidera) i
dokumentacja w `docs/groups.md` i `docs/commands.md`. Stan: zamknięty 10.12; pierwsza bramka padła na teście wrappera
spoza ticketu (D-256, A-112, R-212), druga zielona (3850/3850), recenzja PASS w rundzie 1. -->

# R-203 outcome

## What was done

- Change 1, `src/job/landing.ts`: the first check of `mergeChecks`, before `JOB_NOT_DONE`, reads the record's `group`
  (`record?.group ?? null`) and refuses a job whose record names one with `LAND_IN_GROUP`, exit 1, `next` null, and the
  message of Decision 2: `job <id> belongs to group <group>; a member's job never lands on its own, only its group's
  result does`. It reads no environment, so it refuses from any shell, the lead's included. As a merge check it is made
  only while the record holds no `merged` step. The environment check of validate stays before `resolveJob`, with its
  message. The file's header comment and `mergeChecks`' doc comment name the new check.
- Change 2, one comment per guard, each holding the words `a mistake guard, not a boundary (A-029)` on one line:
  - `src/job/landing.ts`, the environment check of validate: the state condition is the record's group, the first of
    the merge's checks.
  - `src/job/group-control.ts`, `GROUP_LEAD_ONLY` of group start: the state condition is the lead's live registration
    (`liveGroupLead`), a session `.limen/group-leads/` holds with a live process its hook refreshed in the last 30 s; a
    process of the account that names the live lead's own session passes it (G2).
  - `src/job/group-control.ts`, `GROUP_LEAD_ONLY` of `leadGroup`: none; a caller that names the group passes as its
    lead when its session (`leadSession`, which `PI_SESSION_ID` can declare) is the run's lead (G2).
  - `src/commands/group-wait.ts`: the docstring's sentence ("a guard against mistakes, not a security boundary") now
    holds the ticket's words and says that no state condition refuses in its place (G2).
  - `src/job/reference.ts`, `JOB_OTHER_TEAM`: land still refuses a job whose record names a group; stop, steer,
    continue and watch have none (G2).
  - `src/job/spawning.ts`, `GROUP_WORKER_SPAWN`: the job slots of `maxJobs` (`holdJobSlots`), which every starting or
    running job holds, a group's included, and every start asks.
  - `src/job/continuation.ts`, `GROUP_NOT_ALLOWED`: none; the caller passes as the recorded lead when its session is
    the run's lead (G2).
  - `hook/group-peer.ts`, the `task` block: none; a member can start an agent through Bash, which no tool name shows
    (G2).
  - `src/job/group-cabinet.ts`, `groupIdentity` (no doc comment before): what it returns, that every check keyed on it
    is a mistake guard, and that only a spawn's has a state condition without the variables, the job slots of
    `maxJobs`.
  - No guard's code changed.
- Change 3, tests, each named `CODE: …` and comparing the shared snapshot before and after:
  - `test/cli/land-refusals.test.ts`: "LAND_IN_GROUP: land from a shell with no group variable of a done job whose
    record names a group exits 1, names the group and leaves the snapshot identical". The job is a done hand record
    with one commit on its branch (`branchJob`), and `group: "g1"`, `team: "team-1"` written into its record
    (`editRecord`); the test compares the exit code, the final line, the whole message and the snapshot.
  - `test/cli/spawn.test.ts`: "MAX_JOBS: a spawn from a shell with no group variable while a group's job holds the one
    slot exits 1, names that job, and leaves the snapshot identical", with `maxJobs` 1 published and a running record
    `TEAM_JOB` that names group `g1` and team `team-1`.
  - `test/cli/group.test.ts`: "GROUP_LEAD_HOOK: group start from a shell with no job or group variable whose own
    session has no registration exits 1, names the missing registration and leaves the snapshot identical", with
    `PI_SESSION_ID` `own-session-1a2b` and no `.limen/group-leads/`.
  - `test/registry.test.ts`: `GROUP_LEAD_HOOK` leaves `WITHOUT_CODE_TEST`.
  - The headers of `test/cli/spawn.test.ts` and `test/cli/group.test.ts` name the new tests' mechanisms.
- Change 4, docs:
  - `docs/groups.md` → `## How it works`: a bullet **Mistake guards:** lists the checks that read the caller's
    environment or a tool's name, says each is a mistake guard, not a boundary, names the state conditions that hold
    without them (the record's group at land, the job slots of `maxJobs`, the lead's live registration at group start,
    the record at abandon) and says the others have none (gate 2's accepted risk of the same account, the wording of
    `docs/jobs.md:105`).
  - `docs/groups.md:53` and `:101` say that `limen land` refuses a job whose record names a group, from any shell, the
    lead's included; `:101` keeps "a command that is not built yet" for `limen group land`.
  - `docs/commands.md:349` names `LAND_IN_GROUP` for a job whose record names a group, from any shell, and for a call
    from a group member's shell, before it reads the job.

## Proof

Each command was run from the repository root on the final code.

| Check | Command | Exit | Tests |
|---|---|---|---|
| AC-1 | `node --test test/cli/land-refusals.test.ts` | 0 | 45, 45 pass, 0 fail |
| AC-2 | `node --test test/cli/spawn.test.ts` | 0 | 127, 127 pass, 0 fail |
| AC-3 | `node --test test/cli/group.test.ts test/registry.test.ts` | 0 | 63, 63 pass, 0 fail |
| AC-4 | `node --test test/job/reference.test.ts test/hook/group-peer.test.ts test/cli/continue.test.ts test/cli/abandon.test.ts` | 0 | 103, 103 pass, 0 fail |
| AC-5 | `npx tsc --noEmit` | 0 | no output |
| AC-6 | `npx biome check --error-on-warnings <the 12 files of AC-6>` | 0 | 12 files, no fixes |
| AC-7 | `git grep -c "a mistake guard, not a boundary (A-029)" -- <the 8 files>` | 0 | 8 lines, `src/job/group-control.ts:2`, each other file 1 |
| AC-8 | `git grep -n "mistake guard" -- docs/groups.md` | 0 | `docs/groups.md:128`, the bullet in `## How it works` |

- Beside the scope (D-161 (a)): `node --test test/structure.test.ts test/references.test.ts test/boundary.test.ts
  test/help.test.ts test/templates.test.ts` → exit 0: tests 160, pass 160 (the comment, identifier and test-name
  scans, and the generated sections of `docs/commands.md`).
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- The full gate was not run by the implementer (D-161 (a)). The main session's runs:
  - `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-203.gate` → exit 1: 3849 of 3850, the
    one failure "a queued job's timeout counts from its engine's start, so a job that waited longer than it in the
    queue runs for the whole timeout" (`test/runtime/wrapper.test.ts`), a test this ticket does not touch; measured by
    D-133's method and settled as D-256 (`ticket.md` → Decision 4: 10 of 10 runs of the file alone pass; A-112, R-212).
  - `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-203.gate2` → exit 0: 3850 of 3850, the
    tools 840 of 840.

## Fails before

The main session's run: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-203.fails
test/cli/land-refusals.test.ts` → exit 0, "test/cli/land-refusals.test.ts fail at HEAD (exit 1)": one test fails, the
new one, with `NO_REVIEW` where it expects `LAND_IN_GROUP`; the other 44 pass. The spawn and group start tests are
left out of the run, since they pass at HEAD by design (Change 3).

The implementer's run, before Change 1 with the test in place:
`node --test --test-name-pattern="LAND_IN_GROUP" test/cli/land-refusals.test.ts` → exit 1: tests 2, pass 1, fail 1.

```
✖ LAND_IN_GROUP: land from a shell with no group variable of a done job whose record names a group exits 1, names the group and leaves the snapshot identical (1077.274411ms)
  AssertionError [ERR_ASSERTION]: land refused: no review of limen/2026-11-25-hand-1a2b3c4d is recorded, and its change touches team-work.txt outside spec/, so it lands only on a PASS at the commit it merges, 4e45f41f3aeb; review that commit
  {"class":"refused","code":"NO_REVIEW","next":null}
  + actual - expected
      {
        class: 'refused',
  +     code: 'NO_REVIEW',
  -     code: 'LAND_IN_GROUP',
        next: null
      },
```

So before the change the land read past the job's group and went on to the conditions of its merge. A first version
of the test, with no commit on the job's branch, failed with `NOTHING_TO_LAND` for the same reason; the job got one
commit so that the test shows a job with work to land.

The two other new tests pass before the change, as the ticket says (Change 3: "they hold conditions the code holds
already"): the spawn test and the group start test passed on their first run, before any comment was written, and
neither touches code that Change 1 changes.

## Deviations from the ticket

- None in behaviour. Choices made here:
  - `src/commands/group-wait.ts` had the sentence already ("a guard against mistakes, not a security boundary"); it is
    rewritten in place, not doubled, so the file holds one such comment.
  - The comment of group start's `GROUP_LEAD_ONLY` names the registration and adds that a process naming the live
    lead's own session passes it (G2), since `PI_SESSION_ID` is an environment variable too (D-121).
  - `groupIdentity`'s comment says that, of the checks keyed on it, only a spawn's has a state condition; land's and
    group start's guards read the environment directly, not through it.
  - The code comments and the test comment say "a member's job never lands on its own" rather than "lands only
    through its group", since `limen group land` does not exist at this commit (D-121, T-37).
  - `docs/groups.md:53` keeps "This is process isolation, not a hostile-code sandbox."; the mistake-guard sentence
    stands once, in `## How it works`, as Change 4 says.

## Open points

1. T-27: `groupPeer` in `hook/group-peer.ts` keeps its `biome-ignore` "split pending" suppression
   (`noExcessiveLinesPerFunction`); this ticket adds three comment lines inside it and splits nothing. The ratchet is
   R-082 (planned, stage 9), as R-002 round 1 note 2 settled for the same function.
2. The record's refusal names no command in `next`; R-205 builds `limen group land` and may name it (Out of scope).
3. The prompt text `templates/coordinator.md:8` ("… or allows a land, because only the lead decides these") is R-077's
   sheet (D-254 (2)); this ticket does not touch it.
4. Unmeasured: none. The change is a refusal and comments, each proved by a test or a grep here.
5. Review round 1, note 1: the comment of `resolveJob` (`src/job/reference.ts`) names stop, steer, continue and watch
   as the control commands with no state condition and leaves out abandon, whose `JOB_IN_GROUP` reads the record's
   standing; the ticket that next rewrites `resolveJob` names it (`review.md` → Round 1).
