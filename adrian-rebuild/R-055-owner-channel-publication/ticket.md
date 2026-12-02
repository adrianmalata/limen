<!-- PL: Ticket R-055 (po podziale D-182): osobne konto kanału właściciela co minutę publikuje `main` projektu na GitHubie
tylko przez fast-forward i tylko do ostatniego commita, który pokrywa reguła pokrycia (land z markerem `landed` i nowym
polem `from`, trailer `Limen-Command:` komendy Limena, tymczasowa reguła folderów ticketów do R-065), po każdej publikacji
zapisuje kopię opublikowaną w `/var/lib/limen/published/<id>/`, a niepokryty commit i serię awarii zgłasza alertom.
Napisany 1.12 w dzień (`limen-rebuild-62`) z inwentarza `evidence/inventories/R-055.md`, D-181, D-182 i D-183. W nocy
2.12 (przy `9139353`) dostał notatkę recenzji R-054: land ustala SHA gałęzi raz i to ono przechodzi sprawdzenia i merge
(decyzja 9); w nocy też nazwy `coverage-rule.ts` i `LIMEN_COPY_ROOT` (decyzje 11, 13) i poprawki z recenzji
(decyzje 14, 15). Stan: `done`. -->
# R-055 The owner channel publishes `main` by the coverage rule

## Problem

`main` reaches GitHub only when Adrian pushes it by hand, and the agents' account holds a GitHub token with write
access, so "only the human pushes `main`" rests on a client-side hook a job can skip and on a credential every job
holds (A-006). Nothing in Limen knows which commits are covered, and no published copy exists for prompts to read
(A-011 (a)).

Sources (each quoted as decided):
- A-006 Decision: "Publication of `main` is done automatically by the owner channel's timer (own clone, fetch as data,
  fast-forward only), only when every new commit is covered: (1) a `limen land` result with the `landed` marker; (2) a
  change only in `spec/` made by Limen commands, with the command entry; (3) `limen land --owner <branch>` through the
  owner channel, owner files only. An uncovered commit is not published, and I get a notification with the commit and
  the reason. `accepted-risk`: deliberate forgery of markers by a job."
