<!-- PL: Wynik R-197 (szkic implementera): setup roota i doctor modułu GitHub idą teraz za dowiązaniem do Node roota,
jak krok 4 agent-setup.md układa go na seacie, i przyjmują Node od `NODE_MAJOR` w górę. Dowiązanie musi należeć do
roota, jego folder i foldery nad nim mają być tylko roota, a cel musi być prawdziwym plikiem (bez kolejnego
dowiązania, co domyka lukę AC-6); źródło klucza nadal nie może być dowiązaniem. Testy padały przed zmianą, testy
zakresu, tsc i Biome są zielone; dokumentacja dzwonka opisuje układ seata. Stan: zamknięty, bramka zielona, recenzja
PASS w rundzie 1. -->

# R-197 outcome

## What was done

- Change 1, `src/integrations/github-doctor.ts`:
  - `SeatRoot` (`{ uid, top }`, default `{ uid: 0, top: "/" }`): root's uid and the folder where a walk up stops, as
    the setup's `rootUid` and `root`. The new walk `safeFolders(folder, allowed, top)` judges a real folder and every
    folder above it up to `top` (or `/`); `safeParents` keeps its behaviour and gains an optional `top`, default `/`,
    so its other callers (the CLI row, the key, the poller's state) are unchanged.
  - `rootExecutable(path, root = SEAT_ROOT)` follows a link: the real file must be a regular file, root's, not writable
    by group or others, executable, with every folder above its real path root's alone. When `path` is a link,
    `rootLink` also requires the link to be root's, its folder (by real path) and every folder above it root's alone,
    and the link to name its real file (see Deviations 1).
  - The Node row moved into the exported `checkRootNode({ seat, report }, root)`: it passes when `rootExecutable`
    holds and `nodeFailure(version)` of `src/platform/requirements.ts` accepts the version that `node -p
    process.versions.node` prints, i.e. major `NODE_MAJOR` or newer. Its name is `root-owned Node ${NODE_MAJOR} or
    newer interpreter`; its fix text is `install root's Node as docs/seat/agent-setup.md phase 4 says: root's release
    tree of Node ${NODE_MAJOR} or newer, which ${seat.node} links to; never link to the worker's NVM home; stop the
    timer until repaired`.
  - The alternate Node row moved into the exported `checkAlternateNode({ seat, report }, root)`, same check, fix text
    `make ${seat.alternateNode} root's link to root's Node, as docs/seat/agent-setup.md phase 4 says, or remove it;
    never link to a worker NVM home`. `checkRootInstall` and `checkPollerService` call both at the same place as
    before, so the rows keep their order.
  - The release's `bin/limen` and Herdr keep their rows and now go through the same link-following `rootExecutable`;
    a regular file passes as before.
- Change 2, `seat/github-setup.ts`:
  - `rootNode(input, path)` judges root's Node: a regular file as `rootOnly` does; a link must be root's (`is a link
    that root does not own`), its folder's real path and every folder above it up to the seat's root must be root's
    alone (`is a link below <folder>, which is not root's alone`), it must name its real file (`links to <target>,
    which leads through another link to <real>` / `which is missing`), and then the real file is judged by `rootOnly`
    (`links to <real>, which …`). Each text names the path at fault.
  - `requireRootFile` takes the judge as an optional last argument (default `rootOnly`); root's Node uses `rootNode`,
    and its refusal's `next` is `as root, install root's Node as docs/seat/agent-setup.md phase 4 says, then run the
    setup again`. The release's CLI and the key source keep `rootOnly`; `requireKeySource` still refuses a link
    (`is a symbolic link`).
  - `rootOnly` was split, with the same answers: `unlessMissing(path, read)` (a missing path is `undefined`, another
    failure is exit 4, as `rootOnly`'s `lstat` did) and `sharedPart(input, real)` (the walk, now also used for the
    link's folder).
- Change 3, docs:
  - `docs/seat/README.md` → GitHub doorbell: the setup needs root's Node as phase 4 installs it, 24 or newer, a
    root-owned release tree that `/usr/bin/node` and `/usr/local/bin/node` link to; one sentence states when the setup
    and the doctor accept that link. The last paragraph: root's Node as phase 4 installs it, never a link into a
    worker's home such as an NVM folder (in place of "a root-owned Node 24 binary source, not a symlink to …").
  - `docs/remote.md` → GitHub doorbell (opt in per project): the setup paragraph and step 6 name root's Node as phase
    4 installs it, 24 or newer, linked from both paths, never a link into a worker's home; the Alice staging block no
    longer copies a Node 24.19.0 binary over `/usr/bin/node` and `/usr/local/bin/node`, and a sentence before it says
    root's Node comes from phase 4 (Deviations 3).
- Change 4, tests, written first:
  - `test/seat/github-setup.test.ts`, seven new tests: the install accepts a `/usr/bin/node` that is root's link into
    root's release tree of Node; three refusals (exit 1, no change, the path named with `, which is not root's alone`)
    when the file the link names, a folder above it, or the folder that holds the link is writable by others; a link
    that leads through another link in the worker's home is refused, naming it; a missing root's Node gives the new
    `next`; a key source that is a link is still refused.
  - `test/integrations/github-doctor.test.ts`, seven new tests on a fixture of phase 4's layout with the test's uid as
    root's and the fixture as the top: the Node row passes for majors `NODE_MAJOR` and `NODE_MAJOR + 2`; it asks for
    repair for `NODE_MAJOR - 1`; the alternate row passes for the link; the Node row asks for repair when a folder of
    the tree or the link's own folder is writable by others, and for a link through another link in a folder writable
    by others. The file's first line names root's Node too.

## Proof

Each command was run from the repository root. "Gate TMPDIR" means `TMPDIR=$HOME/.cache/limen-rebuild-gate`, the
private folder the gate gives the tests (`adrian-rebuild/tools/gate-env.mjs`).

- Before the change (tests written, source unchanged):
  - `node --test test/seat/github-setup.test.ts` → exit 1: tests 28, pass 22, fail 6 (output below).
  - `node --test test/integrations/github-doctor.test.ts` → exit 1: the file does not load, `SyntaxError: The
    requested module '../../src/integrations/github-doctor.ts' does not provide an export named 'checkAlternateNode'`
    (tests 1, fail 1).
  - To see the doctor tests fail for the expected reason, the two rows were first exported with the old logic, only
    parameterised by root's uid and the top (`lstat` + `isFile()`, major exactly `"24"`, old names):
    `TMPDIR=<gate TMPDIR> node --test test/integrations/github-doctor.test.ts` → exit 1: tests 16, pass 10, fail 6
    (output below).
- AC-1: `node --test test/seat/github-setup.test.ts` → exit 0: tests 28, pass 28, fail 0 (same with the gate TMPDIR).
- AC-2: `TMPDIR=<gate TMPDIR> node --test test/integrations/github-doctor.test.ts` → exit 0: tests 16, pass 16, fail 0.
  With the default TMPDIR (`/tmp`, mode 1777) the command exits 1 with one failure, "the private poller state line
  passes a root of the state at 0710 or 0700 …", which fails the same way at HEAD: `git archive HEAD` extracted into
  the session's scratch folder, `node --test --test-name-pattern="private poller state"
  <that copy>/test/integrations/github-doctor.test.ts` → tests 1, fail 1. Its walk of the state's parents reaches
  `/tmp`, which others can write; the gate's private TMPDIR is mode 0700. This ticket does not change that test or its
  check.
- AC-3: `npx tsc --noEmit` → exit 0, no output.
- AC-4: `npx biome check --error-on-warnings src/integrations/github-doctor.ts seat/github-setup.ts
  test/seat/github-setup.test.ts test/integrations/github-doctor.test.ts` → exit 0, "Checked 4 files … No fixes
  applied."
- AC-5: `git grep -n -e "Node 24 binary" -e "Node 24 at" -e "Node 24 interpreter" -e "root-owned Node 24" --
  src/integrations/github-doctor.ts seat/github-setup.ts docs/seat/README.md docs/remote.md` → exit 1, no output.
- AC-6 (judgment), the evidence for the reviewer:
  - Each part another account could write fails a check: the real file (owner, mode), each folder above its real path
    up to the top, the link's owner, the link's folder and each folder above its real path, and any further link (the
    link must name its real file, so no other link, and no folder of one, lies on the way).
  - Mutation runs, each reverted at once: with the "names its real file" condition removed, only "… leads through
    another link …" fails, in the doctor's and in the setup's file; with the link's folder walk removed, only "… when
    the folder that holds the link is writable by others" fails, in both files.
  - The key source stays refused as a link (test above; `requireKeySource` unchanged).
- Related suites: `TMPDIR=<gate TMPDIR> node --test --test-concurrency=4 test/seat/github-setup.test.ts
  test/integrations/github-doctor.test.ts test/cli/github.test.ts test/outcome.test.ts test/registry.test.ts
  test/seat/deploy.test.ts test/seat/units.test.ts test/structure.test.ts test/references.test.ts
  test/platform/requirements.test.ts` → exit 0: tests 358, pass 358, fail 0. `test/templates.test.ts` with
  `test/references.test.ts` and `test/structure.test.ts` → exit 0: tests 102, pass 102.
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("… PL summaries: 833 files; ticket folders: 185; … 0 errors").
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, "Checked 44 files … No fixes applied."
- The full gate was not run (D-161 (a)); the main session runs it.

### Failing output before the change

`node --test test/seat/github-setup.test.ts`, the six failures:

```
✖ the install accepts a /usr/bin/node that is root's link into root's release tree of Node
  AssertionError [ERR_ASSERTION]: refused: root's Node /tmp/limen-github-setup-hmBPeR/usr/bin/node is no regular file; the poller runs it as root installed it
  next: as root, install root's Node 24 at /usr/bin/node as docs/seat/agent-setup.md phase 4 says, then run the setup again
✖ the install refuses a /usr/bin/node link when the file the link names is writable by others, with exit 1, names it and changes nothing
✖ the install refuses a /usr/bin/node link when a folder above that file is writable by others, with exit 1, names it and changes nothing
  expected: /\/opt\/node-v26\.15\.0-linux-x64, which is not root's alone/
✖ the install refuses a /usr/bin/node link when the folder that holds the link is writable by others, with exit 1, names it and changes nothing
  expected: /\/usr\/bin, which is not root's alone/
✖ the install refuses a /usr/bin/node link that leads through another link in the worker's home, with exit 1, naming it
  expected: /\/home\/worker\/node, which leads through another link/
✖ the install refuses a missing root's Node with exit 1, and its next step installs it as phase 4 of the seat setup says
  expected: /next: as root, install root's Node as docs\/seat\/agent-setup\.md phase 4 says,/
```

Each refusal test got `refused: root's Node <root>/usr/bin/node is no regular file` (exit 1, no change), which names
no part of the link, or the old `next`. "the install refuses a key source that is a symbolic link …" passed, as it
should: it guards behaviour that stays.

`TMPDIR=<gate TMPDIR> node --test test/integrations/github-doctor.test.ts` with the old logic exposed, the six
failures (`actual` / `expected`):

```
✖ the Node line passes root's link into root's release tree of a Node of major NODE_MAJOR or newer
    actual: [ false, false ]                                        expected: [ true, true ]
✖ the alternate Node line passes root's link into root's release tree of Node
    actual: [ false, 'alternate Node path is not worker-controlled' ]  expected: [ true, … ]
✖ the Node line asks to repair a Node of a major below NODE_MAJOR behind the same link
✖ the Node line asks to repair a link when a folder of the tree the link names is writable by others
✖ the Node line asks to repair a link when the folder that holds the link is writable by others
✖ the Node line asks to repair a link that leads through another link in a folder writable by others
    actual: [ false, 'root-owned Node 24 interpreter' ]             expected: [ false, 'root-owned Node 24 or newer interpreter' ]
```

The two passing cases fail because the old check refuses any link; the four repair cases fail only on the row's
name, since the old check refused every link anyway (they guard the new check, as the mutation runs show).

## Deviations from the ticket

1. A link must name its real file: `rootLink` (doctor) and `rootNode` (setup) refuse a link whose target, resolved
   against the link's folder, is not its own real path, so a link to another link, or through a folder that is a
   link, is refused. Change 1's literal rule judges only the first link and its folder; a second link on the way
   could lie in a folder the agents' account writes (for example `/usr/bin/node` → `~worker/node` → root's tree),
   and the check would pass while that account could point it at its own Node, against AC-6. Judging every link of a
   chain and every link folder in a target path would need a step-by-step resolver in both files; refusing a chain is
   the smaller rule and phase 4's layout (`ln -sfnT /opt/$node_dir/bin/node /usr/bin/node`) passes it. A test in each
   file covers it.
