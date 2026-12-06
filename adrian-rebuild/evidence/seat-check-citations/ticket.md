<!-- PL: Specyfikacja zmiany narzędzia kontroli seata (`tools/seat-check.mjs` i jego testu): komentarze cytują pliki
repozytorium po nazwie cytowanej rzeczy (stałej, funkcji, frazy), a nie po numerze linii, który rozjeżdża się przy
każdej zmianie cytowanego pliku; nowy test pilnuje, że każdy cytat nazywa rzecz, która w pliku stoi, i że żaden plik
repozytorium nie jest cytowany po linii. Kształt ticket.md dla recenzji rebuild-reviewer (forma D-105), bez numeru R-NNN,
bo dotyczy narzędzi przebudowy. Stan: napisany 6.12 przez `limen-rebuild-84`; recenzja w review.md, wynik w outcome.md. -->

# The seat check cites other files by name, not by line

## Problem

`plan.md` → `## State` → Next 2: "a `Tools:` change of the stale citations of `seat-check.mjs` and `test-seat-check.mjs`
(R-160 Open point 7, R-066 review round 2 note 2, R-156 Open point 3), each with its test and a review (D-105)".

Facts at `d25e82bd`:
1. `adrian-rebuild/tools/seat-check.mjs` cites another file of the repository by line in 36 lines of comments
   (`git grep -nE '[a-z]\.(ts|mjs|md):[0-9]+' -- adrian-rebuild/tools/seat-check.mjs`), and
   `adrian-rebuild/tools/test-seat-check.mjs` in two (`:418`, `:879`).
2. Many miss their subject. R-160 `outcome.md` → Open point 7 lists eight at `501b8008`; R-156 corrected two of them
   (`seat/alerts.ts`, D-226). At `d25e82bd` still, for example: `seat/owner-channel.ts:1274` (`seat-check.mjs:166`)
   while `REFUSING_SHELLS` stands at `seat/owner-channel.ts:1282`; `src/job/record.ts:55` (`:138`, `JOB_STATES`) while
   it stands at `:61`; `src/job/record.ts:605` (`:423`, the guarded open) while `GUARDED_FLAGS` stands at `:769`;
   `hook/wake.ts:97` (`:196`) while `WAKE_TYPE` stands at `:99`; `src/platform/systemd-units.ts:153` (`:192`) while the
   usage timer's `"2min"` stands at `:155`; `hook/communication.ts:54-60` (`:196`) one line off (R-066 review round 2,
   note 2); `seat/owner-channel.ts:1312-1326` (`:786`) and `:1379-1387` (`:1454`), and `test-seat-check.mjs:418`'s
   `:1373-1381`, seven lines off (R-156 Open point 3).
3. The rule that keeps them right is prose: D-222 (3) asks a ticket that moves a literal `seat-check.mjs` cites to fix
   the citation in its own commit, and D-226 records a run voided for doing so unannounced. The one test,
   `test-seat-check.mjs:3030-3046` ("F10"), checks only a comment above `const NAME = "literal"`, and only when the
   cited file holds that literal somewhere; every other citation is checked by nobody, which is how the eight went
   stale.
4. Two citations point into vendored packages of a fixed version, outside the repository, whose lines do not move:
   `seat-check.mjs:202` (bridge 5.0.3, `src/session-persistence.ts:20,301`) and `:204` (pi-coding-agent
   `dist/core/tools/bash.js:297-299`). Neither path exists in the repository.

Rules: z. 14 and z. 21 (a guarantee in code, not in prose); z. 1 (a check that cannot be trusted is no evidence); the
rebuild prompt's priorities (fewer moving parts at the same effect); D-105 (a `Tools:` change with its test and a
review).

## Change

1. `adrian-rebuild/tools/test-seat-check.mjs`, written first: a test "every citation of a repository file names a
   subject that stands in that file, and none cites a line" that reads `seat-check.mjs` and `test-seat-check.mjs` and
   fails on each of:
   - a citation `<path>:<digits>` (also `<path>:<digits>-<digits>` and `<path>:<digits>,<digits>`) whose `<path>`, a
     relative path from the repository root, is a file of the repository;
   - a citation `<path>, \`<subject>\`` whose `<path>` is no file of the repository, or whose file does not contain
     `<subject>` as written;
   with every offending citation named in the failure (file, line, citation). A citation's `<path>` starts with one of
   the repository's top folders (`src/`, `seat/`, `hook/`, `docs/`, `bin/`, `templates/`, `test/`, `adrian-rebuild/`);
   a vendored path (fact 4) is no file of the repository and keeps its line. F10 goes: the new test covers every
   citation F10 covered.
2. `adrian-rebuild/tools/seat-check.mjs` and `adrian-rebuild/tools/test-seat-check.mjs`: every citation of a
   repository file takes the form `<path>, \`<subject>\``, several joined with `; `. The subject is the cited
   declaration's name (a constant, function or type: `seat/deploy.ts, \`SYSTEM_UNITS\``) where the comment cites one,
   else a literal or a short phrase that the cited lines hold as written (`docs/seat/README.md, \`<a heading>\``), and
   in every case the thing the comment means, checked against the file at the working tree, not the old line number.
   A comment that cites two places of one file names both subjects (`src/runtime/pruning.ts, \`A\`, \`B\``) — the test
   reads each backticked subject after the path up to the next `;` or `)`. The two vendored citations stay as they are.
3. `adrian-rebuild/tools/seat-check.mjs`'s Polish summary: the sentences on the citations' line numbers (R-160, R-156,
   R-066, R-166) give way to one sentence saying that comments cite files by the name of what they cite and that a test
   checks each name stands in its file.

## Out of scope

- Every check, constant and command of `seat-check.mjs`: comments only.
- Citations in other files of `adrian-rebuild/tools/`, in `src/`, `seat/` or the docs.
- `plan.md`'s D-222 (3): the main session records its amendment (D-229) in the commit.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-2: the test file with Change 1 over the tool of `d25e82bd` (before Change 2): the new test fails, naming the
  line citations of fact 1 (recorded in `outcome.md` → Fails before, with the count it names).
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs`
  → exit 0.
- AC-4: `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (reviewer): each converted citation names the subject its comment means (fact 2's examples among them), checked
  in the cited file.

## Migration

None: comments and a test of the rebuild's own tool. It reaches the seat with the next deployment (a0.6.0).

## Risk

- A subject that is a common word would pass the test anywhere in its file; the reviewer checks AC-5, and Change 2
  prefers a declaration's name.
- A later ticket that renames or removes a cited subject fails the tools' tests in its gate (D-213), so it fixes the
  citation in its own commit, as D-222 (3) asks; it names `seat-check.mjs` in its `## Change` (D-226's lesson).

## Rollback

`git revert` of the `Tools:` commit.

## Decisions

- 2026-12-06 (settled by `limen-rebuild-84` under D-183; Adrian may overturn it): citations by name rather than by
  corrected line numbers. Corrected numbers would drift again with the next change of any of some twenty cited files,
  and only prose (D-222 (3)) would keep them; a name moves with its line, and a test can check that it still stands
  in its file. Rejected: (a) correct the numbers only, with no test (stale again at the next change, as fact 2 shows
  after D-222 (3)); (b) correct the numbers and pin each to its line by a test (every product ticket that moves a
  cited line would fail the gate on a comment and have to change a reserved tool path).
