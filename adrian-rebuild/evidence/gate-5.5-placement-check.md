<!-- PL: Sprawdziłem szkic rozmieszczenia bramki 5.5 wiersz po wierszu, tylko do odczytu, przy `HEAD` `41dce7e`, wobec
plików `outcome.md` i `ticket.md`, `plan.md`, `taste.md`, `audit.md`, `.night/questions.md` i kodu. Większość wierszy się
zgadza: cytaty, numery ticketów, statusy `planned`, wolny numer R-139 i liczby w tabeli liczników. Jedno miejsce
docelowe jest błędne: R-125 OP 2 trafia do R-073, którego „footer” to wpis czatu, a nie stopka TUI Pi. Dwie linie
kroków na seacie sprawdzają złe miejsce (R-056 OP 6, R-059 OP 6). Są też nieaktualne numery linii, dwa notatki
wykraczające poza zakres ticketu i trzy częściowe pozycje `## Unmeasured`, których szkic nie rozmieszcza. Pytań, które
tylko Adrian mógłby rozstrzygnąć, szkic sam nie rozstrzygnął. -->

# Check of the gate 5.5 placement draft

Checked read-only at `HEAD` `41dce7e` (branch `adrian-rebuild`). The draft is dated `0d2fbe4`. Between the two,
`41dce7e` changed only `adrian-rebuild/tools/role-context.mjs`, `tools/test-context-size.mjs` and
`evidence/role-context-r127/` (`git diff --stat 0d2fbe4 41dce7e`). Each row was checked against its `outcome.md` →
`## Open points` / `## Unmeasured` text, the `plan.md` rows, notes, decisions and `## Deployment` → After stage 5, and the
code it cites (`git show HEAD:<path>`).

Confirmed, with no finding (summary):
- Every cited OP and Unmeasured text matches its gist.
- All nine destination tickets are `planned` (`plan.md:2919`, `:2922`, `:2926`, `:2928`, `:2930`, `:2935`, `:2939–2941`).
- The existing notes the draft leans on are real: R-082 at `:3383`, `:3385`, `:3487`; R-077 at `:3473`; R-073 at
  `:3394`; R-085 (D-146 (2)) at `:3545`; R-081 (gate 5.4) at `:3524`; R-062 at `:3480`; R-133 at `:3409`.
- Every closed claim holds at `HEAD`:
  - R-054 OP 4: `src/job/landing.ts:773`.
  - R-133 OP 3: `src/project/setup.ts:56`.
  - R-134 OP 6: R-135 Decision 9 and `src/project/main-move.ts:6`.
  - R-131 OP 1: the sentence is in no file.
  - R-132 OP 5: R-051 Decision 5 and `src/job/wake-text.ts:56–58`.
  - The 12 (b) closures: docs hold no `LIMEN_COORDINATOR`, `docs/seat/coordinator-handoff.ts` is gone,
    `seat/coordinator.ts:33` imports `SWEEP_PATH`, and the rest are as the draft says.
- R-133 OP 1 is still open (`src/project/summary.ts:90`, `:132`, `:215–229`).
- The R-139 defects are real: `src/job/session-commands.ts:8` matches the last two `<` of `<<<`, and
  `src/runtime/mistake-guard.ts:63–73`.
- R-139 is free (`grep -n '^| R-1[34][0-9] '` ends at R-138, `plan.md:2934`).
- The step texts cited as "done" are real: 5.1 `/bin/sh` at `:3878`, 5.4 at `:3894–3896`, 5.5 at `:3900–3901`, 5.11
  at `:3912–3913`, 5.16 at `:3927–3929`, 5.17 at `:3934–3936`, 5.18 at `:3938–3939`.
- D-004 together with `## Stages` (`plan.md:2741–2742`) supports "until R-071 the coordinator lands after Adrian's
  word".
- The counts reconcile: (a) 19 + 3 + 12 + 25 = 59; (b) 2 + 17 = 19; section 4 1 + 5 + 3 = 9.

## Discrepancies

