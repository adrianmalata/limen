<!-- PL: Ticket R-153 (A-014, A-030, T-03, T-19, D-210, D-214): `limen init` bez pytań zapisuje pliki właściciela
`.agents/limen/limits.json` (`maxJobs` 1, wszystkie moduły wyłączone) i `.agents/limen/routes.json` (propozycje tras
koordynatora, workera, recenzenta i keepera), wypisuje każdą wartość i każe je sprawdzić przed commitem; istniejącego
pliku nie nadpisuje. Zapis rejestru projektów zachowuje jego ACL, a linia 3 szablonu `spec/vision.md` dostaje tekst
wybrany przez Adriana. Stan: napisany 4.12 przez `limen-rebuild-76` z inwentarza `evidence/inventories/R-062.md` (§3,
punkty otwarte 1, 4–6, 20–24) i odpowiedzi Adriana na arkusz wariantów (D-214), sprawdzony przy `3fe4c96`; w nocy
4/5.12 doszły decyzja 7 (domyślna nocy: cytaty w `seat-check.mjs`) i 8 (neutralne konto w teście), ticket zamknięty. -->

# R-153 `limen init` writes the owner settings it proposes in `limits.json` and `routes.json`

## Problem

Sources (`evidence/inventories/R-062.md` §0 and §3, read-only inventory at effort `high`, `3cb3e0a`; facts checked again
at `3fe4c96`, after R-062 and R-152):
- A-014 (high), Decision: "fix — `maxJobs` in `.agents/limen/limits.json`, default 1; … `limen init` asks for
  `maxJobs`, the module switches, the round limit, the routes and the project gate command; without a terminal it
  requires explicit flags."
- A-030 (medium), Decision: "Routes file `.agents/limen/routes.json` (owner file): per role … provider, model,
  reasoning level, timeout. `limen init` asks for them. … Default timeouts (proposed by `limen init`): worker 90 min,
  reviewer 60 min, model keeper 15 min, scout/researcher/judge 45 min."
- T-03: settings "come only from the owner files of the published copy (`limits.json`, `routes.json`)"; "A setting that
  `limen init` asks for and that has no value makes the command refuse, naming the file and the field; there is no
  silent default."
- T-19 (5): "The Modules header names the mechanism: \"Modules: off by default; the owner switches them on (limen init,
  or limits.json via owner channel)\"". D-122 (1): the header names `limen init` "in the ticket that brings" it, and the
  help "says only what is true now".
- D-210 (3): "R-153 (M, `pair`, `day-after`, after R-062 and R-152): `limen init` asks for the settings and writes both
  files (with flags when no terminal answers), keeps the registry's ACL (D-107), the help header of D-122 (1) and
  `templates/spec/vision.md` line 3 (R-114 OP 2)".
- D-107 (the note of R-062 under `## Tickets`, now R-153's by D-210): "`limen init` rewrites the registry with
  `atomicWrite`, which drops the alerts' ACL until root installs again (a registry writer that keeps the file's ACL)".
