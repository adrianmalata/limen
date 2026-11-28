<!-- PL: Szkic rozmieszczenia otwartych punktów etapu 4 przebudowy Limena na bramkę 5.4, przygotowany tylko do odczytu
przy `HEAD` `d72dff9` z `evidence/gate-5.4-inventory.md` (sekcje 2 i 3) i cytowanych `outcome.md` oraz `ticket.md`.
Każdy punkt (a), każdy punkt (b) bez notatki w `## Tickets` i każda pozycja sekcji 2 dostaje jedno miejsce: notatkę
planowanego ticketu etapów 5–9, nowy ticket naprawczy etapu 4 (R-115, R-116), brak zmiany z powodem z własnego tekstu
albo pytanie do Adriana. Plik jest podstawą Q-108, tak jak `evidence/gate-5.3-placement.md` był podstawą Q-53 (reguła
D-092). Stan: szkic dla Adriana, który niczego nie rozstrzyga; osobny agent sprawdził każdą linię ze źródłami, a sesja
główna poprawiła 14 rozbieżności i dodała pytania 8 (gdzie idą tickety naprawcze) i 9 (folder `.limen/` w checkoucie);
domyślne decyzje nocne zostają przy Q-106, a nowe kody i sformułowania przy Q-107. -->

# Gate 5.4 placement (stage 4's open points)

Draft at `HEAD` `d72dff9`, for Q-108. Input: `evidence/gate-5.4-inventory.md` → section 3 (the 44 points marked (a),
and the 26 marked (b) whose later ticket has no note in `plan.md` → `## Tickets`; the 8 (b) points with a note, R-039
OP 4, 7, 8, R-040 OP 1, 6, R-046 OP 3, 7 and R-110 OP 7, and the (c) points are not placed) and section 2 (items named
for gate 5.4, and `## State`'s gate lists), checked against each cited `outcome.md` and `ticket.md` and, where a point
names a file, that file at `HEAD`. A `## State` list of a ticket's open points is section 3's points; the open points
that section 2 names for the gate are (a) points and placed as such. Rule: D-092 (a note that needs code goes to the
ticket that rewrites that part, else to the gate). Model: `evidence/gate-5.3-placement.md`, accepted by D-107 (1).
"OP n" is `outcome.md` → `## Open points` item n, "Dev n" `outcome.md` → `## Deviations from the ticket` item n. The mark
after each source is the inventory's: (a), (b), or (§2) for an item of section 2 or of `## State`'s lists. The new IDs
R-115 and R-116 are the next free ones. Checked on 2026-11-28 by a fresh read-only agent against every cited source
(99 rows, 7 questions, 14 discrepancies); the main session fixed each and added questions 8 and 9.

For the gate as a whole (not placed here):
- Night defaults (inventory section 1) that no decision confirms: the night of 2026-11-26/27's R-039 `outcome.md` →
  Deviations / night defaults 1–12, R-040 Decision 12 and its Deviations / night defaults 1–12 (= R-040 OP 7, an (a)
  point), R-042 Decision 9 and its Deviations / night defaults 1–10, and R-114's (`ticket.md` → `## Decisions`,
  "2026-11-28 night default", whose run R-114 Dev 2 reports): Q-106. D-140 confirmed the four of the night of
  2026-11-27/28, and D-143 (2) R-046's.
