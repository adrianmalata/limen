<!-- PL: Ticket R-198 (wydzielony z R-078 według D-249; notatka R-183 OP 1): recenzja, której filing skończył się
`not filed`, blokuje dziś gałąź na stałe, bo `limen file-review` próbuje tylko filingu `pending`, a odmowa
FINDINGS_NOT_FILED ma puste `next`. Po zmianie `file-review` próbuje także filingu `not filed`, a odmowa wskazuje w
`next` tę próbę; test działa przy wyłączonym module research. Stan: zamknięty (done) w nocy 9/10.12. -->

# R-198 `limen file-review` tries a `not filed` filing again, and FINDINGS_NOT_FILED names that try

## Problem

The note of R-078 in `## Tickets` (R-183 OP 1), quoted: "a review whose filing ended `not filed` (`recoverFiling`,
`src/job/filing.ts`, at `7875dacf`: the seat sweep found its runner lost after its second start) blocks its branch for
good: a repair's or re-review's spawn refuses `FINDINGS_NOT_FILED` with a null `next` (`src/job/prior-findings.ts`),
and `limen file-review` files only a `pending` filing, so the branch's work lands only after `limen abandon` and a new
worker on a new branch (R-183 review round 1 note 1). R-078 […] lets `limen file-review` try a `not filed` filing
again and names that try in the refusal's `next`, for a review and a report alike; its test retries a review's `not
filed` filing with research switched off. If R-078 (L) is split (D-220 (5)), this note goes with the part that
rewrites the filing." D-249 (plan, settled under D-183) splits this part off as R-198; a researcher's report reaches
the filing with R-078's later part, which keeps "a report alike".

T-37 (a refusal's `next` is a command that moves the reader on) and A-035 (Limen files a review's verdict, D-236, R-070)
are the rules the change keeps.

Facts at `154e9d4b`:
1. `tryFiling` (`src/job/filing.ts`): "if (record === undefined || filing?.outcome !== "pending") { return { kind:
   "nothing", filing }; }", so a `not filed` filing is never tried; `triedLine` then prints "nothing to file: the
   filing of job <id> ended not filed: <reason>". Its writes of the outcome check `current.outcome === "pending"`.
2. `recoverFiling` (`src/job/filing.ts`) records `not filed` once the runner was lost after its second start
   (`RUNNER_STARTS`).
3. `priorFindings` (`src/job/prior-findings.ts`): for a filing that is not `filed` and not `pending`, or a record with
   none, it refuses `FINDINGS_NOT_FILED` with "…: limen show <id> --result prints the findings" and `next` null; its
   comment says "since no Limen command files it now (T-37)".
4. `writeFiling` (`src/job/record.ts`) writes any update of a terminal record's filing, so `not filed` → `filed` is
   writable.
5. The registry's `file-review` (`src/registry.ts`) is `internal`, `caller: "a reviewer's end with a verdict on a
   ticket, and limen seat sweep for a lost runner"`; T-10 keeps the help's `internal: run by …` line at 100
   characters.
6. `docs/jobs.md` (Filing) and `docs/commands.md` (By the ticket's number) say the refusal for a `not filed` review has
   a null `next`.

## Change

1. `src/job/filing.ts`: `tryFiling` tries a filing that is `pending` or `not filed`; nothing to file stays the answer
   for a `filed` filing and a record with none. A successful try of a `not filed` filing records `filed` with its path,
   commit and `endedAt`, keeping the runner; a failed try writes its reason, as for a pending one, on the filing in
   either state, which keeps its outcome (Decision 1). `triedLine` loses its `not filed` branch. `recoverFiling` keeps
   its rules: the sweep never tries a `not filed` filing again (Decision 2). The module comment says so.
2. `src/job/prior-findings.ts`: the refusal for a `not filed` filing keeps its message and gets `next` `limen
   file-review <review id>`; a record that holds no filing keeps the null `next`, since there is nothing to file. The
   comment says which.
3. `src/registry.ts`: `file-review`'s `caller` also names the coordinator after a refusal, within T-10's 100
   characters (for example "a reviewer's end with a verdict, limen seat sweep for a lost runner, a not filed refusal").
4. `docs/jobs.md` (Filing) and `docs/commands.md` (By the ticket's number): the `not filed` refusal names `limen
   file-review <id>` in its `next`; a record with no filing keeps a null one.
5. Tests, failing at `HEAD` where they check new behaviour (T-28 (4)), with the research module off:
   - `test/job/filing.test.ts`: a review whose filing is `not filed` is filed by `limen file-review <id>` (its file on
     `main`, its record `filed`); a failed try of a `not filed` filing keeps `not filed` and records the new reason; a
     `filed` filing still prints nothing to file.
   - `test/cli/spawn.test.ts`: the `FINDINGS_NOT_FILED` test of a `not filed` newest review expects `next` `limen
     file-review <id>`; a record with no filing keeps `next` null.

## Out of scope

- A researcher's `report-<n>.md` and `judgment.md` in the filing, and the rest of research: R-078.
- The sweep's own retries of a lost runner (`RUNNER_STARTS`).

## Acceptance

- AC-1: `node --test test/job/filing.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts` → exit 0.
- AC-3: `node --test test/registry.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src/job/filing.ts src/job/prior-findings.ts src/registry.ts test/job/filing.test.ts test/cli/spawn.test.ts` → exit 0.
- AC-6: `git grep -n "no Limen command files it now" -- src/job/prior-findings.ts` → exit 1.
- AC-7 (judgment): no path leaves a filing `filed` without its file in a commit of `main`, and a failed retry never
  turns a `not filed` filing back into `pending`, which the sweep would start again.

## Migration

None: the record's filing keeps its outcomes and fields; only what `file-review` and the refusal do changes.

## Risk

- A retry that commits on `main` while the coordinator also changes it: the try runs under the ticket lanes' lock, as
  every filing does.

## Rollback

`git revert $(git log --format=%H --grep='^R-198:' adrian-rebuild)`.

## Decisions

Settled on 2026-12-09 by `limen-rebuild-101` while writing this ticket, under D-183, each Adrian's to overturn:
1. A failed retry keeps `not filed` and records its reason: `pending` would hand the filing back to the sweep's runner
   rules, which already gave up on it, and the coordinator retries by the refusal's `next`.
2. Only the command retries a `not filed` filing, never the sweep: the sweep's two starts are its limit (z. 1), and a
   person or the coordinator decides on a third.
3. The entry stays `internal`: the coordinator reaches it only through the refusal's `next`, as it reaches `limen seat
   sweep` from a pending one.
