<!-- PL: Ticket R-114, część 2 R-046 po podziale z D-142: manual koordynatora (`templates/manual.md`) przepisany dosłownie,
ze źródłem w każdej sekcji, tytułem „Coordinator manual” i słowami z T-18, oraz budżet tokenów na rolę z testem
(≈tokeny, wszystkie moduły włączone, bez zapasu do R-086). Zależy od R-046, którego mechanizm (komentarze źródeł,
słownik, skany) wykorzystuje. Stan: napisany 28.11 przy `e7784e9`; ready do nocy, a sesja nocna przy aktywacji
sprawdza miejsca faktów po R-046 (krok 2 protokołu). W drugim przebiegu weekendowym aktywny od `8c556e1`: miejsca
faktów po R-046 i nocna decyzja domyślna o odtwarzaniu referencji przez `git rm` są w `## Decisions`;
zaimplementowany, recenzja rundy 1: PASS, poprawki H1–H6 w `## Decisions`. -->

# R-114 The coordinator manual is literal and sourced, and each role's context message has a token budget

## Problem

D-142 (Adrian's answers to R-046's variants sheet, 2026-11-28) split R-046: this ticket rewrites the coordinator manual
and sets the budgets, on the mechanism R-046 builds (source comments stripped at injection, the glossary, the scans of
`test/templates.test.ts`). The sources are R-046's (its `## Problem` quotes them): T-14 (literal rules, rule and reason,
no metaphor), T-09 (every section sourced; a sentence enters only when another leaves; a token budget per role),
T-08, T-18 and T-21 (the words), A-085 (one copy of each fact), T-34 (1) (the sentence "Limen wakes you when a job ends;
end your turn instead of waiting." stays verbatim, `src/runtime/mistake-guard.ts:9` cites it), T-34 (2) ("about five
minutes" goes), and M-13 ("the budget test", the size at the close of stage 4; R-086 sets the final values to the
size measured then + 10 %).

Facts at `e7784e9` (the read-only inventory `evidence/inventories/R-046.md`, sections 2, 3 and 7; the night's main
session checks their places again after R-046, protocol step 2):
1. `templates/manual.md` is 34,166 B, titled "# Agent shop manual" (`:1`); by section: intro `:1-4`, Coordinator
   `:5-19`, Seat and window `:20-23`, Durable intent `:24-40`, Policy precedence `:41-46`, Jobs and Herdr `:47-106`,
   Default loop `:107-144`, Recovery `:145-159`.
