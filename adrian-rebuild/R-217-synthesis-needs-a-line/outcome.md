<!-- PL: Wynik R-217 (zamknięty 12.12: bramka sesji głównej zielona w drugim przebiegu, recenzja PASS w rundzie 1): wynik syntezy grupy albo sędziego
badań, który nie ma żadnej linii `<ID>: resolved: <evidence>` ani `<ID>: open: <A> / <B>`, nie jest już syntezą z zerem
otwartych rozbieżności; parser zwraca „brak syntezy” z własnym powodem i `line: null`, a pierwsza linia łamiąca regułę
nadal wygrywa. Rekord pytania przyjmuje trzecią postać licznika `{ open: null, line: null }` (stare postacie czytają się
jak dotąd), nagłówek zapisanej oceny mówi `- Synthesis: none, no divergence line`, a budzenie grupy i budzenie badań
mówią „is no synthesis, since it holds no divergence line”. Testy zakresu, tsc, Biome i check.mjs zielone. -->

# R-217 outcome

## What was done

1. **The parser** (`src/job/synthesis.ts`): a text that breaks no rule and holds no line in either form is no
   synthesis, with the reason `the result holds no line "<ID>: resolved: <evidence>" or "<ID>: open: <A> / <B>"`
   (`NO_LINE`, built from `FORMS`). The no-synthesis form of `Synthesis` carries `line: number | null`, null for this
   reason. `firstBreak` still runs first, so a line that breaks a rule gives its own reason and line, as before. The
   module's header comment states the rule with A-113 and D-262 (1) as its source.
2. **The record** (`src/research/requests.ts`): `JudgmentCount` gains `{ open: null, line: null }`, read by the new
   validator `noLineOf` beside `countOf` and `brokenOf`; the record's reader takes
   `either(countOf, either(noLineOf, brokenOf))`. `brokenOf` comes last, so a bad `line` value still gets its message
   ("an integer of at least 1"). A record of either older form reads as before.
3. **The filed judgment** (`src/job/filing.ts`): the count is `{ open: null, line: synthesis.line }` for any no
   synthesis, and the header field comes from the new `countField`: `- Open divergences: <n>`,
   `- Synthesis: none, line <n> breaks its form`, or `- Synthesis: none, no divergence line`.
4. **The wakes** (`src/project/project-wake.ts`): one local function, `noSynthesis(line)`, gives the phrase for both
   wakes: `is no synthesis, since it holds no divergence line` for null, else the line form, which is unchanged. The
   group's wake then reads `… its final result <path> is no synthesis, since it holds no divergence line.`, and the
   research wake `… which is no synthesis, since it holds no divergence line.`
5. **Docs**: `docs/groups.md` (the group wake's header list) and `docs/commands.md` (the filed header's field and the
   `done` wake) name the new form beside the line form.
6. **Comments** brought up to date: the headers of `src/job/synthesis.ts`, `src/job/filing.ts` and
   `src/project/project-wake.ts`, and the doc comments of `Synthesis`, `parseSynthesis`, `JudgmentCount`,
   `researchText`, `groupHeader`, `finalResultState`, `researchHeader` and `doneHeader`. Two comments in
   `test/project/project-wake.test.ts` (the R-206 Decision 6 and Decision 10 tests) said Limen's placeholder "reads as a
   synthesis with no open divergence", which is false now. They now say that the reader of a synthesis would take the
   placeholder for a team's result.

### Tests

- `test/job/synthesis.test.ts`: the test at lines 37-43 at `c9429335` now pins the opposite. "A-113: a result of free
  text alone is no synthesis, its reason naming both forms, with no line" checks `reason`, `line: null` and
  `open: null`. A new test, "a result of one resolved line among free text is a synthesis with no open divergence",
  checks the resolved case.
- `test/job/filing.test.ts`: "A-113: a judgment with no divergence line is filed as no synthesis with no divergence
  line, and no count" checks the header field and the count `{ open: null, line: null }`.
- `test/project/project-wake.test.ts`: "A-113: the group wake's header of a final result with no divergence line says
  it is no synthesis and still names the group's land", and "A-113: the research wake's header of a done question
  whose judgment holds no divergence line says it is no synthesis".
- `test/research/requests.test.ts`: "A-113: a done record's judgment reads as a count, as the line that breaks its
  form, or as no divergence line" reads `{ open: 0, line: null }`, `{ open: null, line: 3 }` and
  `{ open: null, line: null }`.

### Fixtures whose result held no divergence line only because the fixture never needed one (Change 6)

