<!-- PL: Recenzja R-145 (estymacja ticketu i powiązanie pytania koordynatora z ticketem). Runda 1 (7.12): PASS,
kryteria AC-1–AC-8 spełnione, cztery uwagi nieblokujące: `next` odmowy ręcznego folderu w `active/` to jedno polecenie
(przyjęte, T-37), cztery testy `BAD_DATA` przechodziły już przed zmianą (przyjęte, test odczytu dowodzi zmiany),
sprawdzenie otwartego ticketu w `ask --ticket` tylko w validate (przyjęte, punkt otwarty) i kolejność odczytu HEAD
w `planCommit` (przyjęta). Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-145

## Round 1 (2026-12-07, by day, `limen-rebuild-91`)

- Before: `rebuild-implementer` made the change (`DONE`, six deviations, three open points); `compare --git` →
  "within its limits"; the main session's gate → exit 0 (3312/3312, tools 800/800); `fails-before.mjs` → exit 0 (five
  files fail at `HEAD`, 28 of 291 tests); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-8 met; four notes, none blocking; T-18,
  T-29, T-30, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the `next` of the refusal of a hand-made folder in `active/` is `limen ticket commit FNNN`, not the whole way through `planned/` and `limen ticket start` that Change 1 and 5 name | accepted: a `next` is one Limen command the parser reads (T-37, D-046), and the message names all three steps; `outcome.md` → Deviation 1 |
| 2 | note · proven: the four `BAD_DATA` tests of a question's `ticket` in `test/job/record.test.ts` passed at `be2402a4` too, since the older reader refused the unknown field the same way | accepted: they guard the new validator against a regression, and the read test of `ticket: "F012"` (`test/job/record.test.ts:628`) fails before the change and proves it |
| 3 | note · observed: `askOwner` checks that the ticket is open in validate only, not again in apply under the questions lock, so a ticket closed in between leaves a question naming a closed ticket | no change (code, and the race loses no data: the question stays answerable and R-076 counts it under its ticket either way; `decide`'s scope check has the same form): `outcome.md` → Open points |
| 4 | note · observed: `planCommit` reads HEAD before the ticket check, so in a repository with no commit a git failure (exit 4) comes before the check's refusal | accepted: no commit can be made there either way; `outcome.md` → Deviation 6 |
