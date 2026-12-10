<!-- PL: Wynik (szkic) ticketu R-198: `limen file-review` próbuje teraz także filingu `not filed`; udana próba zapisuje
`filed` ze ścieżką, commitem i nowym `endedAt`, zachowując runnera, a nieudana zapisuje nowy powód i zostawia `not
filed`, więc sweep go nie przejmuje. Odmowa FINDINGS_NOT_FILED dla recenzji `not filed` ma w `next` `limen file-review
<id>`, a rekord bez filingu zostaje z pustym `next`. Rejestr nazywa koordynatora wśród wywołujących, a `docs/` mówią
to samo. Stan: zamknięty; bramka sesji głównej zielona (3711/3711, narzędzia 800/800), recenzja PASS w rundzie 1. -->

# R-198 outcome

## What was done

- Change 1, `src/job/filing.ts`: `tryFiling` tries a filing that is `pending` or `not filed`; a `filed` filing and a
  record with none stay "nothing to file". A successful try writes `filed` with its path, commit, a new `endedAt` and
  the runner the filing had, from either state (`current.outcome === "filed" ? undefined : { outcome: "filed", … }`).
  `recordReason` writes the try's reason on the filing in either state and keeps its outcome, so a failed try of a `not
  filed` filing stays `not filed` with its old runner and `endedAt` (Decision 1). `triedLine` lost its `not filed`
  branch. `recoverFiling` is unchanged in code; its comment says the sweep never starts a `not filed` filing again
  (Decision 2). The module comment, `fileReview`'s, `tryFiling`'s, `fileOnMain`'s and `filedParts`' comments say
  "pending or not filed", and `FILING_WITHOUT_REVIEW`'s internal message says "a filing to try" in place of "a pending
  filing".
- Change 2, `src/job/prior-findings.ts`: the refusal for a `not filed` filing keeps its message and gets `next` `limen
  file-review <review id>` (the full id); a record that holds no filing keeps `next` null. The module comment and
  `priorFindings`' comment say which; "no Limen command files it now" is gone (AC-6).
- Change 3, `src/registry.ts`: `file-review`'s `caller` is "a reviewer's end, limen seat sweep for a lost runner, the
  coordinator if not filed" (82 characters, so `internal: run by …` is 99); the comment above it names R-198 Change 3
  and Decision 3. The entry stays `internal`.
- Change 4: `docs/jobs.md` (Reviews → Filing) says the `not filed` refusal names `limen file-review <id>` in its
  `next`, a record with no filing keeps a null one, a failed try writes its reason on the filing, which keeps its
  outcome, and the sweep never starts a `not filed` filing again while `limen file-review <id>` does, recording
  `filed` with its runner or keeping `not filed` with the new reason. `docs/commands.md` (By the ticket's number) says
  the same for the refusal; its generated internal-commands block carries the new `caller` line, and the sentence
  above that block names the coordinator running `file-review` from a spawn's refusal (Deviation 2).
- Change 5, tests (the plant switches every module off, research included, unless a test names one):
  - `test/job/filing.test.ts`: "limen file-review: a review whose filing ended not filed is filed on main, and its
    record holds filed with the runner it had" (the commit's subject, trailer, one path and parent, the file's text on
    `main`, the record's path, commit, kept runner and new `endedAt`, the output line); "a failed try of a filing that
    ended not filed keeps it not filed with the try's reason and moves nothing" (a checkout on another branch:
    `FILING_NOT_ON_MAIN`, exit 4, `main` unmoved, the record `not filed` with the new reason, the same runner and
    `endedAt`, the log line). The existing "a run of limen file-review again after its review is filed says there is
    nothing to file, exits 0 and commits nothing" is the `filed` case and passes unchanged. `failedTry` now returns
    the reason of a `not filed` filing too, and the off-main reason is one helper, `offMain`, which the existing
    `FILING_NOT_ON_MAIN` test also uses.
  - `test/cli/spawn.test.ts`: the `FINDINGS_NOT_FILED` test of a `not filed` newest review expects `next` `limen
    file-review 2026-12-08-review-0f1e2d3c` (renamed to say so); a new `FINDINGS_NOT_FILED` test of a newest review
    whose record holds no filing expects the reason and a null `next`, with the shared snapshot unchanged.
    `branchReview` takes `Filing | undefined`; for none it rewrites the record that `reviewToFile` wrote without its
    pending filing.

## Proof

Each command was run from the repository root.

- Before the change (tests written, source unchanged):
  - `node --test --test-name-pattern="not filed" test/job/filing.test.ts` → exit 1: tests 2, pass 0, fail 2 (output
    below). The whole file then: tests 8, pass 6, fail 2.
  - `node --test --test-name-pattern="FINDINGS_NOT_FILED" test/cli/spawn.test.ts` → exit 1: tests 3, pass 2, fail 1
    (output below). The new no-filing test passes at HEAD: it guards behaviour that stays.
- AC-1: `node --test test/job/filing.test.ts` → exit 0: tests 8, pass 8, fail 0.
- AC-2: `node --test test/cli/spawn.test.ts` → exit 0: tests 126, pass 126, fail 0.
- AC-3: `node --test test/registry.test.ts` → exit 0: tests 35, pass 35, fail 0.
- AC-4: `npx tsc --noEmit` → exit 0, no output.
- AC-5: `npx biome check --error-on-warnings src/job/filing.ts src/job/prior-findings.ts src/registry.ts
  test/job/filing.test.ts test/cli/spawn.test.ts` → exit 0, "Checked 5 files … No fixes applied."
- AC-6: `git grep -n "no Limen command files it now" -- src/job/prior-findings.ts` → exit 1, no output.
- AC-7 (judgment), the evidence for the reviewer:
  - `filed` is written only in `tryFiling` after `fileOnMain` returned a `Placed`: either a file of the ticket's folder
    at HEAD whose header names the job, or the commit `commitOnHead` made; `fileOnMain` first refuses a checkout whose
    HEAD is not `main` or that holds a merge (`notOnMain`), so the file is in a commit of `main` in both cases. The
    retry test checks the commit's parent, path and the file's text on `main`.
  - No path of `src/job/filing.ts` writes `pending` but `dueFiling` (the terminal transition) and `recoverFiling`'s
    restart, which keeps `pending` only for a filing that is `pending` (`owned`); `recordReason` spreads the current
    filing, so its outcome stays. The failed-retry test checks `not filed` with the new reason, the old runner and the
    old `endedAt`.
- Related suites: `node --test test/job/filing.test.ts test/cli/spawn.test.ts test/registry.test.ts
  test/help.test.ts` → exit 0: tests 184, pass 184, fail 0 (help: the T-10 width test over every entry's help, and
  A-084's staleness test of both registry blocks of `docs/commands.md`). `node --test test/references.test.ts
  test/structure.test.ts test/cli/sweep.test.ts test/job/wake-delivery.test.ts test/cli/show.test.ts` → exit 0: tests
  189, pass 189, fail 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("… PL summaries: 843 files; ticket folders: 188; … 0 errors"),
  with this file written.
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, "Checked 44 files … No fixes applied."
- The implementer did not run the full gate (D-161 (a)); the main session's own run (protocol step 4): `node
  adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-198.gate` → exit 0, 3711 tests pass, 0 fail, and
  the tools' 800 pass, 0 fail. Review PASS in round 1 (`review.md`); after it the main session changed one sentence of
  `docs/jobs.md` (review note 2) and ran `node --test test/references.test.ts` (4/4) and `node --test
  test/structure.test.ts` (84/84), each exit 0; no test reads that file's text.

### Failing output before the change

`node --test --test-name-pattern="not filed" test/job/filing.test.ts`:

```
✖ limen file-review: a review whose filing ended not filed is filed on main, and its record holds filed with the runner it had
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  +   filed: false,
  +   said: 'nothing to file: the filing of job 2026-12-07-review-1a2b3c4d ended not filed: a pre-commit hook refused the file',
  -   filed: [ 'spec/features/active/F001-demo/review-1.md', '<main>', { at: '2026-12-08T10:01:00.000Z', starts: 2, unit: 'limen-run-0badf11e.scope' }, false ],
  -   said: 'filed spec/features/active/F001-demo/review-1.md of job 2026-12-07-review-1a2b3c4d in <main>',
  (commit: `limen init` with the plant's files in place of the filing commit; text: false)
✖ a failed try of a filing that ended not filed keeps it not filed with the try's reason and moves nothing
  +     code: null,
  -     code: 'FILING_NOT_ON_MAIN',
  +       'its runner ended twice with no filing: its scope is gone'
  -       'the review of job 2026-12-07-review-1a2b3c4d waits: HEAD of /tmp/limen-plant-…/repo is refs/heads/elsewhere, not refs/heads/main, … (FILING_NOT_ON_MAIN)'
  +     logged: false,
  -     logged: true,
  +     status: 0
  -     status: 4
```

`node --test --test-name-pattern="FINDINGS_NOT_FILED" test/cli/spawn.test.ts`:

```
✖ FINDINGS_NOT_FILED: a repair or a re-review of a branch whose newest review is not filed exits 1 with the reason and limen file-review of the review in next, and leaves the snapshot identical
  {"class":"refused","code":"FINDINGS_NOT_FILED","next":null}
  +         next: null
  -         next: 'limen file-review 2026-12-08-review-0f1e2d3c'
```

## Fails before

The main session's own run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-198.fails` → exit 0. It ran the two changed test files at HEAD: 134 tests, 131 pass, 3
fail:

- `test/job/filing.test.ts`: `limen file-review: a review whose filing ended not filed is filed on main, and its
  record holds filed with the runner it had` and `a failed try of a filing that ended not filed keeps it not filed
  with the try's reason and moves nothing`;
- `test/cli/spawn.test.ts`: `FINDINGS_NOT_FILED: a repair or a re-review of a branch whose newest review is not filed
  exits 1 with the reason and limen file-review of the review in next, and leaves the snapshot identical`.

The new test that a record with no filing keeps a null `next` passes at HEAD, as a kept behaviour must.

## Deviations from the ticket

1. The `caller` is not the ticket's example: "a reviewer's end with a verdict, limen seat sweep for a lost runner, a
   not filed refusal" is 88 characters, so `internal: run by …` would be 105, over T-10's 100 that Change 3 requires.
   The chosen line names the coordinator (Change 3) and keeps the sweep's condition; "with a verdict" goes, which the
   summary line above it ("file a done review's verdict …") carries.
2. `docs/commands.md` → Internal commands: the sentence before the generated block, which lists who runs internal
   commands, now also names the coordinator running `file-review` when a spawn's refusal names it in its `next`. Change
   4 names only the refusal's passages; without this the sentence would contradict the new `caller` line below it.
3. `filedParts`' internal message `FILING_WITHOUT_REVIEW` says "holds a filing to try" in place of "holds a pending
   filing", since it now runs for a `not filed` filing too; no test or doc quotes it.

## Unmeasured

- On the seat, that a coordinator runs `limen file-review <id>` from the refusal's `next` and the branch's work lands
  without `limen abandon` and a new worker: `unmeasured` here; it shows in M-08 (owner touchpoints per landed ticket)
  and M-06 (lead time per ticket) at 9.1.

## Open points

1. `resolveJob` reads only `.limen/jobs/`, while `priorFindings` finds the newest review among live and archived
   records. A reviewer whose record retire moved to the archive (only after an `abandoned` marker; a reviewer gets no
   `landed` one) would get a `next` that exits 2 with `JOB_NOT_FOUND`. The ticket does not ask for an archived review's
   retry; the case needs `limen abandon` of a done reviewer that is the branch's newest review.
