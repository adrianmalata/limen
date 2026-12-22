<!-- PL: Specyfikacja zmiany `Tools:` po D-300: narzędzia przebudowy i hook pre-push pracują na gałęzi `limen-a1.1.0`,
a wpisy ticketów do R-273 zostają kluczowane na `adrian-rebuild`. Jedna definicja gałęzi w `tools/branches.mjs`. Wyjątek
hooka dla `main` zostaje na a1.0.1 do zamknięcia etapu 10. Stan: zrobione, recenzja w `review.md`. -->

# The tools and the pre-push hook work on `limen-a1.1.0` (D-300)

## Problem

- D-282 (3): work after the rebuild goes on new branches; D-300 names the first, `limen-a1.1.0`, and holds Adrian's consent
  to the change of the hook.
- `tools/handover.mjs` takes only `adrian-rebuild` as a safe point, `tools/changes-entries.mjs` looks for a ticket's commit
  and writes its Rollback on `adrian-rebuild`, and `tools/pre-push` lets through only `refs/heads/adrian-rebuild`.

## Change

1. `adrian-rebuild/tools/branches.mjs` (new): the branch of the work now, `limen-a1.1.0`, and the branch that holds a
   ticket's commit by its number: `adrian-rebuild` to R-273, `limen-a1.1.0` from R-274.
2. `adrian-rebuild/tools/changes-entries.mjs`: the branch of an entry comes from its ID unless the caller gives one.
3. `adrian-rebuild/tools/handover.mjs`: the safe point is on the branch of the work now.
4. `adrian-rebuild/tools/pre-push`: `allowed_ref` is `refs/heads/limen-a1.1.0`; `adrian-rebuild` is refused, since its work
   ended (D-282 (3)). The exception for `main` stays at a1.0.1's SHA until stage 10 closes.
5. Their tests: `adrian-rebuild/tools/test-changes-entries.mjs`, `adrian-rebuild/tools/test-handover.mjs`,
   `adrian-rebuild/tools/test-pre-push.sh`.

## Out of scope

- The release SHA for `main` (a `Tools:` change at the close of stage 10); the texts of the protocol in `plan.md`, which
  Stage 10's own text amends.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-changes-entries.mjs adrian-rebuild/tools/test-handover.mjs` → exit 0.
- AC-2: `sh adrian-rebuild/tools/test-pre-push.sh` → exit 0.
- AC-3: `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-4 (judgment): the new cases fail before the change; the hook's rules for deletion, fast-forward, URL and `main` are
  unchanged.

## Migration

None: tools of the process.

## Risk

- A push of the new branch before the hook is installed is refused; `tools/install-hooks.sh` installs it.

## Rollback

`git revert` of this `Tools:` commit; `sh adrian-rebuild/tools/install-hooks.sh`.

## Decisions
