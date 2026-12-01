<!-- PL: Wynik R-126 (1.12, w dzień, przy `ce02951`): skrypt instalacyjny modułu GitHub przeszedł z basha
w `docs/seat/` do `seat/github-setup.ts` z flagami `--worker`, `--app-id`, `--key` i `--pin`, a jednostki poller-a
renderują się z typowanych definicji w `seat/units.ts`. Sześć wyjątków `LIMEN_GITHUB_*` zastąpił plik ustawień roota
`/etc/limen-github/poller.json` (nowy moduł `src/integrations/github-settings.ts`) i stałe z knobami testów; poller
sam ustawia 0640 kopiom czytelnym i blokadzie, doktor sprawdza plik ustawień i brak `EnvironmentFile=`, a deploy po
nieudanym tagu uruchamia krok jednostek alertów poprzedniego checkoutu. Runda poprawek 1 (Decision 7, F1–F4): setup
odrzuca symlinki pod folderami poller-a i zmienia właściciela oraz tryb tylko przez deskryptory (`O_NOFOLLOW`, nowa
opcja `owner` w `atomicWrite`), nadaje ACL przez `setfacl -P` i tylko po prawdziwych ścieżkach, a doktor bierze
właściciela pliku ustawień z `settingsOwner()` i nazywa każdy błąd `lstat` poza brakiem pliku. Bramka sesji głównej
1845/1845, `fails-before.mjs` exit 0; recenzja zamknięta po dwóch rundach (PASS). Stan: zrobiony. -->

# R-126 outcome

## Done

