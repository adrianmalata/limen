<!-- PL: Inwentarz do bramki 5.5 (zamknięcie etapu 5 przebudowy Limena), zebrany tylko do odczytu z plików `ticket.md`,
`review.md` i `outcome.md` trzydziestu pięciu ticketów etapu 5, z `plan.md` i z `.night/questions.md` przy `HEAD`
`0d2fbe4`. Zbiera punkty rozstrzygnięte przez sesje pod D-183 i D-186 oraz domyślne decyzje nocne, pozycje nazwane dla
bramki 5.5 lub dla Adriana, otwarte punkty z oznaczeniem (a)/(b)/(c), zmiany `unmeasured`, nowe kody błędów i
sformułowania, znaleziska A-NNN, kroki wdrożenia 5.0–5.24 i pytania nocne. Służy Adrianowi i sesji głównej jako lista do
przejścia na bramce i niczego nie rozstrzyga. Stan: kompletny dla tych źródeł; 146 punktów rozstrzygniętych przez sesje
nie ma potwierdzenia Adriana (żadnego też nie uchylił), cztery domyślne decyzje nocne potwierdza D-176 (2), otwartych
pytań nocnych nie ma, a szkic podsumowania bramki w `## State` pomija pozycje, które wcześniejsze wpisy `## State` i
same `outcome.md` kierują na bramkę 5.5 (sekcja 2). -->

# Gate 5.5 inventory (stage 5)

Read at `HEAD` `0d2fbe4` (branch `adrian-rebuild`, 2026-12-03), read-only. Sources: `adrian-rebuild/R-NNN-<slug>/`
(`ticket.md`, `review.md`, `outcome.md`) of the 35 stage-5 tickets (R-115–R-119, R-121, R-048–R-060, R-122–R-137);
`plan.md` → `## Decisions` (D-144–D-195, the last entry D-195), `## Tickets` (the stage-5 rows and the notes),
`## Deployment` → After stage 5 (a0.5.0), `## Measurement`, `## State` (from the entries of gate 5.4, D-144–D-146, to
the handover to `limen-rebuild-68`, with the "Gate 5.5 summary, draft" and the night list "Settled by the session under
D-183 and D-186 this night"); `adrian-rebuild/.night/questions.md` (untracked, ignored). Checked against the code where
a count needed it: `git grep` of quoted codes at `a0.4.1` and `HEAD`. "OP n" is `outcome.md` → `## Open points` item n;
"Dev n" is `outcome.md` → `## Deviations` item n; "Decision n" is `ticket.md` → `## Decisions` item n. `HEAD` is the
commit of the last `## State` entry (the handover to `limen-rebuild-68`); nothing later is unrecorded.

## 1. Points settled by the session (D-183, D-186) and night defaults (D-054 (2))

Every `ticket.md` → `## Decisions` entry labelled "settled by the session under D-183" (or D-183 and D-186), one row per
ticket. "Confirmed by" names a decision of Adrian's (a D-NNN quoting him) that confirms the entry.

| Session | Ticket | Entries (`ticket.md` → `## Decisions`), one line each | Confirmed by |
|---|---|---|---|
| by day, `limen-rebuild-64`, 2026-12-01 | R-049 | 8 the engine names live in the install module, `requirements.ts` imports them; 9 a missing part is a typed answer, not an error (T-01); 10 a selected extension folder's contents are walked at each spawn; 11 (= D-189) the tool is `seat/engine-setup.ts install`, test `test/seat/engine-setup.test.ts` (basename rule) | none (D-189 is the session's; D-190, Adrian's, covers only removing the two untracked first drafts: it assumes D-189, does not confirm it) |
| night run of 2026-12-02 (from `ae6504b`) | R-050 | 10 the start tool refuses (exit 2) a folder that is no workspace root or Git top-level (closes R-044 OP 7); 11 R-049's review notes 2–4 become Change 10; 12 the group fixture's lead moves to R-130's notes; 13 a passage with two removal markers loses only the named ticket's part; 15 review round 1 F1–F5 (`ENGINE_UNSAFE` at the start, tab-rename and exit-5 tests, `CLAUDE.md` part only when isolated, `COORDINATOR_ACCOUNT`); 16 round 2 F6–F8 (`PI_SIGNALLED` class 4, bridge-folder test, account check before any git call) | none. Ambiguous: `## State` ("Next (for the day session)", item 1) lists "R-050 Decisions 9–16"; in the file 9 (where the facts sit) and 14 (the gate fix `COORDINATOR_LIVE`) carry no D-183 label |
| by day, `limen-rebuild-65`, 2026-12-02 | R-051 | 3 the facts' places at `d3759eb`; 4 a wake has entered at the `message_start` of a custom `limen-wake` message, every `user` message is the owner's; 5 start notices and R-132's summary are `limen-wake` custom messages too; 7 (on the implementer's `BLOCKED`) a job waited when its `start-notice` file exists; the line "Start queue: waited <wait>" | none |
| by day, `limen-rebuild-66`, 2026-12-02 | R-052 | 6 facts at `fa18376`, `handoff` after `statusline` in `hookSet`; 7 file names (D-189's rule); 8 the archive and `.limen/handoffs` only as a regular file or folder, never a link (`BAD_DATA`); 9 Change 3's refusal through `recorded`, an unreadable `limits.json` ends the reminder handler; 10 review round 1 F1, F2, the `lstat`-then-write window left to OP 5 | none |
| by day, `limen-rebuild-66`, 2026-12-02 | R-053 | 3 facts at `309642b`, `registeredCoordinator(root)`; 4 the numbering counts `steer/rejected/`; 5 a rejected entry is moved and the sweep goes on; 6 tests register the test process as coordinator, no record field; 7 review round 1 F1–F3 | none |
| by day, `limen-rebuild-63`, 2026-12-01 | R-054 | 4 every folder on the way to a root owner path or owner folder (`.agents`, `spec`) is an owner path when it is the whole path | none |
| 1–7 by day, `limen-rebuild-62`, 2026-12-01 (= D-184 (1), (2), (3), (5)); 9–15 night run of 2026-12-02 | R-055 | 1–7 the marker's `from`; R-055 after R-050; copy by Git's index tools, not `git archive`; a state file beside the copy; the reasons `uncovered`, `owner-files`, `diverged`; the forced command's table starts empty; the T-18 renames go to R-136; 9 land resolves the SHA once; 10 the modules header is R-135's; 11 `src/project/coverage-rule.ts` (basename clash); 12 the implementer's choices (1)–(8) (merge with `fmt-merge-msg`, bare clones 0700, `safe.directory`, the seat tool as credential helper, …); 13 the test knob `LIMEN_COPY_ROOT`; 14 round 1 F1–F7; 15 round 2 F8 | none. Ambiguous: `## State` lists "R-055 Decisions 8–15"; 8 (facts at `9139353`) carries no label |
| 1–3 by day, `limen-rebuild-62`, 2026-12-01 (= D-184 (6)); 4–13 by day, `limen-rebuild-67`, 2026-12-02 | R-058 | 1 one secret-scan pattern module; 2 the `resolve` answer scanned too; 3 `github show` cut at 24,000 characters; 4 facts at `c2dbe44`; 5 the two notes are Changes 6, 7; 6 free basenames; 7 the `resolve` answer posted in public repositories too, after the scan; 8 `GithubClaim` gains no field; 9 `github show` reads only the readable copy, not coordinator-only; 10 branch named only when it equals `githubBranch(claim)`, the command form, deviations accepted; 11 the `s10` fake answers `private: true`; 12 round 1 F1–F4; 13 round 2 F5, F6 | none (`## State`, handover to `limen-rebuild-68`, item 3: told to Adrian "as they came") |
| night run 1 (4–7) and run 2 (9) of 2026-12-02 | R-060 | 4 facts at `cb90a59`; 5 the coordinator's scope through R-050's `liveRegistration`; 6 the report is one JSON file in the Limen home, an "engine" is Pi's or Claude Code's CLI; 7 R-032 OP 6 already holds, no change; 9 round 1 F1–F3 | none. Ambiguous: 8 (`PLANT_NAMES` gains `LIMEN_PROC_ROOT`) is unlabelled but `## State` lists "R-060 Decisions 4–9" |
| 1–3 by day, `limen-rebuild-62`, 2026-12-01 (= D-184 (7)); 4–11 night of 2026-12-02/03 | R-122 | 1 the agents' sweep reads the runs, the repository from the owner channel's state; 2 the Actions API; 3 at most every 5 min per project; **4** `<id>.repository` beside the copy; 5 the wake header holds only a validated SHA, a count and a URL Limen builds; 6 `.limen/checks/` 0755/0644, no ACL; **7** 15 failed reads in a row ring `check:unread` once, a failed SHA `check:failed` once; 8 only the copy's current SHA, settled when all runs complete; 9 the step after `ringUnheard`; 10 free basenames; **11** F1 `gh` a declared requirement, F2 the Rollback names the wake folders | none |
| night run 2 of 2026-12-02 | R-125 | 3 facts at `cb1865c`; 4 AC-7's grep also finds `docs/jobs.md:178` and two comments; 5 R-044's factory pattern, the stub left to R-130; 6 round 1 F1–F3 (one warning for an unreadable `usage.json`, `PiFooter`/`PiTui` named unchecked, wraps) | none |
| by day, `limen-rebuild-63`, 2026-12-01 | R-128 | 4 (on the `BLOCKED`) the root-owned walk takes its top as an argument, test knob `LIMEN_ROOT_TOP`; readings (a)–(c) accepted | none |
| by day, `limen-rebuild-63`, 2026-12-01 | R-129 | 4 (on the `BLOCKED`) the github-doctor test failing outside the gate is no finding (R-007's lesson); 5 round 1 F1–F3 | none |
| by day, `limen-rebuild-64`, 2026-12-02 | R-130 | 3 facts at `240f4d9`; 4 `test/seat/coordinator.test.ts:114` keeps `LIMEN_PACKAGE` as a hostile name; 5 the fixture's lead keeps its test exports, `docs/setup.md:61` drops "stub"; 6 `CONTRIBUTING.md:24` and a test comment follow Change 4 | none |
| by day, `limen-rebuild-64`, 2026-12-02 | R-131 | 3 the function in `src/runtime/coordinator-registration.ts`; 4 facts at `b393e36`; 5 `docs/seat/coordinator-handoff.ts` keeps its check (R-052 removes it); 6 the hostile `LIMEN_COORDINATOR` stays in the start-tool test; 7 round 1 F1–F4 (ambiguous: a review-fix list under the same header) | none |
| by day, `limen-rebuild-65`, 2026-12-02 | R-132 | 4 facts at `e03635c`; 5 the pane route (`herdrWakePane`) cut; 6 an owed wake is no receipt, no record field; 7 `limen status` keeps Herdr's list and says when unreadable; 8 R-131's notes through the refusal file and a constant; 9 no new TypeScript file; 10 round 1 F1–F6 | none |
| 1–4 by day, `limen-rebuild-62`, 2026-12-01 (= D-185); 5–12 by day, `limen-rebuild-67`, 2026-12-02 | R-133 | 1 split (prompts here, settings in R-137); 2 readers map the root to the copy; 3 exit 4 names step 5.1; 4 message and notice switch in one commit; 5 facts at `ac9c875`; 6 `promptRoot` synchronous, shares the link check; 7 the start checks the copy before `registerCoordinator`; 8 R-131's manual sentence goes; 9 no new TypeScript file; 10 (a) a dangling link is `NO_PUBLISHED_COPY`, (b) the docs' exit-4 row, (c) deviations accepted; 11 round 1 F1–F3; 12 round 2 F4–F6 | none (told "as they came", same `## State` item) |
| 1–4 by day, `limen-rebuild-62`, 2026-12-01 (= D-184 (4)); 5–16 night of 2026-12-02/03 | R-134 | 1 only the blocked commit the state file names; 2 a project wake built here, R-122 reuses it (L); 3 `replay` coordinator-only through R-131; 4 patch-id against the first parent; 5 facts at `5cf8bcb`; 6 the action (project from the state files, one hold record per project, refuses `diverged`, `limen/held/<sha12>`, versioned JSON); **7** `main` moved by compare-and-swap and a two-way `read-tree`; 8 one "a job runs" predicate under `jobsLock`; 9 one folder per project wake under `.limen/project-wakes/`; **10** `replay` recreates each covered commit as one plain commit with the trailer `Limen-Command: replay <original>`; **11** the owner account's shell `/bin/sh`, its key `restrict`, `install --account` refuses `nologin` (R-055's defect); 12 words, `IRREVERSIBLE`, tests, L; 13 free basenames; **14** a land holding a held commit covers nothing, `limen land` refuses (`HELD_COMMIT`); 15 round 1 F1–F6; **16** round 2 F7 (`liveJobs` reads a `record.json` link as damaged data), F8, F9 | none |
| 1–3 by day, `limen-rebuild-62`, 2026-12-01; 4–12 night of 2026-12-02/03 | R-135 | 1 the commit's parent already on `main`; 2 merge commits refused; 3 1,000 lines per owner file until R-063; 4 facts at `ecef06d`; **5** the action judges the commit in the owner channel's own clone (`limen/owner/*` into `refs/owner/proposed/*`); 6 one record file per commit in `<id>.owner/`; **7** the merge runs no hook; 8 the owner step after the hold step, before the checks; **9** one function moves `main` for the hold step, `replay` and the owner step, and refuses a change staged alone first (closes R-134 OP 6); 10 rule (3) before the owner-file check; 11 free basenames; **12** round 1 F1 (no empty merge), F2 (size read before text, exit 1) | none |
| by day, `limen-rebuild-62`, 2026-12-01 (= D-184 (3)) | R-136 | 1 the rename leaves R-055 for its own ticket; 2 a job folder is "created", a group finding "shared"; 3 the group command changes too | none |
| 1–2 by day, `limen-rebuild-62`, 2026-12-01 (= D-185); 3–12 night of 2026-12-02/03 | R-137 | 1 depends on R-126 too; 2 the report is part of `limen migrate --dry-run`; 3 facts at `7c66f7d`; 4 one reader (`limitsText` through `promptRoot`); **5** the report compares with the checkout's `HEAD` while no copy exists; 6 the test-line cap reads the copy's vision as a file; **7** the poller's three rights on the checkout go (step 5.17's `setfacl -x`); 8 AC-2 leaves `test/cli/github.test.ts` to the gate; 9 free basename `owner-drift`; **10** round 1 F1 (a workspace told by its entries, no git run), F3–F5; 11 step 5.17 names R-126 again; 12 round 2 F6, F7 | none |

