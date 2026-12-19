<!-- PL: Wynik R-263 (19.12, przy 3070768a): dokumenty setupu i seata (`docs/setup.md`, `docs/seat/README.md`,
`docs/seat/agent-setup.md`, `docs/remote.md`) poza sekcjami generowanymi mówią to, co robi kod przy HEAD: klon Limena to
`main` tego repozytorium w wydaniu roota, projekt pracuje na `main`, login `gh` agentów jest tylko do odczytu, a kroki
GitHuba przeszły z `docs/remote.md` do `docs/seat/README.md` z placeholderami. Skany T-21 (nazwiska) i T-18 (stare słowa)
w `test/structure.test.ts` czytają `docs/`; T-18 ma listę fraz dla zdań nazywających starą nazwę, którą kod rozpoznaje.
Wskaźnik podręcznika nazywa plik pakietu Limena. Stan: bramka zielona, fails-before exit 0, recenzja PASS w rundzie 1. -->

# R-263 outcome

## What was done

Change 1, the fixes of inventory `evidence/inventories/R-081.md` §1.2, each read again against the code at HEAD
(`3070768a`):

- **U1** `docs/setup.md` → Install Limen: the clone-and-`npm link` steps are replaced by root's release, `git clone
  --branch main <this repository's HTTPS address> /opt/limen`, a detached commit of `main`, `chown`/`chmod go-w` and the
  `/usr/local/bin/limen` link (phase 4 of agent-setup), later releases by `seat/deploy.ts` (`BRANCH = "main"`,
  `git fetch origin main`, `NOT_ON_BRANCH`, the running-job and research-runner refusals, `seat/deploy.ts:30-31`,
  `:305-327`); hooks by absolute path from `/opt/limen/hook/entry/`; restart the coordinator after a deployment.
- **U2** `docs/setup.md` → Herdr layout: the "plant" space advice with the upstream author's seat name is replaced by
  what the code does: each job's tab opens in a role space `<project folder> <role>s · <project root>` that Limen makes
  (`src/integrations/herdr.ts:612-629`), an ambiguous space leaves the job without a tab (best effort, `:540-560`) and
  `limen open` with `HERDR_FAILED`; the coordinator tab's tail also counts ` · N finished` (`hook/wake.ts:1086-1100`);
  the example project is `shop`; the false "the coordinator manual has the same layout rules" goes (`templates/manual.md`
  holds none, T-24).
- **U3** `docs/setup.md` → Hooks: a job's and the coordinator's message parts now name the module texts that follow each
  part (`src/runtime/context-message.ts:149-180`, `moduleFiles` `:219-226`), and that a coordinator's message ends with
  the ignored limits and routes entries (`:166-167`), so `CLAUDE.md` is no longer said to come "last".
- **U4** `docs/setup.md:470`: "the spec keeper that a cut removed" → "the cut spec role"; the `keeper` key and the line
  `limen migrate` prints stay, since the code still recognises them (`CUT_ROUTE`, `src/project/routes.ts:60`, `:531`).
- **W1, W2** `docs/remote.md` → Bring up and When you come back: root's Node 26.15.0 and Herdr 0.9.3 as phase 4 installs
  them, root's release from `main`, root's engine; no `npm link`, no account `pi`. The Herdr v0.9.1 staging block left
  with the GitHub section (see item 2 below); the moved text points at phase 4's checked install of 0.9.3.
- **W3** `docs/remote.md` → Bring up 3 and Traps: the alert lists point at the generated list in
  `docs/seat/README.md` → Alerts (R-261) instead of copying part of it.
- **W4** the GitHub section with the upstream author's host, account, home and repository moved to
  `docs/seat/README.md` → GitHub module with the placeholders `<seat>`, `<account>`, `<project root>`,
  `<owner/repo>` (item 2, V-4 (a)).
- **W5** `--detached` goes: the first smoke is a worker job on a ticket with ``Check: `true```, as phase 10 gives it;
  every job is detached.