1. `src/integrations/github-settings.ts` (new, Change 2): the one reader and writer of root's settings file. Constants
   `SETTINGS_FILE` (`/etc/limen-github/poller.json`), `KEY_FILE` (`/etc/limen-github/app.pem`), `STATE_ROOT`
   (`/var/lib/limen-github/state`), `RELEASE_CLI` (`/opt/limen/bin/limen`), `POLLER` (`limen-github`), `SETUP` (`node
   /opt/limen/seat/github-setup.ts install`) and `SETTINGS_MODE` (0640); the functions `settingsFile()`,
   `appKeyFile()`, `pollerStateRoot()` and `limenCli()` give each constant, or in test mode its knob's value.
   `readGithubSettings(path, owner)` opens the file once (`O_NOFOLLOW`, `O_NONBLOCK`), checks the open file (regular,
   owned by `owner`, no group or other write) and parses version 1 through `src/boundary.ts` (`version` 1, `appId` and
   `workerUid` integers ≥ 1, `projectsFile` an absolute path, no other field); every failure is `GITHUB_SETTINGS`,
   class `environment` (exit 4), whose message names the file, the problem and root's `node
   /opt/limen/seat/github-setup.ts install`, with `next` `limen github doctor` (Deviation 1). `pollerSettings()` reads
   `settingsFile()` with root as the owner, or in test mode the account the tests run as (Deviation 2).
   `writeGithubSettings(path, settings, {uid, gid})` writes through `atomicWrite` with mode 0640 and its owner set on
   the temporary file's descriptor before the rename (Done 12, F1).
2. Registry (Change 4, `src/config.ts`): `LIMEN_GITHUB_APP_ID`, `LIMEN_GITHUB_WORKER_UID` and
   `LIMEN_GITHUB_PROJECTS_FILE` are `removed` with the replacements `appId in /etc/limen-github/poller.json`,
   `workerUid in …` and `projectsFile in …`; `LIMEN_GITHUB_KEY_FILE`, `LIMEN_GITHUB_STATE_DIR` and
   `LIMEN_GITHUB_LIMEN_BIN` are test knobs carrying "a file (folder) in place of" their constants; the new knob
   `LIMEN_GITHUB_SETTINGS` carries "a file in place of /etc/limen-github/poller.json, which the tests' own account owns
   in place of root". The exceptions left are `LIMEN_WORKER_MODEL`, `LIMEN_COORDINATOR` and `LIMEN_PACKAGE`.
   `test/config.test.ts` follows (the inventory, the ends, the replacements; `LIMEN_GITHUB_KEY_FILE` in the spawner of
   the A-004 tests is now a knob, which passes only from a spawner in test mode).
3. The read sites (Change 2): the poller (`src/integrations/github-poller.ts`) reads root's settings in its validate
   (`checkedSettings`: not root, `pollerSettings()`, the worker's uid apart from its own, its code not the worker's),
   signs its token with `appKeyFile()` and the settings' `appId`, reads the registry at `projectsFile`, checks the
   bound account's uid against `workerUid`, and recognizes its own receipts by the pass's `appId` (`Pass` gained
   `appId`, `Plan` the settings); the handoff runs `limenCli()`. `github-claims.ts` names `limenCli()` in the
   coordinator's prompt; `pollerStateRoot()` moved from `github-review.ts` to the settings module, so the
   coordinator's commands and the doctor read only the state root's constant. No other code reads a `LIMEN_GITHUB_*`
   name.
4. Modes in code (Change 5): the poller writes each readable copy through `writeReadable` (atomic write, then `chmod`
   0640) and gives its poll lock 0640 with `chmod` right after it takes it (`withPollLock`), whatever the umask.
5. Units (Change 3, `seat/units.ts`): `GITHUB_SERVICE`, `GITHUB_TIMER`, `githubUnits()` and `githubUnitFiles()`; the
   service as before without `EnvironmentFile=`, the timer as before, each with the header `# Written by
   /opt/limen/seat/github-setup.ts install, which writes it again at each run.`; golden tests of both and the width
   test.
6. `seat/github-setup.ts` (new, Change 1): `node /opt/limen/seat/github-setup.ts install --worker <account> --app-id
   <n> --key <absolute path> [--pin <project root> <owner/repo>]…`, in the pattern of `seat/alerts.ts`
   (`runGithubSetup(input)` with `args`, `root` (the folder that stands for `/`), `uid`, `rootUid` and an injected
   `Runner`; `SeatFailure` and `SeatOutcome`; the entry point runs the system programs with the script's
   `PATH=/usr/bin:/bin:/usr/sbin:/sbin`). Every check comes before the first change, in the script's order: root (exit
   1); the flags (exit 2); the worker in the password file (exit 1); its uid not 0 and the key not in its home (exit
   1); `id -nG` with no sudo, wheel or admin group and the worker's own `sudo -n -l` failing (exit 1); root's
   `/opt/limen/bin/limen` and `/usr/bin/node` present and root's alone (exit 1, next naming phase 4 of
   `docs/seat/agent-setup.md`, Decision 2); the probes of `setfacl`, `visudo`, `systemd-analyze` and `systemctl`
   (exit 4, T-12); the key's source a regular file, no link, root's alone with every folder above it (exit 1); the
   worker's registry present (exit 1); each registered project at its real path, and each path below it that gets a
   right (exit 1); each pin's project listed in the registry (exit 1). The changes, in the script's order: disable and
   stop the timer and stop the service (when their unit files exist); `groupadd`, `useradd` (when absent) and
   `usermod -aG`; `/etc/limen-github` root's at 0750 in the poller's group, `/var/lib/limen-github` and its `state`
   the poller's at 0710; the key, the poller's at 0600; `setfacl` `--x` on the worker's home and `.limen`, each
   project and every folder above it but `/`, each project's `.agents/` and `.agents/limen/`, and `r--` on the registry
   and each project's `.agents/limen/limits.json` (R-044 OP 9; a project without that file is named in the output);
   each pin, its folder the poller's at 0750 and the pin root's at 0640; `poller.json` through `writeGithubSettings`
   (root's, the poller's group, 0640), then `poller.env` removed and named when present; the sudo policy written as
   `limen-github.new`, checked by `visudo -cf`, then moved into place at 0440, and the worker's `--x` on
   `/etc/sudoers.d`; both units through `placeUnitFiles` with `systemd-analyze verify`, then `systemctl daemon-reload`;
   `runuser -u limen-github -- test -r` of the key. Its last line: `Setup installed with the timer disabled and
   stopped. …`, with the doctor, `--pin` of `node /opt/limen/seat/github-setup.ts install` for a missing pin, and
   `systemctl enable --now limen-github.timer` once the doctor passes. `seat/accounts.ts` gained `foundAccount` and
   `foundGroup`; `github-review.ts` exports `REPOSITORY`, which the `--pin` check uses.
7. The doctor (Change 6): `checkPollerSettings` reports `root's poller settings file` (root's, group `limen-github`,
   0640, and `readGithubSettings` parses it; its fix is the reader's message or `as root run node
   /opt/limen/seat/github-setup.ts install --worker <worker> …`); the service check goes through the new
   `pollerServiceText`, which also requires no `EnvironmentFile=`; `seatDefaults()` takes `appKeyFile()`,
   `settingsFile()` and `POLLER`; every hint that named `docs/seat/github-setup.sh` or `docs/seat/limen-github.service`
   names the setup, with `--pin <project>` for a pin, as do `github-claims.ts`, `github-poller.ts` and
   `github-review.ts`.
8. Deploy (Change 7, `seat/deploy.ts`): `switchTo` keeps the units step it ran (`placed`); `returned` checks out
   `previous`, then, when the checkout is back, runs that step again in it (`unitsBack`): the error's text gains `the
   alerts' units of the previous commit <sha> are in place again`, or `second error: the alerts units step of the
   previous commit failed, so the units it loaded are unknown: <its failure>`; a checkout that did not return runs no
   step and says the new units stay loaded.
9. Removed with `git rm` (Change 8): `docs/seat/github-setup.sh`, `docs/seat/limen-github.service`,
   `docs/seat/limen-github.timer`.
10. Texts (Change 9): `seat/tool-outcome.ts` names R-082 (and the new tool among the users); the `POLLER_REFUSAL`
    comment of `github-review.ts` drops the exception; `docs/remote.md` (the setup, its flags, root's Node, Herdr and
    release first, the settings file, the migration, the units from `seat/units.ts`, the modes the poller sets),
    `docs/seat/README.md`, `docs/seat/agent-setup.md` (phase 12's command and checks, the upgrade with the doorbell and
    the migration, the deploy's units after a failed tag) and `docs/commands.md` (the three removed names and their
    fields). `test/structure.test.ts`'s exceptions name the new files (Deviation 9).
11. Tests (Change 10): `test/seat/github-setup.test.ts` (new, 14 tests: the order of the install's calls with the
    files present at each; the settings file with its owner, group, mode and fields; the key, folders, state and pin
    modes; the sudo policy; the units and the last line; the project without a limits file; the refusals of no root,
    a sudo group, a worker's own sudo, a key in the worker's home, an unregistered pin, a malformed owner/repo and a
    missing release CLI, each with the fixture tree and the changing calls unchanged; the migration over the script's
    `poller.env` and units). `test/seat/units.test.ts` (3 new), `test/seat/deploy.test.ts` (2 new),
    `test/integrations/github-poller.test.ts` (the readable copy under umask 077; `GITHUB_SETTINGS` with no request to
    GitHub), `test/integrations/github-claims.test.ts` (`github work` starts with the settings file missing),
    `test/integrations/github-doctor.test.ts` (the settings line: missing, placed, group-writable, malformed; the
    service text with and without `EnvironmentFile=`), `test/cli/github.test.ts` (the knobs and a settings file in place
    of the six names; `GITHUB_SETTINGS` for a missing and a group-writable file; `GITHUB_CONFIG` naming the settings'
    missing projects file; the poll lock at 0640 under umask 077) and `test/s10-doorbell.test.ts` (Deviation 10).

12. Review round 1's fixes (`ticket.md` → Decision 7; `review.md` → Round 1), by the fix run:
    - F1 (`seat/github-setup.ts`, `src/atomic-write.ts`, `src/integrations/github-settings.ts`): validate refuses,
      before any change, a symbolic link, a non-folder where a folder belongs, or a non-file where the pin belongs, at
      the poller's home, the root of its state, each pinned project's folder and each pin (`requireNoLinks`, exit 1,
      naming the path and "as root, remove <path>"). In apply, `folder()` makes one level at a time (`mkdir` at 0700,
      `EEXIST` accepted), opens it with `O_RDONLY | O_DIRECTORY | O_NOFOLLOW` and sets its owner and mode with
      `fchown` and `fchmod` on that descriptor; only the root-owned parents `/etc` and `/var/lib` are made by path.
      `atomicWrite` and `atomicWriteSync` take a new option `owner` (`{uid, gid}`), set with the mode on the temp's
      descriptor before the rename; the pin, the key and the settings file (`writeGithubSettings`) are written with
      it, so no path-based `chown` or `chmod` runs below a folder the poller owns (the helper `own()` is gone).
    - F2: every `setfacl -m` of the setup runs as `setfacl -P -m`; validate refuses, as `seat/alerts.ts` does, any
      path that gets a right (the worker's home and `.limen`, the registry, each project path) whose real path
      differs (`requireRealGrants`, exit 1: "<path> is <real> by its real path, and the setup grants rights only
      along a real path").
    - F3: `settingsOwner()` is exported from the settings module, and the doctor's `checkPollerSettings` takes it as
      the owner by default, so a doctor in test mode judges the file by the poller's own rule.
    - F4: the doctor's `lstat` of the settings file treats only `ENOENT` as absence; any other failure is the line's
      fix, `cannot read <path>: <its message>`.
    - Tests: `test/seat/github-setup.test.ts` (the order test now expects `setfacl -P`; a state root, a project's
      state folder and a pin that are links, each refused with the folder they name unchanged; a state root that
      becomes a link during the install (planted at `usermod`) ends with exit 4 and the folder it names keeps its mode;
      a symlinked registry refused), `test/atomic-write.test.ts` (`owner` under umask 077, async and sync), and
      `test/integrations/github-doctor.test.ts` (a full `githubDoctor` run in test mode with stubs of `getent`,
      `id`, `sudo` and `systemctl` passes the settings line; an `ENOTDIR` from `lstat` is named). `docs/remote.md`
      says the setup refuses those links.

## Proof

Fix round 1 (Decision 7), at `HEAD` `ce02951` with this run's tree, under D-161 (a) (no gate, no
`fails-before.mjs`), each `node --test` with `TMPDIR=~/.cache/limen-rebuild-gate`:

- AC-1 `node --test test/seat/github-setup.test.ts`: exit 0; tests 19, pass 19, fail 0.
- `node --test test/atomic-write.test.ts`: exit 0; tests 26, pass 26, fail 0.
- AC-6 `node --test test/integrations/github-doctor.test.ts`: exit 0; tests 9, pass 9, fail 0.
- AC-4 `node --test test/integrations/github-poller.test.ts`: exit 0; tests 5, pass 5, fail 0.
- AC-5 `node --test test/integrations/github-claims.test.ts`: exit 0; tests 8, pass 8, fail 0.
- AC-2 `node --test test/seat/units.test.ts`: exit 0; tests 8, pass 8, fail 0.
- AC-3 `node --test test/seat/deploy.test.ts`: exit 0; tests 35, pass 35, fail 0.
- AC-8 `node --test test/config.test.ts`: exit 0; tests 20, pass 20, fail 0.
- AC-9 `node --test test/structure.test.ts`: exit 0; tests 74, pass 74, fail 0.
- AC-7 `node --test test/cli/github.test.ts`: exit 0; tests 61, pass 61, fail 0.
- `node --test test/s10-doorbell.test.ts`: exit 0; tests 1, pass 1. The other users of the changed write and unit
  code: `test/lock.test.ts` exit 0, 25 of 25; `test/seat/alerts.test.ts` exit 0, 64 of 64;
  `test/platform/systemd-units.test.ts` exit 0, 17 of 17.
- `npx tsc --noEmit`: exit 0, no output.
- AC-12 `npx biome check --error-on-warnings .`: exit 0; `npx biome check --error-on-warnings adrian-rebuild`:
  exit 0; `node adrian-rebuild/tools/check.mjs`: exit 0 ("… 0 errors"). All three ran after this file was written.
- AC-13 `grep -rn -e 'R-126' -e 'github-setup\.sh' src seat test docs` (the untracked files included): exit 1.

The first run's proof, before the fix round:

All from the repository root, at `HEAD` `ce02951` with this run's tree. As D-161 (a) says, I ran the tests of the
scope, `npx tsc --noEmit`, `check.mjs` and Biome, not the gate (AC-11) and not `fails-before.mjs` (AC-10). The poller's
and the doctor's tests refuse a key or a state below `/tmp`'s 1777, so every `node --test` ran with `TMPDIR` set to the
gate's private folder (`~/.cache/limen-rebuild-gate`, as `gate-env.mjs` sets it; D-034).

- AC-1 `node --test test/seat/github-setup.test.ts`: exit 0; tests 14, pass 14, fail 0.
- AC-2 `node --test test/seat/units.test.ts`: exit 0; tests 8, pass 8, fail 0.
- AC-3 `node --test test/seat/deploy.test.ts`: exit 0; tests 35, pass 35, fail 0.
- AC-4 `node --test test/integrations/github-poller.test.ts`: exit 0; tests 5, pass 5, fail 0.
- AC-5 `node --test test/integrations/github-claims.test.ts`: exit 0; tests 8, pass 8, fail 0.
- AC-6 `node --test test/integrations/github-doctor.test.ts`: exit 0; tests 7, pass 7, fail 0.
- AC-7 `node --test test/cli/github.test.ts`: exit 0; tests 61, pass 61, fail 0.
- AC-8 `node --test test/config.test.ts`: exit 0; tests 20, pass 20, fail 0.
- AC-9 `node --test test/structure.test.ts`: exit 0; tests 74, pass 74, fail 0.
- `node --test test/s10-doorbell.test.ts`: exit 0, tests 1, pass 1; `node --test test/seat/accounts.test.ts`: exit 0, tests 2, pass 2.
- The scope together with the files that read the registry or the units: `node --test --test-concurrency=4` over
  `test/config.test.ts test/structure.test.ts test/seat/units.test.ts test/seat/deploy.test.ts
  test/seat/github-setup.test.ts test/seat/accounts.test.ts test/seat/alerts.test.ts
  test/integrations/github-poller.test.ts test/integrations/github-claims.test.ts
  test/integrations/github-doctor.test.ts test/cli/github.test.ts test/s10-doorbell.test.ts test/registry.test.ts
  test/help.test.ts test/runtime/job-setup.test.ts test/bin/limen-group-fixture.test.ts test/boundary.test.ts`:
  tests 392, pass 392, fail 0.
- `npx tsc --noEmit`: exit 0, no output.
- AC-12 `npx biome check --error-on-warnings .`: exit 0 ("Checked 329 files … No fixes applied."); `npx biome check --error-on-warnings adrian-rebuild`:
  exit 0 ("Checked 36 files … No fixes applied."); `node adrian-rebuild/tools/check.mjs`: exit 0 ("… PL summaries: 466 files; ticket folders: 111; changes: 88 entries; 0 errors"). All three ran after this file was written.
- AC-13 `git grep -n -e 'R-126' -e 'github-setup\.sh' -- src seat test docs`: exit 1, no line; `grep -rn` with the
  same patterns over `src seat test docs`, which also reads the three new untracked files: exit 1.
- The index holds only the three deletions of Change 8 (`git status --short`: `D  docs/seat/github-setup.sh`, `D
  docs/seat/limen-github.service`, `D  docs/seat/limen-github.timer`); `adrian-rebuild/plan.md` was modified before
  this run and is not mine.

## Fails before

The main session's run after review round 1's fixes (protocol step 4, D-146 (7)): `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-126.fails` → exit 0; at `HEAD`
(`ce02951`) with the changed and new tests laid over it: tests 233, pass 192, fail 41 (round 1's run: tests 207,
fail 39). The files and the failing tests (a file named alone fails to load):
  - A-004: a job's engine gets the wrapper's names without the wrapper's transport and Herdr names, in and out of test mode
  - A-004: in its spawner's test mode a job's wrapper gets the knobs, the marker and the tests' Node and git names too
  - A-018: github poll takes over a poll lock in its own state whose poller is gone and goes on to GitHub
  - D-107: a tag that fails after the alerts units step returns the checkout and runs the previous checkout's units step, so its units are in place
  - D-107: when the previous checkout's units step fails after a failed tag, the deployment names it as its second error
  - GITHUB_CONFIG: github poll exits 4 and names the projects file of its settings when that file is missing
  - GITHUB_CONFIG: github poll exits 4 when GitHub answers HTTP 403 that is not a rate limit
  - GITHUB_CONFIG: github poll fails a project whose folder of its state its group may write, names it and asks no GitHub API
  - GITHUB_CONFIG: github poll refuses a root of its state that its group may read, exits 4 and asks no GitHub API
  - GITHUB_NETWORK: github poll exits 3 when GitHub answers HTTP 403 with a retry-after header
  - GITHUB_NETWORK: github poll exits 3 when GitHub answers HTTP 403 with x-ratelimit-remaining 0
  - GITHUB_NETWORK: github poll exits 3 when GitHub answers HTTP 503, after the project's own line
  - GITHUB_NETWORK: github poll on a rate limit names the time of x-ratelimit-reset on the project's line
  - GITHUB_NETWORK: github poll on a rate limit names the time retry-after gives on the project's line
  - GITHUB_PIN: github poll fails a project whose pin holds no owner/repo, exits 4, names the pin and asks no GitHub API
  - GITHUB_SETTINGS: a poll whose settings file is missing fails with exit class environment, names the file, and asks GitHub nothing
  - GITHUB_SETTINGS: github poll whose settings file its group may write exits 4, names the file and asks GitHub nothing
  - GITHUB_SETTINGS: github poll without its settings file exits 4, names the file and asks GitHub nothing
  - S10: only an authorized request rings the doorbell, the App replies once each way and never approves
  - T-25: outside the record module and the migration no file of src/, hook/, seat/ or docs/seat/ names a job record file
  - atomicWrite with an owner gives the target that owner and its mode whatever the umask
  - atomicWriteSync with an owner gives the target that owner and its mode whatever the umask
  - each exception names the ticket that ends it and whether it crosses into a job, and each removed name the place that replaces it
  - github poll accepts a root of its state at 0710, as the setup makes it, and goes on to GitHub
  - github poll asks for the right of a fork pull request's author apart from the commenter's and hands it off when that author can write
  - github poll gives the project's folder of its state 0750, its readable folder 0750 and its claims folder 0700
  - github poll holds its poll lock at 0640 under a umask of 077
  - github poll migrates a state at the older modes: its folders take the new modes and each claim gets its readable copy
  - github poll names a registered project whose limits file cannot be read as failed, with its reason, not as skipped
  - github poll refuses a pull request whose fork was deleted and whose author cannot write
  - github poll refuses the pull request of a fork whose author cannot write, with one comment across two polls and no handoff
  - github poll skips a project root has pinned no repository for, says so on its line, and asks no GitHub API
  - github poll skips a project whose binding names another repository than root's pin, names both, and asks no GitHub API
  - github poll skips a registered project whose github module is off and names it, and goes to GitHub for one with it on
  - limen github poll: writes a claim's readable copy beside its private one, without the nonce, at 0640, and nothing in .limen/github
  - limen github work: on the claim of a fork's pull request whose author can write, starts the job as on any claim
  - test/integrations/github-doctor.test.ts
  - test/seat/github-setup.test.ts
  - test/seat/units.test.ts
  - the poller writes a claim's readable copy at 0640 under a umask of 077
  - the registry holds every name of R-015's inventory with the kind it gives, and no other name

The implementer's own runs before the change:

The tests were written before the code of their mechanism and run against the source at `HEAD`:

- Deploy (Change 7), before `seat/deploy.ts` changed: `node --test --test-name-pattern 'R-126' test/seat/deploy.test.ts`
  (the two tests then carried that prefix; they are named `D-107: …` now, Deviation 8) → tests 2, pass 0, fail 2:
  ```
  ✖ R-126: a tag that fails after the alerts units step returns the checkout and runs the previous checkout's units step, so its units are in place
    AssertionError [ERR_ASSERTION]: git tag deployed-2026-11-19-063000 3b46695… failed in /tmp/limen-deploy-pFlpQP/repo: fatal: tag 'deployed-2026-11-19-063000' already exists
    the checkout is back at the previous commit 55d6643…
  +   'alerts-test newer\n'
  -   'alerts-test older\n'
  ✖ R-126: when the previous checkout's units step fails after a failed tag, the deployment names it as its second error
    actual: false, expected: true
  ```
  (the new version's units stayed in place, and the error named no second error).
- Units (Change 3): `node --test test/seat/units.test.ts` → `SyntaxError: The requested module '../../seat/units.ts'
  does not provide an export named 'GITHUB_SERVICE'`.
- The setup (Change 1): `node --test test/seat/github-setup.test.ts` → `Error [ERR_MODULE_NOT_FOUND]: Cannot find
  module '/home/…/limen/seat/github-setup.ts'`.
- The rest at a copy of `HEAD` (`git archive HEAD` unpacked in the gate's private folder, the changed test files laid
  over it, `node_modules` linked, as `fails-before.mjs` does), with the same `TMPDIR`:
  - `node --test test/integrations/github-poller.test.ts` → tests 5, pass 3, fail 2:
    ```
    ✖ the poller writes a claim's readable copy at 0640 under a umask of 077
      actual: 384, expected: 416
    ✖ GITHUB_SETTINGS: a poll whose settings file is missing fails with exit class environment, names the file, and asks GitHub nothing
      actual: [ 'environment', 'GITHUB_CONFIG', false ], expected: [ 'environment', 'GITHUB_SETTINGS', true ]
    ```
  - `node --test --test-name-pattern 'GITHUB_SETTINGS|poll lock at 0640|projects file of its settings'
    test/cli/github.test.ts` → tests 4, pass 0, fail 4: the two `GITHUB_SETTINGS` tests get `GITHUB_CONFIG`, the
    projects-file test does not find the file's name, and the lock test finds no lock (`HEAD`'s poller stops at its
    missing `LIMEN_GITHUB_*` names first). With `HEAD`'s three removed names added to that copy's `poller()` (a scratch
    edit in the copy, not in the repository), the lock test fails on the mechanism itself: `actual: [ 0, '600' ],
    expected: [ 0, '640' ]`.
  - `node --test test/seat/deploy.test.ts test/seat/units.test.ts test/seat/github-setup.test.ts test/config.test.ts
    test/integrations/github-doctor.test.ts test/integrations/github-claims.test.ts` → tests 66, pass 56, fail 10:
    the two `D-107` deploy tests, the units and setup files (missing exports and module), the doctor file (`does not
    provide an export named 'checkPollerSettings'`), and five config tests (the inventory, the ends and replacements,
    the T-03 scan and the two A-004 tests that now pass `LIMEN_GITHUB_KEY_FILE` as a knob). The claims test's new case
    passes at `HEAD` too, as it should: `HEAD`'s coordinator side never read a settings file either; it guards that the
    new reader stays on the poller's side.

## Deviations from the ticket

1. `GITHUB_SETTINGS`'s `next` is `limen github doctor`, not root's command: `LimenError` accepts only a Limen command
   or null in `next` (D-046, `src/outcome.ts`), as for `GITHUB_STATE` and `GITHUB_CONFIG`; root's `node
   /opt/limen/seat/github-setup.ts install … again` is in the message, and the doctor's settings line names it too.
2. The owner check in test mode: the ticket adds one knob, `LIMEN_GITHUB_SETTINGS`, and a test cannot make a root-owned
   file. So a settings file the knob names must be owned by the account the tests run as, which stands for root there,
   as `rootUid` does in the seat tools' tests; no further knob. Outside test mode the owner is always root (uid 0).
   The reader itself takes the owner as a parameter, so a "not root's" file is tested by the doctor's check.
3. Decision 2 also takes out the script's `chown -R`/`chmod -R` of `/opt/limen`, its root-owner check of
   `bin/limen` (now the refusal of Decision 2) and the `/usr/local/bin/limen` symlink: they are part of the checkout
   block, which phase 4 of `docs/seat/agent-setup.md` makes together with the symlink, and which the doctor still
   checks.
4. The script's `systemctl disable --now … || true` and `systemctl stop … || true` swallowed every failure (T-01):
   the setup disables the timer only when `limen-github.timer` is in the unit folder and stops the service only when
   `limen-github.service` is, and a failure then ends it with exit 4.
5. Checks beyond the script, each before any change: the tool probes of `visudo`, `systemd-analyze` and `systemctl`
   besides `setfacl` (T-12, as `seat/alerts.ts`); each R-044 OP 9 path that gets a right must be its own real path,
   as the script required of a project, so a link the agents plant under a project moves no right; the sudo policy is
   checked by `visudo -cf` as a candidate named `limen-github.new`, which sudo skips, and moved into place only then
   (the script wrote it in place and checked it after); the units go through the one placement policy with
   `systemd-analyze verify` (the script copied them unverified). A malformed `--app-id`, `--key` or `owner/repo` is a
   usage error (exit 2, T-02), where the script exited 1.
6. R-044 OP 9's grants are made on the paths that exist; a registered project with no `.agents/limen/limits.json`
   gets none and the output names it ("run the setup again once it exists"), since `setfacl` on a missing file would
   fail the whole setup and such a project has every module off.
7. `pollerStateRoot()` moved from `github-review.ts` into the settings module with the other constants, and its
   importers follow; `seat/accounts.ts` gained the lookups `foundAccount` and `foundGroup`; `REPOSITORY` is exported.
8. AC-13 forbids `R-126` in `test/`, so no test name carries it: the deploy tests are `D-107: …`, the settings tests
   `T-03: …` or `GITHUB_SETTINGS: …`, and code comments cite T-03, D-107, D-174, A-047, D-010 and R-057's notes. The
   constant of the CLI is `RELEASE_CLI`, since a name starting `LIMEN_` is read as an unregistered environment name by
   the T-03 scan.
9. `test/structure.test.ts` beyond lines 760-761: the `state` exception moved from `github-review.ts` to
   `github-settings.ts`, where the state root's literal now lives (and the scan's own fixture follows), and
   `seat/github-setup.ts` gets `group` for `/etc/group`. The knob text of `LIMEN_GITHUB_STATE_DIR` ends with ", the
   root of the poller's state" for the same scan.
10. `test/s10-doorbell.test.ts`, not named in the ticket, set the six names, so it fails without a change. Its one
    function carried a debt suppression (`biome-ignore … split pending`); by T-27 (1) the change removes it: the seat's
    setup, the forged claim, the key behind the job's evidence and the interrupted replies moved into four helpers,
    with the same steps and assertions in the same order.
11. The setup's install test asserts the order through the injected runner: each call is kept with the setup's files
    present at that moment (key, pin, settings, sudoers, units), since the file writes are not runner calls.

12. Fix round 1, F1: the owner on the temp's descriptor before the rename needed a new option of the one write
    module, `atomicWrite`'s and `atomicWriteSync`'s `owner` (T-25 (1)), with its own two tests in
    `test/atomic-write.test.ts`; the settings writer and the key use it too, so the setup changes no owner or mode by
    path anywhere but the sudo candidate in root's `/etc/sudoers.d`. The parents of the setup's top folders, `/etc`
    and `/var/lib`, are root's and are still made by path when absent (a fixture seat lacks them).
13. Fix round 1, F2: the real-path check covers every granted path, not only the registry, as `seat/alerts.ts` does;
    the worker's `--x` on `/etc/sudoers.d` runs with `-P` too. `docs/remote.md` gains one clause on these refusals.

## Unmeasured

`unmeasured`: none of `plan.md` → `## Measurement`'s metrics (M-01–M-13) covers this ticket. What the laptop cannot
check, the real ACLs, `visudo`, `systemd-analyze verify` of the units and the timer under systemd, the removal of
`poller.env` and the deploy's units step after a failed tag on the seat, is `## Deployment` step 5.17, only if the
GitHub module is connected.

