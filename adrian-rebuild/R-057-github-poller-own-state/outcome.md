<!-- PL: Wynik R-057 (noc 1.12, przy `ef02c7b`, szkic implementera): poller GitHuba nie pisze nic w drzewie workera
i nie uruchamia tam gita, claimy trzyma podwójnie we własnym stanie (prywatny 0600 z nonce'em, czytelna kopia 0640 w
`readable/`), blokadę w folderze projektu w tym stanie, a tożsamość repo bierze z pinu roota (`PINS`). PR z forka
przechodzi tylko od autora z prawem zapisu, `github poll` idzie przez runner, a doktor raportuje pin, tryby i blokadę.
Runda poprawek F1–F5 (Decision 11) dała testy pollera padające przy `HEAD` z własnego powodu, test `GITHUB_PIN`,
odmowę claimu odrzuconego przez poller (`GITHUB_CLAIM_REFUSED`) i nazwany stan nieczytelny (`GITHUB_STATE`, exit 4) w
`connect` i `disconnect`. Runda F6–F10 (Decision 12): komentarz nazywa granicę wyjątku `LIMEN_GITHUB_STATE_DIR` (po
Decision 13 bez nazwy, którą skan T-03 czyta jako niezarejestrowaną), test `GITHUB_NO_CLAIM` odrzuca każdą ścieżkę,
`status`, `resolve`, `deliver`, `review` i `work` też nazywają `GITHUB_STATE`, odpowiedź App na PR z forka mówi o
przekazaniu koordynatorowi, a nowe teksty mówią „the GitHub module”. Testy zakresu 265/265 (z `test/config.test.ts`),
`tsc`, `check.mjs` i Biome przechodzą; bramka sesji głównej na końcowym drzewie 1713/1713, `fails-before.mjs` exit 0
(63 testy padają przy `HEAD`). -->

# R-057 outcome

## Done

1. Paths of the poller's state, one module (Change 1): `src/integrations/github-review.ts` exports
   `pollerStateRoot()` (the registered exception `LIMEN_GITHUB_STATE_DIR` when set, else `/var/lib/limen-github/state`,
   moved from the doctor), `projectState(root, stateRoot?)` (SHA-256 of the root), `privateFolder`/`privateClaimPath`
   (`claims/`), `readableFolder`/`readableClaimPath` (`readable/`), `pinPath` (`repo`), `pollLock` (the guarded file
   `poll`, whose lock is `poll.lock`) and `readPin(state)` (ENOENT is no pin; a pin that holds no `owner/repo` is
   `GITHUB_PIN`, class environment, `next` `limen github doctor`). `claimPath` is gone, and `originRepository(root)` lost
   its `foreign` parameter (no `safe.directory` anywhere in the module). `readBinding` reuses the same `owner/repo`
   pattern. The `state` entry of `JOB_NAME_EXCEPTIONS` moved from the doctor to this module (Deviation 2 for `repo`).
2. The readable copy (Change 2): `src/integrations/github-poller.ts` `persist(state, claim)` writes the private claim
   (0600) and then the readable copy without `outcomeNonce` (0640), each with `atomicWrite`; the first write of a new
   claim (`newClaim`) does the same, the private one `exclusive`. `mirror()` and every write under `.limen/github/` are
   gone. On each pass every claim of the pinned repository gets its readable copy rewritten when its text differs
   (`keepReadable`), which migrates a state with no copies and repairs a copy a pass ended before.
3. Modes (Change 3): validate refuses a state root that is not a folder the poller owns at exactly 0700 or 0710
   (`GITHUB_CONFIG`, naming both modes), and a project's folder that is not the poller's or has group write or any bit
   for others (the project's failure, `unsafe poller state folder <path>`). Apply sets the project's folder to 0750,
   makes `claims/` 0700 and `readable/` 0750 (each checked the same way) and sets their modes on every pass
   (`ownState`). The poll lock is written at 0640. The setup makes the home and the state root 0710.
4. The pin (Change 4): validate reads the pin of each project with the github module on and a binding; no pin skips the
   project with `<root>: skipped: root has pinned no repository for it (docs/seat/github-setup.sh, PINS)`, a
   different `binding.repo` (case-insensitive) with `<root>: skipped: its binding names <binding>, and root's pin names
   <pin>`, both before any API call. The installation token and every API path use the pin (the poll passes
   `{ ...binding, repo: pin }` on); the no-job answer check and the re-handoff compare the claim with the pin. The
   poller names no `originRepository` and starts no git. `github connect` refuses `GITHUB_PIN_MISMATCH` when a pin
   names another repository than `origin`, and its line says, while no pin exists, that the poller polls the project
   once root pins it. The setup script takes the optional input `PINS` (one `<project root> <owner/repo>` per line,
   each root checked against the registry, each name against `owner/repo`): it makes the project's folder
   `limen-github:limen-github` 0750 and installs `repo` root-owned, group `limen-github`, 0640.
5. The lock (Change 5): `src/lock.ts` exports `readHolder(guarded)` (`free`, `live` or `abandoned`, with the owner's
   pid, read only) and `waitWhileHeld(guarded, { pause? })`: it returns at once on a free or abandoned lock, leaving it
   as it is, and waits for a live owner at most the module's bound, then `LOCK_TIMEOUT`; both reuse the module's own
   `readLock` and `abandoned`. `withPollLock(state, …)` (now private to the poller) takes `poll.lock` in the project's
   folder of the state at 0640. `github disconnect` reads the poll lock's holder, then removes `binding.json` and only
   `waitWhileHeld`s the poll lock (the read before the removal came with the fix round, Done 16).
6. Forks (Change 6): `Pull` carries `user` and `head.repo` (both nullable). For a pull whose head repository is null,
   missing, or another than the base (case-insensitive), the pull's author must pass `authorized`; otherwise the claim
   is made with the receipt `refused: its head is in <the fork X | a fork that was deleted>, and its author <login>
   cannot write to <repo>`, reconcile posts the reason through `reply()` as the claim's terminal comment (so a retried
   poll posts it once) and nothing is handed off. `authorized` accepts `admin` and `write`; the S10 fixture's `triage`
   is `read`. `github work` has no fork rule of its own (Deviation 6); since the fix round, `github review` and
   `github work` refuse a claim the poller refused (Done 15).
7. The project side (Change 7): `connectDoorbell` makes `.limen/github` (no `claims/`) and sets it and `.limen` to
   2750. `LEFTOVERS` gains `.limen/github/claims` and `.limen/github/poll.lock` ("the claim mirror (R-057)"), the
   second with its `LOCK_NAME_EXCEPTIONS` entry.
