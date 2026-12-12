<!-- PL: Inwentarz do bramki 5.8 (zamknięcie etapu 8 przebudowy Limena, tag a0.8.0 jeszcze nie założony), zebrany
tylko do odczytu przy `HEAD` `675a35f9` z plików `ticket.md`, `review.md` i `outcome.md` 32 ticketów etapu 8, z
`plan.md` (D-246–D-265, `## Stages`, `## Tickets`, `## Deployment` → After stage 8, `## Measurement`, `## State`),
`state-log.md`, `audit.md` i `.night/questions.md`; służy sesji głównej do podsumowania bramki dla Adriana i niczego
nie rozstrzyga. Stan: 140 punktów rozstrzygniętych przez sesje i noce w 27 ticketach (żadnego nie potwierdziła wprost
późniejsza decyzja Adriana, żadnego nie uchylił) i 19 wyborów arkusza Q-173 pod samym D-186, 16 domyślnych decyzji
nocnych w 4 ticketach (wszystkie wysłane Adrianowi, bez odpowiedzi), 132 otwarte punkty ((a) 32, (b) 16, (c) 84) i 10
uwag recenzji poza nimi, 38 pozycji `unmeasured` (28 bez M-NN), 15 nowych kodów błędów i 1 wewnętrzny, 9 usuniętych,
22 znaleziska A-NNN (A-108–A-114 znalezione i naprawione w etapie), kroki 8.0–8.5 z tym, czego ich tekstom brakuje, i
żadnego pytania nocnego etapu 8. -->

# Gate 5.8 inventory (stage 8)

Read at `HEAD` `675a35f9` (branch `adrian-rebuild`, 2026-12-12), read-only. The working tree was clean when the
reading began (`.night/` is ignored); at its end it held one untracked file of another session's gate run,
`evidence/gate-time-a0.8.0.md`, not read here. No other `evidence/` file of gate 5.8 exists (`course-5.8.md`,
`context-size-a0.8.0.md`), nor `.night/seat-a0.8.0-runbook.md`.

Sources:
- `adrian-rebuild/R-NNN-<slug>/` (`ticket.md`, `review.md`, `outcome.md`) of the 32 stage-8 tickets: R-192–R-198,
  R-077, R-199–R-218, R-078, R-079, R-080 and R-167. Four read-only subagents extracted them, eight tickets each. The
  main inventory spot-checked their claims against the files, `git log` and `git grep`.
- `plan.md`:
  - `## Decisions` from D-246 to D-265 (the last entry), lines 3404–3861;
  - `## Stages` (Stage 8, line 4216; the cost table, line 4115; Closing a stage, lines 4073–4097);
  - `## Tickets`: the 32 stage-8 rows (lines 4437–4469, with stage 9's R-219 at line 4465) and the notes placed during
    stage 8. These are the block "Notes of gate 5.7" (lines 5440–5518, placed by `-98`) and the single notes at lines
    5519–5575 (R-081 from R-193; R-201, R-202, R-210, R-211, R-077, R-078 and R-215 from R-199–R-201, R-208, R-214 and
    R-215);
  - `## Deployment` → After stage 8 (a0.8.0), steps 8.0–8.5 (lines 6258–6288), with Every tag 0.1–0.7 for reference;
  - `## Measurement` (lines 6297–6335) and `## State` (the entry of `-113` and `Next`, lines 6534–6580).
- `state-log.md` from `-97`'s entry, which records D-246 (line 8321), to its end (line 10081). This includes the
  "Gate 5.8 summary, draft" at lines 9812–9826.
- `audit.md`: the sections of the findings the stage-8 rows name, and A-108–A-114.
- `.night/questions.md` (untracked, ignored), and the file list of `.night/sheets/`.

Checked against the code: quoted `UPPER_SNAKE` and single-word upper-case strings in `src`, `hook`, `seat` and `bin`
at `a0.7.0` (`1529ed95`) and `HEAD`, bare words, and the literal codes of the error constructors, with the first
commit of each change found by `git log -S`; the limit registry's names at both refs.

Not read: the `## Proof` and `## Fails before` sections beyond greps, `evidence/inventories/`, the sheets'
contents, and `adrian-rebuild/tools/` beyond `seat-check.mjs`'s header and its store-link loop.

Shorthand:
- "OP n" is `outcome.md` → `## Open points` item n. Unnumbered bullets are numbered by order.
- "Rk nn" is `review.md` → Round k note nn.
- "(n)" is `ticket.md` → `## Decisions` item n.
- Session names are shortened to `-NN` for `limen-rebuild-NN`.

## 1. Points settled by sessions and nights (D-183, D-186) that Adrian may overturn

Each `ticket.md` → `## Decisions` item counts if it is labelled settled by a session or a night under D-183, or under
D-183 and D-186 (with or without a plan decision beside them, such as D-254 or D-255), and is not a night default
(section 2). A review round's fix list that stands under such a heading with no label of its own counts with it. Not
counted:
- Adrian's answers (Q-159–Q-161, R-195's 1a–4a, D-263 (1)) and his own acts (R-194 (3), (4));
- gate-failure entries labelled protocol step 4, D-220 (4) or D-256 alone;
- review fixes labelled only protocol step 6, entries labelled only protocol step 2, and unlabelled entries;
- the choices of Q-173's sheet labelled D-186 alone ("settled by the session under D-186 and sent with the
  question"), listed apart below.

"Listed" names where a source records that the item went to Adrian. "Confirmed" names a later decision of Adrian's
that confirms it.

- R-192 · `-99`, 2026-12-09 · (1)–(4), "under D-183; Adrian may overturn any":
  - (1) `TOKEN_EXPIRED` alone does not ring; it rings once engine work started after the expiry and the token is the
    same `RENEWAL_GRACE` (5 minutes) later;
  - (2) the line `seat login <CODE>` names no command; the poll's `next`, its journal and the docs do;
  - (3) the other login codes ring at once;
  - (4) `usage.json` stays version 1 with an optional `expiredAt`.
  - Listed: no record (`state-log.md:8478–8479` records the settlement). Confirmed: none.
- R-193 · `-99` · five items, D-183:
  - (1) no `fails-before` run, since the ticket changes no mechanism (it cites protocol step 4, but its label is
    D-183);
  - (2) the owner channel is named by a link, not a new setup phase;
  - (3)–(5), after the first implementer's `DONE`: the owner channel's step comes before phase 7's coordinator start,
    with the Check `systemctl is-active limen-owner-channel.timer`; Herdr's checksum line ends `|| exit 1`; the
    doorbell's code and docs are R-197's (D-248, A-111).
  - Listed: no record. Confirmed: none.
- R-194 · `-99` · three items, D-183:
  - (1) the cut, not a bound (no jiti cache warmed by root, no single extension file);
  - (2) entry files beside the hooks, not moved hooks;
  - (5) every text that says `/reload` loads a new Limen says to restart the coordinator with its start tool
    (`seat/deploy.ts`'s `next`, README, `docs/remote.md`, `GROUP_NO_LEAD`), from the first run's OP 1.
  - Not counted: (3) Adrian removed the eight stray files himself ("zrobione", option (a)); (4) Adrian accepted a run
    that `compare --git` voided ("zgodnie z rekomendacją", about 17:50). Neither has a D-NNN.
  - Listed: no record. Confirmed: none.
- R-196 · `-100`, 2026-12-09 · (1), "under D-183 (a technical choice inside `## Change`, Adrian's to overturn)": the
  record keeps the failed runs' ids from the listing it already reads, and the header names the jobs and log
  commands, with no second call per failed run. Listed: no record (`state-log.md:8542–8543`). Confirmed: none.
- R-198 · `-101`, 2026-12-09 · (1)–(3), D-183: a failed retry keeps `not filed` with its reason; only the command
  retries, never the sweep; the registry entry stays `internal`. Listed: no record. Confirmed: none.
- R-077 · two blocks, 12 items:
  - `-112`, 2026-12-12, (1)–(5), D-183: the names `GROUP_COORDINATOR_ONLY`, `coordinatorGroup` and
    `COORDINATOR_RECIPIENT`; the lone-`final` start line in `finalAddedLine`'s form; Change 1's source comment names
    D-263; `GROUP_PACKET_UNCOMMITTED` names `limen ticket commit <code>`; size M and D-263 in the row;
  - `-113`, 2026-12-12, R1-1–R1-7, round 1's fixes "under D-183 and protocol step 6": `docs/setup.md` lines 66 and 257
    say "coordinator"; a malformed group id keeps `LAND_IN_GROUP` with a null `next`; `groupNext` checks the final
    job's id with `SESSION_ID` before it joins a path, else `limen group status <id>`; no code change for the first
    task's ending; one `FINAL_ROUND` in `group-cabinet.ts`; the repeated-start test gives `--rounds draft,final`; why
    comments on `addedRound` and `withAdded`.
  - Not counted: Adrian's answer to Q-173 (D-263 (1)); 10 bullets labelled D-186 alone (W2, W3, W9, settlements 1–5,
    6–10 and 11).
  - Listed: no record for (1)–(5) and R1-1–R1-7. Confirmed: none.
- R-199 · `-103`, 2026-12-10 · (1)–(16), D-183:
  - (1)–(9), written with the ticket: three modules (`synthesis.ts`, `sources.ts`, `quote.ts`); a divergence ID of
    the verdict's form `[^\s:]+`; a broken rule makes no synthesis; a revision of 7–40 hex digits; what "under a named
    URL's prefix" means; a quote matched exactly; the words `proven` and `guessed`; a resolved divergence settles only
    when every citation is proven; `fetched` a function;
  - (10)–(13), round 1's fixes (the wider near form, a stricter repository path, a balanced `)`, a test split), and
    (14)–(16), round 2's (`fetched` takes the normal form, exported for R-201; the test writes the escape; renames).
  - Listed: no record. Confirmed: none.
- R-200 · ten items:
  - `-103`, 2026-12-10, (1)–(8), D-183: the submit runs the scanner too; it depends on R-199; the entropy values by
    fixtures; the OAuth forms; three `RESEARCH_*` refusals and `RESEARCH_NO_SPOOL` at exit 4; the help line says what
    is true now; the folder is named at submit; the record on the agents' side holds the slot;
  - `-104`, 2026-12-10, (9)–(10), D-183 and D-186, on the first implementer's `BLOCKED`: the entropy rule (a digit and
    a letter, 20 characters, 3.5 bits a character; it amends Change 1); the first implementer's eleven open points
    stand.
  - Not counted: (11), round 1's notes 3 and 4 "fixed by a fresh implementer (D-220 (4)) under D-121".
  - Listed: no record. Confirmed: none.
- R-201 · `-104`, 2026-12-10 · (1)–(7), "under D-183 and D-255, from `evidence/inventories/R-201.md` §4(b)":
  - (1)–(3): the install takes `--account` and `--agents`; a spool file's cap of 16,384 bytes; `/var/lib/limen-research`
    with `queue/` 0700 and `refused/` 0755;
  - (4)–(5), on the first implementer's `BLOCKED`: the tool `seat/research-account.ts`; its in-scope choices stand;
  - (6) round 1's blocking finding: the spool's mode is 1770, not 1730 (amends B1); (7) a test split.
  - Listed: no record. Confirmed: none.
- R-202 · night run of 2026-12-11/12 · (1)–(2), D-183 and D-186: round 1's notes 1, 2 and 4 fixed (a guard test, a
  prune test split in three, three comments); round 2's note 1 no change (a cut try is known by its title). The
  outcome's Deviation 7 also calls the values 200 (`research-reason-characters`) and 14 (`research-results-days`)
  "settled by the session (D-183)"; no `## Decisions` item holds them. Listed: no record. Confirmed: none.
- R-203 · `-105`, 2026-12-10 · (1)–(3), D-183 and D-186: the record's check is land's first merge check; its message,
  `next` null; a test for each guard that has a state condition. Not counted: (4) (D-256, the gate failure). Listed:
  no record. Confirmed: none.
- R-204 · `-105` · (1)–(2), D-183 and D-186: `retained` when events are omitted, `evidence` the receipts folder; a
  token only from a line that is the header alone. Listed: no record. Confirmed: none.