- B1″ (§2): "a separate account accepts it only with a forced command. Its timer publishes `main` by the coverage rule
  (A-006) from its own clone (`git fetch` from the agents' repo as data, fast-forward only). It holds the only GitHub
  token with write access; the agents' account gets a read-only token."
- D-181 (2): "the copy is a working tree of the published `main` at its SHA, one per project, at
  `/var/lib/limen/published/<id>/` (a code constant with a test knob, T-03; `<id>` as R-050's unit), written only by the
  owner channel's account, folders 0755 and files 0644, so the agents' account reads and cannot write; the writer builds
  the new tree beside the old one and swaps it in with one rename."
- D-182: (1) "until R-065's `ticket commit`, a commit that changes only ticket folders under `spec/` and `spec/build.md`
  is covered, by a rule marked until R-065 in code"; (2) "a Limen command covers its own commit with a trailer
  `Limen-Command: <command> <argument>`; the coverage rule accepts it only when the commit changes nothing but what that
  command may change"; (4) "the owner channel's state starts" at Adrian's last hand push; (5) R-055 holds "the account's
  seat tool and units, the coverage rule with (1) and (2), the copy's writer, the `uncovered-commit` alert".
- T-22 (3): "the bell gets the event kind `uncovered-commit` with the fixed fields project and SHA (A-066)". T-02:
  timers "retry 3 at their next run and ring only after several in a row". T-03: settings come from root-owned seat
  files; test knobs are read only in test mode. T-25 (1): one module per guarantee. T-04, T-37 (1): the owner channel
  reads records read-only, through the boundary parsing module. D-010: the forced command and the units call `node
  /opt/limen/seat/<tool>.ts` by absolute path. D-084: an alert is one line of at most 100 characters. D-085: units from
  typed data, `install --account`, re-rendered by `seat/deploy.ts` at each tag. D-117 (3): what is published, and where,
  comes from root's entries; the agents' registry only names a registered project with no entry.

Facts at `aadc166` (`evidence/inventories/R-055.md` sections 1–5, 13; checked by the main session):
- No code pushes (`git grep -i push` over `src seat hook bin`); the agents' account holds the write token (D-012,
  D-110); rule 9 of `docs/seat/agent-setup.md:71` still says only the human pushes, after "land".
- Land's `merged` step writes `{ sha: headCommit(repository), at }` right after `mergeBranch`
  (`src/job/landing.ts:244-262`); `mergeBranch` is `git merge --no-edit` (`src/project/git.ts:316-323`), so a land may
  fast-forward and the marker holds no pre-merge HEAD. `Landed = { sha, at }` (`src/job/record.ts:261`).
- The closing commit's message is `Close ${codes}: ${close.reason}\n`, through the project's `prepare-commit-msg` and
  `commit-msg` hooks (`src/project/lanes.ts:425-460`); land's and `ticket done`'s closes change only ticket folders and
  `spec/build.md` (`:433-451`). Ticket folders are `spec/features/<lane>/[<month>/]FNNN-slug`
  (`src/project/series.ts:87`).
- Retire moves a marked record to `.limen/archive/<YYYY-MM>/<id>/` 24 hours after its marker
  (`src/runtime/retiring.ts:22-23`).
- The alerts' events are one list (`seat/alerts.ts:120-152`); their install grants read rights by ACL
  (`seat/alerts.ts:611-650`); units in `seat/units.ts`, credentials by `LoadCredential=` (`seat/units.ts:63-64`); the
  main watcher counts 15 failed runs before `main:unwatched` (`seat/main-watch.ts:1-6`); `seat/deploy.ts` re-renders
  the alerts' units (`:56-59`).

## Change

1. The land marker records where `main` was: `Landed` gains `from`, the HEAD before the merge, which the `merged` step
   reads before `mergeBranch` and writes with `sha` in the same marker write. The record's parse accepts a marker with
   or without `from` (a full hex object id when present). Land also resolves `limen/<id>` to its SHA once, in
   `mergeChecks` under the land's hold, and the owner-file check, the strict ticket check, the test-line cap and the
   merge all take that SHA, so a process still writing in a done job's worktree cannot move the branch between the
   checks and the merge; the merge commit keeps the message git writes for the branch (`Merge branch 'limen/<id>'`)
   (Decision 9).
2. Closing commits carry their command: the closing commit of `limen land <id>` ends its message with the trailer
   `Limen-Command: land <id>`, and that of `limen ticket done <codes>` with `Limen-Command: ticket done <codes>` (codes
   joined by commas, no spaces), after a blank line, before the project's hooks run.
3. `src/project/coverage-rule.ts` (new), the one module of the coverage rule (T-25 (1)), used by the owner channel here and
   by `replay` in R-134. Given a repository holding both tips, the published tip `P`, the candidate tip `A` and the
   land markers, it returns the publication target and, when it stops short of `A`, the first uncovered commit and its
   reason:
   - the paths a commit changes are those against its first parent, `--no-renames` (a rename counts at both ends);
   - a commit that changes an owner file (R-054's predicate) is covered by no rule of this ticket (reason
     `owner-files`; R-135 adds the owner channel's own rule);
   - rule (1): a marker with `from` covers the commits reachable from its `sha` and not from its `from`; a marker
     without `from` covers nothing;
   - rule (2): a commit whose message holds exactly one `Limen-Command:` trailer naming a command of the module's table
     is covered when every path it changes is one that command may change: `land` and `ticket done` may change ticket
     folders and `spec/build.md`; the table is where R-065, R-066, R-070, R-134 and R-135 add theirs;
   - the temporary rule of D-182 (1): a commit whose paths are all in ticket folders or `spec/build.md` is covered;
     marked in code as removed by R-065, with a test that names it;
   - the walk: for each commit `F` of `A`'s first-parent chain after `P`, oldest first, every commit reachable from
     `F` and from neither `P` nor the previous `F` is covered; the target is the newest `F` for which this holds on the
     whole way and of which `P` is an ancestor; the first commit that fails (oldest first in topological order) is
     reported with reason `uncovered`; when `P` is no ancestor of `A`, the target is `P` and `A` is reported with reason
     `diverged`.
4. `src/project/published-copy.ts` (new), the one module of the owner channel's files beside the copy, which R-133,
   R-134 and R-135 read: the folder `/var/lib/limen/published` as a code constant with the test knob
   `LIMEN_COPY_ROOT` (registered in `src/config.ts`, read only in test mode; Decision 13); `<id>` from R-050's function of the
   project root (`coordinatorId`, `src/runtime/coordinator-session.ts`); the copy's stable path `<folder>/<id>`, a symbolic link to the tree `<folder>/.<id>-<sha>`; a reader
   that returns the copy's path and SHA, or `undefined` when there is no link; the state file `<folder>/<id>.state`
   (JSON: the project's name, the published SHA, the blocked commit with its reason and first time, the count of failed
   runs in a row and the last failure) with its writer and its parse at the boundary (T-27).
5. `seat/owner-channel.ts` (new), the owner channel's seat tool, by absolute path (D-010):
   - `run`, the timer's service on the owner channel's account: for each root-owned entry, fetch GitHub's `main` as
     `P` with the token and the agents' `main` as `A` from the checkout as data into its own bare clone (no checkout,
     no hook of the agents' repository runs); read the land markers of the checkout's `.limen/jobs/` and
     `.limen/archive/` through `src/job/record.ts`'s parse; judge with Change 3; push the target to GitHub's `main`
     without force when it is past `P`; write the copy when the link is absent or names another SHA; write the state
     file. The first run takes GitHub's `main` as published (D-182 (4)). The token reaches git only through a
     credential helper reading the service's credential, never in an address, an argument or another process's
     environment. A project whose run fails counts one more failed run in its state file and the run goes on with the
     next; the run exits 4 when any project failed, 0 otherwise; a held commit is no failure (T-02).
   - The copy's writer: the tree of the target commit written with Git's index tools (a temporary index read from the
     commit and checked out into `.<id>-<sha>` beside the old tree), never `git archive`, so no `export-ignore`
     attribute of the published tree can leave a file out; then a new link renamed over `<id>` in one `rename`; the
     previous tree is kept and older trees removed. The service's `UMask=0022`, so no entry of the copy is writable by
     group or others.
   - `command`, the forced command: reads `SSH_ORIGINAL_COMMAND`, splits it on spaces with no shell, and runs the named
     action from one table; this ticket's table is empty, and an empty or unknown action exits 2 naming the known
     ones, so R-134, R-135 and R-069 each add one entry.
   - `install --account <name>` as root (D-085's pattern): refuses before any change unless it runs as root, the
     account exists and is not the agents', the token file `/etc/limen/owner-token` is root's with mode 0600 and the
     entries folder `/etc/limen/owner` is root's with mode 0700 and holds, per project, `<project>.checkout` (an
     absolute path) and `<project>.remote` (an `https://github.com/` address); then grants the account read rights by
     ACL on each checkout's `.git`, `.limen/jobs` and `.limen/archive` (with default ACLs, so new files stay readable)
     and traverse rights on their parents, makes `/var/lib/limen/published` the account's with mode 0755, places and
     verifies the units, enables the timer and starts the service once, so each project's copy exists when it ends.
     Run again, it changes nothing already in place. `units --account <name>` writes the units again for
     `seat/deploy.ts`.
   - A registered project with no entry is named in the run's output, never published (D-117 (3)).
6. `seat/units.ts`: the owner channel's service (`Type=oneshot`, `User=` the account, `UMask=0022`, `LoadCredential=`
   for the token and the entries folder, `/usr/bin/node /opt/limen/seat/owner-channel.ts run`) and its timer, every
   minute as the alerts', from typed data through `src/platform/systemd-units.ts`, with golden tests. `seat/deploy.ts`
   writes them again at each tag when the owner channel's service exists, as it does the alerts', and so the GitHub
   doorbell's units when its service exists (R-126 review, the implementer's open point 3).
