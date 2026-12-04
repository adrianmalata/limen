<!-- PL: Wynik R-141 (noc 3–4.12, przy `9ed1173`). `seat/engine-setup.ts install` po npm (dalej z
`--ignore-scripts`) linkuje twardo plik `claude` pakietu platformy hosta (`@anthropic-ai/claude-code-<platform>-<arch>`)
w miejsce zastępnika, który wskazuje `bin.claude` Claude Code (tymczasowa nazwa obok i rename, nowe `atomicLink` w
`src/atomic-write.ts`), wypisuje linię `placed …`, a bez pakietu albo pliku kończy kodem 4 przed podmianą drzewa.
Bramka sesji głównej 2662/2662 za drugim razem (pierwsza padła raz na niezwiązanym teście: A-097, R-154),
`fails-before` 6 z 39; recenzja PASS w jednej rundzie; stan: zamknięty. -->

# R-141 outcome: the engine install places Claude Code's native binary without its install script

## What was done

1. The placement step (Change 1), `seat/engine-setup.ts`:
   - `NATIVE_PACKAGE` is `${CLAUDE_CODE.package}-${process.platform}-${process.arch}` (on the seat
     `@anthropic-ai/claude-code-linux-x64`), and `NATIVE_BINARY` is `claude`, the file at the package's top (fact 6).
   - `build`: after npm and the integrity check, `claudeCodeExecutable` resolves the file that Claude Code's `bin.claude`
     names, then the new `placeNativeBinary` places the binary there, then the version check, the agent folders, the
     modes and the root-owned tree check run as before (Deviation 2).
   - `placeNativeBinary` takes `<staging>/node_modules/<NATIVE_PACKAGE>/claude` and gives it the placeholder's name as
     well, through the new `atomicLink`: a hard link at a temp name in the same folder, then a rename onto the
     placeholder's name, then a sync of the folder, so that name never names nothing. It runs no program. It pushes one
     line: `placed Claude Code's native binary @anthropic-ai/claude-code-linux-x64/claude at
     @anthropic-ai/claude-code/bin/claude.exe, by a hard link`.
   - A missing platform package or binary ends the install with exit 4, before the swap:
     `after npm ran, Claude Code's native binary for this host (linux x64), <staging>/node_modules/<NATIVE_PACKAGE>/claude,
     is missing, so <staging>/…/bin/claude.exe would stay the placeholder that only Claude Code's install script
     replaces; <root> stays as it was`, with `next: report it in a ticket; <root> keeps the Claude Code it has`. The
     existing `catch` of `install` removes the staging tree, and the installed tree stays.
   - `claudeCodeExecutable(staging, root, rootUid)` now returns the entry, the file in the staging tree and its path
     once installed (`Executable`). The file must be a file of the staging tree at its own real path; the platform binary
     must be one too (`notTreeFile`, Deviation 3). Its "missing" message now ends with `; <root> stays as it was`.
   - npm keeps `NPM_FLAGS` with `--ignore-scripts` (AC-5).
   - The header comment, `build`'s and `claudeCodeExecutable`'s comments say so.
2. The link primitive, `src/atomic-write.ts` (Deviation 1): `atomicLink(existing, path)` links `existing` at a temp
   beside `path`, renames the temp onto `path` and syncs the folder. A failure removes the temp and leaves `path` as it
   was. The temp is removed in a `finally`, since a rename between two names of one file does nothing and keeps both
   (rename(2)). The module's header names links.
3. Tests (Change 2), written first, in `test/seat/engine-setup.test.ts`:
   - The fake npm unpacks Claude Code as the seat's npm does: `bin: { claude: "bin/claude.exe" }` with a placeholder
     shell script that is never run, and, as an optional dependency, the host's platform package
     (`unpackNative`) with its `claude` whose bytes name the version and the host.
   - (a) "D-199: after a first install and after a next one, the file that Claude Code's bin.claude names in the
     installed tree holds the bytes of the host's platform binary and is root's alone" (2.1.0, then 2.2.0).
   - "in the installed tree the file that Claude Code's bin.claude names and the platform package's claude are one
     file with two names" (same inode, link count 2: a link, not a copy of the 420 MB binary).
   - "an install prints one line naming the native binary it placed and the file of Claude Code it placed it at".
   - (b) "a next install whose npm left no platform package for the host, or no binary in it, exits 4 naming the
     binary's expected path, removes the staging tree and leaves the installed tree as it was" (both layouts; the
     installed and the previous tree compared whole, and the `next` text checked).
   - "a Claude Code whose bin folder is a link out of the staging tree ends the install with exit 4 naming the file,
     and the file it leads to stays as it was" (Deviation 3).
   - (c) The existing `--ignore-scripts` tests of the first and the next install stay unchanged and pass.
   - Existing tests follow the new fake layout: the bridge settings name `bin/claude.exe`, the `BAD_DATA` test's
     manifest names `bin/claude.exe`, and the mode test reads `bin/claude.exe`; the comment of the "no claude entry" test
     no longer says the layout is known only on the seat.
