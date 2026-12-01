<!-- PL: Ticket R-049 (po podziale D-178): narzędzie roota `seat/engine.ts install` instaluje Pi 1.5.1, bridge 5.0.3
i najnowszy Claude Code w `/opt/limen-engine` przez npm (lockfile na seacie, integralność Pi i bridge'a sprawdzana,
bez skryptów instalacyjnych), robi folder agenta jobów z `claude-bridge.json` (ścieżka Claude Code i źródła ustawień
tylko `project`, D-179 (3), więc Claude Code nie czyta `~/.claude/settings*.json`); spawn i `limen init` odmawiają innej
wersji Pi i bridge'a (kod 4), Claude Code bez przypiętej wersji, a rekord joba zapisuje wersje; drzewo instalacji z
folderami nad nim i checkout `/opt/limen` sprawdzane jako własność roota. Napisany 1.12 w dzień (`limen-rebuild-59`) z
inwentarza `evidence/inventories/R-049.md`; odczytania sesji w `## Decisions`. Stan: `ready` na noc. -->
# R-049 Root installs Pi, the bridge and Claude Code, and spawn refuses another Pi or bridge version

## Problem

Nothing installs Pi, the bridge or Claude Code as root: today the agents' account installs and updates them in its
own home, Limen records their versions but refuses none, and neither the folders above the job agent folder nor the
`/opt/limen` checkout is checked for an owner, so the code every job runs is code the agents' account can replace.

Sources (each quoted as decided):
- A-025 Decision: "All code run by agents comes from root-owned directories, loaded by absolute paths: Pi and the
  bridge installed by root, version pinned by the seat script (Pi 1.5.1)".
- D-017: "root installs Claude Code in a root directory … only the seat script updates it … The bridge gets the
  explicit path to that binary. `DISABLE_UPDATES=1` is set … but the boundary is the file's owner (z. 14)."
- D-178 (1): R-049 "Root installs Pi, the bridge and Claude Code, and spawn refuses another Pi or bridge version"
  (the inventory's changes 1, 2, 4 and 8); (3): "one root seat tool, `seat/engine.ts install`, installs into
  `/opt/limen-engine` by npm, each package's integrity checked against a hash declared in code; the first install
  keeps npm's lockfile there (root's), and each next run uses `npm ci` from it"; (4): "Claude Code has no declared
  version and no version refusal; it stays root-owned … and the seat tool installs its latest version each time root
  runs it … Pi and the bridge keep T-32 (3)'s declared versions and refusal"; the main session's reading there: "each
  job's record keeps the Claude Code version it ran".
- T-32 (3): "The system requirements (T-12) declare the supported versions of Pi and the bridge; the root-owned
  coordinator start script and spawn refuse any other version with exit code 4, naming both versions".
- D-166: a job's Pi agent directory is a root-owned folder "holding `claude-bridge.json` with the pinned Claude Code
  path and an empty `auth.json`, made by the seat script (R-049, step 5.3)".
- R-049's note (R-048 `review.md` → Round 1, note 2): "a writable `/opt/limen-engine` would let the agents' account swap
  the folder; R-049, which makes that tree, makes its folders root's and writable by no one else and checks them."
- R-012 `outcome.md` → Open point 3: "the permissions of `/opt/limen` are A-025's (R-049)".
- D-178 (2): R-050 ends the `LIMEN_PACKAGE` exception; R-049 renames its `until` to R-050 (`## Tickets`, R-050's
  note); D-179 (1) moves that end to R-130, so the `until` names R-130.
- D-179 (3), A-095: root's `claude-bridge.json` in the job agent folder sets `provider.settingSources` to
  `["project"]`, so Claude Code under the bridge reads no `~/.claude/settings*.json`, which any job can write; bridge
  5.0.3 takes that key from its user-scope `claude-bridge.json` verbatim (`bridge@5.0.3/src/connectors.ts:82-95`),
  and with none set it loads the `user` source.

Facts at `3ee630b` (from `evidence/inventories/R-049.md` §2, §5, §10, checked by the main session; R-127 and R-128,
which run first, change some of these places):
- `src/platform/requirements.ts:19-21` declares `PI` 1.5.1 and `BRIDGE` 5.0.3; its header says "R-049 refuses another
  version of Pi and the bridge (T-32 (3))" (`:4`); `REQUIREMENTS` checks `pi` only for presence (`:139`);
  `checkRequirements` runs in `limen init` and `limen workspace init` (`src/project/setup.ts:19`, `:60`); R-050's start
  script is to run the same function (`:2-3`).
