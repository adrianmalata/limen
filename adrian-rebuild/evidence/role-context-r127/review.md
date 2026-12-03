<!-- PL: Recenzja naprawy narzędzia pomiaru kontekstu ról dla refów od R-127 (fikstura z `plant` refa). Runda 1
(3.12): PASS z czterema uwagami, wszystkie poprawione przez sesję główną (F1: brak `republish` przy kopii czytanej
przez prompty kończy pomiar błędem; F2: sprzątanie planta także po błędzie; F3: outcome.md; F4: nazwa testu). Runda 2:
PASS z dwiema uwagami bez zmiany kodu (F1 i F2 sprawdzone czytaniem; błąd sprzątania przesłania przyczynę, ale
polecenie i tak kończy się kodem różnym od zera). Stan: recenzja zamknięta. -->

# Review of the context-size tool's fix from R-127 on

## Round 1 (2026-12-03, by day, `limen-rebuild-68`)

- Before: the main session ran the tool's test at `0d2fbe4` (4 of 5 failed, `MISSING_TOOL`), then after the change
  (`node --test adrian-rebuild/tools/test-context-size.mjs` → exit 0, 6/6), and the new `--project` test with the
  fixture's second publication switched off (1 of 1 failed: "worker: 10529 B without the project, 10529 B with it");
  Biome on `adrian-rebuild/tools/` → exit 0.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with the ticket, `git diff 0d2fbe4 --` the two tool files, and
  `taste.md`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-5
  met; four notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `plantFixture` skips the second publication silently when the ref's plant exports no `republish`, so `--project` would report messages without the project's files (z. 1) | fix (F1): for a ref whose `src/project/published-copy.ts` exports `promptRoot` (from R-133 on), a plant without `republish` ends the measurement with an error naming why |
| 2 | note · observed: a failure inside `plantFixture` after `plant()` leaves the plant's folder; a cleanup that throws skips the removal of the extraction folder | fix (F2): `plantFixture` runs the plant's cleanup before it rethrows; `measureRoles` removes its folder in a `finally` after the cleanup |
| 3 | note · proven: no `outcome.md`, so AC-2's pointer leads nowhere | fix (F3): `outcome.md` with the main session's Fails before runs |
| 4 | note · observed: the new test's name says "each job's" but checks the worker's row | fix (F4): the name says "the worker's context message" |

## Round 2 (2026-12-03, by day, `limen-rebuild-68`)

- Before: F1–F4; `node --test adrian-rebuild/tools/test-context-size.mjs` → exit 0, 6/6; Biome on
  `adrian-rebuild/tools/` → exit 0; `check.mjs` → exit 0.
- Reply: `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-5
  met; two notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: F1 and F2 checked by reading the code, since the reviewer's run of a copy without `republish` was denied; both hold, and a ref from R-127 to R-132, whose prompts read the checkout, rightly skips the second publication | no change |
| 2 | note · observed: a cleanup that throws inside `plantFixture`'s catch replaces the cause's error | no change: the command still ends non-zero, and the cleanup's error names a leftover the operator must see; the case needs a plant that fails both to measure and to clean up |
