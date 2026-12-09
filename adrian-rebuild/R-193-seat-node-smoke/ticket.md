<!-- PL: Ticket R-193 (D-247 (1), A-109): dokumentacja konfiguracji seata opisuje Node roota tak, jak seat go ma
(drzewo `/opt/node-v26.15.0-linux-x64` ze sprawdzonego archiwum i cztery dowiązania), a nie kopie Node 24, a zadanie
próbne fazy 10 i README idzie na tickecie, bo od R-181 `limen spawn --detached "…"` odmawia (`TICKET_ROLE_TASK`).
Przy okazji faza 10 nazywa warunek, którego dziś brakuje: start joba czyta kopię opublikowaną, którą pisze kanał
właściciela. Stan: aktywny, tryb delegated, tylko dokumentacja. -->

# R-193 The seat's setup docs install root's Node as the seat holds it, and the smoke job runs on a ticket

## Problem

A-109 (low, cross-cutting), its Decision: "fix — R-193 (D-247)". Its Direction: "phase 4 installs root's Node the way
the seat holds it, at the version root installed in 7.11 (R-188 Decision (3)), and the smoke job runs on a ticket".
D-247 (1), quoted from `plan.md`: "none of the problems blocks Limen on the seat, so no PATCH a0.7.1: the five that
need a change of the release are stage 8's first tickets, added before it starts, R-192–R-196". R-188's Decisions,
2026-12-08 (3): "gate 5.7 writes step 7.11 with the version, each file checked against the release's
`SHASUMS256.txt`, and after the step the session sets phase 4 to what root installed."

Facts at the commit before this ticket:
1. `docs/seat/agent-setup.md` phase 4 ("Tools and logins") stages Node 24.21.0 from `nodejs.org`, checks its tarball,
   copies the binary to `/usr/bin/node` and `/usr/local/bin/node` and npm into `/usr/local/lib/node_modules/npm` with
   the link `/usr/local/bin/npm`; its checksum sources link `v24.21.0/SHASUMS256.txt`; its worker check expects
   `node -v` to print `v24.21.0`.
2. The seat holds root's Node as a whole release tree with four links (a0.7.0's window, step 7.11, `## State` → the
   entry of `limen-rebuild-98` in `state-log.md`): the tree `/opt/node-v26.15.0-linux-x64`, extracted from
   `node-v26.15.0-linux-x64.tar.xz` after `sha256sum -c` printed `OK`, made root's and writable by no one else, and the
   links `/usr/bin/node` and `/usr/local/bin/node` to its `bin/node`, `/usr/local/bin/npm` to its `bin/npm` and
   `/usr/local/bin/npx` to its `bin/npx`; the 24 tree stays beside it for the rollback. The checksums of
   `v26.15.0/SHASUMS256.txt`, read by the session for the window: `node-v26.15.0-linux-x64.tar.xz`
   `8cca2e7a67e8e7d21ba7929638b18c5ad1c77a3229c1105b687dd1522b7c3fc6`, `node-v26.15.0-linux-arm64.tar.xz`
   `9e5b85bcf94d014fa1790a3215f9d72974ad5832fa9f9b9459fa01d415fd30af` (`plan.md` → `## State` → Next 3).
3. `docs/seat/README.md` → On the box, step 2, says "Node 24"; its step 7 names the first smoke job as `limen spawn
   --detached`.
4. Phase 10 asks the coordinator to run `limen spawn --detached "Print seat-smoke and finish. Change no files."`.
   Since R-181 a worker spawn takes exactly one ticket number and refuses task words with `TICKET_ROLE_TASK`, exit 2
   (`src/job/spawning.ts`; R-181 → `outcome.md` → Open point 1).
5. Every job start reads the project's limits and routes from its published copy, `/var/lib/limen/published/<id>`,
   which the owner channel writes after it publishes `main` (`docs/setup.md` → the owner settings; `docs/seat/README.md`
   → The owner channel, with `owner-channel.ts install --account <account>`). No phase of `docs/seat/agent-setup.md`
   installs the owner channel (`git grep -n "owner-channel.ts" -- docs/seat/agent-setup.md` finds none), so on a seat
   set up by phases 0–9 alone no job starts, smoke job or not.
6. A ticket's worker is started by `limen spawn worker FNNN` after `limen ticket new "<what becomes true>"` and `limen
   ticket commit FNNN`, once the published copy holds the ticket; an unused ticket is closed by `limen ticket drop FNNN
   "<why>"` (`docs/commands.md` → Tickets and the board, Spawn). a0.7.0's window ran its trial jobs this way in
   limen-scratch (`.night/seat-a0.7.0-runbook.md`, step 12).

Rules: T-09 (words replace words), T-19 (the docs' command forms are the real ones), z. 31.

## Change

1. `docs/seat/agent-setup.md` phase 4: root installs Node 26.15.0 as the seat holds it (fact 2): the `case` picks the
   tarball's architecture and its checksum for x64 and arm64 (fact 2's values), the tarball is checked with
   `sha256sum -c` before anything is extracted, extracted to `/opt/node-v26.15.0-linux-$node_arch` with
   `--no-same-owner`, made writable by no one but root, and the four links of fact 2 point into it (`ln -sfnT`); no
   copy into `/usr/local/lib`. Herdr's lines stay as they are. The checksum sources link `v26.15.0/SHASUMS256.txt`.
   The checks: root's `command -v npm` stays `/usr/local/bin/npm`; the worker's `node -v` is `v26.15.0`. The
   `## Upgrade` step that names phase 4's hashes keeps its rule.
