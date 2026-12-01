<!-- PL: Ticket R-057 (A-003, A-062, A-063, A-018; D-164, D-170): poller GitHuba przestaje pisać w drzewie workera
(koniec kopii claimów i blokady w `.limen/github/`), trzyma claimy, czytelną kopię bez nonce'a, blokadę i przypiętą
przez roota tożsamość repo we własnym stanie, nie uruchamia gita w drzewie workera, a PR z forka do recenzji przechodzi
tylko wtedy, gdy autor ma prawo zapisu. 15 otwartych punktów inwentarza rozstrzyga sesja główna w `## Decisions`.
Stan: napisany 1.12 przy `4b3f07c`, zaimplementowany w nocy; po rundzie 1 recenzji poprawki F1–F5 (Decision 11, z
dwiema domyślnymi decyzjami nocy do potwierdzenia), po rundzie 2 ostatnie poprawki F6–F10 (Decision 12) i poprawka
bramki (Decision 13); zamknięty w nocy po rundzie 3 (PASS). -->

# R-057 The GitHub poller keeps its own state and authorises fork pull requests

## Problem

The findings and their Decisions (`audit.md`; gate 2, `input/gate-2-decisions.md`):
- A-003, Decision `fix`: "A fork PR (head repo ≠ base) passes only if its author has `admin`, `maintain` or `write`;
  otherwise the doorbell refuses the review with a comment giving the reason. `Pull` carries the head repo."
- A-062, Decision `fix`: the claim mirror in `.limen/github/claims/` is cut and the poller's lock moves to its private
  state. A worker-side process can redirect the poller's writes (the lock and the nonce-free claim copies) into any
  directory the poller user can write.
- A-063, Decision `fix`: "The repo identity (`owner/repo`) is stored in the poller's private state at `github connect`;
  the poller never runs git in a worker tree; a test asserts the poller code calls no git on the checkout."
- A-018, Decision `fix`: the shared lock module covers `poll.lock`, and `limen github doctor` reports an abandoned lock.

Plan decisions (`plan.md` → `## Decisions`), quoted:
- D-164 (2026-11-30): "once the claim mirror in a project's `.limen/github/claims/` is cut (A-062), the agents' account
  reads a claim from the poller's per-project state directory, which stays poller-owned and becomes readable, not
  writable, for the `limen-github` group (directory 0750, readable claim 0640); the poller writes each claim twice
  there, the full one 0600 with its outcome nonce and a readable one 0640 without it; the poll lock moves into the
  poller's private state, and `github disconnect` waits for it only by reading it (at most 60 s, as today)."
- D-170 (2026-12-01): `github connect` runs as the agents' account, which cannot write the poller's state, and whatever
  the coordinator can do a job can do, so root pins the repo identity in the doorbell's setup step on the seat (today
  `docs/seat/github-setup.sh`): a file in the poller's per-project state; the poller refuses a project with no pin or
  whose `binding.repo` differs from it, and `limen github doctor` reports both. The doorbell is off by default (G1.10)
  and no poller runs on the seat.
- D-070 (1): R-092 converted the change commands to the runner "except `github poll`, whose state R-057 rewrites";
  `test/structure.test.ts:168-173`: "a ticket that rewrites one of these commands moves it onto the runner (D-070 (2))".
- D-052 (1): the six `LIMEN_GITHUB_*` names are registered exceptions of `src/config.ts` until R-059.

T-01 (a failure is named), T-25 (1) (one module for a policy), T-28 (4) (a change of mechanism starts with a test that
fails before it), T-29 (one mechanism per test), z. 14 (a guarantee in code, not in a writable file).