7. `seat/alerts.ts`: two events in the one list, read from the state files of `/var/lib/limen/published`, which need
   no grant: `<project> uncovered-commit <sha12> <reason>` once per blocked commit, and `<project> publish:failed`
   once per run of 15 failed runs in a row (the main watcher's count), each through the one sender and its record of
   what was sent.
8. Texts: `docs/seat/README.md` gets "The owner channel" (the account, the forced command, the entries, the token, the
   timer, the copy, the two alerts); `docs/seat/agent-setup.md` rule 9 says that the owner channel publishes `main` and
   that the agents' `gh` login holds a read-only token; `docs/commands.md` names land's and `ticket done`'s trailer.
9. Tests:
   - `test/project/coverage-rule.test.ts` (new), on fixture repositories: a fast-forward land and a merge land each covered
     by `from`; a hand commit on `main` between a job's base and its merge land is not covered by that land, also when
     the worker merged `main` into its branch; a marker without `from` covers nothing; a trailer commit covered, and
     one that also changes `src/` or names an unknown command not; the temporary rule; an owner file in any commit
     uncovered with `owner-files`; covered A, uncovered U, covered B publishes A and reports U; `diverged`.
   - `test/project/published-copy.test.ts` (new): the layout, the reader, the state file's parse refusing a malformed
     file.
   - `test/seat/owner-channel.test.ts` (new), with a local bare repository as GitHub and a fake runner where a system
     call is needed: a run publishes a land and writes the copy; a second run changes nothing; an uncovered commit
     stops publication, writes the state, and is no failure; a failed fetch counts a failed run and exits 4 while the
     next project still publishes; the copy swap keeps the old tree readable through the run, no entry has a group or
     other write bit, and an `export-ignore` attribute leaves no file out; the token appears in no argument; `command`
     exits 2 on an empty and an unknown action; `install` refusals and a second `install` changing nothing.
   - `test/seat/units.test.ts`, `test/seat/alerts.test.ts` (both events, each once), `test/seat/deploy.test.ts`,
     `test/cli/land.test.ts` (`from` written for a merge and a fast-forward, the trailer, a commit added to the branch
     after the checks not merged), `test/cli/ticket.test.ts`
     (`ticket done`'s trailer), `test/job/record.test.ts` (a marker with and without `from`).

## Out of scope

- `hold`, `replay` and `limen/held/*` in `limen status` (R-134); `land-owner`, its rule and T-10's size refusal, the
  modules header (R-135); the readers' switch to the copy and the exit 4 with no copy (R-133); the hook on `main` and
  the end of the temporary rule (R-065); a check run on the published `main` (R-122).
- The word of a job record's publication and of a group's finding (R-136, D-183 split).
- A workspace without Git, which has no `main` (D-181 (3)); a project whose entry is missing is only named.

## Acceptance

- AC-1: `node --test test/project/coverage-rule.test.ts test/project/published-copy.test.ts` → exit 0.
- AC-2: `node --test test/seat/owner-channel.test.ts test/seat/units.test.ts test/seat/alerts.test.ts test/seat/deploy.test.ts` → exit 0.
- AC-3: `node --test test/cli/land.test.ts test/cli/ticket.test.ts test/project/lanes.test.ts test/job/record.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-055.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-055.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7: `git grep -n 'after the human says' -- docs/seat/agent-setup.md` → exit 1.
- AC-8 (judgment): no commit reaches GitHub's `main` unless a rule covers it, a hand commit cannot ride on a land, the
  token reaches nothing but git's credential helper, the agents' account cannot write the copy, and an uncovered commit
  or a run of failures reaches the phone once.

## Migration

- Records: `from` is additive; markers written before the deployment have none and cover nothing, which is safe since
  the owner channel's state starts at Adrian's last hand push after the deployment (D-182 (4)); the fixture of Change 9
  holds both forms.
- Seat: step 5.1 writes `/etc/limen/owner-token` and the entries, runs `node /opt/limen/seat/owner-channel.ts install
  --account <name>`, and gives the account's key the forced command; each project's copy exists when `install` ends
  (5.23). Nothing in the projects' trees changes.

## Risk

- A project's `commit-msg` hook that rewrites the message may drop the trailer; until R-065 the temporary rule covers
  such a close, and after it the close is held and alerts, never published silently.
- A deliberate forgery of a marker's `from` or of a trailer by a job or the coordinator stays A-006's accepted risk.
- A fetch across accounts may need rights the tests cannot show; step 5.15 runs it on the seat.

## Rollback

`git revert $(git log --format=%H --grep='^R-055:' adrian-rebuild --)`; on the seat, disable the owner channel's timer,
move the write token back, and push `main` by hand as before; the copy folder can stay, nothing reads it before R-133.
A record whose `landed` marker gained `from` meanwhile is refused by the reverted parse as an unknown field (BAD_DATA,
as `HEAD` refuses it in `## Fails before`), so the rollback also removes `from` from those markers by hand (added in
the night, from the outcome's `fails-before.mjs` run).

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-62`), each by the session under D-183:
1. The marker records `from`: covering the commits reachable from `landed.sha` and not from the record's `base`, as the
   inventory proposed, would let a hand commit made on `main` after the job's base ride on a merge land unjudged.
2. R-055 depends on R-050 too, so the copy's `<id>` is R-050's function and not a second one (T-25 (1)).
3. The copy is written with Git's index tools, not `git archive`, which honours `export-ignore` from the published tree.
4. The state file beside the copy carries the blocked commit and the failures, so the alerts read it without a grant
   and the owner channel writes nothing the agents can change.
5. The reasons are `uncovered`, `owner-files` and `diverged`; `diverged` names the agents' tip, which R-134's `hold`
   can move aside.
6. The forced command's table starts empty, so R-134, R-135 and R-069 each add an entry with no change to the account.
7. The T-18 renames leave R-055 for R-136.

Added 2026-12-02 in the night (protocol step 2, at `9139353`; items 9 and 10 settled by the session under D-183 and
D-186):
8. The facts' places at `9139353`: since `aadc166`, R-126, R-127, R-128, R-049, R-054, R-129, R-136 and R-050 changed 13
   of the cited files, moving places without changing what the facts say: the `merged` step at `src/job/landing.ts`
   lines 248-267 (`mergeBranch` at 254, the marker `{ sha: headCommit(repository), at }` at 264) after `mergeChecks`
   (lines 216-241, which reads `limen/<id>` by name); `mergeBranch` at `src/project/git.ts` lines 324-326; `Landed` at
   `src/job/record.ts` line 264; the close's message at `src/project/lanes.ts` line 482; the alerts' events at
   `seat/alerts.ts` lines 121-122 and their grants by `setfacl` at 638; `LoadCredential=` at `seat/units.ts` lines
   71-72; the main watcher's 15 runs at `seat/main-watch.ts` line 70; `seat/deploy.ts` writes the alerts' units again
   (lines 55-58) and names no doorbell unit. Rule 9 of `docs/seat/agent-setup.md` is still at line 71, so AC-7's `git
   grep` finds 1 line at `HEAD`, as expected. R-050's function of the project root is `coordinatorId`.
9. The R-054 review note in `## Tickets` (R-054 `review.md` → Round 2, notes 1 and 2) is Change 1's last sentences:
   land's checks read `limen/<id>` by name and `git merge` reads it again, so a process still writing in a done job's
   worktree could move the branch between them; the marker R-055 writes must name what was checked, so land resolves the
   SHA once and checks and merges it. The merge keeps git's message for the branch, so the history reads as before.
10. The modules header of `limen --help` (`## Tickets` note R-055, R-062, D-122 (1)) is R-135's, as this ticket's
    `## Out of scope` and R-135's `ticket.md` say: R-055 brings no command an owner runs; the note now names R-135.

Added 2026-12-02 in the night, after the first implementer's `BLOCKED` (it wrote nothing), settled by the session
under D-183 and D-186 (a technical name and choices inside `## Change`, which the sources predict):
11. The coverage rule's module is `src/project/coverage-rule.ts` and its test `test/project/coverage-rule.test.ts`
    (Change 3, Change 9, AC-1; R-134's and R-135's `ticket.md` follow), because `src/project/coverage.ts` repeats the
    basename of the tracked `test/coverage.ts` (the T-28 scans' readers), which `test/structure.test.ts` refuses
    (D-189's rule). As D-189, the new file is renamed, not the existing one outside the ticket, and the guard gets no
    exception; the entry `src/project/coverage.ts` in `test/structure.test.ts`'s list of owner-channel modules
    follows the new name.
12. The implementer's technical choices inside `## Change`, taken as stated in its reply:
    (1) land merges the resolved SHA with `git merge --no-edit -m <message> <sha>`, the message from `git fmt-merge-msg
    --no-log` for `branch 'limen/<id>'`, so it is git's own branch message; (2) the owner channel's bare clones live in
    the service's `StateDirectory`, mode 0700, one per entry; (3) the fetch from the agents' checkout passes `-c
    safe.directory=<checkout>`, since git refuses a local fetch from another user's repository, and only `upload-pack`
    runs there (Risk 3, step 5.15); (4) the credential helper is the seat tool itself, `credential.helper` set to
    `/usr/bin/node /opt/limen/seat/owner-channel.ts credential`, reading `$CREDENTIALS_DIRECTORY/token`, so the token is
    in no argument, address or environment; (5) `install` also grants the account read on each project registry, as
    the alerts' install does, for D-117 (3)'s naming of a registered project with no entry; (6) "not the agents'
    account" means the account owns none of the entries' checkouts; (7) the state file's failure part records since
    when the current run of failures lasts, which keys `publish:failed`, so it rings once per run of 15, as the main
    watcher's `unwatched`; (8) `refs/heads/main` on both sides is a constant, as `REMOTE_MAIN` in `seat/main-watch.ts`.

Added 2026-12-02 in the night, after the second implementer's `BLOCKED` (it wrote nothing), settled by the session
under D-183 and D-186:
13. The test knob of the copy's folder is `LIMEN_COPY_ROOT`, not `LIMEN_PUBLISHED_ROOT` (Change 4; R-133's `ticket.md`
    follows): R-136's T-18 guard in `test/structure.test.ts` refuses an identifier of `src/`, `seat/` or `hook/` that
    holds "publish" outside the owner channel's modules, and the knob's key in `src/config.ts` is an identifier. As in
    D-189 and Decision 11, the new name moves, not the guard: adding `src/config.ts` to the owner channel's modules or
    an exception for one key would weaken it. "Copy" is D-181 (2)'s word for the folder. Outside the three owner
    channel modules (`seat/owner-channel.ts`, `src/project/published-copy.ts`, `src/project/coverage-rule.ts`) every
    identifier avoids "publish" in the same way (for example `copyFolder()`, `readCopyState()`, a state field `sha`);
    strings such as `publish:failed` and `/var/lib/limen/published` are not identifiers and stay. `test/config.test.ts`
    lists the knob among the test knobs.
14. Review round 1 (`review.md`): `PASS` with eight notes; F1–F7 for a fresh implementer (D-026), settled by the
    session under D-183 and D-186 (each closes a gap in a guarantee the ticket states: AC-8, T-25 (2), T-29 (3)):
    - F1 (note 1): `from` is taken from the merge's result, so a hand commit made between the read of `HEAD` and `git
      merge` cannot ride on the land: when `HEAD` after the merge is the checked SHA (a fast-forward), `from` is the
      `HEAD` read before it; otherwise `from` is the merge commit's first parent. A test makes a commit on the target
      in that window (the same pause as the late-commit test) and shows it uncovered.
    - F2 (note 2): a commit that changes no path is covered by no rule but rule (1): rule (2) and the temporary rule
      need at least one changed path, so an empty hand commit and its message are not published; a test.
    - F3 (note 3): the run reads the land markers after it has fetched the agents' `main`, never before, and
      `uncovered-commit` rings only when a second run still finds the same commit blocked (the state's block counts the
      runs that saw it), so a land between its merge and its marker write raises no alarm; tests for the order and the
      second run.
    - F4 (note 4): the local fetch from the agents' checkout runs with an environment without `CREDENTIALS_DIRECTORY`
      and without the credential helper's configuration; a test.
    - F5 (note 5): after each project's fetches the run runs `git -c gc.autoDetach=false gc --auto --quiet` in that
      project's bare clone, in the foreground, so the oneshot service never leaves a detached gc and loose objects do
      not pile up; a test of the call.
    - F6 (note 8, T-25 (2)): the project-name pattern and the full commit-id pattern are each defined once, in the
      module that owns the concept (the commit id where `src/job/record.ts`'s parse of `from` or an existing pattern
      already defines one; the project name in `src/project/published-copy.ts`), and imported elsewhere.
    - F7 (T-29 (3), the taste answer): "a merge land writes from … and keeps git's message for the branch" and
      "units writes this version's units for the account, verifies them and reloads, and refuses unless root" are each
      split into one test per mechanism.
    Notes 6 and 7 get no change (`review.md`): note 6's `unitsBack` meets a previous version without `github-setup.ts
    units` only at R-055's own first deployment and only with the doorbell's service installed, which the seat does
    not have (G1.10, the doorbell off), so it goes to `outcome.md` → Open points; note 7's test place is Deviation 2,
    with its reason.
15. Review round 2 (`review.md`; its first reply rejected by `review-verdict.mjs`, the second `PASS` with four notes):
    F8 for a fresh implementer (D-026), the last round of fixes, settled by the session under D-183 and D-186:
    - F8 (note 1, T-29 (2)): the test "units writes this version's units for the account, verifies them and reloads"
      asserts what its name says: the unit files written (their content the rendered units) and the `systemd-analyze
      verify` call before the reload.
    No change for the rest (`review.md`): the rejected reply's note that a hand merge of exactly the checked commit
    inside the milliseconds between land's read of `HEAD` and its `git merge` would be covered needs a person or the
    coordinator to race `limen land` with that very merge, which is A-006's accepted risk of a deliberate forgery, and
    the window cannot close without a lock hand commands do not take; F1's second test's guard shown by the
    implementer's mutation run (Deviation 19) and not by `fails-before.mjs`, since `HEAD` writes no `from` at all; the
    older copies of the two patterns in `seat/main-watch.ts`, `src/job/read-only.ts` and `seat/deploy.ts` (Open point
    6, outside Decision 14's scope); the credentials folder's fixed path (Open point 5, step 5.15); the state file
    rewritten each run while a commit is held (Deviation 16).