| Row of the draft | What is wrong | Evidence | Proposed correction |
|---|---|---|---|
| Notes: R-125 OP 2 → note R-073 | Wrong destination. R-073's "footer" is the chat-entry footer that follows a coordinator reply (T-15 (5), T-16: `appendEntry` with `registerEntryRenderer`, "Done / In progress / Waiting for you"). It is not Pi's TUI footer, which `hook/statusline.ts` sets with `ui.setFooter`. No planned ticket rewrites `hook/statusline.ts`. | `taste.md:896`, `:900`, `:904–906`; `plan.md:2690` (stage 7: "a footer follows every coordinator reply"); `hook/statusline.ts:80`; `src/runtime/pi-api.ts:158`, `:168` | Make it **no change**. Reason, its own text: "Only a Pi whose values differ from the declared shapes gets there". Pi is pinned to 1.5.1, and any other version is refused (`ENGINE_VERSION`, `src/platform/requirements.ts:95`). Step 5.18 draws the footer on the seat. Counts: R-073 4 → 3, (a) notes 19 → 18, (a) no change 25 → 26, R-073's ticket list unchanged. |
| Seat steps: R-056 OP 6 → 5.16 | The line runs `resolvectl query ipv4only.arpa` as the agents' account. The same step's check for R-056 OP 4 expects `resolvectl query` to fail for that account, so the DNS64 line passes vacuously and shows nothing about the seat's resolver. | `plan.md:3927–3929`; R-056 `outcome.md:341–343`, `:347–350` | Run it as root, or as the proxy's account, whose `dns.promises.lookup` is the one that matters: `resolvectl query ipv4only.arpa` returns no IPv6 address. Any other IPv6 prefix is a finding. |
| Seat steps: R-059 OP 6 → 5.18 | "`limen seat sweep --status` names no `ANSWER_INVALID`" cannot fail: `--status` prints only "limen-usage.service failed; read why: `journalctl --user -u limen-usage.service`". The poll's code reaches only that journal. | `src/runtime/sweeping.ts:117–124`; `src/project/summary.ts:274–283`, `:289–296`; `seat/usage-poll.ts:180` | Replace with: "as the agents' account, `journalctl --user -u limen-usage.service` holds no `ANSWER_INVALID`, and `limen seat sweep --status` prints `limen-usage.timer is active` with no failed service". |
| Notes: R-055 OP 6; R-128 OP 2 → note R-082 (line references) | The three walks are cited at R-128's line numbers. At `HEAD` they are elsewhere: `:78` is a line inside `safeParents`, and `:232` and `:257` are closing braces. | `src/integrations/github-doctor.ts:77`; `src/integrations/github-poller.ts:245`; `seat/github-setup.ts:280` (`git grep` at `HEAD`) | Cite `safeParents` `github-doctor.ts:77`, `privatePath` `github-poller.ts:245`, `rootOnly` `seat/github-setup.ts:280`. In a `## Tickets` note, write them "at a0.5.0" as gate 5.4's notes do. |
| Notes: R-055 OP 6; R-128 OP 2 → note R-082 (scope) | R-082's row is "Lint debt, casts and swallowed errors reach zero" (T-27, T-01). Folding three uid-list walks and three name/SHA patterns into one module each is T-25 (1) and changes what the watcher and the read-only check accept (R-055 OP 6). The draft concedes T-25 is not among R-082's sources, so the note widens the ticket's scope. | `plan.md:2940`; R-055 `outcome.md:437–440`; `taste.md:1231–1236` | Record the widening as the session's decision in D-146 (2)'s form: R-082's Sources gain T-25, its Size is reconsidered, and it is listed in one line. Otherwise open a stage-9 fix ticket for T-25 (1). A bare note is not enough. |
| Notes: R-135 OP 2 → note R-069 | R-069 is "Review rounds per ticket and `limen escalate`" (A-015, T-05). The point itself sets R-069's `abandon` apart ("is for escalations"). D-182 (5) adds the dependency without tying R-069 to dropping an owner change. The remedy root uses today, moving the record aside, is in no doc at `HEAD`. | `plan.md:2926`, `:2287–2288`; R-135 `outcome.md:241–244`; `git grep -i aside HEAD -- docs` (none) | Settle the text now: the main session adds root's move of a dropped owner change's record to `docs/seat/README.md` → The owner channel (D-092: text). If an action is wanted, record it as a widening of R-069's scope, or as its own fix ticket, not as a note that assumes it. |
| New fix tickets: `Tools:` commit; R-130 OP 2 (role-context lines) | `role-context.mjs` `:97` and `:253` are `0d2fbe4`'s. `41dce7e` rewrote the file, and the uses are now at `:125` and `:322`. "A no-op there" is no longer shown: since `41dce7e`, `fixture()` runs a ref's own `limen init` with `LIMEN_PACKAGE` for refs before R-127, which include refs before R-130 (a0.4.1), whose stub read that name. | `git show HEAD:adrian-rebuild/tools/role-context.mjs` lines 112–127, 316–322; `git diff --stat 0d2fbe4 41dce7e` | Date the draft at `41dce7e`. Limit the commit to `same-task.mjs:265` (`coordinatorHooks()`, no `LIMEN_PACKAGE`) and, if its test needs it, `fake-pi-rpc.mjs:46`. Leave `role-context.mjs` unless a re-check at `41dce7e` shows that measuring a pre-R-130 ref gives the same bytes without the name. |
| Seat steps: R-055 OP 5 → 5.15 (second half) | "The agents' account cannot list `/run/credentials/limen-owner-channel.service/`" tests the wrong reader. OP 5's guessed risk is a program that the owner channel's own `upload-pack` starts, running as the owner channel account, which reads that folder by design ("which the account reads"). | R-055 `outcome.md:432–436`; R-055 `ticket.md` → Decision 15 | Keep only the `uploadpack.packObjectsHook` marker check, which tests the boundary OP 5 names. Drop the listing check. |
| Seat steps: R-122 OP 1 → 5.22 | "`gh auth status` names the read-only token": `gh auth status` shows the account and where the token is stored (scopes only for classic tokens). It cannot show that a token is read-only. | R-122 `outcome.md:198–202`; `docs/seat/agent-setup.md:142` ("`gh auth status` here names where the token is stored") | "As the agents' account, `gh auth status` exits 0" plus the existing `gh api repos/<owner>/<repo>/actions/runs` call. Read-only is set when 5.1 creates the token. |
| Seat steps: R-054 OP 5 → 5.8; `## Adrian` | The draft states Q-150's criterion as "every file Claude Code loads from a worktree as its configuration". Q-150's text is "every file Claude Code reads as instructions in a job's worktree". `.mcp.json` is configuration that starts programs; the closer source is `.claude/**` (settings and hooks; D-179 (3), A-096, D-181 (4)). The settlement still holds. | `.night/questions.md:1702–1704`, `:1711–1713`; `plan.md:2256–2262` | Quote Q-150 exactly, and rest the conditional widening on `.claude/**`'s reason (Claude Code configuration that runs code from the worktree) together with Q-150 (3)'s "neither is loaded today". |
| Ambiguities and No change: R-050 OP 4 | "Closed in substance by R-137 F1" overstates F1. `workspaceRoot` is unchanged at `HEAD` (`!isGitRepository(root)`). F1 added a separate `workspaceByEntries` for other accounts and changed no caller of `workspaceRoot`. The no-change rests on who calls it. | `src/project/git.ts:59–62`, `:63–70`; callers per `git grep 'workspaceRoot(\|checkoutRoot(\|projectRootAt(\|limenRoot(' HEAD` | Reason: "kept: every caller of `workspaceRoot`, `checkoutRoot`, `projectRootAt` and `limenRoot` runs as the agents' account in its own checkouts; the poller and the alerts use `workspaceByEntries` since R-137 F1; `seat/coordinator.ts:222` checks the account first". |

