<!-- PL: Wynik zmiany `Tools:` po D-300: jedna definicja gałęzi w `tools/branches.mjs`, wpisy od R-274 i bezpieczny punkt na
`limen-a1.1.0`, hook `pre-push` przepuszcza tę gałąź zamiast `adrian-rebuild`. Testy padały przed zmianą, po niej
przechodzą. Stan: zrobione. -->

# Outcome

Done as `ticket.md` → Change 1–5 says.

## Proof

- `node --test adrian-rebuild/tools/test-changes-entries.mjs adrian-rebuild/tools/test-handover.mjs` → exit 0 (41 of 41)
- `sh adrian-rebuild/tools/test-pre-push.sh` → exit 0 (21 lines, each `ok`)
- `node adrian-rebuild/tools/check.mjs` → exit 0 (0 errors)
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0

## Failed before the change

With the tests changed and the tools not: `D-300: the entry of R-274 is keyed by its commit on limen-a1.1.0, and names that
branch in its Rollback`; 19 tests of the handover, whose scratch repository now stands on `limen-a1.1.0`; and four lines of
the hook's test (fast-forward, creation and `HEAD:` of `limen-a1.1.0` refused; fast-forward of `adrian-rebuild` let through).

## Deviations

`checkEntries` takes no branch from its caller any more, since none gave one; the other functions keep the parameter.
