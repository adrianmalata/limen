<!-- PL: Wynik R-155 (noc 4/5.12, zamknięty: bramka zielona, review PASS w rundzie 3). Osiem reguł T-22 (`ticket.status-line`,
`meta-line`, `bare-number`, `progress-marker`, `branch-name`, `too-long`, `title`, `item-count`) jest w module
`src/spec/ticket-rules.ts`; uruchamia je `checkTicketText` tylko dla ticketu w `planned/` lub `active/` w land i
`ticket check`, w `ticket commit` i w `ticket start` ticketu przeniesionego do `active/` ręcznie, a nie przy zwykłym
starcie z `planned/`, przy spawnie ani dla `done/` i `dropped/` (Decyzje 5 i 6). Odmowa ma postać `error <ścieżka>:
<linia>: <reguła>: "<fragment>"; <problem>; fix: <poprawka>`; rejestr specs stracił reguły, które sprawdza kod (≈−88
tokenów na rolę). Stan: zamknięty; bramka sesji głównej 2916/2916, a Decyzja 5 (1) czeka na potwierdzenie Adriana. -->

# R-155 outcome: `limen ticket check` refuses what T-22's rules forbid in a ticket

## What was done

1. New `src/spec/ticket-rules.ts` (Change 1, 2, 3; Decisions 1 and 2). `ticketRules(text, code)` returns each refusal
   of T-22's rules in a ticket's text whose folder holds the number `code`, sorted by line; `ruleMessage` writes one as
   `<rule ID>: "<fragment>"; <problem>; fix: <fix>`, the fragment through the one quote of `src/spec/acceptance.ts`
   (cut at 60 characters with `…`). The rules, as Decision 2 lists them:
   - `ticket.status-line`: a line that starts (after at most three spaces) with a `Status:` or `State:` label, bold or
     not (`**Status:**`, `**Status**:`), the word in any case.
   - `ticket.meta-line`: the same label form for `Date:`, `Author:` and `Tags:`; a line of `#word` tags alone; a
     Markdown image whose address holds `badge` or `shields.io`.
   - `ticket.bare-number`: each `F` + three or more digits as a word (`TICKET_FORM`) that is not written `(FNNN)`; the
     one exception is the number right after the heading marks of the first heading (the title's slot). The fix names
     the number: `write it as (F001) after a sentence that says what that ticket is, or remove it`.
   - `ticket.progress-marker`: a `[ ]`, `[x]` or `[X]` after a list marker (`-`, `*`, `+`, `1.`, `1)`) at any depth; a
     `Phase <n>` heading or a `Phase <n>:` label, bold or not; a `Landed:` or `Remaining:` label.
   - `ticket.branch-name`: `limen/<name>` or `refs/heads/<name>` not preceded by a word character, `.`, `/`, `@` or
     `-`, so `.agents/limen/styleguide.md` and `overment/limen` pass; a sentence's final `.` is no part of the name.
   - `ticket.too-long`: more than 500 words (runs of non-blanks that hold a letter or a digit) in the body, without
     the front matter, fenced code and the first `## Acceptance` section; refused at the line of the 501st word, with
     the fix `split into two tickets or a survey ticket` (D-215).
   - `ticket.title`: the first heading outside fences must be `# FNNN · <title>` (one blank each side of `·`) with the
     folder's number; three problems: no heading at all (at the body's first non-blank line), another form, another
     number.
   - `ticket.item-count`: a present `## Scope` with fewer than 3 or more than 6 top-level list items, a present
     `## Out of scope` with fewer than 2 or more than 4; items inside a fence and nested items do not count; refused at
     the section's heading. Acceptance has no count (T-10).
   Every line pattern reads the body below the front matter (none when the front matter's fence is not closed; the
   reader already names that fence), skips the lines of fenced code blocks, and runs on the line with each character
   of its inline code spans masked (CommonMark's rule: a closing run of exactly the opening's length), so a `Check:`
   command never matches and a fragment is quoted from the original text.
