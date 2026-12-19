<!-- PL: Recenzja R-266 (sześć pozostałych limitów, na które czekały testy, na zegarze z R-258, i skan klasy „test czeka na
skrócony limit”). Runda 1 (19.12, po nocy, która skończyła się cannot-wait przed bramką): PASS, każde kryterium spełnione,
pięć uwag bez blokującej; uwaga o ścieżce domowej w kopii Next poprawiona przez sesję główną w plikach przebudowy, cztery
pozostałe w otwartych punktach outcome.md. Stan: zamknięta w rundzie 1. -->

# Review of R-266

## Round 1 (2026-12-19, `limen-rebuild-129`)

- Before: the night of D-283: `rebuild-implementer` → `DONE` at about 21:40 (draft `outcome.md` with its in-tree runs at
  the start commit, D-276 (4)); `compare --git` → exit 0; the night's gate was killed at D-212's 1800000 ms and the night
  ended `cannot-wait`. By day: `compare --git` → "within its limits"; the main session's gate → exit 0, 4614/4614,
  tools 873/873 (1594 s); `fails-before.mjs` → exit 0 (22 of 180 fail at `6a45e200`, 18 of them whole files at load);
  then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-7 met; five notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the scan counts only string durations; a numeric value given in-process (`timeout: 60_000`, `settleMs: 1`) is not counted, and no test waits one out | `outcome.md` → Open points (D-092): no test waits one out, and a numeric form is no gate file or route a test project reads |
| 2 | note · guessed: the detached tab closer's one retry sleeps on a test project's still clock, so in a test where Herdr refuses the close it lingers until the clock folder goes | `outcome.md` → Open points: not proven; the seat's clock is the system clock |
| 3 | note · observed: `closeCall` arms its timer before `execFile`, so a synchronous throw leaves a timer of up to 60 s armed | `outcome.md` → Open points: harmless, as the reviewer says |
| 4 | note · observed: the state-log copy of `Next` holds a home path, as `plan.md` did at HEAD | fixed by the main session in `plan.md`, the new copies in `state-log.md` and `evidence/inventories/R-078-texts.md` (the prompt's hard constraint); the copy already in HEAD's `state-log.md` stays, as the log is only appended to (D-220 (2)) |
| 5 | note · observed: the hook's shutdown test reads the end through `within`, a 1 s poll after the clock's move | unchanged: `outcome.md` → Open point 3 already holds it |

Closed in round 1: PASS, and the only fix touches the rebuild's own files, not code or tests (D-053 (2)).
