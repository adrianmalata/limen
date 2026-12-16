<!-- PL: Wynik R-228 (16.12, przy `32e1d0a1`, PASS w rundzie 1): trzy starsze przejścia własności roota lekarza,
pollera i instalatora GitHuba oraz `rootExecutable` lekarza idą przez `src/platform/root-owned.ts`, który dostał zbiór
właścicieli i start „above"; lekarz czyta uid roota i górę z pokręteł modułu, instalator podaje swoje `root` i `rootUid`.
Odeszło 19 wartościowych handlerów lekarza i dwa rzutowania, a skan T-25 w `test/structure.test.ts` znajduje maskę
`0o022` w teście trybu poza modułem tylko w trzech wymienionych plikach. `## Fails before` to przebieg sesji głównej. Stan: zamknięty. -->

# R-228 outcome

## What was done

1. **One walk** (Change 1). `src/platform/root-owned.ts` gains `RootOwnedWalk`: `owners`, the uids whose parts a walk
   accepts (root's alone, `rootOwnedUid()`, when not given), and `start`, `path` (the real path and every folder above
   it, as before) or `above` (the folders above the real path alone; none when that path is the top). `rootOwnedUid()`
   (the former private `rootUid`) is exported, so a caller that judges a link's own entry or adds an owner reads root's
   uid from the module's knob. A part owned outside the set is named with the whole set ("not by root or uid 1001").
   `rootOwnedTreeProblem` keeps root alone. The module's header says who gives owners and a start, and names the scan.
2. **Who names root** (Change 2, Decision 1). The doctor's `SeatRoot` and `SEAT_ROOT` go; `checkRootNode` and
   `checkAlternateNode` take no second argument and walk to `rootOwnedNodeTop()`, the release, `bin/limen`, the CLI
   link and Herdr to `rootOwnedTop()`, and the link owner, the release's owner and the key's and state's root owner are
   `rootOwnedUid()`, where `0` was written. The setup keeps `root` and `rootUid` and gives them to the module as the
   top and the owner set (`rootPart`).
3. **The callers read the module's problem** (Change 1). `safeFolders`, `safeParents`, `rootOwnedRelease`, the walks of
   `rootLink` and `rootExecutable`, the poller's `privatePath` and the setup's `sharedPart` go. Their callers' own
   rules stay theirs: `rootExecutable`'s regular file and execute bit, `rootLink`'s and `rootNode`'s one root-owned link
   to its real file, the CLI link's folder that is a real folder, `rootOnly`'s refusal of a link and of no regular file,
   the key's and the state's own owner and mode, and the poller's rule of its own module file.
   - Doctor: `pollerFolders(path, pollerUid)` walks `above` with owners root and the poller for the key and the state.
   - Poller: `requirePrivateFolders(path, unreadable)` walks `above` with owners root and the poller's own account, up to
     `rootOwnedTop()`: `unsafe owner or permissions on <part>` as before for a part another account can change,
     `<unreadable>: <part> is missing` for a missing part, and `<unreadable>: <reason>` for a part the walk cannot read,
     each GITHUB_CONFIG (exit 4). For the key and the state root the walk now comes before their `stat`, so a missing
     part is named (Change 3); for the poller's own module it stays after its own rule.
   - Setup: `rootPart(input, path)` wraps the walk; a failure other than a missing part stays PATH_UNREADABLE (exit 4,
     N6), and `rootOnly` and `rootNode` say "is missing" for a missing part where they said "is not root's alone".
