<!-- PL: Recenzja R-179 (aktywne decyzje właściciela trafiają do koordynatora przy każdym przebiegu, w którym lista się
zmieniła, i do zadań jobów ticketu; pozycja o decyzjach usunięta z przypomnienia handoff). Runda 1 (dzień 8.12,
`limen-rebuild-95`): PASS, AC-1–AC-8 spełnione, pięć uwag bez blokujących; uwaga 2 poprawiona w `docs/jobs.md` przez
sesję główną, uwaga 1 objęta ryzykiem przyjętym w bramce 2 §2, reszta przyjęta. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-179

## Round 1 (2026-12-08, `limen-rebuild-95`)

- Before: `rebuild-implementer` returned `DONE` (seven deviations, three open points); `compare --git` → "within its
  limits"; the main session's gate → exit 0 (3534/3534, tools 800/800); `fails-before.mjs` → exit 0 (138 tests, 15
  fail at HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-8 met; five notes, none blocking; T-29,
  T-30, T-14 and T-09 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a job can write a `.limen/decisions/` entry that no quote check passed, and it now reaches the coordinator's context and the ticket's job tasks as an owner decision, where before only `limen status` showed it | accepted: gate 2 §2's accepted risk of the same account ("deliberate tampering by a job with Limen's own files on the agents' account (records, …)"), Adrian's; `docs/jobs.md` now names the effect and `outcome.md` → Open point 4 records it |
| 2 | note · proven: one damaged entry refuses every ticket spawn with `BAD_DATA`, and `docs/jobs.md` named only `limen status`, `limen decide` and the hook | fixed by the main session (D-053 (2), docs only): `docs/jobs.md` names the spawn; `outcome.md` → Open point 3 too. The refusal itself stays: a loud `BAD_DATA` naming the file (T-01) |
| 3 | note · observed: the spawn's hold reads the local day, so a spawn whose validate and apply straddle the day an entry of its ticket expires ends in `STATE_CHANGED` | accepted: transient, nothing written, and a run again builds the task with the decisions in force, which is what the hold is for (T-38 (2)) |
| 4 | note · observed: `docs/setup.md` changes outside Change 6 | accepted: its "Hooks" text would be false otherwise; `outcome.md` → Deviations 1 explains it |
| 5 | note · observed: the race test's name holds `A-034:` and `STATE_CHANGED` (T-29 (2): at most one identifier) | accepted: `STATE_CHANGED` is the outcome the sentence states, as in the earlier spawning tests' names, and A-034 is its one source; renaming one test against its file's form is no gain |
