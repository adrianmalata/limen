<!-- PL: Wynik R-114 (28.11 przy `9a54a8f`, z poprawkami rundy 1 recenzji H1–H6; runda 2 PASS): manual koordynatora
ma tytuł „Coordinator manual”, komentarz źródła w każdej sekcji i reguły z powodem; fragmenty usuwane przez późniejsze
tickety zachowują słowa z `HEAD` poza zmianami wymuszonymi przez skany, kryteria, T-34 i poprawkę H1 (lista
w odchyleniu 3). Skany `test/templates.test.ts` obejmują manual, a nowy test pilnuje zdania T-34 (1); żadna część
pakietu w wiadomości nie ma limitu 1000 linii, co test sprawdza dla siedmiu rodzajów części, a osiem testów budżetu
w ≈tokenach (moduły włączone, bez zapasu) równa się rozmiarom po poprawkach (koordynator 11 832). Bramka 1613/1613;
referencję koordynatora zapisał test po `git rm`, a późniejsze zmiany tekstu przeniesiono do niej ręcznie
(odchylenie 2). -->

# R-114 outcome

## Done

- Change 1, `templates/manual.md` (34,166 → 30,151 B, the source comments included): the title is "# Coordinator
  manual"; every section, the title's included, carries one `<!-- source: <IDs> -->` line right under its heading; the
  sections are Coordinator session, Seat, Project files, Board, Policy precedence, Jobs, Routes, Watched jobs, Tabs,
  Default loop (steps 1–7, so the "step 7" of `## Outside paths` and of `templates/modules/group/manual.md` still holds),
  Outside paths, Spec keeper, Tasks, Own work, Questions for the owner, Recovery.
  - Rewritten literally, each rule with its reason, with T-08's, T-18's and T-21's words: the opening paragraph, Seat
    ("window" is a sentence, V-4 (a)), Project files, Jobs, steps 3 and 4 and step 7's last sentence, Outside paths,
    Questions for the owner, Recovery but its two kept passages. "Pulse" is "activity" (T-18).
  - T-34 (1)'s sentence stands verbatim at the end of step 3; "about five minutes" is gone, and T-34 (2)'s sentence "A
    question you cannot answer from a few files is a survey ticket" takes its place, with the passage's own reason.
  - Kept passages (V-10 (a)), each section's source comment naming the ticket that removes it: Coordinator session
    (R-050), Board (R-066), Policy precedence (R-062), Routes (R-062), Watched jobs (R-050, R-073), Tabs (R-067, R-050),
    Default loop steps 1, 2, 5, 6, 7 and the wake internals of step 4 (R-062, R-065, R-066, R-067, R-051, R-069, R-070,
    R-071), Spec keeper (R-066), Tasks (R-067, R-066), Own work (R-065, R-063, R-062), "Nothing validates moves or
    blocks work." (R-065) and two passages of Recovery (R-062, R-068). Deviation 3 lists every change of their words.
  - Facts that another part of the coordinator's message holds left the manual (A-085, AC-10): the seat, seam and slice
    definitions (glossary), the ticket's sections and length (specs register), the handoff's evidence rule (agent
    register: claim labels, ran apart from believed), "decide engineering questions yourself" (capability frame), and
    "never spawn a coordinator or lead job" (group module; with the module off, `spawn --role coordinator` refuses with
    `MODULE_OFF`, `src/runtime/roles.ts:52`). Deviation 4 lists the other removals with their reasons.
  - Review round 1 (`ticket.md` → `## Decisions`, "2026-11-28 review round 1"):
    - H1: "the lanes" and "these lanes" of Board (`:45`) and Tabs (`:94`) name the state folders, as Project files does:
      "generated from the state folders of `spec/features/`", "a view of these folders; the folders stay truth", "Two
      readers of the state folders" (Deviation 3).
    - H2: each of the three instructions states its reason (T-14). Step 4's "Then read the job's log, session and
      commits, and `git diff HEAD...<branch>`" (`:133`) takes the next sentence, on what `done` means, as its reason, in
      one sentence; Recovery's "Judge its progress from …" (`:180`) ends "because they show what the job did while it
      printed nothing"; "A nearly finished worker needs a continuation …" (`:181`) ends "because a continuation runs in
      the job's own session and worktree, and a new job starts without them" (the `continue` entry,
      `src/registry.ts:325`).
    - H3 (A-085): the opening's "Start every worker and reviewer with `limen spawn`, because Limen tracks, wakes and
      lands only the jobs that it started." left, since the kept table row "That session runs `limen spawn`" holds it
      (R-050); the Seat section's ", and only the seat stays on" left, since the glossary's `seat` is "the always-on
      host".
    - H6: the Seat section names the remote guide `limen/docs/remote.md`, as the message names the other package files.
