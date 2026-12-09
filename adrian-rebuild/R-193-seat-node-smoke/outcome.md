<!-- PL: Wynik R-193 (szkic po rundzie poprawek, Decyzje 3–5): faza 4 `docs/seat/agent-setup.md` instaluje Node roota
tak, jak seat go ma (drzewo `/opt/node-v26.15.0-linux-$node_arch`, archiwum sprawdzone `sha256sum -c` przed
rozpakowaniem, cztery dowiązania), a linia sumy Herdr też kończy się `|| exit 1`. Krok kanału właściciela, z linkiem i
sprawdzeniem `systemctl is-active limen-owner-channel.timer`, jest pierwszym krokiem fazy 7, przed startem
koordynatora; faza 10 i krok 7 README uruchamiają zadanie próbne na tickecie. Otwarte punkty o kodzie i dokumentacji
drzwiczek GitHub należą do R-197; stan: szkic, bramkę uruchamia sesja główna. -->

# R-193 outcome

## What was done

- Change 1, `docs/seat/agent-setup.md` phase 4:
  - The step's sentence names root's Node 26.15.0 as its whole release tree, `/opt/node-v26.15.0-linux-x64` on x86_64
    or `/opt/node-v26.15.0-linux-arm64` on arm64; each checksum checked before its file is extracted or installed,
    the block exiting when one does not match; the tree root's and writable by no one else; and the four links with
    their targets.
  - The block: the `case` holds the checksums of fact 2 (x64 `8cca2e7a…3fc6`, arm64 `9e5b85bc…30af`); `node_dir` is
    `node-v26.15.0-linux-$node_arch`; the tarball is staged in `/root/install`, checked with
    `sha256sum -c - || exit 1`, extracted into `/opt` with `--no-same-owner`, made `root:root` and `go-w`, and the four
    links are made with `ln -sfnT`: `/usr/bin/node` and `/usr/local/bin/node` to `bin/node`, `/usr/local/bin/npm` to
    `bin/npm`, `/usr/local/bin/npx` to `bin/npx`. No copy into `/usr/local/lib`. Herdr's checksum line ends in
    `|| exit 1` too (Decision 4); its `chown` and `chmod` lose `/root/install/node`, a file the block no longer makes;
    Herdr's other lines are as they were.
  - The checksum sources link `https://nodejs.org/dist/v26.15.0/SHASUMS256.txt`. Root's check (`command -v npm` is
    `/usr/local/bin/npm`) is unchanged; the worker's check reads `node -v` is `v26.15.0`. `## Upgrade` step 3 is
    unchanged.
- Change 2 with Decision 3, `docs/seat/agent-setup.md`:
  - Phase 7's first step, "The owner channel first": the coordinator's start and every job start after it read the
    routes and limits from the published copy `/var/lib/limen/published/<id>`, which the owner channel writes after it
    publishes `main`, and the start exits 4 with `NO_PUBLISHED_COPY` without it (a link to `docs/setup.md` → Start a
    coordinator in a Herdr pane, step 3); no phase above installs it; root installs it by the steps of
    `docs/seat/README.md` → The owner channel, a link (`README.md#the-owner-channel`) with no copy of the steps; the
    HUMAN does each of those steps that pushes `main` or handles a token (rules 1 and 9 of the file). Its Check:
    root$ `systemctl is-active limen-owner-channel.timer` is `active`, **STOP** if not.
  - The phase map's row 7 reads `Owner channel, Herdr coordinator` · `agent and HUMAN` · `root, worker, coordinator
    pane`, and the heading `## 7 · Owner channel and Herdr coordinator`.
  - Phase 10 drops the owner channel's step. The smoke job runs on a ticket, in this order: (1) `limen ticket new "Seat
    smoke: a worker job ends done and changes no file"`; (2) the coordinator replaces the template's comment under
    `## Acceptance` with ``- AC-1 Check: `true` `` and removes `## Scope` and `## Out of scope`, whose template items
    the commit refuses; (3) `limen ticket commit FNNN`; (4) `limen spawn worker FNNN`, which exits 1 with
    `TICKET_NOT_PUBLISHED` until the owner channel's next run (phase 7) publishes the commit, then again. The label is
    the ticket form, `<title> · worker r1 · FNNN`, here `Seat smoke: a worker… · worker r1 · FNNN`.
  - The Check (`limen show <token>` starts with `DONE`, the same coordinator tab) is unchanged; after it the coordinator
    closes the ticket with `limen ticket drop FNNN "seat smoke"`.