4. Tests of the primitive in `test/atomic-write.test.ts`: the link takes the target's name (same inode, link count 2,
   only the two names left); a second link onto a name of the same file leaves no temp; a failed rename (a folder at
   the target) gives `EISDIR`, removes the temp and leaves the target.
5. Docs (Change 1): `docs/seat/README.md` → Engine, "What it does" (the placeholder, the platform package by Node's
   names, the hard link by a temp name and a rename, the `placed …` line) and "When it fails" (a `claude` entry that
   names no file of the tree at its own real path; no platform package or no `claude` in it, the message naming the
   path it expected). `docs/seat/agent-setup.md`: phase 4's install sentence and its Check (the `placed …` line), and
   Upgrade item 4 (Deviation 4).

The index is untouched: no `git rm` or `git mv` was needed.

## Proof

Run by the implementer after the change (D-161 (a): scope tests, `tsc`, `check.mjs`, Biome; not the gate):

- AC-1: `node --test test/seat/engine-setup.test.ts` → exit 0, 38 tests, 38 pass, 0 fail.
- `node --test test/seat/engine-setup.test.ts test/atomic-write.test.ts` → exit 0, 67 tests, 67 pass.
- `node --test test/atomic-write.test.ts test/structure.test.ts test/references.test.ts test/seat/coordinator.test.ts
  test/platform/root-owned.test.ts test/platform/engine-install.test.ts` → exit 0, 180 tests, 180 pass, 0 skipped
  (the write-primitive scan of T-25 (1), the function-name and basename scans, the comment references of T-30, and the
  neighbours of the tool).
- `npx tsc --noEmit` → exit 0, no output.
- AC-4: `npx biome check --error-on-warnings .` → exit 0, "Checked 397 files"; `node adrian-rebuild/tools/check.mjs` →
  exit 0, "0 errors".
- AC-5: `git grep -n -e '--ignore-scripts' -- seat/engine-setup.ts` → exit 0, `seat/engine-setup.ts:78:const NPM_FLAGS
  = ["--ignore-scripts", "--no-audit", "--no-fund"] as const;`.
- AC-2 and AC-3 are the main session's runs (`fails-before.mjs` and the gate), under `## Fails before`: the gate's
  second run → exit 0, 2662 / 2662, 562.7 s; `fails-before.mjs` → exit 0.

## Fails before

The main session's run (AC-2) after the gate (AC-3: `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-141.gate` → exit 0, 2662 tests, 2662 pass, 562.7 s, its second run by `ticket.md` →
Decision 1): `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-141.fails` → exit 0: at
`7c6f5d0` with the changed files under `test/` laid over it, the 2 changed test files fail as one run (exit 1): 39
tests, 33 pass, 6 fail: the five new tests of `test/seat/engine-setup.test.ts` (the platform binary's bytes after a
first and a next install, one file with two names, the `placed` line, exit 4 with no platform package or binary, exit
4 for a `bin` folder linked out of the staging tree) and `test/atomic-write.test.ts`, which does not load at `HEAD`
(no `atomicLink`), counted as one failing test.

The gate's first run (exit 1, 2661 of 2662) failed once on `test/cli/ticket.test.ts`'s "ticket done closes the recorded
tabs of the finished jobs of the ticket it closed and names each", which this ticket does not execute; by D-133's
method it was measured (10 of 10 alone), not rerun for a green result, and became A-097 with the fix ticket R-154
(`ticket.md` → Decision 1, `plan.md` D-211).

The implementer's own runs, after the tests were written and before any change under `seat/` or `src/`:

