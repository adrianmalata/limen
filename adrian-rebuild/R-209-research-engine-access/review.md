<!-- PL: Recenzja R-209 (instalacja silnika buduje folder agenta research i, z `--research`, magazyn loginów konta
research). Runda 1 (noc 10/11.12): PASS, kryteria AC-1–AC-8 spełnione, trzy uwagi bez blokady: test błędów użycia pada
przed zmianą tylko na tekście użycia (zgodne z T-29), nieaktualne zdanie w `docs/seat/README.md` → Research (poprawione
przez sesję główną według D-053 (2)) i link `auth.json` do nieistniejącego jeszcze magazynu przed krokiem 8.2 (zgodnie z
zamysłem; punkt otwarty dla R-210). Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-209

## Round 1 (2026-12-10, night run)

- Before: the first `rebuild-implementer` → `BLOCKED` (Change 2's third link makes 21 cases of
  `adrian-rebuild/tools/test-seat-check.mjs` fail); `compare --git` → "within its limits"; settled as night defaults
  Decisions 3 and 4 (`ticket.md`), Change 6 and AC-8; a new `snapshot --git`; a fresh `rebuild-implementer` → `DONE`;
  `compare --git` → "within its limits"; the gate → exit 0 (3864/3864, tools 840/840); `fails-before.mjs` → exit 0
  (19 of 67 fail at HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-8 met; three notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the `--research` usage-error test passes its exit-2 part at HEAD too; it fails before the change only on the usage text, which lacked `[--research <research>]`, so it guards the usage wording and the strict word order | no change: Change 3 asks that the usage name both forms, and the test fails for that one reason, as T-29 asks; the four new refusals have their own tests, each failing at HEAD on its exit code (`outcome.md` → Fails before) |
| 2 | note · observed: `docs/seat/README.md` → `## Research` still says the research account's agent folder comes "with R-209 and R-210" | fixed by the main session (D-053 (2): a `PASS` round whose fix touches only `docs/`): the sentence now says root's engine install makes the folder and, with `--research`, the store, and that the runner comes with R-210; the install list gains step 3, the engine install with `--research` and the owner's login, pointing to `## Engine` → step 8.2. Then `node --test test/references.test.ts test/structure.test.ts` → exit 0 (88/88) |
| 3 | note · observed: before step 8.2 every install leaves `research-agent/auth.json` a link to a file that does not exist, and no check follows it (`acceptedLink`, seat-check's 5.3, `engineWriter`); only root can create `/var/lib/limen-research-auth`, since `/var/lib` is root's | no change: by design (Change 3, Migration: the research stores folder appears only with `--research` at step 8.2), and the reviewer's own evidence shows no other account can plant the target; nothing runs from `research-agent/` before R-210. Kept as `outcome.md` → Open points: R-210's runner refuses a missing research store before it starts Pi |