- D-214 (Adrian, 2026-12-04, on this ticket's variants sheet): "R-153 1 (b): `limen init` asks nothing and writes
  `limits.json` and `routes.json` with its proposals, prints each value, and its `next` says to check both files
  before the commit (this amends A-014's and A-030's \"asks\"); R-153 2 (b): `templates/spec/vision.md` line 3 reads
  \"> Every coordinator session holds this file whole, cut at 1000 lines: keep each item high-signal and move
  supporting history to feature notes.\"" Every point the sheet listed as settled by the sources stands (D-183).

Facts at `3fe4c96`:
- `src/project/setup.ts:67-96`: `initialize` copies the templates only when absent (`atomicWrite(..., {exclusive:
  true})`, a `created` or `kept` line each), makes `.limen/jobs`, registers the project and adds `/.limen/` to
  `.gitignore`; it writes no `limits.json` and no `routes.json`. Its last line (`:55-57`): "next: write spec/vision.md
  and .agents/limen/styleguide.md and commit them; Limen reads them, and .agents/limen/limits.json, only from the
  published copy the owner channel writes after it publishes main; then start a coordinator for this folder
  (docs/setup.md)". No line of setup reads a terminal.
- Since R-062 and R-152 every job start refuses with `LIMITS_FIELD` while the copy's `limits.json` sets no valid
  `maxJobs`, and with `ROUTE_MISSING` (the coordinator's start with `COORDINATOR_ROUTE`) while its `routes.json` lacks
  the role's entry (`src/project/limits.ts`, `src/project/routes.ts`: `ROUTE_ROLES` = coordinator, worker, reviewer,
  keeper, researcher, judge, quality; the coordinator's fields `provider`, `model`, `thinking`, a job role's also
  `timeout` in the `--timeout` form). `MODULES` (`src/project/modules.ts:16`): github, group, picture, workspace,
  research, quality, each a boolean under `modules`.
- `src/project/seat.ts:21-33`: `updateRegisteredProjects` rewrites `~/.limen/projects` with `atomicWrite`, a temp and a
  rename (`src/atomic-write.ts`), so the new file has none of the old one's ACL. Its callers: `registerProject` (init)
  and the seat sweep (`src/runtime/sweeping.ts:189`, which drops a missing project). Three root installs grant `r--` on
  each registry by ACL: the alerts (`seat/alerts.ts:882-890`), the GitHub setup (`seat/github-setup.ts:588`) and the
  owner channel (`seat/owner-channel.ts:1372-1381`); `docs/seat/agent-setup.md:187` tells root to install again after
  each `limen init`. Only `src/platform/linux.ts` runs the platform's programs (its header, `test/structure.test.ts`).
- `src/registry.ts:119-124`: the comment of `MODULES_HEADER` says "R-062 adds `limen init`"; the header reads "Modules:
  off by default; the owner switches them on in limits.json through the owner channel".
- `templates/spec/vision.md:3`: "> Human-owned durable intent for every role. Keep this file at or below 1000 lines. The
  injected copy is capped at 1000 lines; …", which says "Human-owned" again beside the owner files' rule (R-114 OP 2).

## Change

1. `src/project/setup.ts`: `limen init` (a Git repository, not `limen workspace init`) writes two owner files after
   `.agents/limen/styleguide.md`, each only when nothing is at its path, as the templates are (`atomicWrite` with
   `exclusive: true`), and asks nothing (D-214 1 (b)):
   - `.agents/limen/limits.json`: `{"maxJobs": 1, "modules": {<each of MODULES>: false}}`;
   - `.agents/limen/routes.json`: `coordinator` `{"provider": "pi-claude", "model": "claude-opus-5-5", "thinking":
     "high"}`, `worker` the same with `"thinking": "high", "timeout": "90m"`, `reviewer` with `"thinking": "xhigh",
     "timeout": "60m"`, `keeper` with `"thinking": "medium", "timeout": "15m"`, in that order;
   both as `JSON.stringify(value, null, 2)` and a final newline. The proposals are constants of the module, and each
   printed value is read from them, so the line cannot say other than the file:
   - `created .agents/limen/limits.json (maxJobs 1, every module off)`;
   - `created .agents/limen/routes.json (pi-claude/claude-opus-5-5: coordinator high, worker high 90m, reviewer xhigh
     60m, keeper medium 15m)`;
   - a file already there: `kept .agents/limen/limits.json`, `kept .agents/limen/routes.json`, and not a byte of it
     changes (AU-213).
   It writes no `testLineCap`, no gate command, no round limit and no other role (Decision 2). The `next` line reads:
   "next: check .agents/limen/limits.json and .agents/limen/routes.json, write spec/vision.md and
   .agents/limen/styleguide.md, and commit them; Limen reads all four only from the published copy the owner channel
   writes after it publishes main; then start a coordinator for this folder (docs/setup.md)".
2. The registry keeps its ACL (D-107, D-210 (3); Decision 3): a method of the platform adapter
   (`src/platform/platform.ts`, `src/platform/linux.ts`) copies a file's access ACL onto another, `getfacl -cp
   <source>` piped into `setfacl -P --set-file=- <target>`; `updateRegisteredProjects` (`src/project/seat.ts`) has it
   copy the registry's ACL onto the temp before the rename (an `atomicWrite` option or hook that runs on the temp
   before its rename, in `src/atomic-write.ts`), so `limen init` and the seat sweep keep the alerts', the poller's and
   the owner channel's `r--`. No registry yet: nothing to copy. `getfacl` not installed (ENOENT): the write goes on
   without it, since no install of Limen set an ACL there (each runs `setfacl` of the same package). `getfacl` or
   `setfacl` exits non-zero: the temp is removed, the registry is unchanged, and the write fails with the program's
   message.
3. `src/registry.ts`: the comment of `MODULES_HEADER` says that `limen init` writes every module off and the owner
   switches one on in `limits.json` through the owner channel's `land-owner`; the header's text stays, which is true
   (Decision 4), so the golden help does not change.
4. `templates/spec/vision.md` line 3 reads exactly: "> Every coordinator session holds this file whole, cut at 1000
   lines: keep each item high-signal and move supporting history to feature notes." (D-214 2 (b)).
5. Tests: `test/cli/init.test.ts` (both files written with the exact text and lines; a rerun keeps both, byte for byte,
   with `kept` lines; a file there before is kept while the other is created; the written files read by
   `src/project/limits.ts` and `src/project/routes.ts` as a published copy give `maxJobs` 1, no module on, the four
   routes and no ignored entry; the exact `next` line); `test/project/seat.test.ts` (with fake `getfacl` and `setfacl`
   first on PATH: the registry's ACL text reaches `setfacl` for the temp before the rename; without `getfacl` on PATH
   the write succeeds; a failing `setfacl` leaves the registry as it was and no temp). A test that pins the vision
   template's line 3, if one does, follows it.
6. Docs: `docs/setup.md` (the quick start: check the two files `limen init` wrote; "What `limen init` does" gains the
   owner settings; the line that sets the worker and reviewer models "with the agent in `spec/build.md`" says they come
   from `routes.json`), `docs/seat/agent-setup.md` (phase 5's `git status` lists the two files; the note of `:187`: the
   registry keeps its ACL, and a new project's own folders still need the installs again; phase 7: the HUMAN checks
   the `routes.json` that `limen init` wrote instead of writing one).
7. `adrian-rebuild/tools/seat-check.mjs`: the two comments that cite the lines of literals this change moves follow
   them (Decision 7, a night default).

## Out of scope

- Init's untyped refusals (`setup.ts:24,36,48,63`, the registry's `refuses: []`): R-082.
- A gate command (R-063), the round limit (R-069), quality's N (R-079): each ticket adds its field and decides whether
  init writes it (D-122 (1): init says only what is true now).
- `keeper` leaves the proposals when R-066 cuts the keeper (its ticket).
- The grants of a new project's own folders: root's installs, as now (`docs/seat/agent-setup.md`).
- `limen workspace init`: a workspace has no published copy, so its settings files would reach no reader
  (`docs/setup.md` → Adjacent-repository workspaces).

## Acceptance

- AC-1: `node --test test/cli/init.test.ts test/project/seat.test.ts test/atomic-write.test.ts test/help.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-153.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-153.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5: `git grep -n -e 'Human-owned durable intent' -e 'R-062 adds' -- templates/spec/vision.md src/registry.ts` →
  exit 1 (exit 0 at `3fe4c96`).
- AC-6 (judgment): `limen init` asks nothing, reads no flag for a setting, and prints each value it writes; a file
  already there keeps every byte; the files it writes pass both readers with no ignored entry; no registry write drops
  the file's ACL, and none succeeds while its ACL copy failed.

## Migration

None: no format changes. A project that has both files (each project from `## Deployment` 6.0) gets two `kept` lines
from a rerun. On the seat, step 6.1 runs `limen init` in a new scratch checkout and checks the registry's ACL after it.

## Risk

- A proposal the owner commits unchecked runs every job on `pi-claude/claude-opus-5-5`; the `created` lines and `next`
  name both files, and the file passes through the owner's commit and, later, `land-owner` (D-182 (3)).
- `getfacl` and `setfacl` run on each registry write (init of a new project, a sweep that drops one): two short
  programs on a rare path. A machine without the `acl` package writes as today.
- The ACL copy is tested with fake programs here; the real `acl` tools only on the seat (step 6.1).

## Rollback

`git revert $(git log --format=%H --grep='^R-153:' adrian-rebuild --)`. Files that `limen init` wrote stay in the
projects as owner files, which the readers read as before.

## Decisions

From Adrian's answers to the variants sheet (D-214, 2026-12-04, "wszystko zgodnie z rekomendacjami"; the sheet:
`/tmp/claude-1000/s/611066854767/scratchpad/sheets/R-153.md`, sent by `limen-rebuild-75`):
- 2026-12-04 (1) D-214, R-153 1 (b): `limen init` asks nothing; it writes `limits.json` and `routes.json` with its
  proposals, prints each value, and its `next` says to check both files before the commit; one behaviour with and
  without a terminal (as A-012 for land), so no flags and no exit 2 for a missing one. This amends A-014's and
  A-030's "asks" and D-210 (3)'s "asks … with flags when no terminal answers".
- 2026-12-04 (2) D-214, settled by the sources as the sheet listed them (D-183): init writes only `maxJobs`, `modules`
  (all off) and the routes of `coordinator`, `worker`, `reviewer` and `keeper` (the gate command, the round limit and
  quality's N belong to R-063, R-069 and R-079; D-122 (1); T-03); no `testLineCap` (optional, T-11); the proposals are
  `pi-claude/claude-opus-5-5` with the levels of `docs/setup.md` and A-030's times; a rerun keeps an existing file
  (`kept`, AU-213), and `limen migrate --dry-run` names what a published copy lacks; the files reach the copy through
  the owner's commit and `land-owner` (D-182 (3)); init's untyped refusals stay for R-082; the registry write keeps
  its ACL (D-107).
- 2026-12-04 (3) Settled by `limen-rebuild-76` under D-183 (Adrian's to overturn), the registry's ACL (inventory open
  point 20): the writer copies the old file's access ACL onto the temp before the rename. Why: it keeps the narrowest
  grant (each account's `r--` on that file only) and the atomic write (T-25 (1)). Rejected: a default ACL on
  `~/.limen/` (every new file there, the coordinator sessions and the usage file among them, would become readable to
  three service accounts); a world-readable registry (its read would then rest on the home's mode); a write in place
  (a crash leaves the registry cut, A-022).
- 2026-12-04 (4) Settled by `limen-rebuild-76` under D-183 (D-122 (1) applied to D-214 1 (b)): the Modules header stays
  "Modules: off by default; the owner switches them on in limits.json through the owner channel", since `limen init`
  switches no module on; T-19 (5)'s "(limen init, or …)" holds no longer, which `taste.md` → T-19 records.
- 2026-12-04 (5) D-214, R-153 2 (b): `templates/spec/vision.md` line 3 is the text of Change 4.
- 2026-12-04 (6) D-054 (3): the ticket stays `pair`; with these answers its `Run` is `night`.
- 2026-12-05 (7) Night default, for Adrian to confirm in the morning (D-054 (2) (b)): the gate after the implementer's
  `DONE`, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-153.gate` → exit 1: product tests
  2895/2895, `adrian-rebuild/tools` 721 of 722, the failure `adrian-rebuild/tools/test-seat-check.mjs:3022` "F10: a
  literal the module copies from another file stands on the line its comment cites there", actual `['LIMEN_HOME cites
  src/project/seat.ts:10', 'BOOT_ID_FILE cites src/platform/linux.ts:700']`, expected `[]`. The change moved the two
  literals: `seatDir`'s `.limen` now stands at `src/project/seat.ts:12` and the boot id's path at
  `src/platform/linux.ts:730`. Fix: the two comments of `adrian-rebuild/tools/seat-check.mjs` (`:134`, `:138`) cite the
  new lines, in this ticket's commit (Change 7), as R-150's Decision 1 did for its case of `test-seat-check.mjs`; no
  other change. Made by a fresh `rebuild-implementer` (D-220 (4)). Why a night default: a citation the change itself
  moved, no taste, plan, format or security choice.
- 2026-12-05 (8) Review round 1 (`review.md`), the finding to fix, by a fresh `rebuild-implementer` (D-220 (4)): the
  ACL text of the fake `getfacl` in `test/project/seat.test.ts` (`:30`, the constant `ACL`) names the seat's alerts
  account, which D-085 keeps on the seat (gate 2 §0.5); it names a neutral account instead (for example `reader`), and
  every expectation that quotes it follows. No other change.
- 2026-12-05: Decision 7, a night default, confirmed by the main session under D-183 (as R-150's Decision 1: a
  ticket whose change moves a literal that `adrian-rebuild/tools/seat-check.mjs` cites fixes the citation in its own
  commit), Adrian's to overturn (D-222 (3)).
