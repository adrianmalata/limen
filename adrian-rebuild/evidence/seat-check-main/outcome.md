<!-- PL: Wynik zmiany `Tools:` w `seat-check.mjs` (wydanie na `origin/main`) i testu gałęzi hooka: zrobione przez sesję
główną, testy zmieniono najpierw i padały przed zmianą narzędzia. Stan: zrobione. -->

# Outcome

Done as `ticket.md` → Change 1–3 says, by the main session.

## Proof

- `node --test adrian-rebuild/tools/test-seat-check.mjs adrian-rebuild/tools/test-changes-entries.mjs` → exit 0 (370 of 370)
- `git grep -n -F 'origin/adrian-rebuild' -- adrian-rebuild/tools` → exit 1, no match

## Failed before the change

With the tests changed and the tool not, 12 of the 356 tests of `test-seat-check.mjs` failed: the fixture answers only for
`origin/main`. The test of the hook's branch passes from the start, since the two values agree now: it guards the next
move of the work.

## Deviations

None.
