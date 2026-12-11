<!-- PL: Recenzja zmiany narzędzi kontroli kursu (D-259 (1)): `course.mjs`, jego test, wpięcie w `check.mjs` i
numeracja `## Vision`. Runda 1 (11.12): PASS z sześcioma uwagami, bez blokujących; sesja główna poprawiła cztery
(jedna funkcja `isFix` zamiast trzech kopii wyrażenia, odmowa powtórzonej etykiety w linii `Vision:`, krok kontroli
kursu jako podpunkt kroku 2, wstęp `## Vision` z `dropped`), a dwie przyjęła z powodem. Stan: recenzja zamknięta
w rundzie 1; poprawki po niej sprawdziły testy i bramka, bez drugiej rundy (uwagi, nie blokery). -->

# Review of the course check's tools change

## Round 1 (2026-12-11)

- Reply: `rebuild-reviewer` with `ticket.md`, the diff (`node_modules/.rebuild-review/course-check.diff`) and
  `taste.md`; `review-guard.mjs compare` → "unchanged". Verdict **PASS**: AC-1–AC-6 met (the reviewer compared the
  Vision words with `cmp`, 1,799 bytes each, and recounted the 127 rows since `36b92265` as 73/24/23/7); six notes,
  none blocking; T-29, T-30 and T-40 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the fix rule exists in three copies, one in a second module (T-25 (2)) | fixed: `isFix` in `course.mjs`, used by `distance` and by `check.mjs`'s `checkVia` and `checkCoverage`; a test of its four forms and its refusals |
| 2 | note · proven: `Vision: V-1, V-1` passes | fixed: a label named twice is an error, with a test |
| 3 | note · observed: the course check step is a continuation of step 2's paragraph, not a step | fixed: a sub-item of step 2, "before step 3", so the numbers of the steps that D-160 and others cite stay |
| 4 | note · observed: the Vision intro says "not `done`" while the check also exempts `dropped (…)` | fixed: "neither `done` nor `dropped`" |
| 5 | note · observed: no run of `check.mjs` with an open ticket's `ticket.md` present | accepted: none exists yet; the implementer's run of both functions on the real rows with a synthetic R-077 file is in `outcome.md` → Open points, and the next `ticket.md` (R-211's) runs the wiring for real |
| 6 | note · observed: 4 of the tests pass against a stub | accepted: they guard against false positives (a `done`, a `dropped`, an absent file, a valid line) and each checks one rule; the other 21 and the two added after the review failed before (`outcome.md` → Fails before) |

The fixes of notes 1–4 change no behaviour the criteria name beyond the two new refusals; their tests, AC-1–AC-4 and the
gate ran after them (`outcome.md` → Proof). The review is closed in round 1.
