<!-- PL: Ticket R-274 (etap 10, z D-300): Limen deklaruje Pi 1.11.0 zamiast 1.5.1, narzędzie roota umie podnieść Pi i
mostek na istniejącej instalacji, a testy zgodności, atrapa silnika, komentarze i dokumentacja opisują 1.11.0. Mostek
zostaje na 5.0.3. Stan: napisany 22.12, czeka na rozpakowane źródła Pi 1.11.0 w `adrian-rebuild/input/vendor/`. -->

# R-274 Limen runs on Pi 1.11.0, and root's install can move Pi
Vision: none — keeps the engine current at Adrian's request (D-300); it serves no sentence by itself

## Problem

- D-300 (Adrian, 2026-12-22): Pi moves from 1.5.1 to 1.11, in a release of its own, before the projects resume.
- T-32 (3): "the root-owned coordinator start script and spawn refuse any other version with exit code 4, naming both
  versions; an update of Pi is a ticket that changes the declaration after both contracts pass." The declaration is `PI`
  in `src/platform/engine-install.ts` (version 1.5.1 with its integrity).
- Root's install cannot move Pi: `build` in `seat/engine-setup.ts` runs `npm ci` from the installed tree's package.json
  and lockfile whenever it has them, then `checkIntegrity` compares the lockfile with the declaration, so after a changed
  declaration every run on the seat's tree ends in `INTEGRITY_MISMATCH` (exit 4) and leaves the old tree.
- Read in the packages of 1.5.1 and 1.11.0 (types compiled, nothing run): the type contract gives no diagnostic; the CLI
  file, the flags Limen passes and the event types of a JSON run are the same. What differs and Limen touches:
  - from 1.6.0 `--mode json` also prints the events of `session_start` handlers, before the first turn
    (`modes/print-mode.js`, the subscription moved ahead of the binding);
  - from 1.6.0 an abort gives each tool call that had not started an "Operation aborted" result;
  - from 1.8.0 a second `prompt()` in one tick is queued into the first run (E-21); `sendCustomMessage`, by which Limen's
    wakes go, is unchanged, so the wake hook's one send per sweep stays (A-090, E-20);
  - from 1.9.1 the system prompt names the model in a `model` section, so a model switch records a `system` entry (E-23);
  - from 1.6.0 a component's `render()` returns `readonly string[]`, which the contract does not check without pi-tui.
- The bridge stays at 5.0.3 (D-300): its peer range is `>=0.86.0`, and every export it imports is still in 1.11.0.

## Change

1. `src/platform/engine-install.ts`: `PI` is 1.11.0 with the integrity
   `sha512-fbrXgetaUwe5gn6rU4KUe5kzqZOzuupjmerbTNCa+0KPtkdJpVUkQEMC1WF93T1zT6qC+oOk961uUFKv24WbPA==`.
2. `seat/engine-setup.ts`: when the installed tree's lockfile holds Pi or the bridge at another version than the declared
   one, the staging tree is built as at a first install (the declared versions, the latest Claude Code), and the tool says
   which package moves from which version to which. A tree at the declared versions keeps `npm ci`; the same version with
   another integrity still ends in `INTEGRITY_MISMATCH`. The swap, the checks of running jobs, the stores of logins and
   the previous tree stay as they are.
3. The vendored copy the tests read is Pi 1.11.0, in `adrian-rebuild/input/vendor/pi-1.11.0/` (the three packages, and
   the npm packages of Pi's stores with cross-spawn 7.1.2): `test/runtime/pi-contract.test.ts`,
   `test/seat/engine-setup.test.ts`.
4. The fake engine and its tests follow 1.11.0 in what they model of the behaviours above.
5. Every comment in `src/`, `hook/`, `seat/` and `test/` that rests on a Pi 1.5.1 source is checked in 1.11.0's source and
   names it; a behaviour that changed is named in `outcome.md`. The documents that name the version follow:
   `docs/jobs.md`, `docs/setup.md`, `docs/seat/README.md`, `docs/seat/agent-setup.md`.
6. The fixture of `adrian-rebuild/tools/test-seat-check.mjs` holds the declared Pi (the main session's edit).

## Out of scope

- The bridge's version, the model of the routes (R-276), the start command (R-275).
- `adrian-rebuild/evidence/engine-sources/` (the read of 1.5.1 stays as it was) and `## Engine facts` of the plan, which
  the main session amends.

## Acceptance

- AC-1: `node --test test/seat/engine-setup.test.ts test/platform/engine-install.test.ts` → exit 0.
- AC-2: `node --test test/runtime/pi-contract.test.ts test/fake-engine.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `git grep -n -F '1.5.1' -- src hook seat docs` → exit 1 (no match).
- AC-5 (judgment): a test installs over a tree whose lockfile holds an older Pi and shows the declared version in the new
  tree, the old tree kept as the previous one, and no `npm ci`; it fails before the change. A test of the unchanged path
  shows `npm ci`, and one of a wrong integrity at the declared version still shows `INTEGRITY_MISMATCH`.
- AC-6 (judgment): no test of the vendored copy skips on this laptop, and each comment moved to 1.11.0 says what that
  source holds (the reviewer checks at least ten).

## Migration

None in a project. On the seat root runs the install tool once after the release is deployed (step 10.2).

## Risk

- A behaviour of 1.11.0 that only a live run shows. The bridge contract (step 0.5) and the trial route run on the seat
  before the projects resume; the way back is the previous engine tree with the previous release (step 10.5).

## Rollback

`git revert $(git log --format=%H --grep='^R-274:' limen-a1.1.0 --)`.

## Decisions

- 2026-12-22, Decision 1 (the main session): `seat-check.mjs` reads the declared version, and the fixture of its test wrote
  1.5.1 out, so three lines of `test-seat-check.mjs` move with the declaration (Change 6).
