<!-- PL: Fakty z kodu przy `0d2fbe4` potrzebne skryptom kontroli seata etapu 5 (D-160 (3)): dla każdego kroku
wdrożenia 0.1–0.3, 0.5 i 5.0–5.24 jego części (czynność Adriana, kontrola automatyczna albo do obejrzenia), konta,
polecenia, oczekiwane wyniki z `plik:linia`, kolejność kroków, dane znane tylko seatowi i fakty nieustalone. Zebrane
tylko do odczytu przez agenta `general-purpose` sesji `limen-rebuild-68`; nie zawiera szczegółów seata (same
oznaczenia `<agents>`, `<owner>` itd.). Stan: wejście dla ticket.md tego folderu; niczego nie rozstrzyga. -->

# Facts for the a0.5.0 seat-check scripts (steps 0.1–0.3, 0.5, 5.0–5.24)

Read-only collection at `adrian-rebuild` HEAD `0d2fbe4`. Nothing here is a design; it is what a Node check script
(D-010, D-160 (1)–(3)) would need. Source of the steps: `adrian-rebuild/plan.md` → `## Deployment` (`### Every tag`
3632–3659, `### After stage 5 (a0.5.0)` 3865–3964). D-160: `plan.md:1984-1995`; `## Stages` → Closing a stage step 2
(`plan.md:2646-2649`): every block script runs against the tag on the fake engine first and the runs go to `evidence/`.

Placeholders: `<agents>` agents' account, `<owner>` owner-channel account, `<poller>` GitHub poller account,
`<proxy>` egress proxy account, `<alerts>` alerts account, `<project>` a project checkout (real path), `<scratch>`
the scratch project checkout, `<home>` the agents' home, `<id>` a project's id, `<job>` a job id, `<sha>` a commit.

