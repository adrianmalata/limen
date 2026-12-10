<!-- PL: Recenzja R-198 (`limen file-review` próbuje filingu `not filed`, a odmowa FINDINGS_NOT_FILED wskazuje tę próbę
w `next`). Runda 1 (noc 9/10.12): PASS, AC-1–AC-7 spełnione, cztery uwagi bez blokujących; uwaga 2 (zdanie
`docs/jobs.md` węższe niż kod) poprawiona przez sesję główną w `docs/`, pozostałe przyjęte. Stan: recenzja zamknięta
w rundzie 1. -->

# Review of R-198

## Round 1 (2026-12-10, night run)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the gate → exit 0 (3711/3711, tools
  800/800); `fails-before.mjs` → exit 0 (134 tests, 3 fail at HEAD), put into `outcome.md` → Fails before;
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-7 met (AC-4 and AC-5 from the Proof, the
  reviewer's own runs refused by the permission list; the main session's gate runs both); four notes, none blocking;
  T-37, T-38, T-40 and T-41 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the `next` fails with JOB_NOT_FOUND when the branch's newest review is in the job archive, since `resolveJob` reads only `.limen/jobs` | accepted (D-092): a reviewer reaches the archive only after an `abandoned` marker; `outcome.md` → Open points 1 keeps it for the ticket that next changes the job references |
| 2 | note · observed: `docs/jobs.md` (Filing) hangs "`limen show <id> --result` prints the findings" on the no-filing clause only, while both refusals say it | fixed by the main session in `docs/jobs.md` (D-053 (2)): "in both cases the message says that `limen show <id> --result` prints the findings" |
| 3 | note · observed: the `caller` text differs from the ticket's example, which would make the help line 105 characters | accepted: Change 3 gives its text "for example"; T-10's 100 holds; `outcome.md` → Deviation 1 |
| 4 | note · observed: the sentence above the generated internal-commands block of `docs/commands.md` names the coordinator, outside Change 4's passages | accepted: it would contradict the new `caller` line otherwise; `outcome.md` → Deviation 2 |