## Open points

1. Closed by F2 (Done 12): the setup refuses a registry, a home or `.limen` of the worker, or a project path whose real
   path differs, and `setfacl -P` skips a link given as an argument.
2. Goes to R-137 (`review.md` → Round 1): an ACL on `.agents/limen/limits.json` stays only while that inode does, and
   R-137 removes that grant, since the poller then reads the published copy.
3. Goes to R-055's Change 6 (`review.md` → Round 1): `seat/deploy.ts` writes the alerts' units again at each
   deployment, not the GitHub poller's; until then a change of `githubUnits()` reaches the seat when root runs the
   setup again, as the upgrade step of `docs/seat/agent-setup.md` says.
4. The CLI and doctor tests need a `TMPDIR` whose folders no other account writes (the gate's private one); under
   `/tmp` they fail at `HEAD` as well (D-034), so a plain `node --test` of AC-4, AC-6 and AC-7 outside the gate's
   environment is no evidence of a failure.
5. The scratch copy of `HEAD` under `~/.cache/limen-rebuild-gate/r126-head`, outside the repository, is harmless
   (`review.md` → Round 1); this run made no new one.
6. What F1 leaves: Node has no `mkdirat` or `openat`, so each level is made and opened by its path. A link at the
   level itself fails the open, but a folder above it that the poller's account swaps for a link between root's two
   calls still moves where the next level is made: root would then make an empty folder, the poller's, and write a
   pin in it, below the link's target. Reading `/proc/self/fd/<n>` of each opened level and refusing when it is not
   the expected path would close that; Decision 7 does not ask for it.
