<!-- PL: Ticket R-262 (etap 9, druga część podziału R-081 przez D-282 (5)): dokumenty jobów i poleceń (`docs/commands.md`,
`jobs.md`, `groups.md`, `picture.md`, `herdr-status.md`) poza sekcjami generowanymi mówią to, co robi ostateczny kod: każda
fałszywa linia z inwentarza R-081 §1.2 poprawiona, braki z notatek N2, N4, N7, N8, N10 i N11 uzupełnione, słowa T-18
zastąpione, a nowy test linków sprawdza każdy względny link i kotwicę w `docs/`. Stan: napisany 18.12 przy `6a45e200`,
`ready (D-282)`, po R-261; 19.12 decyzja 1 z uwagi 1 recenzji R-261 (proza „in detail” obok sekcji generowanych) i decyzja 2 z rundy 1
własnej recenzji (FAIL: zdanie o kontynuacji recenzenta). -->

# R-262 The job and command docs say what the final code does
Vision: V-7

## Problem

- D-282 (5) (Adrian, 2026-12-18): R-081 splits into R-261 (generated sections), R-262 (the job and command docs), R-263
  (the setup and seat docs with the name scans) and R-081 (`README.md`, `CONTRIBUTING.md`, `SECURITY.md`, the ticket
  template, `package.json`), "each `delegated` and `night`, … all three after R-258 and R-264–R-266, R-263 also after
  R-267". D-282 (2) (to Q-187: "ja dokumentacji nie czytam, ale agent powinien wiedzieć na co pozwala ten setup"): the
  docs' reader is an agent, so "a reference with every fact checked against the code, the generated sections … and
  `SECURITY.md`'s boundaries and accepted risks …; no guides"; and "every pointer of `templates/` to Limen's own docs
  names a file of the Limen package, as `templates/picture/CONTRACT.md` does, since `templates/manual.md`'s
  `limen/docs/remote.md` and the group manual's `docs/groups.md` read as a project's own `docs/`; the part that holds
  the file pointed at takes it". D-282 (4): the variants sheet's settled list holds; its items for this part
  (`.night/sheets/Q-186.md`, version 5, untracked; in English): item 9, "a link test: every relative link and
  `#anchor` in `docs/` and the three root files resolves (§4 9), because the parts move text between files; T-18's
  words in the docs, and R-085's scan extended to `docs/` (§4 4)"; item 10, "paragraphs keep one line per paragraph
  as today, with no wrapping at 120 characters: the page looks the same, and wrapping 2425 lines would hide the review
  of the facts".
- A-084 (low, `fix`), Decision: "Documentation is rewritten from the code at the end of the rebuild (with
  `SECURITY.md`). …"; Direction: "Fix each line". D-278 (2) and D-269 (5) 10 had each earlier part change the doc
  sentences its own change made false; the sentences older parts left are listed per file in
  `evidence/inventories/R-081.md` §1.2 (at `f3e37a0c`, lines may have moved), each with the code that refutes it.
- This part's files: `docs/commands.md`, `docs/jobs.md`, `docs/groups.md`, `docs/picture.md`, `docs/herdr-status.md`, outside the sections R-261 generates, and the group manual's pointer. Its share of the inventory (§7, the row R-262): 
  the fixes M1–M5 (§1.2.4), J1–J5 (§1.2.5), G1 (§1.2.7), H1–H3 (§1.2.8) and P1 (§1.2.9); the notes' demands (§2.4)
  N2 ("the caller list above the internal section names every caller the generated lines name"), N4 ("the docs name
  Hunk as optional, with what `limen diff` does without it"), N7 ("the docs describe the `## Acceptance` grammar,
  `SEVERAL_TICKETS`, `TICKET_NOT_PUBLISHED`, `ACCEPTANCE_INVALID`, the `criteria` and `review` blocks of `limen show`,
  the `acceptance:` lines of `limen migrate`, the record's `review` field and the review task's tail"), N8 ("`docs/jobs.md:17`
  'or a merge' narrows to the owner's `land-owner` of an owner-file branch; `:80` 'or asks you' reads as the
  coordinator's own question"), N10 ("the research docs say the coordinator settles open divergences itself, asks only a
  true tie with `limen ask --kind decision`, writes the settlement in the ticket that applies it, and Limen keeps no
  other record") and N11's `ticket.no-touches` ("as Picture's warning"); and §4 4 (T-18's words), §4 8 and §4 9 (the
  link check).
