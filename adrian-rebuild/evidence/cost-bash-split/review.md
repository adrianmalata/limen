<!-- PL: Recenzja zmiany narzędzia rebuild-cost.mjs (podział wyników Bash według polecenia). Runda 1 (10.12): PASS z
czterema uwagami; poprawione przez sesję główną: polecenia zaczynające się od przypisania zmiennej, `cd` albo
`timeout` dawały grupy nazwane ścieżką albo nie tym poleceniem, a wskaźnik `## Commands` nie nazywał pliku. Runda 2: PASS;
druga runda poprawek objęła ścieżki w cudzysłowie i z `~`, nazwę funkcji i rozdzielony test. Runda 3: PASS. Stan:
recenzja zamknięta w rundzie 3. -->

# Review of the cost tool's Bash split

## Round 1 (2026-12-10)

- Reply: `rebuild-reviewer` (effort `high`) with `ticket.md`, the diff and `taste.md`; `compare` → "unchanged".
  Verdict **PASS**: AC-1–AC-4 met (the reviewer matched 310 reads of saved results in the real transcripts to their
  saved paths); four notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a command that starts with a variable's assignment is its own group, named with its path, which could put a seat path into an `--out` file in `evidence/` | fixed by the main session (`ticket.md` → Decisions 2): assignments are passed over and an absolute path is shown by its last part; a test |
| 2 | note · observed: `cd <dir> &&` and `timeout` hide the command (1.9 % and 0.6 % of Bash tokens since 1.12) | fixed with note 1, in the same test |
| 3 | note · observed: the comment names `## Commands` without its file | fixed (`ticket.md` → Decisions 3) |
| 4 | note · observed: no `outcome.md` holds the run before the change | fixed: `outcome.md` |

## Round 2 (2026-12-10)

- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged". Verdict **PASS**: AC-1–AC-4 met; six notes,
  none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a quoted absolute path or a `~/` path stays in a group's name (none seen in the transcripts) | fixed (`ticket.md` → Decisions 4), with a test |
| 2 | note · proven: `shown` names both the path function and the renderer's list of top groups | fixed: the function is `groupWord` |
| 3 | note · observed: round 1's test checks two mechanisms | fixed: two tests |
| 4 | note · observed: subshells and assignments with blanks still name a group by a fragment (`Bash (cd`, `Bash $(git`) | accepted: each result is still counted once, in a group the ticket's Risk foresees; these groups are in the long tail |
| 5 | note · observed: `saved to: <path>` quoted in any result maps the path, so a later Read of it is a read back | accepted: only the group can be wrong, nothing is counted twice; the reviewer of round 1 found every match in Claude Code's saved-result notice |
| 6 | note · observed: the comment above `ASSIGNMENT` names `cd` and `timeout`, which it does not match | fixed |

## Round 3 (2026-12-10)

- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged". Verdict **PASS**: AC-1–AC-4 met; Decisions 4
  made; one note, not blocking; T-18, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a second word `--flag=/abs/path` after `node`, `git`, `npm` or `npx` keeps its path in a group's name (not seen in the transcripts) | accepted (D-092, both fix rounds spent): `outcome.md` → Open points; a run's report is read before its figures go to `evidence/` |

The review is closed in round 3.