- R-205 · `-105` · (1)–(3), D-183 and D-186: the role `group-land` with `landsGroup` and `landJob`; a rerun prints the
  recorded job (exit 0); the branch is made with no worktree. Not counted: (4)–(6) ("Review round 1, by the night
  run") and (7)–(8) ("Review round 2"), with no label. Listed: no record. Confirmed: none.
- R-206 · `-106`, 2026-12-10 · (1)–(3), D-183, D-186 and D-254: a new run records no `lead` and no `leadPane`; the
  wake is `gone` for an unreadable or closed run; of R-205's open point it takes `CRITERIA_FAILED` and the
  one-more-round wake only. Not counted: (4) (night default, section 2); (5) (protocol step 4); (6)–(12) (protocol
  step 6). Listed: no record. Confirmed: none.
- R-207 · `-106`, 2026-12-10 · (1)–(2), D-183, D-186 and D-254: the hold at `agent_before_settle` (D-254 (3)'s fallback
  not built); `group wait`'s old name gets a null `next`. Not counted: (3) ("at protocol step 2", no D-NNN); (4)–(5)
  (protocol step 6). Listed: no record. Confirmed: none.
- R-208 · nine items:
  - `-106`, 2026-12-11, (1)–(3), D-183, D-186 and D-254: a `team` entry has no `timeout`; the preamble renamed
    `templates/team.md`; R-206's round 3 notes 1–3 come here (D-092);
  - `-107`, 2026-12-11, (4)–(7), D-183 and D-186, (4)–(6) on the implementer's `BLOCKED`: the fixture's lead is the
    coordinator started by root's start tool, and "whether the fixture is used at all is decided at gate 5.8, with
    seat step 8.1"; the old form's `next` keeps every other flag; `groupRuns` reads through the one mapping; the size
    tool's test rows change, not the tool;
  - (9)–(10), review rounds 1 and 2's fix lists, under `-107`'s heading with no label of their own.
  - Not counted: (8) (protocol step 4). Listed: no record. Confirmed: none.
- R-209 · `-105`, 2026-12-10 · (1)–(2), D-183 and D-186: the research stores folder `/var/lib/limen-research-auth`;
  B16's refusal while the runner runs goes to R-210. Not counted: (3)–(4) (night defaults). Listed: no record.
  Confirmed: none.
- R-210 · eleven items:
  - `-106`, 2026-12-10, (1)–(8), D-183, D-186 and D-255: one hand-off per run in the scan's state; the work folder
    named by SHA-256; the report is the stream's last assistant text, never `finish`'s file; a run with no end file
    is `failed`, kind `reaped`; `research-run-minutes` 180; the tool cap by `tool-calls`, the stall watch out of
    scope; the runner's own state folder `/var/lib/limen-research-run` (0700); R-209's open point closed here;
  - `-107`, 2026-12-11, (9) on the implementer's `BLOCKED` (the printed word of `systemctl is-active` decides), (10)
    the implementer's eight engineering choices, (12) round 1's fix list (no label of its own).
  - Not counted: (11) (protocol step 4). Listed: no record. Confirmed: none.
- R-211 · nine items:
  - `-106`, 2026-12-11, (1)–(3), D-183, D-186 and D-255: its own module `src/research/fetch.ts`; a rerun after a cut
    fetch records the run's sources `failed`; the limits 20 sources, 5 MiB, 60 s, 5 hops, and a scan bound of 1,320 s;
  - `-109`, 2026-12-11, (4)–(9), D-183 and D-186: a missing index starts the fetch; one key's time covers its
    redirects or its clone; an over-cap body is `failed`, not cut; `git cat-file blob`, not B13's `git show`; clones
    live for one run's fetch, not one question's as B13 says; (9) round 1's fix list (tests).
  - Listed: no record. Confirmed: none.
- R-212 · `-105`, 2026-12-10 · (1), D-183 and D-186: a start reading that does not parse reads as unknown, so the gate
  is open, as for a missing file. Listed: no record. Confirmed: none.
- R-214 · night run of 2026-12-11/12 · (1)–(2), D-183 and D-186: round 1's fixes (each report in a fence no line of it
  closes, A-008; a test split; one constant `RESEARCHERS`; the docs and the `deadline-steer-percent` reason); round 2's
  test split. Listed: no record. Confirmed: none.
- R-215 · night run of 2026-12-11/12 · (1), D-183 and D-186: round 1's notes 2, 4, 7 and 8 fixed (test names, `-` in
  `researchNext`, a docs word, a test split in three); note 6 to R-078's notes; notes 1, 3 and 5 no change. Listed:
  planned by `Next` 0 of `-109`, `-110` and `-111` ("the night's points of the Gate 5.8 draft") for the message of
  10:00; no entry records its sending. Confirmed: none.
- R-216 · same night · (1), D-183 and D-186: `<project> failed:quota <folder>` rings once for a wait whose end holds no
  reset (A-016 (4)); one presence check (T-25); the docs sentence on what leaves the seat made true. Listed: as R-215
  (1). Confirmed: none.
- R-078 · `-112`, 2026-12-12 · (1)–(8), D-183:
  - (1)–(6): the rule's file is `templates/synthesis.md`; its reader `synthesisRule()`; the judge's task holds it after
    the preamble; the research tasks' budget test lives in `test/research/engine-run.test.ts`; the context-size tool
    keeps its judge and researcher rows; the row gets Seat 8.2 and step 8.2 names R-078;
  - (7)–(8), on the implementer's `BLOCKED` by day ("category A of D-054 (2), under D-183"): the new test is named
    "T-35: …"; `docs/jobs.md` line 25 is fixed here, not by R-081.
  - Not counted: Adrian's answer to Q-173 (D-263 (1)); 9 bullets labelled D-186 alone (W1, W4, W5, W7, W8, W10,
    settlements 1, 2 and 11).
  - Listed: no record for (1)–(8). Confirmed: none.
- R-079 · `-101`, 2026-12-09 · (1)–(8), D-183: size M; the trigger is a seat-sweep step, not land; a landing is a
  closing commit after the newest `spec/quality/` addition; the wake's key; the header computed at delivery;
  `NOTHING_LANDED`; the task as fact lines; `QUALITY_ROLE_TASK`. Not counted: Q-159 (a), Q-160 (a), Q-161 (a)
  (Adrian, D-250 (1)); (9)–(15) (night defaults); an unlabelled "Accepted, not fixed: note 2" entry. Listed: no record.
  Confirmed: none.
- R-080 · `-101`, 2026-12-09 · (1)–(5), D-183 (also D-249 (2)): the map keeps its own front-matter grammar, so `Mig.`
  is `—`; `--dir` keeps R-044 Decision 17; the pins take kind `request`; the fields `body` and
  `project.description`; `ticket.no-touches` in Picture's `checkTickets`. Not counted: (6)–(11) (night defaults).
  Listed: no record. Confirmed: none.
- R-167 · seven items:
  - `-102`, 2026-12-10, (1)–(5), D-183: no model job (D-252); the rewrite runs in `commitOnHead` and in `spec fix`;
    every source that names a ticket is checked, a moved one with `next` `limen spec fix`, a gone one with null; the
    model keeps a `board` field; the manual loses its sentence and the ticket runs delegated;
  - `-103`, 2026-12-10, (6)–(7), round 1's fixes under D-183 (`review.md` says D-220 (4)): a header comment re-wrapped;
    "only" removed from the manual (D-121).
  - Listed: no record. Confirmed: D-260 (5) (Q-172 (a)) keeps R-167 as built, which holds (1)–(5) in substance.
- No entry: R-195 (Adrian's 1a–4a only), R-197 (`## Decisions` empty; the ticket rests on D-248), R-213 (empty; D-258
  (1)), R-217 and R-218 (empty; D-262 (1), (2)).

