<!-- PL: Specyfikacja zmiany narzędzia `check.mjs` (przez `tools/ticket-rules.mjs`) według D-209 (1): ticket `ready`
albo `active`, którego kolumna API w `## Tickets` wymienia `pi` albo `bridge`, musi w `ticket.md` wskazać ścieżkę pod
`adrian-rebuild/input/vendor/`, czyli kod Pi albo bridge'a, na którym się opiera, żeby zachowanie silnika widoczne
w źródłach nie zostawało `unmeasured` do seata. Kształt ticket.md dla recenzji rebuild-reviewer (forma D-105), bez
numeru R-NNN. Stan: napisany 3.12 przez `limen-rebuild-73`; recenzja w review.md, wynik w outcome.md. -->

# `check.mjs` requires a vendored source in a ticket that relies on Pi or the bridge

## Problem

D-209 (1) (Adrian, 2026-12-03): "a ticket whose API column is not `—` leaves no engine behaviour `unmeasured` that a
vendored source shows: its `ticket.md` quotes the Pi or bridge code it relies on from `adrian-rebuild/input/vendor/`
(the bridge's tarball while its unpacked copy is missing), and the reviewer checks the quote; `check.mjs` checks that
such a `ready` or `active` ticket names a path under `adrian-rebuild/input/vendor/` (a `Tools:` change); the reason:
the bridge's deferral of a steer (D-207 (1)) stood in its vendored source since stage 2, while R-053 left the delivery
to the seat." `## Agents` → protocol step 2 states the rule in prose; no code checks it yet.

Facts at `21151b3`:
1. `checkReady` (`adrian-rebuild/tools/ticket-rules.mjs:342-356`) checks every `ready` or `active` ticket's
   `ticket.md`: its criteria against the allow-list, its `## Change` form and the files its criteria name; it gets each
   row of `## Tickets` with its columns, `API` among them, and `exists`, whether a path of the checkout exists, which
   `check.mjs` passes as `existsSync` (`adrian-rebuild/tools/check.mjs:445`).
2. The `API` column holds `—` or a list of `pi`, `bridge`, `herdr` and `systemd` joined by ", " (`ENGINE_APIS`,
   `adrian-rebuild/tools/check.mjs:49`, `:325-328`); only Pi and the bridge are vendored:
   `adrian-rebuild/input/vendor/` holds Pi's three packages unpacked and as tarballs and the bridge as its tarball
   `vanillagreen-pi-claude-bridge-5.0.3.tgz` alone, while Herdr and systemd have no vendored source.
3. `adrian-rebuild/input/` is ignored and lives only in this checkout (the rebuild prompt), so `exists` sees it here.

Rules: z. 14 (a guarantee in code, not prose), D-209 (1), D-105 (2)'s form of a file check.

## Change

1. `adrian-rebuild/tools/ticket-rules.mjs`: in `checkReady`, a `ready` or `active` ticket whose `API` names `pi` or
   `bridge` fails unless its `ticket.md` names, in backticks, a path under `adrian-rebuild/input/vendor/` that exists
   (when `exists` is given); the error names the ticket file, its `API` and D-209 (1). A ticket whose `API` is `—` or
   names only `herdr` or `systemd` is not checked (fact 2). The file's Polish summary follows.
2. Tests first, failing at `21151b3`, in `adrian-rebuild/tools/test-ticket-rules.mjs`: a `ready` ticket with `API`
   `bridge` and no vendored path fails; the same ticket naming
   `adrian-rebuild/input/vendor/vanillagreen-pi-claude-bridge-5.0.3.tgz` passes; one naming a vendored path that does
   not exist fails when `exists` says so; an `active` ticket with `API` `pi, systemd` is checked; tickets with `API`
   `—` or `herdr`, and a `done` or `planned` ticket with `API` `pi`, are not.
3. By the main session after the implementer's run, since the plan is a reserved path (D-015): `plan.md` → `## Agents`,
   protocol step 2, the sentence of D-209 (1) adds that `check.mjs` checks the path.

## Out of scope

- Whether the quote is right: the reviewer checks it (D-209 (1)).
- Claude Code's behaviour, which no vendored source holds (D-209 (2)).

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-ticket-rules.mjs` → exit 0.
- AC-2: `npx biome check --error-on-warnings adrian-rebuild/tools` → exit 0; `node adrian-rebuild/tools/check.mjs` →
  exit 0.
- AC-3: `git grep -n -e 'D-209' -- adrian-rebuild/tools/ticket-rules.mjs` → exit 0 (exit 1 at `21151b3`).

## Migration

None: no `ready` or `active` ticket exists at `21151b3`; the first stage-6 ticket made `ready` with `API` `pi` or
`bridge` meets the check.

## Risk

- A ticket that names a vendored path but quotes nothing passes the check; the reviewer's check of the quote is the
  guard (D-209 (1)).

## Rollback

`git revert` of the `Tools:` commit.

## Decisions

1. 2026-12-03, settled by the session under D-183 and D-186 (`limen-rebuild-73`), after the implementer's run: the
   implementer's three readings of open details stand (a path counts only alone in a backtick span, as `changePaths`
   reads `## Change`; the bare folder counts as none; a `path:line` span is looked up without its lines), each with
   its test. Its open point 2 is taken: the main session adds D-209 (1) to the Polish summary of
   `adrian-rebuild/tools/check.mjs`, whose code does not change, with `## Change` 3's sentence in `plan.md`. Open
   points 1 (one existing vendored path is enough) and 3 (`adrian-rebuild/input/` lives only in this checkout) stay as
   written in `outcome.md`.