- Change 3, `docs/seat/README.md` → On the box: step 2 names root's Node as one release tree in `/opt` with the four
  links, and takes its version, checksums and commands from a link to phase 4 (`agent-setup.md#4--tools-and-logins`),
  with no version literal. Step 7's smoke job is the ticket form, by a link to phase 10
  (`agent-setup.md#10--lid-closed-proof-and-lock-down`).

## Proof

From the repository root, on 2026-12-09, after the last change of the fix round. D-161 (a): the tests of the scope,
tsc, `check.mjs` and Biome; the main session runs the full gate.

- AC-1: `git grep -n "node-v26.15.0-linux" -- docs/seat/agent-setup.md` → exit 0.
- AC-2: `git grep -n "8cca2e7a67e8e7d21ba7929638b18c5ad1c77a3229c1105b687dd1522b7c3fc6" -- docs/seat/agent-setup.md`
  → exit 0.
- AC-3: `git grep -n "9e5b85bcf94d014fa1790a3215f9d72974ad5832fa9f9b9459fa01d415fd30af" -- docs/seat/agent-setup.md`
  → exit 0.
- AC-4: `git grep -n -e "v24.21.0" -e "/usr/local/lib/node_modules/npm" -- docs/seat/agent-setup.md` → exit 1.
- AC-5: `git grep -n "spawn --detached" -- docs/seat/agent-setup.md docs/seat/README.md` → exit 1.
- AC-6: `git grep -n "limen spawn worker F" -- docs/seat/agent-setup.md` → exit 0.
- AC-7: `node --test test/references.test.ts` → exit 0; 4 tests, 4 pass, 0 fail.
- AC-9: `node adrian-rebuild/tools/check.mjs` → exit 0, 0 errors.
- AC-10: `git diff --quiet HEAD -- src hook seat bin templates test` → exit 0.
- Decision 3: `git grep -n "limen-owner-channel.timer" -- docs/seat/agent-setup.md` → exit 0, one line, 202, the first
  step of phase 7 (the heading is line 200; phase 10 starts at line 222).
- Decision 4: `git grep -n "sha256sum -c -" -- docs/seat/agent-setup.md` → lines 124 (Node) and 132 (Herdr) end in
  `|| exit 1`; line 173 is phase 6's Moshi line (Open point 3).
- The scans that read `docs/seat/`: `node --test test/references.test.ts test/structure.test.ts` → exit 0; 88 tests,
  88 pass, 0 fail.
- `npx tsc --noEmit` → exit 0, no output.
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, 44 files, no fixes.
- The links' anchors: `headingAnchors` of `src/spec/ticket-rules.ts` (GitHub's anchor form), by a script in the OS
  temporary folder: `docs/seat/agent-setup.md` holds `4--tools-and-logins`, `7--owner-channel-and-herdr-coordinator`
  and `10--lid-closed-proof-and-lock-down`, `docs/seat/README.md` holds `the-owner-channel`, and `docs/setup.md` holds
  `start-a-coordinator-in-a-herdr-pane` → all five `true`. `git grep -n "7--herdr-coordinator"` → exit 1: no tracked
  file links the old anchor.
- Phase 10's ticket text (first round, unchanged since), checked with `checkTicketText` of `src/spec/ticket-check.ts`
  (the check `limen ticket commit` runs) by a script in the OS temporary folder, on the text `ticket new` writes from
  `templates/spec/features/_template/ticket.md`: as written, 3 errors (`ticket.item-count` of `## Scope` and of
  `## Out of scope`, `ticket.acceptance-untyped` of the comment); after phase 10's edit, 0 errors. `jobLabel` of
  `src/job/label.ts` on that title, worker, round 1 → `Seat smoke: a worker… · worker r1 · F001`.
- A failed checksum line, in bash: `set -euo pipefail; echo "<64 zeros>  /etc/hostname" | sha256sum -c -; echo after`
  prints `FAILED` and exits 1 without `after`; the same line without `set -e` prints `after` and exits 0.