- New codes and wordings (inventory section 5): its ten texts named for the gate, among them R-040 Decision 7's
  refusal words (replaced by R-045 Dev 3), R-044 Decision 18 (1), (2) and (5), and R-110 Decision 16's digest text
  "until R-073"; its five new error codes (R-044 Dev 8's `LIMITS_UNREADABLE` among them); and the texts it lists for
  reference, among them the words of R-044 Dev 10, R-045 Dev 1, R-104 Dev 3 and R-106 Dev 4 and 5: Q-107.
- The seat steps 4.0–4.14 of `## Deployment` are the gate's deployment, not placed (R-039 OP 1 below adds to 4.2).

## Notes for planned tickets

| Source | Point | Destination | Reason |
|---|---|---|---|
| R-040 OP 2 (b) | `SPECS_ROLES` holds only `keeper` (`src/runtime/context-message.ts:51`), so it is empty once the keeper goes | note R-066 | R-066's row: "`limen spec fix` replaces the keeper"; the point: "R-066 cuts the keeper, which leaves `SPECS_ROLES` empty" |
| R-043 OP 2 (b) | `hook/group-peer.ts`'s own `tool_result` handler replaces the content without `structuredContent`, so a group member's bash or read result loses it when a delivery is appended | note R-077 | the point: "It goes to the ticket that rewrites the group hook (R-077 by D-122 (2)), or to the stage gate"; R-077's notes (D-042, D-122 (2), R-046 `review.md` → Rounds 2 and 3) name other points |
| R-044 OP 3 (a) | `limen picture build --dir <project>` run from a folder outside every project refuses `MODULE_OFF` unless that folder switches picture on | note R-080 | R-080 rewrites the Picture module (its row; A-048's decision: "`picture build` validates the map and generates no HTML"); the point: "If `--dir` should name the project as `root` does, that is a change of Decision 17", which R-080 decides there |
| R-044 OP 7 (b) | commands read a coordinator's switches at its project root (`projectRootAt`, `src/project/git.ts:43`), its hooks and context message at the session's cwd (`sessionRoot`, `src/runtime/hook-set.ts:33`); they differ for a coordinator started below its repository's top | note R-050 | the point: "R-050's coordinator start script fixes the coordinator's root"; none of R-050's five notes (`plan.md` → `## Tickets` notes: the requirements check of T-12 (2), the role table's entry of D-123, no `limen-job` scope, no test knobs in the start script, units outside the user manager) names the root |
| R-044 OP 9 (a) | `docs/seat/github-setup.sh:92-99` grants `limen-github` no traverse on `.agents/` and `.agents/limen/` and no read on `limits.json` | note R-059 | the point: "for the ticket that next changes the GitHub module's seat setup"; R-059's note: "`docs/seat/github-setup.sh` becomes TypeScript in `seat/`"; until then step 4.9 checks the read on the seat |
| R-046 OP 4 (a) | `CONTRIBUTING.md:28` ("Behavior incidents should normally change templates, not add guards") contradicts T-09's order of repair | note R-081 | R-081's row: "Docs from the code" (A-084: "Developer docs drift from the code"); its notes already take false docs (`SECURITY.md:9`, Hunk); the point: "outside the lines Change 10 names" |
| R-046 OP 9 (a) | `docs/setup.md:185` lists a job's parts without the parts a module adds between them | note R-081 | the same row; the point: "incomplete, not false" |
| R-106 OP 2 (a) | `docs/remote.md:81` says the alerts send failed jobs and long waits "and nothing else", untrue since R-032's `stuck` and R-106's `main` lines | note R-081 | the same row; the point: "outside Change 5's two files" |
| R-114 OP 3 (a) | `docs/setup.md:94` (`:93` in the point) names "the plant" (T-18: "plant → project"); `git grep -w -i plant` finds 20 lines in `docs/` and `CONTRIBUTING.md` at `HEAD` | note R-081 | the same row; the point: "outside the lines of Change 4" |
| R-114 OP 5 (a) | `CONTRIBUTING.md:37` does not name round 1's T-34 test of `test/templates.test.ts` | note R-081 | the same row; the point: "the list stays true, but a maintainer learns of the check from the test only" |
| R-114 OP 2 (a) | `templates/spec/vision.md:3`, which `limen init` copies into a project (`src/project/setup.ts:69`), says "Human-owned" and repeats the manual's vision rule, so a project that keeps it holds the fact twice in the coordinator's message | note R-062 | R-062's row: "`limen init` asks for them", the ticket that rewrites `limen init`; R-114 `review.md` → Round 1, note 3: its "fix" (H3) covers the note's first two facts, and the vision template "is outside `## Change` and stays `outcome.md` → Open point 2" (A-085: one copy; T-18: owner) |
| R-040 OP 4 (a) | `test/hook/communication.test.ts:514` (`:364` in the point) calls the specs register "the text every role's message holds", though only the coordinator and the keeper get it | note R-084 | R-084's row: "Comments resolve" (T-30, whose Check scans `test/` too); T-30 (1): "A comment is the local reason". D-092 lets the main session fix a note on text alone; a comment in a test waits for the ticket that rewrites that test, as R-039 OP 7's comment note went to R-110's notes (`plan.md` → `## Tickets` notes) |
| R-110 OP 2 (b) | with neither `## NOW` nor `## NEXT`, or no `spec/build.md`, no digest is sent, and an earlier digest stays in the context until a compaction | note R-073 | the point: "R-073 replaces the digest's text"; R-110 Decision 16: "today's NOW and NEXT text until R-073", and T-37 (3) gives the digest `limen status`'s function; R-073's own row and note do not name the digest, so the note adds it there |
| R-111 OP 9 (b) | the A-089 test releases its held settle by writing a FIFO (`test/hook/wake.test.ts:687` makes it, `:704` writes it; `:595` at R-111's commit), which blocks with no bound of its own if the engine died after its sends | note R-083 | the point: "For R-083, whose scan covers waiting in tests (T-31 (4))"; R-083's note (D-115 (3)) names the author's `waitJob`, `within` and `until`, not this write |
| R-114 OP 4 (b); R-046 Dev 4 (§2) | passages kept in their words whose source comment says `removed by R-NNN (<ID>)` (D-142 V-10 (a)): 47 such entries in `templates/` at `HEAD`, naming 18 tickets; `test/templates.test.ts` checks only that the named ticket is in the plan's table (`entryResolves`) | note R-050, R-051, R-058, R-062, R-063, R-065, R-066, R-067, R-068, R-069, R-070, R-071, R-073, R-075, R-077, R-078, R-079, R-080 | R-114 OP 4: "their tickets (R-050, R-062, R-066, R-067, R-073) remove them and must keep the budget test green or record a raise"; R-046 Dev 4 lists the passages kept so in the other package texts; `## Stages` → conventions: "Role prompt text changes in the ticket whose mechanism it describes" |
| `## State`, `limen-rebuild-45`: no ticket builds T-10's registry of limits (§2); R-046 Dev 8's second half (§2) | T-10: "One registry of limits in code (value, place of enforcement, reason) is generated into the docs"; no row names it. T-10's Check, "a script that requires every number in `templates/` to come from the registry or carry the judgment-rule mark", exists in no test (`git grep -i "judgment-rule\|every number in" -- test` → no hit); R-114 built only the budgets | note R-063 | `evidence/inventories/R-046.md` → section 6: "the registry with R-063 (the ticket limits)"; T-10 is a source of R-063's row, and the scan checks against the registry it builds |

## New fix tickets

- R-115 (proposed): "A reminder follows the `limen` call it belongs to; a reminder file with only its source comment
  gives none". Stage 4 (a PATCH by `## Stages` → Closing a stage, as a0.1.1 was; at gate 5.3, D-107 (1) put R-104 and
  R-105 in the next stage instead: question 8), S, delegated, night, depends on none (R-043 and
  R-046 are `done`); sources A-041, H-12 (R-043's), D-092. Module `hook/communication.ts` (`createsPlannedTicket`,
  `guideOf`) with `test/hook/communication.test.ts`, each item with a test that fails before it (T-28 (4)). Items: R-043
  OP 6 by its own fix; R-043 OP 7; R-046 OP 8. Not to wait: the reminders reach the model on the seat from a0.4.0 (step
  4.5, M-05 at step 4.8), and "no ticket rewrites the reminders" (R-046 OP 8).
- R-116 (proposed): "The bridge and Pi contracts name their failure and test what they claim". Stage 4 (a PATCH; question 8), S,
  delegated, night, depends on none (R-038 and R-047 are `done`); sources T-31, T-32, T-02, T-25, D-119. Modules
  `seat/bridge-contract.ts` with `test/seat/bridge-contract.test.ts`, the fixtures of `test/runtime/pi-contract.test.ts`,
  and `test/fake-engine.test.ts`. Items: R-038 OP 5, 6 and 8; R-047 OP 3; R-038 OP 3 if Adrian picks (a) (question 1),
  which adds `src/runtime/pi-api.ts` and `src/runtime/bridge-view.ts` and makes it M. Not to wait: the bridge contract
  runs at every tag from a0.4.0 (`## Deployment` 0.5) and at step 4.1, where its lines are what Adrian reads, and an
  update of Pi or the bridge rests on both contracts (T-32 (3)).
- By an answer (a) to questions 3, 4, 5 or 6, that question's fix becomes one more fix ticket of stage 4 (S,
  delegated, night) with the next free ID; question 7's (a) is a `Tools:` commit.

| Source | Point | Destination | Reason |
|---|---|---|---|
| R-043 OP 6 (a) | the command-position class of G1 (`[;&|(]`, `hook/communication.ts:497`) leaves out a newline, so in a multi-line Bash call a `limen spawn` whose note names a planned path brings the vision and a `limen ticket new` brings none | R-115 | the point: "Adding `\n` to the class fixes both … for Adrian at gate 5.4"; A-041 (H-12): the vision reminder triggers on a planned ticket, "no longer on `limen spawn`"; R-043 AC-13: "never on `limen spawn`" |
| R-043 OP 7 (a) | the `limen ticket new` and `--lane active` checks read the whole command, not the `limen` call they belong to | R-115 | the point: "For gate 5.4 with point 6"; the same function |
| R-046 OP 8 (a) | `guideOf` (`hook/communication.ts:577-579`) decides whether a packaged reminder file is empty before its source comments are stripped, so a module specs file with only its comment gives a header with no text | R-115 | the point: "no ticket rewrites the reminders"; the same module |
| R-038 OP 5 (a) | a Pi first call whose user message holds an image block makes `bridgeView` throw `BRIDGE_UNMAPPED` (environment), so `seat/bridge-contract.ts` exits 5, not 4 | R-116 | the point: "no pass, but the wrong class"; D-119: "a line it cannot read ends it with `BAD_DATA` (exit 4), never a pass"; T-02 |
| R-038 OP 6 (a) | the contract's exit-4 lines lack the code name `BAD_DATA`; its Pi-file exit 4 and a content neither string nor array have no test | R-116 | the point: "the code name `BAD_DATA` that item 5 and D-119 use"; the same module |
| R-038 OP 8 (a) | `test/fake-engine.test.ts`'s `lines` and `views` repeat `test/plant.ts`'s `engineLines` and `engineViews` | R-116 | the point: "T-25 (2)"; T-25 (2): "when a second module needs it, it moves to the module that owns the concept" |
| R-047 OP 3 (a) | "Not run": a change of the custom member's `input` still fails the Pi type contract through `eventsFit`; the fixture test does not cover it | R-116 | the point: "the ticket's fixture test does not cover the case"; R-047 Decision 11, confirmed by D-140, rests on it |

## No change

| Source | Point | Destination | Reason |
|---|---|---|---|
| R-038 OP 7 (a) | `agentsPath` walks from a test's folder up to `/` before Pi's agent directory, so an `AGENTS*` file in `~/.cache` or `~` would enter the fake's views | no change | "none exists on this laptop today", so the views of the tests hold none; the walk itself is the bridge's, "up to the filesystem root, where the bridge's walk stops" (`src/runtime/bridge-view.ts:165-170`; R-038 Decision 11 F6), and R-038 Decision 12 G3's `HOME` and `PI_CODING_AGENT_DIR` do not stop it, so a host with such a file would show it in the tests' views (a test failure, not a false pass) |
| R-039 OP 1 (a) | no test runs a coordinator start with an owed wake on Pi; if the wake comes first, the context message lands as a steer | no change (a seat read) | the point: "Seat step 4.2 could include one"; the main session adds it to step 4.2 in `## Deployment` before step 4.0 (D-092: text), and a steer there is a seat finding for Adrian |
| R-044 OP 10 (a) | `limen migrate` reads archived records after its writes, so an `EACCES` ends it without the report | no change | "`## Deployment` 0.4's dry run meets the same error first, before any write" |
| R-045 OP 9 (a) | `parsedStatus` (`src/project/git.ts:354`) reads a work-tree-column rename's source as an entry of its own | no change | "For the read-only check it fails closed …; `dirtyPaths` behaved the same before G3. Not reproduced." |
| R-046 OP 1 (a); R-114 OP 1 (a) | `role-context.mjs` imported `resolvePreamble` from `src/job/spawning.ts`, so M-01's tool failed | no change | closed by `d72dff9` (`Tools:`): `test-context-size.mjs` 5/5 (`evidence/role-context-r110/outcome.md` → Proof) |
| R-046 OP 6 (a) | the glossary's terms follow project files, so R-110's notice can name `templates/registers/glossary.md` | no change | its own "(… no change)": "the notice names each path whose part of the frozen message changed, which the glossary part did" |
| R-104 OP 1 (a), 2 (a), 3 (a) | the gone-gitdir guard reads Git 2.56.1's words; the docs do not name the failure; such a folder fails the daily prune every minute | no change | closed by D-139 (Q-104) and R-113: such a folder moves into `.limen/archive/unregistered/`; R-113 F2 (`docs/jobs.md:139`), and `docs/commands.md:313` names the move |
| R-105 OP 2 (a) | `moduleWaits` misses a synchronous wait (`Atomics.wait`, a `spawnSync` of `sleep`) | no change | "None is in `src/` today"; `git grep` finds neither in `src` or `hook` at `HEAD` |
| R-106 OP 4 (a) | a failed `update-ref` after a kept ref gives two kept refs and two `main:forced` lines | no change | "nothing is lost"; the run exits 4 |
| R-109 OP 2 (a); `## State`: R-109 and step 4.11 (§2) | Node's family autoselection may fall over to IPv6 (guessed) | no change (a seat read) | "D-108 chose this setting …, and step 4.11's 'no HTTP 429' is where it would show"; a 429 there is a finding |
| R-110 OP 4 (a) | each run rebuilds the role's parts to compare them | no change | "about 49 KB of reads per run, no process. The cue's run read the board already" |
| R-111 OP 2 (a) | a race between the hook's one starter and an owner's prompt in the same microtask gap | no change | "The hook cannot see it"; its two outcomes are a wake "counted unconfirmed" and sent again, or "a dropped starter to the backstop after 30 s", each a visible attempt (OP 3) |
| R-112 OP 6 (a) | `hookProject`'s teardown (`test/hook/wake.test.ts:212-217` at `HEAD`; `:154-159` at R-112's commit) has no `try`/`finally` | no change | "The registrations' chain does not reject …, and a throw in the stop goes through `recorded` and fails the test visibly" |
| R-113 OP 2 (a) | on a Git with the older wording a registered worktree with a broken `.git` reads as no checkout and is removed (guessed) | no change | "This machine's Git and the seat's Git 2.56.1 use the new wording, so the guard holds here"; such a Git fails the guard test; "outside D-139" |
| R-113 OP 3 (a) | an unreadable unregistered folder below a kept candidate stays, its `kept` line without Git's failure | no change | it stays, so nothing is lost; "No case like this was seen, and the ticket does not ask for one" |
| R-038 OP 2 (b) | the fake's `sessionManager` lacks `buildContextEntries()` | no change | closed by R-039 Decision 10 (`test/fake-engine.mjs:192-193`) |
| R-038 OP 4 (b) | the hang of `test/s3-finish-wake.test.ts` | no change | closed by R-111 (D-128, A-089) |
| R-039 OP 3 (b) | the context module imports `src/project/inherit.ts`, which imported `child_process` | no change | closed by R-040: `src/project/inherit.ts` imports only `node:fs`, `node:path`, `node:url` and `../config.ts` at `HEAD` |
| R-041 OP 1 (b) | the cue was ≈67 and ≈73 tokens, above A-077's ≈40–60 | no change | closed by R-046 (D-142 V-6 (b)): the cue is 192 B ≈48 in the coordinator and 215 B ≈54 in a job (`evidence/role-context-r110/outcome.md` → Proof) |
| R-041 OP 3 (b); R-043 OP 3 (b) | `docs/setup.md` on the capability frame; on a vision change reaching the next session | no change | closed by R-046 and R-110: `docs/setup.md:185` says what the frame tells and that "a change of the vision or the styleguide reaches the next session, and the session gets a notice that names the file" |
| R-042 OP 3 (b); R-044 OP 1 (b), 5 (b); R-045 OP 4 (b); R-047 OP 1 (b); R-108 OP 4 (b); R-112 OP 2 (b) | `runInternalJob`, `limenWake` and `groupPeer` keep their "split pending" suppressions | no change | R-082's row (T-27) brings them to zero (`## Stages` → conventions: "R-082 and R-083 bring the counts to zero"), as `## State` records since R-020 ("left to R-082's ratchet"); T-27 (1)'s stage-6 condition has no check in `tools/check.mjs` at `HEAD` |
| R-044 OP 2 (b) | with picture off the land check still reads ticket front matter through `src/picture/tickets.ts` | no change | A-048's decision, a source of both rows R-061 and R-080: `tickets.ts` and `frontmatter.ts` move to a spec module, "`touches:` is optional; validated … only with Picture on" |
| R-044 OP 8 (b); R-114 OP 6 (b) | the keeper's packet and help keep the map sentence with picture off; `templates/keeper.md:13-14` says "lane" | no change | R-066's row cuts the keeper ("`limen spec fix` replaces the keeper"); `keeper.md`'s source comment names R-066 (R-046 Dev 4), which the note above covers |
| R-045 OP 5 (b) | the reviewer's "Install from the lockfile" writes `node_modules` | no change | closed by R-046 Dev 5: "Install from the lockfile only into a folder that the project ignores" (`templates/reviewer.md:11`) |
| R-045 OP 6 (b) | the start state lives in the job folder, which the job's account can write | no change | R-045's Risk: "A write outside the worktree and the branch is not detected (Out of scope)", the gate 2 G2 risk R-039's Risk accepts for `context.md` |
| R-046 OP 5 (b) | `templates/manual.md` said "# Agent shop manual", "human" and "speech register" | no change | closed by R-114: the manual opens "# Coordinator manual", and none of the three words is in it at `HEAD` |
| R-110 OP 1 (b) | a package text changed by a deployment is named by its package path | no change | closed by R-046 (D-142 V-7 (a)): the notice is `changed <path>; the next session gets the new text` |
| R-038 Decision 3 (§2) | the contract compares the Claude Code session with the declaration applied to the same run's Pi session | no change | "both sides come from one run, so the comparison needs no rule for ids, times or paths, and the fake cannot drift from what is compared"; step 4.1 shows it (D-119) |
| R-038 Decision 4 (§2) | the fake has one mode, the bridge | no change | "the seat's only route is the bridge (gate 2: one provider, Max through the bridge), so no stub bridge package in the plant and no second mapping" |
| R-039 Decision 5 (§2) | the line against R-110 | no change | closed by R-110 (`done`): on R-039's carried `context.md` it added the notice, the in-session notices, the digest and the continuation golden |
| R-040 Decision 7 (§2) | project-only roles go | no change | "AU-136 and A-042 ('role prompts always come from the package')"; the refusal's words are Q-107's |
| R-040 Decision 9 (§2) | `templates/agents.md` becomes `templates/manual.md` | no change | "T-18 ('the coordinator manual'), and D-025's criterion is then met by the code" |
| R-042 Decision 1 (§2) | `openChecks` stays in version 1, written `null` | no change | "the conventions change `record.json` additively, and with the same effect the solution with fewer moving parts wins (no migration, no seat step)" |
| R-043 Decisions 12 and 13 (§2) | the `tool_result` guard accepts any JSON value as `structuredContent`; readings (a)–(f) of `## Change` 1 and 2 | no change | 12: "settled by T-32, not a question for Adrian" (Pi declares the field `JsonValue`); 13: "accepted by the main session as readings of `## Change` 1 and 2" |
| R-044 Decision 9 (§2) | one file per module and package part | no change | "the file's existence is the declaration, so no heading parser, and the part's file name avoids the naming trap of the job role `coordinator`" |
| R-044 Decision 17 (§2) | the shared step reads the switch of the project in the entry's `root` positional | no change | "G1.10 puts the switch in a project file, so it is the switch of the project the command acts on"; the poller starts these commands from `/` |
| R-044 Decision 18 (3), (4) (§2) | a coordinator's hooks read its switches at `LIMEN_CONTEXT_ROOT` else the session's cwd (as Decision 19 F3 amends (3)); the migration's module lines come before its counts line | no change | F3: "one function gives the hooks and the coordinator's context message the same root"; (4): "so its counts line stays last"; (1), (2) and (5) are Q-107's |
| R-045 Decisions 9 and 13 (§2) | the role table is the one list of job roles, no fallback; `COORDINATOR_SESSION` beside the table | no change | 9: "settled by R-040 … and T-25 (1)"; 13: "D-123; … since the table's `coordinator` is the group team (R-044 Decision 9)" |
| R-045 Decisions 16–18 (§2) | the facts' places at activation; the fixes of review rounds 1 and 2 | no change | the main session's readings (protocol steps 2 and 6), 17 "settled by T-01, T-16 and Decision 12, not asked"; review round 3 PASS |
| R-110 Decision 17 (§2) | one notice form for a session and a continuation | no change | "A-037's form and T-18 (one word per thing); R-046 sets the words", which R-046 did (D-142 V-7 (a)) |
| R-111 Decisions 2–8 (§2) | option 3; the backstop at `CLAIM_STALE_MS`; the other wakes from `before_agent_start`; `sendUserMessage` with no option; the tests' places; the fake reproduces E-21; step 4.14, E-20 and E-21 | no change | each its own reason: 2 "z. 14: guarantees in code"; 3 T-01 and T-03; 4 due wakes "still enter one coordinator turn" (A-078); 5 "the call form changes in R-051"; 6 T-29 (1)–(3), T-28 (5); 7 D-129; 8 done; step 4.14 checks it on the seat |
| `evidence/check-test-files/outcome.md` → Deviations (§2) | the session's reading of D-105 (2): the check covers every file a criterion's test run or `git grep` pathspec names | no change | "a grep on a removed file of any kind passes silently in the same way, and a shape of 'test file' would be a second definition"; D-105 (2)'s test files are a part of it |
| `## State`, `limen-rebuild-36`: the stale R-102 note (§2) | the T-04 scan's `rule` exception | no change | corrected with R-105: the note ends "Done: R-102 removed the exception with `rule` (`a26d5f4`); since R-105 the scan's only lists are its mixed command files (R-058, R-065) and its wait exceptions" |
| R-106 Decision 6 (= OP 6) (§2) | the `ssh` row of `## System requirements` | no change | the main session's row, written in R-106's round 1 (Decision 9, note 3); `## System requirements` holds it |
| R-107 Risk (= OP 1) (§2) | an exit 4 with `inactive` that is a call failure reads as `gone` | no change | "The Risk stands as the ticket names it"; "the case stays visible (T-01)"; step 4.13 |
| `## State`: R-108 "Open points 1–5" (§2) | the file holds four | no change | a slip of the draft summary in `## State`; OP 1–4 are placed here or are (c) |
| A-091, `accepted-risk` (§2) | a gate test failed once in R-042's night run, its name unknown | no change | `audit.md` → A-091 Decision: "Nothing names the test, so there is nothing to fix; D-130 makes the next failure readable, and that failure becomes its own finding" |
| `evidence/gate-out/outcome.md` → OP 3–5 (§2) | 3: `gate.mjs --out` with no file ends exit 1 with a stack, not exit 2; 4: no mutation run removes the `own` exclusion of the temporary file; 5: `rebuild-implementer.md` ran the bare gate | no change | 3: every protocol call names the file (`--out node_modules/.rebuild-review/R-NNN.gate`, `.claude/agents/rebuild-implementer.md` since `4642d27`), and exit 1 is no pass; 4: "by reading, the test … then fails on its status"; 5: closed by Adrian's change, committed as `4642d27` |
| `evidence/night-reset-wait/ticket.md` → Decisions 2 and 3 (§2) | D-131's readings: the `result` line decides a limit end, `resetsAt` and `rateLimitType` come from the API error before it; the wait ends one minute after `resetsAt` | no change | 2: "the `result` line has no `api_error_params` in any of the observed runs"; 3: "so a clock slightly ahead does not spend a retry …, and the loop keeps a hard bound (z. 1)" |
| A-092 and R-112 (§2); D-136 and E-22 (§2) | the wake test's teardown; R-112's scope beyond D-133's tests | no change | closed by R-112 (`done`, A-092 `fix`); D-136 is Adrian's ("rekomendacja"), with E-22 recorded |
| D-135's reading of "tak" (§2) | the exception to D-029 for A-092 until R-112 | no change | spent: R-112's commit removed D-135's line from `## Agents` step 4 |
| `evidence/changes-subject/outcome.md` → OP 1–4 (§2) | an ID at a body line's start; no test of a prefix match; `check.mjs` takes about 5.4 s instead of 1.8 s; a subject with a leading blank | no change | 1: "the main session's commit bodies start no line with `R-NNN:` (D-138)"; 2 and 4: "no such subject exists or is written"; 3: a cost of time only |
| `## State`, `limen-rebuild-45`: T-34 (2)–(4) between R-046, R-062 and R-065 (§2) | the survey sentence, the parallel prose, "the coordinator does not implement" | no change | the line is set: R-114 wrote T-34 (2)'s sentence (Dev 3, Own work), and R-065's note keeps it; the parallel prose and "do it yourself" keep their words under `removed by R-062 (A-014)` and `removed by R-065 (T-34)` (`templates/manual.md:126`, `:161`), which the note above covers |
| `## State`, `limen-rebuild-45`: A-085's sentence-duplicate script (§2) | not in the repository | no change | closed by R-046 (D-142 V-8 (a)): `test/templates.test.ts` fails "on a sentence that stands twice, word for word, in one file or in two" (`CONTRIBUTING.md:37`) |
| `## State`, `limen-rebuild-45`: `context-size.mjs` without `--out` (§2) | it writes `evidence/context-size-<ref>.md` | no change | the close's M-01 uses it: `evidence/context-size-a0.3.0.md` and `-a0.4.0.md` stand untracked in the working tree at `HEAD` |
| `## State`: the `Tools:` fix of `role-context.mjs` (§2) | — | no change | done: `d72dff9` |
| R-041 Dev 1–5 (§2) | a test outside Change 8's list; a comment; a test name; `CONTRIBUTING.md`; two tests that pass at `HEAD` | no change | each states its reason (1: "AC-3 requires the file green"; 4: "its first line now carries the language rule (Change 4)"; 5: "by their nature"); review PASS |
| R-044 Dev 1–10 (§2) | the implementation's readings and the fixes of rounds 1 and 2 | no change | 1 and 7 are Decisions 17 and 19 (F3); 2 reads "the project's live file" (step 4.9 edits it directly); 8–10 are F1, G1, G5; review round 3 PASS; Dev 8's and 10's words are Q-107's |
| R-045 Dev 1–10 (§2) | a line's form; a role outside the table at run time; files beyond `## Change`; the fixes of rounds 1 and 2 | no change | 2: "only a job published before this change could meet it"; 9: "That costs only looks"; 10: "the paths are the same"; review round 3 PASS; Dev 1's words are Q-107's |
| R-046 Dev 1–3, 5–9 (§2) | comments of project files; the `Job` part; a reference's name; the install rule; the metaphor list; source entries; no T-10 scan; rules removed with no copy | no change | 1: D-142 V-2 (a) ("from package texts only"); 2: "the plain word (T-18)"; 3: "a rename is a move that `## Change` does not name"; 5 closes R-045 OP 5; 8: R-114 built the budgets, and the T-10 scan of numbers goes to R-063's note (above); 9: "kept out by G1 of review round 2", each with its reason; review round 3 PASS |
| R-047 Dev 1–3 (§2) | a test that cannot fail at `HEAD`; `PiBashInput` and `piBashCommand`; the contract files | no change | 1: "a guard against a later change"; 2: "Decision 11 accepted it" (D-140); 3: "Decision 11's contract change" |
| R-104 Dev 1–4 (§2) | two tests beyond Change 5; `heldLine`'s place; one held line; a comment | no change | 1: each guards a Decision (3, 7); 2: "a technical choice"; 3: "one line for every held folder (Change 2)", its words Q-107's; 4: "Change 6 says those comments follow" |
| R-105 Dev 1–5 (§2) | `limen status`'s probes get no wait entry; tests, fixtures, a test name, doc comments | no change | 1 is Decision 10's "Also taken", confirmed by D-140; 2–5: T-29 (3), T-25 (2), T-30 |
| R-106 Dev 1–6 (§2) | files beyond `## Change`; the run order; flat credentials; a remote with no `main`; the install's message; the occurrence key | no change | 2: "emptying it must not stop the watch (D-117 (3), AC-9)"; 3 is Decision 8 (1) (D-140); 6 is Decision 9 F1; review round 2 PASS; 4's and 5's words are Q-107's |
| R-108 Dev 1–3 (§2) | an empty id is no id; `pendingProgress`; `Seen.tool` removed | no change | 1: "an empty id cannot tell two calls apart"; 2: "the new logic sits in the policy module"; 3: "its only reader was `pendingTool`" |
| R-110 Dev 1–7 (§2) | guard tests that pass at `HEAD`; the capability file's `## Cue`; the group team's parent; golden names; the fake's record; `jobAudience`; `git rm -f` | no change | each states its reason (7: "The edits it dropped are redundant"); review round 3 PASS |
| R-114 Dev 1, 3–6 (§2) | the A-085 scan drops pieces with no letter; forced changes of kept passages; rules removed with no copy; two docs lines unchanged; the T-10 test split | no change | 1: "without this the scan reports markup, not a repeated fact"; 3 and 4: each change with what forced it; 5: "both stay true"; 6: T-29 (3); review round 2 PASS, "no finding"; Dev 2 is Q-106's |

## Adrian

| Source | Point | Destination | Reason |
|---|---|---|---|
| R-038 OP 3 (a) | `PiCallMessage` and `PiCallPart` (`src/runtime/bridge-view.ts:54-70`) declare Pi's message shape beside the adapter's `PiMessage` and `PiMessagePart` (`src/runtime/pi-api.ts:25-32`) | Adrian (question 1) | "Whether the bridge view's input is the adapter's type or Pi's transcript form is not settled by the ticket" |
| R-046 OP 2 (a); R-046 `ticket.md` → Out of scope (§2) | "owner-facing coordinator" or "lead" in nine places; T-18's code identifiers (`pulse`, `PLANT_LIMITS`, the team role `coordinator`) | Adrian (question 2) | "T-18's code renames are recorded for gate 5.4"; "no row carries them" (`evidence/inventories/R-046.md` → section 6) |
| R-040 OP 5 (a) | `src/project/inherit.ts` keeps its name though it inherits nothing (T-25 (1)) | Adrian (question 2) | "a rename is a later ticket's", and none is named |
| R-046 OP 10 (a) | the references could not be regenerated by removing them (`rm`, `mktemp`, `node -e`, `/tmp` denied) | Adrian (question 3) | "A later text change meets the same limit"; one option is Adrian's settings |
| R-106 OP 8 (a) | a refused `deleted` or `unwatched` send is lost once a run sees `main` again or reaches the remote | Adrian (question 4) | "For Adrian at gate 5.4: whether a refused `deleted` or `unwatched` is kept in the state folder until it is sent" |
| R-108 OP 1 (a); R-108 `ticket.md` → Out of scope (§2) | a tool's own output (`tool_execution_update`) is no progress, so a tool that prints slowly with an idle scope can stall | Adrian (question 5) | "Out of scope, for gate 5.4"; the R-108 inventory's question 7: "Taste/plan question for Adrian" |
| R-113 OP 4 (a) | a folder a job's record still names as its worktree fails the daily prune with `GIT_FAILED` in `unlandedWorktrees` (`src/job/unlanded.ts:231`) before it can move | Adrian (question 6) | "for gate 5.4"; (a) amends D-139's "the change is in `src/runtime/pruning.ts` only" |
| R-111 OP 8 (a) | `adrian-rebuild/tools/fails-before.mjs` prints only the last 40 lines of the run (`:82`) | Adrian (question 7) | a `Tools:` change of the protocol's tools, as D-105 and D-130 were Adrian's |
| R-039 OP 6 (a) | a refusal's temp file in the checkout's ignored `.limen/refusals/` | Adrian (question 9) | "`rm` is denied to every session, so Adrian deletes the checkout's `.limen/` folder"; at `HEAD` the folder still holds that file (dated 2026-11-26 19:45), against `## State` (`limen-rebuild-41`: "removed the checkout's `.limen/` folder himself"), and a second one, `3278049-74369139.json` (2026-11-28 21:09, `before_agent_start`, `context.sessionManager`), the failure `evidence/role-context-r110/outcome.md` → Fails before records for the tool before `d72dff9` |

## Counts

A point counts once, by its mark in the Source column above. A (§2) mark is one entry as section 2 or `## State` names
it (a decision, a range of deviations, a tool's open points), or the part of such an entry that goes to one
destination (R-046 Dev 4 apart from R-046 Dev 1–3, 5–9).

| Destination | Section 3 (a) points (44) | Section 3 (b) points with no note (26) | Section 2 and `## State` items |
|---|---|---|---|
| note R-NNN | 9, for 5 tickets (R-059, R-062, R-080, R-081: 5, R-084) | 6: R-040 OP 2 (R-066), R-043 OP 2 (R-077), R-044 OP 7 (R-050), R-110 OP 2 (R-073), R-111 OP 9 (R-083), R-114 OP 4 (18 tickets) | 2: R-046 Dev 4 (with R-114 OP 4), T-10's registry (R-063); 22 tickets get a note in all |
| new fix ticket | 7, in 2 tickets (R-115: 3, R-116: 4); more by questions 1 and 3–6 | 0 | 0 |
| no change | 18: 5 closed by a later stage-4 ticket or by `d72dff9`, 2 seat reads, 11 by their own reason | 20: 9 closed by a later stage-4 ticket, 11 by a planned ticket's row (R-082: 7, R-066: 2, R-061 and R-080: 1) or R-045's Risk (1) | 42 |
| Adrian | 9, in 8 questions (question 2 holds 2; question 8 places R-115 and R-116, no point) | 0 | 2: R-046 and R-108 `ticket.md` → Out of scope (= R-046 OP 2, R-108 OP 1) |
| for the gate as a whole | 1: R-040 OP 7 (Q-106) | 0 | Q-106: R-039 and R-040 Deviations / night defaults with R-042 Decision 9, R-114's night default with its Dev 2; Q-107: R-040 Decision 7's words, R-044 Decision 18 (1), (2), (5), R-110 Decision 16; the seat steps 4.0–4.14 |

## Questions for Adrian

1. R-038 OP 3: which type is the input of the bridge view, where `PiCallMessage` and `PiCallPart`
   (`src/runtime/bridge-view.ts`) declare Pi's message shape beside the adapter's `PiMessage` and `PiMessagePart`
   (`src/runtime/pi-api.ts:25-32`)? Options: (a) one declaration: the adapter's two types gain the optional fields the
   view reads (`summary`, `toolCallId`, `toolName`; a part's `id` and `name`) and the view imports them, in R-116,
   which becomes M; (b) two declarations stay: the view's input is Pi's session form, read through `src/job/usage.ts`
   (R-038 Decision 3), not the extension API the adapter declares. Recommendation (a): T-32 (1), "The Pi API that Limen
   uses is declared only in the adapter of T-27", and T-32's Why, local types "can drift from Pi with no failing check";
   the type contract of T-32 (2) checks the adapter's interface only.
2. R-046 OP 2 and R-040 OP 5: which ticket renames T-18's code identifiers? At `HEAD`, `git grep -i -w` over `src`,
   `hook`, `seat` and `bin` finds `pulse` in 39 lines, `keeper` in 40, `cabinet` in 35, `doorbell` in 9, `PLANT_LIMITS`
   in 10 and `plantLimits` in 8; "owner-facing coordinator" or "lead" stands in nine places, four of them refusal
   messages (`src/job/spawning.ts:812`, `src/job/landing.ts:172`, `src/job/group-control.ts:165`,
   `src/commands/keeper.ts:49`); `src/project/inherit.ts` inherits nothing. Options: (a) R-085 (stage 9, `pair`, T-18
   among its sources) renames what is left and adds T-18's check, "the T-14 script rejects plant, pulse, cabinet,
   doorbell, bell and keeper in user-facing text and in identifiers", S → M; (b) each ticket that rewrites a module
   renames that module's identifiers, as T-29 (6) does for test files ("Renaming happens in the ticket that rewrites
   the module"), and R-085 adds the check last; (c) a new stage-9 ticket for the identifiers and the check.
   Recommendation (a): R-085 is stage 9's, with T-18 among its sources, so it renames once what the module tickets of
   stages 5–8 left, while a name whose module is cut (the keeper, R-066) needs none; R-082–R-084 also depend only on
   R-080 and may run after it, so the check R-085 adds is what keeps a later ticket from bringing a name back; D-104
   already gives R-085 "the final texts and help".
3. R-046 OP 10: how are the references of `test/runtime/context-message/` regenerated after a text change while `rm` is
   denied to the sessions? Options: (a) a fix ticket of stage 4 (S, delegated, night): the reference tests rewrite
   their files when run with a switch only the tests read, so one allowed `node --test` command regenerates them; (b)
   Adrian allows the sessions to remove those files (a rule in `.claude/settings.local.json`); (c) as R-114's night
   default: `git rm` and the test for a tracked file, later edits by hand. Recommendation (a): R-114 Dev 2 shows (c)'s
   cost, eleven hand edits copied into an untracked reference ("four in the first run … and seven in round 1"), "A
   later text change meets the same limit" (R-046 OP 10), and `rm` stays denied.
4. R-106 OP 8: is a refused `deleted` or `unwatched` send kept in the watch's state folder until it is sent? Today it
   is lost once a run sees `main` again (the `.deleted` file is removed) or reaches the remote, and "the run's exit 3 in
   the journal is then the only trace". Options: (a) yes, a fix ticket of stage 4 (S, delegated, night), "a change of
   `seat/main-watch.ts` with its test", which amends R-106 Decision 8 (3) (D-140) and Decision 9 F1 (the deletion's
   start is cleared "when `main` is seen again"); (b) no, as now. Recommendation (a):
   D-110 (1) has the watcher alert "the phone on a forced update or a deletion of `main`", and a deletion undone before
   its send went out is still one the phone never hears of.
5. R-108 OP 1: does a pending tool's own output count as progress for the stall rule? `stream.ts` drops
   `tool_execution_update`, so a tool that prints slowly while the job's scope is idle can stall. Options: (a) yes, a
   fix ticket of stage 4 (S, delegated, night) in `src/runtime/stream.ts` and the stall policy; (b) no, `rejected`
   (T-17), revisited when the seat shows a `stalled tool` failure of a tool that printed within its window (M-11's
   failure kinds, the job's log). Recommendation (b): R-036 Decision 2 "keeps today's key" on purpose, and that Pi
   writes `tool_execution_update` lines in `--mode json` is read from the code only, with no seat log showing one
   (`evidence/inventories/R-108.md` → Unverified 1).
6. R-113 OP 4: a folder of the worktree root that Git does not register and whose status Git cannot read, but that a
   job's record in `.limen/jobs/` still names as its worktree, fails the daily prune with `GIT_FAILED` in
   `unlandedWorktrees` before it can move, so the prune writes no stamp and runs again each minute (`docs/commands.md`,
   "Daily steps"). Options: (a) a fix ticket of stage 4 (S, delegated, night): the prune moves such a folder as D-139
   moves one no record names, whole into `.limen/archive/unregistered/` with Git's failure on its line, which amends
   D-139's "the change is in `src/runtime/pruning.ts` only"; (b) as now: a person moves the folder away (R-104 OP 3).
   Recommendation (a): D-139 moves "a folder of the worktree root that Git does not register and whose `git status`
   fails … by D-107 (4)'s letter and z. 29", which this folder is, and A-093's harm, a daily prune that fails every
   minute, stays for it.
7. R-111 OP 8: does `adrian-rebuild/tools/fails-before.mjs` keep the whole run? It prints only the last 40 lines
   (`:82`), so with several failing tests it names only the last. Options: (a) a `Tools:` commit: `--out <file>` writes
   the whole run, as `gate.mjs` does by D-130, with its test and a `rebuild-reviewer` review (D-105's form); (b) as now:
   `## Fails before` copies the full run when needed, as R-111 did. Recommendation (a): A-091's direction, "every gate
   run of the protocol writes its whole output with `--out` (D-130), so a next failure names its test", fits the
   protocol's fails-before run too.
8. Where do R-115, R-116 and the fix tickets of questions 3, 4 and 6 go? Options: (a) stage 4 with a PATCH tag after
   them (`## Stages` → Closing a stage: "A fix is a ticket in the same stage and a PATCH tag", as a0.1.1 was), so
   a0.4.0 is tagged now and a0.4.1 follows; (b) first in stage 5, as D-107 (1) put gate 5.3's R-104 and R-105 in
   stage 4; (c) a0.4.0 waits for them. Recommendation (b): none blocks a seat step of a0.4.0 (R-115's cases are a
   multi-line Bash call and a comment-only reminder file, R-116's a contract line with an image block, question 6's a
   recorded worktree Git cannot read), and (a) would ask Adrian for a second deployment of stage 4.
9. R-039 OP 6: the checkout's ignored `.limen/` still exists (the folder dated 2026-11-26 19:45, against `## State`'s
   record that Adrian removed it, `limen-rebuild-41`), with the temp file of R-039's gate run and a refusal file of
   2026-11-28 21:09 that the context-size tool's run between its two fixes wrote (`evidence/role-context-r110/` →
   Fails before). Git ignores both and no test reads them; `rm` is denied to the sessions. Options: (a) Adrian allows
   one `rm -r .limen` in the session at the gate, which runs it and records it; (b) Adrian removes it himself; (c) it
   stays. Recommendation (a): the session does it after his yes, and records it.