Facts: `adrian-rebuild/evidence/inventories/R-057.md`, read at `6e7f65a`; of its files only `docs/seat/README.md`
changed since (the watcher's lines, not the ones it cites), so every place holds at `4b3f07c`. `P` =
`src/integrations/github-poller.ts`, `C` = `src/integrations/github-claims.ts`, `R` =
`src/integrations/github-review.ts`, `D` = `src/integrations/github-doctor.ts`, `L` = `src/lock.ts`. The ones the
change rests on:
1. The mirror: `mirror()` `P:231-235` writes `{...claim, outcomeNonce: undefined}` to `claimPath` =
   `root/.limen/github/claims/<id>.json` (`R:15-17`) at 0660 after every `persist()` (`P:237-240`); the coordinator
   side reads it in `recordNoJobAnswer` (`C:147`), `handOffClaim` (`C:200`), `validateClaimJob` (`C:291`),
   `refuseHeldGate` (`C:360-372`), `HandoffGate.#removeStale` (`C:457-458`) and `doorbellStatus` (`C:579-586`), using
   `repo`, `id`, `pr`, `kind`, `base`, `baseRef`, `head`, `actor`, `url`, `title`, `body`, `discussion`, `command` and
   `job`. `connectDoorbell` makes `claims/` 0770 and sets `.limen/github` 2770 (`C:618-622`). App comments name the
   mirror path (`P:383`, `P:673`, `P:694`), refusals name `claimPath` (`C:292-296`, `C:364`, `C:370`), and
   `docs/remote.md:141`, `:144`, `:166`, `:170` describe the mirror, the lock and the state.
2. The private state: `LIMEN_GITHUB_STATE_DIR` (`src/config.ts:143`, read at `P:831`) must be absolute, a directory
   owned by the poller with `(mode & 0o077) === 0` (`P:832-839`); the per-project folder `join(stateDir,
   sha256(root))` and its `claims/` are made 0700 and checked the same way (`P:744-751`); it holds `claims/<id>.json`
   (0600), `cursor.json` and `issue-cursor.json` (0600); no identity file and no lock. Setup makes the state 0700
   (`docs/seat/github-setup.sh:81`), the home `/var/lib/limen-github` with no explicit mode (`:60`); the doctor
   requires `(mode & 0o077) === 0` with the default path `/var/lib/limen-github/state` (`D:30`, `D:307-316`); the
   literal `state` is allowed only in `D` and the setup script (`test/structure.test.ts:710-713`). The coordinator's
   account has no `LIMEN_GITHUB_STATE_DIR`.
3. The lock: `withPollLock` = `withLock({file: join(githubDir(root), "poll")}, op, {fileMode: 0o660})`
   (`P:761-763`), used by the poll (`P:752`) and by `disconnectDoorbell`, which removes `binding.json` and then takes
   the lock (`C:593-597`). `L` exports no read-only "held by a live owner" function (`readLock`, `abandoned` private,
   `L:355`, `L:372`); `processAlive` counts `EPERM` as alive (`src/platform/linux.ts:159-171`); only `L` may name a
   `.lock` literal (`test/structure.test.ts:583-588`, `:624`).
4. Git in the worker tree: the poller calls `originRepository(root, true)` (`-c safe.directory=<root>`, `R:21-37`) at
   `P:338`, `P:367` and `P:741`; `binding.repo` (worker-writable `binding.json`, `C:623-631`) scopes the installation
   token and every API path (`P:780`, `P:185-194`). No test covers the `foreign` flag or asserts that the poller runs
   no git.
5. Forks: `Pull` (`P:37-45`) has no `head.repo` and no `user`; `accept()` (`P:470-529`) checks the commenter's
   permission (`P:492`), the base repo (`P:503`) and the SHAs, and refuses silently; `authorized` accepts `admin`,
   `write`, `maintain` (`P:462-468`), but the collaborator-permission endpoint reports the legacy `permission`
   (`admin|write|read|none`, maintain as `write`, triage as `read`), so `maintain` never matches and the S10 fixture's
   `triage` (`test/s10-doorbell.test.ts:96`) is no real value. `reply()` posts once per claim and kind through a
   marker (`P:261-284`); the comment cursor advances only after `accept` returns (`P:809-812`). A review fetches the
   fork's head (`fetchPinnedReview`, `C:649-664`); a `work` request on a PR fetches nothing (`C:320`).
6. The doctor: `OK`/`FIX`/`SKIP` lines, any `FIX` fails it (`D:143-167`); it imports nothing from `L`, does not look
   into the per-project state and checks only the gids of `.limen/github` (`D:383-391`); no test calls it.
7. Leftovers of cut features: `LEFTOVERS` (`src/project/leftovers.ts:56-90`), listed by `limen status` and removed by
   `limen init --drop-leftovers`; the lock literal `.limen/picture/tick.lock` there is the lock-name scan's one
   exception (`test/structure.test.ts:586-588`).

## Change

1. Paths of the poller's state, one module (T-25 (1)): `R` (where the doorbell's paths live) exports the state root
   (`LIMEN_GITHUB_STATE_DIR` when set, the registered exception until R-059, else the default
   `/var/lib/limen-github/state`, moved from `D:30`), the per-project folder (`sha256` of the root, as `P:744`), the
   private claim, the readable claim, the pin and the poll lock. The poller, the coordinator side and the doctor use
   only these; the `JOB_NAME_EXCEPTIONS` entry of the `state` literal follows it.