Bold: on `## State`'s night list "Settled by the session under D-183 and D-186 this night" (14 lines; one line joins R-135
Decisions 7 and 9). Each matches its ticket's text.

Night defaults (D-054 (2)), the only ones of stage 5:

| Night | Ticket | Night defaults (file → section) | Confirmed by |
|---|---|---|---|
| the night of D-173 (2026-12-01, until 08:30) | R-057 | `ticket.md` → Decision 11 (b) every comment request on a fork's pull whose author cannot write is refused, `work` included (= Dev 6, OP 6); (c) the codes `GITHUB_CLAIM_REFUSED` (class 1) and `GITHUB_STATE` (class 4) | D-176 (2) |
| the same night | R-059 | `ticket.md` → Decision 6 the 99-character header `Usage not read (N); a job stopped with no reset time waits for the hourly rule until each is fixed:`; Decision 7 a usage reading taken before the job stopped is not used (= OP 1, OP 4) | D-176 (2) |

- No ticket of stage 5 has any other night default; R-115–R-119, R-121, R-123 and R-124 say "not a night default" in
  their `## Decisions`.
- Overturned by Adrian: none. No entry of D-144–D-195 reverses a settled point; "overturn" appears only in "may
  overturn" clauses. D-176 (3) corrects D-175's summary (Adrian's own decision), not a settled point.
- Settled at the level of `plan.md` → `## Decisions` (not counted in the rows): D-184 (1)–(7) and D-185 (1)–(3)
  (`limen-rebuild-62`, the splits and forms behind R-055, R-058, R-122, R-133, R-134, R-136, R-137), D-188 (R-136's void
  accepted, `limen-rebuild-63`), D-189 (R-049's tool name, `limen-rebuild-64`), D-191 (R-060's void accepted, night run
  2). None is confirmed by Adrian. `## State` adds one more reading of the session: the night of 2026-12-02 ended with
  `end-time` because R-130 was not started at 08:26 ("settled by the session, for Adrian to overturn").
- The night list is incomplete against the tickets: of the night of 2026-12-02/03, also labelled D-183/D-186 but not on
  the list, R-134 Decisions 5, 6, 8, 9, 12, 13, 15; R-135 4, 6, 8, 10, 11; R-137 3, 4, 6, 8, 9, 11, 12; R-122 5, 6, 8,
  9, 10. The draft covers them only through "each 'settled by the session under D-183' in the tickets' `## Decisions`".
