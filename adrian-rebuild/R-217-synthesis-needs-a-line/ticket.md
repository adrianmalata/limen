<!-- PL: Ticket R-217 (etap 8, naprawa A-113 według D-262 (1)): wynik syntezy grupy albo sędziego badań, który nie ma
żadnej linii `<ID>: resolved: <evidence>` ani `<ID>: open: <A> / <B>`, przestaje się liczyć jako synteza z zerem
otwartych rozbieżności; parser zwraca „brak syntezy” z własnym powodem, a budzenie grupy, nagłówek zapisanej oceny i
budzenie badań mówią, że wynik nie ma linii rozbieżności. Rekord pytania przyjmuje trzecią postać licznika (bez
liczby i bez numeru linii), a stare rekordy czytają się jak dotąd. Stan: napisany 12.12 przy `c9429335` + zmiany
planu tej sesji, przed implementacją. -->

# R-217 A synthesis result with no divergence line is no synthesis
Vision: V-1

## Problem

- A-113 (`audit.md`, critical), its Direction: "a result that holds no divergence line is no synthesis, with its own
  reason, as a reviewer's reply with no verdict line is no verdict (`src/job/verdict.ts`): the writer states what the
  result settles in at least one line of T-35 (3)'s forms, and the wake and the filed header name a result with none as
  no synthesis (R-217, D-262 (1))". Decision: fix — R-217 (D-262).
- D-262 (1): "A result that holds no line `<ID>: resolved: <evidence>` or `<ID>: open: <A> / <B>` is no synthesis, with
  its own reason, which the group's wake and the filed judgment's header and wake name". Rejected there: a third line
  form for a result with nothing to settle, and the prompts alone.
- T-35 (3) (`taste.md`): "What evidence does not settle is an explicit divergence with the evidence of both sides, in a
  format code parses: "<ID>: resolved: <evidence>" or "<ID>: open: <A> / <B>""; its dated addition of 2026-12-12: "a
  result holds at least one line of (3)'s two forms, and one with none is no synthesis (A-113)".
- Today, at `c9429335`: `parseSynthesis` (`src/job/synthesis.ts`, lines 49-57) returns `{ reason: null, open: 0 }` for a
  text with no divergence line, and `test/job/synthesis.test.ts` (lines 37-43) pins it ("a result with no divergence
  line is a synthesis with no open divergence"). Its readers:
  - the group's wake, `finalResultState` (`src/project/project-wake.ts`, lines 503-507): "is no synthesis, since its
    line ${synthesis.line} breaks the form" or "holds N open divergences";
  - the filed judgment, `src/job/filing.ts` lines 552-561: the header field `- Synthesis: none, line <n> breaks its
    form` or `- Open divergences: <n>`, and the record's count `JudgmentCount` (`src/research/requests.ts` lines
    151-153, validators `countOf` and `brokenOf`, lines 439-455: `{ open: number, line: null }` or
    `{ open: null, line: integer ≥ 1 }`);
  - the research wake, `doneHeader` (`src/project/project-wake.ts` lines 563-569): "which is no synthesis, since its
    line <n> breaks the form" or "which holds <n> open divergences, counting each one resolved with a guessed
    citation".
- The module's own header already states the intent: "A result that breaks a rule is no synthesis, so a drift from the
  form is loud and never a count of zero open divergences (R-199 Decision 3)" (`src/job/synthesis.ts` lines 3-5).

## Change

1. `src/job/synthesis.ts`: a text with no divergence line, and no line that breaks a rule, is no synthesis. Its reason,
   in Limen's words: `the result holds no line "<ID>: resolved: <evidence>" or "<ID>: open: <A> / <B>"` (built from
   `FORMS`). The no-synthesis form of `Synthesis` carries `line: number | null`: the number of the line that breaks a
   rule, or `null` when the reason is that no line is in the form. A first break in the text still wins over this
   reason. The module's header comment says the new rule with its source (A-113, D-262 (1)).
2. `src/research/requests.ts`: `JudgmentCount` gains the form `{ open: null, line: null }` (a judgment that holds no
   divergence line), with its validator beside `countOf` and `brokenOf`; a record of either older form reads as before.
3. `src/job/filing.ts`: the filed judgment's header field for that form is `- Synthesis: none, no divergence line`, and
   the record's count is `{ open: null, line: null }`.
4. `src/project/project-wake.ts`: the group's wake says `… its final result <path> is no synthesis, since it holds no
   divergence line.`, and the research wake `… which is no synthesis, since it holds no divergence line.`; the forms
   with a line number stay.
5. `docs/groups.md` (the wake's header list, line 41 at `c9429335`) and `docs/commands.md` (the filed header, line 456,
   and the `done` wake, line 462) name the new form beside the line form.
6. Tests, each failing before the change where it pins the new behaviour: `test/job/synthesis.test.ts` (the test of
   lines 37-43 turns into its opposite: a text with only free text is no synthesis with the new reason and `line:
   null`; a text with one `resolved` line and free text is a synthesis with 0 open); `test/job/filing.test.ts` (a
   judgment with no divergence line is filed with `- Synthesis: none, no divergence line` and the count `{ open: null,
   line: null }`); `test/project/project-wake.test.ts` (both wakes' new sentence); `test/research/requests.test.ts` (the
   new count form reads, and the two older forms still read). A test whose fixture result holds no divergence line only
   because the fixture never needed one (such as the fake engine's final reply of `test/s8-groups.test.ts`, lines
   152-170) either asserts the new no-synthesis header or gives its fixture one `resolved` line, whichever the test is
   about; the implementer names each such choice in `outcome.md`.

## Out of scope

- The prompt texts that teach the forms (R-077, R-078) and the synthesis rule's file (D-262 (3), R-078).
- `limen group land`, which does not read the synthesis (`src/job/group-land.ts`), and any other count or form.

## Acceptance

- AC-1: `node --test test/job/synthesis.test.ts test/job/filing.test.ts test/project/project-wake.test.ts test/research/requests.test.ts test/s8-groups.test.ts` → exit 0.
- AC-2: `npx tsc --noEmit` → exit 0.
- AC-3: `npx biome check --error-on-warnings src test` → exit 0.
- AC-4: `git grep -n "holds no divergence line" -- src/project/project-wake.ts docs/groups.md docs/commands.md` → exit 0.
- AC-5 (judgment): no reader of `parseSynthesis` takes a result with no divergence line for a count, and a record
  written before the change reads as before.

## Migration

None: the record's count gains a form that only the new code writes, and the two older forms read as before (AC-1,
`test/research/requests.test.ts`). The research module is off on the seat (G1.11), so no record holds a judgment yet.

## Risk

- A writer whose sources agree on everything must still write one `resolved` line; R-078's and R-077's texts teach it
  (D-262 (1)), and until they land the prompts ask for prose, so a group's or a judge's result reads as no synthesis,
  loud, while both modules are off by default.
- A record with the new form read by an older Limen fails its validator: a rollback with a judgment of that form on
  disk needs the record's count set back by hand (none exists while research is off).

## Rollback

`git revert $(git log --format=%H --grep='^R-217:' adrian-rebuild)`.

## Decisions
