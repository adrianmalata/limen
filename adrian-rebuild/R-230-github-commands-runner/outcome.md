<!-- PL: Wynik R-230 (16.12, przy `136d21e6`): polecenia `github connect`, `deliver`, `disconnect` i `resolve` idą
przez runner T-38 (`validate`, potem `apply`; connect i resolve trzymają fakty i czytają je ponownie pod blokadą
jobs), a piętnaście gołych `throw new Error` modułu GitHuba ma kody z Decyzji 1. Zapadki: UNTYPED 31→16,
OUTSIDE_RUNNER 4→0, WITHOUT_CODE_TEST 40→34. Bramka i `## Fails before` to przebiegi sesji głównej; recenzja PASS
w rundzie 1, dwie uwagi w punktach otwartych. Stan: zamknięty. -->

# R-230 outcome

## What was done

1. **The four commands on the runner** (Change 1). `src/commands/github.ts`: `githubConnectCommand`,
   `githubDisconnectCommand`, `githubDeliverCommand` and `githubResolveCommand` are `operationHandler`s; connect and
   resolve pass `values.commandLine()` as the rerun a STATE_CHANGED names, as review and work do. The domain functions in
   `src/integrations/github-claims.ts`:
   - `connectOperation(cwd, again)` (`connectDoorbell` runs it): `validateConnect` makes today's checks in today's
     order (`repoRoot`, privilege, registered coordinator, `.limen/jobs`, origin, the previous binding, the group,
     root's pin) and holds the previous binding (`readBinding`) and the pin (`fromPollerState(root, readPin)`); the
     operation's lock is `jobsLock(root)`, and `bindOrigin` (apply) makes the folders and the binding as before.
   - `disconnectDoorbell(cwd)`: validate reads the poll lock's holder in the poller's state (GITHUB_STATE with the
     binding kept, as before); apply removes the binding and waits while a live poll holds the lock. No fact, no lock.
   - `handOffClaim`: `validateHandOff` checks the claim id, the nonce, the root, the privilege, the doorbell's
     coordinator (`doorbellCoordinator`, which reads the binding through `currentBinding`), the readable claim and its
     match, whether a job already answers the claim, and only when none does, Herdr's presence; `promptCoordinator`
     (apply) prints that job (`inspect`, as before) or prompts the pane. No fact, no lock: the order "job first, then
     Herdr" keeps today's pass of a claim a job answers on a host without Herdr.
   - `noJobAnswerOperation(...)` (`recordNoJobAnswer` runs it): `validateNoJobAnswer` checks the arguments, the root,
     the privilege, the binding, the coordinator, the readable claim, its match, a job that answers the claim
     (`matchedGithubJob`, as before) and an existing handoff gate, and holds the gate's absence (`view.exists`); the
     lock is `jobsLock(root)`, under which `writeNoJobAnswer` (apply) writes the gate and the answer as before.
   - `OUTSIDE_RUNNER` in `test/structure.test.ts` is empty.
2. **Typed refusals** (Change 2, Decision 1). The fifteen sites are typed; the table below names each code. Shared
   helpers of `github-claims.ts` hold the argument checks of deliver and resolve once: `claimArgument` (BAD_CLAIM),
   `nonceArgument` (BAD_NONCE), `exactRoot` (BAD_ROOT) and `boundClaim` (GITHUB_NO_CLAIM, GITHUB_CLAIM_MISMATCH).
   `currentBinding` (`github-coordinator.ts`) gives GITHUB_DISCONNECTED, and `validateClaimJob` now reads the binding
   through it, so the condition has one site. `src/registry.ts`: `DOORBELL` (deliver, ensure) gains
   GITHUB_DISCONNECTED; connect declares GITHUB_BOUND; deliver BAD_CLAIM, BAD_NONCE, BAD_ROOT, GITHUB_CLAIM_MISMATCH,
   HERDR_UNAVAILABLE; resolve BAD_ANSWER, BAD_CLAIM, BAD_NONCE, BAD_ROOT, GITHUB_CLAIM_MISMATCH, GITHUB_DISCONNECTED,
   GITHUB_HANDOFF_GATE; ensure BAD_ROOT; doctor declares nothing new (its code is of class environment), and its
   comment says so. `docs/commands.md` names GITHUB_BOUND in row 1, BAD_NONCE and BAD_ANSWER in row 2, GITHUB_GROUP and
   GITHUB_DOCTOR_FAILED in row 4.
3. **`READ_REFUSALS`** (Change 3). Each entry carries its exit code; `github doctor` ends with exit 4 and
   GITHUB_DOCTOR_FAILED, `github ensure` with exit 1 and GITHUB_DISCONNECTED; "untyped until R-082" is gone.
4. **Tests** (Change 4), listed under the proof below.
5. **Ratchets** (Change 5): `UNTYPED_THROWS` 31 → 16; `OUTSIDE_RUNNER` 4 → 0; `WITHOUT_CODE_TEST` 40 → 34 (the six
   codes left). The handler ratchet (`THROWLESS_HANDLERS`: github-claims 1, github-doctor 5), `JSON_PARSE` (9) and the
   cast ratchet are unchanged: the conversion removed no handler, cast or parse, and added none.

## Codes

| Code | Class (exit) | Site | `next` |
|---|---|---|---|
| `BAD_CLAIM` | usage (2) | `github-claims.ts` `claimArgument` (deliver, resolve) | null |
| `BAD_NONCE` (new) | usage (2) | `github-claims.ts` `nonceArgument` (deliver, resolve) | null |
| `BAD_ANSWER` (new) | usage (2) | `github-claims.ts` `validateNoJobAnswer` (resolve); the message names the bound, 1,600 characters | null |
| `BAD_ROOT` | usage (2) | `github-claims.ts` `exactRoot` (deliver, resolve); `github-coordinator.ts` `ensureRegisteredCoordinator` (ensure) | null |
| `GITHUB_DISCONNECTED` | refused (1) | `github-coordinator.ts` `currentBinding` (deliver and ensure through `doorbellCoordinator`, resolve, review, work) | null |
| `GITHUB_CLAIM_MISMATCH` | refused (1) | `github-claims.ts` `boundClaim` (deliver, resolve) | null |
| `GITHUB_HANDOFF_GATE` | refused (1) | `github-claims.ts` `validateNoJobAnswer`: a job that answers the claim, or the claim's gate; each message names the claim and the gate | null |
| `HERDR_UNAVAILABLE` | refused (1) | `github-claims.ts` `validateHandOff` (deliver) | null |
| `HERDR_FAILED` | environment (4) | `github-claims.ts` `promptCoordinator` (deliver's apply); the message keeps Herdr's own words | null |
| `NOT_A_PROJECT` | refused (1) | `github-claims.ts` `validateConnect` (no `.limen/jobs`) | `limen init` |
| `GITHUB_BOUND` (new) | refused (1) | `github-claims.ts` `validateConnect` | `limen github disconnect` |
| `GITHUB_GROUP` (new) | environment (4) | `github-claims.ts` `githubGroup` (connect) | `limen github doctor` |
| `GITHUB_DOCTOR_FAILED` (new) | environment (4) | `github-doctor.ts` `githubDoctor` | null |

## Exit codes that change (Risk)

- `github deliver` and `github resolve` with a bad claim id, nonce, answer or root, and `github ensure` with a root that
  is not exact: 1 (UNTYPED) → 2.
- `github connect` from an account outside the limen-github group: 1 → 4 (GITHUB_GROUP).
- `github deliver` whose Herdr prompt fails: 1 → 4 (HERDR_FAILED); its stderr keeps Herdr's words, as the poller's
  receipt reads them. Herdr's absence stays 1 (HERDR_UNAVAILABLE); its message changed from "Herdr coordinator prompt
  failed: Herdr is not available" to "github deliver prompts the coordinator's Herdr pane, and Herdr is not available
  here"; the poller treats both alike (`unconfirmedReceipt`).
- `github doctor` with a failed check: 1 → 4 (GITHUB_DOCTOR_FAILED).
- New for connect: STATE_CHANGED (3) when the binding or the pin changed between validate and apply, and LOCK_TIMEOUT
  (3) when the jobs lock stays held past its wait.
- By the runner's rule (src/operation.ts), a plain `Error` of a read in the four commands' validate is CHECK_FAILED (4)
  and one after the first write STEP_FAILED (4), where it was UNTYPED (1): for example a failed `chown` in connect.
- Unchanged exit, new code: a second `github resolve` of a claim (the gate's raw EEXIST, UNTYPED) and a resolve of a
  claim a job answers: GITHUB_HANDOFF_GATE (1).

## Proof

All runs from the repository root at `136d21e6` with the working tree of this ticket, the tests with `TMPDIR` set to
the gate's private folder that `adrian-rebuild/tools/gate-env.mjs` makes (no test of the scope was run under the
world-writable `/tmp`).

- AC-1: `node --test test/cli/github.test.ts test/integrations/github-claims.test.ts test/integrations/github-doctor.test.ts`
  → exit 0; tests 132, pass 132, fail 0 (115 before the ticket, 17 new).
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0; tests 143, pass 143, fail 0.
- AC-3: `git grep -n -e 'new Error(' -- src/integrations/github-claims.ts src/integrations/github-coordinator.ts
  src/integrations/github-doctor.ts src/commands/github.ts` → exit 1.
- AC-4: `git grep -n -e 'untyped until R-082' -- test/registry.test.ts` → exit 1.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src test docs` → exit 0 (435 files).
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- The test files that read the GitHub commands, the registry, the docs or the limits:
  `node --test test/help.test.ts test/limit-registry.test.ts test/integrations/github-poller.test.ts
  test/operation.test.ts test/outcome.test.ts test/old-names.test.ts test/templates.test.ts
  test/seat/github-setup.test.ts test/cli/status.test.ts test/boundary.test.ts test/lock.test.ts
  test/runtime/mistake-guard.test.ts` → exit 0; tests 386, pass 386, fail 0.
- The full gate was not run here (D-161 (a)); the main session runs it.

New tests (Change 4):
- `test/cli/github.test.ts`, each comparing `snapshot(p.root, [STATE])` before and after: `GITHUB_BOUND`,
  `GITHUB_GROUP`, `NOT_A_PROJECT`, `GITHUB_ORIGIN`, `GITHUB_PRIVILEGED` (github connect); `BAD_CLAIM`, `BAD_NONCE`,
  `GITHUB_CLAIM_MISMATCH`, `HERDR_UNAVAILABLE`, `HERDR_FAILED` (github deliver, the first four also with no prompt);
  `BAD_ANSWER`, `BAD_ROOT`, `GITHUB_DISCONNECTED`, `GITHUB_HANDOFF_GATE` (github resolve);
  `GITHUB_DOCTOR_FAILED` (github doctor). The test of a second resolve expects exit 1, GITHUB_HANDOFF_GATE and the gate.
- `test/integrations/github-claims.test.ts`: `STATE_CHANGED: github connect whose binding another process removed
  between validate and apply …` and `STATE_CHANGED: github resolve whose claim's handoff gate a handoff made between
  validate and apply …`, each through `validated(...)` then `apply()`, exit class transient, `next` the same command,
  snapshot unchanged; the unit test of the answer's bound also asserts `usage` and BAD_ANSWER.
- `test/registry.test.ts` (`READ_REFUSALS`, `WITHOUT_CODE_TEST`) and `test/structure.test.ts` (`UNTYPED_THROWS`,
  `OUTSIDE_RUNNER`).

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-230.fails` →
exit 0: the new and changed test files run against `136d21e6`'s code (under the gate's private `TMPDIR`), and
`test/cli/github.test.ts`, `test/integrations/github-claims.test.ts`, `test/registry.test.ts` and
`test/structure.test.ts` fail there (tests 244, pass 226, fail 18). The `GITHUB_ORIGIN` and `GITHUB_PRIVILEGED` tests
pass there (Deviation 1). The failing tests:

```
✖ GITHUB_BOUND: github connect in a project bound to another repository exits 1 with github disconnect in next and leaves the snapshot identical (2623.669567ms)
✖ GITHUB_GROUP: github connect from an account outside the limen-github group exits 4, names the group and leaves the snapshot identical (2550.495954ms)
✖ NOT_A_PROJECT: github connect in a checkout with no .limen/jobs exits 1 with limen init in next and leaves the snapshot identical (2320.729743ms)
✖ BAD_CLAIM: github deliver of a word that is no claim id exits 2, prompts no pane and leaves the snapshot identical (2642.169774ms)
✖ BAD_NONCE: github deliver with a nonce the poller never gives exits 2, prompts no pane and leaves the snapshot identical (2394.889632ms)
✖ GITHUB_CLAIM_MISMATCH: github deliver of a claim of another repository than the binding's exits 1, prompts no pane and leaves the snapshot identical (2941.633763ms)
✖ HERDR_UNAVAILABLE: github deliver where Herdr is not available exits 1 and leaves the snapshot identical (3534.184129ms)
✖ HERDR_FAILED: github deliver whose Herdr prompt fails exits 4 with Herdr's words on stderr and leaves the snapshot identical (2701.659671ms)
✖ limen github resolve: records the no-job answer under one name, and a second resolve of the claim refuses at its gate (3219.621829ms)
✖ BAD_ANSWER: github resolve with a blank answer exits 2, names the bound and leaves the snapshot identical (2839.035096ms)
✖ BAD_ROOT: github resolve with the root given as . exits 2 and leaves the snapshot identical (2616.055242ms)
✖ GITHUB_DISCONNECTED: github resolve in a project with no binding exits 1 and leaves the snapshot identical (2774.15175ms)
✖ GITHUB_HANDOFF_GATE: github resolve of a claim a job answers exits 1, names the job and the gate, and leaves the snapshot identical (3452.7309ms)
✖ GITHUB_DOCTOR_FAILED: github doctor on a project that is no seat exits 4 with no next and leaves the snapshot identical (3303.694667ms)
✖ test/integrations/github-claims.test.ts (952.975238ms)
✖ T-04: every read command of the registry, run on a read-only .limen/ with a dead running job, leaves the project and the seat unchanged (18638.135788ms)
✖ T-01: the untyped throw new Error( sites in src/ and hook/ are as many as their baseline count (49.625907ms)
✖ T-38: every change command goes through the runner, except the listed ones, and no listed one does (0.906426ms)
```

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-230.gate` → exit 0:
`npm run check` tests 4417, pass 4417, fail 0; the tools' tests 872, pass 872, fail 0.

## Tests that failed before the change

Run at the source of `136d21e6` with the new test files, before `src/` changed:

`node --test --test-name-pattern='^(GITHUB_BOUND|GITHUB_GROUP|NOT_A_PROJECT: github connect|GITHUB_ORIGIN|GITHUB_PRIVILEGED|BAD_CLAIM: github deliver|BAD_NONCE|GITHUB_CLAIM_MISMATCH: github deliver|HERDR_UNAVAILABLE: github deliver|HERDR_FAILED|BAD_ANSWER: github resolve|BAD_ROOT: github resolve|GITHUB_DISCONNECTED: github resolve|GITHUB_HANDOFF_GATE: github resolve|GITHUB_DOCTOR_FAILED|limen github resolve: records)' test/cli/github.test.ts`
→ exit 1; tests 16, pass 2, fail 14. Each of the 14 failed on its code, the final line being
`{"class":"refused","code":"UNTYPED","next":null}` (exit 1 where 2 or 4 was expected), for example:

```
✖ GITHUB_BOUND: github connect in a project bound to another repository exits 1 with github disconnect in next and leaves the snapshot identical
  +     code: 'UNTYPED',  +     next: null   -     code: 'GITHUB_BOUND',  -     next: 'limen github disconnect'
✖ GITHUB_GROUP: … exits 4 …            + 1 / - 4, + 'UNTYPED' / - 'GITHUB_GROUP'
✖ HERDR_FAILED: … exits 4 …            + 1 / - 4, + 'UNTYPED' / - 'HERDR_FAILED'
✖ BAD_ROOT: github resolve with the root given as . …   + 1 / - 2, + 'UNTYPED' / - 'BAD_ROOT'
✖ GITHUB_DOCTOR_FAILED: …              + 1 / - 4, + 'UNTYPED' / - 'GITHUB_DOCTOR_FAILED'
✖ limen github resolve: records the no-job answer under one name, and a second resolve of the claim refuses at its gate
  + 'UNTYPED' / - 'GITHUB_HANDOFF_GATE'
✔ GITHUB_ORIGIN: github connect in a checkout with no origin remote exits 1 and leaves the snapshot identical
✔ GITHUB_PRIVILEGED: github connect from an account in the sudo group exits 1 and leaves the snapshot identical
```

`node --test test/integrations/github-claims.test.ts` → fails to load:
`SyntaxError: The requested module '../../src/integrations/github-claims.ts' does not provide an export named
'connectOperation'`.

`node --test --test-name-pattern=… test/structure.test.ts test/registry.test.ts` → 3 of 4 failed:
`T-01: the untyped throw new Error( sites …` (actual 31, expected 16); `T-38: every change command goes through the
runner …` (actual the four commands, expected none); `T-04: every read command of the registry …` ("github doctor
exited 1, not as GITHUB_DOCTOR_FAILED", "github ensure exited 1, not as GITHUB_DISCONNECTED").

## Deviations from the ticket

1. **GITHUB_ORIGIN and GITHUB_PRIVILEGED tests pass at `136d21e6`** (Change 4 asks each new test to fail there).
   Both refusals were typed before this ticket on every command of it (`originRepository` and `assertUnprivileged`,
   reached before any untyped site with valid arguments), so no single-condition test of them can fail at HEAD without
   a contrived order of checks. The two tests prove what Change 4 wants of them otherwise: a `CODE:` test that runs the
   command and compares the snapshot, so both leave `WITHOUT_CODE_TEST`.
2. **`docs/seat/agent-setup.md`**, phase 14's Check, now says that the doctor with only the timer's `FIX` exits 4 with
   `{"class":"environment","code":"GITHUB_DOCTOR_FAILED","next":null}`; it quoted exit 1 and UNTYPED, which this
   ticket changes. Change 2 names only `docs/commands.md`.
3. **BAD_ROOT's test gives the root as `.`**: a sub-folder of the project as `root` meets the shared module step first,
   which looks for the published copy of that folder (NO_PUBLISHED_COPY, exit 4), so the condition is reached by a root
   that resolves to the project but is not its exact path.
4. **Tests beyond the list of Change 4**, each failing at HEAD: HERDR_UNAVAILABLE on deliver, NOT_A_PROJECT on connect,
   and GITHUB_HANDOFF_GATE on a resolve of a claim a job answers (the second resolve covers the gate's case).
5. `READ_REFUSALS` entries gained an `exit` field (type `ReadFailure`), since the doctor's failure exits 4 and the
   test compared every entry with exit 1.

## Unmeasured

None: every change has a test here; no metric of `plan.md` → `## Measurement` covers this ticket. The Herdr call of
deliver is unchanged (`herdr agent prompt <pane> <text>`); only its failure's code changed, tested on a stub.

## Open points

- `validateClaimJob` (review, work) keeps its own BAD_CLAIM, BAD_ROOT and GITHUB_CLAIM_MISMATCH sites with its own
  messages, beside the shared helpers deliver and resolve use (out of scope here beyond the binding).
- A stale gate a crashed handoff left still makes `github resolve` refuse (now GITHUB_HANDOFF_GATE), as the raw EEXIST
  did; only review and work take such a gate over.
- Review note 2 (`review.md` → Round 1): `github disconnect` holds no fact and takes no lock, so a disconnect whose
  removal falls between connect's re-read under the jobs lock and its write of the binding reports "disconnected" while
  connect writes the binding back, as before this ticket; a rerun of disconnect removes it. The comment above the
  connect `STATE_CHANGED` test of `test/integrations/github-claims.test.ts` ("as a disconnect removes it") claims more
  than the lock gives; the next ticket that edits that file rewords it.
- Review note 4: `src/limit-registry.ts` names `recordNoJobAnswer` as the site of `github-answer-characters`; the
  check sits in `validateNoJobAnswer`, which `recordNoJobAnswer` runs through its operation. The next ticket that edits
  `src/limit-registry.ts` names the exact site.