- `capturedVersions` records the first line of `<binary> --version` into the record's `versions` at spawn and
  continue (`src/job/spawning.ts:924-931`, `:667-676`; `src/job/continuation.ts:423`); `docs/setup.md:14`: "it does
  not yet refuse another version of Pi or the bridge."
- Integrity of the two pinned packages (from `npm view`): Pi 1.5.1 (`adrian-rebuild/evidence/engine-sources/pi-1.5.1.md:9`),
  the bridge 5.0.3 (`adrian-rebuild/evidence/engine-sources/bridge-5.0.3.md:7`); the bridge's own dependencies are caret
  ranges (`bridge-5.0.3.md:8`).
- In isolated mode the bridge reads the Claude Code executable only from `claude-bridge.json` in Pi's agent folder,
  through its option `pathToClaudeCodeExecutable` (E-15; `bridge-5.0.3.md:250`, `:267`).
- `checkJobAgentFolder` (`src/platform/job-agent-folder.ts:43-94`) checks the folder and its `claude-bridge.json`, not
  the folders above, nor what the file names; its message names "step 5.3, R-049" (`:91`); Pi writes `auth.json` when
  missing (`R-048-bridge-isolated-jobs/ticket.md:43-45`).
- `seat/deploy.ts` checks no owner or mode of the checkout (no `stat` of it); its running-jobs check runs before the
  checkout (D-008, `seat/deploy.ts:110-127`).
- The seat tools follow `seat/program.ts` with an injected runner and `SeatFailure` (`seat/alerts.ts`, `seat/deploy.ts`).
- `LIMEN_PACKAGE`'s registry entry says `until: "R-049"` (`src/config.ts:159-164`; `test/config.test.ts:204`;
  `docs/commands.md:196`).

## Change

