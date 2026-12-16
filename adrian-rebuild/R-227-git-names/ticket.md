<!-- PL: Ticket R-227 (etap 9, część R-082 według D-269): jeden moduł `src/git-names.ts` trzyma wzorce identyfikatorów
obiektów Gita (40 albo 64 znaki, skrócone 7–40), wzorzec nazwy projektu i ref `refs/heads/main`, a ścieżka Node'a roota
ma jedną stałą `ROOT_NODE` (`src/platform/engine-install.ts`); kopie w `seat/`, `src/job/`, `src/project/`,
`src/integrations/` i `src/research/` czytają je stamtąd, a skan T-25 w `test/structure.test.ts` zabrania literałów
poza nimi (notatki N10 i N12, punkt otwarty 8 inwentarza). Każdy wywołujący przyjmuje to samo co dziś, z testem. Stan:
napisany 16.12 przy `610ffb19`, zamknięty 16.12 w czwartym przebiegu nocy D-273; decyzje 2–4 dopisały poprawki
narzędzia `adrian-rebuild/tools/seat-check.mjs` po bramce, a 3 i 4 to nocne decyzje domyślne do potwierdzenia przez
Adriana. -->

# R-227 One module holds Git's object-id and name patterns, `main`'s ref and root's Node path
Vision: V-1

## Problem

- T-25 (1) (`taste.md`): "Code with a guarantee or a policy … has exactly one module from its first use, named after its
  responsibility; its primitive is banned outside it by a scan in `npm run check`"; (3) "No grab-bag modules".
- D-269, quoted from `plan.md`: (1) the R-082 inventory's R-225–R-239 "with its titles, scopes and dependencies, each
  also on R-240"; (5) "The inventory's technical choices §4 1–9 stand as recommended … Its open points: … 8 R-227
  (T-25 (1))". §4 item 6: "one module named after its responsibility (e.g. Git object ids and names), exporting the SHA-1
  full id, the SHA-1-or-SHA-256 object id, the short-id range 7–40, the project name and `refs/heads/main`; each caller
  keeps what it accepts today (main watcher and read-only check: 40 or 64; deploy and record: 40), with a test per
  caller; plus a T-25 scan banning the literals elsewhere, like the ISO-time scan … Root's Node: the existing
  `ROOT_NODE` (`engine-install.ts:95`) is the one constant." Open point 8: "The SHA copies no note names (§1.3 end)
  and `planning.ts:9`'s job-id pattern: T-25 (1) covers them, the notes do not list them".
- `evidence/inventories/R-082.md` §7, row R-227: "new module; `seat/main-watch.ts`, `seat/deploy.ts`, `seat/units.ts`,
  `seat/egress.ts`, `seat/owner-channel.ts`, `seat/github-setup.ts`; `src/job/read-only.ts`, `record.ts`, `verdict.ts`,
  `prior-findings.ts`, `spec-only.ts`; `src/project/main-move.ts`, `project-wake.ts`, `owner-view.ts`,
  `published-copy.ts`, `git.ts`, `coverage-rule.ts`; `src/platform/systemd-units.ts`; `github-doctor.ts:61`,
  `github-poller.ts:597`, `github-review.ts:201`; `src/research/sources.ts`; T-25 scan"; N10 (patterns), N12 (patterns,
  `MAIN`, `ROOT_NODE`); 4(b)6; after R-225 and R-226 (the same seat files).