4. **The doctor's handlers** (Change 4, Decision 2); the five catch clauses at `:415`, `:423`, `:511`, `:584` and
   `:700` of `32e1d0a1` stay for R-230 and R-238. The doctor's lines keep their words.

   | Site at `32e1d0a1` | Form now |
   |---|---|
   | `:76` `info`: `stat(path).catch(() => undefined)` | (b) `info` through `whenPresent`: `missingPath` gives undefined, any other failure is thrown |
   | `:91` `realpath(top).catch(() => "/")` | gone with `safeFolders` |
   | `:105` `realpath(path).catch(() => path)` | gone with `safeParents` |
   | `:114` `realpath(dirname(path)).catch(…)` | gone with `rootLink`'s walk; the `realpath` after the module's walk has no handler (a) |
   | `:115` `readlink(path).catch(…)` | no handler (a): `lstat` found a link there |
   | `:123` `realpath(named).catch(…)` | (b) `whenPresent` |
   | `:134` `lstat(path).catch(…)` | (b) `entryOf` (`lstat` through `whenPresent`) |
   | `:138` `realpath(path).catch(…)` | gone with `rootExecutable`'s walk |
   | `:154` `readdir(dir).catch(…)` | gone with `rootOwnedRelease` |
   | `:163` `lstat(path).catch(…)` | gone with `rootOwnedRelease` |
   | `:285`, `:286` `lstat(…).catch(…)` (CLI link, its folder) | (b) `entryOf` |
   | `:287` `realpath(seat.cli).catch(…)` | (b) `whenPresent` |
   | `:338` `lstat(seat.alternateNode).catch(…)` | (b) `entryOf` |
   | `:349` `readFile(seat.service).catch(() => "")` | (b) `whenPresent` |
   | `:443` `lstat(seat.key).catch(…)` | (b) `entryOf` |
   | `:593` `readFile(seat.registry).catch(…)` | (b) `whenPresent` |
   | `:452`–`:454` `access(seat.key, R_OK).then(() => false, () => true)` | no handler: `canRead`, the exit status of `test -r` (Deviation 1) |
   | `:675` `catch {}` around `originRepository` | no handler: `githubOrigin` of `src/integrations/github-review.ts` gives undefined for no origin remote or one not on github.com (Deviation 2) |

   The cast `pending.pop() as string` (`:153`) went with `rootOwnedRelease`, and `match[1] as string` of
   `originRepository` with the split of Deviation 2.
5. **The state test** (Change 5). "the private poller state line passes a root of the state at 0710 or 0700 and asks
   to repair one at 0750" sets LIMEN_ROOT_TOP to its fixture's folder, so the walk above the state stops there whatever
   the temporary folder's mode; it passes under the system `/tmp` (1777).
6. **The scan** (Change 6), `test/structure.test.ts` after the Git-name scan: `sharedWriteTests` reads, through the
   syntax tree, each `&` one of whose operands is a number of the value `0o022` (any notation) or a name the file sets
   to one; `sharedWriteCopies` names each such test outside `src/platform/root-owned.ts` that `SHARED_WRITE_EXCEPTIONS`
   does not list, and each listed test no file holds; the self-test's fixture holds a walk's mode test, one through a
   constant, the module, a umask, a comment, a text, another mask, a listed test and a listed test that is gone. The
   umasks of `seat/owner-channel.ts` and `src/project/published-copy.ts` are no `&`, so the scan does not read them.

   | File | Test | Reason it stays |
   |---|---|---|
   | `src/integrations/github-doctor.ts` | `service.mode & 0o022` | the poller's unit file, which the doctor judges with its text and systemd's own record of the unit; systemd reads it from its fixed folder |
   | `src/integrations/github-poller.ts` | `file.mode & 0o022` | the poller's own module file, which the worker's account may not own or write; the walk judges the folders above it |
   | `src/integrations/github-settings.ts` | `info.mode & SHARED_WRITE` | root's settings file of the poller, judged through the one open file it reads, so what it checks is what it reads (T-03) |

7. **Tests** (Change 7) and the ratchets:
   - `test/platform/root-owned.test.ts`: "a walk given an owner set accepts a part of any account of the set and names a
     part of another, with the set"; "a walk that starts above its path judges the folders above the real path and not
     the file itself".
   - `test/integrations/github-doctor.test.ts`: the Node lines run on knobs (`nodeLayout` sets LIMEN_ROOT_UID and
     LIMEN_NODE_TOP; no `SeatRoot` is passed); "the private poller state line judges the folders above the state up to
     LIMEN_ROOT_TOP and none above it"; "the private poller state line fails with an error of its stat other than a
     missing path, and writes no line"; "the release line passes a link below the release to a file of root's and asks
     to repair one to a file others may write"; "the release line passes a release root's alone and asks to repair one
     whose node_modules holds a file its group may write". The full doctor run's stubs moved into `stubbedPath`.
   - `test/seat/github-setup.test.ts`: "ROOT_FILE_UNSAFE: the install refuses root's Node whose folder is gone when the
     walk reads it, with exit 1, naming that folder" (`statSync` of `node:fs` answers ENOENT for that folder).
   - `test/cli/github.test.ts`: "GITHUB_CONFIG: github poll refuses an App key below a folder that is missing, exits 4
     naming that folder and asks no GitHub API"; the poller's environments name root's uid (Deviation 4).
   - Ratchets: `THROWLESS_HANDLERS["src/integrations/github-doctor.ts"]` 24 → 5 (the 17 `.catch`, the `.then` and the
     `catch {}`); `CASTS.runtime` 28 → 26 (the doctor's and `originRepository`'s). The poller (7), the setup (1) and
     `github-review.ts` (1) keep their handler counts; no count rose.

