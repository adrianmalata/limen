<!-- PL: Recenzja narzędzia kontroli seata etapu 5 (`tools/seat-check.mjs`). Runda 1 (3.12): FAIL z dwoma
znaleziskami blokującymi (root czyta przez dowiązanie pliki zapisywalne przez agentów i drukuje ich treść; kontrola
zalicza kod wyjścia polecenia, które w ogóle się nie uruchomiło) i dziewięcioma uwagami; wszystkie idą do poprawki
F1–F11 świeżego implementera. Runda 2: PASS z trzema uwagami (folder za dowiązaniem, forma roota kontraktu bridge'a na
liście, powód `test -r`), poprawionymi jako F12–F14 w ostatniej rundzie poprawek. Runda 3: PASS z dwiema uwagami bez
zmiany kodu (D-092), przeniesionymi do otwartych punktów 14 i 15 w outcome.md. Stan: recenzja zamknięta. -->

# Review of the seat checks of stage 5

## Round 1 (2026-12-03, by day, `limen-rebuild-68`)

- Before: two implementer runs (the tool, then the placement's 21 lines; `review-guard.mjs compare --git` exit 0 after
  each); `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0, 218/218 (the implementer's run).
- Reply: `rebuild-reviewer` (effort `high`, D-177) with the ticket, the two new files whole, the outcome draft and
  `taste.md`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **FAIL**: AC-1–AC-7
  met; two blocking findings, nine notes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: root reads files the agents' account can write through symbolic links and prints their content (a `.limen/daily-sweep` linked to the owner token would print it; a JSON parse error shows 10 characters) | fix (F1) |
| 2 | blocking · proven: a check that expects a command to fail passes on any non-zero exit, so a command that could not run gives a `PASS` (z. 1): 5.23 `test -w` twice, 5.16 `curl --noproxy` and `resolvectl query`, 0.2 `symbolic-ref` | fix (F2) |
| 3 | note · observed: `processes()` reads the environment of every process on the seat | fix (F3) |
| 4 | note · observed: output not escaped for control characters | fix (F4) |
| 5 | note · guessed: Claude Code's `--version` as root may write | fix (F5) |
| 6 | note · observed: the bridge contract runs as root on files the agents write | fix (F6) |
| 7 | note · observed: `deploy`'s usage and comment name the dropped hand-run | fix (F7) |
| 8 | note · observed: 5.4's `CLAUDE.md` check passes on a missing copy, 5.8's fails | fix (F8) |
| 9 | note · observed: 5.22 item 4's `last-read` neither checked nor named | fix (F9) |
| 10 | note · observed: DAILY_STAMP's comment cites a wrong line | fix (F10) |
| 11 | note · observed: the `READ_ONLY` per-block test cannot fail | fix (F11) |

## Round 2 (2026-12-03, by day, `limen-rebuild-68`)

- Before: F1–F11 by a fresh implementer (`compare --git` exit 0); its test run 255/255.
- Reply: `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-7
  met; three notes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `O_NOFOLLOW` guards only the last name, so a folder under the agents' root replaced by a link to a folder of root's makes root read a file of a fixed name there; `failures` of `last-read` and the strings of `timers` are printed whole; no seat secret shares such a name | fix (F12): every folder read under a path the agents' account can write must have its real path equal to its path as written, or the check fails naming it |
| 2 | note · observed: `READ_ONLY` still lists the bridge contract run as root, which no check uses since F6 | fix (F13): the root form goes from the list |
| 3 | note · observed: the two `test -r` checks name "exits 1" for any non-zero exit | fix (F14): the line names the real exit and stderr |

## Round 3 (2026-12-03, by day, `limen-rebuild-68`)

- Before: F12–F14 by a fresh implementer (`compare --git` exit 0); its test run 263/263.
- Reply: `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-7
  met; two notes. The reviewer found no path by which root prints a root-only file's content, and no way for F12 to
  give a false `PASS`.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `allowed()` would accept the `AS_ACCOUNT` entry and Claude Code's `--version` behind `runuser -u root`; no check runs them so | no change after the last round of fixes (D-092): `outcome.md` → Open point 14 |
| 2 | note · guessed: a folder swapped for a link between `asWritten` and `readdir` could list a root-only folder's names in 5.5's `LOOK` list; file reads stay refused | no change (D-092): `outcome.md` → Open point 15 |