- T-18 Rule: "Terms: plant → project; … keeper goes (A-045: `limen spec fix` …); pulse → activity; cabinet → plain
  names (group registry, summary line); doorbell → the GitHub module; bell → alerts (A-066)". At `fadc3153` these
  files hold "plant" 15 times, "pulse" 3, "keeper" 2 and "cabinet" 11 (`git grep -i -w`); some name an old name the code
  still recognises (for example `docs/commands.md:397`, "an older keeper job"; `OLDER_PROJECT_KIND`
  `src/picture/picture-model.ts:182`), which R-085's exception list keeps with its reason.
- The group manual's pointer: `templates/modules/group/manual.md:8` ends "Details: `docs/groups.md`."; the context
  message carries that text, so its reference files change with it (`node --test test/rewrite-references.ts`,
  `CONTRIBUTING.md:35`).

## Change

1. Each fix of M1–M5, J1–J5, G1, H1–H3 and P1, and each demand of N2, N4, N7, N8, N10 and N11 (`no-touches`), made in
   these files outside the generated sections, from the code the inventory cites, read again at HEAD; a fix the code
   no longer supports is listed in `outcome.md` with the line that shows it.
2. T-18's words replaced in these files by T-18's terms, except a sentence that names an old name the code still
   recognises, kept as an old name.
3. `templates/modules/group/manual.md:8` names `docs/groups.md` "of the Limen package" (D-282 (2)); the context
   message's reference files are rewritten and their diff read.
4. The docs stay a reference (D-282 (2)), one line per paragraph (item 10); no new guide.
5. The GIF of `docs/jobs.md:7` (`https://raw.githubusercontent.com/overment/limen/main/docs/limen.gif`) is a relative
   link to `docs/limen.gif`, which the tree holds (inventory §4 3).
6. A link check, `test/doc-links.test.ts` (created): every relative link and `#anchor` in `docs/` resolves, an anchor
   by GitHub's heading rule as `test/bin/limen-group-fixture.test.ts:152` checks it (inventory §4 9); a broken link of
   another part's file is fixed at its link alone. R-081 adds the three root files to its list.

## Out of scope

- The generated sections (R-261), `docs/setup.md`, `docs/seat/` and `docs/remote.md` (R-263), the root files and the
  ticket template (R-081).
- The help, refusal and message texts (R-065, R-085; D-104); the scans of T-18 and T-21 over `docs/` (R-263).

## Acceptance

- AC-1: `node --test test/doc-links.test.ts test/help.test.ts` → exit 0.
- AC-2: `node --test test/runtime/context-message.test.ts test/cli/continue.test.ts test/structure.test.ts` → exit 0.
- AC-3: `git grep -n -i -F 'overment' -- docs/commands.md docs/jobs.md docs/groups.md docs/picture.md docs/herdr-status.md`
  → exit 1 (no match).
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings test` → exit 0.
- AC-6 (judgment): each fix and demand of Change 1 is made, or listed with its evidence, and every changed sentence
  matches the code it cites at HEAD; no T-18 old word stands in these files but as an old name the code recognises;
  the link check fails at the start commit on a broken link of a fixture.

## Migration

None: no on-disk format, command or hook changes; the docs ship in the package and reach the seat with the next
deployment.

## Risk

- A doc sentence written against a code line that a later ticket changes goes stale; R-261's sections cover the
  constants, and the rest is checked again by R-081 at the end.

## Rollback

`git revert $(git log --format=%H --grep='^R-262:' adrian-rebuild --)`.

## Decisions

1. 2026-12-19, R-261's review note 1 (D-092; `adrian-rebuild/R-261-doc-sections-generated/review.md`): two hand
   enumerations stand beside R-261's generated sections as prose "in detail": the `failed` row of `### Job states` in
   `docs/jobs.md` names every failure kind, and the per-class list after the `exit-codes` section of `docs/commands.md`
   names refusal and usage codes that the `refusals` section generates; no staleness test covers them. This ticket
   keeps in that prose only what the sections do not say and drops each member a section lists (z. 22: one copy of a
   fact).
2. 2026-12-19, review round 1 (`review.md`), the findings to fix, each in `docs/jobs.md` and from the code at HEAD:
   (1) the blocking finding: the sentence of the Ticket acceptance paragraph on a continuation says that a reviewer's
   continuation reads no criteria, keeps its parent's record criteria with Limen's fixed judgments and refuses with
   neither `TICKET_NOT_PUBLISHED` nor `ACCEPTANCE_INVALID` (`src/job/continuation.ts` `continuedTicket`; the header of
   `src/job/criteria.ts`), and that every other role's continuation reads them again as the sentence says; (2) note 2:
   "a fault of its front matter refuses with `TICKET_CHECK_FAILED`" names every error the one-ticket check finds
   outside the body rules, as `copiedCriteria` (`src/job/criteria.ts`) refuses; (3) note 3: "asks you a decision"
   becomes "asks you for a decision" (line 17). Note 4 goes to `outcome.md` → Open points (D-092).