- **W6** `docs/remote.md` → Related: a job runs as the agents' account in its own user scope, on Pi with `--offline
  --no-extensions --no-approve` (`src/runtime/engine.ts:175`).
- **W7** T-18's words: cabinet → job files, doorbell → the GitHub module, "machine" for the seat → seat or host.
- **E1** `docs/seat/README.md` → On the box 3: root's release from `main` and `deploy.ts`, no `npm link`; the project
  is cloned on `main`.
- **E2** `docs/seat/README.md` → The forced command: a waiting land-owner record and its remedy (`REMEDY`,
  `src/runtime/owner-step.ts:46-49`), and the end of an owner change dropped for good: root moves the record aside to a
  name that is no commit id, which neither the owner step nor the coverage rule reads (`readOwnerRecords` reads only
  `SHA1_ID` names, `src/project/published-copy.ts:663-668`; callers `seat/owner-channel.ts:757`, `:1203`,
  `src/runtime/owner-step.ts:62`).
- **E3** no change: R-261 made the alert list generated from `EVENTS`, and it holds `stuck`
  (`docs/seat/README.md:52`).
- **E4** the `synchronizer` example is gone from `docs/seat/README.md` (the generated list replaced it) and becomes
  `shop` in `docs/seat/agent-setup.md`; "doorbell" → the GitHub module (`:20`, the section heading and its link).
- **E5** `docs/seat/README.md` and `docs/remote.md` → Linux process identity: `/proc/<pid>/stat`'s start time and the
  boot id tell a job's wrapper from a reused pid (`src/runtime/liveness.ts:45-56`); `limen stop` signals the process
  group of the record's pid and reads no identity (`src/job/stopping.ts:126-156`).
- **A1** `PROJECT_BRANCH` goes; phase 5 clones `--branch main` and checks `main` (N9).
- **A2** phase 4's logins: a fine-grained token that can only read `PROJECT_REPO` (Contents, Metadata, Actions read;
  `gh api …/actions/runs` at `src/runtime/checks-step.ts:169`), `gh auth login --with-token`, `git_protocol https`,
  `gh auth setup-git`, then Claude Code's login with root's install's `claude.exe auth login`; no `pi` login (step
  5.20 removes the account's own) (N6).
- **A3** `:161` and `:182` point at the generated list in Alerts.
- **A4** Upgrade step 1: with the research module, stop `limen-research-run.timer`, wait for the runner to be
  `inactive` or `failed` (the deployment's own refusal), start the timer after the deployment (N11;
  `OnUnitInactiveSec` 1 min, `seat/units.ts`).
- **A5** `LIMEN_REPO` moves to the values the human gives: the fork's address names its owner's account, which no
  tracked file holds (gate-2 §0 item 5, T-21); `LIMEN_REV` "commit on main" is true since R-267.
- **A6** "plant" ×3 and "doorbell" go; one project per seat checkout; Limen runs on the seat alone (Linux only).
- **N5 (setup)** the job parts with module texts (U3); setup.md's alert sentences are all inside generated sections; no
  "plant". **N6** read-only `gh` login in `docs/setup.md:31`, `docs/seat/README.md` → On the box 4, phase 4; alert
  lists point at Alerts; E2. **N9** A1, E1. **N11** W1, W2, A4. **N12** the T-21 scan reads `docs/`.

Change 2: every clone of Limen names this repository's `main` (`docs/setup.md`, `docs/seat/agent-setup.md` phase 4,
`docs/seat/README.md` → On the box, `docs/remote.md`); examples use `shop`, `shop-seat` and placeholders; no person's
name stands in the four files (AC-2).

Change 3: T-18's words replaced in the four files; `docs/setup.md:470` keeps `keeper` where it names the route key
and the printed line that the code still recognises.

Change 4: `templates/manual.md:9` "`docs/remote.md` of the Limen package describes how to attach"; `node --test
test/rewrite-references.ts` rewrote `test/runtime/context-message/owner-facing-coordinator.md`, whose diff is that
one line (read).

Change 5: `test/structure.test.ts`: `NAMED` gets `docs` (T-21), `OLD_WORD_FOLDERS` gets `docs` (T-18), with
`namedSources`/`oldWordSources`/`oldWordFindings` shared by each real scan and its new fixture test (a fixture repo
whose `docs/` file's match is counted and whose file outside the folders is not).

Change 6: paragraphs stay one line each; no guide was added; the moved GitHub steps describe what the setup makes and
where (gate-2 §0 item 5) instead of commands to transcribe.

## Proof

- `node --test test/structure.test.ts test/runtime/context-message.test.ts test/cli/continue.test.ts` (AC-1), run as two
  commands: `test/structure.test.ts` → exit 0, tests 132, pass 132, fail 0; `test/runtime/context-message.test.ts
  test/cli/continue.test.ts` → exit 0, tests 124, pass 124, fail 0.
- `git grep -n -i -F 'overment' -- docs/setup.md docs/seat docs/remote.md` (AC-2) → exit 1, no match.
- `npx tsc --noEmit` (AC-3) → exit 0.
- `npx biome check --error-on-warnings test` (AC-4) → exit 0, 224 files.
- `node --test test/doc-sections.test.ts test/doc-links.test.ts` → exit 0, tests 20, pass 20 (a first run failed
  once on a relative link the move carried, `jobs.md#limits` → `../jobs.md#limits`, fixed).