1. `seat/engine.ts` (new), run by root as `node /opt/limen/seat/engine.ts install`, in the pattern of `seat/alerts.ts`:
   (a) refuses unless root, and while any job runs (deploy's running-jobs check, reused); (b) builds a staging tree
   beside the install root (R-127's module names the root): a `package.json` with Pi and the bridge at their declared
   versions and `@anthropic-ai/claude-code`, then npm with `--ignore-scripts`: `npm ci` from the current tree's lockfile
   when there is one, then an install of the latest Claude Code, or a first install of the three; (c) checks the
   lockfile's integrity of Pi and the bridge against hashes declared in `src/platform/requirements.ts` beside their
   versions, and refuses (class 4) on a mismatch, leaving the installed tree as it was; (d) makes the job agent folder
   with `claude-bridge.json` naming Claude Code's executable (the absolute path of the `claude` entry of its installed
   `package.json`'s `bin`) and `provider.settingSources` = `["project"]` (D-179 (3)), and an empty `auth.json`; (e) sets the whole staging tree to root's, writable by no one else,
   and checks it with R-128's function; (f) swaps it in by rename, keeping the one tree before it beside it; (g) prints
   the three installed versions and the previous tree's place.
2. Versions: `src/platform/requirements.ts` declares Pi's and the bridge's integrity beside their versions; a check
   reads the installed `package.json` versions of Pi and the bridge at R-127's paths and refuses another one with exit
   4 naming both versions and the seat step (T-32 (3)); spawn, continue and group start run it in `preflightEngine`,
   and `checkRequirements` runs it too, so `limen init` and R-050's start script refuse the same way. Claude Code has
   no version check (D-178 (4)).
3. The record's `versions` holds the installed versions of Pi, the bridge and Claude Code read from their
   `package.json` files (no process started), so a job names the Claude Code it ran; the field stays a string.
4. The job agent folder check: the folder, its `claude-bridge.json` and every folder above them, by R-128's function;
   on a bridged route, the executable the file names exists and is root-owned, and the file's
   `provider.settingSources` is exactly `["project"]`; the install root, Pi's CLI file and the
   bridge's folder are root-owned; each refusal names what it found and `node /opt/limen/seat/engine.ts install`.
5. `seat/deploy.ts` refuses (class 4) before the checkout when the release folder or a folder above it is not
   root-owned or is writable by group or others, by R-128's function, naming the part.
6. Texts: `LIMEN_PACKAGE`'s `until` and its test name R-130 (D-179 (1)); `src/platform/requirements.ts:4`,
   `docs/setup.md:14` and
   every comment or message that names R-049 name the seat tool or the check instead; `docs/seat/README.md` and
   `docs/seat/agent-setup.md` describe the tool (step 5.3), the previous tree, and the removal of the account's own Pi,
   bridge and Claude Code (step 5.20).
7. Tests: `test/seat/engine.test.ts` (new): a first install and a next install on a fixture through the injected
   runner (npm's argv with `--ignore-scripts`, the lockfile reused, the latest Claude Code asked for), an integrity
   mismatch that leaves the tree as it was, a run while a job runs refused, the agent folder's two files, the modes set
   and checked, the swap keeping one previous tree; `test/platform/requirements.test.ts` and `test/cli/init.test.ts`:
   another Pi or bridge version refuses with exit 4 naming both; `test/s1-spawn.test.ts`: the same at spawn, a
   writable folder above the agent folder, a missing or foreign Claude Code executable, a `claude-bridge.json` without
   `provider.settingSources` = `["project"]`, and the record's `versions`;
   `test/seat/deploy.test.ts`: a release folder that is not root's refuses before the checkout; `test/config.test.ts`.

## Out of scope

- Updating Claude Code on a timer (D-178 (4): root runs the tool when it wants a newer one).
- The coordinator's own start, environment and extensions (R-050); the project stub (R-130).
- Removing the account's own copies, a documented seat step (5.20).

## Acceptance

- AC-1: `node --test test/seat/engine.test.ts` → exit 0.
- AC-2: `node --test test/platform/requirements.test.ts` → exit 0.
- AC-3: `node --test test/cli/init.test.ts` → exit 0.
- AC-4: `node --test test/s1-spawn.test.ts` → exit 0.
- AC-5: `node --test test/cli/continue.test.ts` → exit 0.
- AC-6: `node --test test/seat/deploy.test.ts` → exit 0.
- AC-7: `node --test test/config.test.ts` → exit 0.
- AC-8: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-049.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-9: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-049.gate` → exit 0.
- AC-10: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-11: `git grep -n 'R-049' -- src seat test docs` → exit 1.
- AC-12 (judgment): every file a job runs from the engine is installed by root and checked as root's up to `/`; no
  install script of a package runs as root; another Pi or bridge version refuses at init and spawn; Claude Code is
  never refused for its version, and its version is in each record; a job's Claude Code loads no user-scope settings.

## Migration

No record or project file changes (the `versions` string gains parts in new records only). On the seat, step 5.3 runs
`node /opt/limen/seat/engine.ts install` before the first job of a0.5.0; step 5.20 removes the account's own Pi,
bridge and Claude Code after the coordinator and a job ran from the root tree. The tool's first and next installs are
tested on a fixture (Change 7).

## Risk

- Whether the npm package of Claude Code installs a working CLI with `--ignore-scripts` is known only at step 5.3; the
  tool then fails visibly (a missing `bin` entry or executable), and the fix is a ticket (D-178 (4)).
- The dependencies below the three packages are trusted at the first install, then held by the lockfile (D-178 (3)).
- Pi writes into its agent folder (`auth.json` when missing, a crash log); the tool writes `auth.json`, and steps 5.9
  and 5.20 show whether Pi runs a job with the folder read-only (D-166's seat check).

## Rollback

`git revert $(git log --format=%H --grep='^R-049:' adrian-rebuild --)`; on the seat the installed tree stays and jobs
keep using it (R-127), the previous tree beside it is the one to rename back by hand.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-59`; the main session's readings, none of them
taste):
1. Versions are read from the installed `package.json` files, not by running `pi --version`: no process at each spawn,
   one rule for the bridge (which has no binary) and Claude Code, and the files are root's (the inventory's open point
   3). The fake install root of `test/plant.ts` (R-127) holds them with the declared versions.
2. The tool installs with `--ignore-scripts`, so no package's install script runs as root; a staging tree and a rename
   make an install all or nothing, and it refuses while a job runs, as deploy does, because a job loads Pi's files
   lazily.
3. Spawn's check covers the install root and the three entry points, not every file below them; the tool sets and
   checks the whole tree when it installs, which is the only writer (the inventory's open point 5).
4. Deploy checks the release folder before the checkout and repairs nothing: an owner change of `/opt/limen` is root's
   step, named by the refusal (the inventory's open point 13).
5. Claude Code's executable is the `claude` entry of its installed package's `bin`, so the tool follows the package's
   own layout rather than a fixed path inside it.

Added 2026-12-01 by day (`limen-rebuild-60`), before the night, from Adrian's D-179 (Q-138 and Q-140):
6. The job agent folder's `claude-bridge.json` sets `provider.settingSources` to `["project"]` (A-095, D-179 (3)), and
   spawn's check refuses a file that lacks it, as it refuses a missing executable; whether the Max login and the
   project's `CLAUDE.md` still work with the `user` source off is step 5.3's seat check, not a source fact.
7. `LIMEN_PACKAGE`'s `until` names R-130, which ends the exception after D-179 (1)'s split of R-050.
