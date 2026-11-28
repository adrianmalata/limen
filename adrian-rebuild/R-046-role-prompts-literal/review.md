<!-- PL: Recenzja ticketu R-046 (część 1: dosłowne teksty ról, komentarze źródła, słownik, wspólna część jobów).
Runda 1 (28.11, drugi przebieg weekendowy): FAIL na jednym znalezisku blokującym (nagłówek
`src/runtime/context-message.ts` i `docs/setup.md:185` mówią, że każda sekcja tekstu pakietu ma komentarz źródła, a
manual go nie ma do R-114; nagłówek mówi też, że wiadomość zaczyna się od słownika) i ośmiu uwagach; F1–F6 idą do
poprawki (decyzja z rundy 1 w `ticket.md`), trzy uwagi zostają bez zmiany z powodem. Runda 2: PASS z czterema
uwagami; G1–G3 (reguła naprawy wraca do workera, definicja `land` w słowniku, zdanie `CONTRIBUTING.md`) to ostatnia
runda poprawek. Runda 3: PASS z dwiema uwagami bez zmiany (konflikt „merge” w wiadomości zespołu grupy do R-077,
sprawdzenie pustego pliku przypomnień w otwartych punktach). Stan: recenzja zamknięta po trzech rundach. -->

# R-046 review

## Round 1 (2026-11-28, weekend run 2)

- Before: a fresh `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` →
  "within its limits", exit 0. The main session's `gate.mjs --out node_modules/.rebuild-review/R-046.gate` → exit 0,
  1603/1603 (581.6 s); `fails-before.mjs test/runtime/context-message.test.ts test/templates.test.ts
  test/job/group-packet.test.ts` → exit 0 (the three fail at `HEAD`).
- Reply: `rebuild-reviewer` with the ticket, `node_modules/.rebuild-review/R-046.diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **FAIL**. AC-1–AC-15 met; AC-16 not met (one blocking finding); eight notes. Taste questions: T-14 mostly
  literal, some rules without a reason (note 4); T-18 not touched (no help line or registry summary); T-29 yes, the
  T-09 tests pair a `commented` precondition with the check; T-30 mostly yes, the header sentence on the glossary is
  false (the blocking finding).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: `src/runtime/context-message.ts:3-4` and `docs/setup.md:185` say every section of a package text carries a source comment, but `templates/manual.md` (a package text the builder reads) has none at this commit; `:6` says the message opens with a glossary, while it opens with the marker | fix: F1 |
| 2 | note · observed: the glossary's terms are chosen from every part, the project's files included, so an edit of a project file that starts or stops using a term changes the glossary part, and R-110's notice then names `templates/registers/glossary.md` | no change: Change 2 asks for the terms "the rest of that role's message uses", which holds the project's parts, and R-110's notice names each path whose part of the frozen message changed, which the glossary part did; `outcome.md` → Open points, for gate 5.4 |
| 3 | note · proven: passages whose source comment names the ticket that removes them were reworded beyond what a scan needs (`judge.md`'s filing line, `owner.md`'s R-068 passage, `group-member.md`'s R-077 passages), against Change 6 (V-10 (a): "keeps its words") and Deviation 4 | fix: F2 |
| 4 | note · observed: several changed rules state no reason (`quality.md:13`, `:15`; `coordinator.md:6`; `researcher.md:11`; `judge.md:11`; `group-member.md:21`, `:26`) | fix: F3, outside the passages F2 keeps |
| 5 | note · observed: `templates/registers/specs.md:8`, `:17` still use "lane" as a concept, where V-4 (a) gives the plain word "folder" | fix: F4 |
| 6 | note · observed: a fact with more than one copy (A-085): "write for a reader who was not in this session" three times in `templates/registers/agent.md` (`:4`, `:12`, `:19`), and the worker's "only committed work remains" (`worker.md:20`) beside `job.md:4` | fix: F5 |
| 7 | note · observed: the reviewer's install rule (`templates/reviewer.md:11`) changes what it requires, not only its words | no change: R-045 → `outcome.md` → Open point 5 left this line's words to R-046, the inventory's section 0 names it for R-046, and the ticket's Decisions take the inventory's settled items; the new words state the constraint R-045's code enforces (a read-only job whose worktree changed ends failed) |
| 8 | note · observed: the old-notice test passes at `HEAD`, so its fails-before run shows nothing of the compatibility path | no change: it guards kept behaviour (an old notice stays read), and it fails when `OLD_NOTICE_END` is not read, because the planted old notice would then be named again (`test/hook/communication.test.ts:973-978`, `hook/communication.ts:319`); AC-4 covers the changed mechanism |
| 9 | note · observed: `CONTRIBUTING.md:37` says `test/templates.test.ts` "checks these rules", but it cannot check "the rule and its reason" or "one copy of a fact", only exact repeated sentences | fix: F6 |

A round of fixes follows (templates and tests change, D-053 (2)): a fresh `rebuild-implementer` (D-026) with
`ticket.md` and this file.

## Round 2 (2026-11-28, weekend run 2)

- Before: a fresh `rebuild-implementer` made F1–F6 and finished with `DONE`; it reports that `rm`, `mktemp`, `node -e`
  and a write to `/tmp` were denied, so it edited the 16 references by hand instead of regenerating them, and the
  tests compare each one with what the builder produces. `review-guard.mjs compare --git` → "within its limits",
  exit 0. The main session's `gate.mjs --out node_modules/.rebuild-review/R-046.gate` → exit 0, 1603/1603 (369.2 s);
  `fails-before.mjs test/runtime/context-message.test.ts test/templates.test.ts test/job/group-packet.test.ts` → exit 0.
- Reply: `rebuild-reviewer` with the ticket, the new diff and `taste.md`; `review-guard.mjs compare` → "unchanged",
  exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-16 met; four notes, no blocking finding. Taste questions: T-14 yes, the sentences without
  a reason are in passages V-10 (a) keeps; T-18 no help line changed, the "lead" against "coordinator" gap is note 3;
  T-29 yes; T-30 mostly yes, every ID in the new comments resolves.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: rules removed with no replacement and no entry in `outcome.md`: the worker's "A repair starts by reproducing the finding with the named test." and "A final assistant message records `done` because you exited 0 — never because the ticket is finished.", and the owner register's deviation, caption and pasted-style rules | fix: G1 — the repair rule comes back with its reason, since no other text holds it; the other removals stay and `outcome.md` → Deviations names each with its reason |
| 2 | note · proven: `CONTRIBUTING.md:35` says the job part stands right after the role's prompt, while a module's part of the role stands between them (`test/runtime/context-message/worker-picture.md:13`, `:53`, `:58`) | fix: G3; the references compare the placement with a module on byte for byte, so no test is added |
| 3 | note · observed: a group team's message names one actor two ways: `job.md:2` "goes whole to the coordinator", the group texts "the lead" | no change: Change 3 sets the fact for every job role, and R-077 renames the team role (`## Out of scope`); `outcome.md` → Open point 3, for gate 5.4 |
| 4 | note · proven: the glossary defines land as a merge "into `main`", while a land merges onto the checked-out branch (`src/job/landing.ts:2`, `:187`) | fix: G2 |

