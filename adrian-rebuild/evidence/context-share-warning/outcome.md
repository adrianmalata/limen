<!-- PL: Wynik zmiany `Tools:` z D-301 (2): ostrzeżenie o kontekście w `check.mjs` od 40 i od 50 %, a `check.mjs` trwa 2,3 s
zamiast ok. 30 s przy tych samych wynikach. Testy padły przed zmianą i przechodzą po niej. Stan: zrobione. -->

# Outcome: the context warning of `check.mjs`

## What was done

1. `context-share.mjs`: below 40 % nothing; from 40 % "warning: context at N % … hand over at the next safe point (D-167)";
   from 50 % "WARNING: … hand over now …"; an unreadable share "warning: context share unread: <file>: <reason>".
2. `check.mjs` prints it on stderr, which a commit chain that drops stdout still shows.
3. `changes-entries.mjs` runs `git log` twice per branch instead of two or three times per entry.
4. The header of `test-changes-entries.mjs` names the test of the hook's branch.

## Proof

- With an empty `contextWarning`: `node --test adrian-rebuild/tools/test-context-share.mjs` → exit 1, 4 of 6 fail (both
  thresholds, the unread share, `check.mjs`'s stderr). The two that pass ask for no warning.
- AC-1 → exit 0, 20 of 20, in 2.2 s (the `check.mjs` test alone took 59 s before point 3).
- AC-2 → exit 0; 2.3 s by `time`, against 29.7 s in the CPU profile before point 3.
- The checker at HEAD and the changed one, side by side on the real `changes.md`: the same errors for the file as it is (0),
  with every `Rollback` broken (276, two of them with D-138's exact form) and with an empty text at HEAD (276).
- The tools' tests, `node --test --test-concurrency=4` on every `test-*.mjs` → exit 0, 882 of 882.

## Deviations

- Point 3 was not in D-301 (2). It is in this change because its test runs `check.mjs` twice.

## Open points

1. The check that an entry's commit carries `changes.md` has no test, before this change as after it (`review.md`, 1).
2. A commit can still go out on a rejected reply, as this one did (`review.md`): the rule of D-301 (1) is prose.