8. The doctor (Change 8): new exported checks `checkPollerState` (the "private poller state" line: 0710 or 0700, fix
   text naming 0710), `checkGithubFolder` (`.limen/github` not group-writable), `checkPin` (present and naming the
   binding's repository; the fix names `PINS`), `checkProjectState` (the project's folder the poller's, group
   `limen-github`, 0750; `claims/` 0700 and `readable/` 0750 once a poll made them) and `checkPollLock` (an OK line
   that names `free`, `held by a live poller (pid N)` or `abandoned by pid N, which the next poll takes over`; a lock
   it cannot read is a `FIX`). `checkProject` runs them after the access check. The default state root comes from
   `pollerStateRoot()`.
9. The runner (Change 9): `github poll` is an `operationHandler`; `pollGithub` runs `runOperation` whose validate
   checks the settings, the state root, the App key (the JWT) and each project's switch, binding, folder and pin, and
   writes nothing; its apply polls each planned project under its lock and returns the failures, which the handler
   throws as the worst one after the apply (Deviation 7). `github poll` left `OUTSIDE_RUNNER`.
10. Texts (Change 10): the App's notices name `limen github status` on the owning seat, not a path; the refusals of
    `refuseHeldGate` and `GITHUB_NO_CLAIM` name the claim id, not a path; the comment above `refuseHeldGate` says the
    poller alone writes the copy but takes the job id from a job record a job can write. `docs/remote.md` (setup
    block with `PINS`, steps 4 and 7, the fork rule beside the authorisation sentence, the gate rule and the state
    paragraph) and `docs/seat/agent-setup.md` phase 12 (`PINS="$PROJECT_DIR $PROJECT_REPO"` and a check of the pin)
    describe the readable copy, the modes, the lock in the private state and the pin.
11. Splitting (T-27 (1)): the poller's `reconcile` and `request`, both changed here, lost their three "split pending"
    Biome suppressions; they are now `reconcile`, `reconcileJob`, `reconcileWithoutJob`, `takeAnswer`, `request`,
    `newClaim`, `discussionOf`, `threadOf`, `forkRefusal` and the pass's `planned`, `checkedPass`, `pollProjects`.
12. Tests (Change 11), each new or changed:
    - `test/cli/github.test.ts`: the readable copy beside the private one, without the nonce, at 0640, and
      `.limen/github` unchanged by a poll ("limen github poll: …"); the modes a poll gives; a state root at 0750 and a
      project's folder at 0770 refused with no API call; an unpinned and a mismatched project skipped with no API call;
      a fork review by an author without write refused with one comment across two polls and no prompt; one by an
      author with write handed off; a deleted fork refused; `github work` on a fork's claim starting its job; an older
      state (0700 folders, no copies) migrated by one poll; the poll taking over an abandoned lock in its own state;
      `github connect` (2750, no `claims/`, the line on the pin) and `GITHUB_PIN_MISMATCH`; `github disconnect` past an
      abandoned lock writing nothing, and waiting out a live lock (exit 3) writing nothing; `github deliver`,
      `github status` (golden) and `GITHUB_NO_CLAIM` on the readable copy; the existing coordinator tests now write
      the readable copy in the state.
    - `test/integrations/github-claims.test.ts`, `test/integrations/github-poller.test.ts`, `test/s10-doorbell.test.ts`:
      fixtures on the readable copy, the pin and the 0710 root; S10 asserts the readable copies and nothing but
      `binding.json` in `.limen/github` after the first poll.
    - `test/lock.test.ts`: `waitWhileHeld` after a release, on an abandoned lock (left as it was), and its bound
      (`LOCK_TIMEOUT`, lock unchanged); `readHolder` for free, live and abandoned.
    - `test/integrations/github-doctor.test.ts` (new): the five checks as functions.
    - `test/project/leftovers.test.ts`: the two entries listed, and dropped while the binding and the answers stay.
    - `test/structure.test.ts`: the A-063 scan (`gitUses`) of the poller and its fixture test; `OUTSIDE_RUNNER`,
      `LOCK_NAME_EXCEPTIONS`, `JOB_NAME_EXCEPTIONS` and `ERRNO_TYPED` updated.
    - `test/registry.test.ts`: `WITHOUT_SUCCESS_TEST` and `WITHOUT_CODE_TEST` shrink (Deviation 3).

Fix round 1 (`ticket.md` → Decision 11, F1–F5; all in `test/cli/github.test.ts` but for the code named):

13. F1, the poll tests on a state an older poller accepts too: `stateRoot` makes the state's root 0700 (was 0710),
    `pin` makes the project's folder 0700 (was 0750), and `poller` makes `.limen/github/claims` as an older `connect`
    did (Deviation 10); the new poller accepts all three, sets the folder to 0750 on its pass and writes nothing in
    `.limen/github/claims`. The fork tests read the poller's own claim in `claims/` (`heldClaim`), which both pollers
    write, instead of the readable copy. The fork handed-off test now has an author, `bob`, who is not the commenter,
    and asserts the poller's request for `bob`'s permission (Deviation 11); `onePull` answers `bob` as a writer. A new
    test, "github poll accepts a root of its state at 0710, as the setup makes it, and goes on to GitHub", pins the
    setup's 0710; the refusal test keeps its 0750 root. S10 keeps the setup's modes (Open point 5).
14. F2: "GITHUB_PIN: github poll fails a project whose pin holds no owner/repo, exits 4, names the pin and asks no
    GitHub API" (exit 4, `{class: environment, code: GITHUB_PIN, next: limen github doctor}`, the project's line names
    the pin's path, no request). No code changed (Deviation 12).
15. F3: `validateClaimJob` (`src/integrations/github-claims.ts`) refuses, after the claim's binding check and before
    the claim's handoff gate, a claim whose receipt starts with the poller's refusal: `GITHUB_CLAIM_REFUSED`, class 1,
    `next` null, "the poller refused claim <id> and handed it to no coordinator, so no job starts for it; the App's
    comment on GitHub gives the reason". The message leaves out the receipt's reason, which holds GitHub's login and
    fork names and would reach the coordinator's model. The receipt prefix is `POLLER_REFUSAL` in
    `src/integrations/github-review.ts`, its one module now that the poller and the coordinator side both read it
    (T-25 (1)); the poller's private `REFUSED` is gone. The code is in `GITHUB_CLAIM` of `src/registry.ts`, the
    shared group of `github review` and `github work`. Tests: "GITHUB_CLAIM_REFUSED: github review of a claim the
    poller refused …" (its checks reach the local remote of `pullRequestOrigin`, so before the fix it started the
    review job) and "GITHUB_CLAIM_REFUSED: github work on a claim the poller refused …", each exit 1 with the snapshot
    of the project and the poller's state identical; `pullRequestClaim` takes the claim's extra fields.