The second and last round of fixes follows (a template and the references change, D-053 (2)): a fresh
`rebuild-implementer` (D-026) with `ticket.md` and this file.

## Round 3 (2026-11-28, weekend run 2)

- Before: a fresh `rebuild-implementer` made G1–G3 and finished with `DONE` (G1 also names T-28 in the source comment
  of the worker's `## How to work`, as the repair rule's reason); `review-guard.mjs compare --git` → "within its
  limits", exit 0. The main session's `gate.mjs --out node_modules/.rebuild-review/R-046.gate` → exit 0, 1603/1603
  (369.9 s); `fails-before.mjs test/runtime/context-message.test.ts test/templates.test.ts test/job/group-packet.test.ts`
  → exit 0.
- Reply: `rebuild-reviewer` with the ticket, the new diff and `taste.md`; `review-guard.mjs compare` → "unchanged",
  exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-16 met; two notes, no blocking finding. Taste questions: T-14 yes, the one unclear spot
  is note 1; T-18 no help line changed, the marker, headings and notice use its words; T-29 yes; T-30 mostly yes,
  every cited ID resolves; T-40 no step waits for the owner without `limen ask`, and the research module no longer
  asks the owner.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a group team's message holds `job.md`'s "Do not push, merge or land" beside `coordinator.md`'s "Integrate only your team's branches into your worktree, with ordinary Git"; the same conflict stood at `HEAD` between the group contract and the role file | no change (the rounds of fixes are spent, D-092): a note for R-077 in `## Tickets`, which rewrites the group texts and the team role; `outcome.md` → Open point 7 |
| 2 | note · observed: `guideOf` (`hook/communication.ts:577-579`, `:588`) decides whether a reminder file is empty from its raw text, before the comments are stripped; no file of the package is like that today | no change (D-092; no ticket rewrites the reminders): `outcome.md` → Open point 8, for gate 5.4 |

The review is closed after three rounds; the ticket is committed.