2. `docs/seat/agent-setup.md` phase 10: the smoke job runs on a ticket: the coordinator writes one with `limen ticket
   new` (its one criterion's `Check` an exit-0 command that changes nothing, such as `true`), commits it with `limen
   ticket commit`, spawns `limen spawn worker FNNN` once the published copy holds it, says the token, and after the
   check closes the ticket with `limen ticket drop FNNN "seat smoke"`; the label in the text is the ticket form's
   (`<title> · worker r1 · FNNN`). Before it, a short step names fact 5's prerequisite: the owner channel is installed
   by `docs/seat/README.md` → The owner channel, since every job start reads the published copy, with a link, not a
   copy of those steps.
3. `docs/seat/README.md` → On the box: step 2 names root's Node as the tree and links of phase 4 (the version from
   it, no second literal beside phase 4's where a link serves); step 7's smoke job is the ticket form of Change 2, by
   a link to phase 10.

## Out of scope

- A setup phase of its own for the owner channel: Change 2 names the prerequisite and links its steps.
- Node's version in `## System requirements`, `docs/setup.md` and `src/platform/requirements.ts` (≥ 24): unchanged.
- The agents' own Node in `~/.local/node` (D-201): unchanged.

## Acceptance

- AC-1: `git grep -n "node-v26.15.0-linux" -- docs/seat/agent-setup.md` → exit 0.
- AC-2: `git grep -n "8cca2e7a67e8e7d21ba7929638b18c5ad1c77a3229c1105b687dd1522b7c3fc6" -- docs/seat/agent-setup.md` →
  exit 0.
- AC-3: `git grep -n "9e5b85bcf94d014fa1790a3215f9d72974ad5832fa9f9b9459fa01d415fd30af" -- docs/seat/agent-setup.md` →
  exit 0.
- AC-4: `git grep -n -e "v24.21.0" -e "/usr/local/lib/node_modules/npm" -- docs/seat/agent-setup.md` → exit 1.
- AC-5: `git grep -n "spawn --detached" -- docs/seat/agent-setup.md docs/seat/README.md` → exit 1.
- AC-6: `git grep -n "limen spawn worker F" -- docs/seat/agent-setup.md` → exit 0.
- AC-7: `node --test test/references.test.ts` → exit 0.
- AC-8: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-193.gate` → exit 0.
- AC-9: `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-10: `git diff --quiet HEAD -- src hook seat bin templates test` → exit 0.
- AC-11 (judgment): phase 4's block runs as written on a fresh x64 or arm64 Ubuntu box as root (the checksum before
  the extraction, the tree root's, the four links); phase 10's commands are the forms `docs/commands.md` gives, in an
  order a fresh project accepts.

## Migration

None: docs only. The seat already holds the layout of Change 1 (fact 2).

## Risk

- A command form in phase 10 that the CLI refuses would fail a new seat's first job; AC-11 and the reviewer's reading
  of `docs/commands.md` guard it.

## Rollback

`git revert $(git log --format=%H --grep='^R-193:' adrian-rebuild)`.

## Decisions

Settled when the ticket was written (2026-12-09, by day, `limen-rebuild-99`, under D-183; Adrian may overturn any):
1. No `fails-before` run: the ticket changes no mechanism (protocol step 4, "for a change of mechanism").
2. Fact 5 is named in phase 10 by a link rather than a new setup phase: A-109 is about the Node layout and the smoke
   job, and the owner channel's install already has its steps in `docs/seat/README.md`; a full phase is R-081's docs
   rewrite or a ticket of its own if Adrian wants one.

After the first implementer's `DONE` (2026-12-09, `limen-rebuild-99`, under D-183), for a fresh `rebuild-implementer`:
3. Its Open point 2: the coordinator's start in phase 7 already reads the published copy and exits 4 with
   `NO_PUBLISHED_COPY` without it (`docs/setup.md`, the start's steps), so the owner channel's step moves out of phase
   10 and comes before phase 7's start of the coordinator: at the end of phase 6 or as phase 7's first step, whichever
   keeps the phase map true, with its link and its Check (`systemctl is-active limen-owner-channel.timer`); the phase
   map's row says it when its "What" changes. Phase 10 keeps the ticket smoke job and drops the moved step.
4. Its Open point 4: Herdr's checksum line in phase 4 ends in `|| exit 1` too, as Node's does (its deviation 1), so no
   file whose checksum fails is installed.
5. Its Open point 1 (the doorbell's setup and doctor refuse the link and want major 24) and Open point 3 (the
   doorbell's docs that name Node 24 or the copied binary) are R-197's (D-248, A-111), not this ticket's: AC-10 keeps
   the code unchanged. `outcome.md` → Open points names R-197 for both.
