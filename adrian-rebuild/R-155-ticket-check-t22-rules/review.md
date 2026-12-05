<!-- PL: Recenzja R-155 (`limen ticket check` odmawia tego, czego zabraniają reguły T-22). Runda 1 (5.12, noc): PASS
z siedmioma uwagami. Trzy idą do poprawki kodu (Decyzja 5): spawn nie uruchamia reguł na niezmienionym aktywnym
tickecie, reguły obejmują tylko `planned/` i `active/`, a `docs/jobs.md` i komentarz testu idą za tym. Reszta bez
zmian z powodami. Runda 2: PASS; tekst o `ticket start` poprawiony w ostatniej rundzie (Decyzja 6), a Decyzja 5 (1)
(reguły nie przy spawnie, wbrew literze T-22) czeka na potwierdzenie Adriana. Runda 3: PASS; recenzja zamknięta. -->

# R-155 review

## Round 1 (2026-12-05, night run)

- Before: the implementer's `DONE`; `review-guard.mjs compare --git` → "within its limits"; the gate → exit 0 (product
  2914/2914, tools 722/722); `fails-before.mjs` → exit 0 (69 tests, 13 fail at `HEAD`, each a new refusal test);
  `check.mjs` → exit 0; `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1 to AC-5 met; no blocking finding, seven notes. T-29: each unit test checks one
  rule; T-30: mostly, the header of `ticket-rules.ts` lists the rules; T-25: the fence reading lives once; T-09: the
  register's checked lines leave; T-14: the new questions are literal; T-40: no owner step.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `docs/jobs.md:39` says a ticket nobody changes is not checked, which spawn contradicts | fix: `ticket.md` → Decision 5 3, after 5 1 makes the sentence true |
| 2 | note · proven: the rules apply in every lane, so closing, dropping or editing a ticket written before R-155 is refused for its form | fix: Decision 5 2 (`planned/` and `active/` only, as R-063's Acceptance check; Decision 1) |
| 3 | note · proven: the rules run at spawn (Deviation 1), past Change 1's "changed tickets alone"; an active ticket committed before R-155 refuses its next spawn | fix: Decision 5 1. Change 1, Decision 1, Out of scope and `## Migration` ("None on disk") all rest on the changed tickets alone; at spawn the rules would refuse production tickets with no migration |
| 4 | note · observed: the `ticket new` template fails `ticket.item-count` (one placeholder item in Scope and in Out of scope), and no test runs new, fill, commit | no change: the template's placeholders are written over before `ticket commit` or `ticket start`, whose refusal names the bound; the template's shape is a taste choice outside this ticket; `outcome.md` → Open point 1 |
| 5 | note · observed: the register keeps its Acceptance line, which R-063's code checks | no change: AC-5 is about T-22's rules; the line holds the grammar a coordinator writes (Out of scope: R-063) |
| 6 | note · observed: the "after" token count comes from the rewritten references, not from `context-size.mjs` on a commit | no change: `test-context-size.mjs` holds the references equal to the tool's report on a commit of this tree, and `test/runtime/context-message.test.ts` holds them equal to each message |
| 7 | note · observed: the header comment of `test/cli/ticket.test.ts` breaks a line early | fix: Decision 5 3 |

## Round 2 (2026-12-05, night run)

- Before: a fresh implementer's `DONE` on Decision 5; `review-guard.mjs compare --git` → "within its limits"; the
  gate → exit 0 (product 2916/2916, tools 722/722); `fails-before.mjs` → exit 0 (139 tests, the same 13 fail at
  `HEAD`; the three round-1 tests pass there by construction and failed against the draft); `check.mjs` → exit 0;
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1 to AC-5 met; no blocking finding, two notes. T-29: each round-2 test fails
  against the draft for one reason; T-30: mostly, the `ticket start` comment is inexact.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `docs/jobs.md:39`, the JSDoc of `checkTicketText`, the header of `src/spec/ticket-rules.ts` and `outcome.md` say `limen ticket start` runs the rules, while the ordinary start runs no `checkTicketText` | fix: `ticket.md` → Decision 6 (the text follows the code). Two of the four places are comments in `src/`, so a round (D-053 (2)), the last |
| 2 | note · observed: Decision 5 1 keeps T-22's body rules off the spawn, while T-22's Rule says "at spawn (A-031 (1))" | no change tonight: recorded in Decision 5 for Adrian to confirm in the morning, with what overturning it takes |

## Round 3 (2026-12-05, night run)

- Before: a fresh implementer's `DONE` on Decision 6 (text only); `review-guard.mjs compare --git` → "within its
  limits"; the gate → exit 0 (product 2916/2916, tools 722/722); no new `fails-before.mjs` (no test or mechanism
  changed); `check.mjs` → exit 0; `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1 to AC-5 met; no blocking finding, three notes. The review is closed.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: Decision 6's text now matches the code at every call of `checkTicketText` | no change: a confirmation |
| 2 | note · proven: one prose line of `outcome.md` is 125 characters wide | fixed by the main session in `outcome.md` (D-053 (2)) |
| 3 | note · observed: the header comments of `src/spec/ticket-check.ts:6-10` and `src/spec/ticket-rules.ts:7-11` list the commands that run the rules, more than T-30 (1)'s one or two sentences | no change: the rounds of fixes are spent (D-092); `outcome.md` → Open points |