16. F4: `fromPollerState(root, read)` (`src/integrations/github-claims.ts`, private) runs one read of the project's
    folder of the poller's state and turns an `EACCES` into `GITHUB_STATE`, class 4, `next` `limen github doctor`:
    "this account cannot read <folder>, the project's folder of the poller's state; root runs the GitHub module's setup
    step again (docs/seat/github-setup.sh), which makes the state's root 0710 and this folder 0750" (F10 replaced "the
    doorbell's", Done 23). `connect` reads root's
    pin through it, before its first write as before; `disconnect` reads the poll lock's holder through it before it
    removes `binding.json`, and waits through it after. Decision 11 (c): no existing code names a poller state the
    coordinator's account cannot read; `GITHUB_CONFIG` is the poller's own setting failure, read as the poller (its
    App key, its projects file, its state root), so F4 uses `GITHUB_STATE`. An environment code is declared in no
    registry entry, as `GITHUB_PIN` and `GITHUB_CONFIG` are not. Tests: "GITHUB_STATE: github connect when this
    account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical" and
    "GITHUB_STATE: github disconnect when this account cannot enter the poller's state exits 4, names its folder and
    keeps the binding"; the test's account owns the state, so a root with no bits stands in for a 0700 root of the
    poller's account (`plantWithStateToClose` gives it its mode back before the cleanup).
17. F5: the connect success test is two: "limen github connect: binds origin and leaves .limen/github at 2750 with no
    claims folder" (A-062) and "limen github connect: while root has pinned no repository for the project, says the
    poller waits for that pin" (D-170).
18. Texts: `docs/remote.md` step 7 says that `connect` and `disconnect` read the poller's state before they write and
    fail with `GITHUB_STATE` when this account cannot read it, and the fork sentence says that `github review` and
    `github work` refuse a refused claim with `GITHUB_CLAIM_REFUSED`; the comment above the `github work` fork test
    cites Decision 11 (b) instead of Decision 6.

Fix round 2 (`ticket.md` → Decision 12, F6–F10):

19. F6: the comment on `POLLER_REFUSAL` (`src/integrations/github-review.ts`) states the refusal's limit: it holds for
    every reader of the default state, and while the registered exception `LIMEN_GITHUB_STATE_DIR` lasts, a process
    that sets it reads another state, whose copies the poller did not write; R-126 replaces the six `LIMEN_GITHUB_*`
    exceptions (D-174). The comment above the refusal in `validateClaimJob` now says the refusal holds there "within
    the limit `POLLER_REFUSAL` states" (Deviation 15). The note that joins R-126's notes in `plan.md` → `## Tickets` is
    the main session's, since `plan.md` is reserved (Open point 8).
20. F7: the test "GITHUB_NO_CLAIM: github work on a claim with no readable copy exits 1, names the claim and no path,
    and leaves the snapshot identical" asserts that the message holds no `/` at all, so it rejects the mirror's path,
    which `HEAD`'s message named (`.limen/github/claims/105.json`), as well as the state's; a comment above it says
    so. No code changed.
