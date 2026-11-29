<!-- PL: Propozycja przed krokiem 4.8 (D-050): ewaluator prób tego samego zadania niezależny od nazw z rozwiązania
referencyjnego oraz odcięcie prób od produkcyjnych checkoutów projektów na seacie. Obie zmiany zostawiają wynik B.2 bez
zmian, bo żadna ważna próba B.2 nie ma kandydata. Stan: przyjęta jako D-155 (E1 + I1, próby po a0.4.1); polecenia na seat
powstaną przed próbami. -->

# M-05 after stage 4: the evaluator and the isolation (D-050)

The proposal D-050 asks for before step 4.8. Sources: `evidence/b2-same-task.md`, `tools/same-task.mjs` (unchanged since
`91cc2e4`, the runner of B.2), D-021, D-049, D-050.

## What B.2 showed

- Evaluation: `evaluate` lays the hidden tests over the candidate's tip (the newest `done` worker job's tip) and runs
  `npm ci --silent` and `npm run verify`. The hidden tests were the four files the reference changed under `test/`.
  The unit test imports `isNonce` and `parseProofAnswer`, names of the reference's API, so `tsc` failed on any other
  implementation, and the integration test never ran against the coordinators' code.
- Voids: two of four attempts were `void-contaminated`, both because a bash call of the coordinator read job evidence
  in the production checkout of synchronizer, whose absolute paths the project's committed notes hold. The runner
  detects this (a tool call that names the project path or the reference SHA) but does not prevent it.

## 1. The evaluator: hidden tests that name no symbol of the reference

- E1 (recommended): the hidden set keeps only the tests that drive the program from outside: the integration test and
  its helpers, without the unit test. The commands stay `npm ci --silent` and `npm run verify`, so the candidate's own
  gate runs too. No change to `same-task.mjs`: `--tests` names a folder that holds only these files. It holds if no
  file of the set imports a name from `src/`; a path to the CLI's entry file is not a name.
- E2 (fallback, if the helpers import names from `src/`): a black-box test written from F013's ticket, not from the
  reference, by the main session, checked by the same controls. It costs a test to write and review.
- Either way the controls run again before any attempt: the reference with the set passes the gate, and the start
  commit `1fe9df6` with the set fails it, at the integration test's behaviour, not at `tsc`.
- Seat check that chooses between E1 and E2 (agents' account; tried on a local fixture):
  `cd ~/synchronizer && for f in $(git diff --name-only 1fe9df6 948dfda -- test/); do echo "== $f"; git show 948dfda:"$f" | grep -nE '(\.\./)+src' ; done`
- B.2 stays as it is: its valid attempts have no candidate, so no evaluator changes their result (z. 40).

## 2. The isolation: the production checkouts are not there for an attempt

- I1 (recommended): root starts each attempt as a transient system service of the agents' account with
  `InaccessiblePaths=` both production checkouts. In that service's mount namespace the two folders cannot be read, so
  a committed absolute path leads nowhere; the runner's contamination check stays as the detector. Limen starts a
  job with `systemd-run --user --scope` (`src/platform/linux.ts`), which moves the process into the scope and keeps
  its mount namespace, so the jobs of an attempt are cut off too. The service needs `XDG_RUNTIME_DIR` of the account
  for its user manager. Lack of access is the strongest guarantee (z. 14). It is tried first with B.2's one-line smoke
  ticket, as in B.2's seat check.
- I2: the attempt's copy without the absolute paths in the project's notes. It changes the task's input, which D-050
  allows only with its own justification, and it hides only the paths the notes name.
- I3: no isolation, more attempts until three are valid. Each void costs about 45 minutes of the shared Max window,
  and B.2 lost two of four.
- B.2 stays as it is: the isolation changes neither the input nor the evaluation of a valid attempt.

## 3. The run

Three attempts with the same runner, input and route as B.2 (`--commit 1fe9df6`, `--reference 948dfda`, F013's
ticket, `--time-limit 180`, `--provider pi-claude --model claude-opus-5-5 --thinking xhigh`), Limen at the deployed
tag, each followed by `evaluate` and the runner's `report`; M-05's other signals (owner commands, `sleep` calls,
`status` reads, reply language, metaphors) from each attempt's session, as B.2 left them to read. About 2.5 hours of
the Max window, so the run is Adrian's choice of time. M-02 is read from the Claude Code session files of 4.1 (the
coordinator, done) and of 4.1's job part on a0.4.1, not from the CLI log (`## State`, 4.2 (a)).