2. The doctor's check takes root's uid and the top of the walk (`SeatRoot`), not the uid alone: no fixture in the OS
   temporary folder can pass a walk up to `/`, which is uid 0's, and `/tmp` is writable by others; the setup's tests
   give `root` the same way. On the seat both stay `0` and `/`.
3. `docs/remote.md`: besides the two sentences of fact 6, the Alice staging block no longer copies a Node 24.19.0
   binary to `/usr/bin/node` and `/usr/local/bin/node` (its download, checksum, extraction and two `install` lines),
   and the sentence before it names phase 4 as Node's source. That block is part of the operator trial; D-248, quoted
   in the ticket, names "the copied binary", and R-193's Open point 2 lists those lines. Followed after phase 4, the
   block would replace root's links with an older copy. The Herdr lines of the block stay as they were.
4. The version is judged by `nodeFailure` of `src/platform/requirements.ts`, the one rule of "`NODE_MAJOR` or newer"
   (T-25 (2)); the row's name and fix text use `NODE_MAJOR` from the same module.
5. Tests beyond Change 4's list: the chain refusal in both files (Deviation 1), the link's own folder in the doctor,
   and the refusal's `next` for a missing root's Node in the setup.
6. The doctor's root-executable check keeps that file's policy for a part it cannot read (`lstat`, `readlink`,
   `realpath`, `stat`): the row is a `FIX`, as `rootExecutable` and `safeParents` did before; no failure passes. The
   setup keeps its own: a missing part is an answer, another read failure ends it with exit 4 (T-01).
