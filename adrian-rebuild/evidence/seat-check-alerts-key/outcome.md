<!-- PL: Wynik naprawy narzędzia kontroli seata: kontrola 5.15 bloku `publish` szuka teraz klucza, który alerty zapisują
dla wstrzymanego commitu (`<plik stanu kopii>/<sha>/<since>/uncovered-commit`), zamiast nieistniejącego
`<projekt>/main/<sha>/<since>/blocked`. Zawiera dowód, że nowe testy padały przed zmianą (12 z 300), i przebiegi po
niej. Stan: zamknięte 5.12 przez `limen-rebuild-81`; recenzja PASS w rundzie 1 (review.md). -->

# Outcome: the seat check reads the key the alerts record for an uncovered commit

## Done

1. `adrian-rebuild/tools/test-seat-check.mjs`: the scratch story records the key `copyAlerts` writes,
   `${basename(layout.state)}/${HELD}/${iso(T0)}/uncovered-commit`, with a comment naming its source; a new case of
   block `publish` (marked `// regression:`) holds only the old key `scratch/main/<held sha>/<since>/blocked` and expects
   check 5.15 to fail.
2. `adrian-rebuild/tools/seat-check.mjs`: check 5.15 matches
   `^<basename of layoutOf(scratch()).state>/<sha12>[0-9a-f]{28}/[^/]+/uncovered-commit$` for each held branch, with a
   comment naming `copyAlerts`; its failure reads `no reported key <id>.state/<held sha>/<since>/uncovered-commit`.

## Fails before

The new tests over the tool of `ca145f72` (the test file changed, `seat-check.mjs` not yet):
`node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 1, tests 300, pass 288, fail 12. Every failing case is
of block `publish`, and each shows `FAIL 5.15 the alerts reported the scratch project's uncovered commit: no reported
key .../main/<held sha>/<since>/blocked` beside the line it expects (for example "publish: every check passes on a seat
that holds what the block's steps leave"; cases 146–154, 197–198 and the new regression case).

## Proof

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0, tests 300, pass 300.
- AC-2: the run of `## Fails before`.
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs`
  → exit 0 ("Checked 2 files").
- AC-4: `node adrian-rebuild/tools/check.mjs` → exit 0, 0 errors.

## Deviations

None.

## Unmeasured

Block `publish` on the seat with this check: at a0.6.0's deployment (`plan.md` → `## Deployment` → After stage 6,
6.6 runs the seat blocks of 5.16 and 5.11; block `publish` runs again there for 5.15).
