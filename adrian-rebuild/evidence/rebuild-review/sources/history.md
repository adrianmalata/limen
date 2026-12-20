<!-- PL: Notatki robocze czytelnika historii do raportu z przeglądu przebudowy (D-294): oś czasu etapów i tagów,
tickety, decyzje i pytania, awarie bramek i testów, przebiegi nocne, koszt oraz to, co zostało, z liczbami i ich
źródłami w plan.md, state-log.md i evidence/. Napisał je świeży subagent tylko do odczytu. Stan: notatki robocze
czytelnika dla report.md, niezmienione poza ścieżkami bezwzględnymi, zastąpionymi opisem; poprawki kontroli próbki i
cold readu są w report.md. -->

# How the Limen rebuild went: a history from its records (input for D-294, AC-7 and AC-8)

Read-only, at `HEAD` `a6dbb7e5` (branch `adrian-rebuild`, 2026-12-20). No repository file was changed. Sources, cited
as `file:line` or as the command that gives the number:

- `plan.md` (P), `state-log.md` (SL), `changes.md` (C), `audit.md` (A), `evidence/` (E), the ticket folders
  `R-NNN-*/{ticket,review,outcome}.md`, git (`git for-each-ref refs/tags`, `git log … adrian-rebuild --`).
- Untracked, read only: `.night/launcher.log` (the night runner's log), `.night/questions.md`, `.night/sheets/`.
- Computed here: node scripts that only read the files above. They parse the `## Tickets` rows (P:4427–4699), the
  `## Decisions` entries (P:127–4097, joined across lines), the audit's `### A-NNN` blocks, the `- Measurement:` lines of
  C, the `## Round N` sections of every `review.md`, and the state log's paragraphs. A count from text patterns is
  marked "heuristic".
- Cost: `node adrian-rebuild/tools/rebuild-cost.mjs --out <file>` over every transcript, and once per stage window with
  `--since`/`--until` at the tags' commit times.
- `node adrian-rebuild/tools/check.mjs` exits 0. Its `course:` line reads: fix findings 114 closed, 0 open; unmeasured
  188 of 273.

A "gap" is a number the records do not hold.

Headline (each repeated below with its source):

- From preflight (2026-11-16) to `a1.0.1` (2026-12-20 18:44) took 34 days.
- 841 commits since `rebuild-base`.
- 273 tickets, all `done`, none dropped. The plan accepted at gate 4 had 87, so 186 were added later.
- 294 decisions: 227 by Adrian, 67 settled by sessions and night runs.
- 38 findings came up during implementation (A-087–A-124). All are `fix` except A-091 (`accepted-risk`).
- 17 tags, 7 of them PATCH tags.
- Sessions `limen-rebuild-2` to `limen-rebuild-134` are named in the records.
- 25 nights.
- 2.42 G token-equivalents measured since 2026-11-20, 75 % of it in subagents.
- 188 of 273 changes are marked `unmeasured`.

## A. Timeline

### A.1 The rebuild prompt's stages 0–4 and gates 0–4 (2026-11-16/17)

The prompt has stages 0–6. Stage 5 is the implementation, which `plan.md` splits into stages 1–9 with gates 5.1–5.9.
The prompt has no gate 1: stage 1, the system map, flows into stage 2 (`input/prompt.md:82–222`, where the gates are
`Bramka 0`, `2`, `3` and `4`).

| Prompt stage | Commits (git, date and time CET) | Gate | Gate record |
|---|---|---|---|
| 0 Preflight: env, baseline gate, push hook, skeleton | `3e3d867d` 2026-11-16 16:13, `953f16d4` 16:14; tag `rebuild-base` = `3b5edd7c` (2026-11-16 11:48, the merge of PR #1) | Gate 0, 2026-11-16 | `e1d2cfda` 16:18; D-001 (gate `gate.sh`, 83/83, `evidence/baseline.md`), D-002 (commit identity) (P:131–135) |
| 1 System map | `ab6798a8` 16:21, `18b46378` 16:36 (2026-11-16) | none in the prompt | — |
| 2 Audit | `08466cb7` 16:38 to `26fcd131` 17:31 (2026-11-16). Pass 1 gave 85 findings from 96 candidates (A:362) | Gate 2, 2026-11-16/17 | `1b779bb6` 11-17 13:53; accepted in `7bdc164a` 14:33 (D-005); revision 4 `476ba2de` 16:42 (D-003). Counts: fix 76, rejected 9, rejected / fix 1 (A:146). A-086 was added after gate 2 on 11-17. `git show 476ba2de:adrian-rebuild/audit.md` holds 86 findings, A-001–A-086 |
| 3 Taste | `6636b491` 14:52 to `5e3b97bd` 18:46 (2026-11-17), T-01–T-43 | Gate 3, 2026-11-17 | `802f2f72` 18:48, D-007 (P:164) |
| 4 Plan | `cdf3e785` 19:26 (2026-11-17) | Gate 4, 2026-11-17 | `0adbe898` 19:46 to `d209936b` 20:37 "Gate 4 closed": D-008–D-015. The plan held 87 tickets, R-001–R-087 (`git show d209936b:adrian-rebuild/plan.md`) |
| 5 Implementation | plan stages 1–9, below | gates 5.1–5.9 | below |
| 6 Close | open | — | D-293 (P:3979): the rebuild closes after the seat checks 9.0, 9.2 and 9.3 of a1.0.1's deployment |

Record discrepancy for AC-1:
- `evidence/rebuild-review/ticket.md` calls the original audit "87 findings, A-001–A-087" closed at gate 2 (`476ba2de`).
- But at `476ba2de` and at gate 4 (`d209936b`) `audit.md` holds 86 findings.
- A-087 was added on 2026-11-18 by D-029, after R-001's gate runs (P:395; A:495: "observed in rebuild stage 5").
- So 38 findings, A-087–A-124, come from the implementation, not 37.

### A.2 Plan stages 1–9

Notes on the table:
- Stage start is the first `R-NNN:` commit of the stage's tickets: `git log --reverse … | grep '|R-[0-9]{3}: '`, mapped
  to stages by `## Tickets`.
- Close is the `Stage N: close` commit.
- Deployed is the seat deployment's record in SL or P.
- M-10 is the gate's run time and test count at the tag (`evidence/gate-time-<tag>.md`). From a0.6.0 the count also
  holds the tool tests.

| Stage | First ticket commit | Close commit | Tag(s) | Gate 5.N | Deployed on the seat | M-10 at the main tag |
|---|---|---|---|---|---|---|
| 1 Cut, error type, registry | 2026-11-17 22:42 R-008 (night) | `ed7f06ea` 2026-11-19 14:15 | a0.1.0, PATCH a0.1.1 | 5.1, 2026-11-19, D-045, D-046 | a0.1.1 on 2026-11-20 (SL:477, snapshot `deployed-2026-11-20-093125`) | 77.1 s, 244 tests |
| 2 Foundations | 2026-11-20 14:14 R-015 | `56f81682` 2026-11-22 10:27 | a0.2.0 | 5.2, 2026-11-22, D-078–D-082 (D-074 on 11-21) | 2026-11-23/24 (SL:22–23) | 150.8 s, 733 |
| 3 Work is never lost | 2026-11-22 15:13 R-026 | `6f8a872c` 2026-11-25 12:22 | a0.3.0 | 5.3, 2026-11-25, D-103, D-104, D-107 | 2026-11-25 12:13 UTC (SL:2140–2142) | 317.2 s, 1237 |
| 4 Instructions reach the model | 2026-11-26 15:31 R-038 | `667ab928` 2026-11-28 22:17 | a0.4.0, PATCH a0.4.1 | 5.4, 2026-11-29, D-144–D-146 | a0.4.0 on 2026-11-29 (`deployed-2026-11-29-200809`, SL:3610); a0.4.1 on 2026-11-30 (SL:4014) | 388.4 s, 1613 |
| 5 Trust boundary | 2026-11-30 20:38 R-115 | `841ffb40` 2026-12-03 10:12 | a0.5.0, PATCHes a0.5.1, a0.5.2, a0.5.3 | 5.5, 2026-12-03, D-196, D-197 | all four on 2026-12-03 (snapshots 104507, 130556, 155322, 192310 UTC; SL:5858, 6025, 6216, 6384) | 524.2 s, 2487 |
| 6 Parts of land by conditions | 2026-12-03 11:09 R-139 | no `Stage 6: close` commit. The tag is on `9f87525c`, "State: gate 5.6 decided (D-231)" (D-231 (1)) | a0.6.0, PATCH a0.6.1 | 5.6, 2026-12-06, D-230, D-231 | a0.6.0 on 2026-12-06 (SL:7519); a0.6.1 in the night of 2026-12-06/07 (D-234, SL:7579) | 911.3 s, 3130 + 773 tools |
| 7 Land by conditions, owner | 2026-12-07 03:05 R-169 | `1529ed95` 2026-12-09 11:17 | a0.7.0 | 5.7, 2026-12-09, D-246 | 2026-12-09 (SL:8444) | 1418.0 s, 3616 + 800 |
| 8 Optional modules | 2026-12-09 15:58 R-192 | `3eca6de4` 2026-12-12 17:58 | a0.8.0 | 5.8, 2026-12-12, D-265–D-267 | 2026-12-13 from about 22:45 CET (D-285 (9); `deployed-2026-12-13-214941`, SL:10168) | 1437.5 s, 4174 + 872 |
| 9 Names, docs, debt | 2026-12-14 01:56 R-222 | `617b2a0d` 2026-12-20 12:13; `658fa45a` 18:44 for a1.0.1 | a1.0.0, PATCH a1.0.1 | 5.9, 2026-12-20, D-292, D-293 | a1.0.0 never; a1.0.1 pending (P:7141–7145) | a1.0.0 1713.4 s, 4651 + 874; a1.0.1 1753.0 s, 4655 + 874 |

How the stages overlapped:
- Stage 6's first fix, R-139 (from gate 5.5, D-196 (3)), landed at 11:09 on 2026-12-03, before stage 5's PATCH tags
  a0.5.1–a0.5.3 (13:49–20:14 that day).
- The pauses between stages were seat work:
  - a0.1.1's deployment and B.2 (11-19/20);
  - stage 3's close on the seat (11-25/26);
  - a0.4.0's steps up to 4.8 (11-29/30);
  - a0.8.0's deployment before stage 9 (D-267 (1): stage 9 starts after step 20 of a0.8.0's runbook).
- Baseline M-10 at `rebuild-base`: 79–88 s with 83/83 tests, with the shim (`evidence/baseline.md`, runs 5–6).

### A.3 Every tag

From `git for-each-ref refs/tags --sort=creatordate --format='%(refname:short) %(creatordate:iso) %(objectname:short)
%(*objectname:short)'`, and from `git rev-list -n1 <tag>` for the commit. An annotated tag's date is the tag's own date,
not its commit's.

| Tag | Kind | Tag date (CET) | Commit | Commit subject |
|---|---|---|---|---|
| rebuild-base | lightweight | 2026-11-16 11:48 | `3b5edd7c` | Merge pull request #1 |
| a0.1.0 | lightweight | 2026-11-19 14:15 | `ed7f06ea` | Stage 1: close |
| a0.1.1 (PATCH) | annotated | 2026-11-19 19:10 | `91cc2e49` | Stage 1: close (a0.1.1) |
| a0.2.0 | annotated | 2026-11-22 10:27 | `56f81682` | Stage 2: close |
| a0.3.0 | annotated | 2026-11-25 12:22 | `6f8a872c` | Stage 3: close |
| a0.4.0 | annotated | 2026-11-29 11:19 (commit 11-28 22:17) | `667ab928` | Stage 4: close |
| a0.4.1 (PATCH) | annotated | 2026-11-30 08:52 (commit 02:13) | `1a0d12eb` | Stage 4: close (a0.4.1) |
| a0.5.0 | annotated | 2026-12-03 10:39 (commit 10:12) | `841ffb40` | Stage 5: close |
| a0.5.1 (PATCH) | lightweight | 2026-12-03 13:49 | `4226546b` | State: the PATCH close of a0.5.1 |
| a0.5.2 (PATCH) | lightweight | 2026-12-03 16:49 | `5e29e16d` | State: the PATCH close of a0.5.2 |
| a0.5.3 (PATCH) | lightweight | 2026-12-03 20:14 | `5677bfa7` | State: the PATCH close of a0.5.3 |
| a0.6.0 | lightweight | 2026-12-06 14:24 | `9f87525c` | State: gate 5.6 decided (D-231) |
| a0.6.1 (PATCH) | lightweight | 2026-12-07 00:02 | `fa6d7832` | R-170: A review's detached worktree passes the hook on main |
| a0.7.0 | lightweight | 2026-12-09 11:17 | `1529ed95` | Stage 7: close |
| a0.8.0 | lightweight | 2026-12-12 17:58 | `3eca6de4` | Stage 8: close |
| a1.0.0 | lightweight | 2026-12-20 12:13 | `617b2a0d` | Stage 9: close |
| a1.0.1 (PATCH) | lightweight | 2026-12-20 18:44 | `658fa45a85fb16a74aa7fad30e74f36bf5b5bae2` | Stage 9: close (a1.0.1) |

What each PATCH tag fixed:
- a0.1.1: R-090 and R-091, after gate 5.1 (D-046).
- a0.4.1: R-120, the bridge view stops at Pi's `system` entry (D-148), found at step 4.1.
- a0.5.1–a0.5.3: found at a0.5.0's seat steps.
  - R-143 (D-202);
  - R-147 and R-148 (D-205, D-206);
  - R-149 and R-150 (D-207).
- a0.6.1: R-170 (A-101), found at a0.6.0's seat window (D-233).
- a1.0.1: R-272 and R-273, found by the first CI runs on GitHub's runner (D-290, D-291).

`main` on GitHub was moved twice: to `a1.0.0` (D-286 (1)) and to `a1.0.1` (D-290). Both are recorded in `## State`: P:7127–7128 and `Next` 3, P:7157.

### A.4 Gates 5.1–5.9

| Gate | Date | Decisions | What Adrian decided (first clause of the entry) |
|---|---|---|---|
| 5.1 | 2026-11-19 | D-045 (P:523), D-046 (P:551) | Go on to stage 2. The `null` `next` list followed as variant (a), and two fix tickets (R-090, R-091) became the PATCH a0.1.1 (D-046) |
| 5.2 | 2026-11-21/22 | D-074, D-078–D-082 (P:927 on) | Night defaults of stage 2 stand (Q-27); R-100 added to stage 3; stage 3 in a new session (Q-30) |
| 5.3 | 2026-11-25 | D-103, D-104, D-107 (P:1270) | Open points placed by `evidence/gate-5.3-placement.md`; R-104 and R-105 added to stage 4 |
| 5.4 | 2026-11-29 | D-144–D-146 (P:1578) | Placement by `evidence/gate-5.4-placement.md`; R-115–R-119 first in stage 5. D-148 (11-29) then made a0.4.1 |
| 5.5 | 2026-12-03 | D-196, D-197 (P:2176) | Tag a0.5.0; stage 6 does not wait for the seat deployment; R-139 first in stage 6 |
| 5.6 | 2026-12-06 | D-230, D-231 (P:2665) | Go on; tag a0.6.0 on the decision's commit; R-169 first in stage 7 |
| 5.7 | 2026-12-09 | D-246 (P:2975) | Deploy a0.7.0 first, then stage 8; the deployment's problems became R-192–R-197 (D-247) |
| 5.8 | 2026-12-12 | D-265, D-266, D-267 (P:3425, 3454) | Deploy a0.8.0 with groups and research off; stage 9 after step 20 of the runbook; R-219 narrowed, R-220 and R-221 added. The course check started here (D-259; `evidence/course-5.8.md`) |
| 5.9 | 2026-12-20 | D-292, D-293 (P:3962, 3979) | Q-197 (a): the rebuild closes after the seat checks 9.0, 9.2 and 9.3 of a1.0.1's deployment; a seat finding is a fix of stage 9. Course check: `evidence/course-5.9.md`. Cold read: `evidence/cold-read-5.9.md` (32 blocking and 53 minor remarks, all settled, D-285 (1)) |

### A.5 Sessions, night runs, commits

**Day sessions.**
- `state-log.md` names 133 distinct session numbers, `limen-rebuild-2` to `limen-rebuild-134`
  (`grep -oE 'limen-rebuild-[0-9]+' state-log.md | sort -u`).
- `limen-rebuild-1` appears nowhere. `limen-rebuild-135` appears only in `Next` (P:7141).
- Gap: the sessions of 2026-11-16/17 (prompt stages 0–4) and the first stage-1 sessions before `limen-rebuild-2`
  (2026-11-18 16:17, SL:47) carry no name, so their number is not recorded. SL:47–57 also names one unnamed session that
  Adrian started, which closed R-003 and R-004.
- 131 state-log paragraphs open with a session's name, from `limen-rebuild-31` (2026-11-24) on. Earlier sessions
  appear in `Handover` paragraphs (79 of them).

Sessions per stage, approximate:

| Stage | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| Sessions | 2–8 (+ unnamed) | 9–18 | 19–35 | 36–53 | 54–73 | 74–86 | 87–98 | 99–114 | 115–134 |

These ranges come from the first appearance of each name in commit subjects and the stage-boundary commits ("handover to
`limen-rebuild-6`", "`limen-rebuild-87` starts stage 7", "`limen-rebuild-99`, which starts stage 8", D-268 by
`limen-rebuild-115`). Sessions on a boundary may span two stages.

The Claude Code transcripts on the laptop hold 211 main sessions, night `claude -p` runs included. They start at
2026-11-20T14:34Z (`rebuild-cost.mjs`: "main sessions 211"; the earliest transcript's first timestamp).

**Night runs.**
- 25 nights.
  - The first, 2026-11-17/18, ran before the runner existed: R-008, R-010 and R-001's blocked try (SL:89).
  - The rest ran under `tools/night.mjs`.
- `.night/launcher.log` records:
  - 37 runner starts (`grep -c '^night: run 1 started'`);
  - 48 `claude -p` runs inside them (`grep -c 'night: run [0-9]+ started'`), since a run that ends without a reason is
    started again, at most three times a night (prompt, night mode).
  - The runner starts by night (the night of 2026-12-04/05, 21:32, is missing from `launcher.log` but recorded at
    SL:7107 — a gap in the log):

    | Starts in the night | Nights |
    |---|---|
    | one | 11-18, 11-19, 11-20/21, 11-22/23, 11-24/25, 11-26/27, 11-27/28, 12-01/02, 12-02/03, 12-05/06, 12-07/08, 12-08/09, 12-09/10, 12-18/19 |
    | two | 11-22, the weekend run 11-28/29, 11-30/12-01, 12-16/17, 12-17/18 |
    | three | 12-03/04, 12-10/11, 12-11/12 |
    | four | 12-15/16 |

- `state-log.md` has 36 paragraphs that open with "Night run", 4 with "Weekend run" (two of them prefaces) and 4 with
  "Night of" (SL:1866, 2832, 3147, 5551).
- End reasons of the 37 runner starts (`.night/launcher.log`, "the session ended with the reason …" and the runner's
  exit lines):
  - `no-ticket` 24, `end-time` 6, `done` 2, `failed-twice` 1, `cannot-wait` 1;
  - no reason, runner exit 3, 3 times (SL:658–659 for 2026-11-21; 2026-11-25; SL:12136 for 2026-12-18).
  - 14 `claude -p` runs ended with exit 1, most on the five-hour limit (for example SL:1919, 2881, 5197, 12056).

**Commits.** 841 on `adrian-rebuild` since `rebuild-base` (`git log --format=%s rebuild-base..adrian-rebuild -- | wc
-l`):

| Commit kind | Count |
|---|---|
| `State` | 349 |
| `R-NNN` | 274 (R-130 has two) |
| `D-NNN` | 90 |
| `Stage N` (prompt stages 0–4 included) | 47 |
| `Tools` | 42 |
| `Gate N` | 12 |
| other | 27 |

## B. Tickets

### B.1 Per stage: size and mode

Every ticket is `done`; none is `dropped` (P:4427–4699; `check.mjs`: 273 ticket folders, 273 `changes.md` entries).

| Stage | Tickets | S / M / L | Delegated / pair | Pair tickets (Run) | At gate 4 | Added after gate 4 | Review rounds a ticket |
|---|---|---|---|---|---|---|---|
| 1 | 17 | 6 / 4 / 7 | 15 / 2 | R-014, R-088 (day-after) | 14 | 3 | 2.00 |
| 2 | 19 | 6 / 10 / 3 | 19 / 0 | — | 11 | 8 | 2.79 |
| 3 | 18 | 1 / 10 / 7 | 18 / 0 | — | 13 | 5 | 2.89 |
| 4 | 22 | 8 / 11 / 3 | 19 / 3 | R-041, R-046, R-114 (all `night` in `## Tickets`) | 10 | 12 | 2.36 |
| 5 | 41 | 11 / 25 / 5 | 41 / 0 | — | 13 | 28 | 1.90 |
| 6 | 29 | 10 / 13 / 6 | 20 / 9 | R-065, R-066, R-068, R-153, R-156, R-157, R-164, R-165, R-166 (night) | 7 | 22 | 1.62 |
| 7 | 33 | 13 / 20 / 0 | 30 / 3 | R-073, R-189, R-191 (night) | 9 | 24 | 1.24 |
| 8 | 32 | 14 / 18 / 0 | 29 / 3 | R-077, R-078, R-195 (night) | 4 | 28 | 1.72 |
| 9 | 62 | 14 / 47 / 1 | 60 / 2 | R-081, R-085 (night) | 6 | 56 | 1.32 |
| **All** | **273** | **83 / 158 / 32** | **251 / 22** | | **87** | **186** | **1.81** (494 rounds) |

The counts match the cost table (P:4259–4267, "recounted on 2026-12-19"). Record discrepancy: the cost table's stage-4
row says "R-041, R-046 (day-after)", while `## Tickets` gives both `night`, a pair ticket with dated variants answers by
D-054 (3).

### B.2 What was added after gate 4

Gate 4's plan (`d209936b`) had 87 tickets (`git show d209936b:adrian-rebuild/plan.md | grep '^| R-'`):

| | At gate 4 | Now |
|---|---|---|
| Tickets | 87 | 273 |
| S / M / L | 11 / 49 / 27 | 83 / 158 / 32 |
| Delegated / pair | 78 / 9 | 251 / 22 |

- **Added: 186 tickets** (R-088–R-273): S 75, M 102, L 9; delegated 175, pair 11.
  - Stage 9 alone added 56, and stages 5 and 8 added 28 each.
  - The original 87 kept their stages. 24 changed size (M→L 8, L→M 11, S→M 4, L→S 1), and R-077 and R-078 turned from
    `delegated` to `pair`.
- 38 of the added tickets cite a finding of the implementation (A-089–A-124) in their Sources.
  - R-111, R-112, R-113, R-119, R-123, R-133, R-143, R-147, R-151, R-154, R-158, R-161, R-168, R-170–R-176;
  - R-192–R-194, R-196, R-197, R-212, R-217, R-218, R-222–R-224, R-252, R-268–R-273.
- Most cited decisions among the added tickets' sources:

  | Decision | Added tickets citing it | What it did |
  |---|---|---|
  | D-269 | 22 | R-082's split into 17 parts |
  | D-092 | 10 | round-3 notes |
  | D-251 | 10 | |
  | D-270 | 10 | R-083's split into 9 parts |
  | D-146 | 9 | gate 5.4 |
  | D-278 | 8 | R-082's remainder |
  | D-178, D-234, D-254 | 6 each | |

- The stage sections name every addition with its decision: P:4283–4398, for example Stage 9 at P:4373–4398.
- How they came:
  - splits of large tickets: R-049, R-050, R-054, R-055, R-059, R-062, R-063, R-065, R-067, R-069, R-071, R-072,
    R-073, R-081, R-082, R-083 and R-258;
  - fix tickets from the gates' placements;
  - fix tickets from the seat windows, the PATCH tickets of A.3 and R-192–R-197 and R-222–R-224;
  - round-3 review notes: R-093, R-095, R-099;
  - Adrian's new requests: R-129, R-138 (D-193), R-145 and R-146 (D-204), R-219–R-221.

## C. Decisions and questions

### C.1 Who decided

294 entries D-001–D-294, one per ID (P:127–4097). Classified by the parenthesis after the ID:

| Settled by | Count | Notes |
|---|---|---|
| Adrian | 227 | Includes the gate entries D-001–D-015 (gates 0, 2, 3 and 4, and D-006 "stage 3; in force since gate 3") and D-016 "after gate 4" |
| Sessions and nights, "settled by …" | 67 | 61 by a day session and 6 by a night run (D-191, D-211, D-225, D-226, D-276, D-277). All are "under D-183 (and D-186)", Adrian's to overturn. The first is D-184 (2026-12-01), the last D-292 |

By period, from the entries' dates:

| Period | By Adrian | Settled by sessions |
|---|---|---|
| 2026-11-16/17 (gates 0–4) | 19 (D-001–D-019) | 0 |
| 2026-11-18 to 11-30 (stages 1–4) | 147 | 0 |
| 12-01 to 12-03 | 28 | 16 |
| 12-04 to 12-06 | 9 | 14 |
| 12-07 to 12-09 | 6 | 11 |
| 12-10 to 12-12 | 7 | 10 |
| 12-13 to 12-20 | 11 | 16 |

D-183 (2026-12-01, Adrian: "żadne z tych pytań nie powinny być przekazane do mnie, bo są bardzo niskiego poziomu…")
moved the low-level choices to the sessions. From then on, sessions settled more decisions than Adrian took.
D-286 (2) confirmed stage 9's settlements in bulk: 106 points in 43 tickets and 5 night defaults
(`evidence/gate-5.9-inventory.md` Counts 1–2).

### C.2 Questions

- **Q-numbers.** The highest is **Q-197**, gate 5.9's question (P:3979).
  - Every number Q-1–Q-197 appears in `plan.md` or `state-log.md` except Q-193, which appears nowhere. That is a gap:
    either the number was skipped or it went unrecorded.
  - Gate 4 had its own Q1–Q7 (D-008–D-018).
- **The night file.** `.night/questions.md` (untracked) has 48 night questions, the last Q-156.
  - It was last modified on 2026-12-05.
  - Three entries still say `Status: open`, all of 2026-11-21 (`evidence/gate-5.9-inventory.md` §9).
- **Sheets.** `.night/sheets/` holds 19 sheets, Q-163–Q-197. From D-250 on, questions went to Adrian as numbered
  sheets checked by fresh readers (D-274 is one decision without a Q-number, `gate-5.9-inventory.md` §9).
- **Number asked.** Gap: no single record counts how many Q-numbers reached Adrian as opposed to being settled in a
  sheet. For example, Q-188 and Q-190 were settled in their sheet and not asked (`gate-5.9-inventory.md` §9).

### C.3 How Adrian answered

Adrian's quoted words in the parenthesis of his 227 decisions, classified (computed; the list with `plan.md:line` per
decision was checked by hand for the "other" classes):

| Answer | Decisions | Examples |
|---|---|---|
| "zgodnie z rekomendacją" / "zgodnie z rekomendacjami" (also "wszystko …", "obie …", "Q-NN …", "Pytania zgodnie z twoimi rekomendacjami") | **78** | D-068, D-069, D-146, D-179–D-182, D-193, D-224, D-231, D-244, D-267, D-286, D-290, D-293. Two have a rider: D-160 "Zapisz to na przyszłość, zgodnie z rekomendacjami", and D-142 "nie rozumiem pytania o budżet, reszta zgodnie z rekomendacjami" |
| Other words for the recommendation: "rekomendacja", "rekomendacje", "zgoda na rekomendację", "rekomendowane", "Wybieram rekomendacje", "Q-NN - rekomendacja", or a letter whose entry says "as recommended" | **42** | D-055, D-056, D-058, D-062, D-063, D-089, D-107, D-130, D-143, D-159, D-283; D-054 "each accepted as recommended". D-071 "zgoda na rekomendacje z pytań oprócz Q20" took all but Q-20 |
| An option or plain assent, where the record does not say whether it was the recommended one: "1", "A", "(a)", "tak", "zgoda", "przyjmujemy", "Q27 potwierdzam", "decyzje nocne: zatwierdzam", "Zgadzam się na nowy ticket nocny R-099" | **15** | D-052, D-060, D-066, D-070, D-077, D-078, D-092, D-124, D-127, D-132, D-135, D-140, D-197, D-240, D-260 |
| His own words: instructions, corrections, another option, a question back | **30** | D-059, D-064, D-073, D-074 ("Q20 opcja 2"), D-090, D-091, D-101, D-102, D-106, D-109, D-111, D-113, D-131, D-141, D-147, D-152, D-167, D-186, D-194, D-203, D-204, D-227, D-228, D-246, D-259, D-263 ("b mi się podoba, ale…"), D-265, D-274, D-289, D-294 |
| No answer quoted in the parenthesis | **62** | 16 gate entries (D-001–D-016); 38 entries of 2026-11-17 to 11-20 (D-017–D-053), before answers were quoted, plus D-220 and D-282, whose quotes are in the body; 8 "the same message" as an earlier entry (D-072, D-076, D-084, D-085, D-121–D-123, D-126) |

Of the 165 decisions with an answer in the parenthesis:
- 120 (73 %) take the recommendation, 78 of them (47 %) in the words "zgodnie z rekomendacją/-ami".
- 15 (9 %) are an option or assent.
- 30 (18 %) are Adrian's own words.

Gap: the "option 1" picks were usually the recommended option of the D-183/D-250 form, but that cannot be checked from
`plan.md` alone, since the sheets are untracked.

## D. Failures during the rebuild

### D.1 Findings of the implementation, A-087–A-124 (38)

Counts from the `### A-NNN` blocks (A:1767–2680; A-087 at A:495 and its block): severity, decision, and the place
named in `Candidates`.

| By kind | Findings | Count |
|---|---|---|
| Flaky or racy tests and test harness (product unaffected) | A-088 (`waitJob` race), A-091 (a gate test failed once, name unknown), A-092 (wake test teardown order), A-097 (`ticket done` test once), A-098 (`--test-force-exit` passes with tests unreported, **critical**), A-118 (folder removal against the hook), A-121 (steer inbox counted twice), A-122 (folder removed while the hook ran), A-124 (fake engine's `mkfifo` loses the TERM) | 9 |
| Product defects shown by tests under load | A-087 (registry lock takeover, high), A-099 (handshake wait), A-100 (alerts timer read once inactive), A-112 (start reading read empty) | 4 |
| Product defects found by reading, fakes or implementers | A-089 and A-090 (wake races, high), A-093 (prune every minute), A-111 (doorbell refuses root's Node), A-113 (synthesis without a divergence line, **critical**), A-114 (research `finish` lost, high) | 6 |
| Trust boundary | A-094, A-095, A-096 (medium; inventories of R-050 and R-054), A-103 (resolver past the egress rule, high, seat), A-119 (an environment variable turns off root-owned checks, high, at the close) | 5 |
| Seat and deployment environment | A-101 (high), A-102, A-104–A-110, A-115–A-117 | 12 |
| CI on GitHub's runner | A-120 (CI limit under the gate's length), A-123 (first CI run) | 2 |

| By where found | Findings | Count |
|---|---|---|
| Seat windows of a0.6.0–a0.8.0 | A-101–A-110, A-115–A-117 | 13 |
| Gate or `fails-before.mjs` runs | A-087, A-088, A-091, A-092, A-097, A-099, A-100, A-112, A-118, A-121, A-122 | 11 |
| Inventories, source reads, fakes, implementers | A-089, A-090, A-093–A-096, A-098, A-111, A-113, A-114, A-119 | 11 |
| CI | A-120 (by the D-250 check of Q-192), A-123, A-124 | 3 |

- Severity: critical 2 (A-098, A-113), high 7, medium 21, low 8.
- Decision: `fix` for 37, each closed by a ticket (`course:` 0 open); `accepted-risk` for 1, A-091 (A:1825).

### D.2 Gate failures and flaky tests

Each entry is the failure, its decision, and the finding or ticket it became.

1. 2026-11-18, R-001's gate runs: the lock-contention test.
   - D-029 (P:395) added A-087 and the rule that a failed test is never re-run to get a green gate.
   - D-031 made an exception until R-019.
2. 2026-11-18: R-007's implementer run, the keeper test. D-034 added A-088 (fix in R-007).
3. 2026-11-27, R-042's night gate: an unknown test failed once.
   - A-091, `accepted-risk`.
   - D-130 (P:1436) gave `gate.mjs` its `--out` so that the next failure is readable.
4. 2026-11-27, R-043's gate: a wake test's `ENOTEMPTY` (D-133, A-092 → R-112).
   - D-135: R-041's gate also failed once, 1438 of 1439, in the same class.
5. 2026-12-04, R-141's first gate: 2661 of 2662 (D-211, A-097 → R-154).
6. 2026-12-04: D-213 added the tools' tests to the gate. Its change found A-098 (critical), which made R-158.
7. 2026-12-04, R-158's `fails-before.mjs`: two `WRAPPER_NOT_READY` (D-218, A-099 → R-161).
8. 2026-12-05/06, R-160's `fails-before.mjs`: the status test (D-225, A-100 → R-168).
9. 2026-12-10, R-203's gate: 3849 of 3850 (D-256, A-112 → R-212).
10. 2026-12-17, R-246's `fails-before.mjs`: 1192 of 1193 (D-276, A-118 → R-252).
11. 2026-12-20, R-268's gate: 4642 of 4643 (D-287, A-121 → R-270).
12. 2026-12-20, the first closing gate of stage 9 at `9dd46fef`: exit 1, 4648 of 4649, after **25,290.7 s**.
    - D-288 (P:3885), A-122 → R-271.
    - The failing run is kept as `git show 86adf9a5:adrian-rebuild/evidence/gate-time-a1.0.0.md` (D-292 (2)).
13. Gates cut by time, not failed:
    - The night of 2026-11-30/12-01: R-056's gate was cut twice by the Bash tool's 600 s limit (no test failed), so the
      night ended `failed-twice` (SL:4664–4677).
    - 2026-12-18/19: R-266's gate was killed at D-212's 1,800,000 ms (`cannot-wait`, SL:12371, 12445).
14. R-075's failed gate was fixed by a fresh implementer (D-220 (4), D-240).

Count: 11 findings from gate or `fails-before` runs (D.1). D-133's method, "measure, reproduce, a finding", was applied
again by D-211, D-218, D-225, D-256, D-276, D-287, D-288 and D-291.

### D.3 Gate time (M-10)

| Point | Run time | Tests | Source |
|---|---|---|---|
| `rebuild-base` | 79–88 s | 83 | `evidence/baseline.md` |
| a0.1.0 | 77 s | | `evidence/gate-time-a0.1.0.md` |
| a0.5.0 | 524 s | | `evidence/gate-time-a0.5.0.md` |
| a0.7.0 | 1418 s | | `evidence/gate-time-a0.7.0.md` |
| a1.0.1 | 1753 s | 4655 + 874 tools | `evidence/gate-time-a1.0.1.md` |

On GitHub's runner `npm run check` took 38 min 42 s (`## State`, P:7116).

### D.4 CI runs on GitHub's runner (2026-12-20)

| Run | Result | Cause |
|---|---|---|
| 4 runs before R-272 | failure | A-123's causes |
| `50642560459` | failure, one test | A-124 |
| `50653915682` | success | the first green run |

Source: P:7097–7100 and P:7116, and D-292 (4) for the counting. Gap: the runs are in `## State` and on GitHub, not in a tracked
evidence file (D-292 (4)).

### D.5 Voided runs and voided reviews (`review-guard.mjs`)

- **Implementer runs voided by `compare --git`: 13 tickets.**
  - The tickets, with the decision that recorded each:
    - R-007 (D-035);
    - R-033 (D-089), R-034 (D-099, P:1209), R-036 (D-101, P:1231);
    - R-060 (D-191, P:2080), R-136 (D-188, P:2055);
    - R-156 (D-226, P:2584), R-163 (D-224 (7), Q-158 (a), P:2558);
    - R-075 (D-240), R-180 (R-180 `review.md:12`);
    - R-078 (D-264, P:3414), R-194 (R-194 Decision 4, SL:8495);
    - R-084 (round 2, D-271, P:3588).
  - Also one `Tools:` change, D-157's runner (D-158, P:1667).
  - By stage: 1 / 0 / 3 / 0 / 2 / 2 / 2 / 2 / 1.
  - Every void came from the main session's own edit of a reserved path after the snapshot, or a one-span `git rm`, not
    from an implementer's out-of-scope write. Each run was accepted and the protocol went on.
- **Reviews voided because the reviewer changed a file: none recorded.** Every recorded post-review `compare` reads
  `unchanged`: 30 `review.md` files record it in that form, the others in prose. Gap: whether every round ran the
  compare is not tallied.
- **Reviewer replies rejected by `review-verdict.mjs`** (form or an inconsistent verdict), followed by a fresh review:
  16 tickets.
  - R-013, R-015, R-016, R-017, R-025, R-027, R-032, R-034, R-055, R-059, R-089, R-092, R-099, R-185, R-223, R-254.
  - By stage: 1 / 7 / 3 / 0 / 2 / 0 / 1 / 0 / 2.

### D.6 BLOCKED replies

- **68 tickets** record at least one implementer `BLOCKED` in their `ticket.md` → Decisions or `outcome.md` (heuristic:
  lines naming the implementer's `BLOCKED`, template sentences excluded).
- By stage: 6 / 5 / 2 / 8 / 11 / 5 / 8 / 9 / 14.
- How they were settled:
  - Until 2026-12-01, by Adrian (for example D-034, D-043, D-058, D-063, D-067).
  - Then mostly by the session under D-183/D-186 (for example R-134 Decision 14, D-277 for R-247).
- Stage 9 wrote no night question; each of its `BLOCKED` was settled without the file (`gate-5.9-inventory.md` §9).
- Gap: the number of `BLOCKED` events, as opposed to tickets with at least one, is not recorded uniformly.

### D.7 Review rounds

From the `## Round N` sections of the 273 `review.md` files.

| Highest round | Tickets |
|---|---|
| 1 | 123 |
| 2 | 82 |
| 3 | 66 |
| 4 | 1 |
| 5 | 1 |

- **Tickets reviewed more than once: 150 (55 %).** By stage the mean falls from 2.79–2.89 rounds (stages 2–3) to
  1.24–1.32 (stages 7 and 9) (B.1).
- **Verdicts.** 455 of 495 round sections carry a parsable verdict line: 403 PASS and 52 FAIL, in 46 tickets
  (heuristic). FAIL tickets by stage: 4 / 7 / 8 / 5 / 5 / 4 / 1 / 4 / 8.
- **Beyond the prompt's two fix rounds**, each by Adrian's exception:
  - R-014: 4 rounds (D-044, P:515);
  - R-030: 5 rounds (D-087, D-088; R-030 `review.md` PL header).
  - D-092 (P:1021) then let the main session fix text-only notes once the rounds were spent.

### D.8 Night runs that ended badly

- **`failed-twice`: 1.** The night of 2026-11-30/12-01, run of 02:18: R-056's gate was cut twice, and R-056 was left
  `blocked` with Q-131 (SL:4664–4677, end at about 08:25).
- **`cannot-wait`: 1.** 2026-12-18/19, R-266: the night cannot wait in the foreground for a gate of about 30 minutes
  (D-026 (3); SL:12371).
- **No reason written, runner exit 3: 3.** 2026-11-21 (three runs on the five-hour limit, SL:658–659), 2026-11-25, and
  2026-12-18 (R-085 cut by the limit at 06:48, SL:12136).
- **`claude -p` runs ended with exit 1: 14** (`.night/launcher.log`), mostly the five-hour limit, each restarted by the
  runner.

### D.9 Seat-window problems and where they went

| Deployment | What it found | Where it went | Decisions |
|---|---|---|---|
| a0.4.0 | the step 4.1 bridge view problem | PATCH a0.4.1 | D-148 |
| a0.4.0 seat steps | coordinator Bash 120 s; failed check on `main` | R-121, R-122 | D-153, D-154 |
| a0.5.0–a0.5.2 | 4 problems | PATCHes a0.5.1–a0.5.3 (R-143, R-147–R-150) | D-202, D-205–D-207 |
| a0.6.0, a0.6.1 | A-101–A-107 | PATCH a0.6.1 (R-170), then R-171–R-176 first in stage 7 | D-233, D-234 |
| a0.7.0 | A-108–A-110; A-111 came from R-193's implementer | R-192–R-196 and R-197, stage 8's first tickets, with no PATCH | D-247, D-248 |
| a0.8.0 | A-115–A-117 | R-222–R-224, stage 9's first tickets | D-268 |

Gap: B.3's a0.3.0 part and B.4, the "before" baselines of M-03 and M-04, were never recorded (P:6192).

## E. Cost

### E.1 What was measured

Every measurement uses the API price list as weights, a proxy for the Max limits: input 1, output 5, cache read 0.05,
cache write 1.25 or 2.

| Evidence | Window | What it holds |
|---|---|---|
| `evidence/cost-2026-w48.md` | 2026-11-23 17:00 – 11-30 | $1,836 in API terms for 34 tickets (about $54 and about 5 % of the weekly limit a ticket). Shares: implementer 48 %, main sessions 25 % (day 373, nights 84 in $), reviewer 17 %, inventories 9 %. Reviews at `xhigh`: 85 rounds, 10 FAIL, 114 reviewer runs |
| `evidence/cost-2026-12-04.md` | 40 main sessions, 11-30 – 12-04 | 489 M. Shares: implementer 59 %, main 26 %, reviewer (high) 8 %, inventories 6 %. Replays of three levers led to D-220 |
| `cost-2026-12-05.md`, `cost-2026-12-06.md`, `cost-2026-12-09.md` | the effects of D-220 | Implementer run 3.12 M before; 1.85 M (15 runs) after; 2.26 M (39 runs); 2.74 M in stage 7 (+23 %, more Bash output) |
| `cost-2026-12-10.md` | stage windows 4–8; weekly limit | 2026-12-01–04 against 12-05–09: cost a day −37 %, a ticket −32 %, an implementer run −27 %. About 3.3 M token-equivalents per 1 % of the weekly limit before D-220 |
| `evidence/cost-bash-split/` | stages 7 and 8 | The implementer's content cost is reading files with the shell, not test output |
| `tools/rebuild-cost.mjs` (`evidence/rebuild-cost/`) | any window | The tool that replaced the session scripts of `cost-2026-12-04.md` |

### E.2 The whole run

`node adrian-rebuild/tools/rebuild-cost.mjs --out <file>` was run on 2026-12-20. It read 1426 transcripts, from
2026-11-20T14:34Z on: 211 main sessions and 1215 subagent runs. Total: **2420.8 M token-equivalents**.

| Role | Effort | Share | Runs | M a run | Calls a run | Median peak context |
|---|---|---|---|---|---|---|
| rebuild-implementer | — | 54.5 % | 469 | 2.81 | 126.6 | 275k |
| main session | — | 24.9 % | 211 | 2.85 | 149.2 | 336k |
| rebuild-reviewer | — | 6.1 % | 208 | 0.71 | 48.6 | 166k |
| general-purpose (inventories, checks) | — | 5.6 % | 100 | 1.35 | 91.3 | 231k |
| rebuild-reviewer | high | 5.0 % | 346 | 0.35 | 30.3 | 111k |
| general-purpose | high | 1.8 % | 29 | 1.46 | 97.7 | 252k |
| Explore | — | 1.7 % | 47 | 0.88 | 66.8 | 207k |
| Plan, fork, claude-code-guide, web-fetch | — | 0.5 % | 16 | | | |

- **Main session 24.9 % against subagents 75.1 %.** Of the subagents: the implementer 54.5 %, the reviewer 11.1 %,
  inventories and checks 7.4 %, the rest 2.1 %.
- The implementer's cost by class: cache reads 59.4 %, cache writes 21.7 %, output 18.9 %.
- Its content by cost: shell file reads 21.2 %, `grep` 10.9 %, `src/` reads 10.3 %, polls 9.5 %, `test/` 7.8 %,
  `taste.md` 7.6 %, `plan.md` 5.4 %, `taste-digest.md` 4.6 %.
- Derived estimate, not a measurement: at `cost-2026-12-10.md`'s calibration (about 3.3 M per 1 % of the weekly limit,
  from one period before D-220), 2420.8 M is about 730 % of a weekly limit, about 7 weekly limits in 30 days.

### E.3 Per stage

Computed here with `--since`/`--until` at the tags' commit times. A run belongs to the window of its first call.
Stage tickets interleave with the windows a little (A.2).

| Stage window | Total M | Main | Implementer | Reviewer | Other | Main sessions / subagent runs | Tickets | M a ticket |
|---|---|---|---|---|---|---|---|---|
| 2 (a0.1.1 → a0.2.0; transcripts only from 11-20 15:34 CET) | 226.4 | 18.7 % | 57.0 % | 19.7 % | 4.6 % | 20 / 107 | 19 | 11.9 (partial) |
| 3 (→ a0.3.0) | 300.1 | 17.9 % | 52.5 % | 16.7 % | 12.8 % | 21 / 120 | 18 | 16.7 |
| 4 (→ a0.4.1) | 281.3 | 26.6 % | 44.0 % | 16.1 % | 13.3 % | 30 / 135 | 22 | 12.8 |
| 5 (→ a0.5.3) | 401.2 | 27.2 % | 57.8 % | 8.6 % | 6.3 % | 32 / 189 | 41 | 9.8 |
| 6 (→ a0.6.1) | 276.4 | 28.0 % | 55.7 % | 8.1 % | 8.1 % | 22 / 141 | 29 | 9.5 |
| 7 (→ a0.7.0) | 218.7 | 23.4 % | 65.0 % | 9.3 % | 2.2 % | 16 / 107 | 33 | 6.6 |
| 8 (→ a0.8.0) | 284.1 | 29.5 % | 47.8 % | 7.7 % | 15.0 % | 30 / 176 | 32 | 8.9 |
| 9 (→ a1.0.1) | 426.6 | 25.8 % | 57.5 % | 6.9 % | 9.9 % | 40 / 227 | 62 | 6.9 |
| after a1.0.1 (this review) | 7.5 | — | — | 1.1 % | 98.9 % | 0 / 13 | — | — |

- Stages 2–9 come to 2414.8 M for 256 tickets, **about 9.4 M a ticket**. The stage windows ran a few minutes after the
  total, so their sum includes runs that started in between.
- The cost a ticket fell from 16.7 M (stage 3) to 6.6–6.9 M (stages 7 and 9). `cost-2026-12-10.md` reads most of that
  as smaller tickets after the splits, and about 12 % as cheaper work.
- From stage 5 the reviewer ran at effort `high`: 0.31–0.39 M a run against 0.63–0.81 M before.

### E.4 What is not measured

Each is a gap.

- **Before 2026-11-20T14:34Z.** No transcript exists from before then: prompt stages 0–4, all of stage 1, a0.1.1, B.2
  and the start of stage 2 (R-015). The cause is not recorded; Claude Code's transcript cleanup is a likely one.
- **The seat.** Its share of the same account (B.2's attempts, the seat windows' coordinators and jobs, the 4.8
  attempts) is not in the laptop's transcripts (`cost-2026-w48.md`, Method).
- **The weights.** How Max weighs tokens against its limits is unknown. The weekly-limit pace was measured for
  2026-12-01 to 12-10 only (`cost-2026-12-10.md`).
- **Per ticket.** There is no per-ticket attribution: the cost a ticket is a window's total divided by its commits.
- **Overheads.** The share of `## State`, handovers, inventories and sheets within the main sessions is not measured.
  `cost-2026-12-10.md` attributes stage 8's 38 % main share to them without splitting it.
- **Adrian.** His time — hours at the terminal and at the seat, reading sheets — is not recorded. Only the times of his
  answers appear in the decisions.
- **D-220 (5).** The cap on the implementer's context was never tried (D-253).

## F. What is left, for after the rebuild

### F.1 Unmeasured changes by metric

- `changes.md` holds 273 entries: 85 `measured` and **188 `unmeasured`**.
- Unmeasured by stage: 9 / 11 / 16 / 20 / 37 / 23 / 24 / 31 / 17 (`check.mjs` `course:`).
- 59 entries name more than one metric, so the rows below add up to more than 188.

| Metric (P:6862–6876) | Unmeasured entries | Where and when it is measured | State at a1.0.1 |
|---|---|---|---|
| M-10 gate time | 75 | laptop, at each close | a1.0.1: 1753.0 s (`evidence/gate-time-a1.0.1.md`). The entries stay as committed (D-285 (1)) |
| M-05 same-task pass^k and run signals | 40 | seat 4.8, then 9.1 | Signals at 4.8 against B.2 (`evidence/m05-after-a041.md`). pass^3 unmeasured: E1 failed 0 of 3, coupled to the reference (D-159). E2 is to be written with Adrian as 9.1's first item and does not exist yet (P:6798–6808) |
| M-01 fixed context per role | 37 | laptop, at each close | `evidence/context-size-a1.0.1.md` (coordinator 24,492 B, worker 9568 B; P:7121–7122) |
| M-11 failure kinds and rounds | 30 | 9.1, `limen stats` | needs landed work |
| M-02 raw request per role | 19 | 4.8, 9.1 | Read at 4.8; again at 9.1 with a project that has `AGENTS.md` (R-086, R-151) |
| M-08 owner touchpoints | 18 | 9.1 | needs landed work |
| M-06 lead time | 15 | 9.1 | needs landed work |
| M-13 context-message budget | 15 | laptop | set by R-086 |
| M-07 tokens per landed ticket | 6 | 9.1 | needs landed work |
| M-03 coordinator cache read per ticket | 5 | 9.1 | "after" only, unless B.4's copy exists (P:6192) |
| M-04 cache write after a land | 5 | 9.1 | as M-03 |
| M-09 CPU, memory, queue time | 5 | 9.1 | needs work on two projects |
| M-12 footer outside the context | 1 (R-073) | seat 7.2 | Checked at a0.7.0's step 7.2: no session file holds the block's text (SL:8417–8418) |
| M-14 start time | 1 (R-194) | 8.4, 9.1 | 8.4: 2.6–5.9 s to the context message, against 16.4–18.5 s at a0.7.0 (SL:10179) |
| M-15 synthesis share | 0 in C (new at a0.8.0) | 8.1, 8.2, whenever groups or research run | 8.2: 2 of 2 a synthesis (SL:10214). Groups and research stay off (D-265) |

Every metric that needs landed work (M-03, M-04, M-06–M-09, M-11) waits for the projects to run. They have been paused
since D-113 (2026-11-25, P:1322) and start only after the deployment (D-260 (3), D-247 (2)). Stage 9 alone has 41
unmeasured items in 31 tickets; 25 of them name no metric and 19 name no seat step either (`gate-5.9-inventory.md` §5).

### F.2 By seat step

**Steps of the deployments a0.1.1–a0.8.0.** Of the 188 unmeasured lines, 102 name a step: 1.2–9.3, with 8.2 (11
changes), 8.1 (7) and 5.3 (7) the most named. They ran at their deployments, as recorded in SL. Gap: whether every
change a line named was confirmed at its step is not tallied anywhere, and the `changes.md` lines stay as committed.

**Steps still to run** (P:6770–6844, a1.0.1):

| Step | What it settles |
|---|---|
| 9.0 | `deploy.ts` of `658fa45a` with the research timer stopped around it, the seat-check blocks, `limen migrate --dry-run`/`migrate` in the three projects (R-260's map rewrite, R-085's `removed name:` report). It is the first deployment by `main`'s script: a1.0.0 never reached the seat |
| 9.1 | M-02–M-09, M-11 and M-14 on the projects' first work; M-05 by E2 (to be written); M-02's second `AGENTS.md` copy (R-086 D1, R-151 OP1) |
| 9.2 | R-220 (fixed text again after a compaction, a team job and a research run; unmeasured without a threshold or overflow compaction, D-288 (5)), R-221 (a worker's finding only in a tool result). With a running worker: R-207's hold and continuation, R-213's steer while held, R-204's `structuredContent`. If no team starts a worker, the three stay unmeasured. Also R-228's doctor, R-222's fixture, R-249 and R-251 (their outcomes, `gate-5.9-inventory.md` §8) |
| 9.3 | R-223: a provider with no login fails naming itself, not "worker exited with code 1"; then `team-1`'s route is changed for 9.2 |
| 9.4 | R-267's seat proof: a deployment of a later commit of `main`. There is no SHA for it until work after the rebuild |
| 9.5 | Adrian turns on private vulnerability reporting (R-081, `SECURITY.md`'s `## Reporting`) |

`Next` 5 (P:7160–7164) lists what is unmeasured on the seat with no step:
- R-216's re-queue after a real five-hour limit (3.4 waits for one);
- R-228's doctor on an `EACCES` read and on the release's `.git` and `node_modules`;
- R-264–R-266's clock paths under a real limit;
- in 9.2, R-204, R-207, R-213, and R-220 unless a compaction happens; in 9.3, R-223's real no-login end;
- a repeat of `seat-check.mjs reboot` once the projects' daily steps have run (its three 5.0 lines failed on 2026-12-13
  only because they had not run yet).

D-293 makes 9.0, 9.2 and 9.3 the condition for closing the rebuild. A failed step or a seat finding is a fix of stage 9
(ticket, gate, CI run, a1.0.2) or the rollback of 0.7, Adrian's choice.

### F.3 Open points by class

- **Stage 9** (`evidence/gate-5.9-inventory.md` §4, line 664, at `2a5a675d`): 231 open points in 54 outcomes.
  - **(a) 44: a later fix the code still needs.**
    - 28 in the runtime (`src/`, `hook/`, `seat/`).
    - 16 outside it: comments 5, docs 3 (R-085 OP1 a sentence false at `HEAD`), tests 7, a rebuild tool 1.
    - Of the 44: 2 were left to "the main session decides" with no decision, 2 to the gate's placement, and 2 are
      guessed.
    - The largest counts: R-082 and R-085 with 4 each; R-230, R-232, R-249 and R-084 with 3 each.
  - **(b) 8: seat checks.** R-219 OP3, R-220 OP2, R-227 OP1, R-228 OP1 and OP2, R-237 OP1, R-251 OP2, R-260 OP3.
  - **(c) 179: notes,** closed later or informational.
  - **87 review notes** left open in 45 tickets, none blocking (`gate-5.9-inventory.md`, line 709).
    - Five of them change behaviour without a `## Change` line: R-226 n1, R-229 n2 and n3, R-250 R2 n1, R-082 n11.
- **D-285 (8)** (P:3811): the 44 (a) points and the 87 notes, none critical, are work after a1.0.0 on new branches
  (D-282 (3)) and material for Adrian's file of v1.x candidates (D-260 (3)). So are the cold read's open items (the
  `Settled` column of `## Engine facts`, R-267 OP1's `seat/deploy.ts` texts).
- **Named in `Next` 7** (P:7169–7172):
  - the open review notes of R-261 (2, 3, 5), R-262 (4), R-263 (1), R-267 (1) and R-081 (1, 2);
  - outside Limen: the uncommitted deletion of `.pi/extensions/limen.ts` in two projects, and one project's F026 docs
    change and its Q-001.
- **Later, from R-268–R-273** (their `outcome.md` → Open points), all placed as work after a1.0.0 by D-285 (8) or
  informational:

  | Ticket | Open point |
  |---|---|
  | R-268 | Review note 1: split the A-119 test's `deepEqual`; say why `OUTSIDE_ROOT` is kept. Also: a test copy of `src/` owned by root would lose test mode (none found) |
  | R-269 | Review note 4: the workflow reader takes block mappings only, a false red for `on: [push, pull_request]` |
  | R-270 | Review note 2: an entry delivered between the listing and the read fails with `ENOENT` (no test does this) |
  | R-271 | `teardown` covers only the steps given to it; a later `t.after` brings back A-122's order. The `NODE_TEST_CONTEXT` filter exists in three copies. Review notes 1 (the helper's tests belong in `test/environment.test.ts`) and 2 |
  | R-272 | Informational: the first run hid 505 of 527 entries behind `ENGINE_UNSAFE`, so further runner differences show only in later runs |
  | R-273 | Informational: `mkfifo` may outlive the engine for milliseconds |

- **Earlier gates.** Gates 5.3–5.8 placed their open points by `evidence/gate-5.N-placement.md` and the gate decisions
  (D-107, D-146, D-196, D-230, D-246–D-247, D-267–D-268). This history does not recount them.

### F.4 Accepted risks

Listed in `SECURITY.md` → `## Accepted risks`, each with its audit entry:

- **G2, deliberate tampering by a job with Limen's own files on the agents' account** (A:240–243), inside these fix
  decisions:
  - A-006, a forged land marker (A:589);
  - A-008, another job's `result` (A:619);
  - A-025, shell start-up files (A:888);
  - A-028, another job's steer inbox (A:931);
  - A-029 and A-061, a process moved to another cgroup (A:945, A:1397);
  - A-034, a forged line in the coordinator's transcript (A:1016).
- **B2c, a token encoded on purpose past the research scanner** (A:236).
- **A-067, the agents' Claude login is a file a job can read** (A:1483).
- **H-18, unlanded work lives only on the seat** (A:292).
- **A-091, the unknown test of R-042's night gate** (A:1825). This is the only finding whose whole decision is
  `accepted-risk` (`check.mjs`: accepted-risk 1).
- **Accepted risks in plan decisions:**
  - D-012's window, with the projects running on old code until a0.5.0. It was moot under D-113 and ended with a0.5.0
    (D-285 (9)).
  - R-034's old code after a rollback (P:1104).
  - Sheet options marked "accepted risk" were rejected in D-179 and D-181 (P:1918–1919, 1967).
- **Not an accepted risk:** A-119's test mode. Two tickets had taken it for one, but no decision of Adrian's accepted
  it, and it was fixed by R-268 (A:2528, P:3821).

### F.5 What the deployment's checks will settle (D-293)

- **9.0.** Whether a1.0.1 installs and runs on the seat:
  - the `deploy` and `before` blocks of `seat-check.mjs`;
  - `main`'s script, the first `NOT_ON_BRANCH`-guarded deployment;
  - the migration of the three projects' maps and the report of removed names;
  - the research timer's stop and start.
  These are the stage-9 changes that are `Mig. yes` or need the seat.
- **9.2.**
  - On every trigger, whether the bridge carries the fixed text into the resumed session (R-220) and team findings
    arrive only as tool results (R-221).
  - Whether a held team job behaves as tested with a real worker: hold, continuation, steer, `structuredContent`
    (R-207, R-213, R-204, carried from 8.1).
- **9.3.** Whether a provider without a login names itself on the real Pi 1.5.1 (R-223, A-116), the last open
  consequence of a0.8.0's deployment.
- **What they do not settle:**
  - 9.1's measurements, the "after" of M-02–M-09, M-11 and M-14 (E2 first);
  - 9.4, which needs a later release;
  - 9.5, an owner setting;
  - the 44 (a) points.
  All of these are work after the rebuild (D-260 (3), D-285 (8)).

## Gaps named above, in one list

- Sessions before `limen-rebuild-2` are unnamed and uncounted.
- Q-193 is never recorded.
- No single count of Q-numbers that reached Adrian against those settled in a sheet.
- The night of 2026-12-04/05 is missing from `.night/launcher.log`.
- No transcripts before 2026-11-20T14:34Z, so stage 1 and the prompt stages are unmeasured.
- The seat's token use, the Max weights, and Adrian's time are unmeasured.
- No per-ticket cost.
- The share of State and handovers in the main sessions is unmeasured.
- B.3's a0.3.0 part and B.4 were never recorded.
- No tally of the changes confirmed at each earlier seat step.
- Number of `BLOCKED` events, as opposed to tickets with one.
- Whether every review round ran the post-review compare.
- The CI runs live outside tracked evidence.
- Whether an "option 1" answer was the recommended option, since the sheets are untracked.
- Record discrepancies:
  - `evidence/rebuild-review/ticket.md` counts A-087 as the original audit's, but it was found on 2026-11-18;
  - the cost table gives R-041/R-046 as `day-after`, while `## Tickets` gives `night`.