7. The setup does not check an executable bit on root's Node: Change 2's parenthetical defines "as in Change 1" as
   the link followed and its folder judged, and `rootOnly` never checked that bit; the doctor's row does.

## Unmeasured here

- The setup and the doctor on the seat's own layout (`/usr/bin/node` and `/usr/local/bin/node` linked into
  `/opt/node-v26.15.0-linux-x64`): `unmeasured`. The doorbell stays off while D-113 keeps the projects paused, and the
  ticket adds no deployment step (Out of scope). No `plan.md` → `## Measurement` metric (M-NN) covers it.

## Open points

1. `docs/remote.md` still stages Herdr 0.9.1 for Alice in the same block, while phase 4 installs Herdr 0.9.3; and
   `:56` and `:176` say "Node 24" in the seat's requirements lists (R-193's Open point 2). Neither is a doorbell sentence
   of fact 6, and AC-5 does not match them.
2. The setup's `rootOnly`/`rootNode` and the doctor's `rootExecutable` remain two implementations of one root-owned
   check (they were two before this ticket); `src/platform/root-owned.ts`, "the one check of a root-owned path", reads
   root's uid from a test knob rather than a parameter. Merging them is a change outside this ticket's files.
3. The configured paths' own folders (`/usr/bin`, `/usr/local/bin`) are judged by their real paths, as before; a link
   among those folders themselves would be judged at its real path only. Both are real folders on the seat.