Choices labelled D-186 alone, sent with Q-173 (not counted above):
- R-077 (`ticket.md:207–231`): W2 (a), W3 (a), W9 (a), settlements 1, 2, 3, 4, 5, 6–10 and 11 (10 bullets).
- R-078 (`ticket.md:173–195`): W1 (a), W4 (a), W5 (a), W7 (a), W8 (a), W10 (a), settlements 1, 2 and 11 (9 bullets).
- Each says "settled by the session under D-186 and sent with the question, each his to overturn". Adrian answered
  Q-173 with (b) and overturned none of them. The sheet itself labels the settlements D-183
  (`.night/sheets/Q-173.md`, as `-111`'s subagent read it).

Plan level, not counted above:
- Adrian's own: D-246, D-247, D-250 (1)–(3), D-253, D-257, D-259, D-260, D-263 (1)–(2), D-265 (1)–(2).
- Settled by sessions, each "Adrian's to overturn" or "Adrian may overturn": D-248, D-249, D-250 (4)–(5), D-251,
  D-252, D-254, D-255, D-256, D-258, D-261, D-262 (1)–(7), D-263 (3)–(6), D-264, D-265 (3).
- Confirmed in substance: D-260 (1)–(2) finish research and groups in stage 8 as D-251, D-254, D-255 and D-261 split
  them; D-260 (5) keeps R-167 as built (D-252).
- Overturned: D-263 (1) supersedes D-262 (5)'s reading of "kiedyś puszczę" as a group started at the owner's request.
  D-253 amends D-220 (5) and D-224 (5), both Adrian's own.
- D-246 (2) confirmed stage 7's 124 points and 33 night defaults in bulk; no decision confirms stage 8's.

Listed to Adrian, as the sources record it:
- the night defaults, three times (section 2);
- Q-173's sheet, version 6, with W1–W10 and settlements 1–12 (`state-log.md:9969–9986`);
- D-263's settled points (3)–(6), in the message of about 14:15 (`state-log.md`, `Next` 0 of `-112`); "Adrian
  overturned no point of D-263 in this session" (`state-log.md:10041`);
- planned, not recorded as sent: `Next` 0 of `-109`, `-110` and `-111` has the message of 10:00 list each settled point
  in one line (D-260 (4)), D-261 (and D-262 in `-111`'s), R-215 (1), R-216 (1), R-215's Deviation 3 and R-216's alert
  subject.
- No line records a listing or an answer for the day decisions of `-99` to `-113` in the tickets (R-192–R-194, R-196,
  R-198–R-201, R-203–R-212, R-077, R-078, R-079, R-080, R-167). Most of them are labelled "each Adrian's to overturn".

## 2. Night defaults (D-054 (2))

Night of 2026-12-09/10, started 21:07 by `night.mjs`. `-101` sent the night's results and defaults to Adrian at about
08:15, one line each; "he answered only that he removed the four stray files" (`state-log.md:8717–8718`).
- R-079 (night defaults "for Adrian to confirm"):
  - (9)–(12), round 1's F1–F4: a findings file named by its path only in the role's form `YYYY-MM[-N].md`, else "the
    findings file of commit <sha12>"; the `newestAddition` comment; the header undefined, not thrown, on
    `LIMITS_UNREADABLE` or `GIT_FAILED`; the `dueWindow` comment;
  - (13)–(15), round 2's F5–F7: a landing only when every code is a `TICKET_NUMBER`; `--topo-order` for
    `newestAddition`; a test split.
- R-080:
  - (6)–(7), the first implementer's `BLOCKED`: `manual.md` keeps one source comment (`removed by R-167 (A-045)` on
    line 1); the first implementer's readings (1)–(7) stand;
  - (8), the second implementer's `BLOCKED`: "place ids" in `specs.md`, not "module or plant ids";
  - (9)–(11), round 1's F1–F3: a CLI test of Change 2; `CONTRACT.md` names both Picture rules; "place ids" in
    `docs/picture.md`.

Night of 2026-12-10/11, first run, started 19:37. `-105` listed its defaults (`state-log.md:9035`). No answer is
recorded.
- R-209 (3)–(4), the first implementer's `BLOCKED` (D-054 (2) (b)): the commit changes only the seat-check fixture
  (`test-seat-check.mjs`'s `engineTree`, AC-8), so the 21 failing tools cases pass; an `EngineInput.owner` seam for
  tests run as an ordinary account.

Same night, third run, started 01:01 on 2026-12-11. `-106` listed its default (`state-log.md:9327–9328`). No answer
is recorded.
- R-206 (4), the first implementer's `BLOCKED` (D-054 (2) (a)): AC-5's `git grep` excludes `src/job/migration.ts`.

Night of 2026-12-11/12, three runs (17:52, 20:52, 22:56): no night default. R-213, R-214, R-202, R-215 and R-216 were
done; the review fixes of R-214, R-202, R-215 and R-216 are labelled D-183 and D-186, "Adrian's to overturn" (section
1), and each night entry says "No night default".

Totals: 16 items in 4 tickets (R-079 7, R-080 6, R-209 2, R-206 1), 13 of the first night and 3 of the second. All are
listed; none is confirmed or answered.

## 3. Items named for gate 5.8 or for Adrian

Named "gate 5.8" in the sources:
- R-208 (4) (`ticket.md:154`) and OP 5 (`outcome.md:423–424`): "whether the fixture is used at all is decided at gate
  5.8, with seat step 8.1"; the fixture's seat steps assume a GitHub repository the owner makes and pushes to by hand
  and the owner channel's account. D-265 (3) has since put 8.1 on the fixture's disposable repository.
- R-078 `ticket.md:139` (Out of scope): the context-size report's judge and researcher rows measure a context message
  that no session gets since B9 (b); "gate 5.8's cost measurement reads those two rows as such, and R-086 (M-13)
  settles them".
- D-259 (1)–(2): the course check at gates 5.8 and 5.9 and at the close, its `check.mjs` part before gate 5.8 (done,
  `state-log.md:9453–9458`).
- D-261 (2): B1 (a)'s reading of gate 2 §6 ("once both reports are filed" as "accepted into the results directory")
  goes to gate 5.8's course check.
- D-262 (3) and (7): the synthesis rule in turn messages, and W9's team-only facts in turn messages, are readings of
  V-6 that gate 5.8's course check names.
- D-265: Adrian's answer to "gate 5.8's question whether to switch on groups and research": a0.8.0 deployed on
  2026-12-12 after gate 5.8; groups and research off in synchronizer and ledger; 8.1 and 8.2 in a basic scope outside
  them, checked by "gate 5.8's runbook (`.night/seat-a0.8.0-runbook.md`)", which does not exist yet.
- Step 8.0: the full SHA from gate 5.8.
- `## State` → `Next`:
  - 3: gate 5.8 runs the course check into `evidence/course-5.8.md`, naming D-261 (2)'s and D-262 (3)'s readings; no
    stage waits for a seat measurement (D-260 (3));
  - 4: a0.8.0's runbook, written at gate 5.8 in the form of `.night/seat-a0.7.0-runbook.md`: 8.0's checks left from
    a0.7.0, 8.3 by R-192 → Risk, 8.4's fresh starts, 8.5's two `gh api` commands, and D-265's 8.1 and 8.2; "The next
    cost measurement runs at gate 5.8";
  - 5, open and none blocking: the uncommitted deletion of `.pi/extensions/limen.ts` in synchronizer and ledger;
    synchronizer's F026 docs change and its Q-001's close; "Adrian's answer on the Q-NNN numbering".
- `state-log.md:9812–9826`, "Gate 5.8 summary, draft" (written when 28 of 30 tickets were done):
  - still to do at the close: the gate and `check.mjs`, M-10 and M-01, the seat tools on the fake engine (D-160 (2)),
    the course check, `Stage 8: close`, the tag `a0.8.0`, and a0.8.0's runbook;
  - "Items for gate 5.8 from this night": R-215 (1) and R-216 (1); R-215 R1 notes 1, 3 and 5 and R-216's notes 1 and 5,
    each with its reason; R-215's Deviation 3 (the header's wording against 4(a) 2's examples); R-215 OP 3 and OP 4;
    R-216 OP 1, OP 3 and OP 4; R-216's alert subject, the question's folder, through the public relay (OP 2, R1 n3).
- No other ticket file says "gate 5.8", "the stage's gate", "texts for the gate" or "the session's words".

For Adrian:
- Seat acts in the steps:
  - 8.2: create the research account (Adrian names it, D-251 (14)) and log it in with its own Claude login (D-251 (8);
    R-209 and R-210 give the command, with `CLAUDE_CONFIG_DIR=/var/lib/limen-research-run/claude`);
  - 8.3: as the agents' account, stop `limen-usage.timer`, write a `usage.json` by hand, then start the timer;
  - 8.1: the fixture prints the steps it cannot take, a remote, root's owner entries and the owner channel's install
    (R-208 (4));
  - 8.0: a reboot and block `reboot` if the seat has not booted since step 7.6.
- Stray files: `/tmp/r214-round2-fails-before.txt` (a round-2 implementer's log of R-214), "Adrian's to remove" with
  `! rm /tmp/r214-round2-fails-before.txt` (`state-log.md:9575–9576`, `:9625`); it still exists (13,660 bytes,
  2026-12-11 19:41). R-080's four files under `node_modules/.rebuild-review/` are gone (removed by Adrian,
  `state-log.md:8718`).
- Answered by Adrian during stage 8:
  - D-246 (gate 5.7: the deployment first, bulk confirmation) and D-247 (the deployment's problems go to stage 8);
  - R-194 (3) ("zrobione") and (4) ("zgodnie z rekomendacją");
  - R-195's sheet, 1a 2a 3a 4a ("przyjmuję rekomendacje", no D-NNN);
  - D-250 (Q-159–Q-162, R-079's sheet and the night of 9–10), D-253 (Q-164), D-257 (Q-165), D-259 (Q-166, Q-167),
    D-260 (Q-168–Q-172), D-263 (Q-173, Q-174), D-265 (gate 5.8's question, no Q-NNN);
  - his consent to the nights: "tak" (D-024, `state-log.md:8556`) and "mnie nie będzie do 10 przed kompem", read as
    consent to the night of 11–12 until 10:00 and said back to him (`state-log.md:9510–9513`).
- "Adrian's to overturn", with no record of a listing: the day decisions of section 1, and D-248, D-249, D-251, D-252,
  D-254, D-255, D-256, D-258, D-261, D-262, D-264 and D-265 (3).
- Cost table, `## Stages` row 8: "32: 14 / 18 / 0", pair "3: R-195 (day), R-077 and R-078 (night, each `ticket.md`
  dated 2026-12-12, D-054 (3))", expected decisions "4: gate 5.8; whether to switch on groups and research (8.1, 8.2);
  the report lines of `limen migrate` (R-195); the group and research prompt texts (R-077, R-078)", seat steps "6
  (8.0–8.5)". At `HEAD`:
  - 32 stage-8 rows (14 S, 18 M, 0 L), all `done`; pair R-195, R-077, R-078, but R-195's row says Run `night`, not
    `day`; `Mig.` yes: R-202, R-205, R-206, R-207, R-208, R-215, R-216 and R-167; API: R-194, R-204, R-206, R-207,
    R-213 (pi), R-201 (systemd), R-209 (pi, bridge), R-210 (pi, systemd);
  - the three named decisions are answered: R-195 by 1a–4a, the texts by Q-173 (D-263 (1)), groups and research by
    D-265;
  - 6 steps, written in the order 8.0, 8.3, 8.4, 8.5, 8.1, 8.2.
- Row details the outcomes contradict: R-205 and R-208 have Seat `—`, though their outcomes' Unmeasured items name step
  8.1; R-216's row says `Mig.` yes, while its `ticket.md` → Migration says "None beyond R-202's record" (optional
  fields); R-077's row omits T-18 and AU-119, which its `ticket.md:35` lists.

## 4. Open points

Marks as asked:
- (a) a later ticket, a plan note or a seat step already holds it, done or not;
- (b) it needs a placement: a destination is named but holds no line, or the point asks for action and names no place;
- (c) informational: closed, accepted with a reason, or left by the source with its reason.

`## State` → `Next` and `state-log.md` routing lines are plans, not places. Destinations:
- "notes of R-NNN" is a `## Tickets` note, or the destination ticket's `ticket.md`;
- "OP only" means the source keeps it in its Open points, by D-092 or "no ticket rewrites that part";
- "none" means the source names no destination.

"= Rk nn" marks a review note that is the same point; it is counted once, as the OP. Stage-9 destinations (R-081–R-086,
R-146, R-219) have no ticket folder yet, so only `plan.md`'s notes were searched for them.

R-192 (1 round, 4 notes)
- OP 1 · c · none · engine work counts across the seat, not per agents' account; with several such accounts, one's work
  could ring another's idle expired token ("I followed its wording").
- OP 2 · c · none (the ticket's Risk) · a coordinator registration counts though it sent no request, so it may ring for
  a login that would have renewed.
- OP 3 · c · none · `docs/jobs.md` (line 198 at `HEAD`) still says only "log in to Claude Code on the account"; true.
- OP 4 · c · OP only ("No ticket rewrites this part") · a queued or abandoned job's `startedAt` counts as engine work; a
  job can rewrite `usage.json` and ring again with each new key; a stale reading still rings, which step 8.3 uses
  (= R1 n1, n2, n3).

R-193 (1 round, 4 notes)
- OP 1 · a · R-197 (done; D-248, A-111) · the doorbell's setup and doctor refuse the Node link.
- OP 2 · a · R-197 (done) · text that names Node 24 or the copied binary. R-197 took the doorbell's sentences, not
  `docs/remote.md:56` and `:171` (R-197 OP 1).
- OP 3 · c · none · phase 6's Moshi checksum line has no `|| exit 1`; `set -euo pipefail` stops it anyway.
- OP 4 · a · notes of R-081 (`plan.md:5519–5523`; planned, stage 9) · README → On the box step 3 `npm install && npm
  link` contradicts phase 4's "Never `npm link` a worker clone" (= R1 n2, its open part).
- OP 5 · a · notes of R-081 (same note) · phase 10's smoke job and every ticket spawn need `PROJECT_BRANCH` `main`
  (= R1 n1).

R-194 (1 round, 6 notes)
- OP 1 · c · closed · the eight untracked files, removed by Adrian.
- OP 2 · c · closed by (5) · the four `/reload` texts.
- OP 3 · c · none · one of the two job-argv tests may go; accepted (= R1 n6).
- OP 4 · c · closed by the main session · `docs/groups.md:29` and `plan.md` 0.3 (now lines 5679–5680) (= R1 n5).
- OP 5 · b · "R-086, which makes comments resolve", no line holds it · an orphan comment line "// the coordinator's" in
  `src/runtime/coordinator-session.ts:10` (= R1 n1). R-084 is the comments ticket; its notes hold no line either.

R-195 (1 round, 2 notes)
- OP 1 · c · none · a project with no job folder ends with "(0)".
- OP 2 · b · "R-086", no line holds it · `markerLines`' doc comment says `limen status` for `limen status --all`
  (`src/job/migration.ts:1035`) (= R1 n1, its code part; the docs part was fixed, D-053 (2)).

R-196 (1 round, 5 notes)
- OP 1 · b · "R-085, which sets the context-message budgets", no line holds it · the check wake's header has no bound;
  100 failed runs give about 13 KB (= R1 n5). The budgets are R-086's, whose notes hold no line either.

R-197 (1 round, 6 notes)
- OP 1 · b · none · `docs/remote.md` still stages Herdr 0.9.1 for Alice while phase 4 installs 0.9.3, and lines 56 and
  171 (176 in the outcome) say "Node 24"; R-193 OP 2 sent them here, and R-197 left them ("neither is a doorbell
  sentence of fact 6").
- OP 2 · a · notes of R-082 (`plan.md:5132–5137`; planned) · `rootOnly` and `rootExecutable` are two implementations of
  one root-owned check, and `root-owned.ts` takes root's uid from a test knob. The note folds `safeParents` and
  `rootOnly`; it names neither `rootExecutable` nor the knob.
- OP 3 · c · none · a folder of the configured path that is itself a link is judged at its real path only (= R1 n3).
- OP 4 · c · accepted · `rootNode`'s unguarded `realpath` and `readlink` exit 5, not a seat failure's 4 (= R1 n1).
- OP 5 · b · "for R-083", no line holds it · the doctor's poller-state test fails under a default `/tmp` (mode 1777),
  also at `HEAD` (= R1 n2).

R-198 (1 round, 4 notes)
- OP 1 · b · "the ticket that next changes the job references" (D-092, `review.md` R1 n1), none named · `resolveJob`
  reads only `.limen/jobs/`, so the `next` of an archived newest review exits 2 `JOB_NOT_FOUND` (= R1 n1).

R-077 (2 rounds, 10 numbered notes and two rule rows)
- OP 1 · c · none · `SPAWN_LEAD_ROLE` keeps its name; its text says "coordinator".
- OP 2 · c · none · comments of untouched files still say "lead" (`hook/group-peer.ts:4–5`, `hook/wake.ts:1656`, …);
  "no model or owner reads them".
- OP 3 · c · none · a run recorded with `final` alone, when continued, starts its missing teams with no synthesis rule;
  no such run exists.
- OP 4 · c · OP only (D-092) · `GROUP_PACKET_UNCOMMITTED`'s fallback for a folder with no ticket number has no test
  (`src/job/group-control.ts:412`) (= R2 n2).
- OP 5 · c · OP only (D-092) · `--rounds critique,final` lets a first round ask for results it is not given; "no ticket
  of the plan rewrites the group's rounds after this one" (= R2 n4).

R-199 (3 rounds, 11 notes)
- OP 1 · a · notes of R-077 and R-202 (`plan.md:5554–5559`; both done) · a divergence ID has no length limit and reasons
  that name it may reach a wake (A-008) (= R1 n3). R-202 caps a guessed reason at 200; R-206's wake names the line
  number only.
- OP 2 · a · notes of R-211 (`plan.md:5540–5544`; done) · split the normal form with the exported repository form, and
  never use the form as a path. R-211's outcome says `REPOSITORY_FILE` stays module-local.
- OP 3 · c · none · a trailing `]` is always taken off, so `https://[::1]` is not named; it fails toward `guessed`.
- OP 4 · a · notes of R-211 (same note; done) · a cited URL with user info keeps it in its normal form (= R3 n1).

R-200 (2 rounds, 5 notes): no Open points section; its review notes are below.

R-201 (2 rounds, 7 notes; R1 FAIL)
- OP 1 · c · closed · the two old untracked files, removed by Adrian.
- OP 2 · a · R-202 (done; B10 (a): the queue file removed, `refused/` pruned after 14 days) · a refusal file stays in
  `refused/` after a later request of the same name; who clears `refused/` and `queue/`.
- OP 3 · c · none · the header of `src/research/submission.ts` stays true (R-202 rewrote it later).
- OP 4 (under `## Round 2`) · c · none · `readdir` already sorts by name, so the order test passes without `.sort()`
  (= R2 n2).

R-202 (2 rounds, 11 notes)
- OP 1 · c · none · a results folder with no record is named at every sweep until the prune (= R1 n3).
- OP 2 · c · closed by (1) · the `modules.ts:14–16` sentence (= R1 n4).
- OP 3 · c · none · a damaged question record makes `limen status` and the step fail `BAD_DATA` each minute (= R1 n6).
- OP 4 · c · none · A-066's status test fails in a checkout with a long path; the gate passes it
  (`state-log.md:9684–9687`).

R-203 (1 round, 2 notes)
- OP 1 · a · R-082 (stage 9); done by R-206, which removed the suppression · `groupPeer`'s "split pending" suppression
  (= R1 n2).
- OP 2 · a · R-205; done by R-077 (`groupNext` names `limen group land <id>`) · the record's refusal could name
  `limen group land`.
- OP 3 · a · R-077's sheet (done) · the prompt text `templates/coordinator.md:8`; the file is gone at `HEAD`.
- OP 4 · c · none · Unmeasured: none.
- OP 5 · b · "the ticket that next rewrites `resolveJob`", none named · the comment of `resolveJob`
  (`src/job/reference.ts`) leaves out abandon (= R1 n1).

R-204 (1 round, 6 notes)
- OP 1 · a · R-207 (done; it removed `src/commands/group-wait.ts`) · an unanchored token regex (= R1 n1).
- OP 2 · a · R-206 (done) · `groupPeer`'s suppression (= R1 n5).
- OP 3 · c · none · a header line alone in a member's own tool output still counts (= R1 n6).
- OP 4 · c · none · the prompt texts are R-077's; `templates/` holds no text of the old form.

R-205 (3 rounds, 12 notes)
- OP 1 · c · closed by (5) (= R1 n2).
- OP 2 · c · answered by (4) (= R1 n1).
- OP 3 · c · closed by (6).
- OP 4 · a · R-206 (3) (done) · commands outside land and continue still name a continuation of the land job (= R2 n3).
  R-206 took `CRITERIA_FAILED` and the one-more-round wake; `CRITERIA_NOT_RUN`, `UNLANDED_WORK`, `ticket check`'s fix
  line and `limen status`'s unlanded lines stay R-205's open point (R-206 → Out of scope), each chain ending in the
  worker spawn through `JOB_NO_WORKTREE`.
- OP 5 · c · closed by (8) (= R2 n2).
- OP 6 · c · closed by (7) (= R2 n1).
- OP 7 · c · none (D-070 (2)) · `group close` stays outside the runner.
- OP 8 · a · R-206 (done) for the wake · the land job's wake is a done job's wake; its text is R-206's, and `limen
  status` and the board are "R-189's lines" (R-189 was done before R-205 and holds no line on the land job).
- OP 9 · c · none · the land job takes no review round of its own.

R-206 (3 rounds, 12 notes)
- OP 1 · c · = (4), a night default (section 2) · AC-5's exclusion of `src/job/migration.ts`.
- OP 2 · c · none · `test/job/group-events.test.ts:50` still uses a `lead-<session>` recipient (= R1 n6, part).
- OP 3 · a · R-208 (done) · `bin/limen-group-fixture.mjs`'s text (= R1 n6, part).
- OP 4 · c · OP only (kept as R-205's open point) · `CRITERIA_NOT_RUN`'s text still names a continuation.
- OP 5 · a · R-077 (done) · `templates/modules/group/manual.md`.
- OP 6 · c · settled by (10) · `group land` still lands a `done` final job with no final message.
- OP 7 · a · R-208 (done; its (3)) · round 3's notes: raw read errors and a FIFO in `readRunSync`, `NOT_MIGRATED` in
  `finalJobEnd`, `groupLines` on EISDIR or EACCES (= R3 n1, n2, n3).

R-207 (2 rounds, 9 notes)
- OP 1 · a · R-213 (done; D-258 (1)) · a `limen steer` to a held team job waits for the next batch, and one after the
  last batch is never delivered (= R2 n1).
- OP 2 · c · none · the abort check ends no hold under Pi 1.5.1 (= R2 n2).
- OP 3 · c · none · a pointer to the main session's round-2 runs.
- OP 4 · b · "the ticket that next changes the hold", none named · "the hold waits for a worker of its team that ends
  while it holds" may pass without the loop (`test/hook/group-peer.test.ts:329`) (= R2 n3).
- OP 5 · a · R-213 (done) · the steer delay, for the day session (a repeat of OP 1).

R-208 (3 rounds, 15 notes; R1 and R2 FAIL)
- OP 1 · c · closed (Change 9, (7)) · `test-context-size.mjs` failed 3 of 6.
- OP 2 · a · notes of R-077 (`plan.md:5560–5564`; done) · the group module text taught `--team` (= R2 n3).
- OP 3 · a · notes of R-077 (done; W3 (a)) · `templates/team.md` opened `# Group team`.
- OP 4 · c · closed by (9) (4) and (10) (5) · "team coordinator" wording.
- OP 5 · a · D-265 (3) and step 8.1 · whether the fixture is used, and its hand steps (a GitHub remote, root's owner
  entries, the owner channel's install); step 8.1's text names neither the fixture nor its steps (section 8).
- OP 6 · c · closed by the main session after round 3 · `docs/groups.md` → Start's "launches nothing" sentence.
- OP 7 · b · "the ticket that next changes either file" (D-092), none named · `test/job/finalize.test.ts:315`, `:340`
  and `test/u11-live-activity.test.ts:132` still say "a team's coordinator" (= R3 n2).
- OP 8 · c · none · the `GROUP_UNREADABLE` wake test asserts no log line; the rerun test fails at `HEAD` on `--team`
  (= R3 n3, n4).

R-209 (1 round, 3 notes)
- OP 1 · a · R-210 (done; Change 9, (8)) · a seat check of the research folder's bridge settings.
- OP 2 · a · R-210 (done; Change 7, (9)) · B16's refusal while the runner runs.
- OP 3 · c · none (R-210 → Out of scope left it) · `test/runtime/pi-stores.test.ts` "may" add the research link.
- OP 4 · a · R-210 (done; Change 3) · before step 8.2 `research-agent/auth.json` leads to no file; the runner refuses a
  missing store before Pi starts (= R1 n3).
- OP 5 · c · none · `docs/jobs.md`, `docs/setup.md` and `docs/seat/agent-setup.md` name only `install --account
  <agents>`; still true.

R-210 (2 rounds, 12 notes; OP 7 counts as three)
- OP 1 · c · none · the engine can replace its work folder with a link, within the accepted forged-end risk.
- OP 2 · c · none · `test/hook/entry.test.ts`'s `SESSIONS` does not name the research set.
- OP 3 · c · none · a deployment while research runs retries in the minute between runs; the refusal's `next` says so.
- OP 4 · b · "for the seat steps of 8.2", not in the step's text · a run the timer starts during a deployment can load
  two releases (= R1 n4).
- OP 5 · a · R-218 (done; D-262 (2)) · a report given only in `finish`'s handoff is lost (= R1 n6).
- OP 6 · c · none ("the install of step 8.2 would show it") · a `/home` that is itself a link makes every root refused.
- OP 7 (a) · b · none ("no ticket takes them yet", D-092) · three tests still combine mechanisms
  (`test/research/engine-run.test.ts:246`, `test/seat/research-account.test.ts:672`, `test/research/runs.test.ts:171`)
  (= R2 n2).
- OP 7 (b) · c · none · three rewrapped comments end on a short line (= R2 n3).
- OP 7 (c) · c · none (guessed; step 8.2) · `cgroup.procs` is read once, so a late child turns a timeout into `reaped`
  (= R2 n4).

R-211 (2 rounds, 9 notes)
- OP 1 · c · none · the research install does not probe git; a missing git shows as failed keys (= R1 n7, part).
- OP 2 · c · none · Node's `fetch` decodes `content-encoding`, so the cap is on the decoded body.
- OP 3 · c · none · the remaining risks: rendered text against HTML bytes, a host that serves other text.
- OP 4 · c · OP only ("no ticket rewrites them", D-092) · the clone-time test and the 0755 assertions do not pin what
  they name (= R2 n1, n2).

R-212 (1 round, 3 notes)
- OP 1 · c · none ("a later ticket may move it") · `test/runtime/start-queue.test.ts:115` rewrites its knob file in
  place (= R1 n2).
- OP 2 · c · none · the T-27 `JSON.parse` ratchet's baseline stays one above the count.
- OP 3 · b · "the ticket that next rewrites `readLoad`", none named · the knob's read failure is still a catch-all
  (`src/runtime/queue-reading.ts:181`) (= R1 n1).

R-213 (1 round, 2 notes)
- OP 1 · c · none (step 8.1 names R-213) · a steer handed over when no worker runs starts one more turn (Risk 1).
- OP 2 · c · none · the fake-engine story waits up to 30 s and 10 s (= R1 n2).

R-214 (3 rounds, 10 notes)
- OP 1 · a · notes of R-215 (`plan.md:5572–5575`; done) · a `researcher` list makes `jobRoute` refuse `ROUTE_MISSING`
  (= R1 n3).
- OP 2 · a · notes of R-078 (`plan.md:5565–5568`; done) · `templates/judge.md` named `report-1.md` and `report-2.md`
  (= R1 n2).

R-215 (2 rounds, 10 notes)
- OP 1 · a · notes of R-078 (`plan.md:5569–5571`; done, Change 8) · two orphaned continuation goldens (= R1 n6).
- OP 2 · c · none · spawn's help line still says "a module role with its task".
- OP 3 · c · none ("`hook/wake.ts` is outside the Change's files") · the hook's log and toast name a project wake by
  `wake.key.slice(0, 12)`, so a research wake reads "the research wake of 2026-12-11-d" (`hook/wake.ts:969`).
- OP 4 · c · none · the quota resume of a pre-R-210 researcher's or judge's job fails each sweep `ROLE_BY_RUNNER`; the
  seat holds no such record (= R1 n5).

R-216 (2 rounds, 6 notes)
- OP 1 · c · none ("a fallback would be a constant of `src/job/quota.ts`") · a wait with no reset and no fresh usage
  reading holds its slot indefinitely; it rings `failed:quota` once.
- OP 2 · c · none · the alert's subject, the question's folder slug, leaves through the public relay (= R1 n3).
- OP 3 · c · none ("not in Change") · `limen status` does not show the wait.
- OP 4 · c · none · a request a job writes after the reset re-hands the run with no resume counted (= R1 n1).
- OP 5 · c · closed by the main session · `docs/seat/agent-setup.md:182` (= R2 n1).

R-217 (1 round, 3 notes) and R-218 (1 round, 2 notes): no Open points section; every note "no change".

R-078 (1 round, 3 notes)
- OP 1 · a · R-077 (done) · `synthesisRule()`'s doc comment names only the judge's task; R-077 adds the final round.
- OP 2 · c · OP only ("No ticket rewrites T-10's scan; R-086 … is the nearest, D-092") · "7 to 40 lower-case
  hexadecimal digits" carries no T-10 mark, and T-10's `UNIT_WORD` scan misses "digits" (= R1 n2).

R-079 (3 rounds, 12 notes; R2 FAIL)
- OP 1 · c · none ("not in Change's list") · `hook/wake.ts`'s comment on `sendProjectWake` names only some header
  sources (`hook/wake.ts:948–954`).
- OP 2 · c · none (Out of scope) · `templates/quality.md:13` still says "The task names the stretch of work. When it
  does not, start from the last `spec/quality/` file, or from the board's PROVEN window".
- OP 3 · c · none ("at `HEAD` and outside this ticket") · the hold header's git calls can throw `GIT_FAILED` out of the
  delivery loop (= R1 n3, part).
- OP 4 · c · accepted · a forged close with ticket-number codes still adds to the count (= R2 n2).
- OP 5 · c · accepted · long doc comments restate Decisions (A-085).
- OP 6 · b · "the ticket that next rewrites spawn's tests" (D-092), none named · the `QUALITY_ROLE_TASK` test checks two
  inputs (`test/cli/spawn.test.ts:338`); R-215 changed that file since, without the split (= R3 n1).
- OP 7 · c · accepted · with two findings commits on parallel branches, `--topo-order -1` may take either (= R3 n2).

R-080 (2 rounds, 9 notes)
- OP 1 · b · "R-081", no line holds it · `docs/jobs.md:41` says an active ticket without `touches:` warns, with no
  Picture condition, and the ticket template's line 7 still says to replace `YYYY-MM-DD` with today ((7) (7), R1 n4,
  R2 n1).
- OP 2 · c · accepted · `/activity.json`'s `work` is upper-case now (= R1 n5).
- OP 3 · b · "R-083's renaming", no line holds it · the `inlineText` test stays in `test/u6-frontmatter.test.ts`
  (= R1 n6).
- OP 4 · c · none · the `CONTRACT.md` example's `opened: 2026-10-06`.
- OP 5 · c · none ((7) (5)) · `src/project/summary.ts` keeps its own `primaryCheckout`.
- OP 6 · c · none ((2)) · `picture build` in a non-job linked worktree with no `LIMEN_CONTEXT_ROOT` refuses
  `NO_PUBLISHED_COPY`.
- OP 7 · b · "the ticket that next changes the lookup" (D-092), none named · `primaryCheckoutOf` names no checkout in a
  submodule or with a separate Git folder (= R2 n2).
- OP 8 · c · accepted · "the plant's body" against "place ids" (= R2 n3).
- OP 9 · c · closed · R-080's four throwaway files, removed by Adrian.

R-167 (2 rounds, 10 notes)
- OP 1 · c · accepted · a rewrite that fails after a close leaves `ticket done`'s markers with `next` `limen spec fix`,
  land's close a null `next`; the next check refuses `MAP_SOURCE_MOVED` (= R1 n2).
- OP 2 · c · none · no change is measured on the seat; `## Measurement` has no row for R-167.

Review notes onward that are not an open point:
- R-200 R1 n1 · a · notes of R-202 (`plan.md:5550–5553`; done) · a process that dies between the record's write and
  the request's leaves a `queued` record with no request.
- R-200 R1 n2 · a · notes of R-202 (same note; done) · a queued question keeps its slot after the module is switched
  off.
- R-200 R2 n1 · a · notes of R-201 (`plan.md:5529–5532`; done) · two comments speak of R-201's service in the present
  tense.
- R-201 R1 n2 · a · notes of R-210 (`plan.md:5537–5539`; done) · a request's `folder` field is used only as the
  runner's own file name.
- R-201 R2 n3 · a · notes of R-202 and R-210 (`plan.md:5533–5536`; done) · three comment lines past 120 columns.
- R-204 R1 n4 · a · R-085's note naming `cabinet` (`plan.md:5080–5083`; planned) · rename "cabinet".
- R-211 R1 n1 · a · notes of R-202 (`plan.md:5554–5559`; done) · a cited source that `URL.parse` refuses keeps its
  text, password included, in `checkCitation`'s reason.
- R-215 R2 n1 · a · R-216 (done) · until R-216 a quota-stopped question ended `failed` with a research wake.
- R-194 R1 n2 · a · step 8.4 · jiti's own load of an entry is not tested.
- R-206's reviewer's T-30 remark (`review.md:66–67`) · b · "whichever ticket next rewrites that header", none named ·
  the doc comments of `groupHeader`.

Outside the outcomes:
- Gate 5.7's two points outside the outcomes are closed: the usage poll's `TOKEN_EXPIRED` while the seat idles by
  R-192 (1) (A-108), and the smoke job by R-193 (A-109).
- Ticket numbers the outcomes misname: R-194 OP 5 and R-195 OP 2 send comment fixes to "R-086, which makes comments
  resolve", but R-084 is "Comments resolve and name no person" (`plan.md:4473`); R-196 OP 1 sends the header's bound
  to "R-085, which sets the context-message budgets", but R-086 does (`plan.md:4475`).
- Every stage-8 ticket's Rollback (and 69 `ticket.md` in all) writes `git revert $(git log --format=%H
  --grep='^R-NNN:' adrian-rebuild)`; from the repository root `git log … adrian-rebuild` exits "fatal: ambiguous
  argument 'adrian-rebuild': both revision and filename" (checked read-only), and works with `--` after it. c, no
  destination.
- The stray `/tmp/r214-round2-fails-before.txt` (section 3): Adrian's to remove, with the line given.

Totals: 132 open points in 29 outcomes (R-200, R-217 and R-218 have no section), counting R-210's OP 7 as three. Marks:
(a) 32, (b) 16, (c) 84.

The (b) points:
- R-194 OP 5; R-195 OP 2; R-196 OP 1;
- R-197 OP 1 and OP 5; R-198 OP 1;
- R-203 OP 5; R-207 OP 4; R-208 OP 7;
- R-210 OP 4 and OP 7 (a); R-212 OP 3;
- R-079 OP 6; R-080 OP 1, OP 3 and OP 7.

Ten review notes are no open point: (a) 9, (b) 1.

## 5. Unmeasured

"No M-NN" means the item names no metric of `## Measurement` as its measure.
- R-192: the alert on the seat (ntfy delivery from the alerts account, its read of the real `usage.json`, a real
  expiry, Claude Code's renewal within the grace, the renewal command on the seat's install): no M-NN, step 8.3.
- R-193: phase 4's block on a fresh x64 or arm64 box, and phases 7 and 10 on a fresh project: no M-NN, no step.
- R-194: two items, step 8.4:
  - the start times against 7.9's numbers, "each hook's step below a second": M-14;
  - jiti 2.7.0's handling of an entry under `tryNative: false`: no M-NN.
- R-195: the length of the `limen migrate --dry-run` report on the seat's two projects at a0.8.0's deployment: no
  M-NN; it names the deployment, no 8.x step.
- R-196: whether the seat's gh 2.46.0 takes `--jq '.jobs[] | [.id, .conclusion, .name] | @tsv'` and prints the job's
  log: no M-NN, step 8.5.
- R-197: the setup and the doctor on the seat's layout: no M-NN, no step ("the ticket adds no deployment step").
- R-198: the coordinator runs `limen file-review <id>` from `next`, and the work lands without abandon: M-08, M-06;
  step 9.1.
- R-077: two items:
  - whether real teams follow the texts: M-11, step 8.1;
  - the team's and the coordinator's sizes within today's budgets: M-13, no step (R-086 sets the final values).
- R-200: two items, no M-NN, no step:
  - the entropy rule's false refusals and misses on real questions;
  - the spool on the seat (its owner and modes), R-201's install.
- R-201: two items, no M-NN, step 8.2:
  - the default ACL with the sticky bit and mode 1770, `ProtectHome=yes` with `/var/lib/limen/published` readable,
    `systemd-analyze verify` of the two units;
  - the journal under systemd (one line per file, exit 4 on a stuck folder).
- R-202: the agents' account reads `results/` and `refused/` by their modes, and one question is filed end to end:
  no M-NN ("no metric M-01–M-14 covers research"), step 8.2.
- R-204: two items, no M-NN, step 8.1:
  - how members and the coordinator read the new JSON form;
  - whether Pi 1.5.1 keeps `structuredContent`.
- R-205: a real group's land on the seat: no M-NN, step 8.1 (its row's Seat is `—`).
- R-206: the coordinator's one wake per group on the real Pi, with no turn per batch: no M-NN, step 8.1.
- R-207: two items:
  - the engine side of the hold under the real Pi and the bridge (a long await, the continuation, whether a
    `message_end` comes for the entry): no M-NN, step 8.1;
  - a held team job keeps its job slot until its workers end or its deadline: M-09, no step.
- R-208: a real Pi run of the fixture's group: no M-NN, step 8.1 (its row's Seat is `—`).
- R-209: the owner change to the research account's uid, and the owner's login: no M-NN, step 8.2.
- R-210: three items:
  - the sandbox and the login on the seat (every directive of `limen-research-run.service`, `systemd-analyze verify`
    and `security`, the hidden paths, the login under `CLAUDE_CONFIG_DIR`, `cgroup.procs` after a clean run, one
    question end to end): no M-NN, step 8.2;
  - whether `kendex:rate-limit` fires for the 5-hour limit in a research run: no M-NN, "E-9's seat check", no step
    number;
  - the failure kinds of research runs: M-11, no step.
- R-211: the fetch on the seat (git under the scan unit with `ProtectHome=yes` and `PrivateTmp=yes`, a blobless clone
  over https, Node's `fetch` from the research account, the 1,320 s bound on a slow host): no M-NN, step 8.2.
- R-213: the real Pi 1.5.1 and bridge side of the held steer (it reaches the model; Pi does not refuse it silently):
  no M-NN, step 8.1.
- R-214: the judge's run on the seat (it reads `sources/` and `sources.json` through Pi's `read` under the sandbox,
  modes 0755 and 0644, three runs fit the shared Max window): no M-NN, step 8.2.
- R-215: the wake's delivery in a live coordinator session and its handling: no M-NN ("no metric … covers research";
  M-08 named for later), step 8.2.
- R-216: two items:
  - the re-queue on a real 5-hour limit, and `quota-exhausted` on the seat: M-11, no step;
  - the alerts account's read of `.limen/research/` under the seat's umask, and the runner's removal of a re-queued
    run's work folder between two scans: no M-NN, step 8.2.
- R-218: whether a real model that has no end tool ends its turn with its report: no M-NN, step 8.2.
- R-078: two items:
  - whether a real judge writes the forms and a real researcher cites in the exact form: M-11, step 8.2;
  - the two task budgets are the sizes at R-078: M-13, no step (R-086).
- R-079: whether the seat's coordinator runs `limen spawn quality` when the wake comes: no M-NN ("while the quality
  module is off"), no step.
- R-080: two items, no step:
  - the size of the Picture parts of the coordinator's and the worker's context messages: M-01 and M-13;
  - a reader of the model file: no M-NN.
- None: R-199 ("Nothing here is unmeasured"), R-203 (OP 4), R-212, R-217 ("None"), and R-167 (no section; OP 2 says
  nothing is measured on the seat and no row exists).

Totals: 38 items in 27 tickets. 28 name no M-NN, and 8 of those also name no seat step: R-193, R-195 (the deployment,
no step), R-197, R-200's two, R-210's reset time ("E-9's seat check"), R-079 and R-080's model-file reader. Seat steps
named: 8.1 (8 items), 8.2 (11), 8.3, 8.4 (2), 8.5 and 9.1; none names 8.0. M-14 is the only metric whose "after" is a
stage-8 step (8.4).

## 6. New error codes and fixed wordings

Method: quoted strings matching `UPPER_SNAKE`, and single upper-case words of four or more letters, in `src`, `hook`,
`seat` and `bin`, compared between `a0.7.0` and `HEAD`. Then bare words, for codes written inside message text. Then the
literal code of each `refused(`, `usageError(`, `environmentError(` and `new LimenError({ class, code })` at both refs.
- `UPPER_SNAKE`: 477 quoted strings at `a0.7.0`, 521 at `HEAD`; 53 new and 9 gone.
- Single words: 6 new (`BOUND`, `ENDING`, `HOPS`, `READS`, `RESEARCHERS`, `SOURCES`), constants named in comments; 3
  gone (`PARKED`, `DROPPED`, `NEXT`, the board's upper-case section set, replaced by `TICKET_SECTIONS` in R-167).
- Bare words: 151 new, 48 of them among the new quoted strings; the other 103 are constants, none a code (for example
  `MIXED_RUN`, `UNDER_A_RUN`, `NOT_IN_USE`).
- Constructor codes: 336 distinct (class, code, file) entries at `a0.7.0`, 347 at `HEAD`; 16 new codes, 10 gone from
  the calls. One of the 10, `TOKEN_REFUSED`, stays: R-192 builds it through `loginFailure` (`seat/usage-poll.ts:227`).
- Limits: 97 registry entries at `a0.7.0`, 109 at `HEAD`; 14 new, 2 gone (below).

New error codes, 15, with the ticket of their first commit:

Refused (exit 1), 9:
- R-200: `RESEARCH_NO_SOURCE`, `RESEARCH_SECRET`, `RESEARCH_TOO_LONG` (`src/research/scanner.ts`, `next` null).
- R-205: `GROUP_NOT_FINISHED`, `GROUP_NO_FINAL` (`src/job/group-land.ts`).
- R-167: `MAP_SOURCE_GONE` (`next` null), `MAP_SOURCE_MOVED` (`next` `limen spec fix`) (`src/spec/ticket-check.ts`).
- R-079: `NOTHING_LANDED` (`src/job/spawning.ts`, `next` null).
- R-077: `GROUP_COORDINATOR_ONLY`, the rename of `GROUP_LEAD_ONLY` (`src/job/group-control.ts`).

Usage (exit 2), 2:
- R-079: `QUALITY_ROLE_TASK` (`next` `limen spawn quality`).
- R-206: `MEMBER_GROUP_ID` (`next` `limen group status`).

Usage or refused by the source of the role, 2 (`src/runtime/roles.ts`):
- R-205: `ROLE_NO_ENGINE`: exit 2 for spawn's first word, exit 1 for a continued job of a role with no engine.
- R-215: `ROLE_BY_RUNNER`: exit 2 for `limen spawn researcher|judge` (a researcher's `next` `limen research submit
  '<words>'`, else null), exit 1 for `limen continue` of an old researcher's or judge's record.

Environment (exit 4), 2:
- R-200: `RESEARCH_NO_SPOOL` (`src/research/submission.ts`; outside `refuses`, R-200 (10)).
- R-208: `GROUP_UNREADABLE` (`src/job/group-cabinet.ts:209`).

Other new codes and constants:
- Internal (class `internal`, exit 5), from R-202: `FILING_WITHOUT_RUN` (`src/job/filing.ts:541`). No R-202 file
  names it.
- Constants and limit places, 31, not codes: `AFTER_RESET_MS`, `EMPTY_SETS`, `FINAL_RESULT_BYTES`, `KEY_MS`,
  `LOGIN_CODES`, `NO_LINE`, `QUESTION_CHARACTERS`, `QUESTION_FILE_BYTES`, `QUOTA_RESUMES`, `RANDOM_BITS`,
  `RANDOM_CHARACTERS`, `REASON_CHARACTERS`, `RENEWAL_GRACE`, `REQUEST_BYTES`, `RESEARCH_EVENTS`, `RESEARCH_PASSES`,
  `RESEARCH_SETS`, `RESEARCH_STORES`, `RESULTS_MS`, `ROUTE_LISTS`, `RUN_BOUND_MS`, `RUN_BOUND_SECONDS`, `RUN_BYTES`,
  `RUN_FILE_BYTES`, `RUN_IDS`, `SLUG_CHARACTERS`, `SOURCE_BYTES`, `SPOOL_MODE`, `STEER_PERCENT`, `TICKET_WORK_ROLES`,
  `TOOL_CALLS`.
- Environment names and test knobs, 6: `CLAUDE_CONFIG_DIR`, `LIMEN_COORDINATOR` (a comment), and the test knobs
  `LIMEN_RESEARCH_FILE_REPOSITORIES`, `LIMEN_RESEARCH_RUN`, `LIMEN_RESEARCH_SPOOL`, `LIMEN_RESEARCH_STATE`.
- New limits, 14: `quality-landings` (R-079); `research-question-characters`, `research-random-characters`,
  `research-random-bits`, `research-slug-characters` (R-200); `research-request-bytes` (R-201); `research-run-minutes`,
  `research-end-bytes` (R-210); `research-sources`, `research-source-bytes`, `research-fetch-seconds`,
  `research-fetch-hops` (R-211); `research-reason-characters`, `research-results-days` (R-202). Gone:
  `herdr-request-bytes` (R-206), `group-wait-seconds` (R-207).
- New failure kinds: `request-lost`, `module-off` (R-202), `quota-exhausted` (R-216). New wake kinds: `quality`
  (R-079), `group` (R-206), `research` (R-215).

Gone: 9 error codes.
- R-208: `BAD_ENGINE`, `BAD_TEAM`, `NO_TEAM` (usage).
- R-206: `GROUP_LEAD_HOOK`, `GROUP_NO_LEAD`, `GROUP_OTHER_LEAD` (refused), `UNSAFE_HERDR_PANE_ID` (environment).
- R-207: `GROUP_WAIT_MEMBERS_ONLY` (refused), with the command `group wait`.
- R-077: `GROUP_LEAD_ONLY` (refused), renamed `GROUP_COORDINATOR_ONLY`.
- Removed forms now exit 2: `limen group start --team` (R-208, `REMOVED`, `next` the same start without `--team`);
  `limen group wait` (R-207, an old name, `next` null); `limen spawn researcher|judge` (R-215); `limen spawn quality
  "<task>"` or `--task-file` (R-079); a spawn of `group-land` (R-205). The old `--role`'s `instead` now names `limen
  spawn quality` and `limen research submit` (R-079 Deviation 3, R-215 Deviation 2).

Codes that existed at `a0.7.0` and changed: `FINDINGS_NOT_FILED`'s `next` (R-198); `LAND_IN_GROUP` raised from the
record (R-203) with a `next` (R-077); `GROUP_PACKET_UNCOMMITTED`'s text and `next` (R-077); `GROUP_RECORD` declared for
land (R-077) and widened (R-206, R-208); `ROUTE_MISSING`'s team list (R-208) and researcher list (R-214) cases;
`NOT_COORDINATOR` for group start and the coordinator's group commands (R-206); `GROUP_NOT_FOUND`, `GROUP_RECORD` and
`GROUP_UNREADABLE` from `limenRoot` (R-208); the `next` of `REVIEW_FAILED`, `RUN_NOT_PASSED`, `REVIEW_GIVEN`,
`BRANCH_CHANGES_BOARD`, `TICKET_CHECK_FAILED`'s fix line and `JOB_NO_WORKTREE` for a role with no engine (R-205);
`CRITERIA_FAILED` and the one-more-round wake (R-206); `TOKEN_REFUSED` and the poll's `next` (R-192).

Codes that tickets call new but that existed at `a0.7.0`: none.

Fixed wordings: no stage-8 file names texts "for the gate" or "the session's words". The texts below are the ones the
outcomes name. All are the session's or the implementers' words unless marked.
- Adrian's choice:
  - R-077: the start sentence of `templates/modules/group/manual.md`, the sheet's (b): "Start a group when a ticket
    gains from independent answers of several models, or when the owner asks for one." (D-263 (1));
  - R-079: the quality wake's header, the sheet's (a) of Q-161 (D-250 (1)): "Limen counted <n> landings since <path |
    the project's first landing>; the limit qualityLandings is <N>." / "Run limen spawn quality to start a quality
    pass; it runs beside other work and gates no land.";
  - R-195: the report lines by his 1a–4a: "nothing to do: every job folder holds a record (<c>)", "…, none with an
    abandon branch that lacks its tip", "…, <u> of them with an abandon branch that lacks its tip, named above",
    "modules: none in use".
- The session's texts sent with Q-173 (version 6), which Adrian's answer did not change: R-078's texts T1–T4
  (`templates/synthesis.md`, `judge.md`, `researcher.md`, the research module text) and R-077's T5–T8 (the group
  module text, `group-member.md`, `team.md`, the coordinator's part), with the round line "Your final message is your
  round <n> result; Limen saves it for the next round." (D-262 (7) (6)).
- D-251 (6) (a session decision): R-202's help line "queue a question whose sources it names; Limen files two reports
  and a judgment in spec/research/"; D-251 (1): the judge's steer "write your judgment now." (R-214).
- R-192: `seat login <CODE>`; the renewal step "log in to Claude Code on this account: as this account, in a login
  shell (bash -l, …), run <executable> auth login and open the link it prints".
- R-193: the smoke ticket "Seat smoke: a worker job ends done and changes no file"; phase 7 "Owner channel and Herdr
  coordinator".
- R-194: `seat/deploy.ts`'s "next: end each coordinator's Pi session and run /usr/bin/node
  /opt/limen/seat/coordinator.ts start <project root> in its pane again, since /reload keeps the code its process
  loaded (…, step 0.3)".
- R-196: the check wake's "the jobs of failed run <id>: gh api repos/<repository>/actions/runs/<id>/jobs --jq …" and
  "a job's log: gh api repos/<repository>/actions/jobs/<job id>/logs".
- R-197: the doctor's row "root-owned Node <NODE_MAJOR> or newer interpreter" and its fix "install root's Node as
  docs/seat/agent-setup.md phase 4 says: …".
- R-200: the refusals (for example "word N of the question has the form of a random key: …"), `queued <folder>: …`, the
  group line "questions for the research account, each naming its sources", and the `MAX_JOBS` texts "1 research
  question holds a slot" and "until the owner raises maxJobs".
- R-201: the journal's `removed <name>: <kind>`, `refused <name>: <code>`, `queued <name>`, and the units' header.
- R-202: commits `Research <folder>: report <n>` and `… judgment`; headers `# Report <n> of <folder>`, `# Judgment of
  <folder>`, `- Open divergences: <n>`, `- Citation <k>, line <n>: proven|guessed: <reason>`; the trailer
  `Limen-Command: file-research <folder>`; status `Research questions (N):`.
- R-203: `LAND_IN_GROUP`'s "job <id> belongs to group <group>; a member's job never lands on its own, only its group's
  result does"; "a mistake guard, not a boundary (A-029)" in the guards' comments.
- R-204: the delivery header `[limen-group-delivery:<token>]` with one JSON line (`events`, `omitted`, `retained`,
  `evidence`), whose form is the inventory's 4(b)5 under D-254 (3).
- R-205: "land job <id> of group <feature> (<run>) is done on limen/<id> at <tip12>; review that tip, then limen land
  <id> merges it"; "no engine runs job <id>, so no continuation of it".
- R-206: the `group` wake "Group <id> finished: its final result <path> holds <n> open divergences." with its variants,
  then "Run limen group land <id> to make a job at its final result's tip, which review and limen land take as any
  job."; `result.md`'s "Next: settle the final result's open divergences, …"; the start line "--rounds lacks final, …,
  so Limen added it last: <rounds>".
- R-207 and R-077: `group wait`'s old-name entry, "Limen's delivery of workers' ends" and "a member's turn stays open
  while its workers run, and their ends reach it as messages" (D-262 (7) (9)).
- R-208: `ROUTE_MISSING`'s "… has no team list; every group start refuses until the owner sets the team list, …";
  `REMOVED`'s "limen group start --team was removed with teams' routes from the owner's routes file (R-208); …"; the
  marker `role="team"`.
- R-210: the journal's "handed run <n> of a question of project <id> to the runner" and "collected run <n> …"; the end
  details "the run ended with no end file" and "the engine ended with no report".
- R-211: the index reasons ("beyond the 20 sources a report may have fetched", "a redirect leads outside the sources
  the question names", "the fetch did not end within 60 s", …) and "a cited URL holds a user name or a password, which
  the fetch never sends".
- R-214: `ROUTE_MISSING`'s "… researcher: expected one route or a list of 2 routes, got a list of <n>; …"; the judge's
  task labels `## Report <n>`, `Sources folder:`, `Sources index:`.
- R-215: the research wake "Research <folder>: Limen filed spec/research/<folder>/judgment.md, which holds <n> open
  divergences, counting each one resolved with a guessed citation." then "Read it and settle each open divergence
  yourself; ask the owner a true tie with limen ask --kind decision."; "Research <folder> was refused: <CODE>:
  <message>." then "Fix what the refusal names and run limen research submit again."; "Research <folder> failed:
  <kind>, …". The example forms are D-261 (1)'s; Deviation 3 departs from them.
- R-216: the alerts `<project> failed:<kind> <folder>` and `<project> failed:quota <folder>`; the sweep's "the research
  question <folder> waits for the subscription limit's reset: run <n>, resume <k> of 3 at <time>"; the detail "run <n>:
  the subscription limit stopped it again after 3 resumes"; README's "No path, job text or command line leaves the
  seat, and of a job's label or a research question nothing but the slug of its first words …".
- R-217: "the result holds no line "<ID>: resolved: <evidence>" or "<ID>: open: <A> / <B>"", "- Synthesis: none, no
  divergence line", and the wakes' "… is no synthesis, since it holds no divergence line.".
- R-218: README's "… the run has no `finish`, neither the tool nor its hook, so its final message is its report."
- R-167: `map: <file>:<line>: <old> → <new>`, `map.source-moved` and `map.source-gone` with their fix lines; `spec
  fix`'s summary "commit spec/build.md from the ticket folders and rewrite the map's moved sources".
- R-198: the registry caller "a reviewer's end, limen seat sweep for a lost runner, the coordinator if not filed".

## 7. Findings closed (`plan.md` → `## Tickets` → Sources)

`audit.md` gives each finding a `Status` and a `Decision`.

| Ticket | A-NNN (row) | `audit.md` Status; Decision |
|---|---|---|
| R-192 | A-108 | new (medium); "fix — R-192 (D-247)" |
| R-193 | A-109 | new (low); "fix — R-193 (D-247)" |
| R-194 | A-107 | new (low); "fix — R-176 (D-234)": the Decision names R-176, not R-194, the cut |
| R-196 | A-110 | new (low); "fix — R-196 (D-247)" |
| R-197 | A-111 | new (medium); "fix — R-197 (D-248)" |
| R-212 | A-112 | new (medium); "fix — R-212 (D-256)" |
| R-217 | A-113 | new (critical); "fix — R-217 (D-262)" |
| R-218 | A-114 | new (high); "fix — R-218 (D-262)" |
| R-199 | A-034 | known; fix (`limen decide --quote`; the quote checked by code) |
| R-200 | A-014 | known; fix (`maxJobs` counts every running job, any role) |
| R-201, R-210 | A-004 | new; fix (T1; B2c: the researcher starts through an account of its own) |
| R-210, R-216 | A-016 | known; fix (one structured failure cause; the resume after the reset) |
| R-202, R-078 | A-046 | known; "rejected / fix" (Limen files `report-<n>.md` and `judgment.md`) |
| R-203 | A-029 | new; fix (guards on environment and tool names are mistake guards; state conditions) |
| R-204 | A-069 | new; fix (a peer batch is structured data under a fixed header) |
| R-205, R-167 | A-045 | new; fix (`limen spec fix`; the map's `sources:` rewrite with Picture on) |
| R-205 | A-075 | known; "rejected (compliant)" (group rounds advance in code; land inherits A-012, A-013, A-045) |
| R-206 | A-080, A-082 | both new; fix (peer findings reach the lead only with the final result; hooks by role) |
| R-079 | A-071 | known; "fix (via G1.13) — closed by G1.13" |
| R-080 | A-048 | known; fix (tickets and board a core module; Picture serves record data) |
| R-167 | A-072 | new; fix (`limen ticket check` also checks the map's `sources:` with Picture on) |
| R-195, R-198, R-077, R-207, R-208, R-209, R-211, R-213, R-214, R-215 | none | — |

Totals:
- 26 references to 22 distinct findings: A-004, A-014, A-016, A-029, A-034, A-045, A-046, A-048, A-069, A-071, A-072,
  A-075, A-080, A-082, A-107 and A-108–A-114.
- 10 tickets cite none: R-195, R-198, R-077, R-207, R-208, R-209, R-211, R-213, R-214, R-215.
- Shared within stage 8: A-004 (R-201, R-210), A-016 (R-210, R-216), A-045 (R-205, R-167), A-046 (R-202, R-078).

Earlier stages also cite some of these findings: A-004 (R-087, R-056), A-014 (R-062, R-153), A-016 (R-097, R-029,
R-034, R-059, R-132), A-029 (R-026, R-107, R-050, R-060, R-148, R-150), A-034 (R-051, R-052, R-179, R-180, R-072), A-045
(R-164, R-165, R-166, R-066), A-048 (R-007, R-061, R-140), A-072 (R-165, R-066), A-082 (R-044) and A-107 (R-176). Every
one of those rows is done, and no row of stage 9 cites any of the 22.

Cited by ticket text but not by its row (the main ones): A-008 in 11 tickets (R-077, R-078, R-079, R-199, R-200, R-201,
R-204, R-206, R-211, R-214, R-215; R-214 (1) fences the reports by it); A-012, A-013, A-031 and A-070 (R-205); A-030
(R-208, R-214); A-033 (R-206, R-208); A-035 (R-198); A-047 (R-216); A-050, A-067, A-081, A-083 (R-210); A-051 (R-079,
R-215); A-054 (R-192); A-066 (R-202); A-085 (R-077, R-078, R-079, R-080); A-004 (R-192, R-214); A-111 (R-193); A-112
(R-203, whose gate found it); A-113 (R-078).

Found in stage 8 and fixed in the stage, A-108–A-114:
- A-108–A-110 at a0.7.0's deployment (D-247, `d711cace`);
- A-111 by R-193's first implementer (D-248; added in R-193's commit `79a3da73`);
- A-112 in R-203's gate (D-256; added in R-203's commit `d2860c87`);
- A-113 and A-114 from R-077's and R-078's text inventories (D-262, `6d2f5e78`).

Audit state:
- Only R-079's outcome says a finding is closed: A-071, "the finding G1.13 closes". The others say their ticket is
  done.
- `audit.md` has no `Final` field (`grep -n '^- Final'` finds nothing). Its Polish header still says "pole Final dojdzie
  w etapie 6" (line 31) and counts "fix 103, accepted-risk 1, rejected 9, rejected / fix 1".
- A-097–A-114 have their sections and no row in the `## Findings` table, which ends at A-091 (line 489).
- A-107's Decision still names R-176 alone, and A-075's Decision is "rejected (compliant)" while R-205 cites it.

## 8. Seat steps 8.0–8.5

Each step lists the tickets and decisions it rests on, and what a ticket's outcome, review or decision says the step
must add or check. "Not in the step" means the step's text at `HEAD` lacks it. The plan writes the steps in the order
8.0, 8.3, 8.4, 8.5, 8.1, 8.2. D-265 (1) deploys a0.8.0 on 2026-12-12 after gate 5.8, (2) keeps groups and research off
in synchronizer and ledger, and (3) runs 8.1 and 8.2 in a basic scope outside them, 8.2 possibly on another day
without a new deployment. Its check, `.night/seat-a0.8.0-runbook.md`, does not exist yet; `## State` → `Next` 4 lists
what it must hold.

- 8.0 Deploy a0.8.0 by 0.1–0.3 with the full SHA from gate 5.8, plus the checks of a0.7.0 that waited for a project's
  work (D-247 (2)) and the resolver unit's order at boot (R-172 OP 6).
  - In the step: 7.11's synchronizer gate by the agents' account in a temporary clone of its `main` on root's Node 26;
    7.4's tab names during the window's trial job in limen-scratch; 7.10's expiry (`limen status` in limen-scratch
    lists no D-001); a reboot if the seat has not booted since 7.6, the boot's journal, `systemd-analyze
    critical-chain`, `getfacl`, and each system unit of the agents' account ordered after
    `systemd-user-sessions.service`.
  - 0.3 restarts every coordinator through the start tool; since R-194 a `/reload` keeps the old code, and
    `seat/deploy.ts`'s `next` says so (`plan.md:5679–5680`). 8.4 needs those fresh starts.
  - Not in the step:
    - R-206 → Migration: `limen migrate --dry-run` names a leftover `.limen/group-leads/` and each open group run, "run
      limen group stop <id>, then limen group close <id>, before the deployment"; R-203 → Risk: whether a seat project
      holds `.limen/groups/` is unknown;
    - R-195 → Unmeasured: the length of the `limen migrate --dry-run` report on the two projects; R-195 → Risk: the
      runbooks of a0.8.0 and later are written from this release. 0.4 runs a dry run only "where the step says so", and
      8.0 does not;
    - R-201 (Change 4): `seat/deploy.ts` gains the seat service `research`; with no research scan installed it prints
      that the service is not installed, with its install command (expected at a0.8.0);
    - R-210 (Change 7, (9)): `seat/deploy.ts` and `seat/engine-setup.ts` refuse while the research runner's unit is
      active ("a deployment now would mix two versions of Limen in one research run"); R-210 OP 4: a run that the
      timer starts during a deployment can load two releases;
    - the engine tree (an inference from the code, not stated by a ticket): since R-210, block `engine`'s 5.3 and 5.20
      also check the research agent folder and the third store link (`seat-check.mjs:55`, `:1882`), and R-209 →
      Migration says "the next install builds `research-agent/` in the tree"; `seat/deploy.ts` runs no engine install,
      and no step 8.0–8.5 names one but 8.2's `--research` run, so block `engine` may FAIL on a tree that predates
      R-209 until root runs `seat/engine-setup.ts install` again.
  - Rollback care (0.7), from the tickets:
    - R-196: an older validator refuses `runs`, so the rollback removes the `.limen/checks/<sha>` files that hold it;
    - R-192: an older reader refuses a `usage.json` with `expiredAt` until the reverted poll's next run (2 minutes;
      the subagent's reading of the outcome, not stated by the ticket);
    - R-205: a job record with `landsGroup` reads as bad data after a revert (none exists while groups are off); R-208:
      records with role `team` read as an unknown role, so the revert runs with no group run open; R-217: a judgment of
      the new form needs its count set back by hand (none while research is off); R-167: a rewritten map keeps its
      current paths, which the older warning accepts;
    - R-201 and R-210: the research units are disabled and removed by Adrian.
  - The `Tools:` commits `0df73dd3` and `7875dacf` (2026-12-09, `seat-check.mjs`) and R-210's change of 5.3 and 5.20
    reach the seat with this tag.
- 8.3 A-108's fix (R-192): a refused or missing login, and a `TOKEN_EXPIRED` that engine work after the expiry did not
  renew, ring the phone once as `seat login <CODE>`; the usage poll's journal names the renewal command.
  - Rests on R-192 (1)–(2) and its Risk: a hand-written `usage.json` while `limen-usage.timer` is stopped, first with
    `TOKEN_REFUSED` (rings at once), then with `TOKEN_EXPIRED` and an `expiredAt` before the window's trial job started
    (rings once the grace has passed).
  - R-192 → Unmeasured adds, not in the step: ntfy's delivery from the alerts account, the alerts account's read of the
    real `usage.json` through the granted passage, and the renewal command on the seat's install.
  - R-192 OP 4: the stale reading the step provokes is the review's note 3, accepted.
- 8.4 A-107's cut (R-194): block `coordinator`'s 5.10 `LOOK` after a fresh start of each coordinator and one job's first
  turn (M-14), against a0.7.0's 16.4–18.5 s and 12.4 s.
  - Not in the step: R-194's expected result, "each hook's step below a second"; jiti 2.7.0's handling of an entry
    (R-194 → Unmeasured, R1 n2); "a coordinator that does not start after a0.8.0's deployment is R-194's first suspect
    (rollback by revert)" (`state-log.md:8498–8499`).
- 8.5 A-110's fix (R-196): as the agents' account in synchronizer's checkout, the two `gh api` commands of a check
  wake's header for run 47710988965, each exit 0, the second printing the job's log.
  - Matches R-196's Change 3 and Risk; R-196 → Unmeasured asks the same of gh 2.46.0's `--jq`.
- 8.1 Groups, "only when switched on: a trial group of two teams runs detached and lands through `limen group land`
  (R-077, R-204, R-206, R-207, R-213, R-217)".
  - D-265 (3): on a disposable repository that `bin/limen-group-fixture.mjs` makes, a trial group of `draft` and `final`
    that lands through `limen group land` and its review, passing by `docs/groups.md` → Reproducible proof setup
    (line 109). D-263 (6): the trial runs without the estimate threshold.
  - Not in the step:
    - D-265 (3)'s scope: the fixture's repository, the rounds `draft` and `final`, and the review of the land job;
      "only when switched on" is D-265's switch in the fixture, not in a project;
    - R-208 (4) and OP 5: the fixture prints the steps it cannot take, a remote (a GitHub repository the owner makes and
      pushes to by hand), root's owner entries and the owner channel's install (`docs/seat/README.md` → The owner
      channel, steps 1, 3, 4), then the start tool's command, then `limen group start <feature> --detached --timeout
      30m --rounds draft,critique,final`; its `limen init` registers the project in the account's registry, and it
      sets `maxJobs` 3;
    - "two teams": the fixture's `routes.json` holds a team list of three routes (`bin/limen-group-fixture.mjs:13`,
      `:60`), and a group's teams are that list's entries;
    - R-205 (a real group's land) and R-208 (a real Pi run of the fixture's group) name 8.1 in their Unmeasured items,
      and neither is in the step's list (both rows say Seat `—`).
  - What the outcomes ask 8.1 to show: real teams follow the texts (R-077, M-11); members and the coordinator read the
    JSON batches, and Pi 1.5.1 keeps `structuredContent` (R-204); the coordinator's one wake per group (R-206); the
    hold's engine side and whether a `message_end` comes for its entry (R-207 Deviation 1); a steer reaches a held team
    job and Pi does not refuse it silently, and the extra turn of R-213's Risk 1 (R-213); the results hold divergence
    lines (R-217).
- 8.2 Research, "only when G1.11 is switched on: create the research account with its own Claude login and an open
  network, install the queue scanner, submit one question (item 1; B2c; R-201, R-202, R-209, R-210, R-211, R-214,
  R-215, R-216, R-217, R-218, R-078)".
  - D-265 (3): in the scratch project with research switched on, after the research account's one-time setup, one
    question whose reports and judgment Limen files with each citation's check, and whose one wake counts the open
    divergences. D-251 (8), (14): Adrian names the account and logs it in.
  - Not in the step:
    - the commands the outcomes give: `node /opt/limen/seat/research-account.ts install --account <research account>
      --agents <agents' account>` (R-201); `node /opt/limen/seat/engine-setup.ts install --account <agents>
      --research <research>` (R-209); the login with `CLAUDE_CONFIG_DIR=/var/lib/limen-research-run/claude`
      (R-210, `docs/seat/README.md` → Research step 4); the runner's timer, enabled by that install (R-210 →
      Migration);
    - the scratch project's owner files: the research switch in `limits.json`, and a `researcher` route (one, or a list
      of two) and a `judge` route in `routes.json`, refused `ROUTE_MISSING` before the queue when missing (R-214);
    - git for the research account: the research install probes no git (R-211 OP 1);
    - the checks the outcomes ask: the default ACL with the sticky bit and mode 1770, `ProtectHome=yes` with the
      published copy readable, `systemd-analyze verify` of the scan's units, one journal line per file (R-201); the
      agents' read of `results/` (0755) and `refused/` (0644), one question filed end to end (R-202); the owner change
      to the research uid (R-209); every directive of `limen-research-run.service`, `systemd-analyze verify` and
      `security`, the hidden paths, `cgroup.procs` after a clean run (R-210, with OP 6's `/home` link and OP 7 (c)'s
      late child); git under the scan unit, a blobless clone over https, Node's `fetch`, the 1,320 s bound (R-211); the
      judge reads the sources through Pi's `read`, and three runs fit the shared Max window (R-214); the wake's
      delivery (R-215); the alerts account's read of `.limen/research/` under the seat's umask, and the runner's
      removal of a re-queued run's work folder (R-216); a report given as the final message (R-218); the judge's forms
      and the researchers' exact citations (R-078); divergence lines (R-217).
  - R-200 → Risk names 8.2 as research's install too, and R-200 is not in the step's list.

Tickets named by a step: R-192 (8.3), R-194 (8.4), R-196 (8.5), R-077, R-204, R-206, R-207, R-213 (8.1), R-201, R-202,
R-209, R-210, R-211, R-214, R-215, R-216, R-218, R-078 (8.2) and R-217 (8.1, 8.2). That is 19 tickets, and each row's
Seat column matches its step. Every row whose API is not `—` (R-194, R-201, R-204, R-206, R-207, R-209, R-210, R-213)
is among them.

In no step:
- R-193, R-195, R-197, R-198, R-199, R-200, R-203;
- R-205, R-208, R-212, R-079, R-080, R-167.
- That is 13. R-205 and R-208 name 8.1 in their outcomes, R-200 names 8.2, R-195 the deployment, and R-198 step 9.1.

Docs under `docs/seat/` changed in stage 8:
- `README.md`: Alerts and Sweep (R-192, R-216); On the box (R-193); the start tool (R-194); the GitHub doorbell
  (R-197); Engine and Research (R-201, R-209, R-210, R-211, R-214, R-202, R-216, R-218, R-078).
- `agent-setup.md`: phases 4 and 6 (R-192); phase 4's Node 26.15.0 tree and links, phase 7's owner channel first,
  phase 10's smoke job on a ticket (R-193); Upgrade step 1 (R-210); line 182 (R-216, by the main session).
- `docs/remote.md` (outside `docs/seat/`): R-194, R-197.
- Not changed: `docs/remote.md:56` and `:171` "Node 24" and its Herdr 0.9.1 (R-197 OP 1); `docs/jobs.md:198`'s login
  sentence (R-192 OP 3).

## 9. Night questions

`adrian-rebuild/.night/questions.md` exists, untracked, with 1,952 lines; it was last modified on 2026-12-05 at 15:49.
It holds 48 questions (`## Q-` headings); the last is Q-156 (R-159, stage 6). 44 carry `Status: resolved`, as gate
5.7's inventory read them.

Stage 8 wrote no question to the file:
- the night of 2026-12-09/10: "The night wrote no `.night/questions.md` entry" (`state-log.md:8675`);
- the night of 2026-12-10/11: "no question for Adrian" after its first and second runs (`:8993`, `:9149`); its third
  run ended `end-time` with R-206's night default;
- the night of 2026-12-11/12: "`.night/questions.md` holds no new entry" (`:9620–9621`, `:9731–9732`) and "The night
  wrote no `.night/questions.md` entry" (`:9808`).

Each `BLOCKED` was settled without the file:
- by day, under D-183 (with D-186 where marked) in its `ticket.md`: R-200 (`-104`), R-201 (`-104`), R-208 (`-107`),
  R-210 (`-107`), R-078 (`-112`); R-194's by Adrian's own act ((3), no D-NNN);
- by night, as night defaults: R-080 ×2, R-209 and R-206.

Asked by day in the conversation. `.night/sheets/` holds `Q-163.md`–`Q-166.md`, `Q-168.md` and `Q-173.md`–`Q-175.md`;
Q-167 stands in Q-166's sheet and Q-169–Q-172 in Q-168's (D-259, D-260); Q-159–Q-162 have no sheet file:
- Q-159–Q-162: R-079's sheet and the night of 9–10, first sent as 79.1–79.3 outside the hook's form; D-250 (1);
- Q-163: R-078's sheet, settled by two independent checks and never asked (D-251);
- Q-164: no trial of the implementer's context cap, D-253;
- Q-165: the night of 10–11, D-257;
- Q-166, Q-167: the course check, D-259;
- Q-168–Q-172: the course check's questions, D-260;
- Q-173 and Q-174: who starts a group, and its parameter, D-263 (1)–(2); Q-175 was checked by the session and not sent.

Asked without a Q-NNN: R-195's sheet (1a–4a, before D-250 (2)); D-246 and D-247; R-194 (3) and (4); D-265 (gate 5.8's
question on groups and research). `## State` → `Next` 5 still waits for "Adrian's answer on the Q-NNN numbering".

Project questions on the seat are the coordinators', not the rebuild's: synchronizer's Q-001 (F026's docs; its close
open in `Next` 5) and limen-scratch's Q-003 of step 7.3 (D-001, its expiry read at 8.0).