- `test/s8-groups.test.ts`, "two concurrent activations by the lead start one roster in one cabinet, with a final
  round, and the lead hears the group once, by its wake": **asserts the new header** (`… is no synthesis, since it
  holds no divergence line.`). The test is about the lead hearing the group once by its wake, not about a count. The
  final result is the fake engine's shared reply (`FINAL` of `test/plant.ts`), which many other tests use, so changing
  that fixture would reach far beyond this test. The comment above the assertion says why the header reads so.
- `test/job/synthesis.test.ts`, "the divergence words without a colon on each side are free text": **gives its
  fixture one `resolved` line** (`y: resolved: npm test passes`). The test is about lines that are neither divergences
  nor breaks, so with the line the result stays a synthesis with 0 open, and the test depends on no rule but the
  free-text one (T-29 (3)). It now checks that the IDs of the divergences are `["y"]`.
- Every other fixture I checked already holds a divergence line, or writes a record's count directly in a form that
  still reads: `test/research/sources.test.ts` (`sound`), `test/runtime/research-step.test.ts` (run 3's
  `D1: open: …`), `test/cli/research.test.ts`, `test/seat/alerts.test.ts` and the research-wake tests
  (`{ open: 0, line: null }`). The group placeholders of R-206 Decisions 6 and 10 are never parsed.

## Proof

Run from the repository root on the working tree. Per D-161 (a), the main session runs the full gate: its first run,
`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-217.gate`, passed every test (4162/4162, tools
869/869) and exited 1 only for D-105's new ignored file `adrian-rebuild/.night/sheets/Q-173.md`, which the main
session copied there during the run; its second run, with the tree untouched, exited 0 (4162/4162, tools 869/869).
Review: PASS in round 1 (`review.md`).

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/job/synthesis.test.ts test/job/filing.test.ts test/project/project-wake.test.ts test/research/requests.test.ts test/s8-groups.test.ts` (AC-1) | 0 | 110 tests, 110 pass |
| `npx tsc --noEmit` (AC-2) | 0 | no output |
| `npx biome check --error-on-warnings src test` (AC-3) | 0 | 428 files, no fixes |
| `git grep -n "holds no divergence line" -- src/project/project-wake.ts docs/groups.md docs/commands.md` (AC-4) | 0 | one line in each of the three files |
| `node --test --test-concurrency=4 --test-timeout=180000` on the other tests that read the changed modules or scan the tree: `research/sources`, `runtime/research-step`, `job/group-rounds`, `hook/wake`, `cli/group`, `cli/research`, `seat/alerts`, `cli/status`, `structure`, `references`, `boundary` | 0 | 496 tests, 496 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

AC-5 (judgment): `parseSynthesis` has two readers, the group wake's `finalResultState` and the filing's
`researchText`. Both take every `reason !== null` result as no synthesis, and neither turns it into a count.
`unsettled` (`src/research/sources.ts`) takes only the `reason: null` form, by its type. A record written before the
change holds `{ open: n, line: null }` or `{ open: null, line: n }`, and the new requests test reads both unchanged.

## Failing before the change

The tests above were written first and run before any change to `src/` or `docs/`:

```
node --test test/job/synthesis.test.ts test/job/filing.test.ts test/project/project-wake.test.ts test/research/requests.test.ts test/s8-groups.test.ts
exit 1 · tests 110 · pass 104 · fail 6
```

- `A-113: a result of free text alone is no synthesis, its reason naming both forms, with no line`: actual
  `{ divergences: [], reason: null, open: 0 }`, expected the new reason with `line: null, open: null`.
- `A-113: a judgment with no divergence line is filed as no synthesis with no divergence line, and no count`: actual
  `{ open: 0, line: null }` and `- Open divergences: 0`, expected `{ open: null, line: null }` and
  `- Synthesis: none, no divergence line`.
- `A-113: the group wake's header of a final result with no divergence line says it is no synthesis and still names
  the group's land`: actual `… holds 0 open divergences.`
- `A-113: the research wake's header of a done question whose judgment holds no divergence line says it is no
  synthesis`: actual `undefined`, because the record's validator refused the new count.
- `A-113: a done record's judgment reads as a count, as the line that breaks its form, or as no divergence line`:
  `BAD_DATA`, `…/2026-12-12-c.json: judgment.line: expected an integer of at least 1, got null`.
- `two concurrent activations by the lead start one roster in one cabinet, with a final round, and the lead hears the
  group once, by its wake` (`test/s8-groups.test.ts`): actual `… holds 0 open divergences.`

The new test "a result of one resolved line among free text is a synthesis with no open divergence" and the rewritten
"the divergence words without a colon on each side are free text" pass both before and after the change. They pin
behaviour that holds on both sides of it.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-217.fails`
(2026-12-12) → exit 0: the five changed test files at `HEAD` `6d2f5e78` (`test/job/synthesis.test.ts`,
`test/job/filing.test.ts`, `test/project/project-wake.test.ts`, `test/research/requests.test.ts`,
`test/s8-groups.test.ts`) → 110 tests, 104 pass, 6 fail, the six named under "Failing before the change": the five
`A-113:` tests and the group test "two concurrent activations by the lead start one roster in one cabinet, with a
final round, and the lead hears the group once, by its wake".

## Deviations from the ticket

None in scope. Out of scope and not touched: the prompt texts (R-077, R-078), the synthesis rule's file, and
`limen group land`.

## Unmeasured

None. Every change in this ticket is covered by a test here. Whether a real group's or judge's result holds the lines
depends on R-077's and R-078's texts, and the ticket's row lists seat steps 8.1 and 8.2 for that.
