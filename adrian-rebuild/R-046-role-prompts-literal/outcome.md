<!-- PL: Wynik R-046 (część 1, 28.11 przy `c290921`, po poprawkach rund 1 i 2): teksty ról,
rejestry, rama możliwości i pliki modułów są dosłowne (reguła i powód), z komentarzem źródła pod każdym nagłówkiem
(poza manualem koordynatora do R-114), który jedna funkcja `withoutComments` usuwa z wiadomości, kotwicy cue,
przypomnień i pakietu grupy. Wiadomość ma słownik tylko z terminami, których używa, i jedną część wspólną dla jobów;
fragmenty, które usuwa późniejszy ticket, zachowują słowa z `HEAD` poza zmianami wymuszonymi (odchylenie 4). Poprawki
F1–F6 rundy 1 i G1–G3 rundy 2 (reguła naprawy u workera, `land` w słowniku, zdanie `CONTRIBUTING.md`) są w `## Done`,
usunięcia, które G1 pozostawia, w odchyleniu 9; bramka głównej sesji 1603/1603 po każdej rundzie, recenzja PASS
w rundach 2 i 3, a uwagi rundy 3 są w otwartych punktach 7 i 8. Stan: zamknięty. -->

# R-046 outcome

## Done

Review round 2 (`ticket.md` → `## Decisions`, the entry "2026-11-28 review round 2"):

- G1: `templates/worker.md` → `## How to work` holds again, as its second bullet, "A repair starts by reproducing the
  finding with the named test, because only a test that fails before your change and passes after it shows that the
  change removes the finding."; the section's source comment names T-28 as well, whose item (4) (a bug fix comes with
  a test that fails before it) is the rule's reason. The other removals that review note 1 names stay out; Deviation
  9 gives each with its reason.
- G2: the glossary's `land` reads "merge a finished job's branch onto the branch checked out in the project's
  checkout and close its ticket, with `limen land`.", as the land's `merged` step merges onto the checked-out branch
  (`src/job/landing.ts:2`, `:187`).
- G3: `CONTRIBUTING.md:35` says that every job's message holds the job part once after the role's prompt and the parts
  its modules add to it.
- The 16 references that hold `land`'s line (the nine A-051 references and the seven continuation goldens) and the
  three worker references that hold the repair rule were edited by hand, as removing a file was again not available;
  the tests compare each with the builder's and the fake engine's output (`## Proof`).

Review round 1 (`ticket.md` → `## Decisions`, the entry "2026-11-28 review round 1"):

- F1: the header of `src/runtime/context-message.ts` says that each section of a package text other than the
  coordinator manual, which has none until R-114 rewrites it, carries a source comment, and that the message opens
  with the marker, then the glossary, which is left out when the message uses no term; `withoutComments`' comment says
  "a source comment under a heading" instead of "under each heading". `docs/setup.md:185` names the coordinator manual
  as the one package text without source comments.
- F2: the passages whose source comment names the ticket that removes them have their words at `HEAD` again, except
  the changes that a scan, a criterion or another item of `## Change` forces; Deviation 4 lists each. Restored: the
  judge's synthesis rule and its filing sentences, the researcher's and the reviewer's filing sentences, the owner
  register's decision rule (`## Decisions`), the group contract's worker and `group wait` sentences and its final
  round, and `templates/modules/group/manual.md`'s "so step 7 can find it" (the coordinator manual still holds step 7).
- F3: a reason for each changed rule that had none: `quality.md` (the stretch of work, the first line),
  `coordinator.md` (the brief, the allowance, the end of the allowance, the integration of branches, evidence of
  another team, the end of a round), `researcher.md` (no search, the order of the final message), `judge.md` (the
  first line), `group-member.md` (another team's jobs, `group publish`, the critique and revise rounds), and further
  `worker.md` (the first reads, behaviour the ticket does not ask for, independent checks, the test cap, a path left
  outside the worktree), `reviewer.md` (the costliest claim first, the finding's label and paths, the order after the
  first line) and `specs.md` (Outcome, Out of scope, Notes).
- F4: `templates/registers/specs.md` names the ticket's folder and the folder it sits in instead of "lane" (`:8`,
  `:17`). Every other "lane" of the ticket's texts is in a kept passage (`keeper.md`, `modules/picture/keeper.md`,
  `modules/picture/manual.md`, the worker's ticket contract with its `--lane` flag).
