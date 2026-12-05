<!-- PL: Ticket R-155 (T-22, D-215): deterministyczne reguły T-22 („czego nie ma w tickecie”) przechodzą z prozy rejestru
specs do `limen ticket check`: linia statusu, linie daty, autora, tagów i odznak poza front matter, gołe numery innych
ticketów, znaczniki postępu i checkboxy, nazwy gałęzi, długość ponad 500 słów, tytuł `FNNN · …` i liczby punktów w
sekcjach (bez Acceptance). Sprawdzane są tylko tickety, które gałąź dodaje albo zmienia; rejestr zostaje z regułami
osądu. Stan: napisany 4.12 przez `limen-rebuild-77` (część R-065 po D-215); w nocy 4/5.12 doszły Decyzje 5 i 6 z
recenzji (reguły nie przy spawnie i tylko w `planned/` i `active/`; tekst o `ticket start`), ticket zamknięty. -->

# R-155 `limen ticket check` refuses what T-22's rules forbid in a ticket

## Problem

T-22, quoted: "The deterministic rules of the author's \"what never goes in a ticket\" list … move into `limen ticket
check` (z. 21, z. 14); the specs register keeps only the rules that need judgment. In code: a status line in the body;
a date, author, badge or tag line outside the front matter …; a bare number of another ticket (allowed only as
\"(FNNN)\" after a sentence that says what that ticket is, and the ticket's own number in its title); phases,
landed/remaining markers, check boxes; branch names; length (over 500 words refuses …); the title \"FNNN · what
becomes true\" and the item counts per section. The patterns skip code blocks and inline code, `Check:` commands
included. A refusal names the rule ID, the line, the fragment and the fix (z. 12, T-02)." Its Check: "`limen ticket
check` tests on fixtures (one valid ticket, one ticket per rule, and a false hit inside a code block that must pass); a
refusal test with the rule ID, the line and the fix; the specs register's tokens measured before and after with the
stage 1 script".

D-215 (2), quoted: "R-155 (M, `delegated`, `night`, after R-061): T-22's rules that code can check, in the one
`ticket check` …". The notes of D-215 under `## Tickets`: "codes `ticket.*` of `src/spec/tickets.ts`; a refusal names
the rule ID, the line, the fragment and the fix; the item counts of the specs register, Acceptance excepted; only the
tickets a commit or branch adds or changes, `src/spec/ticket-check.ts`; the length refusal says \"split into two
tickets or a survey ticket\"; its fixtures as T-22's `Check` lists them; the specs register keeps only the judgment
rules, its tokens measured before and after." D-214 accepted these points on the R-065 sheet.

