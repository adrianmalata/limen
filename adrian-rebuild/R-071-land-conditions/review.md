<!-- PL: Recenzja R-071 (warunki `limen land` z rekordów: przebieg przy czubku, najnowsza recenzja PASS przy czubku,
Judgments `met`, wyjątek zmiany tylko w `spec/`). Runda 1 (7.12 wieczorem): FAIL, kryteria AC-1–AC-9 spełnione, jedno
znalezisko blokujące (ścieżka wybrana przez joba w odmowie bez `shownField`) i pięć uwag; cztery do poprawy przez
świeżego implementera (recenzja bez werdyktu przy zmianie tylko w `spec/`, duplikaty, pusty SHA, `docs/jobs.md`),
jedna odrzucona. Runda 2: PASS, AC-1–AC-10 spełnione, trzy uwagi (nagłówek modułu do R-185, porównanie drzew przy
D-152 przyjęte, potwierdzenie poprawek). Stan: recenzja zamknięta w rundzie 2. -->

# Review of R-071

## Round 1 (2026-12-07, by day, `limen-rebuild-93`)

- Before: `rebuild-implementer` made the change (`DONE`, five deviations, three open points); `compare --git` →
  "within its limits"; the main session's gate → exit 0 (3369/3369, tools 800/800, 989 s); `fails-before.mjs` → exit
  0 (77 tests, 10 fail at HEAD, each for the expected reason); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **FAIL**: AC-1–AC-9 met; one blocking finding, five notes;
  T-29, T-30 and T-40 answered (T-30: the module's 13-line header comes close to restating D-243's readings).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: NO_REVIEW and REVIEW_NOT_AT_TIP put a path the job chose (`outsideSpec`, from `diff --name-only -z`) into the refusal unescaped, so a name with a newline adds lines of the job's choosing to what the coordinator reads; R-054 Decision 5 makes every such path go through `shownField` | fix: `ticket.md` → Decisions, round 1 (1) |
| 2 | note · observed: for a change only in `spec/`, a newest review with no verdict, or one still running, lets the land pass, while D-243 (2) reads "a newest review with no verdict refuses (V1)" and Deviation 2 refuses a FAIL there | fix: the newest review governs whatever the change, and the review spawn accepts the run land accepts, so the review its `next` names can start; `ticket.md` → Decisions, round 1 (2) |
| 3 | note · observed: `repositoryOf` is copied though `src/job/criteria-runs.ts` exports it, and the failed run's refusal repeats `requirePassedRun`'s lines (T-25 (2)) | fix: `ticket.md` → Decisions, round 1 (3) |
| 4 | note · observed: a PASS or FAIL record with no `candidate` is named with an empty SHA ("is a PASS at , and …") | fix: `ticket.md` → Decisions, round 1 (4) |
| 5 | note · observed: `docs/jobs.md` still says the coordinator starts a reviewer "when a mistake would be expensive" and that land "closes its active tickets" | fix: R-071 changes both behaviours, so its docs change here; the manual's land sentences stay R-185's; `ticket.md` → Decisions, round 1 (5) |
| 6 | note · observed: Change 1 lists the T-34 survey-land test among those failing before the change, but it passes at HEAD | rejected: it is T-34's Check, which guards the exception and has no mechanism to fail before; `outcome.md` → `## Fails before` says so |

## Round 2 (2026-12-07, by day, `limen-rebuild-93`)

- Before: a fresh `rebuild-implementer` made the fixes of round 1 (`DONE`; Deviations 6 and 7 in `outcome.md`);
  `compare --git` → "within its limits"; the main session's gate → exit 0 (3376/3376, tools 800/800, 981 s);
  `fails-before.mjs` → exit 0 for AC-6's three files (78 tests, 11 fail at HEAD) and for `test/cli/spawn.test.ts` (99
  tests, 1 fails at HEAD); the main session's fix of `outcome.md` → `## Fails before` to its own run; `snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`) with `ticket.md`, the diff and `taste.md`; `compare` → "unchanged";
  `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-10 met; three notes, none blocking; T-29, T-30 and
  T-40 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the module's 13-line header restates D-243 (2)–(8) instead of the local reason and a pointer (T-30 (1)), as round 1 said | to R-185, which makes the wake state the module's reading (D-092: a note that needs code goes to the ticket that rewrites that part); `plan.md` → Notes of R-071; `outcome.md` → Open points 4 |
| 2 | note · observed: the D-152 exception compares trees, not ancestry, so a PASS at a commit that is no ancestor of the tip lets the land pass when only `spec/` differs between the two trees | accepted: what lands outside `spec/` is then exactly the tree the review read, which is what A-013 V3 guards (no unreviewed code lands); ancestry would refuse a rebase that changes nothing the review read |
| 3 | note · observed: round 1's fixes (1)–(5) are in the diff | no change: a confirmation |

After the round the main session fixed the last stale sentence of `docs/jobs.md` ("Neither state is approval": land
only while its conditions hold), a `docs/` fix of a `PASS` round (D-053 (2)); `node --test test/help.test.ts
test/references.test.ts test/structure.test.ts` → exit 0 (103/103).
