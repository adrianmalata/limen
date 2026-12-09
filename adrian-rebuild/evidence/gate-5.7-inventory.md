<!-- PL: Inwentarz do bramki 5.7 (zamknięcie etapu 7 przebudowy Limena, tag a0.7.0 jeszcze nie założony), zebrany
tylko do odczytu przy `HEAD` `a8f26f7f` z plików `ticket.md`, `review.md` i `outcome.md` 33 ticketów etapu 7, z
`plan.md` (D-229–D-245, `## Tickets`, `## Deployment` → After stage 7, `## Measurement`, `## State`), `state-log.md`,
`audit.md` i `.night/questions.md`; służy sesji głównej do podsumowania bramki dla Adriana i niczego nie rozstrzyga.
Stan: 124 punkty rozstrzygnięte przez sesje w 27 ticketach (żadnego nie potwierdziła późniejsza decyzja Adriana,
żadnego nie uchylił), 33 domyślne decyzje nocne w 8 ticketach (wszystkie wysłane Adrianowi, bez odpowiedzi), 147
otwartych punktów ((a) 28, (b) 23, (c) 96) i 6 uwag recenzji poza nimi, 57 pozycji `unmeasured` (20 bez M-NN), 39
nowych kodów błędów i 5 usuniętych, 19 znalezisk A-NNN, kroki 7.0–7.11 z tym, co tickety każą w nich dodać, i żadnego
pytania nocnego etapu 7. -->

# Gate 5.7 inventory (stage 7)

Read at `HEAD` `a8f26f7f` (branch `adrian-rebuild`, 2026-12-09), read-only. The working tree also holds two untracked
files of another session, `evidence/context-size-a0.7.0.md` and `evidence/gate-time-a0.7.0.md`, not read here.

Sources:
- `adrian-rebuild/R-NNN-<slug>/` (`ticket.md`, `review.md`, `outcome.md`) of the 33 stage-7 tickets: R-067, R-069,
  R-070–R-076, R-138, R-145, R-169, R-171–R-191. Four read-only subagents extracted them, eight or nine tickets each.
  The main inventory spot-checked their claims against the files, `git log` and `git grep`.
- `plan.md`:
  - `## Decisions` from D-229 to D-245 (the last entry);
  - `## Stages` (Stage 7, the cost table);
  - `## Tickets`: the 33 stage-7 rows and the notes placed during stage 7. These are the blocks "Notes seen on the seat
    at a0.6.1", "Notes of R-067", "of R-075", "of R-071", "of R-073" and "of R-138" (lines 4858–4914), the R-076 note
    from R-072 (line 4396) and the R-178 note from R-177 (line 4638);
  - `## Deployment` → After stage 7 (a0.7.0), steps 7.0–7.11;
  - `## Measurement`, `## System requirements`, `## State` (the entry of `limen-rebuild-97` and `Next`).
- `state-log.md` from gate 5.6's decision (line 7482) to its end (line 8319). This includes the "Gate 5.7 summary,
  draft" at lines 8281–8295.
- `audit.md`: the sections of the findings the stage-7 rows name, and A-101–A-107.
- `.night/questions.md` (untracked).

Checked against the code: quoted `UPPER_SNAKE` and single-word upper-case strings in `src`, `hook`, `seat` and `bin`
at `a0.6.1` (`fa6d7832`) and `HEAD`, with the first commit of each change found by `git log -S`. Also bare words, to
catch codes written inside message text.

Not read: the `## Proof` and `## Fails before` sections beyond greps, `evidence/inventories/`, and anything under
`adrian-rebuild/tools/`.

Shorthand:
- "OP n" is `outcome.md` → `## Open points` item n. Unnumbered bullets are numbered by order.
- "Rk nn" is `review.md` → Round k note nn.
- "(n)" is `ticket.md` → `## Decisions` item n.
- Session names are shortened to `-NN` for `limen-rebuild-NN`.

## 1. Points settled by sessions and nights (D-183, D-186) that Adrian may overturn

Each `ticket.md` → `## Decisions` item counts if it is labelled settled by a session or a night under D-183, or under
D-183 and D-186, and is not a night default (section 2). Not counted:
- Adrian's answers (D-244, D-245, D-240);
- review dispositions labelled only D-053 (2);
- gate-failure entries labelled protocol step 4 or D-220 (4);
- entries labelled only "D-243 settles" or D-092.

"Listed" names where a source records that the item went to Adrian. "Confirmed" names a later decision of Adrian's
that confirms it.

- R-169 · `-87`, 2026-12-07 · (1): a link anywhere on the path, a `..` part and an absolute path are BAD_DATA through
  `refusedValue`, no new code. Listed: no record. Confirmed: none.
- R-171 · `-87` · (1): a missing working folder is `GIT_FAILED` (exit 4), checked before the spawn, so neither the
  retry nor the fallback runs. Listed: no. Confirmed: none.
- R-172 · `-87` · three items:
  - 1: a bus policy and a socket ACL set by a unit bound to resolved;
  - 2 (`BLOCKED`): (1) the ACL entry names the uid, so lines fit 100; (2) uninstall reads the uid from the installed
    unit, and a missing socket on `setfacl -x` is no failure;
  - 4 (round 2 `BLOCKED`): option (c), only the lines R-172 writes or lengthens fit 100.
  - Not counted: 3 (review dispositions, D-053 (2)). Listed: no. Confirmed: none.
- R-173 · `-87` · (1): one listed name and one pattern bounded to `\d{1,3}`; neither a root fetch nor
  `*.blob.core.windows.net`. Listed: no. Confirmed: none.
- R-174 · `-87`, `-88` · two items:
  - (1): the exemption shares `callTimeout`'s predicate;
  - (2): M-05 keeps its definition.
  - Not counted: (3) (D-053 (2)). Listed: no. Confirmed: none.
- R-175 · `-87` · two items:
  - (1): a refusal, all seven proxy names required, exit 4, the rules file's presence the sign;
  - (2): the docs lists name the check (D-183, made under D-053 (2)).
  - Listed: no. Confirmed: none.
- R-176 · `-88` · two items:
  - (1): cutting the slow step, or 5.10's bound, is a ticket filed from 7.9's numbers;
  - (2): one process mark per hook plus one custom entry, no record field.
  - Not counted: (3) (a review finding accepted). Listed: no. Confirmed: none.
- R-138 · `-94`, 2026-12-08 · eight items, labelled "Adrian's to overturn":
  - (1)–(6) (D-183 and D-186): `SIGNAL_MIN` 3; "rounds above a threshold" means rounds at the limit; cost by ISO week
    (the last 8, at least 3 lands); a standing `abandoned`; no land for a question after its ticket's last land; a
    damaged question file goes on `Not read`;
  - (7)–(8) (`BLOCKED`, D-183): a steer's origin from the `text` prefix (`ORIGIN_PREFIX`); the implementer's other
    plans.
  - Listed: no. Confirmed: none.
- R-072 · `-89`, 2026-12-07 · ten items, (1)–(9) and (14), D-183 and D-186:
  - one file per entry in `.limen/decisions/`, with `D-NNN` ids per project;
  - the session from `PI_SESSION_FILE`, checked against the registration and read whole;
  - any owner message of the session counts, matched exactly as `limen answer` matches;
  - the decision text in plain English, the quote in the owner's words;
  - a date entry stays active through its day, `ticket-done` only with a ticket scope, `--scope` and `--until`
    required;
  - `--supersedes` and `--revokes`;
  - `limen status` lists the active entries;
  - `rule`'s refusal names `limen decide`.
  - Listed: no. Confirmed: none.