Facts at `c41f731` (gathered by the main session, D-161 (b)):
1. The rules stand as prose in `templates/registers/specs.md`: length at `:6` ("about three hundred words and a hard
   one under five hundred … split a longer one into two tickets, or into a survey job"), the sections with their counts
   at `:8-13`, and the "keep out" list at `:15-22`. At `rebuild-base` they stood in `templates/communication.md:33-40`.
2. The strict check is `landTicketCheck` (`src/spec/ticket-check.ts:65-111`).
   - It reads the tickets that a branch adds, changes or moves (`changedTickets`, `:113-124`, Git statuses A, M and R)
     at the branch tip, extracted by `git archive` (`:126-131`).
   - It keeps only the diagnostics whose source is one of them, and prints each error as `error <path>:<line>:
     <message>`.
   - `limen ticket check` (`checkBranchTickets`, `:26-60`) turns a failure into `TICKET_CHECK_FAILED`.
3. `readTickets`/`parseTicket` (`src/spec/tickets.ts:119-206`) is the lenient reader of every ticket that the board and
   the other views use.
   - Its codes are `ticket.duplicate-id`, `ticket.bad-field`, `ticket.no-front-matter` and `ticket.no-touches`.
   - `TITLE` (`:59-60`) takes `·`, `:`, `—` or `-` after the number.
   - `sections`/`sectionNamed` (`src/spec/sections.ts:18`, `:30`) find a section and ignore headings inside fences.
4. The plant fixture's ticket (`test/plant.ts:123-136`) has front matter, the title `# F001 · The demo plant has one
   ticket`, and an Outcome of one sentence, with no Scope or Out of scope.
5. `adrian-rebuild/tools/context-size.mjs` (stage 1's script) measures the bytes and tokens of what enters each role's
   context, the specs register included.
6. R-063 (`ready`) adds the `## Acceptance` validation to the same check, with codes `ticket.acceptance-<rule>`. R-065
   (`ready`) runs the check in `ticket commit` and at spawn. Whichever of the three lands later builds on the others'
   code in `src/spec/ticket-check.ts`.

Rules: z. 12, z. 14, z. 21, T-02 (a refusal names the fix), T-09 (a sentence leaves once code guarantees it), T-10
(Acceptance excluded from the counts), T-25, T-28 (1), T-29.

## Change

1. A module of T-22's rules in `src/spec/` (for example `src/spec/ticket-rules.ts`), called by `landTicketCheck` for the
   changed tickets alone (Decision 1). Each rule has an ID of the form `ticket.<rule>` (Decision 2).
2. Every pattern skips fenced code blocks and inline code spans, so a `Check:` command never matches (T-22).
3. Each refusal line names the rule ID, the line, the fragment and the fix: `error <path>:<line>: <rule ID>:
   "<fragment>"; <problem>; fix: <fix>`, in the form `landTicketCheck` already prints.
4. `templates/registers/specs.md` keeps only the rules that need judgment, each with a reviewer question (Decision 4).
   Its tokens are measured with `context-size.mjs` before and after, and both counts go into `outcome.md`. T-09's
   budget test stays green.
5. Tests first, in a new `test/spec/ticket-rules.test.ts` and in `test/cli/ticket.test.ts`, failing at `c41f731`:
   - one valid ticket that passes;
   - one fixture per rule, each refused with its rule ID, line, fragment and fix;
   - a false hit inside a fenced block and one inside inline code, which pass;
   - an unchanged old ticket that breaks the rules is not checked.

## Out of scope

- The `## Acceptance` grammar (R-063), `ticket commit` and the spawn's run of the check (R-065).
- The hook on `main` (R-156) and `--survey` (R-157).
- `parseTicket`'s lenient reading for the board and the views (Decision 1).

## Acceptance

- AC-1: `node --test test/spec/ticket-rules.test.ts test/cli/ticket.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-155.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-155.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (judgment): each rule of Decision 2 has its fixture and its refusal test. The register keeps no rule that code
  now checks, and its tokens before and after are in `outcome.md`. No pattern matches inside code.

## Migration

None on disk: the check reads only the tickets a branch adds, changes or moves, so an old ticket is checked only when
someone changes or moves it (Risk).

## Risk

- A ticket that a branch moves (R-065's `ticket start` moves `planned/` to `active/`) is checked. An old ticket that
  breaks a rule must then be fixed before it starts. A-031 already asks the same of its `## Acceptance` at the next
  spawn, and the refusal names the line and the fix.
- A pattern can hit prose that means something else (a sentence that starts with "Status"). Decision 2 keeps each
  pattern to the line forms the register names, and the false-hit fixtures guard the code spans.

## Rollback

`git revert $(git log --format=%H --grep='^R-155:' adrian-rebuild --)`.

## Decisions

Settled by the main session under D-183 and D-186 on 2026-12-04 (`limen-rebuild-77`); each is Adrian's to overturn.

- Decision 1: the rules run in the strict check of the changed tickets, in a module of their own, and not in
  `parseTicket`. The board and the views read every ticket, the author's 200 old ones included, and the R-065 sheet's
  point accepted by D-214 keeps old tickets from blocking work.
- Decision 2: the rules and what each matches, outside the front matter and outside code:
  - `ticket.status-line`: a line that starts with a `Status:` or `State:` label, bold or not.
  - `ticket.meta-line`: a line that starts with a `Date:`, `Author:` or `Tags:` label, a line made only of `#word`
    tags, or a Markdown image whose address names a badge (`badge` or `shields.io`).
  - `ticket.bare-number`: a ticket number `F` plus three or more digits in the body that is not written as `(FNNN)`.
    The title's own number is the one exception. Whether the sentence before `(FNNN)` says what that ticket is stays a
    judgment.
  - `ticket.progress-marker`: a check box (`[ ]` or `[x]` after a list marker), a `Phase <n>` heading or label, or a
    `Landed:` or `Remaining:` label.
  - `ticket.branch-name`: `limen/<name>` or `refs/heads/<name>` in prose.
  - `ticket.too-long`: over 500 words in the body, not counting the front matter, fenced code and `## Acceptance`
    (T-10). The fix says "split into two tickets or a survey ticket" (D-215).
  - `ticket.title`: the first heading is not `# FNNN · <title>`, with the folder's number and the `·` separator.
  - `ticket.item-count`: a `## Scope` with fewer than three or more than six list items, or a `## Out of scope` with
    fewer than two or more than four. Those are the register's numbers, and the only list sections it bounds. The
    count applies to a section that is present. Acceptance is excepted (T-10).
- Decision 3: the Outcome's "two to four sentences" stays a judgment in the register. Counting sentences in code would
  refuse on abbreviations and decimals, a false refusal that the fix could not name.
- Decision 4: the register keeps the judgment rules that T-22 names: Outcome in product language, Scope as a starting
  point rather than an edit list, Out of scope only for likely mistakes, each with a reviewer question. The lines that
  code now checks leave, the length rule of `:6` with its "survey job" among them. The other renames to "survey
  ticket" stay R-157's (D-215).
- Decision 5 (2026-12-05, night run, review round 1 in `review.md`), the findings to fix, by a fresh
  `rebuild-implementer` (D-220 (4)); the how is the implementer's (D-054 (2) (b)):
  1. The spawn's check (`src/job/criteria.ts:98`, `checkTicketText` on the published text of an active ticket nobody
     changed) runs without T-22's rules, as Change 1 ("called by `landTicketCheck` for the changed tickets alone"),
     Decision 1 (old tickets do not block work), Out of scope ("the spawn's run of the check (R-065)") and `##
     Migration` ("None on disk: … an old ticket is checked only when someone changes or moves it") say; `outcome.md`
     → Deviation 1 ran them at spawn, so an active ticket committed before R-155 that breaks a rule would refuse its
     next spawn in a project with no migration (review notes 1 and 3). `ticket commit`, `ticket start` and land keep
     the rules, since each commits or moves a ticket's content. A test: a spawn of an active ticket that breaks a rule
     and that no branch changed is not refused for it.
  2. The rules check a changed ticket only in `planned/` and `active/`, as R-063's Acceptance check does, so a move to
     `done/` or `dropped/` (closing or dropping a ticket written before R-155) or an edit of a closed one is not refused
     for its form (review note 2; Decision 1). A test: a branch that moves a rule-breaking ticket to `done/` passes the
     land check.
  3. `docs/jobs.md:39` (review note 1) says where the rules run after 1 and 2; the header comment of
     `test/cli/ticket.test.ts:1-4` is reflowed (review note 7). `outcome.md` → Deviations 1 and 2 follow.

  For Adrian to confirm in the morning (review round 2, note 2): T-22's Rule says "The check runs in the command that
  commits a ticket's content, at spawn (A-031 (1)) and at land"; 5 1 keeps T-22's body rules off the spawn (the spawn
  still checks the front matter and `## Acceptance`, A-031 (1)), because this ticket's Change 1, Decision 1 and
  `## Migration` rest on the changed tickets alone and no migration rewrites the projects' active tickets. To overturn
  it: a ticket that adds the body rules at spawn together with a migration of the projects' tickets (R-157's
  `--survey` names them).
- Decision 6 (2026-12-05, night run, review round 2 in `review.md`), the finding to fix, by a fresh
  `rebuild-implementer` (D-220 (4)), the last round of fixes: the text claims that `limen ticket start` runs T-22's
  rules on the ticket it moves, while the ordinary start of a planned ticket (`src/spec/ticket-moves.ts:99-117`,
  `startOperation`) runs no `checkTicketText`, and only the start of a hand-moved folder (`activeStart`, `:151`) does.
  The code stays (Change 1 names no start check; Decision 1); the text follows the code in `docs/jobs.md:39`, the JSDoc
  of `checkTicketText` (`src/spec/ticket-check.ts`), the header of `src/spec/ticket-rules.ts` and `outcome.md` →
  Deviation 1. No change of behaviour and no test change.
- 2026-12-05 (Adrian, "przyjmuję rekomendacje", D-222 (2)): Decision 5 (1) confirmed: T-22's body rules run where a
  command commits or moves a ticket's content (`ticket commit`, `ticket start`, land), not at the spawn of an active
  ticket no branch changed; `taste.md` → T-22 carries the dated amendment.
