<!-- PL: Ticket R-046, część 1 po podziale z D-142: teksty ról Limena stają się dosłowne i mają źródła. Mechanizm
(komentarz źródła w każdej sekcji, usuwany przy wstrzyknięciu; słownik terminów tylko z terminami danej roli; wspólna
część dla jobów), rama możliwości i kotwica w formie reguła-powód, trzy rejestry, pliki ról i modułów, słowa znacznika
i komunikatu, oraz nowy test skanów `test/templates.test.ts`. Przepisanie manuala koordynatora i budżety należą do
R-114. Stan: napisany 28.11 przy `e7784e9` z inwentarza i odpowiedzi Adriana na arkusz wariantów; w przebiegu
weekendowym zablokowany przed pierwszą zmianą pytaniem Q-105 (która rola zachowuje kontrakt ticketu i linie modułu
picture), z domyślną nocną decyzją o czytniku `src/job/group-packet.ts`; odpowiedź Adriana (D-143): oba bloki zostają
u workera, a decyzja domyślna stoi. W drugim przebiegu weekendowym zaimplementowany; recenzja rundy 1: FAIL, poprawki
F1–F6; rundy 2: PASS, ostatnia runda poprawek G1–G3 w `## Decisions`. -->

# R-046 Role prompts are literal, sourced and budgeted (part 1: mechanism, frame, registers, role and module texts)

## Problem

The sources, in the words that bear (the read-only inventory `evidence/inventories/R-046.md` → section 0 quotes each
with its place; its section 1 turns them into requirements L1–L5, S1–S3, F1, W1, K1):
- T-14: role prompts are literal: each rule is the rule and its reason in one or two sentences of plain technical
  English; no metaphor or slogan, and a scan rejects the author's list; a short glossary at the start of each message,
  every term defined once and used (seat, land and wake among them).
- T-09: a prompt sentence comes last and must earn its place: every section of `templates/` carries a source comment
  whose ID resolves, stripped at injection; a sentence whose source code already guarantees leaves.
- T-08: claims use proven / observed / guessed and criteria met / not met / unknown; "plausible" and "unverified" go.
- T-18 and T-21: one word per thing: owner (not human), project (not plant), seat (not machine).
- A-085's Decision: one copy of each fact, in the role that acts on it, and a sentence-duplicate check in
  `npm run check`. A-043's Decision: the capability frame states the real constraint. A-040: modules contribute text
  only when on (R-044 built it). Gate 2 §6: with the research module on, research needs no owner approval.
- D-134 (4), (5), R-041's Risk and T-34 (1) keep four texts verbatim: the owner register's first line, the ASD-STE100
  paragraph of the agent register, the closing-overview sentence of the owner register (until R-073), and the sentence
  "Limen wakes you when a job ends; end your turn instead of waiting." of the manual.