- F5: the agent register says once, in `## Shared`, that the reader has only what you wrote: the list of tickets,
  notes, reviews, outcomes, handoffs and documentation joined that sentence, the `## Agent` sentence "Write so that
  another agent can continue …" left, and the last bullet's reason is now that the next agent otherwise takes undone
  work as done. `worker.md`'s commit rule gives as its reason that a review or a land takes only what you committed,
  and its notes rule that the next job otherwise pays to learn the same again, instead of restating `job.md`.
- F6: `CONTRIBUTING.md` lists what `test/templates.test.ts` fails on (the metaphor list, the retired and T-18 words,
  the source comments and their sources, a sentence twice word for word, the glossary's lines) and says that whether
  each rule states its reason, and whether a fact has one copy when its sentences differ, is the reviewer's check.
- The A-051 references and the seven continuation goldens hold the new texts; they were edited by the same text
  changes, as removing a file was not available to this run, and the tests compare each with the builder's and the
  fake engine's output (`## Proof`).

The implementation before review:

- One strip function (Change 1, T-25 (1)): `withoutComments` in `src/runtime/context-message.ts` removes every
  `<!-- … -->` of a package text (a line that holds only a comment goes whole). The builder reads package texts
  through it (`packageText`, now internal, and the role's preamble), the cue's anchor through `capabilitySection`, the
  reminders through `guideText` in `hook/communication.ts`, and `src/job/group-packet.ts` reads
  `templates/group-member.md` through it (the night default confirmed by D-143). The reminders count the header's
  lines in the file itself (`packageSource`, the raw read) and append the text without comments. A project's own
  styleguide and vision keep their comments (D-142 V-2 (a)).
- Source comments (Change 1): every section of the scanned package texts, and the start of a file before its first
  heading, carries one `<!-- source: <IDs> -->` line right under its heading.
- Glossary (Change 2): new `templates/registers/glossary.md` with seven terms (seat, land, wake, seam, slice, round,
  candidate); the builder puts `## Glossary (limen/templates/registers/glossary.md)` right after the marker with only
  the terms the rest of the message uses (a whole word in any case, also with the ending s, es, d, ed or ing), and no
  part when it uses none. No definition names another term.
- Job part (Change 3): new `templates/registers/job.md` with the facts true for every job role (detached, nobody
  types, the final message goes whole to the coordinator, only commits, files and the final message remain, a steer
  corrects the current work, no push, merge or land, board and outcome files only when the role says, no planning of
  the wider project, stop what you started and nothing else). Every job's message holds it once, headed `Job`, right
  after the role's part; the role files lost their copies. The keeper's board sentences stay in `keeper.md`.
- Frame and anchor (Change 4): `templates/capability.md` holds the ticket's rule-and-reason frame and anchor
  verbatim.
- Registers (Change 5): `owner.md` keeps its first line (D-134 (4)), opens `## Owner` with T-15 (1) as one rule and
  keeps the failed-turn and cold-reader rules, the closing-overview passage (until R-073) and the decision rule (until
  R-068); the five reply forms, the terminal formatting and the four-part report are gone. `agent.md` keeps the
  ASD-STE100 paragraph verbatim under `## Agent`, drops "Before you send", and holds T-08's two vocabularies once for
  every role. `specs.md` is rewritten literally.
- Role and module texts (Change 6): `worker.md`, `reviewer.md`, `judge.md`, `researcher.md`, `quality.md`,
  `coordinator.md`, `group-member.md` and every module file rewritten with T-08's, T-18's and T-21's words; the
  research module starts research without asking the owner (gate 2 §6, fact 6). D-143: `## Ticket contract` left
  `templates/coordinator.md`, and `templates/modules/picture/coordinator.md` is removed with `git rm` (staged).
- Limen's words (Change 7): the marker is `role="coordinator"` for the owner's coordinator and `role="group team"` for
  a job of the role `coordinator`; the part headings are `Glossary`, `Capability frame`, `Coordinator manual`,
  `Role: <name>` (with `group team` for that role) and `Job`; the notice is `changed <path>; the next session gets the
  new text`, and `noticedPaths` reads the old words too, with a comment that R-085 removes them.
- Tests (Changes 8, 9): new `test/templates.test.ts` (7 tests), new `test/job/group-packet.test.ts` (1 test);
  `test/runtime/context-message.test.ts` gains the glossary, no-comment and job-part tests and its references are
  regenerated; `test/hook/communication.test.ts` gains the cue, reminder and old-notice tests;
  `test/s4-steering.test.ts` and `test/cli/continue.test.ts` read the stripped texts and the new notice words, and the
  seven continuation goldens are regenerated.
- Docs (Change 10): `docs/setup.md` (the message's parts, the frame's words, the source comments, the notice example),
  `CONTRIBUTING.md` (the guidance list, the registers' contents with the two new files, the literal and source rules,
  the anchor), and the headers of `src/runtime/context-message.ts` and `hook/communication.ts`.

Sizes of the reference messages (modules off, bytes, HEAD → now, after round 2): coordinator 49,207 → 44,534; worker
9,658 → 10,538; reviewer 6,995 → 8,618; judge 5,116 → 5,805; keeper 8,968 → 10,106; researcher 5,250 → 5,872; quality
5,044 → 6,204; group team 5,284 → 6,185; worker with picture on 10,369 → 11,216. The job roles grew by the glossary,
the job part and the reasons of each rule; round 2 added 42 B to each message that defines `land` and 179 B to the
worker's (the repair rule); the budgets are R-114's (M-13).

## Proof

All commands from the repository root at `c290921`, with the change and the fixes of review rounds 1 and 2 in the
working tree; every run below is after the last edit of round 2.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/runtime/context-message.test.ts` (AC-1) | 0 | 36/36 |
| `node --test test/templates.test.ts test/hook/communication.test.ts test/s4-steering.test.ts test/job/group-packet.test.ts` (AC-2, AC-3) | 0 | 71/71 (7 + 56 + 7 + 1) |
| `node --test test/cli/continue.test.ts test/cli/spawn.test.ts` (AC-3) | 0 | 64/64 (29 + 35) |
| `node adrian-rebuild/tools/fails-before.mjs test/runtime/context-message.test.ts test/templates.test.ts` (AC-4) | 0 | both fail at HEAD (`## Fails before`) |
| AC-5–AC-8: one `git grep -q --untracked` of every pattern over the AC paths | 1 | no line |
| AC-9, AC-10, AC-12: `git grep -q` of each pattern over its path | 1 | no line |
| AC-11, AC-13: `git grep -q` of each pattern over its path | 0 | a line each |
| `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-046.gate` (AC-14) | 0 | 1603/1603, fail 0, cancelled 0, skipped 0, 369.3 s |
| `npx biome check --error-on-warnings .` (AC-15) | 0 | 311 files |
| `npx tsc --noEmit` | 0 | — |
| `node adrian-rebuild/tools/check.mjs` (AC-15) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 36 files |

After round 1, the same commands exited 0 with the same counts (gate 1603/1603 in 370.4 s); before review, too (gate
1603/1603 in 446.5 s and 452.4 s), and `fails-before.mjs test/job/group-packet.test.ts test/hook/communication.test.ts`
exited 0 (both fail at `HEAD`). The fixes of rounds 1 and 2 change no test file but the references. No test failed in
any gate run of this ticket. The main session's own gates (`gate.mjs --out node_modules/.rebuild-review/R-046.gate`,
protocol step 4): exit 0, 1603/1603 before review (581.6 s), after round 1 (369.2 s) and after round 2 (369.9 s).

## Fails before

Before the implementation, with only the tests changed (the same tree `fails-before.mjs` builds: `HEAD` with the new
tests laid over it):

- `node --test test/templates.test.ts` → exit 1, 7 tests, 1 pass, 6 fail: the metaphor, retired-word, T-18-word,
  source-comment, duplicate-sentence and glossary tests (the T-30 test passes vacuously, since `HEAD` has no source
  comment). The duplicate scan found, among others, `templates/coordinator.md,templates/worker.md: Check: \`limen
  ticket check\` checks the tickets your branch adds or changes, as \`limen land\` will.` and
  `templates/judge.md,templates/quality.md,templates/researcher.md: You run as an ordinary detached job.`; the glossary
  test ended in `ENOENT … templates/registers/glossary.md`.
- `node --test test/runtime/context-message.test.ts` → exit 1, 36 tests, 30 pass, 6 fail: the A-040 picture test
  (`Role: worker` heading), the D-114 (3) marker test, the T-14 glossary test, the T-09 no-comment test (precondition
  `commented: false`), the A-085 job-part test and the T-01 test (no `glossary.md` to rename).
- `node --test test/job/group-packet.test.ts` → exit 1, 0/1: `commented: false` (the template has no source comment
  at `HEAD`, so the strip has nothing to show; it is the test's precondition).

AC-4 on the final tree, `node adrian-rebuild/tools/fails-before.mjs test/runtime/context-message.test.ts
test/templates.test.ts` → exit 0; its last lines (stack frames left out, the cache path shown as `<cache>`):

```
fails-before: test/runtime/context-message.test.ts, test/templates.test.ts fail at HEAD (exit 1)
✖ T-14: every line of the glossary is one term with its definition, each term once, and no definition names another term
  Error: ENOENT: no such file or directory, open '<cache>/fails-before-…/templates/registers/glossary.md'
```

The same tool on `test/job/group-packet.test.ts test/hook/communication.test.ts` → exit 0, "fail at HEAD (exit 1)",
its tail ending in `✖ T-09: a team's packet holds the group contract and its round's instruction without the
template's source comments`.

The main session's run after each of its gates (before review, after round 1 and after round 2), `node
adrian-rebuild/tools/fails-before.mjs test/runtime/context-message.test.ts test/templates.test.ts
test/job/group-packet.test.ts` → exit 0, each time with the first line and the same tail:

```
fails-before: test/runtime/context-message.test.ts, test/templates.test.ts, test/job/group-packet.test.ts fail at HEAD (exit 1)
✖ T-14: every line of the glossary is one term with its definition, each term once, and no definition names another term
  Error: ENOENT: no such file or directory, open '<cache>/fails-before-…/templates/registers/glossary.md'
```

## Deviations from the ticket

1. Change 9's "no `<!--` in any role's message": a project's own styleguide and vision keep their comments, as D-142
   V-2 (a) decided ("from package texts only"), and `templates/styleguide.md`, which `limen init` copies, holds three.
   So the test plants comment-free project files and then checks every role's message with every module on; the
   A-051 references keep the styleguide's placeholders. The cue and the specs reminder have their own tests.
2. The job part's heading (`Job`) and place (right after the role's part) are not named by the ticket; chosen as the
   plain word (T-18) and so that the role's own text comes first.
3. The reference `test/runtime/context-message/owner-facing-coordinator.md` keeps its name: a rename is a move that
   `## Change` does not name, and `adrian-rebuild/tools/test-context-size.mjs:26` reads that name. The test's label is
   now `coordinator`.
4. Passages kept in their words at `HEAD` with `removed by R-NNN (<ID>)` in their source comment (V-10 (a), F2 of
   review round 1). Unchanged but for the comment: `keeper.md` and `modules/group/keeper.md` (R-066),
   `modules/picture/manual.md` and `modules/picture/specs.md` (R-075, R-080), `modules/github/manual.md` (R-058),
   `modules/group/manual.md` (R-077), the worker's ticket contract (R-065; by D-143 its one copy, the coordinator's
   left), the owner register's closing-overview paragraph (R-073), the group contract's worker and `group wait`
   sentences and its final round (R-077), the judge's synthesis rule (R-078: "Your value is …", the divergence and
   no-average bullets) and the filing sentences "Do not write `judgment.md`; filing is coordinator work.", "The
   coordinator files the message verbatim as `judgment.md`." and "Do not write `report-N.md` or `judgment.md`; filing
   is coordinator work." (R-070). Each forced change of a kept passage, with what forced it:
   - `modules/picture/keeper.md` (R-066) and `modules/picture/worker.md` (R-075, R-080): "the `kind: module` and
     `kind: plant` files" → "the files": the T-18 scan of `test/templates.test.ts` and AC-8 reject "plant" (every file
     in `nodes/` is a place, `templates/picture/CONTRACT.md:15`).
   - `modules/quality/manual.md` (R-079): "when the human asks" → "when the owner asks": the T-18 scan and AC-8.
   - `modules/research/manual.md` (R-078): "A fan-out is spend the human authorizes. When they ask a question that
     needs more than one opinion," → "The owner switched the research module on, so start research without asking:
     when a question needs more than one opinion,": AC-9, the T-18 scan, and Change 6's gate 2 §6 (fact 6), under
     which research starts without the owner, so "when they ask" (the owner) goes with the first sentence.
   - The owner register's decision rule (R-068): "A decision for the human" → "A decision for the owner": the T-18
     scan and AC-8. The register's second copy of the closing overview, "When a wave starts, and while it runs, the
     closing overview is the unprompted last beat.", left with the four-part report that Change 5 drops (one copy until
     R-073, A-085).
   - `judge.md` (R-070): "The coordinator files your final message; you do not merge, do not edit the board, and do not
     write the judgment file yourself." loses "do not merge, do not edit the board,", and the bullet loses "Never edit
     the board, ticket status, or outcome files. Never merge.": Change 3 (`job.md` holds both for every job role) and
     the A-085 scan (the same sentence stood in `worker.md`, `judge.md` and `researcher.md`).
   - `researcher.md` (R-070): the same two changes, by the same items; and "The final message stands alone — the
     coordinator files it verbatim as `report-<n>.md`." → "The coordinator files the final message verbatim as
     `report-<n>.md`.": Change 3 (`job.md` says that the final message goes whole to the coordinator and stands alone).
   - `reviewer.md` (R-070): "The whole message goes to the coordinator, who reads it, files it verbatim as
     `review-<n>.md`, and decides the next step; the harness does not gate it." → "The coordinator files the whole
     message verbatim as `review-<n>.md`; the harness does not gate it.": Change 3 (`job.md` says that the final
     message goes whole to the coordinator, which decides the next step). The next sentence's "So it stands alone"
     left by Change 3, and its "unverified checks" became "the checks you could not run" by the T-08 scan and AC-7;
     the order of findings after the first line is the reviewer's own rule, outside the filing passage, and states its
     reason (F3).