- Change 2, `test/templates.test.ts`: the named exception `NOT_YET` is gone, so all seven scans read the manual. The
  sentence splitter of the A-085 scan drops a piece with no letter (Deviation 1). H4: a new test, "T-34: the coordinator
  manual holds the mistake guard's sentence on waiting word for word", checks that `templates/manual.md` holds
  `WAKE_SENTENCE` of `src/runtime/mistake-guard.ts` exactly, so a ticket that removes the Default loop's passages keeps
  T-34 (1)'s sentence by a test (z. 14); the file's opening comment names it.
- Change 3, `test/runtime/context-message.test.ts`: one table `BUDGETS` in ≈tokens (UTF-8 bytes / 4, rounded, as
  `context-size.mjs:66` counts for M-01) and one test per role, "T-09: the <role>'s context message with every module on
  is at most its budget", on a project as `limen init` leaves it with every module switched on in `limits.json`. The
  table's comment says that a text that adds tokens removes as many or records a raise in `adrian-rebuild/plan.md` →
  `## Decisions`, and that R-086 sets the final values (M-13). The budgets equal the sizes after the round-1 fixes, with
  no headroom: coordinator 11,832 (11,816 before them, 13,156 at `HEAD`), worker 2,804, reviewer 2,202, judge 1,451,
  keeper 3,063, researcher 1,468, quality 1,551, group team 1,546; each was read with its budget at 0. In
  `src/runtime/context-message.ts` a package part (frame, glossary, manual, role, job part, registers, module texts)
  comes whole through `headedText`/`wholePart`, and a project file's part (vision, styleguide, `AGENTS.md`) keeps
  `boundText` with its notice; `boundText` and `boundLines` stay for the communication hook's board digest and
  reminders. The old T-10 test is "T-10: a project file's part over 1,000 lines is cut …", unchanged by round 1. H5: the
  package-part test is "T-10: each kind of package part over 1,000 lines comes whole, with no notice, since the role's
  budget bounds the message": in a package copy it adds 1,001 lines to each of seven parts (the frame above `## Cue`;
  1,001 glossary terms, which the owner register uses so that the message holds them; the manual; the worker's text;
  the job part; the agent register; the picture module's worker part) and asserts that the coordinator's message and
  the worker's with the picture module on hold each part to its last line with no notice; it reports the kinds that
  were cut.
- Change 4: `CONTRIBUTING.md:35` (no line bound for the registers; the budget test), `CONTRIBUTING.md:37` and
  `docs/setup.md:185` (every section of a package text has a source comment; `:185` also names the two bounds), the
  header and `MAX_CONTEXT_LINES` comment of `src/runtime/context-message.ts`, the comment of the old T-10 test.
  `docs/setup.md:97` and `:187` stay (Deviation 5). M-13's plan note is the main session's.
- Change 5: `git rm test/runtime/context-message/owner-facing-coordinator.md` (staged deletion), then the A-051 test
  wrote it again from the builder's output; with the round-1 fixes it is 39,239 B (44,534 at `HEAD`); no other file of
  `test/runtime/context-message/` holds the manual (`git grep -l "Coordinator manual" -- test` names only this one).
  Deviation 2 for the later edits copied into it by hand.

