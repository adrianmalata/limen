<!-- PL: Recenzja R-188 (przebieg kryteriów nie uruchamia komendy, która zmienia PATH albo nazywa dom konta agentów).
Runda 1 (noc 8/9.12): PASS, AC-1–AC-6 spełnione, trzy uwagi bez blokujących; uwaga 2 poprawiona przez sesję główną w
`docs/jobs.md` (słowa obiecywały więcej, niż kod odrzuca), uwagi 1 i 3 przyjęte. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-188

## Round 1 (2026-12-09, night run)

- Before: `rebuild-implementer` → `DONE` with no `BLOCKED`; `compare --git` → "within its limits"; the gate → exit 0
  (3578/3578, tools 800/800); `fails-before.mjs` → exit 0 (15 tests, 2 fail at HEAD); `review-guard.mjs snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-6 met; three notes, none blocking; T-29
  and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the rule has one call site in `runOne`, not one in `gateOf` and one in `eachResult` as Change 2 words it | accepted: the records are the same text, set before the scope starts, and one call site is the simpler form; `outcome.md` → Deviations 1 |
| 2 | note · guessed: a `~` in a parameter default (`${x:-~/…}`) and a bare `cd` before a relative path reach the home without matching the rule, while `docs/jobs.md` promised to refuse "`~` where the shell expands it" | fixed by the main session in `docs/jobs.md` (D-053 (2)): the words now name the forms the code refuses (`~` outside quotes at the start of a word or after `=` or `:`); the ticket's Risk accepts a rule that reads the command's text, and `outcome.md` → Open points names the forms that still run |
| 3 | note · observed: `PATH=` is refused also inside quotes (`grep 'PATH=' f`) | accepted: a false refusal is loud (`<ID> not run: …`), never a silent pass (T-01), and `env "PATH=…"` does set PATH; `outcome.md` → Open points |
