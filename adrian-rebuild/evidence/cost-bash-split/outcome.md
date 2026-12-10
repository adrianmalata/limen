<!-- PL: Wynik zmiany narzędzia rebuild-cost.mjs: wynik Bash należy do grupy swojego polecenia (po pominięciu `cd`,
przypisań zmiennych i `timeout`, bez ścieżek spoza repozytorium w nazwach grup), a odczyt dużego wyniku zapisanego
przez Claude Code liczy się pod grupą wywołania, które go dało. Pomiar etapów 7 i 8 pokazał, że koszt treści
implementera to czytanie plików powłoką, nie wyjście testów. Stan: zrobione; recenzja PASS w rundzie 3. -->

# Outcome: the cost tool's Bash split

## What was done

- `adrian-rebuild/tools/rebuild-cost.mjs`: `bashGroup` and `commandWords` give a Bash result the group of its
  command; `takeResults` keeps the path of a result Claude Code saved, and `groupOf` counts its read back under
  `<group> (read back)`; `resultText` is shared by the byte count and the saved-path match.
- `adrian-rebuild/tools/test-rebuild-cost.mjs`: four new tests (the command groups; `cd`, assignments and `timeout`;
  paths outside the repository, quoted or from `~`; the read back), and the two tests that named `Bash` name its
  new group.

## Fails before

`node --test adrian-rebuild/tools/test-rebuild-cost.mjs` with the tests written and the tool unchanged → exit 1: tests
24, pass 21, fail 3 (the command groups, the read back, and the earlier grouping test, whose `Bash` became `Bash ls`).
The test of round 1's fix, on round 1's code → exit 1: tests 25, pass 24, fail 1.

## Proof

- `node --test adrian-rebuild/tools/test-rebuild-cost.mjs` → exit 0 (26/26). The path test of round 2, on round 2's
  code → exit 1: tests 26, pass 25, fail 1.
- `npx biome check --error-on-warnings adrian-rebuild/tools/rebuild-cost.mjs adrian-rebuild/tools/test-rebuild-cost.mjs`
  → exit 0.
- `node adrian-rebuild/tools/rebuild-cost.mjs --since 2026-12-01T00:00:00Z` prints no `/home` and no `/tmp`.

## Reading (the implementer's content, top groups)

| Group | Stage 7 (6.12 12:00 – 9.12 15:00) | Stage 8 (from 9.12 15:00) |
|---|---|---|
| Bash sed/cat/head/tail | 34.3 % | 21.7 % |
| Bash sed/cat/head/tail (read back) | 10.3 % | 10.9 % |
| Bash grep | 14.1 % | 10.8 % |
| Read src/ | 12.3 % | 14.6 % |
| Bash node --test | 1.1 % | 1.0 % |

The rise of 9.12 is the implementer reading files by shell, whole files among them, which Claude Code then saves and
the model reads back; test output is about 1 %. Reading 2 of `evidence/cost-2026-12-09.md` guessed the tests.

## Open points

- Review round 3, note 1: a second word of the form `--flag=/abs/path` after `node`, `git`, `npm` or `npx` keeps its
  path in a group's name; no such group appears in the transcripts since 2026-12-01. Before a run's figures go to a
  tracked file of `evidence/`, its groups are read for a home or seat path.