2. `src/spec/ticket-check.ts`: `checkTicketText(path, text, change = "changed")` adds one `error <path>:<line>:
   <ruleMessage>` per refusal after the front matter's errors, with the folder's number from its name, only for a
   ticket in `planned/` or `active/` (the lanes whose `## Acceptance` R-063 checks) and only with `change` `changed`
   (Decision 5 (1) and (2)). `landTicketCheck` calls it for each ticket the branch adds, changes or moves
   (`changedFindings`), and `ticket commit` (`planCommit`) and the start of a planned ticket moved to `active/` by hand
   (`activeStart`), both in `src/spec/ticket-moves.ts`, unchanged, call it with the default. The start of a ticket in
   `planned/` (`startOperation`) calls no `checkTicketText`, as before R-155: its commit moves the folder as HEAD holds
   it and adds the `started` date. An unchanged ticket, a done or dropped one, and the reader of every ticket never meet
   the rules (Decision 1). The module comment and the JSDoc of `checkTicketText` say so (Decision 6).
3. `src/job/criteria.ts` (Decision 5 (1)): `copiedCriteria`, the spawn's check of the published ticket, passes
   `"unchanged"`, so an active ticket committed before R-155 that breaks a rule still starts its jobs; its front matter
   and its `## Acceptance` are checked as before (R-065 Decision 7 (b)). The module and function comments say so.
4. `src/spec/sections.ts`: the fence reading moves out of the private `headingsOf` into the exported `fencedLines`, and
   `headings` is exported; `sections` behaves as before (its tests pass unchanged). The rules use both, so one module
   reads fences (T-25 (1)).
