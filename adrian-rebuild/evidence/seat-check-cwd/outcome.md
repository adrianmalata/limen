<!-- PL: Wynik naprawy narzędzia kontroli seata: `runWith` w `tools/seat-check.mjs` uruchamia polecenie innego konta
(przez `runuser`) w `/`, gdy kontrola nie podaje folderu, a podany folder zostawia; polecenia roota bez zmian. Atrapa
w `test-seat-check.mjs` zapisuje folder każdego polecenia, a fikstury innego konta bez folderu odpowiadają w `/`; nowy
test na bloku owner, z `find` kroku 5.23, padał na narzędziu z `bca9775` i przechodzi po zmianie (264/264). Stan:
zamknięty: recenzja PASS w rundzie 1 (review.md), kryteria uruchomione przez sesję główną. -->

# Outcome: the seat check runs another account's command in a folder that account can enter

## Done

1. `adrian-rebuild/tools/seat-check.mjs`: `runWith`, the one place every command run as another account passes
   through (`runAs`, so `asAgents` and the GitHub poller's runs, and Claude Code's `--version` directly), takes `cwd`
   with the default `/`, so a check that names no folder runs its command in `/` instead of root's working directory;
   a caller's folder is kept, and root's own commands (`run`) are unchanged. Its comment gives the reason (runuser
   keeps root's folder, GNU `find` of 5.23 fails to go back to `/root`); the Polish summary now records the seat runs
   of 3.12 and the fix.
2. `adrian-rebuild/tools/test-seat-check.mjs`:
   - the fake's `run()` records each command with its account, its words after the environment and its folder
     (`fx.ran`), and keys a command asked with no folder `-` for every account;
   - `fx.key` reads a fixture that names no folder as `-` (root's own folder) for root and as `/` for another account,
     so every fixture of another account with no folder answers in `/`, `fx.on`, `fx.off` and F14's expected
     message alike, and no existing test changed;
   - a new test, "a command as another account whose check names no folder runs in /, not in root's working
     directory": block `owner` on the passing seat, its two 5.23 `find` runs (one per project) and its other commands
     behind `runuser`, each in `/`;
   - the Polish summary follows (five sentences).

## Proof

| Command | Exit | Result |
|---|---|---|
| `node --test adrian-rebuild/tools/test-seat-check.mjs` (AC-1) | 0 | tests 264, pass 264, fail 0 |
| `npx biome check --error-on-warnings adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs` (AC-3) | 0 | "Checked 2 files … No fixes applied." |
| `node adrian-rebuild/tools/check.mjs` (AC-4) | 0 | "0 errors" |
| `npx tsc --noEmit` | 0 | — |

The main session ran AC-1, AC-3 and AC-4 again with the same results. The full gate (`npm run check`) does not run
the rebuild's tools, so the ticket's criteria are the proof, as for the earlier `Tools:` commits.

## Fails before

On a copy of `bca9775` (`git archive HEAD` extracted to a temporary folder outside the repository) with only the new
`test-seat-check.mjs` over it (the implementer's run; the main session ran both commands again on its own extract,
with the same results: 1 of 1 and 201 of 264 failed):

- `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 1, tests 264, pass 63, fail 201: every test whose
  seat has another account answer a command with no folder gets the fake's exit 127, `fake: no answer for agents@-
  …`, among them "owner: every check passes on a seat that holds what the block's steps leave", with
  `FAIL 5.23 alpha: the agents' account reads every entry of its copy and writes none: find exited 127: fake: no
  answer for agents@- find /var/lib/limen/published/a44cae1fd4f4/ ( ! -readable -o -writable ) -print -quit` (and
  the same for beta), the fake's form of the seat's "Failed to restore initial working directory: /root".
- `node --test --test-name-pattern="runs in /, not in root" adrian-rebuild/tools/test-seat-check.mjs` → exit 1, fail
  1; the 11 commands of block `owner` behind `runuser` are asked with no folder:

  ```
  + 'agents@undefined git -C /srv/alpha rev-parse --verify -q refs/heads/main',
  + 'agents@undefined git -C /srv/beta rev-parse --verify -q refs/heads/main',
  + 'agents@undefined git -C /srv/alpha ls-remote origin refs/heads/main',
  + 'agents@undefined git -C /srv/beta ls-remote origin refs/heads/main',
  + 'agents@undefined test -r /var/lib/limen/published',
  + 'agents@undefined test -r /var/lib/limen/published/a44cae1fd4f4.state',
  + 'agents@undefined test -r /var/lib/limen/published/03d1e9e4f836.state',
  + 'agents@undefined find /var/lib/limen/published/a44cae1fd4f4/ ( ! -readable -o -writable ) -print -quit',
  + 'agents@undefined find /var/lib/limen/published/03d1e9e4f836/ ( ! -readable -o -writable ) -print -quit',
  + 'agents@undefined gh api repos/example/alpha/actions/runs -q .total_count',
  + 'agents@undefined gh api repos/example/beta/actions/runs -q .total_count'
  - []
  ```
- The same copy with `bca9775`'s own test file: tests 263, pass 263, so the 201 failures come from the new fixtures
  meeting the old tool.
- After the change, in the working tree: tests 264, pass 264.

## Deviations from the ticket

- Beyond Change 1's "where it describes how commands run", the tool's Polish summary also had its state line
  corrected: it said the tool had not run on the seat, and `plan.md` → `## State` records blocks `deploy`, `before`,
  `owner` and `engine` run on 2026-12-03.

## Open points

1. The seat runs the copy of `a0.5.0` in `/opt/limen` until the next deployment, so each block still runs from `/`
   until then (the ticket's `## Out of scope`). The seat proof of the fix, block `owner` run from `/root` with 5.23's
   `find` passing, waits for that deployment; no metric of `plan.md` → `## Measurement` covers the rebuild's own
   tools, so no M-NN applies.