- R-179 · `-94` · (1)–(4), D-183 and D-186, "Adrian's to overturn":
  - the list goes with a run only when it changed (the digest's rule);
  - `Owner decisions: none active.`;
  - `## Owner decisions` in a ticket job's task;
  - the handoff item goes.
  - Listed: no. Confirmed: none.
- R-075 · `-90` · (1)–(5), D-183 and D-186:
  - the migration is part of `limen migrate`'s tickets step, in its one commit;
  - only planned and active pairs become requests;
  - Limen's fixed English, asked on the pair's day;
  - requests are written before the commit, with dedup;
  - Picture's `needs-adam` pins go now.
  - Listed: no. Confirmed: none.
- R-145 · `-91` · (1)–(6), D-183 and D-186:
  - D-204's inventory;
  - days in the front matter, times from the records;
  - `estimate:` as `<n>h` or `<n>d`, fixed once committed;
  - `ask --ticket` is optional;
  - `ticket commit` refuses a hand-made `active/` folder (R-065 OP 6);
  - the committer's day for `opened:` (R-140 OP 5).
  - Listed: no. Confirmed: none.
- R-073 · `-94` · five items:
  - block 2, (1)–(4) (D-183, from D-244 (16), "Adrian's to overturn"): no copy, no parenthesis; blocks compared per
    Q-NNN against the branch's newest entries; the types `limen-footer` and `limen-question`; the Done window from the
    owner's last message;
  - block 3, (5) (D-183, a gate fix): `tools/role-context.mjs`'s stub gains `registerEntryRenderer`.
  - Not counted: block 1, D-244's answers. Listed: no; only Deviation 2's small forms ("listed to Adrian",
    `state-log.md:8077–8079`). Confirmed: none. D-244 says the technical points were shown with the sheet, and
    Adrian's "wszystko zgodnie z rekomendacjami" answered the sheet; D-244 keeps them "Adrian's to overturn".
- R-069 · `-88` · four items:
  - (1)–(3) (D-183): the ticket key is its number; the round is stored in the record, a first worker is r1; at the
    limit the wake says so, and `next` is a ready request until R-178;
  - round 2 `BLOCKED` (D-183): `ticketRounds` rethrows BAD_DATA with the move-aside step, `next` null.
  - Not counted: round 1's (a)–(c) ("the main session's reading", no D-183). Listed: no. Confirmed: none.
- R-177 · `-91` · (1)–(4), D-183 and D-186:
  - a continued reviewer reviews its parent's candidate against its parent's criteria;
  - `AC-tests` is asked every time (`taste.md` → T-06 amended);
  - the previous review is found by ticket number, and a FAIL's `met` counts;
  - the carry-over is decided at spawn and recorded.
  - Listed: no. Confirmed: none.
- R-178 · `-92` · (1)–(8), D-183, "Adrian's to overturn":
  - an escalation is a question of kind `escalation`;
  - owner-channel `round` and `abandon`; abandon drops the ticket;
  - the limit is `maxReviewRounds` plus the rounds resolved;
  - land reads no escalation;
  - `REVIEW_GIVEN` for a continue of a reviewer with a verdict;
  - four flags;
  - `ROUNDS_LEFT`, and one open escalation per ticket (`ESCALATED`);
  - a project wake of kind `escalation`.
  - Listed: no. Confirmed: none.
- R-070 · `-89` · nine items, D-183:
  - (1)–(8):
    - `review-<round>-<token>.md` for a second reviewer;
    - a runner in its own scope, with `filing` pending;
    - the wake waits for the filing;
    - the filer refuses off `main`, and the sweep retries;
    - the secret scan stays out;
    - retirement stays out;
    - research filing is R-078's;
    - the coverage entry and the mover ship in one tag, and the trailer is `file-review FNNN`;
  - (9) (`BLOCKED`): the `caller` help line at 100 characters.
  - Listed: no. Confirmed: none.
- R-067 · `-90` · ten items, (1)–(3), (5), (6), (8)–(12), D-183 and D-186:
  - the label is `<title> · <role> r<round> · FNNN`, with the round always;
  - the whole "## Tabs" section goes;
  - the coordinator's tab is named by code;
  - the role word comes from the record;
  - a job with no ticket is `<first line> · <role>`;
  - a continuation builds its label from its own record;
  - the title comes from the copy, read once;
  - `status --ticket` reads the record;
  - label readers go through `ticket-number.ts`;
  - `shortLabel` stays.
  - Listed: no. Confirmed: none.
- R-181 · `-92` · (1)–(5), D-183, "Adrian's to overturn":
  - `limen spawn <role> <FNNN>`; `--role` and `--review` exit 2;
  - a reviewer reviews the newest finished worker with unlanded work, and a worker then takes it over as the repair;
  - no new role words;
  - jobs with no ticket keep their paths;
  - free task text and `--task-file` refuse for ticket roles, and `--note` takes at most 120 words.
  - Not counted: (6) (a gate failure). Listed: no. Confirmed: none.
- R-071 · `-93` · six items, review round 1 (1)–(6), D-183 and D-186:
  - paths go through `shownField`;
  - the newest review governs;
  - a review spawn accepts the run land accepts (`countsAsPassed`);
  - one `failedRunText`;
  - "at no recorded commit";
  - the `docs/jobs.md` sentences;
  - note 6 rejected.
  - Not counted: the unnumbered "D-243 settles" entry. Listed: no. Confirmed: none.
- R-185 · `-93`, `-95` · four items:
  - (1)–(3) (D-183, from D-243): the wake says "conditions met" or "blocked" with the code, never the refusal text;
    it names the writing job; the outcome lines come from the records land read;
  - (6) (review round 1, D-183): F1, a land run again after its merge reads no condition, and no read stops its close;
    F2, the shutdown's Herdr wait is bounded by SIGKILL at 2 s; F3, a comment wrap.
  - Not counted: (4) (D-092) and (5) (a gate failure, D-220 (4)), though Next 3 lists (5).
  - Listed: (6) and (5), `## State` → Next 3. Confirmed: none.
- R-186 · `-94`, `-95` · five items:
  - (1)–(3) (D-183, "Adrian's to overturn"): an optional `doneBy: "coordinator"`; no migration (D-079); the wake line
    `Done by: coordinator (<reason>)`;
  - (4) (`BLOCKED`, D-183 and D-186): only the registered coordinator may use `--done` (`NOT_COORDINATOR`);
  - (5) (review round 1, D-183): a plain stop clears `doneBy`.
  - Listed: (4) and (5) (Next 3; (4) also `state-log.md:8158`); (1)–(3) no. Confirmed: none.
- R-187 · `-96` · (1)–(5), D-183, "Adrian's to overturn":
  - the merge by `git merge-tree --write-tree`, amending D-243 (12), with git 2.38 probed;
  - `commit-tree`, no project hook;
  - validate holds the target's HEAD;
  - the board commit `Board: after the land of job <id>`;
  - `BOARD_IN_JOB` for six commands.
  - Listed: Next 3. Confirmed: none.
- R-188 · `-96` · (1)–(3), D-183, "Adrian's to overturn":
  - the gate keeps the account's `HOME`, under gate 2 §2's accepted risk;
  - the rule covers the Checks too;
  - phase 4 of `docs/seat/agent-setup.md` stays until gate 5.7 writes 7.11.
  - Not counted: D-245 (2). Listed: Next 3. Confirmed: none. D-245 is Adrian's choice of 7.11's option, not of (1)–(3).
- R-189 · `-97`, 2026-12-09 · five items:
  - (1)–(4) (D-183, "Adrian's to overturn"): one wrap of a whole view (`wrapped` in `src/word-cut.ts`); an unread part
    is `<label>: unknown (<CODE>: <message>)`; `--ticket` filters In progress only, and `--all` keeps `status-days`;
    the worktree root by `gitCommonDir`;
  - (5) (`BLOCKED`, D-183): the gate decides on the 25 github tests.
  - Not counted: (10), (11), (14) (D-244). Listed: (1)–(4) named in `-97`'s `## State` entry; (5) no. Confirmed: none.
- R-190 · `-96` · (1)–(3), D-183, "Adrian's to overturn":
  - `formatDuration`'s form, with whole hours as `3h`;
  - `queue-wait` only for an ended wait;
  - an off gate names no thresholds.
  - Listed: Next 3. Confirmed: none.
- R-191 · `-97` · (1)–(3), D-183, "Adrian's to overturn":
  - the part lives in `owner-view.ts`, not printed by `limen status`;
  - it reads the published board's two sections;
  - one line once a board loses both sections after an earlier digest.
  - Not counted: (12) (D-244). Listed: named in `-97`'s entry. Confirmed: none.
- No entry: R-180, R-074, R-076, R-182, R-183 (all their items are night defaults) and R-184 (one unlabelled entry).

Plan level, not counted above:
- Settled and confirmed: D-229 and D-230 (1)–(5), confirmed by D-231 (3).
- Settled and unconfirmed:
  - D-232 (a0.6.0's seat steps) and D-234 (a0.6.1's window, A-102–A-107, R-171–R-176);
  - D-233, settled under D-183 on Adrian's quoted "reszta zgodnie z rekomendacjami";
  - the splits and orders D-235–D-239 and D-241–D-243;
  - D-244 (0) (R-073's split) and (16) (the technical points).
  - Each says "Adrian's to overturn" or "Adrian may overturn".
- Adrian's own: D-231, D-240, D-244 (1)–(15) and D-245.
- Overturned by Adrian: none. No entry of D-231–D-245 reverses a settled point.

Listed to Adrian, as the sources record it:
- `## State` → Next 3 names:
  - R-187 (1)–(5), R-188 (1)–(3), R-190 (1)–(3), R-186 (4)–(5) and R-185 (5)–(6);
  - R-179 R1 n1, accepted under gate 2 §2's accepted risk;
  - the night defaults of 2026-12-08/09.
- `-97`'s entry names R-189 (1)–(4) and R-191 (1)–(3) as "Adrian's to overturn".
- No line records a listing or an answer for the day decisions of `-87` to `-94`, among them R-138, R-178 (1)–(8),
  R-179, R-181 (1)–(5), R-186 (1)–(3) and R-073 block 2. Most of them are labelled "none turning on what only Adrian
  knows or values".

## 2. Night defaults (D-054 (2))

Night of 2026-12-07/08, started 22:05 by `-93`. `-94` listed its defaults to Adrian one line each, with "none
overturned so far" (`state-log.md:8058–8059`). No answer is recorded.
- R-178:
  - (9) `ROUNDS_SPENT` and `QUESTION_ESCALATION` take `next` null, with the owner-channel commands on stderr;
  - (10) the bell reads no `spec/` lane, so an escalation whose ticket left rings at most once;
  - (11) the first implementer's technical plans;
  - the round 1 fixes: (1) a cut `abandon` finishes; (2) `REVIEW_GIVEN` after a PASS names `limen land <job>`; (3) the
    escalation record is written exclusively.
- R-180:
  - (1) `QUESTION_ESCALATION` takes `next` null;
  - (2) reuse `openEntry` and the one answer writer;
  - (3) a cut run is completed;
  - (4) the scope and `--until` defaults of D-242 (1);
  - (5) `--answers` with `--revokes` exits 2, and no ticket without `--scope` exits 1, both `DECISION_FORM`;
  - (6) the implementer's plans (lock order, `STATE_CHANGED`, the golden);
  - (7) the operation moves to a new `src/owner/decision-changes.ts` (T-04).
- R-074:
  - (1) `ticket new`'s writer, then `ticket commit`, in one commit;
  - (2) `next` is `limen ticket commit FNNN` once the file exists, else null;
  - (3) the decision goes in the ticket's Outcome, with the Check `grep -qw Q-NNN docs/decisions.md`;
  - (4) R-180's two notes fixed;
  - (5) (review round 1) a refusal of `ticket commit` after the record keeps exit 1.
- R-076:
  - (1) an escalation's time runs to `resolved.at`;
  - (2) the time limit stays out of the route table;
  - (3) the lead-time parts `checks` and `owner`, not a partition;
  - (4) the criteria runs line.
- R-182:
  - (1) a reviewer's task keeps R-064 Decision 9's block;
  - (2) literal headings, each section verbatim;
  - (3) `NO_SEAM`, exit 1, `next` null;
  - (4) R-181's notes 2 and 3 fixed.
- R-183:
  - (1) `## Prior findings` with `main:<path>`;
  - (2) `FINDINGS_NOT_FILED` and `FINDINGS_NOT_ON_MAIN`, exit 1;
  - (3) R-182's note 3 fixed.

Night of 2026-12-08/09, started 21:08 by `-96`. `-97` listed its defaults one line each (`## State` entry). No answer
is recorded.
- R-187 (6): validate refuses every file `moveMain` would refuse, ignored files too (`UNCOMMITTED_OVERLAP`).
- R-190:
  - (4) the start-gate line of `limen seat queue` keeps its one-line form at 109–130 characters, with AC-7 read on the
    new lines;
  - (5) the first implementer's readings;
  - (6) one pure `timeWaited` in `src/job/record.ts`.

Totals: 33 items, 29 of the first night and 4 of the second. None is confirmed. The ticket texts say "night defaults,
for Adrian to confirm in the morning", without D-054 (2)'s number.

## 3. Items named for gate 5.7 or for Adrian

Named "gate 5.7" in the sources:
- R-188 (3) (`ticket.md:121`) and step 7.11: gate 5.7 writes 7.11 paste-ready, with Node 26's version and each file
  checked against the release's `SHASUMS256.txt`. After the step, the session sets phase 4 of
  `docs/seat/agent-setup.md` to what root installed; that phase pins Node 24.21.0 at lines 110–143 today.
- Step 7.0: the full SHA from gate 5.7.
- `## State` → Next 1: the close (`## Stages` → Closing a stage) and gate 5.7 from the draft summary, the tag a0.7.0,
  and step 7.11 paste-ready.
- `state-log.md:8281–8295`, "Gate 5.7 summary, draft":
  - Still to do at the close:
    - the gate run twice and M-10;
    - M-01 at `a0.6.1` and at the closing commit;
    - the inventory of the `unmeasured` items and the night defaults;
    - the tag;
    - steps 7.0–7.11 with 7.11 paste-ready and the smoke job settled.
  - "Items for gate 5.7 from this night":
    - R-187's OPs and its git 2.38 requirement, which 6.7's 2.46 check of the agents' git covers;
    - R-188's OPs and its order (7.11 before 7.0);
    - R-190's gate line over 100 characters ((4)) and the copy in `statistics.ts` (OP 1).
- No other ticket file says "gate 5.7", "the stage's gate", "texts for the gate" or "the session's words".

For Adrian:
- `## State` → Next 2 (R-181 R1 n1 = OP 1): `docs/seat/agent-setup.md:221` and `docs/seat/README.md:23` show the smoke
  job as `limen spawn --detached "…"`, which now exits 2 (`TICKET_ROLE_TASK`). "Settled with the stage's seat steps".
- `## State` → Next 3: the list in section 1, the night defaults of 2026-12-08/09, and R-179 R1 n1 (= OP 4).
- Step 7.2: Adrian takes one screenshot of a footer and a question block entry (D-244 (16), (19)).
- Step 7.11: Adrian's `land-owner` drops the `~/.local/node` prefix from synchronizer's `gateCommand` (D-245 (2)).
- R-073 Deviation 2's small forms were "listed to Adrian" (`state-log.md:8077–8079`): a queued job with no position, a
  job of no ticket, and a resolved escalation with no block.
- "Adrian's to overturn", with no record of a listing:
  - R-138 (1)–(8), R-178 (1)–(8), R-179 (1)–(4), R-181 (1)–(5), R-186 (1)–(3) and R-073 block 2 (1)–(4);
  - D-232, D-235–D-239, D-241–D-243, and D-244 (0) and (16).
- Answered by Adrian during stage 7:
  - D-240: R-075's fix run, voided by `compare --git`, accepted;
  - D-244: R-073's variants sheet, 15 choices;
  - D-245: the night of 2026-12-08/09, and 7.11's option (a).
- `## State` → Next 4, open and none blocking:
  - the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger;
  - synchronizer's F026 docs change and its Q-001's close;
  - the usage poll's `TOKEN_EXPIRED` while the seat idles. This is a seen-on-the-seat note settled under D-183 by
    `-95`, which "waits for" a ticket that rewrites the poll. No row or note holds it (section 4, "Outside the
    outcomes").
- Cost table, `## Stages` row 7: it says "12: 4 / 6 / 2 (before the splits of D-235–D-244)", "Expected decisions 2:
  gate 5.7; the footer wording (R-073, answered by D-244)" and "Seat steps 6". At `HEAD` there are 33 stage-7 rows
  (13 S, 20 M, 0 L; pair: R-073, R-189 and R-191; `Mig.` yes: R-067, R-075, R-181 and R-185) and 12 steps (7.0–7.11).

## 4. Open points

Marks as asked:
- (a) a later ticket, a plan note or a seat step already holds it, done or not;
- (b) it needs a placement: a destination is named but holds no line, or the point asks for action and names no place;
- (c) informational: closed, accepted with a reason, or left by the source with its reason.

`## State` → `Next` and `state-log.md` routing lines are plans, not places. Destinations:
- "notes of R-NNN" is a `## Tickets` note, or the destination ticket's `ticket.md`;
- "OP only" means the source keeps it in its Open points, by D-092 or "no ticket rewrites that part";
- "none" means the source names no destination.

"= Rk nn" marks a review note that is the same point; it is counted once, as the OP.

R-169 (1 round, 2 notes)
- OP 1 · c · none (Out of scope) · the other readers of the copy keep their own reads, and the owner channel still
  writes a link at publication.
- OP 2 · c · none · no second look between the last `lstat` and the read; `keepCopy` keeps a tree stable (= R1 n1).
- OP 3 · c · none · whether a seat project's `main` holds a link under a ticket folder was not checked. Migration knows
  of none; one would end its spawn or quote in BAD_DATA.
- OP 4 · c · none · a middle part that is a file or a FIFO reads as missing (`ENOTDIR`), not BAD_DATA.
- OP 5 · b · "the next ticket that changes `test/project/published-copy.test.ts`", no line holds it · split the
  folder-or-FIFO test (= R1 n2). R-178 (`6dee0215`) changed that file since, without the split.

R-171 (1 round, 3 notes)
- OP 1 · c · none · a folder removed between `existsSync` and the spawn still reads as git missing.
- OP 2 · c · none (Out of scope) · `blobTexts` and `gitText` start git themselves.
- OP 3 · c · none · the fallback test fails before the change only on a host with a system git.
- OP 4 · c · none (Out of scope) · other side failures of an end in a missing worktree keep their messages.

R-172 (2 rounds, 6 notes)
- OP 1 · c · none · a window at each start of resolved, before the resolver unit's `setfacl` runs (Decision 1's
  design).
- OP 2 · b · step 7.6, not in its text · restart `systemd-resolved` once and run block `egress` again.
- OP 3 · c · none · if `setfacl -x` fails on an absent entry, uninstall exits 4; the fix would then be a commit of
  `removeResolverEntry`.
- OP 4 · c · none (D-196 (2)) · the refusal words are guessed; a false FAIL at 7.6 becomes a `Tools:` commit.
- OP 5 · b · "R-085 or a ticket of the seat tools' output width (D-092)", no line holds it · lines past 100 characters:
  the proxy line (110/130), its `next:` (149/175), the uninstall summary (177) and R2 n1's lines (= R2 n1).
- OP 6 · b · step 7.6, not in its text · a system unit run as the account is not held back at boot; `systemd-analyze
  critical-chain` at 7.6 shows the order (= R2 n2).

R-173 (1 round, 4 notes)
- OP 1 · b · none ("the main session's decision") · the install line counts the names only (= R1 n2).
- OP 2 · c · step 7.7 · seat-check curls no host of the pattern. 7.7 is the proof; a `Tools:` commit follows if the
  journal shows a storage name (= R1 n3, in part).
- OP 3 · c · none · four old proxy tests fail or time out at HEAD, costing about 6 minutes per `fails-before` run.
- OP 4 · b · "R-085 or a ticket of the seat tools' output width (D-092)", no line holds it · the proxy start line is
  101 characters (= R1 n1).
- OP 5 · c · none · `readonly RegExp[]` does not enforce anchoring; the comment and a golden test do (= R1 n4).

R-174 (1 round, 2 notes)
- OP 1 · c · none (AC-5, T-34 (1)) · `cd x && limen spawn …` is still refused: it is two simple commands.
- OP 2 · c · none · the head comment of `src/job/session-commands.ts` does not name the sleep refusal's reading.
- OP 3 · c · OP only ("no ticket of the plan rewrites that reader", D-092) · `simpleCommands` misreads a quoted
  heredoc marker and an escaped backslash at a line end, so two contrived `sleep` forms pass (= R1 n1).

R-175 (1 round, 3 notes)
- OP 1 · c · none · the docs lists, done by the main session ((2)).
- OP 2 · c · step 7.8 (implicit) · a rules file the account cannot see reads as absent, so the check never fires; 7.8
  shows which case holds (= R1 n1).
- OP 3 · c · none · a proxy name set to an empty value counts as held (= R1 n2).

R-176 (1 round, 6 notes)
- OP 1 · c · none · the price failure overwrites the start-times failure in the coordinator's refusal file (= R1 n2).
- OP 2 · c · none · `keepFailures` stops at the first failure it cannot keep (= R1 n3).
- OP 3 · c · none · 5.10 prints a job's hook names, checked only as strings (= R1 n5).

R-138 (1 round, 6 notes; R1 n1 is listed under "Review notes onward" below)
- OP 1 · c · none · real routes make the `failed` line wrap.
- OP 2 · c · none · `roundLimit` reads `limits.json` once per ticket, so `NO_PUBLISHED_COPY` is possible (= R1 n4).
- OP 3 · c · none · R-076's OPs 2, 4 and 6 stay as R-076 left them.
- OP 4 · c · OP only ("no ticket of the plan rewrites the steer folders") · a `steer/delivered` that is a file reads as
  no steers (= R1 n2).
- OP 5 · c · none · a question file whose id differs from its name reads as "does not parse" (= R1 n3).

R-072 (1 round, 7 notes)
- OP 1 · c · none · there is no `ids` key for a decision (= R1 n4).
- OP 2 · c · step 7.3 ("step 7.3 shows it"; 7.3's text does not name it) · a registration with no session gives
  `SESSION_NOT_REGISTERED`.
- OP 3 · c · none · a quote from an abandoned branch of the session passes.
- OP 4 · c · none (gate 2 §2) · `.limen/decisions/` is writable by the account.
- OP 5 · a · notes of R-076 (`plan.md:4396`; R-076 done) · a comment cites pi-ai's `Message` where `UserMessage`
  stands (= R1 n5).
- OP 6 · c · none ((2)) · `D-NNN` shares its form with the plan's decision ids (= R1 n6).
- OP 7 · c · none · there is no T-38 race test, as for `limen answer` (= R1 n7).

R-179 (1 round, 5 notes)
- OP 1 · c · none · a compaction can keep a stale list.
- OP 2 · c · none · a continuation gets no new entries.
- OP 3 · c · none (`docs/jobs.md` says it) · a damaged entry fails every run and ticket spawn with BAD_DATA.
- OP 4 · c · none (gate 2 §2; Next 3 lists it for Adrian) · a forged `.limen/decisions/` entry reaches the models
  (= R1 n1).

R-180 (1 round, 3 notes)
- OP 1 · c · none · a cut-run entry keeps `answers` after a later `limen answer`.
- OP 2 · a · R-074 `ticket.md` (done) · no race test of `closeQuestion`'s re-read (= R1 n2).
- OP 3 · c · none (A-006) · a job can forge an answer.
- OP 4 · a · R-074 `ticket.md` (done) · a cut run reuses an entry whatever its state (= R1 n1). The review names
  "`plan.md` → Notes of R-074", but no such block exists.
- OP 5 · c · none · an empty `.limen/questions/` can stay after `STATE_CHANGED` (= R1 n3).

R-074 (1 round, 7 notes)
- OP 1 · c · none ((5), a night default) · exit 1 after a write (= R1 n1).
- OP 2 · c · none · a workspace with no Git opens no ticket; untested.
- OP 3 · c · none · a kill between the answer and the ticket leaves no ticket.
- OP 4 · c · none · the manual does not name the opened ticket.
- OP 5 · c · none · a long question and decision fail the 500-word check after the record (= R1 n2).
- OP 6 · b · none ("no later ticket rewrites `notOpened`") · after `CHECKOUT_BEHIND`, `notOpened` says "not
  committed", against that error's own message (= R1 n3).
- OP 7 · c · none · a revoke inside the run can leave a supersede of an inactive target unchecked (= R1 n4).
- OP 8 · c · none (A-008's form) · a worker's question text goes into a committed brief (= R1 n6).
- OP 9 · b · "the next ticket that changes that file", no line holds it; the file is unchanged since R-074 · the
  ragged header comment of `test/cli/answer.test.ts:3` (= R1 n7).

R-075 (1 round, 4 notes; R1 n2 fixed in step 7.1)
- OP 1 · a · step 7.1 (amended) · the alerts ring once per migrated request after 7.1.
- OP 2 · a · notes of R-080 (`plan.md:4882–4884`; planned, stage 8) · Picture's model changed shape with its schema id
  `architecture-map-model/3` kept (= R1 n3).
- OP 3 · c · none · a cut run's dry run says "open a request".
- OP 4 · a · notes of R-082 (`plan.md:4885–4889`; planned, stage 9) · a later request's write failure is an untyped
  refusal (= R1 n1).

R-076 (1 round, 7 notes)
- OP 1 · a · R-138 `ticket.md` (done) · an abandoned job's question counts as open (= R1 n3).
- OP 2 · c · none (R-138 left it) · an escalation of a ticket that left the lanes counts as open.
- OP 3 · a · R-138 (done) · a damaged question file ends `limen stats` (= R1 n6).
- OP 4 · c · none · the help line names no questions (= R1 n7).
- OP 5 · a · R-138 (done) · a question asked after its ticket's last land (= R1 n4).
- OP 6 · c · none · one `Not read` test covers two parts (= R1 n2).

R-145 (1 round, 4 notes)
- OP 1 · c · none · a start of a hand-made active folder goes the long way.
- OP 2 · b · "R-146 converts both forms" (row R-146, stage 9, planned; no note holds it) · the estimate is compared as
  written, so `24h` is not `1d`.
- OP 3 · c · none · a pre-R-061 ticket without front matter refuses an added estimate.
- OP 4 · c · none ("no ticket rewrites askOwner's apply") · `ask --ticket` checks the open ticket in validate only
  (= R1 n3).

R-073 (1 round, 6 notes; R1 n4 and n5 are listed under "Review notes onward" below)
- OP 1 · a · notes of R-189 (`plan.md:4899–4906`; done) · the status head ignores `--ticket` and keeps 7 days under
  `--all`.
- OP 2 · a · notes of R-189 (done) · the status's own Open questions part prints `(Q-NNN)` without the ticket.
- OP 3 · a · notes of R-085 (`plan.md:4908–4910`; planned, stage 9) · `footer statusline` and the `PiFooter*` names
  keep Pi's word, and the reflowed comments are ragged (= R1 n2).
- OP 4 · c · none · a footer follows each agent loop whose text changed (= R1 n6).
- OP 5 · c · none · Pi draws a renderer's BAD_DATA in the entry's place.

R-069 (2 rounds, 13 notes; OPs of round 1, then of round 2)
- R1 OP 1 · c · none · a quota resume recorded count + 1 ("Round: 4 of 3"); round 2's fix (a) replaced it.
- R1 OP 2 · c · none · a group team's continuation takes a round and refuses at the limit.
- R1 OP 3 · c · none · at the limit, a review with a failed run refuses `CRITERIA_FAILED`, then its `next` refuses
  `ROUNDS_SPENT`.
- R2 OP 1 · b · "the record reader's (`src/job/record.ts`), outside R-069", no ticket named · a damaged live record
  met first by `newestOnBranch` or `worktreeJobs` gets BAD_DATA with no step (= R2 n3).
- R2 OP 2 · c · none · the wake's count `ticketRoundsSync` is unchanged.

R-177 (1 round, 4 notes, all accepted)
- OP 1 · c · none (T-09) · `templates/reviewer.md:20` adds no sentence for carried IDs.
- OP 2 · c · none · a continued reviewer now gets the judgments' deadline steer; untested.
- OP 3 · a · notes of R-178 (`plan.md:4638–4640`; R-178 (5); done) · a continue of a reviewer with a verdict
  reviewed again.
- OP 4 · c · none · the ticket's records are read twice at a scoped review spawn.

R-178 (2 rounds, 7 notes)
- OP 1 · c · none (A-006) · a job can forge `resolved: round`.
- OP 2 · c · none · the wake's round line names no `limen escalate`, though the refusal and the manual do.
- OP 3 · c · none · a damaged question file stops every ticket's spawn, review and continue (exit 4) (= R1 n2).
- OP 4 · c · none (`## Deployment`'s move of a hold record) · a record that changes nothing prints on every sweep;
  root moves it aside (= R1 n5).
- OP 5 · c · none · the exclusive write briefly gives the record two names, and the losing action may exit 4
  (= R2 n1).

R-070 (1 round, 4 notes; R1 n1 fixed in OP 2's text)
- OP 1 · c · none · a workspace with no Git at its root ends `FILING_NO_TICKET` and `not filed`; the module is off by
  default.
- OP 2 · c · none · after `CHECKOUT_BEHIND` the sweep's retry files the review, but the checkout stays behind.
- OP 3 · c · step 7.0 (one tag carries both, D-051) · the owner channel must run a tag that holds the `file-review`
  coverage entry before the first filing commit.
- OP 4 · a · R-183 (D-238; done) · the prior-findings path from `filing.path`.
- OP 5 · c · OP only (D-092, "no ticket rewrites the rule's form") · the coverage entry is a path rule, so a rewrite
  or delete of a review file is covered like an add (= R1 n2).

R-067 (1 round, 4 notes; R1 n2 is listed under "Review notes onward" below; R1 n3 rejected)
- OP 1 · a · notes of R-181 (`plan.md:4878–4879`; done) · the header of `src/spec/ticket-moves.ts` names R-067's
  spawn.
- OP 2 · c · none ("R-069's rule") · a continuation of a non-round role with a ticket shows `r<n>` (= R1 n1).
- OP 3 · a · notes of R-071 and R-073 (`plan.md:4868–4874`; R-073 moved its part to R-189; done) · a title naming
  another ticket is counted by the label readers (= R1 n4).

R-181 (1 round, 6 notes)
- OP 1 · b · "R-085 or the deployment ticket"; only `## State` → Next 2 holds it, which is a plan · the smoke job of
  `docs/seat/agent-setup.md:221` and `docs/seat/README.md:23` exits 2 (`TICKET_ROLE_TASK`) (= R1 n1).
- OP 2 · c · none · new snapshot tests need the per-test lock wait.
- OP 3 · a · notes of R-083 (`plan.md:4821–4827`, placed before R-181; planned, stage 9) · a wait inside `waitJob`
  itself would close the class.
- OP 4 · a · R-182 (done) · removed forms in two templates (= R1 n2).
- OP 5 · a · R-182 (done) · `SpawnRequest.role` is dead (= R1 n3).
- OP 6 · c · none · a damaged record breaks the turn cue (= R1 n5).
- OP 7 · c · none (R-185 kept those words out of its scope) · land's review `next` with a newer worker refuses
  `REVIEW_HEAD_MOVED` (= R1 n6).

R-182 (1 round, 4 notes; R1 n1 fixed by the main session)
- OP 1 · b · "a ticket that reads the worker's text (T-09)", none named · lines 14 and 17 of `templates/worker.md` are
  stale (= R1 n4).
- OP 2 · c · none · a reviewer of a record with no ticket gets only `## Ticket`; no path makes one today.
- OP 3 · a · R-179 and R-183 (done) · the owner decisions and the prior findings are not in the task.
- OP 4 · a · R-183 (done) · a seam in a `planned/` ticket's folder passes before the start commit (= R1 n3).

R-183 (1 round, 5 notes)
- OP 1 · b · none ("no ticket of the plan retries") · a `not filed` review blocks its branch for good (= R1 n1).
- OP 2 · c · none · the seam check ignores the board.
- OP 3 · a · R-185 (4) (done) · `REVIEW_FAILED`'s instruction repeats the path (= R1 n3).
- OP 4 · b · "a ticket that reads the worker's text (T-09)", none named · `templates/worker.md:9`.
- OP 5 · c · none · the refusal's reason would misname pre-R-070 records (= R1 n2).
- OP 6 · c · none · a hand-moved `active/` folder refuses a seam in a checkout-only file (= R1 n4).

R-184 (1 round, 5 notes; R1 n1 is listed under "Review notes onward" below)
- OP 1 · a · R-071 fact 5 and R-185 (done) · the refusal tests whose jobs are not landable under R-071;
  `LAND_CANCELLED` goes to R-185.
- OP 2 · a · R-071 `ticket.md` (done) · a land run again after its merge holds no run or PASS at its tip (= R1 n5).
- OP 3 · c · none (D-243 (1)) · a worktree with an untracked file.
- OP 4 · a · R-071 (D-224; done) · the helper writes `passed` for a spec-only change.

R-071 (2 rounds, 9 findings)
- OP 1 · b · R-185 named, no line holds it · "or asks you" stays in `docs/jobs.md:81`, the "Neither state is approval"
  paragraph. Unclear whether it still needs changing: it now reads as the coordinator asking the owner.
- OP 2 · a · notes of R-071 for R-185 (`plan.md:4892–4894`; done) · `landReadingSync` throws BAD_DATA without the
  folder's remedy.
- OP 3 · a · R-181 `ticket.md` (done) · the review spawn form in `next`.
- OP 4 · a · notes of R-071 for R-185 (`plan.md:4895–4896`; done) · the module's 13-line header (= R2 n1).

R-185 (2 rounds, 8 notes)
- OP 1 · c · none · the cost of the hook's and `limen show`'s reads is unmeasured.
- OP 2 · c · none · `docs/commands.md`'s `ticket done` paragraph says "land refuses the same", though `BOARD_DIFFERS`
  comes first.
- OP 3 · b · R-077 is named in `ticket.md`; no plan note holds it · `src/job/group-rounds.ts` still says "…land it".
- OP 4 · c · OP only ("no ticket of the plan rewrites `deleteLandedBranches`") · a run again beside an unreadable
  record closes the ticket, then the `cleaned` step ends BAD_DATA (= R2 n3).

R-186 (2 rounds, 7 notes, none onward): `outcome.md` has no `## Open points` section.

R-187 (2 rounds, 12 notes; R2's first reply was rejected by `review-verdict.mjs`, and its notes 2a–2e were kept)
- OP 1 · c · none · the ignored-file case is fixed by F1.
- OP 2 · c · OP only · a rename on the target's side escapes validate's `mergePaths` (guessed) (= R2 n1).
- OP 3 · c · none · after `CHECKOUT_BEHIND` the read-tree's paths stay until git's two commands run.
- OP 4 (a) · b · "the ticket that next rewrites that part (D-092)", none named · a land that closes nothing beside an
  uncommitted `spec/build.md` edit ends `STATE_CHANGED` (exit 3) (= R2 2a).
- OP 4 (b) · b · the same · `CHECKOUT_BEHIND` says "main of <root>" for another target (= R2 2b).
- OP 4 (c) · b · the same · `limen migrate` and `limen init` write the board inside a job's scope (= R2 2d).
- OP 4 (d) · b · the same · a land killed between `moveHead` and `followCommit` refuses `TARGET_STAGED` when run again
  (= R2 2e).
- OP 4 (e) · b · the same · a `commit.gpgSign` with no working signer fails the probe and names `merge-tree` as missing
  (= R2 n3).

R-188 (1 round, 3 notes; R1 n2 fixed in `docs/jobs.md`)
- OP 1 · c · OP only · the forms the text rule lets through: `${x:-~/…}`, a brace `~`, `unset PATH`, a bare `cd`, and
  `~` in an inner single-quoted `sh -c`.
- OP 2 · c · none · `PATH=` inside quotes is refused too, loudly (= R1 n3).
- OP 3 · b · none (land is out of the change) · land's `next` for a run `not run` suggests a `limen continue`, which
  cannot help a refused command.

R-189 (1 round, 4 notes)
- OP 1 · c · none · the footer's `unknown` line in `docs/jobs.md`, fixed after R1 n4.
- OP 2 · c · none · two BAD_DATA tests compare without blanks.
- OP 3 · c · none · the width test's path may be cut under a long TMPDIR.
- OP 4 · c · none ((5)) · 25 github tests fail outside the gate's TMPDIR.
- OP 5 · c · none · `wrapped` counts UTF-16 units, while `wrappedView` counts code points.

R-190 (2 rounds, 4 notes)
- OP 1 · b · "the ticket that next rewrites `src/job/statistics.ts` (D-092)", none named · `queueTime` computes the wait
  itself, a third copy beside `timeWaited` (= R2 n1).
- OP 2 · c · none · the herdr-wake test calls `renderJobDirectory` in-process (= R2 n2).

R-191 (1 round, 3 notes, all accepted): Open points "None".

Review notes onward that are not an open point:
- R-138 R1 n1 · a · notes of R-138 for R-189 (`plan.md:4911–4914`; done) · no test pins that `limen status` refuses a
  question file that does not parse.
- R-073 R1 n4 · a · notes of R-073 for R-191 (`plan.md:4902–4903`; done) · no hook test shows that a wake leaves the
  footer's Done window.
- R-073 R1 n5 · a · notes of R-073 for R-189 (`plan.md:4899–4904`; done) · `limen status` throws from its head when
  `ownerParts` throws.
- R-067 R1 n2 · a · notes of R-067 for R-084 (`plan.md:4876–4877`; planned, stage 9) · two comments are not wrapped.
- R-184 R1 n1 · a · R-071 Change 1 (done) · a ticketless job gets a `passed` run that Limen never writes.
- R-069 R1 n8 · c · "`outcome.md` → Open points", but no OP holds it (a discrepancy) · each completion wake reads every
  live and archived record, and nothing measures the cost.

Outside the outcomes:
- the usage poll's `TOKEN_EXPIRED` while the seat idles (`-95`'s seen-on-the-seat note): b, no row or note.
- the smoke job: = R-181 OP 1.

Totals: 147 open points in 31 outcomes (R-186 has no section, R-191 says "None"), counting R-069's round-2 points and
R-187's OP 4 as five. Marks: (a) 28, (b) 23, (c) 96.

The (b) points:
- R-169 OP 5;
- R-172 OP 2, OP 5 and OP 6;
- R-173 OP 1 and OP 4;
- R-074 OP 6 and OP 9;
- R-145 OP 2;
- R-069 R2 OP 1;
- R-181 OP 1;
- R-182 OP 1;
- R-183 OP 1 and OP 4;
- R-071 OP 1;
- R-185 OP 3;
- R-187 OP 4 (a)–(e);
- R-188 OP 3;
- R-190 OP 1.

Six review notes are no open point: (a) 5, (c) 1.

## 5. Unmeasured

"No M-NN" means the item names no metric of `## Measurement` as its measure.
- R-172, one bullet with six parts, each with no M-NN and step 7.6:
  1. the bus reads the policy at reload and refuses `ResolveHostname`; the busctl and resolvectl words are guessed;
  2. which interface the seat's `resolvectl` (systemd 259) uses;
  3. `verify` and `enable --now`; the unit runs again at each start of resolved; `setfacl` in `/run`; the order before
     the user sessions;
  4. the agents' connect is refused with EACCES; varlinkctl's words; `getent` exits 2;
  5. `setfacl -x` of an absent entry exits 0;
  6. root's and the proxy's lookups still work, and one job and one coordinator turn reach the model.
- R-173: two items, both with no M-NN, step 7.7:
  - a coordinator reads a failed check's log, and the journal holds no refused log host;
  - GitHub may serve logs from other names.
- R-174: whether the coordinator stops writing around the guard. No M-NN: M-05 is named only to say that it cannot
  show it. No step.
- R-175: two items, both with no M-NN, step 7.8:
  - a non-login tab exits `PROXY_NAMES_MISSING`;
  - whether the account can see `/etc/limen-egress/rules.nft`.
- R-176: two items:
  - the real start breakdown: no M-NN, step 7.9;
  - the cost of the marks: no M-NN, no step.
- R-138: signals on the seat's records: M-11, M-08; step 9.1.
- R-072: two items:
  - whether `PI_SESSION_FILE` is set under the bridge, a quote from Adrian's last message passes and a wake's is
    refused: no M-NN, step 7.3;
  - the manual's +313 B: M-13, no step.
- R-179: three items:
  - the list in the session file and the job's task, and its expiry: step 7.10, with M-02 for the model's view;
  - the owner touchpoints: M-08, M-05, no step;
  - the context size: M-01 (M-13 passes here), no step.
- R-180: two items, no step:
  - answers as touchpoints: M-08;
  - the same-task runs: M-05.
- R-074: two items, no step:
  - no owner or coordinator command needed: M-05;
  - one landed ticket per answer: M-06, M-08.
- R-075: two items:
  - the keys before against the requests after: no M-NN, step 7.1;
  - the context messages within budget: M-13, no step.
- R-076: two items, steps B.3 and 9.1 (by the M-08 row for the second):
  - the lead-time parts: M-06;
  - the touchpoints: M-08.
- R-145: the use of `--estimate` and `--ticket`: M-06, M-08, no step.
- R-073: two items:
  - a footer or block entry stays out of the model, and Pi draws both: M-12, step 7.2;
  - replies with their own Done, In progress and Waiting lines: M-05, no step.
- R-069: two inline items, no step:
  - loops stop at the limit: M-11;
  - +17 B of context: M-13.
- R-177: two items, no step:
  - tokens a re-review saves: M-07;
  - a continued reviewer counts a round: M-11.
- R-178: three items, no step:
  - escalation touchpoints: M-08;
  - the owner's extra round: M-11;
  - `round` and `abandon` over ssh, and the wake's delivery: M-05.
- R-070: two items, no step:
  - the coordinator's filing turns gone: M-03, M-05;
  - the role sizes: M-13.
- R-067: two items:
  - Herdr's real tab names and renames: no M-NN, step 7.4;
  - the coordinator's context 9,575 → 8,516 ≈tokens: M-01 and M-13, no step.
- R-181: two items, no step:
  - the coordinator's use of the new form: M-05, M-08;
  - the context size: M-01 and M-13.
- R-182: three items, no step:
  - outcomes of code-built tasks: M-11, M-05;
  - the task under the bridge: M-02;
  - the context size: M-01 and M-13.
- R-183: three items, no step:
  - repairs and re-reviews: M-11, M-05;
  - the task under the bridge: M-02;
  - the context size: M-01 and M-13.
- R-071: land no longer needs the owner's word: M-08, M-05; step 7.5.
- R-185: the coordinator lands on "conditions met" and stops on "blocked": M-05, M-08; step 7.5.
- R-186: the coordinator's use of `--done` and its first old `done:` call. "No metric counts it"; M-05's runs would
  show a `DONE_PREFIX` exit. No step.
- R-187: whether the agents' git passes the `merge-tree` probe. No M-NN; step 6.7's git 2.46 check covers it, and
  root's git version is named nowhere.
- R-188: synchronizer's gate records `AC-gate not run` from the deployment until 7.11. No M-NN; step 7.11.
- R-190: the start-gate line's width on live readings is computed, not read. No M-NN, no step.
- R-191: two items, no step:
  - the tokens of the one line: M-04;
  - whether the model drops an earlier digest: no M-NN.
- None: R-169 and R-171 (an inline "none"), R-184 and R-189 ("None").

Totals: 57 items in 29 tickets. 20 name no M-NN, and 4 of those also name no seat step: R-174, R-176's cost of the
marks, R-190, and R-191's second item. M-12 is the only metric whose "after" is a stage-7 step (7.2).

## 6. New error codes and fixed wordings

Method: quoted strings matching `UPPER_SNAKE`, and single upper-case words of four or more letters, in `src`, `hook`,
`seat` and `bin`, compared between `a0.6.1` and `HEAD`. Then bare words, for codes written inside message text.
- `UPPER_SNAKE`: 426 quoted strings at `a0.6.1`, 477 at `HEAD`; 56 new and 5 gone.
- Single words: 2 new (`ESCALATED`, `ESTIMATE`).
- Bare words: `PROXY_NAMES_MISSING` (`seat/coordinator.ts`, in the message text).

New error codes, 39, with the ticket of their first commit:

Refused (exit 1), 21:
- R-187: `BOARD_IN_JOB`.
- R-072: `DECISION_NOT_ACTIVE`, `DECISION_NOT_FOUND`, `NO_SESSION_FILE`, `SESSION_NOT_REGISTERED`.
- R-178: `ESCALATION_PARTS`, `ESCALATED`, `QUESTION_ESCALATION`, `REVIEW_GIVEN`, `ROUNDS_LEFT`.
- R-183: `FINDINGS_NOT_FILED`, `FINDINGS_NOT_ON_MAIN`.
- R-071: `JUDGMENT_NOT_MET`, `NO_REVIEW`, `NO_VERDICT`, `REVIEW_FAILED`, `REVIEW_NOT_AT_TIP`, `RUN_NOT_PASSED`.
- R-181: `NO_CANDIDATE`.
- R-182: `NO_SEAM`.
- R-069: `ROUNDS_SPENT`.

Usage (exit 2), 11:
- R-145: `ASK_TICKET`, `BAD_ESTIMATE`.
- R-072: `BAD_DECISION_ID`, `BAD_SCOPE`, `BAD_UNTIL`, `DECISION_FORM`. `DECISION_FORM` is also a refusal (exit 1) for a
  question with no ticket and no `--scope` (R-180 (5)).
- R-186: `DONE_NO_REASON`, `DONE_PREFIX`.
- R-067: `TASK_TWICE`.
- R-181: `TICKET_BRANCH`, `TICKET_ROLE_TASK`.

Environment (exit 4), 7:
- R-178: `ESCALATION_WAITS`.
- R-070: `FILING_NAME_TAKEN`, `FILING_NOT_ON_MAIN`, `FILING_NO_REPLY`, `FILING_NO_TICKET`, `FILING_TICKET_FOLDERS`.
- R-175: `PROXY_NAMES_MISSING`. It is a `SeatFailure` of the start script; it is not in the registry, and R-082 merges
  the error types.

Other new codes and constants:
- Internal (class `internal`, exit 5), from R-070: `FILING_OUTSIDE_END`, `FILING_WITHOUT_REVIEW`.
- Side-channel failure codes, kept rather than thrown (T-01): `START_TIMES_NOT_RECORDED` (R-176) and
  `FOOTER_NOT_APPENDED` (R-073).
- Constants and limit places, 16, not codes:
  - `BOARD_WRITE`, `COST_WEEKS`, `EGRESS_BUS_POLICY_FILE`, `EGRESS_HOST_PATTERNS`, `ESTIMATE`, `LABEL_CHARACTERS`;
  - `LEAD_HEADING`, `ONLY_SPEC_RUN`, `ORIGIN_PREFIX`, `OWNER_WIDTH`, `RESOLVE_SOCKET`, `RUNNER_STARTS`;
  - `RUN_OUTCOMES`, `SEAM_HEADING`, `SIGNAL_MIN`, `TREND_WEEKS`.

Gone: 5 error codes.
- R-067: `BAD_LABEL`, `TITLE_TWICE` (usage).
- R-181: `BAD_ROLE`, `REVIEW_WITH_ROLE` (usage).
- R-185: `LAND_CANCELLED` (refused).
- Land's `BOARD_NOT_GENERATED` went too (R-185); the code stays for the other board writers.
- Removed flags now refuse with exit 2 and a `next`: `--label` (R-067); `--role`, `--review`, free task text and
  `--task-file` for ticket roles (R-181); land's `--yes` (R-185).

Codes that tickets call new but that existed at `a0.6.1`: `BAD_QUESTION_ID` (R-180) and `BAD_NOTE` (R-181).

Fixed wordings: no stage-7 file names texts "for the gate" or "the session's words". Stage 6 had D-230 (4) for such
texts. The texts below are the ones the outcomes name. All are the session's or the implementers' words unless marked.
- R-073 (Adrian's, D-244 (7)): `Question Q-NNN is recorded; the owner sees its block after your reply, so do not write
  it again.`, and the footer forms of D-244 (1)–(6), (14) and (15).
- R-185:
  - `Land of job <writer>: conditions met` and `Land of job <writer>: blocked (<CODE>); limen show <writer> prints
    why.`;
  - the toast `limen: <label> done; conditions met (<id>)`;
  - the outcome lines `Checks:`, `Verdict:` and `Rounds:`, with `Rounds: unknown; a job record did not read when the
    land counted them`;
  - the summary "merge a finished job; refuses until its conditions hold".
- R-178: `FNNN used its N review rounds: one more round, or abandon?`; the four labels; the status line `Owner channel:
  round <project> Q-NNN gives one more round; abandon <project> Q-NNN drops the ticket`; the two wake headers.
- R-072: `Owner decisions (N active; whole entries in .limen/decisions/):` and `D-NNN is recorded: …`.
- R-179: `Owner decisions: none active.`, and `## Owner decisions` in a task.
- R-180: `<Q-NNN> is closed by <D-NNN>.` and the continue task "Your question <Q-NNN> is answered by the owner. …".
- R-074: the title `Record decision Q-NNN in docs/`, its two criteria, and `FNNN is opened to record D-NNN in docs/: …`.
- R-070: the trailer `Limen-Command: file-review FNNN`, `Review FNNN: PASS|FAIL by <id>`, and the wake's
  `Filed: <path> in <sha12>` or `Filed: no; …`.
- R-069: `Round: <n> of <limit>`, with ", the last: Limen starts no further review, repair or continue of <FNNN>".
- R-182 and R-183: the headings `## Ticket`, `## Outcome`, `## Scope`, `## Out of scope`, `## Criteria`, `## Seam`,
  `## Prior findings` and `## Lead from the coordinator (a lead, not a fact)`; "Limen will run the Checks." and "The
  reviewer will judge the Judgments.".
- R-186: `Done by: coordinator (<reason>)`, and the summary "stop a running job; --done "reason" to declare it done".
- R-187: `Board: after the land of job <id>`; `UNCOMMITTED_OVERLAP`'s new words; the close-failure sentence; `Install
  git 2.38 or newer.`.
- R-188: `… a criteria run runs only root's tools, on the declared PATH of root's folders`.
- R-189: `<label>: unknown (<CODE>: <message>)`.
- R-190: `queue-wait`, `time-limit`, and `start gate <state>: …; settle <d>; diagnose after <d>, fail after <d>`.
- R-191: `Board digest: none; the published spec/build.md holds no Now or Next section.`.
- R-175: `next: exec bash -l, then <start command>`.
- R-173: `(names: 10, patterns: 1)`.
- R-176: 5.10's `steps of <project>'s start: …`.
- R-138: `Signals: none at 3 or more events`.
- R-076: the `Questions …` and `Criteria runs …` lines.
- R-075: the request texts.
- R-169 and R-171: refusal words with no new code.

## 7. Findings closed (`plan.md` → `## Tickets` → Sources)

`audit.md` gives each finding a `Status` and a `Decision`.

| Ticket | A-NNN (row) | `audit.md` Status; Decision |
|---|---|---|
| R-169 | A-011 | new; fix (a) prompt files read from the published copy |
| R-171 | A-102 | new; "fix — R-171 (D-234)" |
| R-172 | A-103 | new; "fix — R-172 (D-234)" |
| R-173 | A-104 | new; "fix — R-173 (D-234)" |
| R-174 | A-105 | new; "fix — R-174 (D-234)" |
| R-175 | A-106 | new; "fix — R-175 (D-234)" |
| R-176 | A-107 | new; "fix — R-176 (D-234)" |
| R-069, R-177, R-178 | A-015 | known; fix L1–L3 (R-069 L1, L2, L3's first half; R-177 L2's carry-over; R-178 L3) |
| R-070, R-183 | A-035 | known; fix (Limen files `review-<n>.md` on `main`) |
| R-067 | — (T-24, D-238) | — |
| R-071 | A-012, A-032 | A-012 known; fix (G3, land on code-checked conditions). A-032 below |
| R-185 | A-012, A-008, A-070 | A-008 new; fix (wake header only). A-070 new; fix (ticket start/drop, outcome) |
| R-186 | A-032 | known; fix (`limen stop <id> --done "<reason>"`) |
| R-187 | A-021 | new; fix (land's steps recorded, a repeated land continues) |
| R-072, R-179, R-180 | A-034 | known; fix (`limen decide --quote …`) |
| R-181, R-183 | A-073 | known; fix (exactly one ticket, paths at the base commit) |
| R-182 | A-044 | known; fix (the task-note mechanism cut; A-044's task sentence) |
| R-189 | A-085 | known; fix (one copy of each fact) |
| R-191 | A-037 | new; fix (the context message fixed for a session) |
| R-073, R-074, R-075, R-076, R-138, R-145, R-184, R-188, R-190 | none | — |

Totals:
- 27 references to 19 distinct findings: A-008, A-011, A-012, A-015, A-021, A-032, A-034, A-035, A-037, A-044, A-070,
  A-073, A-085 and A-102–A-107.
- 10 tickets cite none: R-067, R-073, R-074, R-075, R-076, R-138, R-145, R-184, R-188, R-190.
- Shared within stage 7: A-015 (R-069, R-177, R-178), A-034 (R-072, R-179, R-180), A-012 (R-071, R-185), A-032 (R-071,
  R-186), A-035 (R-070, R-183), A-073 (R-181, R-183).

Earlier stages also cite some of these findings: A-008 (R-051), A-011 (R-054, R-133, R-137), A-015 (R-159), A-021
(R-037, R-103), A-034 (R-051, R-052), A-037 (R-098, R-039, R-110), A-044 (R-042), A-070 (R-065) and A-085 (R-046,
R-114). Every one of those rows is done, and no planned row of stages 8–9 cites any of the 19.

Cited by ticket text but not by its row:
- R-071's `ticket.md` cites A-013 and A-031 (4), (7), (8), whose land parts D-243 (2)–(5) reads into R-071. No row
  of any stage after R-064 cites A-013.
- R-188 cites A-025; R-182 cites A-051.

Found in stage 7's seat window and fixed in the stage: A-102–A-107 (D-234 (5), at a0.6.1's window). A-101 was found and
fixed in stage 6 (R-170, a0.6.1).

Audit state:
- No outcome says that a finding is closed. Each says that its ticket is done.
- `audit.md` has no `Final` field (`grep -n '^- Final'` finds nothing). Its Polish header still says "pole Final dojdzie
  w etapie 6".
- A-097–A-107 have their sections and no row in the `## Findings` table, which ends at A-091.
- The only stage-7 commit of `audit.md` is `80b2efc3` (A-102–A-107 added).

## 8. Seat steps 7.0–7.11

Each step lists the tickets and decisions it rests on, and what a ticket's outcome, review or decision says the step
must add or change. Of what the outcomes ask, "not in the step" means the step's text at `HEAD` lacks it.

- 7.0 Deploy a0.7.0 by 0.1–0.3 with the full SHA from gate 5.7.
  - Order: 7.11 comes before 7.0 (R-188, D-245 (2)). Without it, synchronizer's gate records `AC-gate not run` from
    the deployment (R-188 Unmeasured).
  - The smoke job, not in the step: `docs/seat/agent-setup.md:221` and `docs/seat/README.md:23` show `limen spawn
    --detached "…"`, which exits 2 with `TICKET_ROLE_TASK` (R-181 R1 n1 = OP 1; `## State` → Next 2). The smoke step
    needs a ticket or a module role. Line 221's label example, `Print seat-smoke and finish.… · worker`, is also the
    form before R-067 (now `<title> · worker r1 · FNNN`, or `<first line> · <role>` with no ticket).
  - The owner channel publishes the first filing commit only from a tag that holds the `file-review` coverage entry.
    One tag carries both (R-070 OP 3, (8), D-051).
  - Old forms refuse once with exit 2 and a `next`: `--label` (R-067), the old spawn forms (R-181) and land's `--yes`
    (R-185).
  - A job running across the deployment whose stop holds a `done:` reason ends `stopped` (R-186 Migration).
  - A seat job finished before a0.6.0, with unlanded work and no review, now needs a review before it lands (R-071
    Risk).
  - Rollback needs care:
    - an older reader refuses records with `carried` (R-177) or `doneBy` (R-186), so set them aside;
    - R-178 and R-180 restore `.limen/` from 0.1's snapshot.
  - `limen migrate` runs in each project; its tickets step carries R-075's migration (7.1).
  - The `Tools:` commit `d5a3fc20` reaches the seat with this tag: it changes seat-check 5.14 and block `reboot`'s wake
    line. Its two 5.11 wake FAILs of ledger and limen-scratch should then pass (`state-log.md:8132–8134`).
  - git 2.38 is now a probed feature (R-187, `## System requirements`). 6.7's 2.46 check covers the agents' git; root's
    git version is named nowhere.
- 7.1 `needs-adam` keys → open requests.
  - Rests on R-075 (2), T-21 and R-145 (the requests carry `ticket`).
  - R-075 R1 n2 added the alerts' `<project> escalation Q-NNN` ring per request (= OP 1, held).
  - No paste-ready count command is given.
- 7.2 A footer entry does not reach the model; Adrian's screenshot.
  - Rests on R-073, M-12, D-244 (16), (19) and E-24.
  - Not in the step: R-073 Done 5 says 7.2 is also the only check of `PiComponent` (pi-tui's `Component`, missing from
    the vendored copy).
- 7.3 `limen decide --quote` accepts Adrian's last message and refuses a wake's.
  - Rests on R-072 (D-237 (1)).
  - Not in the step:
    - R-072 Risk 1 and Unmeasured: 7.3 also shows whether `PI_SESSION_FILE` is set under the bridge;
    - OP 2: a registration with no session gives `SESSION_NOT_REGISTERED`.
- 7.4 Job tabs carry the built label; the coordinator's tab keeps the project folder's name.
  - Rests on R-067 (D-238 (1), T-24); `API` herdr.
- 7.5 A trial route through land by conditions with one refusal, and a wake that states the condition.
  - Rests on R-071 and R-185 (D-243 (3), (9), (16)), on R-184's plant helper, and on A-012.
  - Land asks nothing, and `--yes` exits 2.
- 7.6 A-103's fix: block `egress` again.
  - Rests on R-172 (D-234 (5)).
  - Not in the step:
    - R-172 Migration: 7.6 runs `node /opt/limen/seat/egress.ts install` again on a0.7.0, which needs `setfacl`;
    - `docs/seat/README.md:146`: after a release that changes the units, "run the install again, then `systemctl
      restart limen-egress-rules.service limen-egress-resolver.service limen-egress.service`";
    - OP 2: restart `systemd-resolved` once and run block `egress` again;
    - OP 6: `systemd-analyze critical-chain` for the boot order;
    - OP 4: a false FAIL is a `Tools:` commit (D-196 (2)).
  - Block `egress` gains busctl, varlinkctl, getent and root ACL lines.
- 7.7 A-104's fix: a coordinator reads a failed check's log through the proxy.
  - Rests on R-173. It follows the restart of `limen-egress.service`.
  - OP 2 and Unmeasured 2: if the journal shows another storage name, a commit adds it, and seat-check gets a
    `Tools:` commit.
- 7.8 A-106's fix.
  - Rests on R-175.
  - OP 2 and Unmeasured 2: whether the agents' account can see `/etc/limen-egress/rules.nft`. If it cannot, the check
    never fires; the step only implies this.
- 7.9 A-107's measurement.
  - Rests on R-176 (Decision 1: a ticket filed from 7.9's numbers, or 5.10's bound set).
  - Each coordinator needs a fresh start, and one job a first turn. Older sessions print "no start times (a session
    started before R-176)".
- 7.10 The active decisions as one Limen custom message; a ticket's job has its entry; expiry.
  - Rests on R-179 (D-237 (2)) and R-072.
  - R-072 (7) keeps a date entry active through its day, so the expiry check needs a day to pass after the `--until`
    date (read from the decision, not stated by the step).
- 7.11 Before 7.0, root installs Node 26.
  - Rests on R-188 (3) and D-245 (2).
  - Root installs Node 26 in place of 24 at `/usr/bin/node` and `/usr/local/bin/node`, with its npm, as phase 4 of
    `docs/seat/agent-setup.md` installs 24. Each file is checked against `SHASUMS256.txt`, and gate 5.7 writes the
    version and the commands.
  - Then Adrian's `land-owner` drops `~/.local/node` from synchronizer's `gateCommand`.
  - After 7.0: one synchronizer run's `AC-gate` passes on root's Node, and a gate command naming the account's home
    records `AC-gate not run`.
  - Then the session sets phase 4 (`docs/seat/agent-setup.md:110–143`, now `v24.21.0`) to what root installed.
  - `## System requirements` reads "root 24, 26 from step 7.11 by D-245".
  - R-188 OP 3: land's `next` for such a run suggests a `continue`, which cannot help.

Tickets named by a step: R-067, R-071, R-072, R-073, R-075, R-172, R-173, R-175, R-176, R-179, R-185 and R-188. That is
12 tickets, and each row's Seat column matches its step.

In no step:
- R-069, R-070, R-074, R-076, R-138, R-145, R-169, R-171, R-174, R-177, R-178, R-180, R-181;
- R-182, R-183, R-184, R-186, R-187, R-189, R-190, R-191.
- That is 21. R-076 and R-138 are measured at 9.1, and R-187 rests on 6.7.

Docs under `docs/seat/` changed in stage 7:
- `README.md`: Egress (R-172, R-173); Coordinator (R-175); the owner channel and Sweep (R-178); the owner channel's
  trailer list (R-070); the handoff paragraph at line 152 (R-179).
- `agent-setup.md`: the smoke spawn without `--label` (R-067).
- Not changed: phase 4's Node (R-188 (3)) and the smoke job's spawn form (R-181 OP 1).

## 9. Night questions

`adrian-rebuild/.night/questions.md` exists, untracked, with 1,952 lines; it was last modified on 2026-12-05 at 15:49.
It holds 48 questions (`## Q-` headings); the last is Q-156 (R-159, stage 6, resolved by D-222 (1)). 44 carry
`Status: resolved`. Q-11–Q-13 keep `Status: open` and end "Resolved: `plan.md` → D-065", and Q-156 has no `Status:`
line and ends "Resolved", as gate 5.6's inventory read them.

Stage 7 wrote no question to the file:
- the night of 2026-12-07/08: "The night wrote no `.night/questions.md` entry" (`state-log.md:8034`);
- the night of 2026-12-08/09: the same (`state-log.md:8277`, and `## State` → Next 1 of `-96`).

Each `BLOCKED` was settled in its `ticket.md` under D-183, with D-186 where marked:
- by day: R-172 ×2, R-138, R-069 (round 2), R-070, R-186 and R-189;
- by night: R-178, R-180 ×2 and R-190.

Asked by day in the conversation, each with its decision:
- D-240: R-075's voided fix run, Adrian's "przyjmujemy";
- D-244: R-073's variants sheet, "wszystko zgodnie z rekomendacjami";
- D-245: the night of 2026-12-08/09 and 7.11's option, "zgodnie z rekomendacją, do 8:00".

Project questions on the seat are the coordinators', not the rebuild's (`## State` → Next 4):
- synchronizer's Q-001 (F026's docs; Adrian's "tak", 2026-12-07) and Q-002 (the gate's Node, his "z synchronizerem
  ogarnięte");
- the scratch coordinator's Q-001 and Q-002, closed by quotes from `main` (D-234 (4)).

Open night questions: none.

## Counts

1. Settled points: 124 numbered `## Decisions` items labelled D-183 (or D-183 and D-186), in 27 tickets.
   - None is confirmed by a later decision of Adrian's, and none is overturned.
   - 14 are listed in `## State` → Next 3, and 7 are named in `-97`'s entry. The other 103 have no record of a listing.
   - Plan level: D-229 and D-230 are confirmed by D-231 (3); D-232–D-239 and D-241–D-243 are settled, as are D-244 (0)
     and (16).
2. Night defaults: 33 items in 8 tickets (R-178 6, R-180 7, R-074 5, R-076 4, R-182 4, R-183 3, R-187 1, R-190 3).
   All are listed to Adrian ("none overturned so far" for the first night); none is answered.
3. Items for gate 5.7 or Adrian:
   - "gate 5.7" is named in one ticket file (R-188 (3)), in steps 7.0 and 7.11, and in the draft summary
     (`state-log.md:8281–8295`) with its three tickets' items;
   - the smoke job is in Next 2, and Next 3 holds 15 decisions, the night defaults and R-179 R1 n1;
   - Adrian's own seat acts: the 7.2 screenshot and the 7.11 `land-owner`.
4. Open points: 147 in 31 outcomes: (a) 28, (b) 23, (c) 96.
   - 6 review notes are no open point: (a) 5, (c) 1, the last a discrepancy (R-069 R1 n8).
   - 1 seen-on-the-seat note needs a placement (`TOKEN_EXPIRED`).
5. Unmeasured: 57 items in 29 tickets.
   - 20 name no M-NN, 4 of them no seat step either.
   - Seat steps named: every step 7.1–7.11, plus 6.7, B.3 and 9.1.
6. Codes: 39 new error codes (21 refused, 11 usage, 7 environment), 2 internal, 2 side-channel failure codes and 16
   constants. 5 codes are gone (`BAD_LABEL`, `TITLE_TWICE`, `BAD_ROLE`, `REVIEW_WITH_ROLE`, `LAND_CANCELLED`). No
   texts are named for the gate.
7. Findings: 27 references to 19 distinct A-NNN. 10 tickets cite none. A-102–A-107 were found at a0.6.1's window and
   fixed in the stage. `audit.md` has no `Final` field.
8. Seat steps: 12 (7.0–7.11), naming 12 tickets; 21 tickets are in no step. The outcomes ask for additions to 7.0 (the
   smoke job), 7.2, 7.3 and 7.6 (the reinstall and restarts, OP 2, OP 6) that the steps' texts lack. 7.11 runs before
   7.0. The cost table says 12 tickets and 6 steps.
9. Night questions of stage 7: 0. The file is unchanged since 2026-12-05, with 48 questions, none open in substance.

Side effect, outside the repository: the scratchpad `/tmp/claude-1000/s/729800381681/scratchpad/` holds the compared
string lists (`codes-a0.6.1.txt`, `codes-HEAD.txt`, `single-*.txt`, `words-*.txt`) and this file's draft.
