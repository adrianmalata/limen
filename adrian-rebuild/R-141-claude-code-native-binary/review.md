<!-- PL: Recenzja ticketu R-141 (instalacja silnika linkuje natywne binarium Claude Code z pakietu platformy hosta
w miejsce zastępnika `bin.claude`, bez skryptów pakietów; brak pakietu lub binarium kończy się kodem 4 przed podmianą
drzewa). Runda 1 (4.12, noc, recenzent na effort high): PASS z czterema uwagami, żadna nie wymaga zmiany kodu:
odchylenia 1–3 implementera przyjęte, podwójna porażka w `atomicLink` do otwartych punktów, uwaga o numerze linii A-097
odrzucona (pole odnosi się do `rebuild-base`). Stan: recenzja zamknięta po jednej rundzie. -->

# R-141 review

## Round 1 (2026-12-04, in the night, run 1)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → within its limits, exit 0. The main
  session's first gate exited 1 (2661 of 2662) on an unrelated test, measured and recorded by D-133's method
  (`ticket.md` → Decision 1, `plan.md` D-211, `audit.md` A-097); its second gate → exit 0, 2662/2662 (562.7 s);
  `fails-before.mjs` → exit 0 (6 of 39 tests in 2 files fail at `HEAD`); both in `outcome.md`. The diff also held the
  main session's records of D-211.
- Reply: `rebuild-reviewer` at effort `high`: 18 tool calls, 93 s, 74,995 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-6 met; four notes, no blocking finding. Taste questions: T-29, T-30 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: the placement runs after `claudeCodeExecutable`, while `## Change` 1 says before it; still after npm and before the version check, the agent folders, the tree check and the swap (`seat/engine-setup.ts:297-298`) | no change: Deviation 2 accepted, since the placement needs the file `bin.claude` names, which `claudeCodeExecutable` reads and checks; the guarantee holds (`ticket.md` → Decision 2) |
| 2 | note, observed: the change also touches `src/atomic-write.ts` and its test and adds a refusal for a `bin.claude` file that is no plain file of the tree, which `## Change` does not name | no change: Deviations 1 and 3 accepted, since T-25 (1)'s scan bans `link` and `rename` outside the atomic-write module and the refusal follows A-025 (Decision 2) |
| 3 | note, guessed: in `atomicLink`, when the rename fails and the `rm` of the temp in `finally` fails too, the `rm` error replaces the rename error, so "rethrown with its code" would not hold in that double failure | no change: an `rm` with `force` fails only on a real I/O or permission fault, and then the install still stops before the swap with that fault, so nothing is lost or silent; `outcome.md` → Open points |
| 4 | note, observed: A-097's `Location: package.json:27` points at the closing `},` of `scripts`, the `check` script being on line 26 | rejected: the field names a line at `rebuild-base`, where line 27 is the `check` script (`git show rebuild-base:package.json`, lines 26-27: `format`, then `check`); the reviewer read today's file |