- D-142 (Adrian's answers to the variants sheet, 2026-11-28): every recommendation of V-1–V-10, and the split of V-11:
  this ticket is part 1; R-114 rewrites the coordinator manual (`templates/manual.md`) and sets the budgets.

Facts at `e7784e9` (the inventory at `25dd835`; `git diff --stat 25dd835 e7784e9 -- templates src hook test docs
CONTRIBUTING.md` is empty):
1. The context message is built in `src/runtime/context-message.ts` (the parts' order at `:97-122`, the marker's role
   word at `:38-42`, the part heading `## <label> (<path>)` at `:283-285`, `MAX_CONTEXT_LINES = 1000` at `:15-16`).
2. `hook/communication.ts` reads the cue's anchor raw from `templates/capability.md` and the reminders raw from
   `templates/registers/specs.md` and `templates/modules/picture/specs.md` (the inventory's section 4); its notice words
   are "changed <path>, new text from the next session" (`:53` says "R-046 sets the final ones"), and `noticedPaths`
   (`:302-310`) recognises old notice entries by those words.
3. Tests that read package texts raw: `test/s4-steering.test.ts:36-38`, `test/hook/communication.test.ts:389-393`,
   `:493-496`, `:653-657`, and two in `test/runtime/context-message.test.ts`; the A-051 references in
   `test/runtime/context-message/` and the continuation references of `test/cli/continue.test.ts:248-260` are
   regenerated after every text change (`test/runtime/context-message.test.ts:73-74`).
4. `adrian-rebuild/tools/role-context.mjs:20-21` takes every `templates/<name>.md` except its `NOT_ROLES` as a role, and
   never lists `templates/registers/`; it measures each role's message through the ref's own builder, so new parts under
   `templates/registers/` are measured and break nothing.
5. Text today per role (the inventory's section 2): the coordinator's message with every module on is 57,225 B
   ≈14,306 tokens, the manual 34,217 B of it; a worker's 10,369 B ≈2,592.
6. The research module's text says "A fan-out is spend the human authorizes" (`templates/modules/research/manual.md:1`),
   against gate 2 §6.

## Change

Paths: `src/runtime/context-message.ts`, `hook/communication.ts`, `templates/capability.md`, `templates/registers/*`
(with the new `templates/registers/glossary.md` and `templates/registers/job.md`), `templates/worker.md`,
`templates/reviewer.md`, `templates/judge.md`, `templates/researcher.md`, `templates/quality.md`,
`templates/keeper.md`, `templates/coordinator.md`, `templates/group-member.md`, `templates/modules/**`, the new
`test/templates.test.ts`, the tests of fact 3 and their references, `docs/setup.md`, `CONTRIBUTING.md`, and by the night
default of 2026-11-28 (`## Decisions`) `src/job/group-packet.ts` with the new `test/job/group-packet.test.ts`.
By D-143 (Q-105) `templates/modules/picture/coordinator.md` is removed with `git rm`, and `## Ticket contract` leaves
`templates/coordinator.md`: the worker keeps both blocks.
`templates/manual.md` and `templates/styleguide.md` do not change (R-114; the styleguide is a project template).

1. Source comments (V-1 (a), V-2 (a)): every section of the package texts of the paths above, and every file with no
   `##`, carries one comment line under its heading, `<!-- source: <IDs> -->`, where an ID is A-NNN, T-NN, D-NNN, AU-NNN
   (an author's practice item of `taste.md` Part A), G1.N, an incident named by its date, or `removed by R-NNN (<ID>)`
   for a passage a later ticket deletes with its mechanism (V-10 (a)). One function strips `<!-- … -->` from a package
   text, used by the builder, the cue's anchor and the reminders (T-25 (1)); no message, cue or reminder holds `<!--`.
2. Glossary (V-3 (a), V-4 (a)): `templates/registers/glossary.md` holds `- <term>: <definition>` lines, few terms
   (seat, land, wake, and seam, slice, round, candidate where a role uses them); an ordinary word replaces every other
   concept (T-18). The builder puts a `## Glossary` part right after the marker holding only the terms the rest of that
   role's message uses, and none when it uses none.
3. One shared part for every job role (V-8 (a)): `templates/registers/job.md` holds the facts true for every job role
   (a detached job; nobody types into its session; its final message goes whole to the coordinator); the role files
   keep only what their role acts on. The keeper's board sentences stay in `keeper.md` until R-066.
4. Capability frame and anchor (V-6 (b)): `templates/capability.md` states the real constraint in rule-and-reason
   lines, as the variants sheet shows ("Decide engineering questions yourself, because the owner's attention is the
   scarcest resource. Choose the proper design over a patch, and prove it with a test, a check or a review. Keep to the
   asked outcome. Every job on this seat draws on one subscription window, so spend tokens on evidence, not on
   rereading, broad exploration or redoing settled work."); the anchor is "Decide yourself, prove it, keep to the asked
   outcome, and spend tokens only on evidence."
5. Registers (V-9 (b)): `owner.md` opens its reply rules with T-15 (1) as one rule ("Open with the result and its
   evidence: what was run, with its real result, apart from what was not run, and where it is recorded; then the next
   step."), keeps its first line, the failed-turn rule, the cold-reader rule and the closing-overview sentence, and
   drops the five reply forms and the four-part report; `agent.md` keeps the ASD-STE100 paragraph verbatim and drops
   "Before you send"; `specs.md` is rewritten literally. Every rule is the rule and its reason (T-14).
6. Role and module texts: rewritten literally (T-14) with T-08's certainty words and T-18's and T-21's words; the
   research module follows gate 2 §6 (fact 6); a passage that a later ticket deletes with its mechanism keeps its words
   and names that ticket in its source comment (V-10 (a); the inventory's section 6 lists the owners).
7. Limen's words (V-7 (a)): the marker is `<limen-context role="coordinator">` for the owner's coordinator and
   `role="group team"` for a team job (the record keeps the role `coordinator` until R-077); the part headings are
   "Capability frame", "Glossary", "Coordinator manual", "Role: <role>"; the notice is `changed <path>; the next
   session gets the new text`, and `noticedPaths` reads both the old and the new words for one release, so no path is
   noticed twice (a comment names R-085's cleanup).
8. `test/templates.test.ts` (new, T-29 (1)) scans the package texts of the paths above: no metaphor or slogan of a list
   kept in the test (T-14, AU-125: "mortal turn", "museum", "archaeology", "money burned", "uncommitted brilliance",
   and those the implementer finds); no "plausible", "unverified" or "PLAUSIBLE" (T-08); "owner", "project" and "seat"
   instead of "human", "plant" and "machine" (T-18, T-21); one source comment per section, each ID resolving in
   `adrian-rebuild/audit.md`, `taste.md` or `plan.md`; no sentence twice across the files (A-085). `templates/manual.md`
   is outside these scans until R-114 (one named exception, which R-114 removes).
9. `test/runtime/context-message.test.ts`: the glossary is first after the marker and holds exactly the terms used; no
   `<!--` in any role's message; the references regenerated. The 1,000-line bound stays until R-114's budget.
10. Docs and comments that the change makes false (the inventory's section 5): `docs/setup.md:185`, `:189`,
    `CONTRIBUTING.md:29`, `:35`, `:39`, the headers of `src/runtime/context-message.ts` and `hook/communication.ts`.

## Out of scope

- The coordinator manual's rewrite, its title, T-34 (2) and the budgets with their test (R-114, D-142).
- The final budget values (R-086), the footer and the closing overview's removal (R-073), `limen ask` (R-068), ticket
  commands and survey tickets (R-065), routes and `maxJobs` (R-062), the finding line's parser (R-064), the keeper's
  board texts (R-066), wake texts (R-051), bridge isolation and `AGENTS.md` (R-048).
- Renaming code identifiers that T-18 names (`pulse`, `PLANT_LIMITS`, the team role `coordinator`): no ticket holds
  them yet; recorded for gate 5.4.
- `templates/styleguide.md`, which `limen init` copies into a project.

## Acceptance

- AC-1: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-2: `node --test test/templates.test.ts` → exit 0.
- AC-3: `node --test test/hook/communication.test.ts` → exit 0; `node --test test/cli/continue.test.ts` → exit 0; `node --test test/cli/spawn.test.ts` → exit 0; `node --test test/s4-steering.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs test/runtime/context-message.test.ts test/templates.test.ts` → exit 0, its output in `outcome.md` → `## Fails before`.
- AC-5: `git grep -q 'abundant' -- templates/capability.md templates/registers templates/worker.md templates/reviewer.md templates/judge.md templates/researcher.md templates/quality.md templates/keeper.md templates/coordinator.md templates/group-member.md templates/modules` → exit 1.
- AC-6: `git grep -q 'mortal turn\|museum\|archaeology\|money burned\|uncommitted brilliance' -- templates/capability.md templates/registers templates/worker.md templates/reviewer.md templates/judge.md templates/researcher.md templates/quality.md templates/keeper.md templates/coordinator.md templates/group-member.md templates/modules` → exit 1.
- AC-7: `git grep -q '[Pp]lausible\|[Uu]nverified\|PLAUSIBLE' -- templates/capability.md templates/registers templates/worker.md templates/reviewer.md templates/judge.md templates/researcher.md templates/quality.md templates/keeper.md templates/coordinator.md templates/group-member.md templates/modules` → exit 1.
- AC-8: `git grep -q '\<[Hh]uman\>\|\<plant\>' -- templates/capability.md templates/registers templates/worker.md templates/reviewer.md templates/judge.md templates/researcher.md templates/quality.md templates/keeper.md templates/coordinator.md templates/group-member.md templates/modules` → exit 1.
- AC-9: `git grep -q 'spend the human authorizes' -- templates/modules` → exit 1.
- AC-10: `git grep -q 'Before you send' -- templates/registers/agent.md` → exit 1.
- AC-11: `git grep -q 'end with a short overview' -- templates/registers/owner.md` → exit 0 (kept until R-073).
- AC-12: `git grep -q 'owner-facing coordinator' -- src/runtime/context-message.ts` → exit 1.
- AC-13: `git grep -q 'the next session gets the new text' -- hook/communication.ts` → exit 0.
- AC-14: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-046.gate` → exit 0.
- AC-15: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-16 (judgment): every rule of the changed texts is the rule and its reason in one or two sentences (T-14); D-134's
  and R-041's kept texts are verbatim; every doc and comment sentence on the message describes this commit (T-30).

## Migration

None on disk: no format of `.limen/` or `spec/` changes. A running coordinator keeps its frozen message (R-039) and
gets R-110's notice once per changed part at its next session; `noticedPaths` reads the old notice words too (Change 7).

## Risk

- Prompt-driven behaviour changes with the texts; unmeasured here (M-05, M-13 in `## Measurement`).
- An AU source is the author's practice, not a measured rule (D-142, V-1 (a)); the budget of R-114 forces later cuts.

## Rollback

`git revert $(git log --format=%H --grep='^R-046:' adrian-rebuild --)`; no migration to reverse.

## Decisions

- 2026-11-28 (Adrian, the variants sheet by D-054 (3), D-142: "reszta zgodnie z rekomendacjami" and, for V-5, "zgodnie
  z rekomendacją"): V-1 (a) AU items count as sources; V-2 (a) one source comment per section; V-3 (a) a glossary of
  only the terms each message uses; V-4 (a) few terms, plain words for the rest; V-5 (a) a budget per role in ≈tokens
  (bytes/4) with every module on and no headroom until R-086, set by R-114; V-6 (b) the frame and the anchor in
  rule-and-reason lines; V-7 (a) T-18's words for the marker, headings and notice; V-8 (a) one shared part for every
  job role and A-085's check over the files; V-9 (b) T-15 (1) as one reply rule, "Before you send" goes; V-10 (a)
  passages a later ticket deletes keep their words and name that ticket; V-11 (a) the split into R-046 (part 1, M) and
  R-114 (the manual and the budgets, M).
- 2026-11-28 (the main session, from the sources, not asked): the settled items of the inventory's section 7 (a); the
  new parts live under `templates/registers/`, which `role-context.mjs` does not take as roles (fact 4); the old
  notice words stay readable for one release (Change 7), since a changed word would notice every path again.
- 2026-11-28 night default, for Adrian to confirm in the morning (D-054 (2) (b); the weekend run, from the
  implementer's `BLOCKED` reply, its Open point 1): `src/job/group-packet.ts:10-20` reads `templates/group-member.md`
  raw into every group member's task (`src/job/spawning.ts:636`) and each round's text, so Change 1's source comments
  would reach those tasks against Change 1's "no message, cue or reminder holds `<!--`". The change adds
  `src/job/group-packet.ts`, which reads the template through the one strip function (T-25 (1)), and its test
  `test/job/group-packet.test.ts` (T-29 (1)) to the paths of `## Change`.
- 2026-11-28 `BLOCKED` (the weekend run, before any edit; `review-guard.mjs compare --git` → exit 0): which role keeps
  the ticket contract (`templates/worker.md:11-14` = `templates/coordinator.md:9-12`) and the picture front-matter lines
  (`templates/modules/picture/worker.md` = `templates/modules/picture/coordinator.md`), which Change 8 bans twice across
  the files. Asked as Q-105 in `.night/questions.md` (recommended: the worker keeps both, and
  `templates/modules/picture/coordinator.md` is removed with `git rm`, named in `## Change`). Open until Adrian answers.
- 2026-11-28 (Adrian, about 16:30: "rekomendacja, zgoda na restart, decyzja domyślna ok"; D-143): Q-105 → option 1:
  the worker keeps the ticket contract and the picture front matter; `## Ticket contract` leaves
  `templates/coordinator.md`, and `templates/modules/picture/coordinator.md` is removed with `git rm` (named in
  `## Change`, D-089). The night default above (`src/job/group-packet.ts` reads `templates/group-member.md` through the
  one strip function) is confirmed. A fresh `rebuild-implementer` starts from the clean tree (nothing was implemented).
- 2026-11-28 review round 1 (weekend run 2, the main session; `review.md` → Round 1): fix F1–F6, each in the paths of
  `## Change`:
  - F1 (finding 1, blocking): every doc and comment sentence on the message describes this commit (T-30): the header of
    `src/runtime/context-message.ts` and `docs/setup.md:185` no longer say that every section of a package text
    carries a source comment (the coordinator manual has none until R-114), and the header says that the message opens
    with the marker, then the glossary.
  - F2 (finding 3): a passage that a later ticket removes with its mechanism keeps its words at `HEAD` (Change 6,
    V-10 (a)), among them the filing lines of `judge.md`, `researcher.md` and `reviewer.md` (R-070), the R-068 passage
    of `owner.md` and the R-077 passages of `group-member.md`. Its words change only where a scan of
    `test/templates.test.ts`, a criterion, or another item of `## Change` (the shared job part of Change 3, D-143's
    ticket contract, T-18's and T-21's words) forces it; `outcome.md` → Deviation 4 lists each such change with what
    forced it.
  - F3 (finding 4): each changed rule outside the passages F2 keeps states its reason (T-14): `quality.md:13`, `:15`,
    `coordinator.md:6` (the allowance sentence), `researcher.md:11`, `judge.md:11`, `group-member.md:21`, and any
    other the implementer finds.
  - F4 (finding 5): "lane" as a concept becomes "folder" (V-4 (a)) in `templates/registers/specs.md:8`, `:17` and in
    every other text of `## Change` outside the passages F2 keeps; a quoted command keeps its `--lane` flag.
  - F5 (finding 6): one copy of each fact (A-085): the agent register states once that the reader has only what you
    wrote (outside the verbatim ASD-STE100 paragraph of D-134), and `worker.md`'s commit rule gives a reason that does
    not repeat `job.md`'s "only your commits … remain".
  - F6 (finding 9): `CONTRIBUTING.md` says what `test/templates.test.ts` checks (its scans, exact repeated sentences
    among them), and that "the rule and its reason" and "one copy of a fact" are the reviewer's check.
- 2026-11-28 review round 2 (weekend run 2, the main session; `review.md` → Round 2; the last round of fixes): fix
  G1–G3, each in the paths of `## Change`:
  - G1 (note 1): `templates/worker.md` states again that a repair starts by reproducing the finding with the named
    test, with its reason (T-14), since no other text holds that rule. The other removals the note names stay out: the
    worker's "`done` because you exited 0" (its action, to open the final message with what is not done, is in the
    final-message rule; T-09, A-085) and the owner register's deviation, caption and pasted-style rules (V-9 (b): the
    five forms shrink to one sentence on size, and T-15's Why puts content and evidence over formatting); `outcome.md`
    → Deviations names each removal with that reason.
  - G2 (note 4): the glossary's `land` says what a land does in the code: a merge onto the branch checked out in the
    project's checkout (`src/job/landing.ts:2`, `:187`), not "into `main`" (T-14).
  - G3 (note 2): `CONTRIBUTING.md:35` says that the job part follows the role's part and the parts its modules add.
