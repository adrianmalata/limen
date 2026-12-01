<!-- PL: Ticket R-055 (po podziale D-182): osobne konto kanału właściciela co minutę publikuje `main` projektu na GitHubie
tylko przez fast-forward i tylko do ostatniego commita, który pokrywa reguła pokrycia (land z markerem `landed` i nowym
polem `from`, trailer `Limen-Command:` komendy Limena, tymczasowa reguła folderów ticketów do R-065), po każdej publikacji
zapisuje kopię opublikowaną w `/var/lib/limen/published/<id>/`, a niepokryty commit i serię awarii zgłasza alertom.
Napisany 1.12 w dzień (`limen-rebuild-62`) z inwentarza `evidence/inventories/R-055.md`, D-181, D-182 i D-183. Stan:
`ready (D-182)`, po R-054 i R-050. -->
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
   or without `from` (a full hex object id when present).
2. Closing commits carry their command: the closing commit of `limen land <id>` ends its message with the trailer
   `Limen-Command: land <id>`, and that of `limen ticket done <codes>` with `Limen-Command: ticket done <codes>` (codes
   joined by commas, no spaces), after a blank line, before the project's hooks run.
3. `src/project/coverage.ts` (new), the one module of the coverage rule (T-25 (1)), used by the owner channel here and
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
   `LIMEN_PUBLISHED_ROOT` (registered in `src/config.ts`, read only in test mode); `<id>` from R-050's function of the
   project root; the copy's stable path `<folder>/<id>`, a symbolic link to the tree `<folder>/.<id>-<sha>`; a reader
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
   - `test/project/coverage.test.ts` (new), on fixture repositories: a fast-forward land and a merge land each covered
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
     `test/cli/land.test.ts` (`from` written for a merge and a fast-forward, the trailer), `test/cli/ticket.test.ts`
     (`ticket done`'s trailer), `test/job/record.test.ts` (a marker with and without `from`).

## Out of scope

- `hold`, `replay` and `limen/held/*` in `limen status` (R-134); `land-owner`, its rule and T-10's size refusal, the
  modules header (R-135); the readers' switch to the copy and the exit 4 with no copy (R-133); the hook on `main` and
  the end of the temporary rule (R-065); a check run on the published `main` (R-122).
- The word of a job record's publication and of a group's finding (R-136, D-183 split).
- A workspace without Git, which has no `main` (D-181 (3)); a project whose entry is missing is only named.

## Acceptance

- AC-1: `node --test test/project/coverage.test.ts test/project/published-copy.test.ts` → exit 0.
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