2. The readable claim (D-164, A-062): `persist()` and the first write of a claim (`P:637-638`) write the private claim
   (0600, as today) and a readable copy without `outcomeNonce` in a sibling folder `readable/<id>.json` (0640), each
   atomically; `mirror()` and every write under `.limen/github/claims/` go. The readable copy keeps the fields the
   mirror keeps today (Decision 4). The coordinator readers of Fact 1 read the readable copy; `github status` lists
   `readable/`. A missing readable copy refuses as `GITHUB_NO_CLAIM` does today, naming the claim id, not a path.
3. Modes (D-164; Decision 3): the per-project folder 0750 and `readable/` 0750, group `limen-github`; `claims/`
   stays 0700; files: the private claim and cursors 0600, the readable copy and the poll lock 0640. The poller sets
   the modes of the folders it owns on each pass and refuses a state root or per-project folder with group write or
   any bit for others; it accepts a state root of 0700 or 0710. The setup script makes the home
   `/var/lib/limen-github` and the state root 0710. The doctor checks the same modes.
4. The repo pin (D-170, A-063): a file `repo` in the per-project folder holding `owner/repo`, root-owned, group
   `limen-github`, 0640, written only by the setup script (a root input naming each project's root and repo). The
   poller reads it before any API call of the project: no pin, or a `binding.repo` that differs (case-insensitive),
   skips the project with a journal line naming which; the token and every API path use the pin. The three
   `originRepository(root, true)` calls of the poller go (`P:338` and `P:367` compare the claim with the pin, `P:741`
   the binding with the pin), and `originRepository` loses its `foreign` parameter. `github connect` refuses when a
   pin exists and differs from `origin`, and says when no pin exists yet that the doorbell waits for root's pin.
5. The poll lock (D-164, A-018): `withPollLock` takes `poll.lock` in the per-project folder at 0640. `L` exports a
   read-only wait for a lock held by a live owner, bounded by the module's wait (60 s, `LOCK_TIMEOUT`), reusing its
   own reading of an abandoned owner; `github disconnect` removes `binding.json` and then only waits with it, writing
   nothing in the poller's state.
6. Forks (A-003): `Pull` carries `user.login` and `head.repo` (nullable, `full_name`). For a review request on a pull
   whose `head.repo` is null or differs from `base.repo` (case-insensitive), the pull's author must pass
   `authorized`; otherwise the poller creates the claim with a refusal receipt and posts the reason through `reply()`
   as its terminal comment, so a retried poll posts it once; no handoff. `authorized` accepts `admin` and `write` (the
   legacy values that cover maintain), and the S10 fixture's `triage` becomes `read`. A `work` request is not checked
   for forks (Decision 6).
7. The project side after the cut: `connectDoorbell` makes no `claims/` and sets `.limen/github` 2750; the doctor
   checks that it is not group-writable. `LEFTOVERS` gains `.limen/github/claims` and `.limen/github/poll.lock`
   (feature "the claim mirror (R-057)"), the second with its `LOCK_NAME_EXCEPTIONS` entry.
8. The doctor (A-018, D-170): lines for the pin of each registered project (present, matching the binding), the
   per-project state's modes, and the poll lock (free, held by a live poller, or abandoned and taken over by the next
   poll, an `OK` line that names it); the "private poller state" line checks the root's 0710 or 0700.