## Proof

All commands from the repository root at `9a54a8f`, with the change and the round-1 fixes in the working tree, after
the last edit.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/runtime/context-message.test.ts test/templates.test.ts` (AC-1, AC-2) | 0 | 53/53 (45 + 8) |
| `node adrian-rebuild/tools/fails-before.mjs test/runtime/context-message.test.ts test/templates.test.ts` (AC-3) | 0 | both fail at `HEAD` (`## Fails before`) |
| `git grep -n -e 'Agent shop manual' -e '[Pp]lausible' -e '[Uu]nverified' -e 'PLAUSIBLE' -e '\<[Hh]uman\>' -e '\<plant\>' -e 'about five minutes' -e 'Limen wakes you when a job ends; end your turn instead of waiting.' -- templates/manual.md` (AC-4–AC-7) | 0 | one line, `:132`, AC-7's sentence; so AC-4, AC-5 and AC-6 match nothing (exit 1) and AC-7 matches (exit 0) |
| `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-114.gate` (AC-8) | 0 | 1613/1613, fail 0, cancelled 0, skipped 0, 369.8 s |
| `npx biome check --error-on-warnings .` (AC-9) | 0 | 311 files |
| `npx tsc --noEmit` | 0 | — |
| `node adrian-rebuild/tools/check.mjs` (AC-9) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 36 files |

No test failed in the gate run. The gate holds 10 tests more than R-046's 1603: the eight budget tests, the T-10
package-part test and the T-34 test. The main session's own gates (`gate.mjs --out
node_modules/.rebuild-review/R-114.gate`, protocol step 4): exit 0, 1612/1612 before review (368.1 s) and 1613/1613
after round 1 (367.1 s), each followed by `fails-before.mjs test/runtime/context-message.test.ts
test/templates.test.ts` → exit 0. M-13's row in `plan.md` → `## Measurement` names this ticket's budget test since
D-142, so Change 4's plan note needs no edit.

## Fails before

Before the change, with only the tests changed and the budgets at 0 to read the sizes:

- `node --test test/templates.test.ts` → exit 1, 7 tests, 3 pass, 4 fail: the T-14 metaphor scan
  (`templates/manual.md:30: filing cabinet`, `:115: blast radius`, `:116: appease a checker`, `:139: not a gate`,
  `:141: proof lane`, `:159: latches the session`), the T-18 scan (19 lines with "human" or "plant"), the T-09 scan
  (eight sections without a source comment, from `# Agent shop manual` to `## Recovery`) and the A-085 scan (the two
  tables' `|---|---|` and the `|` after a row's full stop, which Deviation 1 settles).
- `node --test test/runtime/context-message.test.ts` → exit 1: the T-10 package-part test (then for the manual alone,
  `actual: [ false, true ]`, the part cut at 1,000 lines with its notice) and the eight budget tests, which read the
  sizes at `HEAD` (coordinator 13,156, worker 2,804, reviewer 2,202, judge 1,451, keeper 3,063, researcher 1,468,
  quality 1,551, group team 1,546).

AC-3 on the final tree, `node adrian-rebuild/tools/fails-before.mjs test/runtime/context-message.test.ts
test/templates.test.ts` → exit 0, first line `fails-before: test/runtime/context-message.test.ts, test/templates.test.ts
fail at HEAD (exit 1)`, its tail the T-09 scan on `HEAD`'s manual.

Round 1's new tests:

- H5, the T-10 package-part test over seven kinds: `node adrian-rebuild/tools/fails-before.mjs
  test/runtime/context-message.test.ts` → exit 0; at `HEAD` every kind is cut (stack frames left out):

  ```
  fails-before: test/runtime/context-message.test.ts fail at HEAD (exit 1)
  ✖ T-10: each kind of package part over 1,000 lines comes whole, with no notice, since the role's budget bounds the message
    AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    + actual - expected
    + [
    +   'capability frame',
    +   'glossary',
    +   'manual',
    +   "role's text",
    +   'job part',
    +   'register',
    +   'module part'
    + ]
    - []
  ✖ T-09: the coordinator's context message with every module on is at most its budget
    AssertionError [ERR_ASSERTION]: 13156 ≈tokens, over the budget of 11816
  ```

  That run was before the budget was set again; with the final table the coordinator's line reads "over the budget of
  11832". The job roles' budget tests pass at `HEAD`, since their messages do not hold the manual.