- Not counted (the main session's readings, Adrian's answers or unlabelled review fixes): R-115 1–3, R-116 1–5, R-117
  1–2, R-118 1–2, R-119 1, R-121 1–4, R-048 1–4, R-049 1–7 and 12, R-050 1–9 and 14 (1–7 "given to Adrian with D-179's
  questions", "not objected to"), R-051 1–2, 6, 8, R-052 1 (= D-180) and 2–5, R-053 1–2, R-054 1–3, 5, R-055 8, R-056
  1–6 (5 = D-176 (3)), R-057 1–10, 12–13, R-059 1–5, 8–9, R-060 1–3, R-123 1, R-124 1–3 (2–3 = Adrian's D-171, D-172),
  R-125 1–2, R-126 1–7, R-127 1–3, R-128 1–3, R-129 1–3, R-130 1–2, R-131 1–2, R-132 1–3 (written the same day as
  D-183; the files do not say whether before or after it). R-056 has no settled entry and no night default.

## 2. Items named for gate 5.5 or for Adrian

| Ticket | Source | Items |
|---|---|---|
| R-118 | `outcome.md` → OP 1 ("for Adrian", Q-122) | a second deletion of `main` after a late send is lost; later D-168 → R-124 |
| R-119 | `outcome.md` → OP 1 ("Adrian's decision") | a workspace's other repository still fails the prune; later D-162 → R-123 |
| R-049 | `outcome.md` → OP 6 ("For gate 5.5") | step 5.3 is the tool's first seat run: `claude` with `--ignore-scripts`; the Max login and `CLAUDE.md` with `settingSources` `["project"]` |
| R-050 | `outcome.md` → OP 5, 6 ("for gate 5.5 (D-092)"); `ticket.md` → Decisions 1–7 header, Decision 14 | 5 Pi's own exit of 128 + a signal passes through (T-02); 6 test knobs read when the owner's shell has `LIMEN_TEST_MODE=1`; Decisions 1–7 "given to Adrian with D-179's questions" (answered); Decision 14 "a second failure … goes to Adrian" (did not occur) |
| R-051 | `outcome.md` → OP 4 ("gate 5.5 shows it") | the sweep's silent stop on a non-`BAD_DATA` failure (a note on R-082) |
| R-054 | `outcome.md` → OP 5 ("Named for gate 5.5 as a possible widening of D-181 (6), which is Adrian's set"); `ticket.md` → `## Risk` | a root `.mcp.json` is not an owner file; until R-055 "only Adrian changes them, directly in the checkout" |
| R-056 | `outcome.md` → OP 4 ("gate 5.5 decides what closes it"), OP 5 ("a finding for gate 5.5"); Decision 5 | a lookup through systemd-resolved's socket; a loopback listener that forwards outward |
| R-057 | `ticket.md` → Decision 11; Dev 6; OP 6 ("If Adrian reverses (b)") | night defaults (b), (c) "for Adrian to confirm" (done, D-176 (2)) |
| R-059 | `ticket.md` → Decisions 6–7; OP 1 | night defaults "for Adrian to confirm in the morning" (done, D-176 (2)) |
| R-130 | `outcome.md` → OP 2 ("For gate 5.5") | the same-task runner's coordinator loads no Limen hook after step 5.4; a `Tools:` commit under D-105 |

No stage-5 `ticket.md` → `## Out of scope` names gate 5.5 or Adrian. `plan.md` → `## Deployment` 5.16 names "Two checks
for gate 5.5 (R-056 `outcome.md` → Open points 4, 5)". R-135 `ticket.md` → `## Change` speaks of "Adrian's `land-owner`"
(a description, not an item put to him).

`plan.md` → `## State` lists for gate 5.5, by entry:
- Night of 2026-11-30/12-01 (`limen-rebuild-55`'s night, its end): R-118 Dev 1–5 and OP 1–2; R-121 Dev 1–4 and OP 1–3
  ("Open point 3: a here-string gap of `simpleCommands`"); R-123 Dev 1–2 and OP 1–2.
- End of the night of D-173, item 7: "the deviations and open points of R-048, R-057 and R-059"; new notes for R-049,
  R-060 and R-126 in `## Tickets`.
- `limen-rebuild-63` (R-054's entry) and the handover to `limen-rebuild-65`, item 4: R-054 OP 5; R-136 OP 1.
- Night run of 2026-12-02 and its "Next" item 1 ("Settled by the session this night, for Adrian to overturn"): D-191;
  R-055 Decisions 8–15; R-050 9–16; R-060 4–9; R-125 3–6; item 3 adds R-049 OP 3, 5, 6; R-060 OP 3, 8, 9; R-125 OP 2, 5.
- `limen-rebuild-64` by day: R-130 OP 2, 3; then R-131 OP 2–4 (handover item 7).
- `limen-rebuild-65`: R-132 OP 2, 3, 4, 6, 7 and `## Unmeasured`'s seat facts; R-051 OP 2, 4, 6.
- `limen-rebuild-66`: R-052 OP 1, 2, 5, 6 and `## Unmeasured` (5.13); R-053 OP 1, 3, 5 and `## Unmeasured` (5.14).
- `limen-rebuild-67` by day and its night: R-058 OP 1, 2 and `## Unmeasured`; R-133 OP 1–6 ("1–4 are R-137's scope")
  and `## Unmeasured`; R-134 OP 2–6 and `## Unmeasured` (5.1, 5.15; M-02); R-122 OP and `## Unmeasured` (5.22; M-02);
  R-135 OP and `## Unmeasured` (5.24); R-137 OP 2–8 and `## Unmeasured` (5.1, 5.17, 5.23); the night list (section 1).
- "Gate 5.5 summary, draft": "Decisions for Adrian at the gate" (the night list and the day sessions' D-183 entries);
  "Items for gate 5.5": R-049 → 3, 5, 6; R-054 → 5; R-136 → 1; R-060 → 3, 8, 9; R-125 → 2, 5; R-130 → 2, 3; R-131 →
  2–4; R-132 → 2, 3, 4, 6, 7 and `## Unmeasured`; R-051 → 2, 4, 6; R-052 → 1, 2, 5, 6 and `## Unmeasured` (5.13); R-053
  → 1, 3, 5 and `## Unmeasured` (5.14); R-058 → 1, 2 and `## Unmeasured`; R-133 → 5, 6 (1–4 done by R-137) and
  `## Unmeasured` (5.23); R-134 → 2–6 and `## Unmeasured` (5.1, 5.15); R-122 → OP and `## Unmeasured` (5.22); R-135 →
  OP and `## Unmeasured` (5.24); R-137 → 2–8 and `## Unmeasured` (5.1, 5.17, 5.23); "For the seat": the owner account
  with `/bin/sh` and `restrict` (5.1); the agents' token with `Actions: read` and `gh` logged in (5.22); root's
  `setfacl -x` (5.17).
- The handover to `limen-rebuild-68`, item 3: "the night's list above (14 lines) and the day sessions'"; "this session
  told him R-058's Decisions 4–13 and R-133's 5–12 as they came".

Gaps of the draft against the earlier entries and the files: the draft's "Items for gate 5.5" leaves out R-118 (Dev 1–5,
OP 1–2), R-121 (Dev 1–4, OP 1–3), R-123 (Dev 1–2, OP 1–2), R-048, R-057 and R-059 (deviations and open points), which
earlier `## State` entries send to gate 5.5; R-050 OP 5 and 6 and R-056 OP 4 and 5, which their `outcome.md` name for
gate 5.5 (R-056's also in step 5.16); and every point of R-055. R-133 OP 1 is counted by the draft among "1–4 done by
R-137", which R-137's `outcome.md` does not show for OP 1 (section 3).

(A): no stage-5 `ticket.md` marks an item (A).

## 3. Open points

Mark (from the point's own text), as in the stage-4 inventory: (a) needs Adrian's decision (named for him or gate 5.5,
an option or recommendation still to choose, or a gap that names no ticket and no acceptance; D-092 sends such notes to
the stage's gate); (b) names a later ticket or stage that takes it; (c) closed, accepted, kept by a decision or Risk, or
no change. "Later" names the ticket and whether a note of `plan.md` → `## Tickets` names the point ("note: yes" /
"note: no"), a later stage-5 ticket that already closed it ("closed by"), or a later decision or step that took an (a)
point.

R-115 (1–3)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | a | `ACTIVE_LANE` reads the call's text with quotes kept, so a title holding ` --lane active ` still reads as an active lane; "would need a reader of a call's shell words"; no ticket named | — |
| 2 | c | review note 2: a bare `limen`/`limen --flag` is a limen call, so `limen --version && mkdir -p spec/features/planned/F1` brings no vision; kept by R-043 Decision 14 F3, Decision 2 | — |
| 3 | c | review note 3: a `powershell` command is read by the POSIX `simpleCommands`; "the seat runs the agents on Linux" (ambiguous between (a) and (c): no ticket named) | — |

R-116 (1–3)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | "Closed in review round 1 (F1, … Decision 3)": a guard test for the five new fields | — |
| 2 | b | a file the contract cannot read ends exit 4 `cannot read <path>: …` with no code name; "seat code gets Limen's error type with R-059" | R-059 (stage 5, done) did not take it; at `HEAD` `seat/tool-outcome.ts`'s header names R-082 (stage 9); note: no. Ambiguous |
| 3 | c | "Closed in review round 1 (F2, … Decision 4)": `BRIDGE_UNMAPPED`'s own `next` | — |

R-117 (1–3)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | "Settled by `ticket.md` → Decision 2 (AC-6 names the test file)" | — |
| 2 | c | "Nothing here is `unmeasured`: the change is test code only" | — |
| 3 | a | round 3 note 2: a 154-character line in `test/rewrite-references.ts`'s header; "it waits for the next change of that file (D-092)" | — |

R-118 (1–2)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | a | refused line → `main` back → deleted again before the next run: the second deletion is lost (likewise failures after a late `unwatched`); "Q-122 …, for Adrian" | later: Q-122 → D-168 → R-124 (stage 5, done) |
| 2 | c | a `.deleted` in the older form names the new held tip after a refused line; "Change 1 reads that form" | R-124 OP 2: "narrower now" |

R-119 (1)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | a | in a workspace with several repositories, `a`'s pass throws `GIT_FAILED` for a job of `b` whose folder Git cannot read; "Adrian's decision" | later: D-162 → R-123 (stage 5, done) |

R-121 (1–3)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | a limen call with a heredoc stays one simple command; since F1 a body with `$(`, a backtick, `<(` or `>(` gets 120 s | — |
| 2 | c | `limen land f1 &` keeps its own timeout, "by D-153's letter" | — |
| 3 | a | round 2 note 1: `limen status <<<EOF` plus a loop on the next line keeps no timeout; "no ticket of `## Tickets` rewrites it (D-092)" | `## State` lists it for gate 5.5 |

R-048 (1–4)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | every spawn requires the folder; a non-`pi-claude` route cannot sign in; "the seat has only bridged routes (Decision 3)" | — |
| 2 | b | the folders above the agent folder are not read: "Those folders are R-049's (step 5.3)" | R-049; note: yes (R-049 (R-048 `review.md` → Round 1, note 2)); closed by R-049 |
| 3 | a | `bin/limen-group-fixture.mjs`'s `group start` refuses `JOB_AGENT_FOLDER` on a laptop without `/opt/limen-engine/pi-agent`; passes on the seat after 5.3 (ambiguous (a)/(c)) | — |
| 4 | b | the bridge package is still found under `~/.pi/agent/npm`; "R-049 moves it to root's install" | taken by R-127 after D-178 (1)'s split (its `ticket.md` quotes it); note: no; closed by R-127 |

R-049 (1–6)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | closed: the two untracked first drafts removed by `git add` and `git rm -f` (D-190) | — |
| 2 | c | closed by F7 (npm of the same Node release, phase 4) | — |
| 3 | a | a Pi or bridge update meets the kept `package.json`/lockfile: `npm ci` installs the old version and the check refuses it; "that ticket also decides how the tool takes a new declared version" (none named) | note: yes (R-050 (… R-049 `outcome.md` → Open points 3 and 5)), without assigning it; `## State`: gate 5.5 |
| 4 | c | the agent-folder check accepts other keys of `claude-bridge.json`; "root writes the file" | — |
| 5 | b | round 2 notes 2–4, "left for R-050": an invalid Claude Code `version`, an unhandled rejection, two tests holding two mechanisms | R-050; note: yes (same note); closed by R-050 (Decision 11, Change 10, Dev 5) |
| 6 | a | "For gate 5.5": step 5.3 is the tool's first seat run; `claude` with `--ignore-scripts`; Max login and `CLAUDE.md` with `["project"]` | step 5.3 |

R-050 (1–6)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | closed: the untracked `src/runtime/coordinator.ts` removed (D-190) | — |
| 2 | b | a coordinator started by the tool loads neither `coordinator-handoff.ts` nor `statusline.ts` until R-125 and R-052 | R-125, R-052; note: no; closed by R-125 (Done 1) and R-052 (Done 1, 7) |
| 3 | b | `docs/groups.md` and `docs/remote.md` still describe `LIMEN_COORDINATOR=1`; "they belong to R-130 and R-131" | R-130, R-131; note: no; closed by R-130 and R-131 (Dev 8) |
| 4 | a | `workspaceRoot` takes every failing `git rev-parse --show-toplevel` as no Git, so another account's checkout with `.agents/limen` counts as a workspace; no ticket named | — |
| 5 | a | Pi's own exit of 128 + a signal (E-17) passes through, in T-02's forbidden 126–255; "for gate 5.5 (D-092)" | — |
| 6 | a | round 3 note 1: test knobs read when the shell has `LIMEN_TEST_MODE=1`; G2's accepted shared-account risk; "for gate 5.5 (D-092)" | — |

R-051 (1–7)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | `docs/herdr-status.md` still says "its injected message"; "true, not specific" | — |
| 2 | a | the toast and Herdr notification still say `done; next step: land it` on the owner's screen; no ticket named | `## State`: gate 5.5 |
| 3 | b | `docs/seat/coordinator-handoff.ts` still calls `sendUserMessage`; "it is R-052's (D-180)" | R-052; note: no; closed by R-052 (the file is gone at `HEAD`) |
| 4 | b | round 3 note 2: an `EACCES` on `result` passes the guards and ends `observeEach` silently; "A note on R-082 …; gate 5.5 shows it" | R-082 (stage 9); note: yes (R-082 (R-051 `review.md` → Round 3, notes 2 and 3)) |
| 5 | b | round 3 note 3: the first sweep's `observeAdvisories` outside `undamaged` (R-132 OP 8) | R-082; note: yes (same note) |
| 6 | a | round 3 note 1: `show --result` of non-UTF-8 text can print a negative "more bytes" count; no ticket named | `## State`: gate 5.5 |
| 7 | b | round 3 note 4: the F8 test in `test/cli/show.test.ts` checks the wake header; "R-083 names test files after their subject" | R-083 (stage 9); note: no |

R-052 (1–6)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | a | an ignored `handoffPercent` falls back to 30 with no notice; "belongs to the reader of the file's ignored entries" (none named) | `## State`: gate 5.5 |
| 2 | a | nothing prunes `.limen/handoffs/`; no ticket named | `## State`: gate 5.5 |
| 3 | c | the reminder's and pointer's texts are hook code, outside the T-09 budget | — |
| 4 | c | an unreadable `limits.json` stops every coordinator hook's factory at `/reload`, "as before this ticket" | — |
| 5 | c | "Settled with no change" (Decision 10): the `lstat`-then-write window in `handoff-archive.ts:80-87` | `## State`: gate 5.5 |
| 6 | c | "Settled with no change": a crash between link and unlink in `src/atomic-write.ts` leaves two names (no ticket named) | `## State`: gate 5.5 |

R-053 (1–5)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | the recovery path removes an already-delivered entry with no log line; only another process's write reaches it | `## State`: gate 5.5 |
| 2 | c | a job can still write a `coordinator` envelope into another job's inbox (A-028's accepted risk, G2) | — |
| 3 | b | `limen steer`'s other refusals stay `UNTYPED` (exit 1) "(R-082)" | R-082 (stage 9); note: no; `## State`: gate 5.5 |
| 4 | c | at `HEAD` the numbering test fails at its file's load, not its assertion | — |
| 5 | b | "Settled with no change": a throwing move to `steer/rejected/` ends the loop with no log line; "For R-082's notes" | R-082; note: no; `## State`: gate 5.5 |

R-054 (1–5)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | "Closed by Decision 4": a link or submodule at `.agents` or `spec` is an owner path | — |
| 2 | c | until R-055 the message names an owner channel that does not exist; the Risk says Adrian changes the files in the checkout | the channel exists since R-055, R-135 |
| 3 | c | `src/job/migration.ts:319`'s comment "stays true in substance" | — |
| 4 | a | `landTestCap`'s refusal still says "or ask Adam to raise the cap" (T-21's), outside the ticket; no ticket named | — |
| 5 | a | "Named for gate 5.5": a root `.mcp.json` is no owner file under D-181 (6), Adrian's set; second part: the land race of round 2 note 1 "goes to R-055 as a note" | second part: R-055; note: yes (R-055 (R-054 `review.md` → Round 2, notes 1 and 2)); closed by R-055 Decision 9 |

R-055 (1–6)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | a crash between merge and marker leaves `from` = `sha`; its commits are held and alert; "a hold under R-134 recovers them" | — |
| 2 | c | ACL grants on `.limen/jobs` and `.limen/archive` drop when the folders are recreated; `publish:failed` after 15 runs; the install mends it | — |
| 3 | a | `docs/seat/agent-setup.md:142` describes the agents' `gh` login without saying it is read-only; no ticket named | — |
| 4 | c | review note 6, "no change by Decision 14": `unitsBack` at the first deployment | — |
| 5 | a | guessed: systemd's credentials at `/run/credentials/limen-owner-channel.service/` might be found by an `upload-pack` from the agents' config; "F4 is a second line, not the boundary"; not checked | Decision 15: step 5.15 |
| 6 | a | F6's scope: the same name and SHA patterns remain in `seat/main-watch.ts`, `src/job/read-only.ts`, `seat/deploy.ts`; no ticket named | — |

R-056 (1–7)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | a | `enable --now` does not restart a running unit; the docs name `systemctl restart`; "A restart step in `install` would be a change of the ticket" (ambiguous (a)/(c)) | — |
| 2 | a | the proxy tries only the first resolved address; a non-routing IPv6 refuses every tunnel | "Step 5.16's measurement shows it" |
| 3 | a | root's tools need `nft`; `## System requirements` "does not list it yet" (still not at `HEAD`) | — |
| 4 | a | round 1 note 1 (guessed): systemd-resolved's D-Bus or varlink socket bypasses the port-53 reject; "gate 5.5 decides what closes it" | step 5.16 checks it |
| 5 | a | round 1 note 2: every packet through `lo` is accepted, so a forwarding loopback service bypasses the list; "a finding for gate 5.5" | step 5.16 lists the listeners |
| 6 | a | F2: only `64:ff9b::/96` is judged by its embedded IPv4; other RFC 6052 prefixes not | "for step 5.16 to look at" |
| 7 | a | F3 (guessed): libuv hides most `EMFILE` accept failures, so no journal line; "Not checked here" | — |

R-057 (1–9)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | "Closed by the main session": `check.mjs` on the uncommitted `plan.md` entry | — |
| 2 | c | "Closed by F3"; a `github resolve` on a refused claim records an answer never posted | — |
| 3 | c | "Closed by F4 … and F8": before setup seven commands fail `GITHUB_STATE`; "Step 5.17 runs the setup first" | — |
| 4 | b | the setup script's pin step has no test; "R-126 moves the script to TypeScript" | R-126; note: no; closed by R-126 (`--pin` with tests) |
| 5 | c | S10 keeps the setup's modes and still fails first at `HEAD` on the root's mode | — |
| 6 | c | "Closed by F9": the App's refusal reply states the fork rule; "If Adrian reverses (b) …" | (b) confirmed by D-176 (2) |
| 7 | a | the test helper `doorbell(p)` keeps the word T-18 replaces; no ticket named (R-085's note names `doorbell` identifiers in general: ambiguous) | — |
| 8 | b | F6's note: the bypass through `LIMEN_GITHUB_STATE_DIR` while the exception lasts | R-126; note: yes (R-126 (R-057 `review.md` → Round 2, note 1)); closed by R-126 |
| 9 | b | round 3 note 1: the readable copy and the lock get 0640 only through `open`'s mode; R-126 "sets the modes or the unit's `UMask`" | R-126; note: yes (R-126 (R-057 `review.md` → Round 3, note 1; …)); closed by R-126 (Change 5) |

R-058 (1–2)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | AC-2 as written needs the gate's private `TMPDIR` for `test/cli/github.test.ts` | `## State`: gate 5.5; R-137 Decision 8 cites it |
| 2 | c | bot accounts likely fail the permission check, so their entries are dropped and counted; "fails safe … no change" (Decision 12) | `## State`: gate 5.5 |

R-059 (1–6)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | "Answered": the header settled by Decision 6 (a night default) | D-176 (2) |
| 2 | c | "Closed": T-04's dated line names the two new probes (D-107 (3)) | — |
| 3 | c | "Closed by Decision 8 (F1)" | — |
| 4 | c | "Closed by Decision 7": an early reading is not used | D-176 (2) |
| 5 | b | round 3 note 2: `systemd-units.ts`'s header says "the one poller" while the status line still polls; "R-125 … makes the sentence exact" | R-125; note: no; closed by R-125 (Done 6) |
| 6 | a | round 3 note 3, "for seat step 5.18": a missing or `null` window is `ANSWER_INVALID`, while the status line accepts it | step 5.18 compares one real answer with the fixture |

R-060 (1–9)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | `test/cli/github.test.ts` fails 23 tests under a plain `node --test` with `TMPDIR=/tmp`; the gate passed them | — |
| 2 | a | the guard refuses `systemd-run` only with `--on-calendar`; other timer options and `batch` pass; "A wider guard would change T-42's wording" (ambiguous (a)/(c)) | — |
| 3 | a | a Claude Code executable named otherwise, outside every scope, goes unreported | "Seat step 5.19 can compare `ps -o args`" (step 5.19 does not name it); `## State`: gate 5.5 |
| 4 | a | `docs/remote.md:81` and `docs/seat/agent-setup.md:180` list fewer alert kinds than `docs/seat/README.md`; "Not changed here" | — |
| 5 | c | the run's line is 104 characters; "Left as it is" | — |
| 6 | c | a crontab's environment lines count as entries | — |
| 7 | c | an unreadable registration leaves its engine reported and fails the run (T-01) | — |
| 8 | a | round 1 note 2 (guessed): distribution timers enabled for every user would show in every run | "Seat step 5.19 can run `systemctl --user list-timers --all`"; `## State`: gate 5.5 |
| 9 | a | round 1 note 3 (guessed): a seat that bars cron or `at` fails every run with `FOREIGN_LISTING_FAILED` (ambiguous (a)/(c)) | `## State`: gate 5.5 |

R-122 (1–5)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | "Settled in review round 1 by F1" (`gh` declared); the probe checks neither the login nor `Actions: read`, so such a seat rings `check:unread` after about 75 min | `## State`: gate 5.5; step 5.22 |
| 2 | c | a remote changed by hand to a non-GitHub address leaves the old `<id>.repository`; the install refuses such an entry | `## State`: gate 5.5 |
| 3 | c | "Risk 1 of the ticket stays": a job that writes `.limen/checks/` or `.limen/project-wakes/` can silence or forge | `## State`: gate 5.5 |
| 4 | c | two sweeps at once both call `gh`; the record and the wake stay one | `## State`: gate 5.5 |
| 5 | c | round 1 note 2, no change: a commit whose runs never appear or complete never rings; "Decision 8 accepts it" | `## State`: gate 5.5 |

R-123 (1–2)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | each prune lists every repository twice (Decision 1); the reads of unlanded work stay one per pass | `## State`: gate 5.5 |
| 2 | c | a failing `git worktree list` now ends the prune before the first pass; "the step fails with the same error" | `## State`: gate 5.5 |

R-124 (1–2)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | an occurrence wholly inside a refused, ended line gets no line of its own; "Settled by D-171", then D-172 | — |
| 2 | c | R-118 OP 2 "is narrower now" | — |

R-125 (1–5)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | a | step 5.5 names no path of the old shared cache; "The main session may add the two paths" | later: step 5.5 names the link and `~/.pi/agent/statusline-limits.json` with its `.lock` |
| 2 | a | a guard refusal inside `setFooter` leaves no footer until `/reload` | `## State`: gate 5.5 |
| 3 | c | a wide character counts as one column in `cutToWidth`; Pi's TUI cuts the line again | — |
| 4 | c | a reading is up to 2 min old (`## Risk`) | — |
| 5 | a | step 5.18 is the only check of `PiFooter` and `TUI.requestRender`; "the main session may add" | later: step 5.18 names it; `## State`: gate 5.5 |

R-126 (1–6)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | "Closed by F2" | — |
| 2 | b | "Goes to R-137": the ACL on `.agents/limen/limits.json` | R-137; note: no (R-137 Decision 1 names it); closed by R-137 Decision 7 and step 5.17 |
| 3 | b | "Goes to R-055's Change 6": `seat/deploy.ts` rewrites only the alerts' units | R-055; note: no (R-055 Change 6 cites it); closed by R-055 |
| 4 | c | the CLI and doctor tests need the gate's private `TMPDIR` (D-034) | — |
| 5 | c | the scratch copy under `~/.cache/limen-rebuild-gate/r126-head` "is harmless" | — |
| 6 | a | Node has no `mkdirat`/`openat`, so a level swapped for a link between root's two calls redirects the write; "Decision 7 does not ask for it" | "Reading `/proc/self/fd/<n>` … would close that"; no ticket |

R-127 (1–5)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | b | until R-049's install runs at step 5.3, spawn and `limen init` exit 4 on a host without `/opt/limen-engine` | R-049; note: no (its row); closed by R-049 (Done 4) |
| 2 | b | `JOB_AGENT_FOLDER`'s message ends "(step 5.3, R-049)" | R-049; note: yes; closed by R-049 (Done 6) |
| 3 | b | `docs/jobs.md:244` "the pinned Claude Code"; "R-049's" | R-049; note: yes; closed by R-049 (Done 6) |
| 4 | b | the group fixture refuses without `LIMEN_ENGINE_DIR`, its lead starts `pi` by name "(R-050's)" | moved to R-130 by R-050 Decision 12; note: yes; closed by R-130 |
| 5 | c | `test/runtime/resuming.test.ts:382` keeps the old text as fixture data; "left as it is" | — |

R-128 (1–4)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | b | a selected folder is checked as a path, not its contents; "R-049 … is a natural place" | R-049; note: yes; closed by R-049 (Done 10) |
| 2 | a | three older walks remain (`safeParents`, `privatePath`, `rootOnly`), T-25 (1); no ticket named | — |
| 3 | b | `SWEEP_PATH` is exported; "R-050 may import it" | R-050; note: no; closed: `seat/coordinator.ts:33` imports it at `HEAD` |
| 4 | c | on a laptop every `--extension` in the owner's home refuses; the docs say where extensions go | — |

R-129 (1–3)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | "Not a finding (Decision 4)" | — |
| 2 | c | the price file is the agents' account's; "It only measures" | — |
| 3 | c | the `limen stats` help line "stays true" | — |

R-130 (1–3)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | "Closed by `ticket.md` → Decision 6" | — |
| 2 | a | "For gate 5.5": `role-context.mjs`, `same-task.mjs:265` and `fake-pi-rpc.mjs:46` still set `LIMEN_PACKAGE`; after step 5.4 the same-task runner's coordinator loads no Limen hook | "a `Tools:` commit under D-105" |
| 3 | a | `bin/limen-group-fixture.mjs` switches no group module on, so `limen group start` refuses `MODULE_OFF`; "existed before R-130" | `## State`: gate 5.5 |

R-131 (1–5)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | a | the GitHub module's `manual.md` and `reviewer.md` are unchanged; options (a) a later prompt ticket, (b) reword here | recommended (a); note: yes (R-133 (R-131 `outcome.md` → Open point 1)); partly closed by R-133 Decision 8 (one sentence); the rest not covered (ambiguous) |
| 2 | a | the poller reads `.limen/coordinator.json` through group access; the doctor checks no ACL | "Step 5.4 could add `sudo -u limen-github cat …`" (step 5.4 now does); `## State`: gate 5.5 |
| 3 | c | an answer recorded by a coordinator restarting before the next poll is not taken; "A rare window; noted" | `## State`: gate 5.5 |
| 4 | b | `hook/wake.ts`'s factory keeps "split pending"; "T-27 (1)'s ratchet asks for it" | R-082 (stage 9) by inference, no ticket named; note: no; `## State`: gate 5.5 |
| 5 | c | gate and `fails-before.mjs` not run here ("the main session's") | — |

R-132 (1–9)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | b | `limenWake` keeps its suppression; "a refactor of its own" | R-082 (stage 9, named by OP 8); note: no |
| 2 | a | a summary whose turn errored counts an attempt on each job; later sweeps send owed wakes one by one | `## State`: gate 5.5 |
| 3 | a | `limen show` still reads an old `notify/herdr-prompt` as `herdr-wake`; nothing writes it | `## State`: gate 5.5 |
| 4 | a | `promptPane` has no caller in `src/` | `## State`: gate 5.5 |
| 5 | b | the summary text and the alert are new agent-register texts (T-13); "R-051 rewrites the wakes … the summary with them" | R-051 (stage 5, done); note: no; R-051 Decision 5 makes the summary a `limen-wake` custom message; whether its words were rewritten is not stated |
| 6 | a | an unreadable folder below `.limen/jobs` makes `session_start` throw `EACCES` (Node's recursive `watch`) | `## State`: gate 5.5 |
| 7 | a | D-156's order rests on the registration read settling after Pi's next `session_start` handler; not shown breaking without the wait | "Seat step 5.11 checks the order after a reboot"; `## State`: gate 5.5 |
| 8 | b | round 2 note 1: the first sweep's `observeAdvisories` outside F4's guard; "R-082 … owns the hook's structure" | R-082; note: yes (R-082 (… R-132 `outcome.md` → Open point 8)) |
| 9 | c | round 2 note 2: a claim taken between F2's filter and `claimDelivery` wakes a job once more; "No change" | — |

R-133 (1–6)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | a | `limen status` in a job's worktree takes the worktree as root, so its copy line names a missing copy | `## State` counts it among "1–4 done by R-137"; R-137's `outcome.md` names no change of `limen status`'s root in a worktree (ambiguous; possibly still open) |
| 2 | b | in a workspace a spawn ends `NO_PUBLISHED_COPY`; `workspace init`, the docs and tests "are R-137's" | R-137; note: no; closed by R-137 (Done 5) |
| 3 | a | `limen init`'s last line does not say files reach prompts only once published; "not in Change 5" | closed by R-137 (Done 7) |
| 4 | b | module switches still read from the checkout's `limits.json` "until R-137" | R-137; note: no; closed by R-137 (Change 1) |
| 5 | c | round 1 note 1 (Decision 11, no change): parts of two commits when a publication lands during one build | `## State`: gate 5.5 |
| 6 | c | round 3 note 1 (no change, D-092): a comment wrap in `test/cli/status.test.ts` | `## State`: gate 5.5 |

R-134 (1–6)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | the three `folderThere` copies are one since F3 | — |
| 2 | a | land's merge is no compare-and-swap, so a hold step between validate and merge lets a land bring U onto the copy; rule (1) keeps it unpublished; "read from the code, not tested" | `## State`: gate 5.5 |
| 3 | c | round 1 note 6 (no change): `replay` stops at the first `REPLAY_CONFLICT`; "Change 5 prescribes it" | `## State`: gate 5.5 |
| 4 | c | round 1 note 7 (no change): `HOLD_UNCOMMITTED`/`HOLD_NOT_ON_MAIN` fail every sweep while the checkout is dirty or off `main` | `## State`: gate 5.5 |
| 5 | a | round 2 note 2: a person switching the branch between F8's check and `moveHead` could have that branch moved; "not tested" | `## State`: gate 5.5 |
| 6 | a | round 3 note (D-092, "no ticket rewrites this part"): a change staged alone is met only after `moveHead` (`CHECKOUT_BEHIND`, `main` already moved) | closed by R-135 Decision 9 (`## State` night list: "R-134's Open point 6 closed") |

R-135 (1–6)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | a | records are never removed, so each sweep runs about 2–6 git calls per record; "Not measured" | `## State`: gate 5.5 |
| 2 | a | an owner change dropped for good keeps failing the owner step; no action for it, root moves the record aside; "not tested" | `## State`: gate 5.5 |
| 3 | a | a coordinator merging `limen/owner/<name>` by hand: `land-owner` exits 0 and names `hold`; "not tested" | `## State`: gate 5.5 |
| 4 | c | `rev-parse --verify --quiet` exits 1 for an ambiguous 12-digit prefix too; "the full id always resolves" | `## State`: gate 5.5 |
| 5 | c | round 2 note 1 (no change): the owner step runs when the hold step failed; publication still stops at the held commit | `## State`: gate 5.5 |
| 6 | b | round 2 note 2 (no change, "for R-063's registry of limits, D-092"): the 16 MiB bound beside the 1,000 lines | R-063 (stage 6); note: yes (R-063 (R-135 `review.md` → Round 2, note 2)) |

R-136 (1–3)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | a | `src/runtime/recovery.ts:8` still says "is published atomically", outside Change 1; "T-27 would have a ticket remove" its debt | no ticket named; `## State`: gate 5.5 |
| 2 | c | "publish" stays outside Limen's own things (tailscale, checksums, GitHub fingerprints, fixture labels) | — |
| 3 | c | "Nothing here is `unmeasured`" | — |

R-137 (1–8)

| # | M | Point | Recommendation / later |
|---|---|---|---|
| 1 | c | step 5.17 rewritten by the main session, keeping "(R-126)" (Decision 11) | — |
| 2 | a | the old ACL entries for `limen-github` stay until root runs `setfacl -x` | taken by step 5.17 (the draft's "For the seat") |
| 3 | a | with no copy every coordinator hook's factory throws; only a copy that goes while a coordinator runs meets it, at `/reload` or a new session | `## State`: gate 5.5 |
| 4 | c | ignored-entry messages name the relative `.agents/limen/limits.json` (= Dev 5, accepted) | `## State`: gate 5.5 |
| 5 | c | three test files need the gate's private `TMPDIR`; "the gate (AC-4) runs them" | `## State`: gate 5.5 |
| 6 | c | round 2 note 5 (no change): eol or smudge filters could over-report a file; "hides nothing" | `## State`: gate 5.5 |
| 7 | b | round 3 note 1 (no change, D-092, "to R-062's notes"): an unreadable vision switches the cap off silently | R-062 (stage 6); note: yes (R-062 (R-137 `review.md` → Round 3, note 1)) |
| 8 | c | round 3 note 2 (no change): a comment in `test/cli/spawn.test.ts` | `## State`: gate 5.5 |

Closed or taken by a later stage-5 ticket, decision or step (summary): R-048 OP 2 (R-049), 4 (R-127); R-049 OP 5
(R-050); R-050 OP 2 (R-125, R-052), 3 (R-130, R-131); R-051 OP 3 (R-052); R-057 OP 4, 8, 9 (R-126); R-059 OP 5
(R-125); R-126 OP 2 (R-137), 3 (R-055); R-127 OP 1–3 (R-049), 4 (R-130); R-128 OP 1 (R-049), 3 (R-050); R-133 OP 2–4
(R-137); R-134 OP 6 (R-135): 22 points. Partly: R-054 OP 5's second part (R-055 Decision 9), R-131 OP 1 (R-133
Decision 8). Taken by Adrian's decisions: R-118 OP 1 (D-168 → R-124), R-119 OP 1 (D-162 → R-123). Taken into seat
steps by the main session: R-125 OP 1 (5.5), 5 (5.18); R-131 OP 2 (5.4); R-137 OP 2 (5.17).

## 4. Unmeasured (`outcome.md` → `## Unmeasured`, every item)

| Ticket | Item | Points at |
|---|---|---|
| R-115 | "None: every change is checked by tests" | — (no item) |
| R-116 | the contract's run on real session files | no M-NN; steps 0.5 and 4.1 (no 5.x step; the section opens "None with an M-NN") |
| R-117 | no `## Unmeasured` section (OP 2: "Nothing here is `unmeasured`") | — (no item) |
| R-118 | a refused `main:deleted`/`main:unwatched` line reaching the phone after `main` returns | no M-NN ("no M-NN covers the alert itself"; M-10 is the gate's time); step 4.10 only, no 5.x step (ambiguous) |
| R-119 | a stuck recorded folder moved by the first daily prune after deployment | no M-NN; no seat step (row `Seat` `—`) |
| R-121 | the 120 s bound under real Pi and the bridge; a `limen` command alone keeps its timeout | step 5.21; no M-NN |
| R-048 | a job's message holds the project's `AGENTS.md` part (neither project has one) | M-01; no seat step |
| R-048 | no `AGENTS*` text from the isolated bridge; Claude Code still loads `CLAUDE.md`; the per-query log shows the binary | M-02; steps 5.8, 5.9 |
| R-048 | D-166's check: Pi starts, works and ends with the agent folder read-only; `--offline` changes nothing a job needs | no M-NN; no seat step named in the item (row `Seat` 5.8, 5.9) |
| R-049 | `claude` with `--ignore-scripts`; npm on root's `PATH`; Max login and `CLAUDE.md` with `["project"]`; a test hook not running | step 5.3; no M-NN |
| R-049 | Pi with the root-owned agent folder; coordinator and job on root's Claude Code; removal of the account's copies | steps 5.9, 5.20; no M-NN |
| R-050 | the coordinator's message smaller by two manual passages, larger by `AGENTS.md`/`CLAUDE.md` | M-01, M-13; no seat step |
| R-050 | one raw coordinator request with the new message, an isolated bridge, `settingSources` `[]` | M-02; no seat step |
| R-050 | interactive Pi with a root-owned agent folder, Herdr without `herdr-agent-state.ts`, `CLAUDE.md` followed and a checkout hook not running; reboot; `DISABLE_UPDATES`; jiti's time with its cache off | steps 5.4, 5.11, 5.20; no M-NN (the jiti part names no step) |
| R-050 | `PI_SIGNALLED` through `systemd-run --user --scope`; the start for the owning account; no git before the account check | step 5.4; no M-NN |
| R-051 | coordinator cache-read tokens per landed ticket (A-078) | M-03; 9.1 |
| R-051 | an idle coordinator wakes at a job's end, a busy one after its turn, the wake a custom entry | step 5.12; no M-NN |
| R-052 | the end-to-end handoff on Pi 1.5.1 under the bridge | steps 5.13 (and 5.5); no M-NN |
| R-053 | whether the model takes `Coordinator correction:` as a correction and `Limen notice:` as information | no M-NN ("M-05 … counts no steers"); no seat step in the item (`## State` attributes 5.14 to the section: ambiguous) |
| R-053 | delivery through Pi 1.5.1 and the bridge | step 5.14; no M-NN |
| R-053 | each job role's context message 11 bytes shorter | M-01 (through M-13's budget tests); no seat step |
| R-054 | a land touching an owner file is refused on the seat | step 5.23; no M-NN |
| R-055 | the account, token, entries, `install` and forced command; a publication after a land and a ticket commit; the `uncovered-commit` alert; each copy exists; the systemd side | steps 5.1, 5.15, 5.23; no M-NN (the systemd part names no step) |
| R-055 | gc of the clones over weeks; a real land between merge and marker published with no alert | no M-NN; no seat step |
| R-056 | `nft -c -f`, `systemd-analyze verify` of both units, the hosts Claude Code and Pi need beyond the list | step 5.16; no M-NN |
| R-056 | Pi's undici, Claude Code, git, gh and npm tunnel through the proxy; `NODE_USE_ENV_PROXY=1` under Node 24 | steps 5.16, 5.18; no M-NN |
| R-057 | the doorbell: setup with `PINS`, `limen github doctor`'s pin, state and lock lines | step 5.17; no M-NN |
| R-058 | whether the coordinator runs `github show` before acting, no GitHub text in its user messages | M-02 (once the module is on, G1.10); no seat step (row `Seat` `—`) |
| R-058 | GitHub's real `private` answer and a real comment in each kind of repository | no M-NN; no seat step ("a check of the GitHub module's deployment") |
| R-059 | a job stopped with no readable reset is resumed on the seat; resumes that stop again | M-11; no seat step |
| R-059 | the real answer's field names against the fixture; one request per 2 minutes | step 5.18; no M-NN |
| R-060 | whether an agent tries to schedule work, and what it does after the refusal | step 5.19; no M-NN |
| R-060 | the report and the alert on the seat | step 5.19; no M-NN |
| R-122 | `gh api` with the read-only token and `Actions: read`, from the sweep's unit through the proxy | step 5.22; no M-NN |
| R-122 | a failing check run rings once and wakes once; a passing one does neither | step 5.22; no M-NN |
| R-122 | the check wake in a live bridge session, once as `limen-wake` | M-02; step 5.22 |
| R-122 | the `gh` requirement passes on the seat | step 5.22; no M-NN |
| R-123 | a workspace prune that failed with `GIT_FAILED` for a later repository's folder succeeds | no M-NN ("no M-NN covers the prune itself"; M-10 the gate's time); no seat step (row `—`) |
| R-124 | refused `main:deleted` → `main` back → deleted again rings twice | no M-NN (M-10 only); no 5.x step (step 4.10 named as not covering it; row `—`) |
| R-125 | the line on the seat | steps 5.5, 5.18; no M-NN ("no M-NN fits") |
| R-126 | the real ACLs, `visudo`, unit verification, the timer, `poller.env`'s removal, deploy's units step after a failed tag | step 5.17 ("only if the GitHub module is connected"); no M-NN |
| R-127 | Pi's install path; module resolution and caches on root's Node 24; removal of the account's own Pi | steps 5.3, 5.10, 5.20; no M-NN |
| R-128 | the sweep service with the declared `PATH`; toolchains on root-owned paths; an owner-selected extension refuses `BAD_EXTENSION` | step 5.6 (first and third parts no step); no M-NN |
| R-129 | Pi's registry gives the rates under the bridge; `~/.limen/prices.json` written; `limen stats` shows a turn's cost above zero | step 5.18; no M-NN ("beside M-03, M-04 and M-07's tokens") |
| R-130 | each project's `limen init --drop-leftovers` after its coordinator runs through the start tool | step 5.4; no M-NN |
| R-130 | the coordinator pane's environment holds no `LIMEN_PACKAGE` | step 5.6; no M-NN |
| R-130 | the fixture's printed lead command not run with a real Pi | no M-NN; no seat step |
| R-131 | a real `/new` adds the second session id; `github resolve` refused outside, accepted in the coordinator; the doorbell prompts the registration's pane; `limen status` lists a leftover `LIMEN_COORDINATOR` | step 5.4; no M-NN |
| R-132 | the context message loses "Watched jobs"; size and budget | M-01, M-13 (stage close) |
| R-132 | A-033's scenario no longer occurs; owner touchpoints | M-08; 9.1 |
| R-132 | after a reboot, the context message first, the owed wake after | step 5.11 (D-156); no M-NN |
| R-132 | the alerts' account reads `coordinator.json`, `notify/…` and `limits.json` by their modes; Pi awaits `session_start` handlers in order (E-22) | no M-NN; no seat step (OP 7 ties the order to 5.11) |
| R-133 | messages, notices, digest, advisory and reminders read the copy; a published change reaches the next turn and session | M-02; step 5.23 |
| R-134 | the forced command over ssh with `/bin/sh` and `restrict,command=…` | steps 5.1, 5.15; no M-NN |
| R-134 | step 5.15's recovery in a scratch project (uncovered commit, alert, `hold`, sweep, `replay`, publication) | step 5.15; no M-NN |
| R-134 | the hold wake in a live coordinator under the bridge: once, after the context message, after a limit end | M-02; step 5.15 |
| R-135 | the forced command over ssh: `land-owner` reads the clone and writes the record | step 5.24; no M-NN |
| R-135 | step 5.24 in a scratch project, with the refusals of a wider change and a too-large owner file | step 5.24; no M-NN |
| R-136 | no `## Unmeasured` section (OP 3: "Nothing here is `unmeasured`") | — (no item) |
| R-137 | the poller reads the github switch from the copy with none of its old rights | step 5.17; no M-NN |
| R-137 | step 5.1's `limen migrate --dry-run` lists drifting owner files and switches, none once committed | step 5.1; no M-NN |
| R-137 | a published `limits.json` change reaches a running job and the coordinator; a checkout edit reaches none | M-02; step 5.23 |

Flagged, no M-NN and no seat step: R-119; R-048 item 3; R-053 item 1 (ambiguous); R-055 item 2; R-058 item 2; R-123;
R-124; R-130 item 3; R-132 item 4 (9 items). R-116 and R-118 name only stage-4 or every-tag steps (0.5, 4.1, 4.10).
M-NN named: M-01 (R-048, R-050, R-053, R-132), M-02 (R-048, R-050, R-058, R-122, R-133, R-134, R-137), M-03 (R-051),
M-08 (R-132), M-11 (R-059), M-13 (R-050, R-132).

## 5. New codes and wordings listed for the gate

No stage-5 `outcome.md` has a section of words or codes for the gate. The tickets and `## State` name these for Adrian
or the gate:

| Ticket | Source | Code or wording | State at `HEAD` |
|---|---|---|---|
| R-057 | `ticket.md` → Decision 11 (c) (night default, D-176 (2)) | `GITHUB_CLAIM_REFUSED` (refused): `the poller refused claim <id> and handed it to no coordinator, so no job starts for it; the App's comment on GitHub gives the reason` (`src/integrations/github-claims.ts:266`); `GITHUB_STATE` (environment): `this account cannot read <state>, …` (`src/integrations/github-copy.ts:37`) | confirmed by D-176 (2) |
| R-059 | `ticket.md` → Decision 6 (night default, D-176 (2)) | the header `Usage not read (N); a job stopped with no reset time waits for the hourly rule until each is fixed:` | confirmed by D-176 (2) |
| R-122 | Decision 7 (night list) | two new phone alerts `check:unread` (15 failed reads in a row) and `check:failed` (a failed SHA) (`seat/alerts.ts:239`, `:247`) | as written; unconfirmed |
| R-122 | Decision 11 (night list) | `gh` a declared system requirement: `limen init` and the coordinator's start refuse without it | as written; unconfirmed |
| R-134 | Decision 14 (night list) | `HELD_COMMIT` (refused, `next` `limen abandon <id>`): `land refused: <branch> holds <commits>, which a hold moved off <target>: …` (`src/job/landing.ts:664`) | as written; unconfirmed |
| R-134 | Decision 10 (night list) | the trailer `Limen-Command: replay <original>` | as written; unconfirmed |
| R-051 | OP 2 (gate list) | the owner's toast and Herdr notification still say `done; next step: land it` | unchanged |

New error codes in the code, `a0.4.1` → `HEAD`. The declaration module is `src/outcome.ts` (`LimenError`, `refused`,
`usageError`, `environmentError`); it declares no list of codes, so codes are collected as quoted `UPPER_SNAKE` strings
in `src`, `hook`, `seat`, `bin` used as a code (first argument of a constructor or `code:`), each commit by
`git log -S`. 261 quoted strings at `a0.4.1`, 350 at `HEAD`; the rest of the 89 new ones are constants, test knobs and
environment names (`LIMEN_COPY_ROOT`, `LIMEN_ENGINE_DIR`, `LIMEN_PROC_ROOT`, `LIMEN_ROOT_TOP`, `LIMEN_GITHUB_SETTINGS`,
`PI_CODING_AGENT_DIR`, …), not codes.

| Code | Ticket (commit) | Class and message at `HEAD` | Named in |
|---|---|---|---|
| `JOB_AGENT_FOLDER` | R-048 (`ef02c7b`) | environment; `the job agent folder <folder> <problem>; …` (`src/platform/job-agent-folder.ts:163`) | R-048 Dev 2, 5, 7 |
| `ENGINE_VERSION` | R-049 (`ae6504b`) | environment; `<package> in root's install is <v> (<file>), and Limen supports <v> only. Root installs <v> with <ENGINE_SETUP>.` (`src/platform/requirements.ts:95`) | R-049 Dev 5 |
| `ENGINE_UNSAFE` | R-049 (`ae6504b`) | environment; `<name> <path> is not root's alone: …` (`src/runtime/engine.ts:143`) | R-049 Dev 5; R-050 Decision 15 |
| `COORDINATOR_LIVE` | R-050 (`9139353`) | refused; `the coordinator of <root> runs: pid <pid>, started at <t>…; a project has one coordinator` (`src/runtime/coordinator-registration.ts:144`) | R-050 Decision 14 |
| `HANDOFF_CHANGED`, `NO_HANDOFF` | R-052 (`309642b`) | refused; `<path> changed after the session that wrote it: …`; `no handoff note in <folder>` (`src/project/handoff-archive.ts:173`, `:142`) | R-052 Dev 3 |
| `BAD_HANDOFF_NAME` | R-052 (`309642b`) | usage; `<name> is no file name of <folder>: an archive is named by its UTC time, …` (`handoff-archive.ts:135`) | R-052 Dev 3 |
| `STEER_REVIEWER` | R-053 (`420a193`) | refused; `<id> is a review job, which takes no steer, …` (`src/job/steer-delivery.ts:40`) | R-053 Decisions |
| `OWNER_FILES` | R-054 (`36153af`) | refused; `land refused: <branch> changes <n> owner file(s), which change only through the owner channel: …` (`src/job/landing.ts:690`) | R-054 Decision 1, Dev 7 |
| `GITHUB_CLAIM_REFUSED`, `GITHUB_STATE` | R-057 (`c21d4db`) | above | R-057 Decision 11 (c) |
| `GITHUB_PIN` | R-057 (`c21d4db`) | environment; `<pin path> holds no owner/repo; root writes it with <setup> --pin …` (`src/integrations/github-review.ts:71`) | R-057 Dev 13 ("declared nowhere") |
| `GITHUB_PIN_MISMATCH` | R-057 (`c21d4db`) | refused; `origin names <repo>, but root's pin for this project names <pin>; …` (`github-claims.ts:597`) | no stage-5 `ticket.md` or `outcome.md` names it (not checked line by line beyond the sections read) |
| `USAGE_UNREADABLE` | R-059 (`bd9c431`) | environment; `cannot read <path>: <reason>` (`src/project/provider-usage.ts:63`) | R-059 Dev 3 |
| `FOREIGN_LISTING_FAILED`, `REPORT_UNREADABLE` | R-060 (`cb1865c`) | environment; `<what> could not be listed: …`; `cannot read <path>: …` (`src/runtime/foreign-work.ts:119`, `:220`) | R-060 Dev 2; OP 9 |
| `GITHUB_SETTINGS` | R-126 (`8d3c8c9`) | environment; `the poller's settings file <path> <problem>; as root, run <setup> again, …` (`src/integrations/github-settings.ts:113`) | R-126 Dev 1 |
| `PRICES_UNREADABLE`, `PRICES_NOT_RECORDED` | R-129 (`5428d7c`) | environment; `cannot read <path>: …` (`src/project/model-prices.ts:64`); `<message>; the failure could not be kept: …` (`hook/communication.ts:322`) | R-129 Dev 1 |
| `NOT_COORDINATOR` | R-131 (`57b48e9`) | refused; `the project <root> has no live registered coordinator, whose session alone may run this; start one with …` (`coordinator-registration.ts:172`) | R-131 Dev 4 (replaces `GITHUB_NOT_COORDINATOR`) |
| `GITHUB_NO_COORDINATOR` | R-131 (`57b48e9`) | refused; `the project <root> has no live registered coordinator to prompt; …` (`src/integrations/github-coordinator.ts:53`) | R-131 Dev 4 |
| `NO_PUBLISHED_COPY` | R-133 (`2a38b30`) | environment; `no published copy of the project <root>: …` (`src/project/published-copy.ts:210`) | R-133 Decisions 3, 6, 10; R-137 Dev |
| `HELD_COMMIT`, `HELD_BRANCH_MISSING`, `MAIN_NOT_CHECKED_OUT`, `REPLAY_CONFLICT`, `REPLAY_PATCH_ID` | R-134 (`1ae66fd`) | refused (`src/job/landing.ts:664`; `src/project/replaying.ts:131`, `:139`, `:260`, `:269`) | R-134 Dev 2, 6, 12; Decision 14 |
| `BAD_HELD_BRANCH` | R-134 (`1ae66fd`) | usage; `<branch> is no held branch: …` (`replaying.ts:123`) | R-134 Dev |
| `HOLD_NOT_ON_MAIN`, `HOLD_COPY_OFF_MAIN`, `HOLD_UNCOMMITTED`, `HELD_BRANCH_TAKEN` | R-134 (`1ae66fd`) | environment; `the hold of <sha> waits: …` (`src/runtime/hold-step.ts:147`, `:110`, `:162`, `:185`) | R-134 Dev 2, 6, 12; OP 4 |
| `OWNER_NOT_ON_MAIN`, `OWNER_UNCOMMITTED`, `OWNER_COMMIT_MISSING`, `OWNER_OFF_MAIN`, `OWNER_CONFLICT` | R-135 (`7c66f7d`) | environment; `the owner change <sha> waits: …` / `the owner changes wait: …` (`src/runtime/owner-step.ts:276`, `:291`, `:168`, `:237`, `:223`) | R-135 Dev 5, 8 |

Usage poller failure codes (`seat/usage-poll.ts`, `PollFailure`, exit 3 or 4, not `LimenError`), all R-059 (`bd9c431`):
`ENDPOINT_UNREACHABLE`, `ENDPOINT_STATUS`, `ANSWER_INVALID` (exit 3); `TOKEN_REFUSED`, `NO_CREDENTIALS`,
`CREDENTIALS_UNREADABLE`, `NO_TOKEN`, `TOKEN_EXPIRED` (exit 4). R-059 OP 6 names `ANSWER_INVALID`.

Codes written as unquoted line prefixes of seat tools, new since `a0.4.1` (no quoted string, so outside the count
above): `USAGE_UNWRITTEN` (R-059 Dev 2; `seat/usage-poll.ts:120`), `COORDINATOR_ACCOUNT` and `PI_SIGNALLED` (R-050
Decisions 15, 16; `seat/coordinator.ts:232`, `:148`), `BAD_PROJECT_ROOT` (class 2) and `COORDINATOR_AGENT_FOLDER`
(class 4) (`seat/coordinator.ts:187`, `:262`; named in no ticket text).

Gone from the code: `GITHUB_NOT_COORDINATOR` (R-131), `NO_PATH` (R-128), `UNSAFE_PI_SESSION_ID` (R-132); also the
environment names `LIMEN_COORDINATOR` (R-131), `LIMEN_PACKAGE` (R-130), `LIMEN_WAKE_FALLBACK_MS` (R-132),
`LIMEN_GITHUB_APP_ID`, `LIMEN_GITHUB_PROJECTS_FILE`, `LIMEN_GITHUB_WORKER_UID` (R-126) and the constant `PROJECT_FILES`
(R-054). Existing codes reused in new places, not new: `CHECKOUT_BEHIND`, `STATE_CHANGED` (R-134), `GITHUB_CONFIG`
(R-057 Dev 13: "declared nowhere"), `GITHUB_NO_CLAIM` (R-057 Dev 1).

Other new user-visible texts in the tickets, not listed for the gate (for reference): R-053 the prefixes `Coordinator
correction:` and `Limen notice:`; R-055 the reasons `uncovered`, `owner-files`, `diverged`, the alerts
`uncovered-commit` and `publish:failed`, the trailer `Limen-Command: <command> <argument>` (D-182 (2), Adrian's);
R-058 "content withheld", Dev 8's visibility line, Dev 3's `github show` help; R-060 the alert `seat
unattributed-engine <pid>`, `No report of foreign work yet; …`, `found foreign work: …`; R-125 the status line without
"Koszt" and its second line (D-178 (5), (6), Adrian's); R-129 the `unpriced` line, the cost format `$1,836.13`;
R-132 the summary `Limen jobs: <n> finished jobs have wakes no coordinator heard, oldest first. …` and the alert
`<project> no-coordinator <job id>` (OP 5: new agent-register texts, T-13); `limen watch`, `unwatch` and `steer
--running` removed (exit 2); R-133 the status lines `NO_PUBLISHED_COPY: <link> … see deployment step 5.1`; R-135
replay's line `left <sha12>: land-owner: …`; R-136 `limen group publish` → `limen group share` (old form exit 2),
`.publishing-` → `.creating-`; R-137 messages naming "the published copy's .agents/limen/limits.json", the help with no
copy (every module `[off]`, exit 0).

## 6. Findings closed (`plan.md` → `## Tickets` → Sources)

| Ticket | A-NNN | Other sources |
|---|---|---|
| R-115 | A-041 | H-12, D-146 |
| R-116 | — | T-31, T-32, T-02, T-25, D-119, D-146 |
| R-117 | A-051 | D-146 |
| R-118 | A-006 | D-110, D-146 |
| R-119 | A-093 | D-139, D-146 |
| R-121 | — | T-34, D-153 |
| R-048 | A-025 | E-3, E-4, E-15, D-005, D-017 |
| R-049 | A-025 | T-12, T-32, D-017, D-178 |
| R-050 | A-033, A-029, A-025, A-094, A-095, A-096 | T-24, D-017, D-178, D-179, D-181 |
| R-051 | A-008, A-078, A-034 | T-16, E-16, D-179 |
| R-052 | A-009, A-034, A-047 | D-180 |
| R-053 | A-028 | D-179 |
| R-054 | A-011, A-095 | §2, D-181 |
| R-055 | A-006 | T-22, §7, D-181, D-182, D-184 |
| R-056 | A-004 | G2, D-175 |
| R-057 | A-003, A-062, A-063, A-018 | — |
| R-058 | A-007, A-026 | D-184 |
| R-059 | A-016, A-047 | D-165, D-174 |
| R-060 | A-029 | T-42 |
| R-122 | A-006 | D-154, G2, D-184 |
| R-123 | A-093 | D-146, D-162 |
| R-124 | A-006 | D-110, D-146, D-168 |
| R-125 | A-047, A-067 | D-174, D-178 |
| R-126 | A-047 | D-010, D-052, D-107, D-174 |
| R-127 | A-025 | T-12, D-017, D-178 |
| R-128 | A-025 | T-01, T-12, D-107, D-178 |
| R-129 | — | §2, T-32, D-174, D-178 |
| R-130 | A-025 | D-178, D-179 |
| R-131 | A-061 | §2, D-052, D-179 |
| R-132 | A-033, A-016, A-066 | D-156, D-179 |
| R-133 | A-011, A-096 | T-03, D-181, D-185 |
| R-134 | A-006 | T-22, D-182, D-184 |
| R-135 | A-006 | §2, T-10, D-182 |
| R-136 | — | T-18, D-181, D-184 |
| R-137 | A-011 | T-03, D-181, D-185 |

Distinct: A-003, A-004, A-006, A-007, A-008, A-009, A-011, A-016, A-018, A-025, A-026, A-028, A-029, A-033, A-034,
A-041, A-047, A-051, A-061, A-062, A-063, A-066, A-067, A-078, A-093, A-094, A-095, A-096 (28). Shared: A-006 (R-118,
R-055, R-134, R-135, R-122, R-124), A-025 (R-048, R-049, R-050, R-127, R-128, R-130), A-047 (R-052, R-059, R-125,
R-126), A-011 (R-054, R-133, R-137), A-033 (R-050, R-132), A-029 (R-050, R-060), A-034 (R-051, R-052), A-093 (R-119,
R-123), A-095 (R-050, R-054), A-096 (R-050, R-133), A-016 (R-059, R-132). Also sources of an earlier ticket: A-004
(R-087), A-006 (R-106), A-016 (R-097, R-029, R-034), A-018 (R-019), A-029 (R-026, R-107), A-041 (R-043), A-051 (R-038,
R-039, R-110), A-061 (R-087), A-066 (R-033, R-109), A-078 (R-098), A-093 (R-113); of a later one: A-004 (R-078, stage
8), A-029 (R-077, stage 8), A-034 (R-072, stage 7). Found during stage 5 and fixed in it: A-094 (D-179 (2)), A-095
(D-179 (3)), A-096 (D-181 (4)).

`## Problem` against the row: R-049's Problem also names A-095 (D-179 (3)), R-055's A-011 (a), R-131's A-033's identity
part, R-060's A-066 (the bell's list), none in their rows; R-118's row names A-006 and R-125's A-067, which their
Problem does not; R-122's Problem names no A-NNN (the row has A-006). Other fixes named in a Problem: R-116 R-038 OP 3,
5, 6, 8, R-047 OP 3 and R-120's review note 3; R-115 R-043 OP 6, 7 and R-046 OP 8; R-117 R-046 OP 10; R-118 R-106 OP
8; R-119 R-113 OP 4; R-050 R-044 OP 7; R-126 R-044 OP 9 and R-033 OP 6; R-128 R-034 OP 5; R-134 Decision 11's "new
defect of R-055" (no A-number).

## 7. Deployment steps of stage 5 (`plan.md` → `## Deployment` → After stage 5 (a0.5.0))

| Step | Title (one line) | Tickets named |
|---|---|---|
| 5.0 | Deploy a0.5.0 by 0.1–0.3 with the full SHA from gate 5.5; no coordinator start or spawn until 5.1's `install` makes the copies | R-133 |
| 5.1 | Accounts: the owner channel account with a forced command, the write token moved, a read-only token for the agents; the last hand push; `limen migrate --dry-run` lists no drift; `install --account`; `/bin/sh` and `restrict` | R-055, R-137, R-134 (Decision 11) |
| 5.2 | Extend the ruleset of 3.11 where a project has one: push only from the owner channel's identity | R-055 |
| 5.3 | Root-owned installs by `seat/engine-setup.ts install` (Pi 1.5.1, bridge 5.0.3, latest Claude Code) and the start script; `~/.claude/` read before, the login and `CLAUDE.md` after | R-049, R-050 (D-178 (3), D-189, D-179 (3)) |
| 5.4 | Coordinators start only through the start script; a second start refuses; Pi without its agent folder; Herdr without its extension; `--drop-leftovers`; `github resolve`; the poller reads `coordinator.json`; `CLAUDE.md` followed, a checkout hook not run | R-050, R-130, R-131 (D-179, A-096, D-181 (4)) |
| 5.5 | Remove the old seat extensions (`coordinator-handoff.ts`, the `statusline.ts` link and its shared cache) | R-049, R-125, R-052 |
| 5.6 | `limen` and `node` resolve to root-owned paths in the coordinator pane, `LIMEN_PACKAGE` unset; the toolchains within the sweep's `PATH` | R-050, R-128 |
| 5.7 | The agents' account is not in `adm` or `systemd-journal` | — |
| 5.8 | An isolated job quotes `CLAUDE.md`'s first "Real data" rule and the project's `AGENTS.md` | R-048 |
| 5.9 | The per-query log shows the pinned Claude Code binary and its version | R-048 |
| 5.10 | The jiti cache path, Node's compile cache and a job's `-e` module resolution | R-127 |
| 5.11 | Reboot: Herdr restores the pane, the start script registers it; the context message first, the owed wake after | R-050, R-132 (R-039 OP 1, D-156) |
| 5.12 | An idle coordinator wakes at a job's end, a busy one after its turn; the wake a custom entry | R-051 |
| 5.13 | The handoff tool at a threshold; the new session's pointer; `limen handoff show` | R-052 |
| 5.14 | A steer reaches a worker with its prefix; a steer to a review job refuses | R-053 |
| 5.15 | The owner channel publishes after a land and a ticket commit; an uncovered commit alerts and `hold` recovers it | R-055, R-134 (the hook on `main` with R-065) |
| 5.16 | The nftables rule and the proxy; the domain list grown by measurement; two checks for gate 5.5 (R-056 OP 4, 5) | R-056 |
| 5.17 | The GitHub module, only if connected: root's pin, `limen github doctor`, `seat/github-setup.ts`, the poller's old rights removed | R-057, R-126, R-137 (D-170) |
| 5.18 | The status line in coordinators only; the shared usage poller; `usage.json`'s `readAt`; a turn's cost above zero | R-125, R-059, R-129 |
| 5.19 | `crontab -e` refused; a hand-made timer appears in the sweep report | R-060 |
| 5.20 | After the migration: root-owned Claude Code, `DISABLE_UPDATES=1`, the account's copy removed | R-049, R-050 (D-017) |
| 5.21 | A `sleep 20` loop in the coordinator's Bash ends at 120 s; a `limen` command keeps its timeout | R-121 (D-153) |
| 5.22 | Synchronizer's Windows workflow on `main`; `Actions: read`; a failed check run rings and wakes once on a scratch repository | R-122 (D-154) |
| 5.23 | Each project's copy exists, readable and not writable; an owner-file land refused; a published change reaches the next turn and session | R-054, R-055, R-133, R-137 (A-037, D-181) |
| 5.24 | Adrian's `land-owner` on a scratch project: merged by the next sweep and published; wider changes and too-large files refused | R-135 (D-182 (3)) |

Named by a step: 26 tickets. Not in a 5.x step: R-115, R-116, R-117, R-118, R-119, R-123, R-124, R-136 (Seat column
`—`, R-116's `0.5`) and R-058 (Seat column `—`; its `## Unmeasured` names M-02 and "a check of the GitHub module's
deployment"). Seat column against the steps: R-049's row omits 5.5, R-050's 5.3, R-133's 5.0, R-134's 5.1, R-137's 5.1
and 5.17, which those steps name. Steps 0.1–0.7 apply to every tag (from a0.5.0 0.3 restarts the coordinator through the
start script, R-050; 0.2 checks the nftables rules with `nft -c -f`, R-056).

## 8. Night questions (`adrian-rebuild/.night/questions.md`)

47 questions (Q-1–Q-13, Q-42, Q-43, Q-91, Q-104, Q-105, Q-122, Q-123, Q-129–Q-155); none open (44 with `Status:
resolved`; Q-11, Q-12, Q-13 keep `Status: open` in their first line and end with `Resolved: plan.md → D-065`, as the
earlier inventories noted). Stage 5's are 29, each resolved:
- Q-122 (R-118; night of 2026-11-30/12-01, run 1, about 23:30): R-118 OP 1 → "Status: resolved 2026-12-01 (D-168;
  R-124 `ready`)".
- Q-123 (header R-123; same night, about 00:30): the reviewer's effort after D-161 (c) → resolved 2026-12-01 (D-169).
- Q-129 (R-059; by day, `limen-rebuild-58`, about 02:00): R-059's split → resolved (D-174).
- Q-130 (R-056; by day, `limen-rebuild-58`): the proxy → resolved (D-175).
- Q-131 (R-056; the night of D-173, about 08:25, the night ended `failed-twice`): R-056's gate → resolved (D-176 (1)).
- Q-132–Q-135 (R-049) and Q-136–Q-137 (R-125) (by day, `limen-rebuild-59`): → resolved (D-178; Adrian's own answers to
  Q-135 and Q-136, the rest as recommended).
- Q-138–Q-143 (R-050; by day): → resolved (D-179).
- Q-144 (R-052; by day): → resolved (D-180).
- Q-145–Q-150 (R-054; by day): → resolved (D-181).
- Q-151–Q-155 (R-055; by day): → resolved (D-182; "by D-183 such a question no longer" reaches Adrian).

The other stage-5 questions were asked by day in the conversation and are not in the file; each has its decision:
Q-106–Q-108 (gate 5.4, D-144–D-146), Q-109–Q-121 (stage 4's seat deployment and 4.8, D-147–D-159; among them Q-115 →
D-153 made R-121 and Q-116 → D-154 made R-122), Q-124 (R-057, D-170), Q-125 and Q-126 (R-124, D-171, D-172), Q-127
(replaced by Q-128, D-173). D-160–D-167, D-177 and D-183–D-195 answer no numbered question in the file. After D-183
and D-186 no question went to the file: the nights of 2026-12-02 and 2026-12-02/03 ended with none ("every point of the
night passed D-186's test as the session's to settle", `## State`).

## Counts

| Category | Total |
|---|---|
| 1. Settled points and night defaults | 146 numbered `## Decisions` entries labelled "settled by the session under D-183" (or D-183 and D-186) in 21 tickets (plus R-060 Decision 8, unlabelled but listed by `## State`); none confirmed by Adrian, none overturned; 15 of them on the State night list (14 lines). Plan level: D-184 (1)–(7), D-185 (1)–(3), D-188, D-189, D-191, unconfirmed. Night defaults: 4 items in 2 tickets (R-057 Decision 11 (b), (c); R-059 Decisions 6, 7), all confirmed by D-176 (2) |
| 2. Items for gate 5.5 or Adrian | in the tickets' text: 8 open points of 6 tickets named for gate 5.5 (R-049 OP 6; R-050 OP 5, 6; R-051 OP 4; R-054 OP 5; R-056 OP 4, 5; R-130 OP 2), 4 entries for Adrian since decided (R-118 OP 1, R-119 OP 1, R-057 Decision 11, R-059 Decisions 6–7), R-050 Decisions 1–7 and 14; `## Out of scope` 0; (A) 0; step 5.16 names 2; the State draft lists 57 open points of 17 tickets and 9 `## Unmeasured` sections, and leaves out R-118, R-121, R-123, R-048, R-057, R-059 (named by earlier State entries), R-050 OP 5–6, R-056 OP 4–5 and R-055 |
| 3. Open points | 171 in 35 `outcome.md`: (a) 59, (b) 32, (c) 80; of the (b), 21 name a stage-5 ticket (20 closed by it, R-132 OP 5 unverified) and 11 a later one (R-082 8, R-083, R-063, R-062); 22 points closed by a later stage-5 ticket (2 more partly), 2 (a) taken by Adrian's decisions (R-118 OP 1, R-119 OP 1), 4 (a) taken into seat steps; R-133 OP 1 ambiguous |
| 4. Unmeasured | 59 items in 32 tickets (R-115, R-117, R-136 none); 45 name no M-NN, 9 of them no seat step either; R-116 and R-118 name only steps 0.5, 4.1, 4.10 |
| 5. New codes and wordings | 7 texts named for Adrian or the gate (2 confirmed by D-176 (2)); 37 new `LimenError` codes, 8 usage-poller codes and 5 unquoted seat-tool codes (50); 3 codes gone |
| 6. Findings (A-NNN) | 50 references, 28 distinct; R-116, R-121, R-129, R-136 none; A-094, A-095, A-096 found in stage 5 |
| 7. Deployment steps | 25 (5.0–5.24), 24 naming tickets; 26 tickets named; 9 tickets in no step |
| 8. Open night questions | 0 of 47 (stage 5: 29 in the file, all resolved) |
