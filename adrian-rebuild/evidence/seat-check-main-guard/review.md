<!-- PL: Recenzja zmiany narzędzia kontroli seata dla haka na `main` (blok `guard`, krok 6.7) i kontroli 5.1 za
wydrukiem tablicy. Runda 1 (6.12): werdykt PASS, ale odpowiedź odrzucona przez review-verdict.mjs (jednej uwadze
brakuje pola dowodu); jej uwagi 1–3 sesja sprawdziła z kodem i oddała do poprawki (kontrola amendu i commitu ticketu
wiązana z własną próbą, kolejność bloków). Runda 2 (6.12): PASS, poprawki F1–F3 potwierdzone, dwie uwagi bez zmiany kodu
(kolejność prób w kroku 6.7, tryb pliku haka przy innym umask). Stan: recenzja zamknięta. -->

# Review of the seat check of the hook on main

## Round 1 (2026-12-06, by day, `limen-rebuild-84`)

- Before: a fresh `rebuild-implementer` made the change, with one `BLOCKED` answered in `ticket.md` (the detach's
  reflog form; settled under D-183); `review-guard.mjs compare --git` → "within its limits"; the main session's gate
  → exit 0 (3130/3130, the tools' tests 768/768); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `review-guard.mjs
  compare` → "unchanged"; verdict line **PASS** (AC-1–AC-4 met, AC-2 reproduced by the reviewer over `46efaca6`), seven
  notes. `review-verdict.mjs` → exit 1: note 5 has no evidence field, so the reply is rejected and the review runs
  again (protocol step 5). Since notes 1–3 need code, the main session settles (D-183) that the review runs again on
  the diff after the fix round rather than twice; the rejected reply's notes were checked against the code first.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the amend check passes on any `refused: this would take ` result, which a refused detach (or a printout of the hook) also gives | fix F1 (`ticket.md` → `## Decisions`): the refusal counts only for the amend's own call |
| 2 | note · guessed: the ticket-commit check counts any `Ticket F…` commit since the hook file was written, so 6.5's ticket can satisfy it | fix F2: counted from the hand-commit refusal, with the coordinator's own `limen ticket commit` call |
| 3 | note · observed: `WINDOW` puts `guard` before `reboot`, though 6.7 follows 6.6 | fix F3 |
| 4 | note · proven: Deviation 1 moves `publish`'s lookup into `scratchProject` with the same behaviour | no change: T-25 (2), a second user of one lookup; `publish`'s tests unchanged |
| 5 | note · observed (no evidence field): no false result of the detach check found; a false `FAIL` only if git's real messages differ | no change: `outcome.md` → Open point 2; the seat's 6.7 is its first run |
| 6 | note · proven: Limen sets neither `GIT_REFLOG_ACTION` nor `core.logAllRefUpdates`; the hook's mtime stays through later migrates | no change: confirms Open point 3 |
| 7 | note · proven: `## Fails before` is the implementer's run, which the reviewer reproduced | no change |

## Round 2 (2026-12-06, by day, `limen-rebuild-84`)

- Before: a fresh `rebuild-implementer` made fixes F1–F3 (`DONE`; each fix's case failed before it, 7 of 328);
  `review-guard.mjs compare --git` → "within its limits"; the main session's gate → exit 0 (3130/3130, the tools'
  tests 773/773); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`) with `ticket.md`, the diff and `taste.md`; `review-guard.mjs compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-4 met; six notes, none blocking; T-29,
  T-30 and T-25 answered yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: F1 holds; the shapes match Pi under the bridge (`mapToolName`, `mapToolArgs`) | no change |
| 2 | note · proven: F2 holds; 6.5's ticket and a person's shell fail the ticket check | no change |
| 3 | note · proven: F3 holds; a test asserts the order | no change |
| 4 | note · observed: the ticket check gives a false `FAIL` if the ticket commit comes before the hand commit or in its message | fixed by the main session in `plan.md` → `## Deployment` 6.7: the four tries in the LOOK line's order, one Bash call per message; `outcome.md` → Open point 6 |
| 5 | note · guessed: the hook check wants mode 0755; an unusual agents' umask would give a false `FAIL` | no change: `outcome.md` → Open point 7; the seat's 6.7 shows it |
| 6 | note · proven: the engine facts the checks rely on hold (refusal order, `LIMEN_SESSION`, Pi's bash output, 5.1's cut line) | no change |