- H4, the T-34 test, passes at `HEAD`, whose manual holds the sentence (`templates/manual.md:113` there), so
  fails-before cannot show it. A mutation shows it fails for its one reason: with the sentence removed from step 3 of
  the working tree's manual, `node --test --test-name-pattern='T-34' test/templates.test.ts` → 1 test, 0 pass, 1 fail:

  ```
  ✖ T-34: the coordinator manual holds the mistake guard's sentence on waiting word for word
    AssertionError [ERR_ASSERTION]: templates/manual.md lacks: Limen wakes you when a job ends; end your turn instead of waiting.
  ```

  The sentence was restored before any other edit, and the same command then passes.

## Deviations from the ticket

1. `test/templates.test.ts`: the A-085 scan's `sentences` drops a piece with no letter (`/\p{L}/u`), because the
   manual's two tables (Coordinator session, Herdr layout; both kept passages) gave the "sentences" `|---|---|` and `|`
   twice. Change 2 names only the exception's removal; without this the scan reports markup, not a repeated fact.
2. The reference `test/runtime/context-message/owner-facing-coordinator.md` was written by the test after `git rm`, as
   the night default asks. The later edits of the manual's text were then copied into it by hand, because the file was
   by then untracked, so `git rm` no longer reaches it and `rm` is denied: four in the first run (step 3's reason, two
   Recovery bullets, and the removal of a Recovery sentence) and seven in round 1 (the opening, Seat, Board, Tabs, step
   4 and two Recovery bullets). The A-051 test compares it with the builder's output byte for byte and passes.
3. Each change of a kept passage's words, with what forced it (T-18 scan and AC-5: "human", "plant"; T-14 scan: the
   metaphor list; AC-6 and T-34 (2); T-34 (1): the manual keeps one sentence on waiting; AC-10: a fact another part
   holds; H1: a word that the rewritten Project files section left with nothing to refer to), and each sentence that
   left a kept passage because its fact is not the mechanism the named ticket removes (it would otherwise leave with
   that ticket):
   - Coordinator session: "plant" → "project" three times (T-18). "Never `limen spawn` a "lead" or coordinator job for
     that role." left (AC-10, the group module). "It owns tickets and `spec/build.md`, and it decides spawn and merge."
     left for the opening paragraph (not R-050's). "A limen job (`LIMEN_JOB=1`) is never the plant owner or a group
     lead, even when labeled "lead"." left: the group half is the group module's "a job cannot start one" (AC-10), and
     T-18's "project owner" would name the owner of T-21; code refuses a group start from a job
     (`src/job/group-control.ts:162-165`). The `--kind` sentence of `:135` joined this section.
   - Board: `:37`'s "NOW and PROVEN in `spec/build.md` are a view of these lanes; the lanes stay truth." joined it.
     H1: "generated from the lanes" → "generated from the state folders of `spec/features/`", and "a view of these
     lanes; the lanes stay truth" → "a view of these folders; the folders stay truth".
   - Policy precedence: `:45`'s quota sentence left for Recovery, rewritten, since the resume is R-034's, not R-062's
     (`test/job/wake-text.test.ts:99` cites the manual for it); `:43`'s pointer "(below)" stays.
   - Routes: "human judgment" → "the owner's judgment" (T-18).
   - Watched jobs: "human" → "owner" four times (T-18).
   - Tabs: "plant's" → "project's" (T-18); "human" → "owner" six times (T-18); "Job files remain truth; " left the Herdr
     layout paragraph (one copy in `## Jobs`, A-085). H1: "Two readers of the lanes" → "Two readers of the state
     folders".
   - Step 2: "That spawn is detached, also in Herdr: a log-tail tab, the timeout, the tool-call cap and process
     containment." left (one copy in `## Jobs`); "Stay available to the human." left (T-34 (1), T-18).
   - Step 5: "when the blast radius is" → "when the change touches" (T-14); "Stay free; use the wake." left (T-34 (1)).
   - Step 6: "the human's visual review" → "the owner's" (T-18); "to appease a checker" → "for them" (T-14); "Each round
     is a fresh spend, not momentum:" → "Each round is a fresh spend:" (T-14); "Do not buy a third round." → "Do not
     start a third round." (T-14).
   - Step 7: its last sentence (outside paths, not R-065's) is rewritten with its reason, "feature" → "ticket".
   - Tasks: the slice line and "The seam is a file and the first edit in it." left (AC-10, the glossary; V-3 (a));
     "**In Herdr, the handoff is ordinary `spawn` (detached).**" left (one copy in `## Jobs`); `:133`'s evidence rule for
     a handoff left (AC-10: the agent register's claim labels and its rule to keep what you ran apart from what you
     believe; T-07 keeps the rule as prose, which the agent register is).
   - Own work: "the expensive-blast-radius list" → "the list of expensive failures" (T-14); "A dig past about five
     minutes becomes a survey job:" → "A question you cannot answer from a few files is a survey ticket:" (AC-6, T-34
     (2)); "proof lane" → "test run" (T-14).
   - Kept passages keep "lane" for a review or check lane (Policy precedence, Routes, step 5) and "lead" (as R-046's
     F4), and repeats inside one ticket's passages stay, since they leave together (`:135`'s route flags beside `:59`
     in Routes, R-062).
