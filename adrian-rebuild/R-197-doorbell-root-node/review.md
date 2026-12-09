<!-- PL: Recenzja R-197 (setup roota i doctor dzwonka GitHub idą za dowiązaniem do Node roota i przyjmują Node od
`NODE_MAJOR` w górę). Runda 1 (9.12): PASS, AC-1–AC-6 spełnione, sześć uwag bez blokujących; wszystkie przyjęte
z powodem, uwagi 1 i 2 (niechroniony odczyt dowiązania, test zależny od TMPDIR) trafiają do punktów otwartych
`outcome.md`. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-197

## Round 1 (2026-12-09, `limen-rebuild-100`)

- Before: `rebuild-implementer` (by its name) → `DONE`; `compare --git` → "within its limits"; the gate → exit 0
  (3671/3671, tools 800/800); `fails-before.mjs` → exit 0 (7 of 29 fail at HEAD, the doctor's file by its missing
  export); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-6 met; six notes, none blocking; T-29,
  T-30 and T-25 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `rootNode`'s `realpath(dirname(path))` and `readlink(path)` are unguarded, so a read failure other than a missing path ends the setup as exit 5, not a `SeatFailure` exit 4 naming the path; `sharedPart`'s `stat` had the same gap at HEAD | accepted: a race of a removed link during root's own setup; a fix of code gets a round (D-053 (2)), so it goes to `outcome.md` → Open points |
| 2 | note · proven: AC-2's command exits 1 under the default `/tmp` (mode 1777) by a doctor test that fails the same way at HEAD | accepted: the gate runs under its own `TMPDIR`, where the test passes; the test's dependence on the temporary folder's mode is older than this ticket and goes to `outcome.md` → Open points |
| 3 | note · observed: a folder of the configured path that is itself a link is judged only at its real path | accepted: `outcome.md` → Open point 3; `/usr/bin` and `/usr/local/bin` are real folders on the seat, and `safeParents` judged them the same way before |
| 4 | note · observed: the setup does not check the executable bit of root's Node, the doctor does | accepted: `outcome.md` → Deviation 7; `rootOnly` never checked it, a Node without it fails the poller's first run, and the doctor's row names it |
| 5 | note · observed: `docs/remote.md` also loses the Node 24.19.0 download, checksum and install lines of the staging block | accepted: `outcome.md` → Deviation 3; D-248 names "the copied binary", and run after phase 4 those lines would overwrite root's links |
| 6 | note · observed: four new doctor repair cases failed before the change only by the row's new name | accepted: the implementer's mutation runs (`outcome.md` → Proof) make exactly the matching case fail when the link-folder walk or the real-file condition is taken out |