21. F8: every read of the poller's state in `src/integrations/github-claims.ts` goes through `fromPollerState`:
    `copyText` (the readable copy, which `github resolve`, `github deliver` and `github status` read, and the stale
    gate's re-check under the jobs lock), `readableNames` (the listing of `github status`) and the claim's read in
    `validateClaimJob` (`github review`, `github work`, through the view's `text`). So a state this account cannot read
    fails each of the five with `GITHUB_STATE`, exit 4, `next` `limen github doctor`, before its first write. The
    private `copyPath` is gone; its one use is the read inside `fromPollerState`. Tests, in `test/cli/github.test.ts`:
    "GITHUB_STATE: github status when this account cannot enter the poller's state exits 4, names its folder and leaves
    the snapshot identical" and the same sentence for `github resolve`, `github deliver` (which also asserts that no
    prompt reached Herdr), `github review` and `github work`, on the helpers `closedState` (a plant with claim 104's
    readable copy whose state root has no bits, as in F4's tests) and `stateFailure`. No registry entry declares the
    code (Deviation 13).
22. F9: the App's refusal reply (`refusalReply`, `src/integrations/github-poller.ts`) says "A pull request from a fork
    is handed to the coordinator only when its author can write to the repository." in place of "gets a review only
    when its author can write", as the poller does under Decision 11 (b); its comment says that the rule covers every
    request on such a pull.
23. F10: the texts this ticket added say "the GitHub module": `GITHUB_STATE`'s message ("root runs the GitHub module's
    setup step again (docs/seat/github-setup.sh)"), the pin's line of `docs/seat/agent-setup.md` phase 12 ("A seat with
    more projects that use the GitHub module lists each"), and the comment above the fork refusal test (Deviation 14).
    `GITHUB_CLAIM_REFUSED`'s message and the pin's lines in `src/` and the setup script (the poll's skip lines,
    `GITHUB_PIN`, `GITHUB_PIN_MISMATCH`, the doctor's `checkPin`, the script's `PINS` messages) held no "doorbell"
    already. Older texts stay.
24. Texts that follow F8 (Deviation 15): `docs/remote.md` step 7 says that each `limen github` command of the account
    that reads the poller's state (`connect`, `disconnect`, `status`, `deliver`, `resolve`, `review`, `work`) reads it
    before it writes anything and fails with `GITHUB_STATE` (exit 4) when it cannot; the module's head comment,
    `fromPollerState`'s comment and the test file's head line say the same.

## Proof

All from the repository root on the final tree of fix round 2, at `HEAD` `ef02c7b`. As D-161 (a) says, I ran the
tests of the scope, `npx tsc --noEmit`, `check.mjs` and Biome, not the gate (AC-9) and not `fails-before.mjs` (AC-8),
which are the main session's. The poll tests need the gate's private `TMPDIR` (outside it the poller rightly refuses a
state under `/tmp`, "unsafe owner or permissions on /tmp", at `HEAD` too), so every `node --test` run below set
`TMPDIR` to `gate-env.mjs`'s folder through `--import` of a `data:` module (`node --test
--import='data:text/javascript,process.env.TMPDIR="<gate TMPDIR>"' <files>`).

- AC-1–AC-7 and the other files the fix rounds touch or whose subject they change, in one run: `node --test
  test/cli/github.test.ts test/registry.test.ts test/structure.test.ts test/s10-doorbell.test.ts
  test/integrations/github-claims.test.ts test/integrations/github-poller.test.ts
  test/integrations/github-doctor.test.ts test/lock.test.ts test/project/leftovers.test.ts test/help.test.ts
  test/cli/old-hosted.test.ts`: exit 0; tests 246, pass 246, fail 0 (round 1's ten files, 237 tests, plus F8's five
  tests and the four of `test/cli/old-hosted.test.ts`, which a search for readers of the changed docs named).
- AC-3 alone, `node --test test/cli/github.test.ts`: exit 0; tests 59, pass 59, fail 0 (54 after fix round 1, plus
  F8's five).
- The round 1 runs of the leftovers' and the exception registry's other readers (`test/cli/init.test.ts`,
  `test/cli/status.test.ts`, `test/config.test.ts`) stand: neither fix round changes them.
- `npx tsc --noEmit`: exit 0, no output.
- AC-10 `npx biome check --error-on-warnings .`: exit 0 ("Checked 316 files in 637ms. No fixes applied.");
  `npx biome check --error-on-warnings adrian-rebuild`: exit 0 ("Checked 36 files in 234ms. No fixes applied."); both
  after the last edit of this file.
- AC-10 `node adrian-rebuild/tools/check.mjs`: exit 0 ("… PL summaries: 431 files; ticket folders: 88; changes: 85
  entries; 0 errors"), after the last edit of this file but this line.
- AC-11 `git grep -n -e '.limen/github/claims' -e 'safe.directory' -- src/integrations/github-poller.ts
  src/integrations/github-review.ts src/integrations/github-claims.ts docs/remote.md`: no line. The fixture's
  `.limen/github/claims` of Done 13 and F7's comment are in the test file, which AC-11 does not scan.
- Added comment lines: `git diff -U0 -- src test docs | grep -E '^\+\s*(//|\*|/\*\*|#)' | grep -E '^\+.{121,}$'` lists
  none.
- AC-8, AC-9: the main session's runs.
- Decision 13 (gate fix): the comment on `POLLER_REFUSAL` says "the six registered GitHub exceptions" in place of Done
  19's `LIMEN_GITHUB_*`, which T-03's scan read as an unregistered name. Then `node --test test/config.test.ts`: exit 0;
  tests 19, pass 19, fail 0; the scope run above plus that file: exit 0; tests 265, pass 265, fail 0; `npx tsc
  --noEmit`: exit 0; `npx biome check --error-on-warnings .` and `… adrian-rebuild`: exit 0 (316 and 36 files, "No
  fixes applied."); `check.mjs`: exit 0 ("… PL summaries: 431 files; ticket folders: 88; changes: 85 entries; 0
  errors"), before this line got its numbers. No deviation.
- AC-12 (judgment), for the reviewer: the poller's only writes are under its state (`persist`, `newClaim`,
  `keepReadable`, the cursors, the lock, `ownState`); its reads of the project are `binding.json`, the module switch,
  the outcomes folder and the job records; the A-063 scan finds no git and no `originRepository` in it; the group gets
  0710 on the root, 0750 on its project's folder and `readable/`, 0640 on copies and the lock, nothing on `claims/`;
  the identity is the pin only; a fork review by an author without write gets one comment and no handoff, and a job
  of the coordinator's account that names that claim by hand starts none (F3); one poll migrates an older state (the
  migration test); `connect` and `disconnect` write nothing when this account cannot read the poller's state (F4),
  and `status`, `resolve`, `deliver`, `review` and `work` name that state as `GITHUB_STATE` before any write (F8).

## Fails before

Round 1's implementer wrote the new and changed tests first and ran them against the source as at `HEAD` (the only
source change then was `R`'s new exports, which no test imports and no code used), through the same `TMPDIR`:

- `node --test test/lock.test.ts test/project/leftovers.test.ts test/integrations/github-doctor.test.ts
  test/integrations/github-poller.test.ts test/integrations/github-claims.test.ts` → exit 1; tests 33, pass 22,
  fail 11:
  ```
  SyntaxError: The requested module '../src/lock.ts' does not provide an export named 'readHolder'
  SyntaxError: The requested module '../../src/integrations/github-doctor.ts' does not provide an export named 'checkGithubFolder'
  ✖ listLeftovers names .limen/github/claims and .limen/github/poll.lock as leftovers of the cut claim mirror
  ✖ dropLeftovers removes the claim mirror's folder and poll lock and keeps the binding and the no-job answers
  ✖ the terminal reply of a claim whose job retire moved to the job archive carries its result and names its folder
  ✖ STATE_CHANGED: github work whose stale gate's claim copy names a job between validate and apply exits 3 …
  ```
  (the four claims tests and the three poller tests fail on the readable copy and on the new seam's argument).
- `node --test test/cli/github.test.ts test/s10-doorbell.test.ts test/structure.test.ts` → exit 1; tests 122,
  pass 73, fail 49: every poll test (the 0710 root and the pin), every coordinator test (the claim read from the
  project), the new connect, disconnect, deliver, status, fork and migration tests, S10, and in the structure file
  "A-063: the GitHub poller names no originRepository and starts no git", "T-38: every change command without movedBy
  goes through the runner…", the job-record-file scan (the doctor still names `state`) and the code-check ratchet
  (the poller's two `NodeJS.ErrnoException` lines).

Fix round 1 (Decision 11). The tests of F2–F5 and F1's fixture changes but the last (the mirror folder of Done 13)
were written first and run against the working tree as round 1 left it, through the same `TMPDIR`:

- `node --test --test-name-pattern='GITHUB_PIN:|GITHUB_CLAIM_REFUSED|GITHUB_STATE|limen github connect:|accepts a
  root of its state at 0710|asks for the right of a fork|refuses the pull request of a fork|fork was deleted|readable
  copy beside|gives the project.s folder|skips a project' --import=… test/cli/github.test.ts` → exit 1; tests 15,
  pass 11, fail 4. The four, as F3 and F4 expect (diff lines as printed, `+` actual, `-` expected):
  ```
  ✖ GITHUB_STATE: github connect when this account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical
    +   1,
    +   'UNTYPED',
    -   4,
    -   'GITHUB_STATE',
    +   false,
    -   true,
  ✖ GITHUB_STATE: github disconnect when this account cannot enter the poller's state exits 4, names its folder and keeps the binding
    +   1,
    +   'UNTYPED',
    -   4,
    -   'GITHUB_STATE',
    +   false,
    -   true,
    -       '.limen/github/binding.json': 'ad8f6111a7d5dd9a41dbfec68f5b931c3e1e861d8252a77bc7ece0ee97fa2688',
  ✖ GITHUB_CLAIM_REFUSED: github review of a claim the poller refused exits 1, names the claim and leaves the snapshot identical
    +   0,
    -   1,
    +     class: 'ok',
    +     code: null,
    +     ids: {
    +       job: '2026-12-01-pr-7-review-104-2bce1581'
    +     },
    -     class: 'refused',
    -     code: 'GITHUB_CLAIM_REFUSED',
    +       '.limen/github/inflight/104': 'directory',
    +     refs: 'refs/heads/limen/github-pr-7-104 ba19a9cbd2a832afa1b099f7af128b47b8b5995f\n' +
  ✖ GITHUB_CLAIM_REFUSED: github work on a claim the poller refused exits 1, names the claim and leaves the snapshot identical
    +   0,
    -   1,
    +     class: 'ok',
    +     code: null,
    +     ids: {
    +       job: '2026-12-01-pr-7-task-104-76b6707a'
    +     },
  ```
  So `connect` failed on the raw `EACCES` of root's pin, which `failureOf` makes `UNTYPED` (exit 1), with no "0710" in
  its text; `disconnect` failed the same way after it had removed `binding.json`; `review` and `work` started their
  job on the refused claim. The 11 that passed: F2's test, whose code came with round 1 (Deviation 12); F5's two,
  which split a passing test; and F1's eight, whose failure belongs to `HEAD`'s poller (below), not to this tree.
- After the code of F3 and F4, the same tests and the rest of the scope pass (Proof).

F1, each named poll test against `HEAD`'s poller, reasoned from `git show HEAD:src/integrations/github-poller.ts`; my
run of the new test file against an export of `HEAD`'s code to a private temporary folder was refused by this session's
permission rules, so the main session's `fails-before.mjs` run is the one that confirms it. What `HEAD`'s poller does
with the fixtures (root 0700, project folder 0700, `.limen/github/claims` present, root's `repo` file ignored): it
accepts the root (`(mode & 0o077) === 0`) and the project's folder and makes `claims/` 0700 (`project()`); it reads
`origin` with git, which the fixture sets to `acme/widget`; it writes each claim to `claims/<id>.json` in its state and
mirrors it to `.limen/github/claims/<id>.json` (`mirror()`, through `atomicWrite`, which makes no folder); it checks
only the commenter's permission and the base repository (`accept()`), so it hands every open pull of the repository
off. Without the fixtures' 0700 project folder it would fail every pinned project on "unsafe poller claim directory"
(`UNTYPED`, exit 1), and without `.limen/github/claims` every new claim on the mirror's `ENOENT` (Deviation 10).

| Test | `HEAD`'s poller | Where the test fails there |
|---|---|---|
| "limen github poll: writes a claim's readable copy beside its private one, …" | exit 0, hands claim 104 off, writes no `readable/` | `readFile` of `readable/104.json`: `ENOENT` (the readable copy) |
| "github poll gives the project's folder of its state 0750, …" | keeps the folder 0700, makes no `readable/` | `stat` of `readable`: `ENOENT` (the modes) |
| "github poll skips a project root has pinned no repository for, …" | polls the project and asks GitHub | `[status, skip line, requests]`: no skip line, requests made (the pin) |
| "github poll skips a project whose binding names another repository than root's pin, …" | the same | the same (the pin) |
| "github poll refuses the pull request of a fork whose author cannot write, …" | hands it off on the first poll, posts nothing on either | `sent.length` 0 against 1, no reason in a body (the fork rule) |
| "github poll asks for the right of a fork pull request's author apart from the commenter's …" | hands it off, never asks for `bob` | `asked` false against true (the author's check) |
| "github poll refuses a pull request whose fork was deleted …" | hands it off, posts nothing | `sent.length` 0 against 1, a prompt sent (the fork rule) |
| "github poll accepts a root of its state at 0710, …" | refuses the root: `GITHUB_CONFIG` "poller state directory must be private and poller-owned", exit 4 | `[status, asked]` `[4, false]` against `[0, true]` (the 0710 root) |

The migration test and "A-018: github poll takes over a poll lock in its own state …" fail at `HEAD` on their own
mechanisms as well (`HEAD` makes no `readable/` and no readable copy for an older state; it takes its lock in
`.limen/github/` and leaves the state's one), and F2's test on its code (`HEAD` ignores the pin, asks GitHub, and the
fetch sink's empty answers end it in `GITHUB_CONFIG`, "did not issue an installation token"). The poll tests not named
here, whose mechanisms this ticket does not change (the network, the switch, the limits file, the projects file), are
expected to pass at `HEAD` now that its poller accepts their state; the refusal test of a 0750 root still fails there,
on its text (`HEAD` refuses with no "0700 or 0710").

Fix round 2 (Decision 12). The tests of F7 and F8 were written first and run against the working tree as fix round 1
left it, through the same `TMPDIR`:

- `node --test --test-name-pattern='GITHUB_NO_CLAIM|GITHUB_STATE' --import=… test/cli/github.test.ts` → exit 1; tests
  8, pass 3, fail 5. The five of F8 fail on their code (diff lines as printed, `+` actual, `-` expected; the plant's
  folder shortened):
  ```
  ✖ GITHUB_STATE: github status when this account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical
    AssertionError [ERR_ASSERTION]: EACCES: permission denied, scandir '<gate TMPDIR>/limen-plant-…/poller/ca7d26eb…/readable'
    {"class":"refused","code":"UNTYPED","next":null}
    +   1,
    +   'UNTYPED',
    -   4,
    -   'GITHUB_STATE',
  ✖ GITHUB_STATE: github resolve when this account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical
    AssertionError [ERR_ASSERTION]: EACCES: permission denied, open '<gate TMPDIR>/limen-plant-…/poller/af3e7644…/readable/104.json'
    {"class":"refused","code":"UNTYPED","next":null}
    +   1,
    +   'UNTYPED',
    -   4,
    -   'GITHUB_STATE',
  ✖ GITHUB_STATE: github deliver when this account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical
    AssertionError [ERR_ASSERTION]: EACCES: permission denied, open '<gate TMPDIR>/limen-plant-…/poller/ed79f67d…/readable/104.json'
    {"class":"refused","code":"UNTYPED","next":null}
    +   1,
    +   'UNTYPED',
    -   4,
    -   'GITHUB_STATE',
  ✖ GITHUB_STATE: github review when this account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical
    AssertionError [ERR_ASSERTION]: EACCES: permission denied, open '<gate TMPDIR>/limen-plant-…/poller/a10d5eac…/readable/104.json'
    {"class":"environment","code":"CHECK_FAILED","next":null}
        4,
    +   'CHECK_FAILED',
    -   'GITHUB_STATE',
  ✖ GITHUB_STATE: github work when this account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical
    AssertionError [ERR_ASSERTION]: EACCES: permission denied, open '<gate TMPDIR>/limen-plant-…/poller/35af6d4b…/readable/104.json'
    {"class":"environment","code":"CHECK_FAILED","next":null}
        4,
    +   'CHECK_FAILED',
    -   'GITHUB_STATE',
  ```
  So `status`, `resolve` and `deliver` failed on the raw `EACCES`, which `failureOf` makes `UNTYPED` (exit 1), and
  `review` and `work`, whose read runs in the runner's validate, as `CHECK_FAILED` (exit 4, the runner's code for an
  untyped failure of a check); none named root's repair, and each left the snapshot identical. The three that passed:
  F4's two `GITHUB_STATE` tests, and F7's test, whose message the working tree already gave.
- F7 against `HEAD`'s message: for one run I set the working tree's refusal in `validateClaimJob` to `HEAD`'s text
  (`no claim ${id} in ${claimPath(root, id)}; the poller writes it when it claims a request`, with `HEAD`'s
  `claimPath`, `` join(githubDir(root), "claims", `${id}.json`) ``), and set it back right after. `node --test
  --test-name-pattern='GITHUB_NO_CLAIM' --import=… test/cli/github.test.ts` → exit 1; tests 1, pass 0, fail 1:
  ```
  ✖ GITHUB_NO_CLAIM: github work on a claim with no readable copy exits 1, names the claim and no path, and leaves the snapshot identical
    AssertionError [ERR_ASSERTION]: no claim 105 in <gate TMPDIR>/limen-plant-…/repo/.limen/github/claims/105.json; the poller writes it when it claims a request
    {"class":"refused","code":"GITHUB_NO_CLAIM","next":null}
        1,
        'GITHUB_NO_CLAIM',
        [
          true,
    +     true
    -     false
        ],
  ```
  At `HEAD` itself the test meets that same refusal: `HEAD` reads the claim from `.limen/github/claims/105.json`, which
  the fixture never writes, so it refuses `GITHUB_NO_CLAIM` with that message, exit 1, writing nothing; only the "no
  path" half fails, which is F7's mechanism. Before F7 the test passed at `HEAD` (round 2's `R-057.fails`, its ✔).
- After the code of F8 the same eight tests pass (exit 0; tests 8, pass 8, fail 0), and so does the rest of the scope
  (Proof).
- The five F8 tests at `HEAD`, reasoned from `git show HEAD:src/integrations/github-claims.ts`: `HEAD` reads a claim
  from the project, not from the poller's state, so the closed state does not reach it, and each ends otherwise than in
  `GITHUB_STATE`, exit 4: `status` lists the project's missing `claims/` as empty and exits 0; `resolve` and `deliver`
  fail on the raw `ENOENT` of `.limen/github/claims/104.json` (`UNTYPED`, exit 1); `review` and `work` refuse
  `GITHUB_NO_CLAIM` (exit 1).

The main session's run (AC-8) on the final tree, after F1–F10 and Decision 13: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-057.fails` → exit 0 (`fails-before: test/cli/github.test.ts,
test/integrations/github-claims.test.ts, test/integrations/github-poller.test.ts, test/lock.test.ts,
test/project/leftovers.test.ts, test/registry.test.ts, test/s10-doorbell.test.ts, test/structure.test.ts,
test/integrations/github-doctor.test.ts fail at HEAD (exit 1)`). It ran the nine new and changed test files against
`HEAD`'s code: tests 201, pass 138, fail 63. From that file, every failing test (two entries are files that fail to
load at `HEAD`, for the exports `readHolder` and the doctor's checks). F1 holds there: the poll mechanism tests fail
on their own mechanism, not on the root's mode: the readable copy and the `readable/` folder are missing (`ENOENT`),
the unpinned project's pass asks GitHub for a token, the fork refusal posts no comment, the fork handoff asks for no
author's right, and the deleted fork is handed off with its prompt; only the 0710 test fails on the mode, which is its
mechanism. The poll tests that check no changed mechanism (the network and rate-limit ones, the module switch) pass
at `HEAD` now.

```
✖ A-018: github poll takes over a poll lock in its own state whose poller is gone and goes on to GitHub
✖ limen github connect: binds origin and leaves .limen/github at 2750 with no claims folder
✖ limen github connect: while root has pinned no repository for the project, says the poller waits for that pin
✖ GITHUB_STATE: github connect when this account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical
✖ GITHUB_PIN_MISMATCH: github connect when root's pin names another repository than origin exits 1 and leaves the snapshot identical
✖ limen github disconnect: removes the binding past an abandoned poll lock and writes nothing else
✖ github disconnect while a live poll holds its lock in the poller's state waits out the bound, exits 3 and writes nothing else
✖ GITHUB_STATE: github disconnect when this account cannot enter the poller's state exits 4, names its folder and keeps the binding
✖ limen github poll: writes a claim's readable copy beside its private one, without the nonce, at 0640, and nothing in .limen/github
✖ github poll gives the project's folder of its state 0750, its readable folder 0750 and its claims folder 0700
✖ github poll accepts a root of its state at 0710, as the setup makes it, and goes on to GitHub
✖ GITHUB_CONFIG: github poll refuses a root of its state that its group may read, exits 4 and asks no GitHub API
✖ GITHUB_CONFIG: github poll fails a project whose folder of its state its group may write, names it and asks no GitHub API
✖ github poll skips a project root has pinned no repository for, says so on its line, and asks no GitHub API
✖ github poll skips a project whose binding names another repository than root's pin, names both, and asks no GitHub API
✖ GITHUB_PIN: github poll fails a project whose pin holds no owner/repo, exits 4, names the pin and asks no GitHub API
✖ github poll refuses the pull request of a fork whose author cannot write, with one comment across two polls and no handoff
✖ github poll asks for the right of a fork pull request's author apart from the commenter's and hands it off when that author can write
✖ github poll refuses a pull request whose fork was deleted and whose author cannot write
✖ github poll migrates a state at the older modes: its folders take the new modes and each claim gets its readable copy
✖ limen github deliver: rings the registered coordinator with the claim from its readable copy in the poller's state
✖ GITHUB_NO_CLAIM: github work on a claim with no readable copy exits 1, names the claim and no path, and leaves the snapshot identical
✖ limen github status: shows the binding and the newest readable copy of a comment claim in the poller's state
✖ limen github resolve: records the no-job answer under one name, and a second resolve of the claim refuses at its gate
✖ LOCK_TIMEOUT: github resolve while another process holds the jobs lock exits 3 and leaves the snapshot identical
✖ BAD_ENGINE: github work with an engine spawn refuses exits 2 before the claim's handoff gate exists
✖ GITHUB_ISSUE_REVIEW: github review of an issue claim exits 1 before the claim's handoff gate exists
✖ GITHUB_CONFLICT: github work on a claim that a job of another shape carries exits 1 before the claim's handoff gate exists
✖ GITHUB_CONFLICT: github work on a claim that an archived job of another shape carries names its folder and no command
✖ LOCK_TIMEOUT: github work whose spawn waits out the jobs lock exits 3 and leaves the snapshot identical
✖ STEP_FAILED: github work whose job record cannot be published exits 4 and takes the claim's handoff gate away
✖ limen github work: run again after a start that failed before its job record, it starts the job
✖ limen github work: run again after a crash left the claim's handoff gate with no job record, it starts the job
✖ GITHUB_HANDOFF_GATE: github work on a claim whose gate a starting job of the claim holds exits 1 and leaves the snapshot identical
✖ GITHUB_HANDOFF_GATE: github work on a claim that github resolve answered without a job exits 1 and leaves the snapshot identical
✖ GITHUB_HANDOFF_GATE: github work on a claim whose copy names a job with no record exits 1 and leaves the snapshot identical
✖ limen github work: a claim whose job retire moved to the job archive names that job and starts none
✖ GITHUB_HANDOFF_GATE: github work on a claim whose copy names a job by a value that is no job id exits 1 and prints no value
✖ GITHUB_CLAIM_REFUSED: github review of a claim the poller refused exits 1, names the claim and leaves the snapshot identical
✖ GITHUB_CLAIM_REFUSED: github work on a claim the poller refused exits 1, names the claim and leaves the snapshot identical
✖ GITHUB_STATE: github status when this account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical
✖ GITHUB_STATE: github resolve when this account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical
✖ GITHUB_STATE: github deliver when this account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical
✖ GITHUB_STATE: github review when this account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical
✖ GITHUB_STATE: github work when this account cannot enter the poller's state exits 4, names its folder and leaves the snapshot identical
✖ limen github review: run again after a crash between the claim's handoff gate and its job record, it starts the job
✖ limen github review: run again after the daily prune archived what a crashed handoff left, it removes the gate, says so and starts the job
✖ STATE_CHANGED: github work whose stale gate gets a job record of the claim between validate and apply exits 3 and takes nothing over
✖ STATE_CHANGED: github work whose stale gate's claim copy names a job between validate and apply exits 3 and takes nothing over
✖ GIT_FAILED: github review whose branch another process makes after the job record ends the job failed, keeps the gate and exits 4
✖ a rerun of github work whose stale gate is gone by its apply starts the job and reports no removed gate
✖ test/integrations/github-doctor.test.ts
✖ the terminal reply of a claim whose job retire moved to the job archive carries its result and names its folder
✖ the terminal reply of a claim whose job retire moved between the poller's lookup and its reads carries its result and names its folder
✖ the start reply of a claim whose job the poller first finds in the job archive names its folder, not limen show
✖ test/lock.test.ts
✖ listLeftovers names .limen/github/claims and .limen/github/poll.lock as leftovers of the cut claim mirror
✖ dropLeftovers removes the claim mirror's folder and poll lock and keeps the binding and the no-job answers
✖ S10: only an authorized request rings the doorbell, the App replies once each way and never approves
✖ T-38: every change command without movedBy goes through the runner, except the listed ones, and no listed one does
✖ A-063: the GitHub poller names no originRepository and starts no git
✖ T-25: outside the record module and the migration no file of src/, hook/, seat/ or docs/seat/ names a job record file
✖ T-25: outside src/system-error.ts no file of src/, hook/, bin/ or seat/ checks an error's code by hand, beyond the listed lines
```

The main session's gate (AC-9) on the final tree: `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-057.gate` → exit 0; tests 1713, pass 1713, fail 0 (375.8 s). Before it: after round 1's
implementation 1701/1701 (371.2 s; `fails-before.mjs` 60 failing of 189); after F1–F5 1708/1708 (375.3 s; 57 of 196);
after F6–F10 exit 1, 1712 of 1713, on F6's comment (Decision 13), which the gate fix changed.

## Deviations from the ticket

1. `GITHUB_NO_CLAIM` for every reader (Change 2): "A missing readable copy refuses as `GITHUB_NO_CLAIM` does today"
   is applied to `github resolve` and `github deliver` too, which today fail on a raw `ENOENT`; both registry entries
   declare the code. `HandoffGate`'s re-check under the jobs lock treats a copy gone since validate as
   `STATE_CHANGED`.
2. `JOB_NAME_EXCEPTIONS` gains `repo` for `src/integrations/github-review.ts` and `docs/seat/github-setup.sh`: the
   pin's file name, which Change 4 fixes as `repo`, is also a file of the old job record that the scan bans.
3. `test/registry.test.ts`: the new success tests take `github connect`, `deliver`, `disconnect`, `poll` and `status`
   off `WITHOUT_SUCCESS_TEST`, and the `GITHUB_NO_CLAIM` test takes that code off `WITHOUT_CODE_TEST` (both ratchets
   only shrink). `ERRNO_TYPED` loses the poller's two lines, which now use `hasCode`.
4. Splitting `reconcile` and `request` (Done 11) is beyond `## Change`; T-27 (1) asks it of a ticket that changes a
   function with a debt suppression.
5. With no `LIMEN_GITHUB_STATE_DIR` the poller now uses the default root (one module, Change 1) instead of refusing;
   a set relative value still refuses.
6. Fork scope (Change 6, Decision 6): the poller cannot tell a review from a work request (the coordinator chooses
   after the handoff), and the ticket's mechanism is a refused claim with no handoff, so every comment request on such
   a pull is refused; `github work` itself gained no fork rule, and on a fork pull whose author can write it starts
   its job as on any claim (tested). Kept as Decision 11 (b)'s night default, for Adrian to confirm; since the fix
   round `github review` and `github work` refuse a claim the poller refused (Done 15), which closes Open point 2.
7. A project's failure still ends the pass after the apply with its own class (as today), not through the runner's
   `stepFailure`, so a project's `GITHUB_CONFLICT` keeps exit 1 and does not become `REFUSED_AFTER_VALIDATE`. The
   registry entry drops `GITHUB_ORIGIN`, which the poll can no longer throw.
8. Texts kept: the line of `github status` ("local handoff copy (unverified)") and the registry summaries, since what
   the coordinator is shown is R-058's; `binding.json` stays 0660.
9. The live-lock disconnect test shows the wait by its bound (exit 3 with the lock held, nothing written); the end of
   the wait after a release is the lock module's test. It is not named `LOCK_TIMEOUT:`, since disconnect has removed
   the binding by then, so the shared snapshot rule of T-38 would not hold.
10. F1's fixtures (Decision 11 names the state's root only): a root of 0700 alone does not let `HEAD`'s poller reach
    the named tests' mechanisms, so two more fixture changes serve the same end. `pin` makes the project's folder 0700,
    since `HEAD`'s poller fails a project whose folder has any group bit ("unsafe poller claim directory", `UNTYPED`,
    exit 1), and `poller` makes `.limen/github/claims`, since `HEAD`'s mirror write fails with `ENOENT` without it; the
    new poller accepts both, sets the folder to 0750 and leaves `.limen/github/claims` as it is. The fork tests read
    the poller's own claim, which `HEAD` writes at the same place, instead of the readable copy it lacks.
11. F1's fork handed-off test: `HEAD`'s poller hands off every open pull of the repository, so a test in which the
    commenter is also the author cannot fail at `HEAD` on the fork rule. Its pull's author is now `bob`, a writer who is
    not the commenter, and it asserts the poller's request for `bob`'s permission; its name says so.
12. F2's test passes on the working tree as round 1 left it: round 1 wrote the `GITHUB_PIN` failure and no test of it,
    so F2 adds the test and no code. It fails at `HEAD`, which reads no pin (Fails before).
13. F8's "the registry entries declare the code": no entry declares `GITHUB_STATE`. It is of class environment (exit
    4; Decision 11 (c) and Decision 12's "(exit 4)"), and an entry's `refuses` names only the codes of class refused
    and usage that its path throws (`Entry` in `src/registry.ts`). `test/registry.test.ts` holds the registry to that:
    its declaration check reports an entry that declares a code which no refusal or usage error carries ("one
    declares ENVIRONMENT, which no refusal or usage error of the code carries", in the check's own test), so a
    declared `GITHUB_STATE` would fail "T-28 (1): every refusal and usage code of src/ and hook/ is declared by an
    entry or the shared list, and each declared code is thrown", and with it the gate (AC-9). `GITHUB_PIN`,
    `GITHUB_CONFIG` and F4's `GITHUB_STATE` are declared nowhere for the same reason (Done 16). With no declaration,
    the registry's rules ask no test of the code per command; each of the five commands has its own test anyway, as
    T-02's Check asks of every failure path (exit code and `code`), and each compares the shared snapshot.
14. F10, beyond its three named texts: the comment above the fork refusal test, which this ticket added, says "the
    GitHub module" too. The test helper `doorbell(p)`, an identifier this ticket added to `test/cli/github.test.ts`,
    keeps its name (Open point 7).
15. Texts beyond Decision 12's list, so that a text matches its code (Change 10): `docs/remote.md` step 7 and the
    comments named in Done 24 follow F8, and the comment above the refusal in `validateClaimJob`, which said that the
    refusal holds there, now points at the limit F6 states.

## Unmeasured

None of `plan.md` → `## Measurement` covers the doorbell; its seat check is `## Deployment` 5.17 (setup with `PINS`,
then `limen github doctor` with the pin, state and lock lines).

## Open points

1. Closed by the main session: `check.mjs` exited 1 only on the main session's uncommitted `plan.md` entry, a
   path-and-line reference to `src/config.ts`, which `check.mjs` resolves at `rebuild-base`, where that file does not
   exist. The main session rewrote the entry without the reference; `check.mjs` then exited 0.
2. Closed by F3 (Done 15): `github review` and `github work` refuse a claim whose receipt is the poller's refusal with
   `GITHUB_CLAIM_REFUSED`, before its handoff gate. What stays: `github resolve` on such a claim still records a no-job
   answer, which the poller never posts, since its reconcile replies with the refusal first; it writes only the
   coordinator's own gate and answer in `.limen/github/`, and no job starts.
3. Closed by F4 (Done 16) and F8 (Done 21): on a seat whose state root is still 0700 (before setup runs again with 0710
   and `PINS`), `connect`, `disconnect`, `status`, `resolve`, `deliver`, `review` and `work` fail with `GITHUB_STATE`
   (exit 4) before any write. Step 5.17 runs the setup first.
4. The setup script's pin step has no test here; R-126 moves the script to TypeScript.
5. S10 (`test/s10-doorbell.test.ts`), which F1 does not name, keeps the setup's modes (root 0710, project's folder
   0750): it is the one run of a whole poll on them. So at `HEAD` it still fails first on the root's mode.
6. Closed by F9 (Done 22): the App's refusal reply says that a pull request from a fork is handed to the coordinator
   only when its author can write, which is the rule under Decision 11 (b). If Adrian reverses (b), that sentence and
   the poller's rule change together.
7. The test helper `doorbell(p)` in `test/cli/github.test.ts`, added by this ticket, keeps the word that T-18 replaces
   with "the GitHub module"; F10 names texts, not identifiers, and the file's other uses are older. A rename (for
   example to `handingOff`) changes its definition and five calls.
8. F6's note for R-126 (the bypass through `LIMEN_GITHUB_STATE_DIR` while the exception lasts) joins R-126's notes in
   `plan.md` → `## Tickets`; the main session wrote it.
9. Review round 3, note 1 (D-092; the rounds of fixes are spent): the readable copy and the poll lock get 0640 only
   through the mode given to `open`, so a poller umask stricter than systemd's default 0022 (such as 0077) would make
   them 0600, and the coordinator's account would then fail with `GITHUB_STATE`, whose message names the folder, not
   the file. Nothing on the seat sets such a umask today (`docs/seat/limen-github.service` sets no `UMask`); R-126,
   which moves the doorbell's setup and units to TypeScript, sets the modes or the unit's `UMask` (its note in
   `plan.md` → `## Tickets`).