4. Rules of `HEAD` that the rewrite removed with no new copy, with the reason:
   - `:3`, `:28` (the package's texts; no project file replaces them): code guarantees it (A-042) and it is a maintainer
     fact (A-038), so the sentence leaves (T-09).
   - `:26` "The coordinator gets it in its context message, once per session; a worker is pointed at the file.": the
     message's own vision part shows it (T-09). `:27` "read it before writing or modifying specifications and keep it in
     context while modifying files": the message holds the styleguide whole and an edit of code brings its sections
     (A-041); "never product scope or speech": the styleguide's own text says what it is.
   - `:39` the ticket paragraph: the specs register holds the sections, the length and "direction and a starting seam,
     not an edit list" (AC-10); its question rule joined "Questions for the owner".
   - `:51` "`--detached` is accepted and changes nothing." (the help, `src/registry.ts:174`) and "(JSON stream, timeout,
     tool-call cap)"; `:53` the defaults "(2 hours by default)" and "(30 minutes by default)" (code constants in prose,
     T-10), the `queued` output line, the late start notice, "the default is 2, and `continue` keeps the parent's" (the
     help) and "Time in the queue does not count against the timeout." (the timeout is R-062's route choice) (T-09).
   - `:65-76` the list of job controls, where a line restates `limen --help` (T-19 (5) puts that list in the registry;
     T-09): `open`'s tab closes, `stop`, `land` (step 7 holds the close, step 4 "`done` … not that the ticket is
     finished"), `ticket done` (step 7), `status` (step 3), `abandon` (Recovery), `--prepare` (the help; "Usual value:
     `pnpm install …`" is one project's command). The cleanup line is `## Jobs`; the `UNLANDED_WORK` refusal names its
     next step itself.
   - `:113` "Use `limen status --all` or `limen show <id>` for detail." (the help); `:114` "A final `error` or `aborted`
     stop reason records `failed`." (the record shows the state).
   - `:135` the id printing and `ids.job` (the command's own output), "Pulse words are live observations, not stored
     workflow state." and "`limen status` is the bounded health check; … Job records remain canonical if any display is
     missed." (one copy in `## Jobs` and step 3).
   - `:139` "This is craft, not a gate.", "A typo need not perform a ceremony.", "Review is a cost paid for expensive
     mistakes, not a default tax on every commit." (slogans of the T-14 list, whose rule step 5 holds); the "full
     hands" list (the opening paragraph and Own work hold it, and its "clean up worktrees" contradicted `:75`); "Default
     to making reversible engineering decisions and advancing accepted work without asking for confirmation." (the
     capability frame's first rule, AC-10).
   - `:147` "All runtime truth is inspectable …", `:157` "do not keep waiting for a wake that already failed to surface.
     Notifications are only a convenience." and `:159` "If state is messy, inspect it …" (one copy in `## Jobs` and step
     4); `:157` "After updating the installed `limen`, `/reload` …" (an update and its reload are the owner's deployment
     steps, `plan.md` → `## Deployment`, and R-110's notice names each changed text); `:159` "No harness rule owns these
     files." (false since S1+: a record changes only through the transition function, A-019) and "Hygiene never latches
     the session." (T-14).
   - `:150` "`tail -f .limen/jobs/<id>/log` — that is a window, not a command" (V-4 (a)), "A steer to a worker that has
     already posted its handoff is a new spawn." (`## Jobs`: a finished job gets more work with `limen continue`) and
     "`done: …` records done" (the help of `limen stop`); `:151` the repair and re-review task (one copy in step 6);
     `:153` "The branch survives, and so does the worktree …" (`## Jobs`: the sweep never removes work that has not
     landed).
   - New sentences: "Create a ticket with `limen ticket new "<what becomes true>"`, because it takes the next free
     number." is `:36`'s "allocate the next unused `FNNN`" with the command that does it; T-34 (2)'s survey sentence.
5. `docs/setup.md:97` and `:187` are unchanged, since both stay true: the manual keeps the Herdr layout rules as a
   passage R-050 removes, and `:187` describes the communication hook's reminders, whose line bound Change 3 leaves
   (it bounds the message's package parts only). The false sentences were `docs/setup.md:185` and `CONTRIBUTING.md:37`
   (the manual as the one package text without source comments) and the header of `src/runtime/context-message.ts`.
6. H5 asks that "the T-10 test" prove the seven kinds whole "while a project file over 1,000 lines is still cut with
   its notice". The second half stays the separate, unchanged test "T-10: a project file's part over 1,000 lines is cut
   to 1,000 with a notice that names the file and its length", because T-29 (3) gives each test one mechanism; the new
   test covers the seven package kinds.

## Unmeasured

- unmeasured: M-05 — the coordinator's behaviour with the rewritten manual (the same-task runs).
- unmeasured: M-13 — the final budget values, which R-086 sets from the size measured at the close of the rebuild + 10 %.
- unmeasured: M-01 — the fixed context per role at the close of stage 4 (the main session; see Open point 1).

## Open points

1. `adrian-rebuild/tools/role-context.mjs` still fails (R-046 → Open point 1: `resolvePreamble` imported from
   `src/job/spawning.ts`), so M-01's tool cannot measure; the budgets here were read from the builder through the test.
2. The init template of the vision (`templates/spec/vision.md:3`, a project file outside the scans) says "Human-owned"
   and "The coordinator may propose changes but does not invent or rewrite this intent unprompted.", which repeats the
   manual's vision rule in a project as `limen init` leaves it; a project's own vision need not hold it.
3. `docs/setup.md:93` names "the plant" (T-18), outside the lines of Change 4.
4. The kept passages still describe the subscription footer, `limen watch`, `<board …>` routes and the keeper; their
   tickets (R-050, R-062, R-066, R-067, R-073) remove them and must keep the budget test green or record a raise.
5. `CONTRIBUTING.md:37` lists what `test/templates.test.ts` fails on and does not name round 1's T-34 test, since the
   round's task was H1–H6 and the budgets alone; the list stays true, but a maintainer learns of the check from the
   test only.
6. The keeper's text (`templates/keeper.md:13-14`, a passage R-066 removes) still says "lane" and "generated from the
   lanes", outside this ticket's paths.
