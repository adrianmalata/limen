<!-- PL: Recenzja R-212 (odczyt pokrętła testowego `LIMEN_START_READING`, którego treści nie da się sparsować, znaczy
to samo co brak pliku; testy zapisują odczyt atomowo). Runda 1 (noc 10/11.12): PASS, kryteria AC-1–AC-6 spełnione, trzy
uwagi bez blokady i bez zmian: wcześniejszy catch-all na błędzie odczytu pokrętła, `test/runtime/start-queue.test.ts`
poza zakresem (punkt otwarty) i zapis w `test/snapshot.test.ts`, którego żaden job nie odpytuje. Stan: recenzja
zamknięta w rundzie 1. -->

# Review of R-212

## Round 1 (2026-12-10, night run)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the gate → exit 0 (3865/3865, tools
  840/840); `fails-before.mjs` → exit 0 (the new reproduction fails at HEAD, 88 of 89 pass); `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; three notes, none blocking; T-25, T-27, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the knob's read failure is still caught by a catch-all `() => undefined` (`src/runtime/queue-reading.ts:181`), not an explicit `ENOENT` check (T-01) | no change: the handler was there before the change and Out of scope keeps it; Decision 1 makes "cannot read" and "cannot parse" one case on purpose, and the path is a test knob only (kind `test`); `outcome.md` → Open points names it |
| 2 | note · observed: `test/runtime/start-queue.test.ts` still rewrites its own knob file in place while a job waits in the same process, outside Change 2 | no change: after Change 1 an empty read there opens the gate, as the `OPEN` body it writes does, so the test no longer depends on the moment; already `outcome.md` → Open points |
| 3 | note · observed: `test/snapshot.test.ts:107` writes `start-reading.json` with `writeFile`, outside Problem fact 3's files | no change: no job polls the file in that test, so no reader meets it empty; the reviewer says Change 2 need not cover it |