5. `src/spec/acceptance.ts`: `quoted` is exported, since a second module now quotes fragments (T-25 (2)).
6. `templates/registers/specs.md` (Change 4, Decision 4): left the length paragraph (`:6`, with its "survey job"), the
   `FNNN ·` form of the Title, the counts of Scope and Out of scope, the status/date/author line, the tag/badge line,
   "by its number alone", "phases, or landed and remaining markers" and "branch names". Kept the judgment rules:
   two readers; Title in the owner's plain words; Outcome with its "two to four sentences" (Decision 3); Scope as a
   starting point, not an edit list; Out of scope only for likely mistakes; Notes; another ticket only when it gates
   or bounds this one, after a sentence that says what it is (Decision 2's judgment); prerequisites; implementation
   shape, diagrams, rationale; what the worker learns faster by editing; the other files of the folder. The Outcome,
   Scope and Out of scope bullets each end with a question, `Ask: …?`. The Acceptance line is unchanged (Deviation 6).
   The source comment adds `D-215`.
7. `node --test test/rewrite-references.ts` rewrote the three references that hold the register
   (`test/runtime/context-message/owner-facing-coordinator.md`, `keeper.md`, `keeper-continuation.md`); each diff is
   the register's text alone, read in `git diff`.
8. Docs (Deviation 3): `docs/jobs.md` → `### Ticket front matter` gains a **Body rules** item that names each rule ID,
   what it refuses and the skipped code, and, after Decisions 5 (3) and 6, where the rules run: a planned or active
   ticket that a branch adds, changes or moves, the text `ticket commit` commits, and a planned ticket moved to
   `active/` by hand that `ticket start` commits from where it is; not the start of a ticket in `planned/`, not a
   spawn's ticket, nor a done or dropped one. Its "Ticket check on land" item and `docs/commands.md`'s `ticket commit`
   sentence name the rules of the body.
9. Tests (Change 5): new `test/spec/ticket-rules.test.ts` (17 tests, through `checkTicketText`, so each assertion is
   the printed line): one valid ticket; one test per rule (two for `too-long`, four for `title`, three for
   `item-count`), each with the rule ID, line, fragment, problem and fix; the patterns inside a fenced block (backticks
   and tildes), inline code and a `Check:` command pass; a ticket in `done/` or `dropped/` that breaks five rules gets
   no refusal (Decision 5 (2); it replaces the draft's test that a done ticket's front matter dates are no labels,
   which the lane bound would pass for another reason). In `test/cli/ticket.test.ts`, with the shared snapshot: a
   branch's ticket with a status line and a bare number (`TICKET_CHECK_FAILED`, both lines exact); an unchanged old
   ticket on `main` that breaks four rules while the branch adds another, where only the added ticket's lines are
   printed (its fixture now lies in `active/`, so the lane bound of Decision 5 (2) does not pass it for another
   reason); and a branch that moves that active ticket to `done/` passes the check (Decision 5 (2)). In
   `test/cli/spawn.test.ts`: a spawn of a published active ticket with a status line, committed by hand, starts its job
   and records the ticket (Decision 5 (1)). The helper `newTypedTicket` also drops the template's `## Scope` and
   `## Out of scope` (Deviation 4). The header comment of `test/cli/ticket.test.ts` is reflowed (Decision 5 (3)).

## Proof

Review round 2 (Decision 6, text alone), the implementer's runs after the last edit of `src/`, `docs/` and this file
(D-161 (a): the scope's tests, `tsc`, `check.mjs`, Biome; not the gate):

- AC-1: `node --test --test-concurrency=4 --test-timeout=180000 test/spec/ticket-rules.test.ts test/cli/ticket.test.ts`
  → exit 0, tests 70, pass 70 (55 s).
- `node --test --test-concurrency=4 --test-timeout=180000 test/structure.test.ts test/references.test.ts` (the scans
  of `src/` and the references) → exit 0, tests 88, pass 88.
- `npx tsc --noEmit` → exit 0, no output.
- AC-4: `npx biome check --error-on-warnings .` → exit 0, "Checked 424 files … No fixes applied."; `npx biome check
  --error-on-warnings adrian-rebuild` → exit 0, "Checked 42 files … No fixes applied."; `node
  adrian-rebuild/tools/check.mjs` → exit 0, "… PL summaries: 638 files; ticket folders: 137; changes: 132 entries; 0
  errors".
- AC-3, the main session after this round: `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-155.gate` → exit 0 (product tests 2916, pass 2916; `adrian-rebuild/tools` 722/722).
  No new `fails-before.mjs` run: this round changes no test and no mechanism, so the run after round 1 stands.

Review round 1 (Decision 5), the implementer's runs after the last change of `src/`, `docs/` and of each test file
it names (D-161 (a): the scope's tests, `tsc`, `check.mjs`, Biome; not the gate):

- AC-1: `node --test --test-concurrency=4 --test-timeout=180000 test/spec/ticket-rules.test.ts test/cli/ticket.test.ts`
  → exit 0, tests 70, pass 70 (53 s).
- Decision 5's tests alone: `node --test --test-name-pattern="whose body breaks one of T-22's rules|moves an active
  ticket that breaks|unchanged ticket on main that breaks|whose body breaks the rules gets no refusal"
  test/spec/ticket-rules.test.ts test/cli/ticket.test.ts test/cli/spawn.test.ts` → exit 0, tests 4, pass 4.
- The other test files that run a module or a text the change touches, with `--test-concurrency=4
  --test-timeout=180000`:
  - `test/cli/spawn.test.ts`, `continue.test.ts`, `land.test.ts`, `land-refusals.test.ts`, `test/s6-keeper.test.ts`,
    `test/s1-spawn.test.ts` → exit 0, tests 196, pass 196 (193 s).
  - The other six files of `test/spec/`, `test/structure.test.ts`, `test/references.test.ts`,
    `test/registry.test.ts`, `test/templates.test.ts`, `test/u1-ticket-diagnostics.test.ts`,
    `test/project/lanes.test.ts`, `test/cli/show.test.ts`, `test/job/finalize.test.ts`, `creation.test.ts`,
    `spawning.test.ts`, `continuation.test.ts` → exit 0, tests 293, pass 293 (23 s); `test/structure.test.ts` and
    `test/references.test.ts` again after the last edit of a test comment → exit 0, tests 88, pass 88.
- `npx tsc --noEmit` → exit 0, no output.
- AC-4: `npx biome check --error-on-warnings .` → exit 0, "Checked 424 files … No fixes applied." (the first run
  flagged the format of the two edited test files; `npx biome format --write` on those two files fixed it);
  `npx biome check --error-on-warnings adrian-rebuild` → exit 0, "Checked 42 files … No fixes applied."; `node
  adrian-rebuild/tools/check.mjs` → exit 0, "… PL summaries: 638 files; ticket folders: 137; changes: 132 entries; 0
  errors" (with this file in place).

The draft's runs before round 1, on files whose code round 1 did not change:

- `node --test test/rewrite-references.ts` → exit 0, tests 99, pass 99.
- `node --test adrian-rebuild/tools/test-context-size.mjs` → exit 0, tests 6, pass 6: `context-size.mjs` on a scratch
  commit of the working tree reports each role's context message at the size of its rewritten reference.
- `test/runtime/context-message.test.ts`, `test/hook/communication.test.ts` → exit 0 (in the draft's 397-test run).
- AC-3 (the gate), the main session's run on the draft (D-161 (a)): `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-155.gate` → exit 0 (product tests 2914, pass 2914; `adrian-rebuild/tools` 722/722);
  its `fails-before.mjs` run → exit 0, 69 tests, 13 fail. After round 1 (Decision 5): the gate → exit 0 (product
  tests 2916, pass 2916; `adrian-rebuild/tools` 722/722), `fails-before.mjs` → exit 0 (`## Fails before`), and
  `node adrian-rebuild/tools/check.mjs` → exit 0.

### Tokens of the specs register (Change 4)

Before: `node adrian-rebuild/tools/context-size.mjs HEAD --out node_modules/.rebuild-review/R-155.context-size-before.md`
at `431f11a1` → "wrote …: 413 files". After: the tool reads a commit, and this run makes none, so the sizes are those
of the rewritten reference files, which `test/runtime/context-message.test.ts` holds equal to each context message and
`test-context-size.mjs` holds equal to the tool's report on a commit of this tree (both green above); a part is cut at
`\n\n## ` as `role-context.mjs` → `sections` cuts it. ≈tokens = bytes / 4, rounded, as the tool counts. Round 1
changed no template.

| What | Before | After | Change |
|---|---|---|---|
| `templates/registers/specs.md`, the file | 3274 B ≈819 | 2929 B ≈732 | −345 B |
| Specs register part, coordinator's message | 3256 B ≈814 | 2904 B ≈726 | −352 B ≈−88 |
| Specs register part, keeper's message | 3356 B ≈839 | 3004 B ≈751 | −352 B ≈−88 |
| Coordinator's context message | 32889 B ≈8222 | 32537 B ≈8134 | −352 B ≈−88 |
| Keeper's context message | 10098 B ≈2525 | 9746 B ≈2437 | −352 B ≈−88 |
| Keeper's continuation | 10212 B ≈2553 | 9860 B ≈2465 | −352 B ≈−88 |

The part is 7 bytes more than the file's change because the source comment, which the message strips, gained
`, D-215`. T-09's budget tests pass (coordinator and keeper both lower).

## Fails before

The draft: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-155.fails` → exit 0:
"fails-before: test/cli/ticket.test.ts, test/spec/ticket-rules.test.ts fail at HEAD (exit 1)"; tests 69, pass 56,
fail 13. The 13 failures are this ticket's new tests: the 11 unit tests of a refusal (each `actual: []`, as the check
at `HEAD` prints no rule line), and both new `TICKET_CHECK_FAILED` CLI tests (`actual` exit 0 with `{ class: 'ok' }`
and no `error` line). The six unit tests of a passing ticket pass at `HEAD`, as they must, and so do the five tests
whose helper `newTypedTicket` changed.

The draft implementer's run before any change of `src/`, at `431f11a1`: `node --test test/spec/ticket-rules.test.ts`
→ exit 1, tests 17, pass 5, fail 12; the twelfth was the false-hit test, which failed on the active ticket's
`no touches` warning, not on a rule, and was changed to compare the errors and the Acceptance lines only (it then
passed at `HEAD`, as a test of a passing ticket must). For example:

```text
✖ ticket.status-line: a line that starts with a Status: or State: label, bold or not, is refused at its line with its fragment and fix
  + []
  - [
  -   `error spec/features/active/F001-demo/ticket.md:7: ticket.status-line: "Status: active"; a status line in the body; fix: remove the line; the ticket's folder and the board hold its state`,
```

`node --test --test-name-pattern="status line and a bare ticket number|unchanged ticket on main that breaks"
test/cli/ticket.test.ts` → exit 1, tests 2, fail 2: `actual: [ 0, { class: 'ok', code: null, next: null }, [], … ]`
and `actual: [ 0, 0, true, false, … ]`.

### Round 1 (Decision 5)

Decision 5's three tests narrow where the rules run, so each fails on the draft and passes at `HEAD`, which has no
rules at all. They were run on the draft in the working tree, before the change of `src/`, and failed for the
expected reason:

- `node --test --test-name-pattern="whose body breaks the rules gets no refusal" test/spec/ticket-rules.test.ts` →
  exit 1, tests 1, fail 1: `actual` held five lines per lane, e.g. `error
  spec/features/done/2026-10/F001-demo/ticket.md:8: ticket.status-line: "Status: done"; a status line in the body; …`
  and the same for `spec/features/dropped/2026-10/F001-demo/ticket.md`; expected `[[], []]`.
- `node --test --test-name-pattern="moves an active ticket that breaks|unchanged ticket on main that breaks"
  test/cli/ticket.test.ts` → exit 1, tests 2, pass 1, fail 1: the move to `done/` got `actual: [ 1, 'fix the tickets
  listed above' ]` after `error spec/features/done/2026-12/F004-old/ticket.md:9: ticket.status-line: "Status:
  active"; …` and three more rule lines; the unchanged-ticket test, a guard of Decision 1 with its fixture moved to
  `active/`, passed, as it does after the change.
- `node --test --test-name-pattern="whose body breaks one of T-22's rules" test/cli/spawn.test.ts` → exit 1, tests 1,
  fail 1:

```text
Error: spawn failed (1): ticket spec/features/active/F002-typed/ticket.md in the published copy of main at <the fixture's commit> fails the ticket check, so no job of it starts; fix the lines below with limen ticket commit F002, then run this command again once the owner channel has published the fix:
error spec/features/active/F002-typed/ticket.md:7: ticket.status-line: "Status: active"; a status line in the body; fix: remove the line; the ticket's folder and the board hold its state
{"class":"refused","code":"TICKET_CHECK_FAILED","next":null}
```

At `HEAD`, by construction: the three round-1 tests pass, and `test/cli/spawn.test.ts` joins the files that
`fails-before.mjs` runs; `test/cli/ticket.test.ts` holds one test more (54) and `test/spec/ticket-rules.test.ts` the
same 17 (one replaced by a test that passes at `HEAD`, as the replaced one did), so the 13 failures stay. This round
did not run `fails-before.mjs` (its run here was refused by the session's permissions); AC-2 is the main session's run.

The main session's run after round 1 (AC-2), `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-155.fails` → exit 0: "test/cli/spawn.test.ts, test/cli/ticket.test.ts,
test/spec/ticket-rules.test.ts fail at HEAD (exit 1)"; tests 139, pass 126, fail 13, the same 13 refusal tests as
before; the three round-1 tests pass at `HEAD`, as above, and their failure against the draft is the evidence of this
round.

### Round 2 (Decision 6)

No test: Decision 6 changes text alone (three comments in two files of `src/`, `docs/jobs.md`, this file), with no
change of behaviour and no test change, so there is no failing test of this round, and the 13 failures above stay as
they are.

## Deviations from the ticket

1. Where the rules run. Change 1 says "called by `landTicketCheck` for the changed tickets alone". They run in
   `checkTicketText`, which `landTicketCheck` calls for the changed tickets alone, and which R-065 Decision 7 (b) made
   the one check that `ticket commit`, the start of a hand-moved ticket and a spawn run too. After review round 1
   (Decision 5 (1)) the spawn passes `"unchanged"`, so the rules no longer run on a published ticket nobody changed.
   They run in land and `ticket check` (the changed tickets), in `ticket commit` (the text it commits) and in `ticket
   start` only for a planned ticket moved to `active/` by hand (`activeStart`, whose commit takes the folder's files as
   the checkout holds them, as `ticket commit` would). The start of a ticket in `planned/` (`startOperation`) runs no
   `checkTicketText`, so it moves a ticket that breaks the rules without them; the code stays and the text follows it
   (Decision 6). Those two commands beyond `landTicketCheck` are the deviation that is left, which Decision 5 (1)
   keeps. The board and the views (`readTickets`/`parseTicket`) never run the rules (Decision 1).
2. Lanes. Decision 2 names no lane; after review round 1 (Decision 5 (2)) the rules check only a ticket in `planned/`
   or `active/`, the lanes whose `## Acceptance` R-063 checks, so closing or dropping a ticket written before R-155,
   or editing a closed one, is not refused for its form. No deviation is left here.
3. Docs: `docs/jobs.md` and `docs/commands.md` describe the new codes, since they list the check's diagnostics;
   `## Change` does not name them.
4. `test/cli/ticket.test.ts` → `newTypedTicket` (four `ticket commit` tests and the coverage test): the template's
   `## Scope` and `## Out of scope` hold one placeholder item each, which `ticket.item-count` refuses, so the helper
   that stands for the coordinator's edit drops both sections as well as typing `## Acceptance`.
5. Tokens "after": from the rewritten references, not from `context-size.mjs <ref>`, which needs a commit
   (`### Tokens of the specs register`). The main session can run `node adrian-rebuild/tools/context-size.mjs <the
   R-155 commit>` to see the same numbers.
6. The register's Acceptance line stays as R-063 Decision 9 wrote it: the grammar is R-063's (`## Out of scope`), not
   one of T-22's rules.
7. Narrow forms (the ticket's Risk): a label inside a list item (`- Status: …`) and a `Phase <n>` inside a list item
   are not refused; the unit tests pin `- Status: …` as passing.

## Open points

1. `ticket new`'s template (`templates/spec/features/_template/ticket.md`) now fails `ticket.item-count` until its
   Scope and Out of scope are written or removed, as it already fails `ticket.acceptance-untyped` until its criteria
   are written; whether the template should show three and two placeholder bullets is outside this ticket.
2. A package path written in prose, such as `limen/templates/manual.md`, is refused as a branch name; the fix says
   to put a path in inline code.
3. The bounds (500 words, 3–6, 2–4) are constants of `src/spec/ticket-rules.ts`; R-160's registry of limits gathers
   them (D-217, as `## Tickets` notes for R-160).
4. The register's three questions start with "Ask:", the shortest literal form of Decision 4's "reviewer question";
   the reader is whoever writes or reviews the ticket.
5. `review.md` round 3, note 3: the header comments of `src/spec/ticket-check.ts:6-10` and `src/spec/ticket-rules.ts:7-11`
   list the commands that run the rules and those that do not, more than T-30 (1)'s one or two sentences of reason.
6. `ticket.md` → Decision 5, for Adrian to confirm: T-22's body rules stay off the spawn's check, against the letter of
   T-22's "at spawn (A-031 (1))".

## Unmeasured

- The register's size in a real project's context: `unmeasured`, M-01 (`context-size.mjs --project` on the seat).
- The budget each role's message gets at the end of the rebuild: `unmeasured`, M-13 (R-086); the budget tests pass
  with the lower sizes.
- How often the coordinator's tickets in the projects hit the rules, and the owner touchpoints that follow:
  `unmeasured`, M-08.