9. `github poll` moves onto the runner of `src/operation.ts` (validation of the config, the state root and each
   project's pin before the first write; D-070) and leaves `OUTSIDE_RUNNER`; `connect`, `disconnect`, `deliver` and
   `resolve` stay there for R-082.
10. Texts: the App comments name `limen github status` on the seat, not a path; the refusals of Fact 1 name the claim
    id; `C:349-350`'s comment and `docs/remote.md` (`:141`, `:144`, `:166`, `:170`) describe the readable copy, the
    modes, the lock in the private state and the pin; `docs/seat/agent-setup.md` phase 12 names the pin input.
11. Tests (each fails at `HEAD` where it checks a changed mechanism): the readable copy written beside the private
    one, without the nonce, at 0640, and nothing written under `.limen/github/` by a poll; each coordinator reader
    reading the readable copy; the modes made and refused; an unpinned and a mismatched project skipped with no API
    call; a structure scan that `P` names neither `originRepository` nor a `git` spawn (A-063); disconnect waiting on a
    live lock without writing and passing an abandoned one; the lock wait of `L` (live, abandoned, timeout); a fork
    review by an author without write refused with one comment across two polls, by an author with write handed off,
    a deleted fork refused; `work` on a fork unchanged; `connect` with a mismatched pin refused; the new `LEFTOVERS`
    entries; the doctor's new checks as functions; an existing state at today's modes (0700 folders, no readable
    copies) migrated by one poll.

## Out of scope

- What the coordinator is shown of a claim, `limen github show <claim>` and text from authors without write (A-007,
  R-058); the readable copy keeps today's fields.
- The nonce in the argv of `sudo … github deliver` (Decision 7).
- The setup script's move to TypeScript and what replaces `poller.env` (R-059).
- `connect`, `disconnect`, `deliver` and `resolve` on the runner (R-082).

## Acceptance

- AC-1: `node --test test/integrations/github-poller.test.ts` → exit 0.
- AC-2: `node --test test/s10-doorbell.test.ts` → exit 0.
- AC-3: `node --test test/cli/github.test.ts` → exit 0.
- AC-4: `node --test test/integrations/github-claims.test.ts` → exit 0.
- AC-5: `node --test test/lock.test.ts` → exit 0.
- AC-6: `node --test test/structure.test.ts` → exit 0.
- AC-7: `node --test test/project/leftovers.test.ts` → exit 0.
- AC-8: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-057.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-9: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-057.gate` → exit 0.
- AC-10: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-11: `git grep -n -e '.limen/github/claims' -e 'safe.directory' -- src/integrations/github-poller.ts
  src/integrations/github-review.ts src/integrations/github-claims.ts docs/remote.md` → exit 1.
- AC-12 (judgment): the poller writes nothing in a worker tree and runs no git there; the agents' account can read a
  readable claim and the lock but write nothing in the poller's state; the identity comes only from root's pin; a
  fork review by an author without write is refused once with its reason; the existing state migrates in one poll.

## Migration

- The poller's state: one poll sets the modes of the folders the poller owns and writes the readable copy of every
  claim it reconciles; tested on a fixture state at today's modes (Change 11).
- The project side: `.limen/github/claims/` and `poll.lock` become `LEFTOVERS`, listed by `limen status` and removed by
  `limen init --drop-leftovers` (tested); `connect` sets 2750 at its next run.
- The pin: no automatic migration, by D-170 (root states the identity): an unpinned project is skipped and the doctor
  names it; the setup script's pin input, step 5.17. No project on the seat has the doorbell connected.

## Risk

- A connected project waits silently for root's pin until the doctor is read; `connect` says so.
- A refused fork claim keeps its id in `claims/`, so a later comment on the same pull is a new claim, as today.
- The nonce stays in the argv of `github deliver` and in the coordinator's prompt (Decision 7).

## Rollback

`git revert $(git log --format=%H --grep='^R-057:' adrian-rebuild --)`; the poller then writes the mirror again and
reads `binding.repo` with git; a pin file and readable copies left in the state are ignored, and the state root's 0710
is refused by the older poller until setup's 0700 is applied again.

## Decisions

Settled when the ticket was written (2026-12-01, by day; the main session's readings of the inventory's §11, each
from the sources named):
1. §11.1 The coordinator side learns the state path from one module, from the registered exception when set (tests)
   and the default otherwise (D-052 (1), T-25 (1)); the coordinator's account sets no `LIMEN_*` (D-052 (2)), so on the
   seat it reads the default the setup script uses.
2. §11.2 The pin: D-170. A reconnect to another repo needs root to change the pin.
3. §11.3 The state root and the home are 0710: the group traverses to its project's folder without listing the other
   projects' hashes (least privilege, priority 1); setup sets them, the poller accepts 0700 or 0710 and sets only the
   folders it owns.
4. §11.4 The readable copy lives in `readable/`, a sibling of `claims/`, so the poller's listing of `claims/` (its
   authority, `P:781-789`) never meets it; it keeps the mirror's fields, since what the coordinator sees is A-007's
   (R-058).
5. §11.6, §11.7 A read-only wait in `L` keeps the lock's rules in one module; an abandoned lock is an `OK` line that
   names it, since the next poll takes it over (`L:247-253`) and a `FIX` would fail the doctor for a state that heals
   itself; step 5.17 reads that line.
6. §11.8, §11.9, §11.10 The refusal is a claim with a refusal receipt, so it uses `reply()`'s one idempotent path; it
   covers reviews only, because A-003's Decision names the review and a `work` request fetches nothing from the fork;
   the author is the pull's (`user.login`), the commenter being checked already; a deleted fork counts as a fork (fail
   closed); `permission` with `admin` and `write` covers maintain.
7. §11.5 The nonce in argv is not changed: the coordinator gets the same nonce in its prompt (`C:557`), which its own
   account's files keep, so a job of that account reads it either way; other accounts that see argv cannot write the
   outcome file (`.limen/github/outcomes/`, group `limen-github`).
8. §11.11, §11.12 Leftovers through the existing registry; the poller migrates its own state in one pass, since the
   worker side cannot chmod it.
9. §11.13 Texts name no worker-tree path; §11.14 `github status` moves with the readers, since the mirror it reads is
   cut; R-058 keeps `show` and the fields.
10. §11.15 `github poll` moves onto the runner (D-070 (1) left it to R-057); the others change by a line or two and
    stay for R-082. §11.16 The A-063 test is a structure scan; `spawnSync("id")` and `moduleOn` stay (no git).

At `ef02c7b` (2026-12-01, night run, protocol step 2): of the cited files only `src/config.ts` and `docs/remote.md`
changed since `4b3f07c`, both by R-048: `LIMEN_GITHUB_STATE_DIR` sits eight lines lower in `src/config.ts` than Fact 2
says (R-048's two test knobs sit above it), and `docs/remote.md` changed only at its line 183; every other place of
the facts holds.

Review round 1 (2026-12-01, night; `review.md` → Round 1):
11. Findings to fix, for a fresh `rebuild-implementer`:
    - F1 (note 1): the new poll mechanism tests (the fork refusal, the deleted fork, the fork handed off, the two pin
      skips, the readable copy, the folder modes) use a state root of 0700, which both the `HEAD` poller and the new
      one accept, so each fails at `HEAD` for its own mechanism; one test of its own shows that the new poller accepts
      a root of 0710 (and the existing refusal test keeps a root its group may read).
    - F2 (note 2): a test of `GITHUB_PIN`: a pin file that holds no `owner/repo` fails as the code says.
    - F3 (note 3): `github review` and `github work` refuse, before the claim's handoff gate, a claim whose receipt is
      the poller's refusal (`refused: …`), naming the claim id and that the poller refused it, with exit 1; a test
      for each command, leaving the snapshot identical; their registry entries declare the code.
    - F4 (note 4): `github connect` and `github disconnect` read the poller's per-project state (the pin, the lock) in
      their validation, before any write; an unreadable state fails as an environment failure (exit 4) that names
      the folder and says root runs the doorbell's setup step again (0710); a test for each, `disconnect` keeping
      `binding.json`.
    - F5 (note 6): the connect success test becomes two: 2750 with no `claims/` (A-062), and the line that the
      doorbell waits for root's pin (D-170).
    `outcome.md` follows (Done, Proof, `## Fails before` with the implementer's runs, Deviations, Open points 2 and 3).
    Night defaults, for Adrian to confirm in the morning (D-054 (2)):
    - (b) Deviation 6 kept: every comment request on a fork's pull whose author cannot write is refused, `work`
      included, since the poller cannot tell the coordinator's later choice; this replaces Decision 6's "a `work`
      request is not checked for forks", whose premise does not hold.
    - (c) F3's code is `GITHUB_CLAIM_REFUSED` (class 1, beside `GITHUB_CLAIM_MISMATCH`); F4 uses `GITHUB_STATE`
      (class 4, environment) unless an existing code already names an unreadable poller state, in which case it uses
      that one and `outcome.md` says which.

Review round 2 (2026-12-01, night; `review.md` → Round 2), the last round of fixes:
12. Findings to fix, for a fresh `rebuild-implementer`:
    - F6 (note 1): the comment that says F3's refusal "holds on every path" states its limit instead: it holds for
      every reader of the default state, and while the registered exception `LIMEN_GITHUB_STATE_DIR` lasts, a process
      that sets it reads another state (R-126 replaces the six `LIMEN_GITHUB_*` exceptions, D-174).
    - F7 (note 2): the test "GITHUB_NO_CLAIM: … names the claim and no path" rejects any path in the message (the
      mirror's as well as the state's), so it fails at `HEAD`.
    - F8 (note 3): `github status`, `resolve`, `deliver`, `review` and `work` read the poller's state through
      `fromPollerState`, so an unreadable state fails each with `GITHUB_STATE` (exit 4) before its first write; tests
      as the registry's rules require, and the registry entries declare the code.
    - F9 (note 4): the App's refusal reply on a fork's pull says that such a pull is handed on only when its author can
      write, as the code does under night default (b).
    - F10 (note 5): the texts this ticket adds (`GITHUB_STATE`, `GITHUB_CLAIM_REFUSED`, the pin's lines) say "the
      GitHub module", not "doorbell" (T-18); older texts stay.
    `outcome.md` follows (Done, Proof, `## Fails before` with the implementer's runs, Deviations, Open points).
13. The main session's gate after F6–F10 (2026-12-01, night; protocol step 4) → exit 1, tests 1713, pass 1712, fail 1,
    a deterministic failure of the change, not a flaky test (F6's new comment names the prefix of the six exceptions):
    ```
    test at test/config.test.ts:67:1
    ✖ T-03: in src/, hook/, bin/ and seat/ only src/config.ts reads the environment by a Limen name, and every LIMEN_ name is registered
      + [
      +   'src/integrations/github-review.ts:154: unregistered LIMEN_GITHUB_'
      + ]
      - []
    ```
    For a fresh `rebuild-implementer`: F6's comment names the exceptions without a `LIMEN_` token that the T-03 scan
    reads as a name (for instance "the six registered GitHub exceptions", or the one registered name
    `LIMEN_GITHUB_STATE_DIR` in full); `node --test test/config.test.ts` joins the runs of its scope.

Confirmed by Adrian on 2026-12-01 (D-176): the night's defaults of Decision 11 (b) and (c) stand.
