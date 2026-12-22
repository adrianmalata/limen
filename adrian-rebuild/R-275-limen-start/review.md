<!-- PL: Recenzja R-275 (`limen start <folder projektu>`): jedna runda, PASS, dziewięć uwag bez blokujących. Zdanie w
`docs/seat/README.md` i ścieżka domowa w tickecie poprawione, trzy uwagi są punktami otwartymi w `outcome.md`. Stan:
zamknięta w rundzie 1. -->

# Review of R-275

## Round 1 (2026-12-22, `limen-rebuild-137`)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; Decision 2; the main session's gate → exit
  0, 4672/4672, tools 875/875; `fails-before.mjs` → exit 0; then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent. **PASS**,
  AC-1 to AC-5 met.

| Finding | Decision |
|---|---|
| note · proven: with root's own Node unsafe, `ENGINE_UNSAFE` names a start that can only fail again | open point 3 of `outcome.md` (D-092) |
| note · proven: `docs/seat/README.md` says GITHUB_NO_COORDINATOR names the start tool | fixed: it names `limen start` |
| note · proven: a root's Node that passes the check and cannot be executed gives a message with neither the Node nor a step | open point 4 of `outcome.md` |
| note · proven: a package without `seat/` ends in Node's stack | no change: no supported install lacks it (`README.md`, the seat runs a clone) |
| note · proven: the STEP_FAILED test stubs `process.execve` | accepted: the reviewer's real failing call on Node 26.13.1 kept the final line last |
| note · guessed: Node 24 may abort on a failed `process.execve` | open point 2 of `outcome.md`; the seat's pinned Node is 26 |
| note · proven: the ticket quotes a home path of the seat | fixed in `ticket.md` and in D-300 (`plan.md`) |
| note · observed: the replaced process equals the long form in signals, descriptors, umask and terminal | none asked |
| note · observed: the next step of `seat/deploy.ts` is right in both directions | none asked |

Closed by D-053 (2): PASS, and only texts changed after it.