2. About 9 KB of it is deleted later with its mechanism (routes and `<board …>` by R-062, the tab and label passages by
   R-050 and R-067, the keeper by R-066, review rounds and land by R-069–R-071; the inventory's section 6).
3. The coordinator's message with every module on is 57,225 B ≈14,306 tokens; the other roles' are 1,261–2,787 tokens
   (the inventory's section 2, bytes/4 as M-01).
4. `MAX_CONTEXT_LINES = 1000` (`src/runtime/context-message.ts:15-16`) cuts a part with a notice; its test
   (`test/runtime/context-message.test.ts:319-345`) says "until R-046 sets a budget per role".

## Change

1. `templates/manual.md`: rewritten literally under the title "# Coordinator manual" (T-18): every rule is the rule and
   its reason in one or two sentences, with T-08's certainty words and T-18's and T-21's words; one source comment per
   section, as R-046 defines it (V-1 (a), V-2 (a)); a passage a later ticket deletes keeps its words and names that
   ticket in its source comment (V-10 (a), fact 2); facts another part already holds leave (A-085); the glossary's terms
   replace the manual's own definitions (V-3 (a), V-4 (a): "window" becomes a sentence, "lane" and "lead" plain words);
   T-34 (1)'s sentence stays verbatim; "about five minutes" goes (T-34 (2)).
2. `test/templates.test.ts`: R-046's named exception for `templates/manual.md` goes, so the scans cover the manual.
3. Budgets (V-5 (a)): `test/runtime/context-message.test.ts` gets one test per role, "T-09: the <role>'s context message
   with every module on is at most its budget", against one table of budgets in ≈tokens (bytes/4, M-01's convention),
   each equal to that role's size at this ticket's commit, with no headroom; the table's comment says that a text that
   adds tokens removes as many or records a raise in `plan.md` → `## Decisions`, and that R-086 sets the final values.
   The 1,000-line bound stays for project files (vision, styleguide) and goes for package parts, which the budget now
   bounds (T-10).
4. Docs and comments that become false: `CONTRIBUTING.md:35` (the 1,000-line rule for package texts), `docs/setup.md:97`,
   `:187`, the comment at `test/runtime/context-message.test.ts:319`, `## Measurement` M-13's "budget test of R-046"
   (by the main session, as a plan note).
5. By the night default of 2026-11-28 (`## Decisions`): the references the manual reaches are regenerated through
   `git rm` and the test: `test/runtime/context-message/owner-facing-coordinator.md`, and any other file of
   `test/runtime/context-message/` whose message holds the manual.

## Out of scope

- Every neighbour of R-046's `## Out of scope`; the passages of fact 2 beyond their source comments.
- The final budget values (R-086).

## Acceptance

- AC-1: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-2: `node --test test/templates.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs test/runtime/context-message.test.ts test/templates.test.ts` → exit 0, its output in `outcome.md` → `## Fails before`.
- AC-4: `git grep -q 'Agent shop manual' -- templates/manual.md` → exit 1.
- AC-5: `git grep -q '[Pp]lausible\|[Uu]nverified\|PLAUSIBLE\|\<[Hh]uman\>\|\<plant\>' -- templates/manual.md` → exit 1.
- AC-6: `git grep -q 'about five minutes' -- templates/manual.md` → exit 1.
- AC-7: `git grep -q 'Limen wakes you when a job ends; end your turn instead of waiting.' -- templates/manual.md` → exit 0.
- AC-8: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-114.gate` → exit 0.
- AC-9: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-10 (judgment): every rule of the manual is the rule and its reason (T-14); no fact of the manual is held by
  another part of the coordinator's message (A-085); the budgets equal the sizes at the commit.

## Migration

None on disk. A running coordinator keeps its frozen message (R-039) and gets R-110's notice at its next session.

## Risk

- The coordinator's behaviour changes with the manual; unmeasured here (M-05, M-13).
- A budget with no headroom makes every later ticket that adds prompt text cut or record a raise, which is its purpose
  (T-09); R-086 adds the headroom.

## Rollback

`git revert $(git log --format=%H --grep='^R-114:' adrian-rebuild --)`; no migration to reverse.

## Decisions

- 2026-11-28 (Adrian, R-046's variants sheet by D-054 (3), D-142): V-1–V-10 as recommended, which hold for this ticket
  as for R-046 (above all V-5 (a): a budget per role in ≈tokens, every module on, no headroom until R-086), and V-11 (a):
  this ticket, M, `pair`, `night`, after R-046.
- 2026-11-28 (weekend run 2, protocol step 2 at `8c556e1`, after R-046): the facts' places. Fact 1 holds
  (`git diff --stat e7784e9 HEAD -- templates/manual.md` is empty). Fact 3's sizes changed with R-046 (its `outcome.md`
  → Sizes, modules off: the coordinator 44,534 B, the worker 10,538 B); the budgets are measured at this ticket's
  commit anyway. Fact 4: `MAX_CONTEXT_LINES` is at `src/runtime/context-message.ts:21-22`, and its test's comment at
  `test/runtime/context-message.test.ts:414` says "until R-114 sets a budget per role". Change 2's exception is
  `test/templates.test.ts:12`, and the scan's metaphor list already holds the manual's phrases (R-046 `outcome.md` →
  Deviation 6). Change 4's places hold: `CONTRIBUTING.md:35`, `docs/setup.md:97` and `:187`. R-046 left in the
  coordinator's message the glossary (`templates/registers/glossary.md`, seven terms) and the owner register's rules,
  which Change 1's "facts another part already holds leave" (A-085) is checked against. AC-4, AC-5 and AC-6 match at
  `HEAD` (`templates/manual.md:1`; `:3` and others; `:137`), and AC-7 matches (`:113`).
- 2026-11-28 night default, for Adrian to confirm in the morning (D-054 (2) (b); the weekend run, the main session): a
  reference that the manual's text reaches is regenerated, not edited by hand, because the sessions may not run `rm`
  (R-046 `outcome.md` → Open point 10): `git rm test/runtime/context-message/owner-facing-coordinator.md`, and any other
  file of `test/runtime/context-message/` whose message holds the manual, then the test writes it again from the
  builder's output (`test/runtime/context-message.test.ts:88-96`); the paths of `## Change` include these references.
- 2026-11-28 review round 1 (weekend run 2, the main session; `review.md` → Round 1): fix H1–H6, each in the paths of
  `## Change`, and set the budgets again to the sizes after them (Change 3):
  - H1 (note 1): "the lanes" and "these lanes" in the manual's Board and Tabs passages name the state folders as the
    Project files section does (V-4 (a)), a change that rewritten section forces in the kept passages; `outcome.md`
    → Deviation 3 lists it.
  - H2 (note 2): each of the three instructions the note names (`templates/manual.md:133`, `:180`, `:181`) states its
    reason (T-14).
  - H3 (note 3): one copy of each fact in the coordinator's message (A-085): the opening leaves the fact that the kept
    table row holds (a worker or reviewer starts with `limen spawn`), and the Seat section leaves "only the seat stays
    on", which the glossary's `seat` holds.
  - H4 (note 4): `test/templates.test.ts` checks that `templates/manual.md` holds `WAKE_SENTENCE` of
    `src/runtime/mistake-guard.ts` word for word, so the ticket that removes the Default loop's passages keeps T-34
    (1)'s sentence by a test, not by a comment (z. 14).
  - H5 (note 5): the T-10 test proves for every kind of package part the builder reads (the capability frame, the
    glossary, the manual, a role's text, the job part, a register, a module part) that a part over 1,000 lines comes
    whole, while a project file over 1,000 lines is still cut with its notice.
  - H6 (note 7): the Seat section names the remote guide as `limen/docs/remote.md`, as the message names the other
    package files.