## Missing points

These are parts of `## Unmeasured` items that name no M-NN and no seat step for that part. The inventory notes them in
section 4 but does not count them among its 9 flagged items, and the draft does not place them:
- **R-050 `## Unmeasured`, item 3, jiti's transpile time with its cache off (Risk 3)**, R-050 `outcome.md:381–382`.
  Proposal: a line in step 5.10, which already names the jiti cache path; or no change with Risk 3's reason.
- **R-055 `## Unmeasured`, the systemd side**: `systemd-analyze verify` of the units, `ReadWritePaths=` with
  `ProtectSystem=strict`, and `setfacl -R` with default entries on real trees (R-055 `outcome.md:413–414`). The draft's
  R-055 row covers only the gc and race part. Proposal: a line in step 5.1 after
  `owner-channel.ts install --account <name>`.
- **R-128 `## Unmeasured`, the first and third parts**: `limen seat sweep --install` rewrites `limen-sweep.service` with
  the declared `PATH`, and an extension the owner selected from the account's folders refuses with `BAD_EXTENSION`
  (R-128 `outcome.md:189–193`). Step 5.6 holds only the second part. Proposal: two lines in step 5.6.

Section 3 ambiguity left unresolved:
- **R-115 OP 3**, marked (c) "ambiguous between (a) and (c)" in the inventory: a `powershell` call is read by the POSIX
  `simpleCommands` (R-115 `outcome.md:148–151`). The draft resolves the other (a/c) points but not this one. Proposal:
  no change, by its own reason ("the seat runs the agents on Linux, where Pi's `bash` tool is the one that runs").

D-186 check:
- No row settles something only Adrian could answer. The three nearest are settled by a source: R-054 OP 5 by Q-150 and
  D-181 (6); R-060 OP 2 by T-42's Security sentence and "Adrian does not want them"; R-051 OP 2 by A-012 and D-004 with
  `## Stages`.
- No row goes to Adrian.

## Counts

- Rows checked: 100 table rows (9 ambiguities, 18 notes, 3 fix-ticket rows, 17 seat lines, 53 no change), plus the
  R-139 and `Tools:` proposals, `## Adrian` and the counts table.
- Discrepancies: 11 (one wrong destination, two seat lines that check the wrong thing, two notes outside their
  ticket's scope, two stale-reference findings, four lesser wording or check fixes).
- Missing: 4 (3 partial `## Unmeasured` items, 1 unresolved (a)/(c) ambiguity).