5. The reviewer's install rule now says to install only into a folder the project ignores, since a read-only job
   whose worktree changed ends failed (R-045 `outcome.md` → Open point 5).
6. The metaphor list of `test/templates.test.ts` also holds the coordinator manual's phrases (inventory section 3),
   which match nothing while the manual is the scans' one exception; R-114 then needs no new list.
7. A source entry is one of A-NNN, T-NN, D-NNN, AU-NNN, G1.N or `removed by R-NNN (<ID>)`; no comment names an
   incident, so the scan has no date form and fails an entry of any other form.
8. Not built, as `## Change` does not ask: the inventory's T-10 scan of numbers in `templates/` and its budget test
   (R-114).
9. Rules of `HEAD` that the rewrite removed with no new copy, kept out by G1 of review round 2 (`ticket.md` →
   `## Decisions`; `review.md` → Round 2, note 1); the repair rule, the one rule of that note that no other text held,
   is back (`## Done`, G1):
   - The worker's "A final assistant message records `done` because you exited 0 — never because the ticket is
     finished.": what it asks the worker to do, to open the final message with what is not done, is the rule of
     `templates/worker.md` → `## Final message` ("Start with what is not done, not proven or blocked, with its
     evidence, …"), so a second sentence would be one more copy of one fact (A-085) that earns no place of its own
     (T-09).
   - The owner register's "A deviation from the default is stated in the same reply with its reason.": the default it
     names is the five reply forms, which V-9 (b) shrinks to one sentence on size ("Make the reply as long as the
     question needs, …"), so no default is left to deviate from; T-15's Why puts the content and its evidence over
     formatting.
   - The owner register's "A caption or a bold heading between tool calls is not a reply.": a rule of formatting from
     the same reply forms, gone with them by V-9 (b) and T-15's Why.
   - The owner register's "A pasted style instruction governs the rest of the conversation.": a rule on the reply's style
     from the same paragraph, gone with it by V-9 (b) and T-15's Why.

## Unmeasured

- unmeasured: M-05 — prompt-driven behaviour of every role with the new texts (the same-task runs).
- unmeasured: M-13 — the per-role token budget, set by R-114 at its commit and by R-086 later.

## Open points

1. `adrian-rebuild/tools/role-context.mjs:191` imports `resolvePreamble` from `src/job/spawning.ts`, which no longer
   exports it (it is in `src/runtime/roles.ts` at `HEAD`), so `node --test adrian-rebuild/tools/test-context-size.mjs`
   fails 3 of 4 tests with `TypeError: resolvePreamble is not a function` at `role-context.mjs:194`; the same import
   fails at `HEAD`, and the tool also builds a job's audience without `bridgeIsolated`. The tool is reserved; M-01 at
   the stage's close and R-114's budget need it fixed (a `Tools:` change). Not part of the gate.
2. Comments and messages outside `## Change` still say "owner-facing coordinator" or "owner-facing lead"
   (`src/config.ts:120`, `src/runtime/hook-set.ts:12`, `src/runtime/roles.ts:41`, `:57`, `src/job/spawning.ts:487`,
   `:812`, `src/job/group-control.ts:165`, `src/job/landing.ts:172`, `src/commands/keeper.ts:49`); T-18's code renames
   are recorded for gate 5.4.
3. A group team's job part says its final message goes whole to the coordinator, as Change 3 names the fact, while
   the group contract in its task says a round result goes to the next round and the last one to the lead.
4. `CONTRIBUTING.md:28` ("Behavior incidents should normally change templates, not add guards") contradicts T-09's
   order of repair; it is outside the lines Change 10 names.
5. `templates/manual.md` still says "# Agent shop manual", "human" and "speech register" (R-114).
6. For gate 5.4 (review round 1, finding 2, no change): the glossary's terms are chosen from every part of the
   message, the project's styleguide and vision included, so an edit of a project file that starts or stops using a
   term changes the glossary part, and R-110's notice then names `templates/registers/glossary.md` in a running
   session. Change 2 asks for the terms "the rest of that role's message uses", which holds the project's parts, and
   the notice names each path whose part of the frozen message changed, which the glossary part did.
7. For R-077 (review round 3, note 1, proven; a note in `plan.md` → `## Tickets`, D-092): a group team's message holds
   `job.md`'s "Do not push, merge or land" beside `templates/coordinator.md`'s "Integrate only your team's branches
   into your worktree, with ordinary Git" (`test/runtime/context-message/group-team.md:16`, `:27`); the same conflict
   stood at `HEAD` between the group contract and the role file, and Change 3 moved it into the message. Open point 3
   is the same note's other half.
8. For gate 5.4 (review round 3, note 2, observed): `guideOf` in `hook/communication.ts` (`:577-579`, `:588`) decides
   whether a packaged reminder file is empty from its raw text, before the source comments are stripped, so a module
   specs file that held only its source comment would give a reminder header with no text under it; no file of the
   package is like that today, and no ticket rewrites the reminders.
9. `docs/setup.md:185` lists a job's parts as the role's prompt and the part every job role shares, without the parts
   a module adds between them (incomplete, not false; review round 2 fixed the same sentence in `CONTRIBUTING.md:35`).
10. The fix rounds could not regenerate the references by removing them: `rm`, `mktemp`, `node -e` and a write to
    `/tmp` were denied to the implementer, so it edited the references by hand, and the tests compare each with the
    builder's and the fake engine's output. A later text change meets the same limit.
