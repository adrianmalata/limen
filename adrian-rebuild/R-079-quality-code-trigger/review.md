<!-- PL: Recenzja R-079 (przebieg jakości wyzwalany kodem: limit `qualityLandings`, okno od ostatniego pliku
`spec/quality/`, krok sweepa, budzik `quality`, `limen spawn quality` z zadaniem budowanym przez kod). Runda 1 (noc
9/10.12): PASS, pięć uwag; uwagi 1–3 i uwaga do T-30 poprawione jako F1–F4 (`ticket.md` → Decisions 9–12). Runda 2:
FAIL, jedno blokujące (tekst sfałszowanego tematu zamknięcia w zadaniu) poprawione jako F5, z F6–F7 (Decisions 13–15).
Runda 3: PASS, trzy uwagi bez blokujących, w Open points. Stan: recenzja zamknięta w rundzie 3. -->

# Review of R-079

## Round 1 (2026-12-09, night run)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the gate → exit 0 (3689/3689, tools
  800/800); `fails-before.mjs` → exit 0 (329 tests, 19 fail at HEAD), put into `outcome.md` → Fails before;
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-12 met (AC-8 and AC-9 from the Proof
  table, the reviewer's own runs refused by the permission list; the main session's gate runs both); five notes, none
  blocking; T-18, T-29, T-30, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the quality header and spawn's task embed the findings file's path, a name a job chose, which can carry a sentence to the coordinator; the other headers keep job-chosen text out | fix (F1, Decisions 9): A-008's Decision and R-051's rule of a computed header; the path is shown only in the form the quality role writes (`spec/quality/YYYY-MM.md`, `-N`), any other as `the findings file of commit <sha12>` |
| 2 | note · observed: `newestAddition`'s comment says git quotes only a control character; under the default `core.quotePath` a byte outside ASCII is quoted too | fix (F2, Decisions 10): the comment |
| 3 | note · observed: the quality header can throw `LIMITS_UNREADABLE` or `GIT_FAILED`; the hook rethrows all but BAD_DATA and the tick's `catch` swallows it, so the status update and damage notices are skipped on every tick while the cause lasts | fix (F3, Decisions 11): undefined for those two codes, as the check and escalation headers do for an input that does not read; the `gone` reason names it. Hold's git calls carry the same risk at HEAD, outside this ticket |
| 4 | note · observed: the registry entry's `source` is `A-071` and `enforcedAt` is `dueWindow`, not as Change 1 says | accepted: forced by `test/limit-registry.test.ts` (a `T-NN` or `A-NNN` source) and the import cycle; `outcome.md` → Deviations 1 and 2 |
| 5 | note · observed: files outside Change's list changed (`src/old-names.ts`, `src/project/git.ts`, five test files) | accepted: each is a direct consequence of the change, `outcome.md` → Deviation 3; `git.ts` is the one git module (T-25 (1)) |
| T-30 | the comment of `dueWindow` cites D-181 (3) for "no copy, no module on", which is about exit 4 | fix (F4, Decisions 12): the comment names the checks step's same skip |

## Round 2 (2026-12-09, night run)

- Before: a fresh `rebuild-implementer` made F1–F4 (`ticket.md` → Decisions 9–12) with the tests of F1 and F3 seen
  failing on the round-1 tree; `compare --git` → "within its limits"; the gate → exit 0 (3693/3693, tools 800/800);
  `fails-before.mjs` → exit 0 (333 tests, 23 fail at HEAD), put into `outcome.md` → Fails before;
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`) with the same three paths; `compare` → "unchanged"; `review-verdict.mjs`
  → "consistent". Verdict **FAIL**: AC-1–AC-12 met; one blocking finding, three notes; T-07, T-10, T-18, T-25, T-28,
  T-29, T-30, T-38, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: spawn's built task copies into `Tickets:` the codes of any main commit whose subject reads as a close; a job's branch commit with a forged close subject reaches main by land, so a job's text reaches the quality job's task | fix (F5, Decisions 13): a landing counts only when every code is a `TICKET_NUMBER`; any other close-like commit is neither counted nor named |
| 2 | note · observed: forged closes also add to the count and can bring the wake forward; no text reaches the coordinator | accepted (Decisions, after 15): the pass gates no land and the header holds only numbers; checking each land's id against the job records is outside this ticket; `outcome.md` → Open points |
| 3 | note · observed: Decision 11's test checks two inputs, so it can fail for two reasons | fix (F7, Decisions 15): two tests |
| 4 | note · observed: `newestAddition` reads in git's date order, so with skewed dates it may take a findings commit that is an ancestor of a newer one | fix (F6, Decisions 14): `--topo-order`, with a test of skewed dates |
| T-30 | the doc comments of `qualityHeader` and the head of `project-wake.ts` restate Decisions 5, 9 and 11 at length (A-085) | accepted: they name their Decisions; the file's other kinds keep the same form |

## Round 3 (2026-12-10, night run)

- Before: a fresh `rebuild-implementer` made F5–F7 (`ticket.md` → Decisions 13–15) with the tests of F5 and F6 seen
  failing on the round-2 tree; `compare --git` → "within its limits"; the gate → exit 0 (3697/3697, tools 800/800);
  `fails-before.mjs` → exit 0 (336 tests, 26 fail at HEAD), put into `outcome.md` → Fails before;
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`) with the same three paths; `compare` → "unchanged"; `review-verdict.mjs`
  → "consistent". Verdict **PASS**: AC-1–AC-12 met (AC-8 and AC-9 by the reviewer's own runs this time); three notes,
  none blocking; T-07, T-10, T-18, T-25, T-28, T-29, T-30, T-38, T-40 and T-41 answered. The two fix rounds are spent,
  so a note that needs code or tests goes to `outcome.md` → Open points (D-092).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the `QUALITY_ROLE_TASK` test checks two inputs (task words, `--task-file`), so it can fail for two reasons (T-29 (3)) | accepted for a later ticket (D-092): `outcome.md` → Open points |
| 2 | note · guessed: with two findings commits on parallel branches both merged into main, `--topo-order -1` may take either, and the window then counts the other branch's landings too | accepted: the count only grows, no job text reaches the coordinator, and the role writes one findings file per pass; `outcome.md` → Open points |
| 3 | note · observed: F5 holds (`closedCodes` takes a commit only when every code matches the anchored `TICKET_NUMBER`) | no action: a confirmation |