- The notes of `## Tickets` this ticket takes (the inventory's §0.2):
  - N10, its patterns part (the walks are R-228's): "the project-name and SHA patterns are still written in
    `seat/main-watch.ts`, `src/job/read-only.ts` and `seat/deploy.ts` … R-082 folds each policy into one module
    (T-25 (1)), … a module of the name and SHA patterns, with criteria for what the main watcher and the read-only check
    accept after the fold (R-055 OP 6)".
  - N12, its patterns, `MAIN` and `ROOT_NODE` part (`COORDINATOR_ROUTE`'s `next` was R-225's, `registerProject` is
    R-234's, the `biome.jsonc` override R-082's): "the record's validator keeps its own sha pattern, `REVIEW_SHA`
    (`src/job/record.ts`), beside the first-line pattern `FIRST` of `src/job/verdict.ts`, and `refs/heads/main` is the
    local constant `MAIN` … R-082's module of the name and SHA patterns … holds each once, and these files read it
    there. `ROOT_NODE` (`src/platform/engine-install.ts`) gives `/usr/bin/node` to `nodeWriter`'s refusal and to
    `COORDINATOR_START`, while `NODE` of `seat/github-setup.ts` and `src/platform/systemd-units.ts`, `seatDefaults` of
    `src/integrations/github-doctor.ts`, `ALERTS_RUN`, `OWNER_RUN` and `githubUnits` of `seat/units.ts`, `egressUnits`
    of `seat/egress.ts` and `HELPER` of `seat/owner-channel.ts` each write it again; R-082 makes them read the one
    constant (T-25 (1)), so a move of root's Node is one change."
- At `610ffb19`, as at the draft's `f6f5ca8b` (R-235 changed none of these files; string and regular-expression
  literals; comments not counted):
  - 40 or 64 hex: `OID` `seat/main-watch.ts:83`; `COMMIT` `src/job/read-only.ts:35` (local).
  - 40 hex: `COMMIT` `src/job/record.ts:665` (exported; imported by `src/research/requests.ts`,
    `src/project/check-records.ts`, `src/project/published-copy.ts`, `src/project/project-wake.ts`,
    `seat/owner-channel.ts`); `FULL_SHA` `seat/deploy.ts:30`; `REPLAYED` and `LANDED_OWNER`
    `src/project/coverage-rule.ts:26`, `:31` (a trailer and 40 hex); inline in `resolveCommit` `src/project/git.ts:317`,
    `threadOf` `src/integrations/github-poller.ts:597-598`, `matchedGithubJob` `src/integrations/github-review.ts:201`;
    `src/picture/picture-model.ts:834` (40 hex of either case).
  - 7–40 hex: `REVIEW_SHA` `src/job/record.ts:2013`; `FIRST` `src/job/verdict.ts:42`; `REPOSITORY_AT` and
    `REPOSITORY_FILE` `src/research/sources.ts:49`, `:53`; 12–40: `ASKED_SHA` `seat/owner-channel.ts:292`.
  - The project name: `PROJECT_NAME` `src/project/published-copy.ts:61` (exported; imported by
    `seat/owner-channel.ts`) and its copy `PROJECT` `seat/main-watch.ts:81`.
  - `"refs/heads/main"`: `MAIN` in `src/project/main-move.ts:27`, `src/job/prior-findings.ts:26`,
    `src/job/spec-only.ts:16`, `src/project/owner-view.ts:35`; `REMOTE_MAIN` in `seat/main-watch.ts:88` and
    `seat/owner-channel.ts:112`; inline in `holdHeader` `src/project/project-wake.ts:292`; in the generated hook's
    shell text `src/project/main-guard.ts:179`.
  - `"/usr/bin/node"`: `ROOT_NODE` `src/platform/engine-install.ts:95` (imported by
    `src/runtime/coordinator-registration.ts` and `src/runtime/engine.ts`); copies `NODE` `src/platform/systemd-units.ts:54`
    and `seat/github-setup.ts:68`, `seatDefaults.node` `src/integrations/github-doctor.ts:61`, `seat/units.ts` (`ALERTS_RUN`
    `:36`, `OWNER_RUN` `:134`, `githubUnits` `:235`, `RESEARCH_RUN` `:268`, `RESEARCH_RUNNER` `:285`),
    `seat/egress.ts:211`, `HELPER` `seat/owner-channel.ts:104`.
  - The job id: `inheritedPlanning` `src/project/planning.ts:9` tests `/^[A-Za-z0-9._-]+$/` where `JOB_ID` of
    `src/job/id.ts:21` is the job id's one pattern.
  - `test/structure.test.ts`: the job-id scan (`:2226`) catches `{4}` and `{8}` only; the ISO-time scan (`:2274`) and
    the T-11 regex-digit scan (`visionAndDigits`, `:272`, which reads regular-expression literals and `RegExp` calls
    through the syntax tree) are the forms a new scan follows. No module of `src/` holds Git's id or ref patterns.
  - Tests: `test/seat/main-watch.test.ts` (31 tests) and `test/job/read-only.test.ts` (11) reach the patterns only
    through SHA-1 repositories, so no test feeds a 64-hex id or a malformed one; `test/seat/deploy.test.ts:389` refuses a
    short SHA.

## Change

1. **The module.** `src/git-names.ts` (Decision 1) holds, each once and named after what it accepts: the SHA-1 object
   id (40 hex), the object id of either hash (40 or 64 hex), the short id (7–40 hex), the text of each for patterns that
   embed it, the project name (`PROJECT_NAME`'s pattern) and `refs/heads/main`. Its header says what each caller accepts
   and why. It holds no I/O.
2. **The callers read it.** Every site of the facts above reads the module, and keeps what it accepts today: the main
   watcher and the read-only check 40 or 64; the record, deploy, the coverage trailers, `resolveCommit`, the poller and
   the review match 40; the record's review SHA, the verdict's first line and the research sources 7–40.
   `record.ts`'s `COMMIT` goes, its five importers and `adrian-rebuild/tools/seat-check.mjs` (Decision 2) read the
   module; `main-watch.ts`'s `PROJECT` goes; the
   `MAIN`/`REMOTE_MAIN` constants and the inline literal go, and `main-guard.ts`'s hook text interpolates the ref.
   Forms no other caller shares (`ASKED_SHA`'s 12–40, the held name's digits, Picture's either-case revision) either
   read the module or stay with a reason in the scan's exception list.
3. **Root's Node.** `ROOT_NODE` of `src/platform/engine-install.ts` is the one constant: `systemd-units.ts`,
   `github-setup.ts`, `github-doctor.ts`'s `seatDefaults.node`, `seat/units.ts`'s five unit commands, `seat/egress.ts`
   and `owner-channel.ts`'s `HELPER` read it. The units' text does not change.
4. **The job id (open point 8).** `inheritedPlanning` tests `JOB_ID` of `src/job/id.ts`; a job id of each form
   `JOB_ID` accepts keeps its inherited planning, and a value with a path separator or `..` is refused, as today.
5. **The scan.** A test of `test/structure.test.ts`, T-25's form (the ISO-time scan's shape, reading string, template
   and regular-expression literals through the syntax tree as `visionAndDigits` does, so comments do not count): in
   `src/`, `hook/`, `bin/` and `seat/`, outside `src/git-names.ts` no literal holds `[0-9a-f]{40}`, `[0-9a-f]{64}`,
   `[0-9a-f]{7,40}`, the project name's pattern or `refs/heads/main`, and outside `src/platform/engine-install.ts` none
   holds `/usr/bin/node`; an exception list names each kept site with its reason. Its self-test with a fixture shows
   that it finds each form, in a regular expression, a string and a template.
6. **Tests.** `test/git-names.test.ts`: each pattern accepts and refuses what its comment says (40 against 64 against
   short, upper case, a trailing newline). Per caller (N10's criteria, R-055 OP 6): the main watcher takes a 64-hex tip
   and refuses a malformed one; the read-only check takes a 40- and a 64-hex start and refuses others; deploy refuses a
   64-hex SHA as it refuses a short one; the planning inheritance refuses a path-like job id. Each test reaches the
   caller's own function (a unit test, or a SHA-256 repository by `git init --object-format=sha256`). The scan's test
   fails at the commit this ticket starts from.
7. The ratchets of `test/structure.test.ts` stay equal to their counts: a site this ticket removes lowers its baseline
   in this commit (R-240 Change 1, 2); none rises.

## Out of scope

- The walks of root ownership (N10's other part: `safeParents`, `privatePath`, `rootOnly`): R-228.
- The bare branch name `"main"` (`quality-window.ts`, `hold-step.ts`, `owner-step.ts`, `owner-view.ts:154`,
  `bin/limen-group-fixture.mjs`), a name passed to git, not the ref.
- Hex patterns that are no Git id: lock tokens, boot and run UUIDs, the research project id, the published copy's id,
  the job id's token (`src/job/id.ts`), the scanner's `HEXADECIMAL`.
- `registerProject`'s swallowed failure (R-234), the `biome.jsonc` override (R-082).

## Acceptance

- AC-1: `node --test test/git-names.test.ts test/seat/main-watch.test.ts test/job/read-only.test.ts test/seat/deploy.test.ts test/job/record.test.ts test/job/verdict.test.ts test/research/sources.test.ts test/project/coverage-rule.test.ts test/seat/units.test.ts test/seat/egress.test.ts test/seat/owner-channel.test.ts test/seat/github-setup.test.ts test/integrations/github-doctor.test.ts test/platform/systemd-units.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings src seat hook bin test` → exit 0.
- AC-5 (judgment): the scan's test fails at the commit this ticket starts from (the main session's `fails-before.mjs`
  run in `outcome.md` → `## Fails before`); every caller accepts what it accepted at that commit, which the reviewer
  checks site by site against the facts above; every exception of the scan has a reason.

## Migration

None: no file on disk, command or format changes; the patterns accept what they accepted.

## Risk

- A caller that silently widens or narrows what it accepts (40 against 64) changes which commits the main watcher, the
  read-only check or deploy take; Change 6's per-caller tests hold each.
- `seat/` tools import `src/platform/engine-install.ts` and `src/git-names.ts`; neither may import a module with a side
  effect at load (`seat/owner-channel.ts` already imports `src/job/record.ts`).

## Rollback

`git revert $(git log --format=%H --grep='^R-227:' adrian-rebuild --)`.

## Decisions

1. (2026-12-16, settled by `limen-rebuild-122` under D-183 and D-186, Adrian's to overturn; the inventory's §4 6,
   which D-269 (5) adopted) The module is `src/git-names.ts`: Git calls an object id an object name, and the module also
   holds a ref name and the repository's project name, so the name says what it holds (T-25 (1), (3)); it sits beside
   `src/boundary.ts` and `src/lock.ts`, since `seat/`, `src/job/`, `src/project/`, `src/integrations/` and
   `src/research/` read it. `ROOT_NODE` stays in `engine-install.ts`, where the engine's install owns it (§4 6).
2. (2026-12-16, night run 4 of D-273, protocol step 4, settled under D-183 and D-186, Adrian's to overturn) The main
   session's gate (`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-227.gate`) exited 1: `npm
   run check` passed (4369 tests, 0 failed), and the tests of `adrian-rebuild/tools` failed in one file:
   `adrian-rebuild/tools/seat-check.mjs:103` `import { COMMIT, unregisteredArchive } from "../../src/job/record.ts";`
   → `SyntaxError: The requested module '../../src/job/record.ts' does not provide an export named 'COMMIT'`, so
   `✖ adrian-rebuild/tools/test-seat-check.mjs` (516 of 517 pass). The facts named five importers of `COMMIT`; this is a
   sixth. Fix: `seat-check.mjs` reads the SHA-1 id from `src/git-names.ts` (`SHA1_ID`, the 40 hex it accepts today at
   `:1703`) and keeps `unregisteredArchive` from `record.ts`; no other change to the file but Decision 3's. Change 2
   names it.
3. (2026-12-16, night run 4 of D-273; night default, for Adrian to confirm in the morning, D-054 (2) (b): a technical
   choice inside `## Change`) The fix implementer of Decision 2 replied `BLOCKED`: once `COMMIT` is fixed,
   `adrian-rebuild/tools/seat-check.mjs:144` fails on a second import, `PROJECT_NAME` from
   `src/project/published-copy.ts` (`SyntaxError: … does not provide an export named 'PROJECT_NAME'`), which this
   ticket moved to `src/git-names.ts` (Change 1, the outcome's deviation 3); the diff removes no other export and no other
   stale importer exists. Settled: (a) `seat-check.mjs` imports `PROJECT_NAME` from `src/git-names.ts` beside `SHA1_ID`,
   the same pattern, so its check accepts the same names, as `seat/owner-channel.ts` already does. Rejected: (b) a
   re-export from `published-copy.ts`, a second import path of one name against T-25 (1) and a change of `src/` beyond
   the ticket; (c) leaving the tool broken, a red gate.
4. (2026-12-16, night run 4 of D-273; night default, for Adrian to confirm in the morning, D-054 (2) (b)) The fix
   implementer of Decision 3 replied `BLOCKED`: with both imports fixed, `node --test
   adrian-rebuild/tools/test-seat-check.mjs` fails one test, "every citation of a repository file names a subject that
   stands in that file, and none cites a line": `seat-check.mjs:185: seat/units.ts does not hold \`/usr/bin/node\``;
   the tool keeps its own `const ROOT_NODE = "/usr/bin/node"` whose comment cites `seat/units.ts`, which now reads
   `ROOT_NODE` of `src/platform/engine-install.ts` (Change 3). Settled: (a) `seat-check.mjs` imports `ROOT_NODE` from
   `../../src/platform/engine-install.ts` (it already imports `BRIDGE`, `CLAUDE_CODE`, `engineInstall` and `PI` from
   there) and drops its copy and that comment; its two uses keep the name and the value; `FORCED_COMMAND`, which quotes
   the key line of `docs/seat/README.md`, stays. Any further break of `test-seat-check.mjs` that comes from a fact this
   ticket moved (a copy or a citation of a pattern, `MAIN`, `PROJECT_NAME` or root's Node) is fixed in
   `seat-check.mjs` the same way, by reading the one module, and listed in `outcome.md`; a break of any other kind is
   `BLOCKED`. Rejected: (b) rewording the comment only, which keeps a second copy against Change 3 and T-25 (1); (c) a
   red gate.