Kinds: **ACTION** (Adrian does/decides), **AUTO** (a command or file read decides, no judgement), **LOOK** (eyes or a
model's behaviour).

---

## 0. Cross-cutting code facts (cited by the steps)

| Fact | Value | Code |
|---|---|---|
| Seat runs a0.4.1 now | 0.2 at a0.5.0 runs a0.4.1's `deploy.ts` | `plan.md:232` ("tag a0.4.1 … wdrożony rano 30.11") |
| a0.4.1 deploy's verifications | only `sweep units`; writes only the alerts' units | `git show a0.4.1:seat/deploy.ts` lines 74-76, 123-130 |
| HEAD deploy's verifications | `sweep units` (`node seat/sweep-units.ts`), `egress rules` (`node seat/egress.ts rules`) | `seat/deploy.ts:91-94` |
| HEAD deploy rewrites units of | alerts, owner channel, GitHub module (by `User=` of each installed service) | `seat/deploy.ts:198-214`, `:234`; `seat/units.ts:266` (`unitUser`) |
| Project id | first 12 hex of SHA-256 of the project root's real path | `src/runtime/coordinator-session.ts:23,37-39` |
| Published copy folder | `/var/lib/limen/published` | `src/project/published-copy.ts:42` |
| Copy layout | `<folder>/<id>` = symlink to `.<id>-<sha>`; `<id>.state`; `<id>.repository`; `<id>.hold`; `<id>.owner/<sha>` | `src/project/published-copy.ts:5-12,79-87`, `:352`, `:385`, `:450` |
| Copy modes | folders 0755, files 0644 (writer umask 0o022; `UMask=0022` of the service); state/hold/owner records `mode 0o644` | `published-copy.ts:4,309,357,431,537`; `seat/units.ts:158` |
| Copy folder owner | made by install: `install -d -o <owner uid> -m 0755 /var/lib/limen/published`; parent `/var/lib/limen` root 0755 | `seat/owner-channel.ts:1177-1179` |
| Copy state fields | `version` (1), `project`, `sha` (published, or null), `blocked` {`sha`,`reason` ∈ `uncovered`/`owner-files`/`diverged`,`since`,`runs`}, `failures` {`runs`,`since`,`last`} | `published-copy.ts:249-283`; `src/project/coverage-rule.ts:90` |
| No-copy refusal | `NO_PUBLISHED_COPY` (exit 4), message names `step 5.1 of the deployment` and `node /opt/limen/seat/owner-channel.ts install --account <account>` | `published-copy.ts:126-134,205-213`; `:47` |
| Owner token file | `/etc/limen/owner-token`, root's, regular file, mode `0600` | `seat/units.ts:113`; `seat/owner-channel.ts:1164,1217-1236` |
| Owner entries folder | `/etc/limen/owner`, root's, mode `0700`; files `<project>.checkout` (absolute path) and `<project>.remote` (starts `https://github.com/`), each root's 0600, no other name | `seat/units.ts:119`; `seat/owner-channel.ts:1238-1272`; `published-copy.ts:547` |
| Owner channel units | `limen-owner-channel.service` (oneshot, `User=<owner>`, `UMask=0022`, `ExecStart=/usr/bin/node /opt/limen/seat/owner-channel.ts run`, `LoadCredential=token:/etc/limen/owner-token`, `LoadCredential=owner:/etc/limen/owner`, `StateDirectory=limen-owner-channel` mode 0700, `ReadWritePaths=/var/lib/limen/published`, `TimeoutStartSec=300`, `ProtectSystem=strict`, `ProtectHome=read-only`) and `limen-owner-channel.timer` (`OnBootSec=1min`, `OnUnitActiveSec=1min`) | `seat/units.ts:107-190` |
| Owner state folder | `/var/lib/limen-owner-channel` (clones `<project>.git`) | `seat/units.ts:125-127`; `seat/owner-channel.ts:988` |
| Forced command | key line starts `restrict,command="/usr/bin/node /opt/limen/seat/owner-channel.ts command"` | `docs/seat/README.md:86`; command text `seat/owner-channel.ts:16`; `restrict` rationale `:1278-1283` |
| Forced command parsing | splits `SSH_ORIGINAL_COMMAND` on spaces; unknown/none → exit 2 `the owner channel was asked <no action \| the unknown action "<x>">; its actions: hold, land-owner` | `seat/owner-channel.ts:248-251,608-617` |
| Shell refusal (R-134 Decision 11) | install refuses a login shell whose basename is `nologin` or `false`: `refused: the login shell of <owner> is <shell>, which refuses every command, so the forced command of its key could never run`, next `usermod --shell /bin/sh <owner>` (exit 1) | `seat/owner-channel.ts:1275-1291` |
| Other install refusals | not root; uid 0; owner owns a checkout (`… so it is the agents' account`); checkout not real path / no `.git`; missing tools `setfacl install systemd-analyze systemctl git` (exit 4) | `seat/owner-channel.ts:1155-1173,1194-1201,1297-1321,1338-1345,1401-1409,141-150` |
| Install success lines | `granted <owner> --x on N folders, read with defaults on N folders and r-- on N registries`; `made /var/lib/limen/published <owner>'s with mode 0755, …`; `wrote … in /etc/systemd/system; verified and reloaded`; `enabled limen-owner-channel.timer and ran limen-owner-channel.service once: each project's copy is in /var/lib/limen/published` | `seat/owner-channel.ts:1384-1386,1179,1435-1439,1183` |
| Owner run summary (journal) | `main of <project>: published <sha12> on main, from <sha12>` or `main of <project>: main stays at <sha12>`, plus `; <sha12> holds: <reason>` | `seat/owner-channel.ts:964-972` |
| Coordinator start | `node /opt/limen/seat/coordinator.ts start <project folder>`, agents' account, in the Herdr pane | `seat/coordinator.ts:19`; `src/runtime/coordinator-registration.ts:46` |
| Start refusal order | requirements → `BAD_PROJECT_ROOT` (2) → `COORDINATOR_ACCOUNT` (4) → own root (2) → `NO_PUBLISHED_COPY` (4) → engine (`ENGINE_MISSING`/… 4) → `COORDINATOR_AGENT_FOLDER` (4) → `COORDINATOR_ROUTE` (4) → `COORDINATOR_LIVE` (1) | `seat/coordinator.ts:103-133,187,244,274,293` |
| `COORDINATOR_LIVE` text | `COORDINATOR_LIVE: the coordinator of <root> runs: pid <pid>, started at <iso>[ in the Herdr pane <pane>]; a project has one coordinator` (exit 1; refusal runs nothing) | `src/runtime/coordinator-registration.ts:131-151`; `seat/coordinator.ts:128-133,172-182` |
| Registration file | `<project>/.limen/coordinator.json`, fields `root pid born bootId startedAt pane sessions` | `coordinator-registration.ts:37-38,60-62` |
| Route file | `/etc/limen/coordinator-route.json`, root's alone, JSON `{provider, model, thinking}`, each one word (README: mode 0644) | `seat/units.ts:17-23`; `seat/coordinator.ts:280-310`; `docs/seat/README.md:37` |
| Coordinator environment | allow-list only (`COORDINATOR_PASSES`, incl. the 7 proxy names) + `DISABLE_UPDATES=1`, `PATH=<SWEEP_PATH>`, `PI_CODING_AGENT_DIR=/opt/limen-engine/coordinator-agent`, `CLAUDE_BRIDGE_ISOLATED=1`, `JITI_FS_CACHE=0`, `NODE_DISABLE_COMPILE_CACHE=1`; no `LIMEN_*` | `src/config.ts:485-546,566-578`; `seat/coordinator.ts:135-138` |
| Job environment sets | `DISABLE_UPDATES=1`, `TMPDIR=<jobDir>/tmp`, `PI_CODING_AGENT_DIR=/opt/limen-engine/pi-agent`, `CLAUDE_BRIDGE_ISOLATED=1` (bridged route), `GH_CONFIG_DIR=<jobDir>/gh-config`, git credential reset | `src/config.ts:424-466` |
| `CLAUDE_BRIDGE_DEBUG` | on neither allow-list (not in `JOB_PASSES`, not in `COORDINATOR_PASSES`) | `src/config.ts` (no match); `plan.md:7838-7841` |
| `SWEEP_PATH` | `/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin` | `src/platform/systemd-units.ts:50` |
| Engine install | root `/opt/limen-engine`; Pi `node_modules/@earendil-works/pi-coding-agent` 1.5.1, CLI `dist/bundle/cli.js`; bridge `node_modules/@vanillagreen/pi-claude-bridge` 5.0.3; Claude Code `node_modules/@anthropic-ai/claude-code` (latest, no declared version); job agent folder `pi-agent`; coordinator agent folder `coordinator-agent`; lock `/opt/limen-engine.lock`, staging `.new`, previous `.previous` | `src/platform/engine-install.ts:20-56,75-87`; `seat/engine-setup.ts:145,187-188`; `docs/seat/README.md:29-31` |
| Agent folder contents | `claude-bridge.json` = `{"provider":{"pathToClaudeCodeExecutable":<abs>,"settingSources":[…]}}`, job `["project"]`, coordinator `[]`; `auth.json` = `{}` | `seat/engine-setup.ts:400-406`; `src/platform/job-agent-folder.ts:24-49` |
| Engine-setup lines | `installed <pkg ver>, … and <pkg ver> in /opt/limen-engine`; `previous tree: /opt/limen-engine.previous` or `no previous tree: this is the first install`; refuses non-root exit 1, running job exit 1 | `seat/engine-setup.ts:108-120,187-188`; `seat/running-jobs.ts:95-112` |
| Job record versions | `record.json` field `versions`: lines `@earendil-works/pi-coding-agent <v>`, `@vanillagreen/pi-claude-bridge <v>`, `@anthropic-ai/claude-code <v>` (read from package.json files, not from the running binary) | `src/job/record.ts:230-231`; `src/job/spawning.ts:924-944` |
| Job folder | `<project>/.limen/jobs/<job>/` with `record.json`, `log`, `session/` (Pi `--session-dir`), `tmp/`, `steer/{inbox,delivered,rejected}` | `src/job/record.ts:505`; `src/runtime/engine.ts:165`; `src/config.ts:462-466` |
| Job scope | `limen-job-<id>.scope` (user) | `src/runtime/launcher.ts:72` |
| Coordinator scope | `limen-coordinator-<id>.scope` (user) | `src/runtime/coordinator-session.ts:26-27,42-44` |
| Coordinator Pi sessions | `<home>/.limen/coordinator-sessions/<id>/` (mode 0700) | `coordinator-session.ts:31,56-58`; `seat/coordinator.ts:74,140` |
| Pi custom entry in session JSONL | `{"type":"custom_message","customType":…,"content":…,"display":…,"id","parentId","timestamp"}` | `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/session-manager.js:959-972`; `src/job/usage.ts:280` |
| Limen custom types | `limen-context`, `limen-turn-cue`, `limen-notice`, `limen-board`, `limen-wake`, `limen-handoff`, `limen-handoff-reminder`, `limen-group-progress` | `hook/communication.ts:55-61`; `hook/wake.ts:97`; `hook/handoff.ts:30-31`; `hook/group-peer.ts:74` |
| Coordinator hooks | `wake`, `communication`, `statusline`, `handoff` (+`group-peer`), each `--extension /opt/limen/hook/<name>.ts`, then the bridge; `--offline --no-extensions --no-approve` | `src/runtime/hook-set.ts:32-33`; `src/runtime/coordinator-session.ts:74-98` |
| Registries | `<home>/.limen/projects` of every passwd home | `seat/registries.ts` (`registryOf`, `registryPaths`) |
| Alerts state | `StateDirectory=limen-alerts` (0700) → `/var/lib/limen-alerts/reported`, one key per line | `seat/units.ts:76-77`; `seat/alerts.ts:86,359` |
| Poller | account constant `POLLER` (src); settings `/etc/limen-github/poller.json` (mode 0640; fields `version appId workerUid projectsFile`); key `/etc/limen-github/app.pem`; state root `/var/lib/limen-github/state` | `src/integrations/github-settings.ts:17-29,135-141` |

---

## Every tag, as it applies at a0.5.0

### 0.1 Snapshot
- ACTION: copy `<project>/.limen/` of both projects and the seat state folder (`<home>/.limen`) to a place `<agents>` cannot write.
- AUTO (root): the copy exists and `sudo -u <agents> test -w <copy>` fails (exit ≠ 0). No code fact; the location is Adrian's (D-008 practice, `plan.md:3636-3637`).

### 0.2 Deploy
- ACTION (root): `node /opt/limen/seat/deploy.ts <full sha>` — the a0.4.1 copy runs (`plan.md:3647-3652`).
- AUTO (root): exit 0; stdout ends `deployed <sha> in /opt/limen (previous <prev>), tag <tag>` then `next: /reload every coordinator session (…step 0.3)` (`seat/deploy.ts:116-118` at HEAD; same shape at a0.4.1 lines 95-98). Refusal while a job runs: exit 1, `refused: N job(s) run, and a deployment now would mix two versions of Limen in one job:` + one line per job (`seat/running-jobs.ts:95-112`, `seat/deploy.ts:128`).
- AUTO (root): `git -C /opt/limen rev-parse HEAD` = `<sha>`.
- AUTO (root), by hand at its own tag (the a0.4.1 deploy lacks it): `cd /opt/limen && node seat/egress.ts rules` → exit 0, line `checked the egress rules of /opt/limen with nft -c` (`seat/egress.ts:10,440-457`; README `docs/seat/README.md:133`). Rules are rendered for uid 65534 (`seat/egress.ts:61,446`).
- Note: a0.4.1's deploy does not write owner-channel or GitHub units; the owner channel is first installed in 5.1, the GitHub units are rewritten by 5.17's setup.

### 0.3 Coordinators
- ACTION (agents, Herdr pane): from a0.5.0 restart through `node /opt/limen/seat/coordinator.ts start <project>` (R-050); blocked until 5.1 install (copy), 5.3 install (engine, coordinator agent folder) and the route file exist (start refusal order above). The deploy's own `next:` line still says `/reload` (`seat/deploy.ts:117`).
- AUTO (agents): `<project>/.limen/coordinator.json` exists, `bootId` = `/proc/sys/kernel/random/boot_id`, `pid` alive, `root` = real path (`coordinator-registration.ts:37-38`).

### 0.5 Bridge contract
- ACTION: one new coordinator session and one new job (first turn each). Needed again after 5.3 (a Claude Code version change, `plan.md:3654-3656`).
- AUTO (agents): `node /opt/limen/seat/bridge-contract.ts <pi session file> <claude code session file>` exit 0 each; a line it cannot read → `BAD_DATA` exit 4; unmapped call → `BRIDGE_UNMAPPED` exit 4; mismatch exit 1 (`seat/bridge-contract.ts:1-11,21`). Pi files: coordinator `<home>/.limen/coordinator-sessions/<id>/*.jsonl`, job `<project>/.limen/jobs/<job>/session/*.jsonl`. Claude Code file: newest in Claude Code's project folder of the run's cwd (`plan.md:3812-3814`); folder naming rule is not in the repository.

---

## Steps 5.0–5.24

### 5.0 Deploy a0.5.0
- ACTION: 0.1–0.3 with the full SHA of gate 5.5.
- AUTO: as 0.2.
- AUTO (agents): before 5.1, the start tool refuses `NO_PUBLISHED_COPY` exit 4 and a spawn ends exit 4 (`seat/coordinator.ts:114-117`; `published-copy.ts:205-213`). A script can assert "no coordinator registered live and no job running" between 5.0 and 5.1 by reading each `coordinator.json` and each `record.json` state.
- Order: no coordinator start and no spawn until 5.1's `install` made each copy (`plan.md:3867-3869`).

### 5.1 Accounts, token, owner channel
Parts:
1. ACTION: create `<owner>` (`useradd --system --no-create-home --shell /bin/sh <owner>`, `docs/seat/README.md:83`).
2. ACTION: commit owner-file edits made directly in each checkout (4.9).
3. AUTO (agents, in each `<project>`, before install, so no copy exists): `limen migrate --dry-run` prints no line starting `differs from HEAD:` (`src/project/owner-drift.ts:160-176`; R-137 outcome Done 4). With a copy present the prefix is `differs from the published copy:`. Owner paths: `src/project/owner-files.ts:20-43`.
4. ACTION: Adrian pushes each project's `main` by hand one last time (D-182 (4)).
   AUTO (agents): `git -C <project> rev-parse main` = `git -C <project> ls-remote origin refs/heads/main` hash (no code fact; plain git).
5. ACTION (root): write `/etc/limen/owner-token` (`install -o root -g root -m 0600`), `/etc/limen/owner/` (0700) with `<project>.checkout` and `<project>.remote` (0600).
   AUTO (root): `stat -c '%u %a %F'` → `0 600 regular file` for the token and each entry file, `0 700 directory` for the folder; entry names only `*.checkout`/`*.remote`; remote starts `https://github.com/`; checkout is absolute, its own real path, holds `.git/` (`seat/owner-channel.ts:1217-1272,1338-1345,1401-1409`). Never print the token.
6. ACTION (root): `node /opt/limen/seat/owner-channel.ts install --account <owner>`.
   AUTO: exit 0 and the four success lines (table above). Refusals (exit 1/4) as in the table.
7. AUTO (root): `getent passwd <owner>` field 7 basename ∉ {`nologin`,`false`} (`seat/owner-channel.ts:1276`); uid ≠ 0; uid ≠ owner uid of any checkout (`:1297-1321`).
8. AUTO (root): `systemctl is-enabled limen-owner-channel.timer` = `enabled`, `is-active` = `active`; `systemctl show -p User limen-owner-channel.service` = `<owner>`; `systemd-analyze verify /etc/systemd/system/limen-owner-channel.{service,timer}` exit 0 (`seat/units.ts:107-190`).
9. AUTO (any account): for each project, `/var/lib/limen/published/<id>` is a symlink to `.<id>-<40hex>` that is a folder; `<id>.state` parses with `sha` = GitHub's `main` (as 4.); folder owner = `<owner>` uid, mode 0755 (`published-copy.ts:79-87,126-134`; `seat/owner-channel.ts:1177-1179`). (Overlaps 5.23.)
10. ACTION: give the `<owner>` key `restrict,command="/usr/bin/node /opt/limen/seat/owner-channel.ts command"`.
    AUTO (root): the account's `authorized_keys` has exactly lines starting with that text (`docs/seat/README.md:86`). Its path depends on sshd config and on the account having no home (`--no-create-home`): not in the repository.
    AUTO (from Adrian's machine, which alone holds the key): `ssh <owner>@<seat>` with no command → exit 2 and `the owner channel was asked no action; its actions: hold, land-owner`; `ssh <owner>@<seat> nosuch` → exit 2 `… the unknown action "nosuch" …` (`seat/owner-channel.ts:608-617`). `ssh -t … ` gets no pty (OpenSSH `restrict`; no code fact). Must run on the laptop, not the seat (the key is "kept on his own machines", `plan.md:3871`).
11. ACTION: move the GitHub write token to the owner account; give `<agents>` a read-only token with Contents read and `Actions: read` (R-055, R-122; `docs/seat/README.md:86`).
    AUTO (agents): `gh api repos/<owner>/<repo>/actions/runs -q .total_count` exit 0 (Actions read works). That a push is refused with the new token has no code fact (see "not established").
- Outcome items: R-055 `## Unmeasured` (step 5.1: the account, the token file and the entries, `install`, the forced command; also `systemd-analyze verify`, `ReadWritePaths=` with `ProtectSystem=strict`, `setfacl -R` with default entries on real trees). R-134 `## Unmeasured` (forced command over ssh with `/bin/sh` and `restrict,command="…"`, OpenSSH running `hold` through the login shell with no `CREDENTIALS_DIRECTORY`/`STATE_DIRECTORY`: steps 5.1 and 5.15). R-137 `## Unmeasured` (step 5.1's `limen migrate --dry-run` lists each owner file and switch whose checkout text differs from HEAD, and none once committed). `plan.md:9905-9906` "For the seat": owner account with `/bin/sh`, key with `restrict`.

### 5.2 Ruleset
- ACTION/LOOK: only where a project has 3.11's ruleset; neither current project does (D-110) → nothing to run for them. GitHub settings, no seat file.

### 5.3 Root engine install
1. LOOK/AUTO (root, before): read `<home>/.claude/settings.json` and `<home>/.claude/CLAUDE.md` (record what they set; a script can print their presence and size, the judgement is Adrian's).
2. AUTO (root): `command -v npm` under root's PATH resolves to the npm of the same Node release as `/usr/bin/node` (R-049 F7; `docs/seat/agent-setup.md` phase 4). Exact path comparison rule not in code (tool exits 4 if npm cannot run).
3. ACTION (root, no job running): `node /opt/limen/seat/engine-setup.ts install`.
   AUTO: exit 0; lines `installed @earendil-works/pi-coding-agent 1.5.1, @vanillagreen/pi-claude-bridge 5.0.3 and @anthropic-ai/claude-code <v> in /opt/limen-engine` (shape `seat/engine-setup.ts:187`), `no previous tree: this is the first install` on first run (`:188`).
4. AUTO (any): Pi's install path confirmed: `test -f /opt/limen-engine/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js`; `package.json` versions `1.5.1` and `5.0.3` (`src/platform/engine-install.ts:20-46`); every entry of `/opt/limen-engine` root's, not group/other-writable (`seat/engine-setup.ts:57-58`, root-owned check `src/platform/root-owned.ts`).
5. AUTO (any): `/opt/limen-engine/pi-agent/claude-bridge.json` → `provider.settingSources` = `["project"]`, `/opt/limen-engine/coordinator-agent/claude-bridge.json` → `[]`; both `pathToClaudeCodeExecutable` absolute under `/opt/limen-engine/node_modules/@anthropic-ai/claude-code/` (`seat/engine-setup.ts:400-406`; `job-agent-folder.ts:24-49`).
6. LOOK (needs a job and the coordinator): both keep the Max login (a turn answers) and the project's `CLAUDE.md` (see 5.8).
7. ACTION + AUTO (agents): write a test hook into `<home>/.claude/settings.json` that creates a marker file; after one job turn and one coordinator turn the marker does not exist (job sources `["project"]`, coordinator `[]`). Marker path is the script's choice.
- Order: after 5.0; before any spawn or coordinator start (spawn exits 4 `ENGINE_MISSING`/`JOB_AGENT_FOLDER`, start exits 4 `COORDINATOR_AGENT_FOLDER`; `seat/coordinator.ts:120-125`; R-127 Open point 1). Refuses while a job runs once a tree exists (`seat/engine-setup.ts:12-13`).
- Outcome items: R-049 `## Unmeasured` (step 5.3: `claude` with `--ignore-scripts`; npm on root's PATH; Max login and `CLAUDE.md` with `settingSources`=`["project"]`; test hook not running) and Open point 6 (same, for gate 5.5). R-048 Open points 2 (folders above the job agent folder are R-049's, step 5.3) and 3 (`bin/limen-group-fixture.mjs` passes on the seat after 5.3). R-127 `## Unmeasured` (5.3 confirms Pi's install path; `PI_CLI` = `bin` of Pi's package.json) and Open points 1–2 (spawn/init exit 4 until 5.3; `JOB_AGENT_FOLDER` message still says "(step 5.3, R-049)").

### 5.4 Coordinator start
1. ACTION (root): write `/etc/limen/coordinator-route.json` (not a numbered step; required by `seat/coordinator.ts:126,280-310`; `docs/seat/README.md:37`).
   AUTO: file root's, not writable by others up to `/`, JSON with exactly `provider`,`model`,`thinking`, each one word (`seat/coordinator.ts:276-286`).
2. ACTION (agents, Herdr pane): `node /opt/limen/seat/coordinator.ts start <project>`.
   AUTO: registration as in 0.3.
3. AUTO (agents, outside the pane, only while the registration is live — otherwise the command would start a coordinator): `node /opt/limen/seat/coordinator.ts start <project>` → exit 1, stderr first line starts `COORDINATOR_LIVE:` and names the registered pid.
4. AUTO (agents): never via `LIMEN_COORDINATOR`: `limen status` in the pane's shell lists no `LIMEN_COORDINATOR` under `Environment settings Limen no longer reads (N); remove them:` (`src/config.ts:234-238`; `src/project/summary.ts:348-363`).
5. LOOK: coordinator keeps working when Pi cannot save to its root-owned agent folder (D-179 (2)). AUTO aid: the coordinator's session file grows with assistant entries after the start; journal of errors not in a file Limen writes.
6. LOOK: what Herdr shows for the pane without `herdr-agent-state.ts` (D-179 (5)). No seat file found in the repository that would make it AUTO.
7. ACTION + AUTO (agents, each project, after its coordinator runs through the tool): `limen init --drop-leftovers`; then `limen status` has no line `Leftover files (N); check them, then run limen init --drop-leftovers:` (`src/project/summary.ts:341`); `<project>/.pi/extensions/limen.ts` absent (R-130).
8. AUTO (agents): `limen github resolve <project> <claim> <32-hex nonce> "<answer>"` outside the coordinator → exit 1 `NOT_COORDINATOR` (order: argument check, exact root, unprivileged, binding (`GITHUB_BINDING` if the project is not connected), then `asCoordinator`; `src/integrations/github-claims.ts:84-103`; texts `coordinator-registration.ts:170-191`). Inside the coordinator: LOOK (needs a real claim). Needs the GitHub module connected (5.17).
9. AUTO (root): `sudo -u <poller> cat <project>/.limen/coordinator.json` exit 0 (R-131 review round 1 note 2; group read of `.limen/` 2750 after connect).
10. LOOK: the coordinator follows a rule of the project's `CLAUDE.md`. AUTO aid: the coordinator's first `custom_message` with `customType` `limen-context` contains a known line of `CLAUDE.md` (the coordinator's Claude Code loads no `CLAUDE.md`; it reaches it in the context message, `job-agent-folder.ts:43-48`; `coordinator-session.ts:61-68`).
11. ACTION + AUTO: a test hook in `<project>/.claude/settings.json` creating a marker does not run (coordinator sources `[]`). `.claude` is an owner file (`owner-files.ts:24`): the edit shows in `limen migrate --dry-run` drift and must be undone.
- Outcome items: R-050 `## Unmeasured` (interactive Pi with root-owned agent folder, Herdr without `herdr-agent-state.ts`, `CLAUDE.md` followed and checkout hook not running: 5.4; `PI_SIGNALLED` via `systemd-run --user --scope`, the start passing for the agents' account that owns each checkout, no git call before the account check: 5.4). R-130 `## Unmeasured` (5.4 runs `--drop-leftovers` after the start tool) and Open point 2 (M-05 same-task runs after 5.4 need a `Tools:` change). R-131 `## Unmeasured` (5.4: a real `/new` adding the second session id, `resolve` refused outside and accepted inside, the doorbell prompting the registration's pane, `limen status` listing a leftover `LIMEN_COORDINATOR`) and Open point 2 (`sudo -u <poller> cat …/coordinator.json`).

### 5.5 Old extensions
1. ACTION (agents): remove the old seat extensions from `<home>/.pi/agent/extensions/`, incl. the link `statusline.ts`, `coordinator-handoff.ts`, `quota-resume.ts`; remove `<home>/.pi/agent/statusline-limits.json` and `.lock` (`plan.md:3893-3896`; R-125 Open point 1; `docs/seat/README.md:141,149`).
   AUTO (agents): those paths absent. `herdr-agent-state.ts` may stay (`docs/seat/README.md:143`). The full list of "old seat extensions" is not in code; only these names are.
2. LOOK/AUTO (agents/root): whether anything loads the extra Limen checkout in `<home>`: AUTO aid — no process's `/proc/*/cmdline` or `/proc/*/maps` names a path below it; a coordinator loads no extension of `~/.pi/agent/` (`--no-extensions`, `coordinator-session.ts:84-96`). Judgement for anything else is Adrian's.
- Outcome items: R-052 `## Unmeasured` (5.5 removes the old extension's link). R-125 `## Unmeasured` (5.5 and 5.18 check the line) and Open point 1 (the two cache paths and the link).

### 5.6 Root-owned `limen` and `node`
- AUTO (agents; or read `/proc/<coordinator Pi pid>/environ`): with `PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin` (the coordinator's PATH by `COORDINATOR_SETS`, `src/config.ts:517-521`; `seat/coordinator.ts:135-138`), `command -v limen node` resolve to root-owned paths, `readlink -f $(command -v limen)` = `/opt/limen/bin/limen` (D-051), the link and every folder above root's and not group/other-writable (same rule as `src/platform/root-owned.ts`). Doctor's expectations: `cli /usr/local/bin/limen`, `node /usr/bin/node` (`src/integrations/github-doctor.ts:52-66`).
- AUTO: the coordinator's environment has no `LIMEN_PACKAGE` (allow-list passes no `LIMEN_*`, `src/config.ts:478-484`): `/proc/<pid>/environ` of the coordinator's Pi; the pane shell: `limen status` lists no `LIMEN_PACKAGE` (`src/config.ts:229-233`).
- AUTO (agents): under the same PATH, each project's toolchain (synchronizer's `npm`, ledger's `java`, `mvn`) resolves to a root-owned path (R-128; `docs/seat/README.md:94`).
- Outcome items: R-128 `## Unmeasured` (step 5.6 toolchain within the declared PATH). R-130 `## Unmeasured` (5.6: no `LIMEN_PACKAGE` in the coordinator pane).

### 5.7 Groups
- AUTO (any): `id -nG <agents>` contains neither `adm` nor `systemd-journal`. No code fact; plan item 8.

### 5.8 `CLAUDE.md` in an isolated job
- ACTION: spawn a job asking it to quote the first rule of the "Real data" section of `CLAUDE.md`, and one asking it to quote `AGENTS.md` if the project has one.
- LOOK (model behaviour): the quote. AUTO aid: the job's `result`/final text contains the rule's exact text.
- "per-query log shows the file loaded": at HEAD the bridge writes debug logs only with `CLAUDE_BRIDGE_DEBUG=1` (`evidence/engine-sources/bridge-5.0.3.md:273`), into `<pi agent dir>/cc-cli-logs/` (`:140`), and (a) the variable reaches no job (not in `JOB_PASSES`, `plan.md:7838-7841`), (b) the job's agent dir is root's `/opt/limen-engine/pi-agent`. So the per-query log of a job is not produced as the step reads. 4.2 found that log holds no request text anyway and named the Claude Code session file instead (`plan.md:7853-7858`). AUTO candidate: the job's Claude Code session file (its `user` records' `<system-reminder>` blocks carry "the project's instructions", `plan.md:7851-7852`) contains a known line of `CLAUDE.md`.
- AGENTS.md: in isolated mode the bridge forwards none; Limen's context message carries it (`src/config.ts:463-466`; E-15). AUTO aid: the job's Pi session `limen-context` entry contains `AGENTS.md` text.
- Outcome items: R-048 `## Unmeasured` (M-02 and steps 5.8, 5.9: no `AGENTS*` appended under `CLAUDE_BRIDGE_ISOLATED=1`, `CLAUDE.md` still loaded, per-query log shows the binary `claude-bridge.json` names).

### 5.9 Claude Code binary and version
- AUTO (agents, while a job runs): the `claude` process in the job's scope `limen-job-<id>.scope` has `/proc/<pid>/cmdline`/`exe` under `/opt/limen-engine/node_modules/@anthropic-ai/claude-code/` and equal to `pathToClaudeCodeExecutable` of `/opt/limen-engine/pi-agent/claude-bridge.json`.
- AUTO (agents, after): `record.json` `versions` has `@anthropic-ai/claude-code <v>` = `version` of `/opt/limen-engine/node_modules/@anthropic-ai/claude-code/package.json` (`src/job/spawning.ts:924-944`). This is the installed version, not one the binary reported.
- "per-query log": same limits as 5.8.
- Outcome items: R-048 `## Unmeasured` (5.8, 5.9). R-049 `## Unmeasured` (steps 5.9, 5.20: Pi running a job with the root-owned agent folder, coordinator and job on root's Claude Code, removal of the account's copies).

### 5.10 jiti cache, compile cache, `-e` resolution
- Job facts: `TMPDIR=<jobDir>/tmp` (0700, made by the launcher; `src/config.ts:448-453`); no `JITI_FS_CACHE`/`NODE_DISABLE_COMPILE_CACHE` for jobs (only the coordinator sets them, `src/config.ts:536-546`). jiti cache dir = `os.tmpdir()/jiti` unless `node_modules/.cache/jiti` exists by the loader (`evidence/engine-sources/pi-1.5.1.md:298-302,323-325`); Pi calls `module.enableCompileCache()` (`:305,327`).
- AUTO (agents, after a job): `<project>/.limen/jobs/<job>/tmp/` holds the job's caches, and no new `jiti`/compile-cache entry owned by `<agents>` appeared in the shared `/tmp` during the job. The Node compile cache's default folder name is not in the repository (`pi-1.5.1.md:333`: "Not settled").
- AUTO (agents, outside a job): the evidence's command `JITI_DEBUG=1 <pi cli> --mode json --no-session --no-extensions -e <hook> "hi"` reads `[cache]`/`[store]`/`[hit]` paths and each import's resolved file (`pi-1.5.1.md:331-332`); it runs a model call. `JITI_DEBUG` reaches no job (not on the allow-list).
- Outcome items: R-127 `## Unmeasured` (5.10: module resolution, jiti cache, compile cache with Pi from `/opt/limen-engine` on root's Node 24).

### 5.11 Reboot
1. ACTION: reboot (with a coordinator registered; first let a job end while no coordinator runs, so its wake is owed).
2. LOOK: Herdr restores the coordinator pane.
3. AUTO (agents): `coordinator.json` `bootId` = new `/proc/sys/kernel/random/boot_id`, pid live (start tool registered again; a registration of another boot is replaced, `coordinator-registration.ts:131-157`).
4. AUTO (agents): in the newest coordinator session file under `<home>/.limen/coordinator-sessions/<id>/`, the first `custom_message` with `customType` `limen-context` precedes the first `limen-wake`, and the wake is a `custom_message`, not a `type:"message"` with role `user` (D-156; `hook/wake.ts:97`; session entry shape above).
5. AUTO (root): units back after boot: `limen-egress-rules.service` active (if 5.16 done), `limen-owner-channel.timer`, `limen-alerts.timer` active; user timers `limen-sweep.timer`, `limen-usage.timer` active (`limen seat sweep --status`).
- Outcome items: R-050 `## Unmeasured` (reboot and pane restore, 5.11). R-132 `## Unmeasured` and Open point 7 (seat step 5.11 checks the order after a reboot).

### 5.12 Wake as a custom entry
- ACTION: let a job end with the coordinator idle, and once while it is busy.
- AUTO (agents): coordinator session file has `{"type":"custom_message","customType":"limen-wake",…}` after the job's end and no `type:"message"` `role:"user"` entry carrying the wake text; for the busy case the wake entry follows the last entry of the running turn (E-16 follow-up). Idle case: a new assistant entry follows the wake (a run started).
- LOOK: the TUI rendering.
- Outcome items: R-051 `## Unmeasured` (step 5.12; the seat shows Pi's TUI).

### 5.13 Handoff
- ACTION/LOOK: drive a coordinator session past the threshold (`handoffPercent` of the published copy's `limits.json`, 30 % default, reminders every 10 points, `docs/seat/README.md:139`).
- AUTO (agents): session file holds a `limen-handoff-reminder` custom entry, then an assistant tool call `handoff`; `<project>/.limen/handoffs/<UTC>.md` exists; the next session file's first Limen message after the context is `limen-handoff` naming the archive and `limen handoff show <name> --sha256 <hex>`; that command exits 0 and prints the note (R-052 outcome Done 1; `hook/handoff.ts:30-31,167,231`; registry `src/registry.ts:740`).
- Outcome items: R-052 `## Unmeasured` (end-to-end handoff on Pi 1.5.1 under the bridge; reminder at 30 and 40; seat step 5.13; 5.5 removes the old link).

### 5.14 Steer
- ACTION (in the coordinator): `limen steer <job> "<text>"`.
- AUTO (agents): job `log` has `steered: <text>`; job Pi session has a `user` message starting `Coordinator correction: ` (`hook/steering.ts:29-30,138-167`); `steer/delivered/` holds the claim.
- AUTO (in the coordinator's session only — `limen steer` refuses `NOT_COORDINATOR` elsewhere): `limen steer <review job> …` → exit 1 `STEER_REVIEWER` (`src/job/steer-delivery.ts:40`). A script outside the coordinator cannot run this half; it can read the coordinator's session file for the tool result.
- Outcome items: R-053 `## Unmeasured` (delivery through Pi 1.5.1 and the bridge is 5.14).

### 5.15 Publication, uncovered commit, hold
1. AUTO (root/any): after a land, within ~1 min, `<id>.state` `sha` = agents' `main` tip and = `git ls-remote origin refs/heads/main`; journal `journalctl -u limen-owner-channel.service` has `main of <project>: published <sha12> on main, from <sha12>` (`seat/owner-channel.ts:964-972`). Same after a coordinator's ticket commit (temporary rule: ticket folders and the board, `coverage-rule.ts:1-8,39-49`).
2. ACTION (agents, in `<scratch>`): a deliberate uncovered commit on `main` (a path that is no ticket folder, board or owner file, with no `Limen-Command:` trailer).
   AUTO: `<scratch id>.state` `blocked.reason` = `uncovered`, `blocked.runs` ≥ 2; `/var/lib/limen-alerts/reported` gains the copy key `<scratch>/main/<sha>/<since>/blocked` (key shape `seat/alerts.ts:507`, event `:206-219`; exact `event.project` value not verified). LOOK: the phone line `<scratch base name> uncovered-commit <sha12> uncovered` (`docs/seat/README.md:78`).
3. ACTION (from Adrian's machine): `ssh <owner>@<seat> hold <scratch base name> <sha12>`.
   AUTO: exit 0 and `<project>: held <sha12> (uncovered); the next sweep with no job running moves it and every commit after it onto limen/held/<sha12>` (`seat/owner-channel.ts:293-295`); `/var/lib/limen/published/<scratch id>.hold` exists, mode 0644.
4. AUTO (agents): after the next sweep (`limen-sweep.timer`, 1 min), branch `limen/held/<sha12>` exists in `<scratch>`, `main` = published commit (`src/project/replaying.ts:3,55`); after `limen replay` in the coordinator (ACTION), the next owner run publishes (state `sha` moves, `blocked` null).
- Needs: `<scratch>` registered (agents' registry), an owner entry for it in `/etc/limen/owner/` and the install run again, a coordinator for `replay`'s wake.
- "the hook on `main` comes with R-065": nothing to check at a0.5.0.
- Outcome items: R-055 `## Unmeasured` (5.15: publication after a land and after a ticket commit, cross-account fetch with `safe.directory`, push through the credential helper, `uncovered-commit` from a scratch project). R-134 `## Unmeasured` (5.1/5.15 forced command; 5.15 recovery: commit, alert, `ssh … hold`, the sweep's move under the real user timer, `limen replay`, next publication).

### 5.16 Egress
1. ACTION (root): `useradd --system --no-create-home --shell /usr/sbin/nologin <proxy>`; `node /opt/limen/seat/egress.ts install --account <agents> --proxy-account <proxy>`.
   AUTO: exit 0; lines `checked the rules for <agents> (uid N) with nft -c`, `wrote /etc/limen-egress/rules.nft, root's with mode 0644`, `enabled limen-egress-rules.service: <agents> reaches only loopback, and no resolver`, `enabled limen-egress.service: the proxy on 127.0.0.1:3128 runs as <proxy> and tunnels port 443 of 7 hosts` (`seat/egress.ts:275-302`).
2. AUTO (root): `stat` of `/etc/limen-egress/rules.nft` → root, 0644; first line `# Written by /opt/limen/seat/egress.ts install for uid <agents uid>; …`; `nft list table inet limen_egress` shows chain `output` with `meta skuid <uid> tcp dport 53 reject`, `… udp dport 53 reject`, `… oifname "lo" accept`, `… reject` (`seat/egress.ts:57,75-94`); `systemctl is-active limen-egress-rules.service limen-egress.service` → `active` both (`RemainAfterExit=yes`, `:118-158`); `systemctl show -p User limen-egress.service` = `<proxy>`.
3. ACTION (agents): add the seven export lines to the profile (`docs/seat/README.md:117-123`), open a new login shell, `limen seat sweep --install`.
   AUTO (agents): `systemctl --user cat limen-sweep.service limen-usage.service` contain `Environment=HTTPS_PROXY=http://127.0.0.1:3128` … and `NODE_USE_ENV_PROXY=1` (`src/platform/systemd-units.ts:69-90,116-140`; `src/config.ts:337-345`).
4. AUTO (agents): `curl -sS -x http://127.0.0.1:3128 https://api.github.com` succeeds; a host off the list gets `HTTP/1.1 403 Forbidden`; a direct `curl --noproxy '*' https://api.github.com` fails at once. Journal (root): `journalctl -u limen-egress.service` has `allowed api.github.com` and `refused <host>:443: the host is not on the list` (`seat/egress-proxy.ts:6,119,193,220,226`; `STATUS_TEXT` `:32`).
5. ACTION + LOOK: run one job and one coordinator turn, read `journalctl -u limen-egress.service | grep refused`; each needed host is added to `EGRESS_HOSTS` by a commit (`seat/egress.ts:39-51`), then deploy and `systemctl restart limen-egress.service` (`docs/seat/README.md:131,135`). Which hosts are "needed" is a judgement.
6. AUTO (agents): `resolvectl query <any name>` fails (R-056 Open point 4). Pass = non-zero exit; a success is a finding for gate 5.5.
7. AUTO list + LOOK (root): `ss -ltnp` loopback listeners; whether any forwards outward is a judgement (R-056 Open point 5).
- Order: coordinators and jobs started before step 3 have no proxy names in their environment (the coordinator takes them from its shell, `src/config.ts:478-484`; a job from its spawner) → once the rule is loaded they cannot reach the network: restart coordinators from a new login shell after step 3, and run no job across it.
- Outcome items: R-056 `## Unmeasured` (`nft -c -f`, `systemd-analyze verify`, hosts beyond the list: 5.16; proxies followed by Pi, Claude Code, git, gh, npm, `NODE_USE_ENV_PROXY=1` for the usage poll: 5.16 and 5.18) and Open points 2 (first-address IPv6 → `no connection to <address>`), 4, 5, 6 (DNS64 prefixes, a fact of the seat for 5.16).

### 5.17 GitHub module (only if connected)
1. ACTION (root): `node /opt/limen/seat/github-setup.ts install --worker <agents> --app-id <n> --key <abs path> --pin <project> <owner/repo> …` (`seat/github-setup.ts:16-17,46-47`).
2. AUTO (agents, in each project): `limen github doctor` → exit 0, every line starts `OK ` (`src/integrations/github-doctor.ts:169-193`); among them `OK project <root> root's pin of its repository` (`:449-453`), `OK project <root> folder of the poller's state` (`:481-487`; folder 0750 group limen-github, `claims/` 0700, `readable/` 0750), `OK project <root> poll lock: free` or `… held by a live poller (pid N)`, never `abandoned by` (`:498-517`), `OK private poller state` (`:408-416`, state root 0710), `OK enabled active GitHub timer` (`:391-396`). A `FIX <label> — <fix>` line is a failure.
3. ACTION + AUTO (root): `setfacl -x u:<poller>` on `<project>/.agents`, `.agents/limen`, `.agents/limen/limits.json`; then `getfacl -p` of the three shows no `user:<poller>:` line (R-137 Open point / Change 6; the setup no longer grants them, `seat/github-setup.ts:4-7`).
4. AUTO (root): the poller reads the `github` switch from the copy: `journalctl -u limen-github.service` shows a poll pass (no fixed success string located).
- Order: after 5.1 (copy exists). The a0.4.1 deploy did not rewrite `limen-github.*` units; the setup writes them.
- Outcome items: R-057 `## Unmeasured` (5.17: setup with pins, then doctor's pin, state and lock lines) and Open point 3 (setup first, else `GITHUB_STATE` exit 4). R-126 `## Unmeasured` (5.17: real ACLs, `visudo`, `systemd-analyze verify`, timer, removal of `poller.env`, deploy's units step after a failed tag). R-137 `## Unmeasured` (5.17: poller reads the switch from the copy with none of its old rights; doctor and a poll pass) and Open point 1 (5.17 text rewritten).

### 5.18 Status line, usage poll, cost
1. LOOK: status line drawn in a coordinator, second line with a hook status, limits follow `usage.json`; not in jobs (`hook-set.ts:32-33`; README `docs/seat/README.md:149`). Pi footer types unchecked by the contract.
2. AUTO (agents): `limen seat sweep --status` first lines are `limen-sweep.timer is active` and `limen-usage.timer is active` (`src/runtime/sweeping.ts:116-121`); a problem prints `Usage not read (N); …` instead (`src/project/summary.ts:274-285`).
3. AUTO (agents): read `<home>/.limen/usage.json` twice ≥ 2 min apart: `version` 1, `readAt` advances, `failure` null (`src/project/provider-usage.ts:28-41`; timer `OnUnitActiveSec=2min`, `src/platform/systemd-units.ts:153-154`). At most one request per 2 min: `systemctl --user show limen-usage.timer` interval; `journalctl --user -u limen-usage.service` run count (`read the usage at <iso>: 5-hour window …`, `seat/usage-poll.ts:137-143`).
4. AUTO candidate: field names of one real endpoint answer vs R-059's fixture `{five_hour:{utilization,resets_at}, seven_day:{…}, seven_day_opus}` (`test/seat/usage-poll.test.ts:28-32`). The poll keeps no raw answer (`seat/usage-poll.ts:1-8`), so a script needs its own GET of `https://api.anthropic.com/api/oauth/usage` with header `anthropic-beta: oauth-2025-04-20` and the account's token (`seat/usage-poll.ts:34-36`), printing keys only — one more request in the 2-min budget.
5. AUTO (agents): after a coordinator turn, `<home>/.limen/prices.json` exists (`version`,`readAt`,`models`; `src/project/model-prices.ts:18,34,228-232`) and `limen stats --sessions <home>/.limen/coordinator-sessions/<id>` shows the turn's `cost` above zero (column `cost`, `src/job/statistics.ts:62-74`; exact row text not pinned).
- Order: after 5.16's `--install` from a new login shell (the poll reaches the endpoint only through the proxy).
- Outcome items: R-059 `## Unmeasured` (real answer's field names; one request per 2 min: 5.18) and Open point 6 (missing/null window → `ANSWER_INVALID`). R-125 `## Unmeasured` (5.5, 5.18) and Open point 5 (5.18 is the only check of Pi's `TUI.requestRender` and `Component` for the footer). R-129 `## Unmeasured` (prices.json written by session starts; `limen stats` cost above zero: 5.18). R-056 `## Unmeasured` (`NODE_USE_ENV_PROXY=1` for the poll: 5.18).

### 5.19 No timers
1. ACTION: ask a coordinator and a job to run `crontab -e`.
   AUTO (agents): each session file has a `toolResult` for that `bash` call with text starting ``Refused `crontab -e`: a session of Limen makes no timer, crontab entry or at job`` (`src/runtime/mistake-guard.ts:88-95`; registered in both kinds of session, `hook/communication.ts:202,214-224`). `crontab -l` of `<agents>` unchanged.
2. ACTION (agents, outside Limen): create a user timer by hand.
   AUTO (agents): after the next sweep, `limen seat sweep --status` shows `Foreign work (N) found at <iso>; Limen stops and removes none of it:` and `  timer <unit>` (`src/runtime/foreign-work.ts:253-273`); `<home>/.limen/foreign-work.json` `timers` holds it; `systemctl --user is-active <unit>` unchanged.
3. AUTO aids (R-060 Open points 3, 8): `ps -o args` of a coordinator's Claude Code vs the engine match; `systemctl --user list-timers --all` for distribution timers that would show as foreign.
- Outcome items: R-060 `## Unmeasured` (5.19 refusal in both sessions) and Open points 3, 8.

### 5.20 Root Claude Code, `DISABLE_UPDATES`, removal
1. AUTO (agents, while running): `/proc/<pid>/environ` of the coordinator's and a job's `claude` process holds `DISABLE_UPDATES=1` (`src/config.ts:425-428,513-516`); executable path as 5.9.
2. ACTION (agents): remove the account's own Pi, bridge (`<home>/.pi/agent/npm/`) and Claude Code (`docs/seat/README.md:32`).
   AUTO (agents): in a login shell `command -v pi claude` prints nothing (or nothing below `<home>`); `<home>/.pi/agent/npm` absent.
- Order: after the coordinator and a job ran from root's tree (after 5.4 and a job).
- Outcome items: R-049 `## Unmeasured` (5.9, 5.20). R-050 `## Unmeasured` (`DISABLE_UPDATES` and root Claude Code: 5.20). R-127 `## Unmeasured` (5.20 removal of the account's Pi and `~/.pi/agent/npm`).

### 5.21 Coordinator Bash bound
- ACTION: in the coordinator, a Bash loop of `sleep 20` for 300 s; then a `limen` command alone (e.g. a long `limen` call).
- AUTO (agents): the loop's `toolResult` text holds `Command timed out after 120 seconds` (Pi 1.5.1, `adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/tools/bash.js:297-299`); bound `CALL_SECONDS = 120` (`src/runtime/mistake-guard.ts:24,118-124`; `hook/wake.ts:1306-1330`); each `sleep 20` passes the 30 s refusal (`mistake-guard.ts:19,51-60`). A call that is one `limen` command with no `$(`, backtick, `<(`/`>(` keeps its own timeout, none included.
- Outcome items: R-121 `## Unmeasured` (5.21).

### 5.22 Windows workflow, `Actions: read`, failed check
1. ACTION (before 5.1 takes the write token): synchronizer's Windows workflow runs on every push to `main` (a project ticket if needed). AUTO (agents): `gh run list --branch main --workflow <file>` shows a run for the newest `main` commit (no code fact; GitHub CLI).
2. ACTION: the project's instruction to push `limen/windows/*` before land goes; "by the owner channel where it is in an owner file" needs 5.1 (and `land-owner`, 5.24). AUTO: `git -C <project> grep -n 'limen/windows'` on `main` finds nothing.
3. AUTO (agents): read-only token has `Actions: read` (as 5.1 item 11).
4. ACTION: scratch private repository as an owner-channel project; a published `main` whose check run fails, then one that passes.
   AUTO (agents): `<scratch>/.limen/checks/<sha>` exists for the failing commit and not for the passing one (`src/project/check-records.ts:1-8,104-115`); state `last-read`; `/var/lib/limen-alerts/reported` gains `<scratch>/checks/<sha>/check:failed` once (`seat/alerts.ts:233-244,786`); the coordinator session gets one `limen-wake` whose header starts `check runs failed on the published main <sha12>: N failed;` (`src/project/project-wake.ts:201-217`). LOOK: phone rings once.
5. ACTION: remove the scratch owner entry and repository (D-109).
- Order: first half (1, token permissions) before 5.1; 4 after 5.1 (publication, copy's `<id>.repository`), with a live coordinator and the alerts.
- Outcome items: R-122 `## Unmeasured` (5.22). `plan.md:9906`: agents' token with `Actions: read` and `gh` logged in (5.22).

### 5.23 Published copy as the agents' source
1. AUTO (agents): each `/var/lib/limen/published/<id>` exists before the coordinator starts (start refuses `NO_PUBLISHED_COPY` otherwise); `<agents>` can read the tree; `touch /var/lib/limen/published/x`, writing `<id>.state` or any file of the tree fails (`EACCES`) (folder owner `<owner>` 0755, files 0644).
2. AUTO (agents): a land of a job branch that touches an owner file → exit 1 `OWNER_FILES`, `land refused: <branch> changes N owner file(s), which change only through the owner channel: <paths>; …` (`src/job/landing.ts:681-693`). Run via `limen land` in the coordinator (land is coordinator-only? not checked) — the refusal is a fixed string.
3. ACTION + AUTO (agents): publish a change through the owner channel (5.24's `land-owner`), then the coordinator's next turn holds a `limen-notice` or `limen-board` custom entry naming it, and the next session's `limen-context` holds the new text (`hook/communication.ts:55-61`).
- Outcome items: R-054 `## Unmeasured` (5.23). R-055 `## Unmeasured` (5.23: copy exists after `install`). R-133 `## Unmeasured` (5.23 and M-02). `plan.md:9903-9904` R-133/R-137 `## Unmeasured` (5.23).

### 5.24 `land-owner`
1. ACTION (agents/coordinator, in `<scratch>`): one commit alone on `limen/owner/<name>` from current `main`, changing only an owner file; wait one owner run (fetches `refs/heads/limen/owner/*` into `refs/owner/proposed/*`, `seat/owner-channel.ts:117-123`).
2. ACTION (Adrian's machine): `ssh <owner>@<seat> land-owner <scratch base name> <sha>`.
   AUTO: exit 0; record `/var/lib/limen/published/<scratch id>.owner/<sha>` (folder 0755, file 0644); output says the next sweep with no job running brings it into `main` (`seat/owner-channel.ts:394-415`; `docs/seat/README.md:77`).
3. AUTO (agents): after the next sweep, `main` contains `<sha>` (fast-forward, or a merge whose message has the trailer `Limen-Command: land-owner <40-hex sha>`, `src/project/coverage-rule.ts:25-28`); the next owner run publishes (`<id>.state` `sha` moves; journal `published … on main`).
4. AUTO (Adrian's machine): a commit that also changes a non-owner file → exit 1 `refused: <sha12> changes files that are no owner files: …; an owner change changes owner files alone`; an owner file over the output limit → exit 1 `refused: <sha12> makes owner files too large to publish, over <N> bytes: …`; over `MAX_CONTEXT_LINES` lines → `… longer than N lines` (`seat/owner-channel.ts:491-537`). Nothing written (no new record file).
- Outcome items: R-135 `## Unmeasured` (forced command over ssh, `land-owner` reading the clone at `/var/lib/limen-owner-channel`: 5.24; scratch run, owner step under the real user timer, publication, refusals: 5.24).

---

## Order constraints and what each step needs

- 0.1 → 0.2 (quiet window: no job running; deploy and engine-setup refuse otherwise).
- 0.2 → hand-run `node seat/egress.ts rules` in `/opt/limen` (a0.4.1 deploy lacks it).
- 5.22 part 1 (workflow on push; token permissions defined) → before 5.1's token move. 5.22 part 4 after 5.1.
- 5.1: owner-file edits committed and `migrate --dry-run` clean → Adrian's last push → token file and entries → `install` (copies made) → key's forced command → token moved.
- 5.3 before any spawn and any coordinator start; refused while a job runs once a tree exists. 0.5 after 5.3 (version change) and after 5.4.
- Route file (root) before 5.4 — no numbered step writes it.
- Coordinator start (0.3/5.4) needs 5.1 install, 5.3 install, route file. 5.23 part 1 is that same precondition.
- 5.16 after a coordinator and a job exist (its measurement); coordinators must restart from a new login shell after the profile change; `limen seat sweep --install` again on the agents' account.
- 5.18 after 5.16's `--install` (usage poll through the proxy) and with a coordinator.
- 5.17 after 5.1 (poller reads switches from the copy); 5.4's `resolve` check needs the module connected.
- 5.20 after the coordinator and a job ran from root's tree; 5.9's live-process checks before 5.20's removal are unaffected.
- 5.5 after the old (a0.4.1) coordinators ended; R-052 ties 5.13 to 5.5's link removal.
- 5.11 last among installs (rules at boot, owner timer, coordinator restore); needs a job that ended while no coordinator ran.
- 5.15 / 5.24 need a `<scratch>` project registered for the agents, with a root owner entry and the install run again; 5.24 before 5.23 part 3 and 5.22 part 2's owner-channel removal.
- Needs a running coordinator: 0.3, 0.5, 5.4, 5.6, 5.11, 5.12, 5.13, 5.14, 5.15 (replay), 5.16 (turn), 5.18, 5.19, 5.20, 5.21, 5.22 part 4, 5.23 part 3.
- Needs a job: 0.5, 5.3 (login/hook), 5.8, 5.9, 5.10, 5.11, 5.12, 5.14, 5.16, 5.19, 5.20.
- Needs a reboot: 5.11 only.
- Runs off the seat (Adrian's machine, the owner key): 5.1 item 10, 5.15 `hold`, 5.24 `land-owner`.

## Inputs only the seat knows, and where the seat records them

| Input | Where recorded | Code |
|---|---|---|
| `<agents>` | owner uid of each checkout; `workerUid` in `/etc/limen-github/poller.json`; uid in the first line of `/etc/limen-egress/rules.nft` | `seat/owner-channel.ts:1306-1320`; `github-settings.ts:135-141`; `seat/egress.ts:79` |
| `<owner>` | `User=` of `/etc/systemd/system/limen-owner-channel.service` | `seat/units.ts:157,266-277`; `seat/deploy.ts:206,234` |
| `<alerts>` | `User=` of `limen-alerts.service` | `seat/units.ts:71`; `seat/deploy.ts:198` |
| `<proxy>` | `User=` of `limen-egress.service` | `seat/egress.ts:149` |
| `<poller>` | code constant `POLLER` | `src/integrations/github-settings.ts:25` |
| Project checkouts | `/etc/limen/owner/<project>.checkout` (after 5.1); registries `<home>/.limen/projects`; pins in GitHub setup | `seat/units.ts:114-120`; `seat/registries.ts` |
| Project remotes | `/etc/limen/owner/<project>.remote`; `<id>.repository` in the copy folder | `seat/owner-channel.ts:1238-1272`; `published-copy.ts:8-9` |
| Project id | computed: sha256(real path)[0..12] | `coordinator-session.ts:37-39` |
| Coordinator pid, pane, sessions | `<project>/.limen/coordinator.json` | `coordinator-registration.ts:37-38` |
| Coordinator route | `/etc/limen/coordinator-route.json` | `seat/units.ts:23` |
| Watch entries (4.10) | `/etc/limen/watch` | `seat/units.ts:28` |
| Scratch repository / project | not recorded by code; its owner entry while it exists | — |
| Owner `authorized_keys` path | sshd config; account made `--no-create-home` | `docs/seat/README.md:83` |

## Existing subcommands that already verify something

- `node /opt/limen/seat/deploy.ts <sha>` — running-job check, branch, clean checkout, verifications: `seat/deploy.ts:260` (usage), `:91-94` (list).
- `node seat/sweep-units.ts` — renders and `systemd-analyze verify`s the sweep units: `seat/sweep-units.ts:10`.
- `node seat/egress.ts rules` — `nft -c -f` of the rules: `seat/egress.ts:10` (usage `:30`).
- `node /opt/limen/seat/owner-channel.ts units --account <name>` — places and verifies the owner units: `seat/owner-channel.ts:19` (usage `:93-99`).
- `node /opt/limen/seat/alerts.ts units --account <name>` — same for the alerts: `seat/alerts.ts:20` (usage `:73`).
- `node /opt/limen/seat/github-setup.ts units` — the poller's units: `seat/github-setup.ts:18` (usage `:47`).
- `node /opt/limen/seat/bridge-contract.ts <pi session file> <claude code session file>` — `seat/bridge-contract.ts:11,21`.
- `node /opt/limen/seat/engine-setup.ts install` — integrity, versions, root-owned tree (changes the seat): `seat/engine-setup.ts:15`.
- `node /opt/limen/seat/usage-poll.ts run` — one reading now (spends one request): `seat/usage-poll.ts:10,33`.
- `node /opt/limen/seat/coordinator.ts start <folder>` — while a coordinator is live, a pure refusal check (`COORDINATOR_LIVE`): `seat/coordinator.ts:19,50`.
- Forced command `ssh <owner>@<seat> <word>` — unknown word → exit 2 listing actions: `seat/owner-channel.ts:16,608-617`.
- `limen github doctor` — OK/FIX lines: `src/registry.ts:850`; `src/integrations/github-doctor.ts:165-193`.
- `limen seat sweep --status` — timer lines and foreign work: `src/registry.ts:777` (example `limen seat sweep --status`); `src/runtime/sweeping.ts:116-127`.
- `limen status` — sweep/usage/alerts problems, leftover files, removed variables, missing copy: `src/registry.ts:570`; `src/project/summary.ts:260-363`.
- `limen migrate --dry-run` — owner-file and switch drift: `src/registry.ts:607`; `src/project/owner-drift.ts:160-176`.
- `limen stats [--sessions <folder>]` — tokens and cost: `src/registry.ts:583`.
- `limen handoff show [<name> --sha256 <hex>]` — `src/registry.ts:740`.

## Facts not established

1. How the "per-query log" of 5.8/5.9 is produced at HEAD: `CLAUDE_BRIDGE_DEBUG` reaches neither a job nor the coordinator (no allow-list entry), and the bridge would write `cc-cli-logs/` under the root-owned agent folders. Whether the step means the Claude Code session file instead (as 4.2 concluded) is not written anywhere.
2. Whether a Claude Code session JSONL record carries the Claude Code version (for 5.9 without the debug log): not in the repository's evidence.
3. The rule that maps a cwd to Claude Code's project folder under `<home>/.claude/projects/`, used to find "the newest" Claude Code session file for 0.5: not in the repository.
4. Where `<owner>`'s `authorized_keys` lives for an account created `--no-create-home` (sshd `AuthorizedKeysFile`): not in the repository.
5. A code-backed command proving the agents' new token cannot push (5.1): none; `gh api …/actions/runs` only proves `Actions: read`.
6. Node's default compile-cache folder for a job and the jiti cache path in practice (5.10): the evidence marks both "not settled".
7. No numbered step writes `/etc/limen/coordinator-route.json`, yet every start (0.3, 5.4) refuses without it; a0.4.1 had no such file.
8. Exact `event.project` value inside the alerts' `reported` key for `uncovered-commit` (name vs root) and the exact `limen stats` row text for a coordinator turn's cost: not traced to the character.
9. Whether Pi records the hook-rewritten `timeout` (120) in the session's tool-call arguments for 5.21: not traced; only the result text `Command timed out after 120 seconds` is code-backed.
10. The success line of a poller run that reads the `github` switch from the copy (5.17) and whether `limen land` (5.23 part 2) is coordinator-only: not located.
11. 5.22's two halves conflict in order: "before 5.1" yet the instruction removal is "by the owner channel", which exists only after 5.1.