- `node --test test/templates.test.ts` → exit 0, tests 17, pass 17.
- `node --test test/rewrite-references.ts` → exit 0, tests 124, pass 124 (rewrite mode).
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, 46 files.
- The implementer did not run the full gate (D-161 (a)). The main session's gate: `node adrian-rebuild/tools/gate.mjs
  --out node_modules/.rebuild-review/R-263.gate` → exit 0, tests 4637, pass 4637; the tools' tests 873, pass 873.
- Review: PASS in round 1, three notes, none blocking (`review.md`).

## Failed before the change

With the new scans and the docs as at HEAD:
`node --test --test-name-pattern="T-18: no code|T-21: no person|old-word scan reads docs|names scan reads the files of docs" test/structure.test.ts`
→ exit 1, tests 4, pass 2, fail 2:

```text
✖ T-18: no code, package text, doc or line of limen --help holds an old word, but the listed holders and phrases
  + words: [ 'docs/remote.md:14: Doorbell', 'docs/remote.md:26: cabinet', … 'docs/seat/README.md:20: doorbell', …
  +   'docs/seat/agent-setup.md:157: plant', … 'docs/setup.md:468: keeper', 'docs/setup.md:511: plant' ]  (29 sites)
✖ T-21: no person's name in src/, hook/, seat/, bin/, templates/, docs/ and biome.jsonc, except the listed ones
  + found: [ 'docs/remote.md:90: overment', … 'docs/remote.md:150: overment',
  +   'docs/seat/agent-setup.md:45: overment', 'docs/setup.md:41: overment' ]  (27 sites)
```

The listed phrases already blanked the code-recognised `keeper` sites (`docs/commands.md:433`, `:580`, two of
`docs/setup.md:468`); the one left at `:468` was the prose "spec keeper", fixed by U4.

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-263.fails` → exit 0 at `3070768a` with this ticket's tests: tests 132, pass 130, fail 2,
both in `test/structure.test.ts`: "T-18: no code, package text, doc or line of limen --help holds an old word, but the
listed holders and phrases" and "T-21: no person's name in src/, hook/, seat/, bin/, templates/, docs/ and biome.jsonc,
except the listed ones", each on the start commit's docs.

## Deviations

1. A Markdown file has no top-level declaration to hold an old word, so R-085's list (path, holder) cannot name a doc
   sentence. The scan gets a second list, `OLD_WORD_PHRASES` (path, phrase, reason), blanked before the words are read,
   as `ATTRIBUTION` tokens are for the names scan, with the same "unused fails" rule; its phrases are built from
   `OLD_WORDS`, so the test file still spells the words once. It lists the two `keeper` sites of
   `docs/commands.md` (R-262's file, left unchanged) and two of `docs/setup.md`.
2. Beyond §1.2's list (a floor, §8 1), false sentences met in these files were fixed from the code: `docs/setup.md`
   → Package fallbacks → Auth (Pi's store is the agent folder's link, the bridge runs on Claude Code's login); the
   `CLAUDE.md` order; `docs/seat/README.md:3` (each seat tool writes its own units) and `:7` (the research and GitHub
   units' writers); `:18` (Herdr from phase 4, not "as on the Mac"); `:275` (a draft under `tmp/` that the tree does
   not hold, and the upstream seat's name) went with the old section; `docs/remote.md` "Two coordinators can
   double-deliver" became "A wake can come twice" (`COORDINATOR_LIVE` allows one coordinator; `CLAIM_STALE_MS` 30 s
   stays); agent-setup phase 0 no longer has Limen on the laptop.
3. "Tailscale machine name" (`docs/seat/agent-setup.md:26`) stays: it is Tailscale's term, not a synonym of the seat.

## Unmeasured

- The seat steps the docs now describe (phase 4's logins, phase 5's `main`, Upgrade's research timer, the GitHub
  module's setup) apply at the next seat set up or upgraded from them; no M-NN measures doc accuracy on the seat
  (ticket Risk: Adrian reads them at the next deployment). The manual's pointer adds a few tokens to the coordinator's
  message (M-01, M-13); the budget test in `test/runtime/context-message.test.ts` passes.

## Open points

- Review note 1: the old-word fixture test checks three things in one test (`docs/` read, a listed phrase blanked, a
  listed phrase its file lacks reported), so it has three reasons to fail (T-29 (3)); the file's older scan fixtures
  share that form.