4. `rootNode` reads the link with `realpath(dirname(path))` and `readlink(path)` unguarded, so a read failure other
   than a missing path (the link removed between `lstat` and `readlink`) ends the setup as exit 5, not a `SeatFailure`
   exit 4 naming the path; `sharedPart`'s `stat` has the same gap since before this ticket (review note 1).
5. The doctor test "the private poller state line passes a root of the state at 0710 or 0700 …" fails under the
   default `/tmp` (mode 1777), at HEAD as well, and passes under the gate's own `TMPDIR` (review note 2): its walk
   reaches the temporary folder, whose mode a test should not depend on; for R-083, which renames and tidies tests.

## Fails before

The main session's own run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-197.fails` → exit 0. It ran the two changed test files at HEAD: 29 tests, 22 pass, 7
fail. `test/integrations/github-doctor.test.ts` fails as a file, since HEAD's doctor exports no `checkAlternateNode`
(`SyntaxError`); the implementer's intermediate run under Proof shows its six new cases failing for their own reason.
The six of `test/seat/github-setup.test.ts` that fail are the new tests:

- `✖ the install accepts a /usr/bin/node that is root's link into root's release tree of Node`
- `✖ the install refuses a /usr/bin/node link when the file the link names is writable by others, with exit 1, names it and changes nothing`
- `✖ the install refuses a /usr/bin/node link when a folder above that file is writable by others, with exit 1, names it and changes nothing`
- `✖ the install refuses a /usr/bin/node link when the folder that holds the link is writable by others, with exit 1, names it and changes nothing`
- `✖ the install refuses a /usr/bin/node link that leads through another link in the worker's home, with exit 1, naming it`
- `✖ the install refuses a missing root's Node with exit 1, and its next step installs it as phase 4 of the seat setup says`

## Gate

`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-197.gate` → exit 0: 3671 tests, 3671 pass,
then 800 tests, 800 pass; 0 fail. The doctor's poller-state test, which the implementer saw fail under `/tmp` (mode
1777) on HEAD as well, passes under the gate's own `TMPDIR`.

## Review

Round 1 `PASS` (`review.md`): AC-1–AC-6 met, six notes, none blocking, each accepted with its reason; notes 1 and 2
are Open points 4 and 5.