- AC-8, the gate: not run here (D-161 (a)); the main session runs
  `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-193.gate`.

## Fails before

None: the ticket changes no mechanism (`ticket.md` → Decision 1), so no test was written first.

## Deviations from the ticket

1. Both checksum lines of phase 4 end in `|| exit 1`: Node's from the first round, Herdr's by Decision 4. Change 1 asks
   that the tarball be checked "before anything is extracted". Rule 4 of the file runs a `root$` block under
   `set -euo pipefail`, which already stops at a failed check (Proof); the `|| exit 1` stops a block that runs without
   `set -e` too, and shows the stop in the block itself, as the `case`'s own `exit 1` does.
2. Herdr's `chown` and `chmod` lines lose `/root/install/node`, which the new block no longer stages.
3. The owner channel's step is phase 7's first step, not a step before the smoke job in phase 10 (Decision 3), with a
   Check (`systemctl is-active limen-owner-channel.timer` is `active`); its steps stay in `docs/seat/README.md`,
   linked. Phase 7's heading changes with its row in the phase map, to `7 · Owner channel and Herdr coordinator`, so
   the two name the same phase; no file links the old anchor.
4. Phase 10 names the edit between `ticket new` and `ticket commit` (the `## Acceptance` line, the removal of
   `## Scope` and `## Out of scope`) and the `TICKET_NOT_PUBLISHED` retry of the spawn: without the edit
   `ticket commit` refuses (see Proof), and the spawn refuses until the owner channel's next run.

## Unmeasured

- AC-11: phase 4's block on a fresh x64 or arm64 Ubuntu box as root, and phases 7 and 10 on a fresh project:
  `unmeasured` here, as no seat or fresh box is reached from the laptop; no M-NN of `plan.md` → `## Measurement` covers
  it. The checksums are fact 2's values, not read from `nodejs.org` here.

## Open points

1. R-197's (D-248, A-111; `ticket.md` → Decision 5): the GitHub module's code refuses the layout of Change 1 (proven
   by reading the code, not run). `seat/github-setup.ts:182` checks `/usr/bin/node` with `rootOnly` (`:280-292`), which
   `lstat`s the path and returns `is no regular file` for a link, so the setup exits 1 with "refused: root's Node
   /usr/bin/node is no regular file"; `src/integrations/github-doctor.ts:255-259` needs `rootExecutable` (`:91-99`,
   `lstat` and `isFile()`) and a major version of exactly `"24"`, so `limen github doctor` reports a `FIX` for
   "root-owned Node 24 interpreter". With phase 4's tree, phases 12–14 and `## Upgrade` step 1 with the doorbell fail
   as written; the same holds on the seat since step 7.11. AC-10 keeps the code unchanged here.
2. R-197's too (Decision 5): text outside this ticket's scope still names Node 24 or the copied binary:
   `docs/seat/README.md:195` ("root-owned Node 24") and `:197` ("a root-owned Node 24 binary source, not a symlink …"),
   `docs/remote.md:56`, `:96-102` (Node 24.19.0 copied to `/root/install/node`) and `:176`, and github-setup's own
   remedy "install root's Node 24 at /usr/bin/node".
3. Phase 6's Moshi checksum line (`docs/seat/agent-setup.md:173`) has no `|| exit 1`; under rule 4's
   `set -euo pipefail` it stops the block all the same. Outside Decision 4, which names Herdr's line.
4. Closed by the main session after review round 1 (note 2, D-053 (2)): `docs/seat/README.md` → On the box gains
   step 7, the owner channel before the coordinator, with a link to phase 7; the start is step 8. Its step 3
   (`npm install && npm link`) still contradicts phase 4's "Never `npm link` a worker clone", as before this ticket:
   R-081's, which writes the docs from the code.
5. Review round 1, note 1: phase 10 works only when `PROJECT_BRANCH` is `main`, since the owner channel publishes only
   the checkout's `main` and `ticket commit` commits on HEAD's branch, while phase 5 describes `PROJECT_BRANCH` as any
   existing work branch; true before this ticket and outside it: R-081's.