## What each former walk accepts (Change 3, D-196 (3))

"Throws" is the error of the read itself, no line or refusal; "on the seat" is uid 0 and `/`, the knobs being read only
in test mode.

| Former walk (callers) | Accepted at `32e1d0a1` | Accepted now | Test where it changes |
|---|---|---|---|
| `safeFolders` (doctor: `rootLink`, `safeParents`) | the real folder given and every folder above it to the `SeatRoot` top or `/`, each a folder of a listed owner, no group or other write; a part `stat` could not read for any reason made the line FIX | gone: the module's walk, by the real path, with the owners and top below; a missing part makes the line FIX, any other failure throws | the Node lines on knobs; the state line's EACCES test |
| `safeParents` of the App key (`checkPollerSecrets`) | the folders above the key's real path to `/`, owners 0 and the poller; a failed `realpath` walked the path as given | the folders above the real path to `rootOwnedTop()`, owners `rootOwnedUid()` and the poller: the same parts on the seat | none: the same on the seat; the line also needs `getfacl` and the poller's uid |
| `safeParents` of the state root (`checkPollerState`) | as the key's | as the key's | the state line up to LIMEN_ROOT_TOP; the state line's EACCES test |
| `safeParents` of the CLI link, twice, and its folder's `lstat` (`checkRootInstall`) | the link's folder a real folder, uid 0, no group or other write; the folders above that folder's real path and above the link's real file to `/`, uid 0 | the link's folder a real folder (the caller's rule); the walk of that folder (itself and above) and of the link's real file, that file included, to `rootOwnedTop()`, owner `rootOwnedUid()`; the real file is `bin/limen`, which the release line already requires root's alone | none: no fixture passes `command -v limen` |
| `rootLink`'s walk (`rootExecutable`: root's Node, the alternate Node, `bin/limen`, Herdr) | the link's own owner the `SeatRoot` uid (0 on the seat), its folder's real path and every folder above to the `SeatRoot` top; a failed `realpath` or `readlink` made it false | the link's owner `rootOwnedUid()`, the module's walk of its folder to `rootOwnedNodeTop()` (Node, alternate Node) or `rootOwnedTop()` (`bin/limen`, Herdr); a `realpath` or `readlink` that fails after the walk passed throws | the Node lines on knobs (they fail at `32e1d0a1`, which took uid 0 and `/` without a `SeatRoot`) |
| `rootExecutable`'s walk | its real file a regular file of the `SeatRoot` uid, no group or other write, with an execute bit, and the folders above it to the top; a failed `realpath` made it false | the module's walk of the real file and every folder above (owner, mode); the caller keeps the regular file and the execute bit; a missing part makes it false | the Node lines on knobs |
| `rootOwnedRelease` (release line) | every entry below the release by `lstat`, but `.git` and `node_modules` at its top, owned by uid 0, no group or other write, and no link at all; the release itself a folder of uid 0 with no group or other write; a folder it could not list made the line FIX | `rootOwnedTreeProblem(release, rootOwnedTop())`: the release and every folder above it, and every entry below it, `.git` and `node_modules` included, owner `rootOwnedUid()`; a link below it is judged at its target and taken when that is root's alone; a missing part makes the line FIX, any other failure throws | both release tests |
| `privatePath` of the App key (`appJwt`) | after the key's `stat`: the folders above its real path to `/` always, owners 0 and the poller's own; a missing part or EACCES rejected with Node's error (reached only in a race, after the `stat`) | before the key's `stat`: the same folders to `rootOwnedTop()`, owners `rootOwnedUid()` and the poller's own; a missing part is GITHUB_CONFIG "the App key <path> is not readable: <part> is missing", another failure GITHUB_CONFIG with its reason | the poller's missing key folder (at `32e1d0a1` the `stat` named the key, not the part) |
| `privatePath` of the state root (`checkedStateRoot`) | after its `stat` and mode check; as the key's | before its `stat`; as the key's, "the poller state directory <path> is not readable: …" | none: a missing part of the state's path is named as the key's is |
| `privatePath` of the poller's own module (`checkedSettings`) | after its own rule; the folders above to `/`, owners 0 and the poller's own; Node's error on a failure | in the same place; owners `rootOwnedUid()` and the poller's own, to `rootOwnedTop()`; a failure is GITHUB_CONFIG "the poller's code <path> is not readable: …" | none: the same on the seat |
| `sharedPart` (setup: `rootOnly` of the release CLI, root's Node's real file and the key's source; `rootNode`'s link folder) | the real path and every folder above it to the input's root, owner the input's `rootUid`; any failed `stat`, a missing part included, ended with PATH_UNREADABLE (exit 4) | the module's walk of the same parts with owners `[rootUid]` and top `root`; a part missing at the walk is ROOT_FILE_UNSAFE or KEY_SOURCE_UNSAFE (exit 1), "lies below <part>, which is missing"; another failure stays PATH_UNREADABLE | the setup's root's Node whose folder is gone at the walk |

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-228.fails` →
exit 0: the new and changed test files run against `32e1d0a1`'s code (under the gate's private `TMPDIR`), and
`test/cli/github.test.ts`, `test/integrations/github-doctor.test.ts`, `test/platform/root-owned.test.ts`,
`test/seat/github-setup.test.ts` and `test/structure.test.ts` fail there (265 tests, 252 pass, 13 fail). The failing
tests (review round 1, notes 1 and 2: the two release-line tests fail there for the old fixed uid 0, and the setup's
`ROOT_FILE_UNSAFE` test because the old walk never calls the `fs.statSync` it mocks; in the new code each checks the
rule its name gives):

```
✖ GITHUB_CONFIG: github poll refuses an App key below a folder that is missing, exits 4 naming that folder and asks no GitHub API (2320.821882ms)
✖ the Node line passes root's link into root's release tree of a Node of major NODE_MAJOR or newer (54.968325ms)
✖ the alternate Node line passes root's link into root's release tree of Node (22.161796ms)
✖ the private poller state line judges the folders above the state up to LIMEN_ROOT_TOP and none above it (12.986201ms)
✖ the private poller state line fails with an error of its stat other than a missing path, and writes no line (14.268208ms)
✖ the release line passes a link below the release to a file of root's and asks to repair one to a file others may write (350.631519ms)
✖ the release line passes a release root's alone and asks to repair one whose node_modules holds a file its group may write (330.116288ms)
✖ a walk given an owner set accepts a part of any account of the set and names a part of another, with the set (15.896167ms)
✖ a walk that starts above its path judges the folders above the real path and not the file itself (11.194048ms)
✖ ROOT_FILE_UNSAFE: the install refuses root's Node whose folder is gone when the walk reads it, with exit 1, naming that folder (147.736992ms)
✖ T-27: the casts in src/, hook/, bin/ and seat/ other than as const are as many as their baseline count (535.697855ms)
✖ T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are, file by file, the baseline's (477.871837ms)
✖ T-25: outside src/platform/root-owned.ts no file of src/, hook/, bin/ or seat/ tests a mode against the shared-write mask 0o022, but the listed single files' rules (656.25588ms)
```

## Proof

From the repository root, by D-161 (a) without the full gate; plain `node --test`, so `TMPDIR` is `/tmp` (mode 1777).

| Command | Exit | Counts |
|---|---|---|
| AC-1: `node --test test/platform/root-owned.test.ts test/integrations/github-doctor.test.ts test/seat/github-setup.test.ts test/integrations/github-poller.test.ts test/cli/github.test.ts` | 0 | 181 / 181 pass |
| AC-2: `node --test test/structure.test.ts test/registry.test.ts` | 0 | 143 / 143 pass |
| AC-3: `git grep -n -e 'safeParents' -e 'safeFolders' -e 'privatePath' -e 'sharedPart' -e 'SeatRoot' -- src seat test/integrations test/seat test/platform` | 1 | no line |
| AC-4: `npx tsc --noEmit` | 0 | |
| AC-5: `npx biome check --error-on-warnings src seat test` | 0 | 452 files |
| `node --test --test-concurrency=4 test/platform/*.test.ts test/integrations/*.test.ts test/seat/*.test.ts test/runtime/engine.test.ts test/structure.test.ts test/registry.test.ts test/config.test.ts test/help.test.ts` (the module's other callers, the GitHub module, the seat tools, the knobs' registry; run before the module header's rewrap, a comment) | 0 | 952 / 952 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |

At `32e1d0a1` the CLI poll tests and the doctor's state test failed under `/tmp` and passed only under the gate's own
`TMPDIR`; with this change AC-1 passes under `/tmp`.

## Deviations

1. **`canRead`** (Change 4, Decision 2). The `.then` of `checkPollerSecrets` fits none of Change 4's forms: the
   rejection it answers is EACCES, the line's expected answer on a seat set up right, so a rethrow or a `missingPath`
   check would end the doctor there, and the handler scan reads no EACCES as an expected condition. The doctor now asks
   `test -r` (`spawnSync`), the kernel's same `access` answer that the line's repair text asks root to verify: exit 0
   is readable, any other exit is not, and a probe that cannot run throws its error. No handler and no
   `throw new Error(` are added.
2. **`githubOrigin`** (Change 4). The `catch {}` swallowed `originRepository`'s GITHUB_ORIGIN refusal, which is no
   missing path. `src/integrations/github-review.ts`, outside the three files the ticket names, splits
   `originRepository` into `originUrl` and `githubRepository` and exports `githubOrigin`, undefined for no origin
   remote or one not on github.com; `originRepository` keeps its two refusals and words. The split removed the cast
   `match[1] as string`, so `CASTS.runtime` falls by 2, not 1.
3. **Change 7's "the setup's Node check run on knobs"** is read as the doctor's lines of root's Node and the alternate
   Node, the check of the Node the setup requires: Change 2 and Decision 1 keep the setup on its `root` and `rootUid`
   inputs. The setup's new test runs its walk on those inputs.
4. **The poller's tests name root's uid.** The poller walks its own module in the checkout up to `/`, since no test top
   lies above the checkout, and `/home` and `/` are uid 0's; with the plant's LIMEN_ROOT_UID (the test's account) that
   walk refuses. `poller()` and `doorbellSeat()` in `test/cli/github.test.ts` set LIMEN_ROOT_UID=0, root as on the
   seat beside the test's account as the poller's own, and `coordinatorEnv` drops it for the two coordinator commands
   that run with the same environment (`github work` of "limen github work: on the claim of a fork's pull request whose
   author can write, starts the job as on any claim", and the pane of "only an authorized request rings the doorbell,
   the App replies once each way and never approves"), whose job runs the plant's engine, owned by the test's account.
   The checkout must lie below folders of root or the test's account, as at `32e1d0a1`.
5. **The doctor's release and CLI lines** drop the checks the walks now hold: the release's own folder, uid 0 and mode
   (the tree walk; a release that is no folder holds no `bin/limen`), and the CLI link folder's uid 0 and mode (the
   walk of that folder); the folder's `isDirectory()` by `lstat` stays, the CLI link's own rule.
6. **The first Node test** rewrites the Node's script in one layout for its two versions, where it made a layout per
   version: `withEnvironment`'s restores run in the order they were set, so a second setting in one test would leave
   the knobs set after it.

## Open points

1. Since only a missing path is an absence (T-01), a doctor run whose reads fail otherwise now ends with that error
   after the lines before it, where it printed FIX and went on: for example a worker outside the limen-github group
   gets EACCES from the App key's `stat` (its "worker in limen-github group" line, earlier, names the repair). On the
   seat as the setup leaves it no read fails so. `unmeasured`: no `## Measurement` metric covers it; the ticket's Risk
   names 9.2's doctor run.
2. The release line now walks `/opt/limen/.git` and `/opt/limen/node_modules` and takes a link below the release whose
   target is root's alone. `unmeasured` here, as point 1: 9.2's doctor run shows the seat's release.