## Counts

1. Settled points: 140 numbered `## Decisions` items labelled D-183 (or D-183 and D-186), in 27 tickets.
   - None is confirmed by a later decision of Adrian's, but R-167 (1)–(5) are kept in substance by D-260 (5); none is
     overturned.
   - None has a record of a listing; R-215 (1) and R-216 (1) were planned for the message of 10:00 (`Next` 0 of `-109`
     to `-111`).
   - Not counted: 19 choices of Q-173's sheet labelled D-186 alone (R-077 10, R-078 9), sent with the question.
   - Plan level: D-248, D-249, D-250 (4)–(5), D-251, D-252, D-254–D-256, D-258, D-261, D-262, D-263 (3)–(6), D-264 and
     D-265 (3) are settled; D-260 (1)–(2) and (5) keep the research and group splits and R-167 in substance; D-263 (1)
     supersedes D-262 (5)'s reading.
2. Night defaults: 16 items in 4 tickets (R-079 7, R-080 6, R-209 2, R-206 1). All are listed to Adrian; none is
   answered. The night of 2026-12-11/12 made none.
3. Items for gate 5.8 or Adrian:
   - "gate 5.8" is named in two ticket files (R-208 (4) and OP 5; R-078 `ticket.md:139`), in D-259, D-261 (2), D-262
     (3) and (7), D-265 and step 8.0, in `Next` 3–4, and in the draft summary (`state-log.md:9812–9826`) with R-215's
     and R-216's items;
   - the course check names D-261 (2)'s and D-262 (3)'s and (7)'s readings, and the cost measurement runs at the gate;
   - Adrian's own seat acts: 8.2's account and login, 8.3's hand-written `usage.json`, 8.1's fixture steps, and 8.0's
     reboot if due; one stray file (`/tmp/r214-round2-fails-before.txt`) is his to remove.
