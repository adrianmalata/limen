<!-- PL: Wynik naprawy `seat-check.mjs` po R-152 i R-142: narzędzie znów się ładuje (od R-152 padało przy imporcie
usuniętej stałej), blok engine nie sprawdza pliku trasy koordynatora roota, którego od a0.6.0 nic nie czyta, a linie
LOOK 5.4 i 5.10 nazywają start stałą COORDINATOR_START (węzeł roota). Dowód: test narzędzia 299/299 (przed zmianą
plik testu padał przy imporcie, a z samym importem 24 z 299), Biome, tsc i check.mjs z kodem 0. Stan: zamknięty:
recenzja FAIL w rundzie 1, PASS w rundzie 2 (review.md). -->

# Outcome: `seat-check.mjs` loads again and checks a0.6.0's coordinator start

## Done

- `adrian-rebuild/tools/seat-check.mjs`: no import of `COORDINATOR_ROUTE_FILE`; `routeChecks`, `ROUTE_FIELDS` and its
  JSDoc are gone, with a comment at the engine block's end naming R-152; the engine block's coverage text (printed by
  the usage) and its JSDoc name 5.3 and 5.20's root parts; the 5.4 LOOK line and the 5.10 text name
  `COORDINATOR_START` (`src/runtime/coordinator-registration.ts`); `COORDINATOR_SESSIONS`'s comment cites line 33.
- `adrian-rebuild/tools/test-seat-check.mjs`: no route file in the engine fixture, its three engine cases and its
  `READ_ALONE` entry gone; the `READ_ONLY` example path is the agents' store of logins; the placed 5.10 line names
  `COORDINATOR_START`; two new tests: "5.4, 5.10 (R-142): the LOOK lines of the coordinator's start name the start
  with root's Node" and "engine (R-152): no check reads root's coordinator route file, which no code reads from
  a0.6.0".

## Fails before

- At `518dabc`: `node adrian-rebuild/tools/seat-check.mjs` → `SyntaxError: The requested module '../../seat/units.ts'
  does not provide an export named 'COORDINATOR_ROUTE_FILE'`; `node --test adrian-rebuild/tools/test-seat-check.mjs`
  → tests 1, pass 0 (the file fails at its import).
- With the new tests and only the import replaced by the old literal (`"/etc/limen/coordinator-route.json"`): tests
  299, pass 275, fail 24: the two new tests, F10 (the citation of line 31), and the engine block's cases, which now
  print the route file's `FAIL` lines since the fixture holds no route file.

## Proof

- `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0, tests 299, pass 299 (AC-1).
- `npx biome check --error-on-warnings adrian-rebuild/tools` → exit 0, 36 files; `node adrian-rebuild/tools/check.mjs`
  → exit 0, `0 errors` (AC-2).
- `git grep -n -e 'COORDINATOR_ROUTE_FILE' -e 'coordinator-route.json' -- adrian-rebuild/tools/seat-check.mjs
  adrian-rebuild/tools/test-seat-check.mjs` → exit 1 (AC-3); `git grep -n -e 'node /opt/limen/seat/coordinator.ts
  start' -- …` the same files → exit 1 (AC-4).
- `npx tsc --noEmit` → exit 0; `node adrian-rebuild/tools/seat-check.mjs` → its usage, exit 2.
- The full gate was not run: the change touches no file under `src`, `test`, `hook`, `seat`, `templates` or `bin`.

## Deviations

- Beyond `## Change`: the engine block's coverage text and JSDoc (review round 1, F2), and F10's citation, which
  R-152 had moved.

## Unmeasured

- The seat runs this copy of the tool first with a0.6.0's tag; its blocks `engine` and `coordinator` then show it.

## Open points

1. No gate runs the tests of `adrian-rebuild/tools/`: R-152 changed `seat/units.ts`, which `seat-check.mjs` imports,
   and its gate and review passed while the tool could not load. A guard is a change of the protocol or of
   `gate.mjs`; it goes to Adrian as a proposal (`plan.md` → `## State`).
2. Review round 2, note 3: `READ_ALONE`'s JSDoc (`adrian-rebuild/tools/test-seat-check.mjs`) reads "root's
   coordinator route file left them with R-152"; clearer: "the check of root's coordinator route file left this list
   with R-152". For the next change of that file.
