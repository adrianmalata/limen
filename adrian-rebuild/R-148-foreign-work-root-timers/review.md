<!-- PL: Recenzja R-148 (raport obcej pracy pomija nietknięty timer roota). Runda 1 (3.12): PASS, AC-1–AC-6 spełnione,
sześć uwag bez blokujących: reguła patrzy na właściciela, nie na tryb pliku; kontrola seata jest ostrzejsza niż sweep
(możliwy fałszywy FAIL, nigdy fałszywy PASS); pusty raport; brak testu sweepu przez gatherForeignWork; nieścisłe zdania
w outcome.md i docs/commands.md (poprawione przez sesję główną bez nowej rundy, D-053 (2)). Stan: recenzja zamknięta. -->

# Review of R-148

## Round 1 (2026-12-03, by day, `limen-rebuild-71`)

- Before: `review-guard.mjs compare --git` after the implementer → "void (z. 14)" on one path alone, `ticket.md`, whose
  diff is the main session's Decision 1, written while the implementer stood after its first report and before its
  resumption, with no new `snapshot --git` between them; `HEAD` `e8b7bd4`, the index empty, nothing else named, so the
  run is within its limits. The lesson: a new `snapshot --git` after a decision is written and before the implementer
  resumes. The main session's gate → exit 0, 2572/2572 (517.1 s); `fails-before.mjs` → exit 0, both test files failing
  at `HEAD` on a missing export.
- Reply: `rebuild-reviewer` with `ticket.md`, the diff from `review-guard.mjs diff` and `taste.md`, asked to look at
  the one function, a timer left out while any file is not root's, a failed reading and the `show` words;
  `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-6 met; six
  notes, none blocking; T-29 and T-30 answered yes, T-40 no.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the rule judges a file by its owner, not its mode; a root's file the account may write by its mode is left out | no change (D-092): `outcome.md` → Open point 5 |
| 2 | note · proven: the seat check reads owners more strictly than the sweep (`ENOTDIR`, `READ_ONLY`'s unit pattern): a false `FAIL` possible, never a false `PASS` | no change: `outcome.md` → Open point 6; one seen is a `Tools:` commit |
| 3 | note · observed: a report with no `timers` field reads as empty, so the check passes when the rule lists none | no change: at 5.19 the rule lists the hand-made timer |
| 4 | note · observed: no sweep test reaches a left-out timer or a failed reading through `gatherForeignWork` | no change (D-092): `outcome.md` → Open point 7 |
| 5 | note · proven: `## Fails before` named `parseUnitFiles` for `linux.test.ts`, which failed loading `test/plant.ts` on `UNIT_FILES_SHOW` | fixed by the main session in `outcome.md` |
| 6 | note · observed: `docs/commands.md` said a link the account made to a root's file "leads to a file the account controls" | fixed by the main session, docs only (D-053 (2)): such a link counts as the account's file, since the account can point it elsewhere; `outcome.md` → Open point 8 for systemd's `FragmentPath` of a link |