4. Open points: 132 in 29 outcomes: (a) 32, (b) 16, (c) 84.
   - 10 review notes are no open point: (a) 9, (b) 1.
   - Three outcomes misname a stage-9 ticket (R-194, R-195, R-196); every Rollback's `git log … adrian-rebuild` is
     ambiguous without `--`.
5. Unmeasured: 38 items in 27 tickets.
   - 28 name no M-NN, 8 of them no seat step either.
   - Seat steps named: 8.1–8.5 and 9.1; none names 8.0. M-14 is the only metric measured at a stage-8 step (8.4).
6. Codes: 15 new error codes (9 refused, 2 usage, 2 usage or refused, 2 environment), 1 internal, 31 constants and 6
   environment names; 14 new limits and 2 gone. 9 codes are gone (`BAD_ENGINE`, `BAD_TEAM`, `NO_TEAM`,
   `GROUP_LEAD_HOOK`, `GROUP_NO_LEAD`, `GROUP_OTHER_LEAD`, `UNSAFE_HERDR_PANE_ID`, `GROUP_WAIT_MEMBERS_ONLY`,
   `GROUP_LEAD_ONLY`). No texts are named for the gate; Adrian chose R-077's start sentence, R-079's header form and
   R-195's report lines.
7. Findings: 26 references to 22 distinct A-NNN. 10 tickets cite none. A-108–A-114 were found and fixed in the stage.
   `audit.md` has no `Final` field, and only R-079's outcome calls a finding closed (A-071).
8. Seat steps: 6 (8.0–8.5), written in the order 8.0, 8.3, 8.4, 8.5, 8.1, 8.2, naming 19 tickets; 13 tickets are in
   no step. The outcomes ask for additions the steps' texts lack in 8.0 (group runs before the deployment, the migrate
   report, the research service line and the runner's refusal, the engine tree), 8.1 (D-265's fixture scope, its hand
   steps, three teams, R-205 and R-208), 8.2 (the install, login and route commands, git, and the checks of nine
   tickets), 8.3 and 8.4. The runbook D-265 names does not exist yet.
9. Night questions of stage 8: 0. The file is unchanged since 2026-12-05, with 48 questions. Asked by day: Q-159–Q-174
   (Q-163 never asked, Q-175 not sent), and five questions without a Q-NNN.

Side effect, outside the repository: the scratchpad `/tmp/claude-1000/s/174088286253/scratchpad/` holds the compared
string lists (`codes-a0.7.0.txt`, `codes-HEAD.txt`, `single-*.txt`, `words-*.txt`, and under `inv58/` the
constructor codes, the limit names and the scripts), the extraction brief (`brief.md`) and this file.
