<!-- PL: Wynik zmiany narzędzia według D-209 (1): check.mjs przez ticket-rules.mjs wymaga, żeby ticket `ready` albo
`active`, którego kolumna API wymienia `pi` albo `bridge`, nazywał sam w spanie ścieżkę pod
`adrian-rebuild/input/vendor/`, która istnieje w checkoucie. Dowód: testy reguł 43/43 (przed zmianą 38/43, pięć
nowych testów D-209 pada), check.mjs, tsc i Biome z kodem 0; sonda na 119 plikach ticket.md przepuszcza 5 z 40
ticketów Pi albo bridge'a, wśród nich R-149, i zatrzymuje R-053. Stan: zamknięty: recenzja PASS w rundzie 1 (review.md);
streszczenie check.mjs i krok 2 protokołu w plan.md dopisała sesja główna. -->

# Outcome: check.mjs requires a vendored source in a ticket that relies on Pi or the bridge (D-209 (1))

## Done

- `adrian-rebuild/tools/ticket-rules.mjs`: `VENDORED` (`pi`, `bridge`; Herdr and systemd have no vendored source),
  `VENDOR` (`adrian-rebuild/input/vendor/`) and `vendorErrors`, called by `checkReady` for every `ready` or `active`
  ticket that has a `ticket.md`. A ticket whose `API` names `pi` or `bridge` must name, alone in backticks, a path
  under `VENDOR`; when `exists` is given (in `check.mjs`, `existsSync`), at least one named path must exist. The two
  errors:
  - `<ticket.md>: API "<API>": names no path under adrian-rebuild/input/vendor/ alone in backticks; quote the Pi or
    bridge code the change relies on and name the vendored file it comes from (D-209 (1))`;
  - `<ticket.md>: API "<API>": no path it names under adrian-rebuild/input/vendor/ exists (<paths>); name the
    vendored file the quote comes from, the bridge's tarball while its unpacked copy is missing (D-209 (1))`.
  The JSDoc of `checkReady` and the file's Polish summary name the rule.
- `adrian-rebuild/tools/test-ticket-rules.mjs`: the `row` fixture gets `API: "—"`; six tests `D-209 (1): …` (38–43);
  the Polish summary names them.
- Not done here: `## Change` item 3 (`plan.md` → `## Agents`, protocol step 2), which is the main session's.

## Proof

- `node --test adrian-rebuild/tools/test-ticket-rules.mjs` → exit 0, tests 43, pass 43, fail 0 (AC-1).
- `npx biome check --error-on-warnings adrian-rebuild/tools` → exit 0, 36 files; `npx biome check
  --error-on-warnings adrian-rebuild` → exit 0, 38 files (AC-2).
- `node adrian-rebuild/tools/check.mjs` → exit 0, `0 errors` (no ticket is `ready` or `active` at `21151b3`) (AC-2).
- `git grep -n -e 'D-209' -- adrian-rebuild/tools/ticket-rules.mjs` → exit 0, six lines (AC-3).
- `npx tsc --noEmit` → exit 0.
- `node --test adrian-rebuild/tools/test-review-verdict.mjs` → exit 0, 9/9 (`review-verdict.mjs` imports `criteria`
  from the changed module).
- The full gate was not run (D-161 (a)).
- Probe, outside the repository, run from the repository root: every `adrian-rebuild/R-*/ticket.md` (119) as `active`
  with its real `API` column from `## Tickets`, through `checkReady` with `existsSync`. 40 of them name `pi` or
  `bridge`; 5 pass: R-038 (bridge), R-039 (pi, bridge), R-111 (pi), R-147 (pi) and R-149 (bridge, through
  `adrian-rebuild/input/vendor/vanillagreen-pi-claude-bridge-5.0.3.tgz`); 35 fail with the first error, among them
  R-053-steer-envelope (API `pi`), the case D-209 (1) gives as its reason, and R-017, which names only
  `adrian-rebuild/input/vendor/` itself. These are done tickets, which `check.mjs` does not check; the probe only
  shows the rule on real text.

## Fails before

The new tests were written first and run with `ticket-rules.mjs` unchanged from HEAD (`git diff --quiet HEAD --
adrian-rebuild/tools/ticket-rules.mjs` → exit 0): `node --test adrian-rebuild/tools/test-ticket-rules.mjs` → exit 1,
tests 43, pass 38, fail 5. The final test file, run once more against copies of HEAD's `ticket-rules.mjs`,
`review-guard.mjs` and `atomic-write.mjs` in a scratch directory (`fails-before.mjs` does not apply to a `Tools:`
change), gives the same 38/43:

```
✖ D-209 (1): a ready ticket whose API names the bridge needs a path under adrian-rebuild/input/vendor/
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  0 !== 1
✖ D-209 (1): a vendored path counts only when it exists, once exists is given
  0 !== 1
✖ D-209 (1): a vendored path with a line reference is looked up without it
    actual: [],
    expected: [ 'adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/agent-session.js' ],
✖ D-209 (1): the vendor folder itself, or a command that holds a vendored path, names no vendored path
  0 !== 1
✖ D-209 (1): an active ticket whose API names Pi with systemd is checked
  0 !== 1
```

Each fails because HEAD has no such check: no error where one is expected, and `exists` is never asked. The sixth
test (`a ticket with no Pi or bridge in its API, or not ready or active, needs no vendored path`) passes at HEAD and
after; it guards against the rule reaching too far.

## Deviations

None from `## Change`. Three readings of "names, in backticks, a path under `adrian-rebuild/input/vendor/`", each
with its test:
1. The path stands alone in its backticks (a span without spaces, the reading of `changePaths` in
   `review-guard.mjs`), so a command such as `tar -xzf <tarball>` that holds a vendored path names none.
2. The folder `adrian-rebuild/input/vendor/` itself names no path under it; otherwise a ticket that only repeats the
   rule's text (as R-017 does) would pass.
3. A `path:line` or `path:start-end` span is looked up as its path, since a quote of code usually gives its lines;
   the line numbers are not checked (the quote is the reviewer's, `## Out of scope`).

## Open points

1. One existing named path is enough, as `## Change` item 1 says; a second named vendored path that does not exist
   (for example the bridge's unpacked copy, which is missing) passes this check, and the reviewer's check of the quote
   is the guard (`## Risk`). A stricter rule, every named vendored path exists, is one line if wanted.
2. Closed by the main session (`ticket.md` → Decision 1): `adrian-rebuild/tools/check.mjs`'s Polish summary names
   D-209 (1); its code is unchanged.
3. `adrian-rebuild/input/` exists only in this checkout (`## Problem`, fact 3): in a fresh clone `check.mjs` would
   fail a `ready` or `active` Pi or bridge ticket, as no vendored path exists there. CI runs `npm run check`, not
   `check.mjs`, so this affects only a run of `check.mjs` outside this checkout.
4. Review round 1's note 1: the test "the vendor folder itself, or a command that holds a vendored path, names no
   vendored path" covers two readings of one filter; split it in the next change of this test file (T-29 (3)).
5. Review round 1's note 3: `vendorErrors` reads the whole `ticket.md`, so a vendored path named only in its Polish
   summary counts; the reviewer's check of the quote is the guard (`## Risk`).

## Measurement

Unmeasured: none. The rule meets its first real case when a stage-6 ticket with `API` `pi` or `bridge` becomes
`ready` (`## Migration`); no metric of `plan.md` → `## Measurement` applies.