- `node --test test/seat/engine-setup.test.ts` → exit 1, 38 tests, 33 pass, 5 fail:
  - "D-199: after a first install and after a next one, …": the file held the placeholder (`'#!/bin/sh\n' + "echo
    'reinstall without --ignore-scripts / --omit=optional' >&2\n" + 'exit 1\n'`) after both installs, where
    `'native claude 2.1.0 for linux x64\n'` and `'native claude 2.2.0 for linux x64\n'` were expected; owner and write
    bits were already right (`1000, 0`).
  - "in the installed tree … one file with two names": `[208783, 1, 1]` against `[208800, 2, 2]` (two files).
  - "an install prints one line naming the native binary …": no `placed ` line (`[]`).
  - "a next install whose npm left no platform package …": `[0, false, false]` against `[4, true, true]` (the install
    passed with the placeholder in place).
  - "a Claude Code whose bin folder is a link out of the staging tree …": exit 0 and the install root made
    (`[0, false, …, true, false]` against `[4, true, …, false, false]`); the file outside stayed as it was.
- `node --test test/atomic-write.test.ts` → exit 1: the file does not load, `SyntaxError: The requested module
  '../src/atomic-write.ts' does not provide an export named 'atomicLink'`; 1 test (the file), 1 fail.

The changed existing tests of `test/seat/engine-setup.test.ts` (the fake's `bin/claude.exe`) pass at the old code: it
names whatever `bin.claude` names.

## Deviations from the ticket

1. `src/atomic-write.ts` gains `atomicLink`, with three tests in `test/atomic-write.test.ts`; neither file is named in
   `## Change`. The scan of T-25 (1) (`test/structure.test.ts`) bans `link` and `rename` in `seat/` outside that module,
   so the step's hard link and rename go through it, as every other write does.
2. Order: the ticket puts the step "after npm and before `claudeCodeExecutable`". The step needs the file that
   `bin.claude` names, which `claudeCodeExecutable` reads and checks (inside the package, present). So
   `claudeCodeExecutable` now runs first and returns that file in the staging tree with its installed path, and the
   placement follows it at once. It is still after npm, and before the version check, the agent folders, the tree
   check and the swap. Without that order the step would parse the manifest a second time, or rename onto a path that
   nothing had checked.
3. One more refusal, not named in the ticket. The file that `bin.claude` names and the platform binary must each be a
   file of the staging tree at its own real path: not missing, not a link or a folder, and not reached through a linked
   folder. Otherwise the install ends with exit 4 naming the file and why. Reason: the tool renames onto that name as
   root, and a linked folder would move root's write out of the tree (A-025). One test covers it (Claude Code's `bin`
   as a link out of the tree, with the file it leads to unchanged).
4. "`docs/seat/agent-setup.md` step 4": both readings are updated. Phase 4, "Tools and logins", holds the install
   sentence and its Check. Upgrade item 4, "A newer Claude Code", is the step D-199 names.

## Open points

1. The name of the platform package follows fact 6 (`<package>-<platform>-<arch>`). Claude Code's `install.cjs` is not
   vendored, so its other mappings (musl, its fallbacks) are not looked for (Out of scope). Such a host gets exit 4,
   whose message names the path it expected.
2. The name lives in `seat/engine-setup.ts`, built from `CLAUDE_CODE.package`, since that tool is its only user
   (T-25 (2)). `src/platform/engine-install.ts` builds the other paths below the install root. If a second user
   appears, such as block `engine` of `adrian-rebuild/tools/seat-check.mjs`, the name moves there.
3. The platform package has no declared integrity, as Claude Code has none (D-178 (4)). Its binary is linked as npm
   unpacked it.
4. The fake binary is never run (Out of scope). The seat's block `engine` (step 5.3, `--version` as the agents'
   account) is the check that the placed binary works.
5. `plan.md` → `## Deployment` 5.3's sentence on D-199 (1)'s hand link stays the main session's (Out of scope). Done
   at the commit: from a0.6.0 the install prints its `placed` line and needs no hand link after it.
6. Review round 1, note 3: in `atomicLink`, when the rename fails and the `rm` of the temp in `finally` fails too, the
   `rm` error is thrown in place of the rename's, so "rethrown with its code" holds for a single failure only. An `rm`
   with `force` fails only on a real I/O or permission fault, and the install then still stops before the swap.

## Unmeasured

- `unmeasured`: the real npm layout on the seat, the hard link of the 420 MB binary on the seat's file system, and
  Claude Code's `--version` as the agents' account after an install with no hand link (Migration; `## Deployment` 5.3,
  block `engine`). No metric of `plan.md` → `## Measurement` (M-NN) covers it.
