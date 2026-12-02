<!-- PL: Ticket R-058: dzwonek GitHuba wpisuje koordynatorowi tylko wskaźnik (repo, numer, claim, autor `@limen` z prawem
zapisu, SHA, polecenia), a treść wątku koordynator czyta poleceniem `limen github show <root> <claim>` jako wynik narzędzia,
w oznaczonym bloku i z limitem długości; tekst autorów bez prawa zapisu wypada z claimu; komentarze App na GitHubie
niosą pola Limena, a fragment wyniku trafia tylko do repo prywatnego i tylko po skanie sekretów (A-026). Napisany 1.12
w dzień (`limen-rebuild-62`) z faktów zebranych przez sesję główną; fakty sprawdzone ponownie na `c2dbe44` 2.12
(`limen-rebuild-67`, decyzje 4–9); decyzja 10 poprawia regułę gałęzi i daje poleceniu root, 11–13 to poprawki po
bramce i dwóch rundach recenzji. Stan: `done`. -->
# R-058 GitHub text reaches the coordinator only as a tool result

## Problem

The doorbell types a thread's title, body, whole discussion and triggering comment into the coordinator's Herdr pane
as if Adrian had typed them, next to the commands that start jobs; one sentence is the only boundary, and comments
by anyone are included (A-007). The App posts the job's result or log tail and the job's branch name to the thread
with no check of the repository's visibility and no scan (A-026).

Sources (each quoted as decided):
- A-007: "The coordinator gets only a pointer from the doorbell (repo, number, `@limen` author, SHA, requested action);
  it fetches the content with a command (e.g. `limen github show <claim>`) as a tool result, wrapped and
  length-limited; text from authors without write access is dropped; everything is built from the poller's private
  claim, never from a checkout copy."
- A-026: "Doorbell comments carry Limen fields (state, job id, SHA, a stable link); a branch name must match
  `limen/<id>`. Before posting, code checks the repo's visibility through the API: a public repo gets only Limen
  fields; a private repo also gets the result fragment after the B2c secret scanner, and on a hit only Limen fields plus
  'content withheld'. Unknown visibility counts as public."
- Notes on R-058 in `## Tickets`: `limen github status` prints the claim copy's `job` "only in the form of a job id"
  (D-080, R-099 Open point 9); "R-105's read-command ratchet lists `src/commands/github.ts` with R-058 …; each ticket's
  criteria include that its entry is gone from that ratchet" (D-116 (2)).
- z. 15: data, not instructions; T-25 (1): one module per guarantee; T-27: outside data typed at the boundary.

Facts at `c2dbe44` (checked again at protocol step 2; Decision 4):
- `doorbellPrompt` (`src/integrations/github-claims.ts:634-651`) puts `claim.title`, `claim.body`, `claim.discussion`
  and `claim.command` into the text that `promptCoordinator` types with `herdr agent prompt` into the registered pane
  (`:603-632`; R-131 Decision 1); the readable claim copy is read by `readableClaim` (`:589-595`) from the poller's
  state (R-057), through `copyText` (`:567-578`) and `claimOf` (`:559-561`); `doorbellStatus` (`:670-687`) prints the
  newest copy's `job` as the copy holds it.
- The job's task, `githubJobInstruction` (`src/integrations/github-claims.ts:812-831`), carries the same four fields,
  each labelled untrusted.
- The claim's bounded fields: title 500, body 6,000, discussion 12,000, triggering comment 4,000 characters
  (`src/integrations/github-poller.ts:712-719`, in `newClaim`); `discussionOf` (`:732-775`) keeps every entry, whoever
  wrote it, each cut at 1,200 (`:762`); `authorized` checks a login through the collaborator permission (`:551-557`),
  used today for the trigger's author (`accept` `:624`, `acceptIssue` `:659`) and a fork pull's author (`forkRefusal`
  `:600`); the thread's author is `user` of `Pull` and `Issue` (`:61`, `:75`).
- The start comment in `reconcileJob` (`src/integrations/github-poller.ts:476-503`, the start comment `:483-488`)
  embeds the record's `branch` unchecked (`:487`); the terminal comment posts `result` or the log's last 10 lines, cut
  at 1,600 (`:492-502`); `reply` posts through the App (`:329-350`); the coordinator's `github resolve` answer is posted
  by `answerReply` (`:361-363`, used at `:380` and `:471`); `refusalReply` (`:369-371`) and the pending notice
  (`:421-426`) carry only the poller's own text and GitHub's logins.
- No secret scanner exists in `src`, `seat`, `hook` or `bin` (`git grep -i 'scanner\|redact'`); "B2c" names the
  agents' egress list (`seat/egress.ts:2`).
- `src/commands/github.ts` holds the read commands `githubStatusCommand` (`:27`) and `githubDoctorCommand` (`:31`)
  beside the change commands; `MIXED_COMMAND_FILES` holds it → R-058 (`test/structure.test.ts:1355-1358`, the entry at
  `:1357`); `READ_WAITS` (`:1366-1386`).
- The texts that describe the doorbell's context: `templates/modules/github/manual.md:2` ("It supplies the repository,
  claim ID …, actor, PR or issue description and discussion …"), `docs/remote.md:164` ("The PR title, body,
  discussion, triggering text … are supplied as bounded, explicitly untrusted context"), and the `github` commands in
  `docs/commands.md` (`:100-120`, `:289-298`).

## Change

1. The pointer: `doorbellPrompt` gives only Limen's fields: the registered root, the repository, pull request or
   issue, its number, the claim id, the `@limen` author (who passed the write check), the base and head SHAs of a pull
   request, the thread's URL, and the commands: `limen github show <root> <claim>` to read the request (Decision 10
   (b)), then `github review`, `github work` or `github resolve` as today. No title, body, discussion or comment text.
2. `limen github show <root> <claim>` (Decision 10 (b)), a read command: prints the readable copy's title, body, discussion and triggering
   comment, each in a block that opens and closes with a fixed line naming it untrusted GitHub data, a line inside the
   text equal to a closing line neutralised; the whole cut at 24,000 characters with the cut marked and the thread's URL
   named; a claim the poller wrote none of refuses as `readableClaim` does. It reads only the poller's copy.
3. Authors without write access: `discussionOf` keeps an entry only when its author passes the write check (one check
   per login per pass), and replaces the others with one line counting them; a thread whose author fails the check
   keeps neither title nor body, each replaced with a fixed line saying it is withheld. The job's task, built from the
   same claim, gets the same text.
4. Outbound (A-026), in a module of its own, `src/integrations/github-outbound.ts` (new; Decision 6): the
   repository's visibility read once per pass (`private` of the repository from the API; any failure or other value
   counts as public); the start comment names the branch only when it is the claim's own branch, `githubBranch(claim)`
   (Decision 10 (a)); the terminal comment carries the state, the job id, the head SHA when the record
   has one and the stable link, and in a private repository also the result fragment as today, after the scan; the
   coordinator's answer of `github resolve` is scanned too. A scan hit posts the Limen fields and "content withheld".
5. `src/integrations/secret-scan.ts` (new): one list of patterns of the credentials the seat holds or a job could
   print: GitHub tokens (`ghp_`, `gho_`, `ghu_`, `ghs_`, `ghr_`, `github_pat_`), Anthropic keys and Claude tokens
   (`sk-ant-`), PEM private key blocks, AWS access key ids, and home paths (`/home/<name>/`, `/root/`); a match
   anywhere is a hit.
6. `limen github status` prints the claim copy's `job` only when it has the form of a job id.
7. The read commands (`github status`, `github doctor`, `github show`) move to `src/commands/github-read.ts`, so
   `src/commands/github.ts` leaves `MIXED_COMMAND_FILES`; every wait they still reach is listed in `READ_WAITS` by
   reason or cut.
8. Texts: `docs/commands.md` and `docs/remote.md` name `github show` and the pointer; the manual's doorbell line
   (`templates/modules/github/manual.md`) says the request is read with `github show`; the golden help.
9. Tests: `test/integrations/secret-scan.test.ts` (new; each pattern found, ordinary text and job ids not),
   `test/integrations/github-claims.test.ts` (the pointer holds no title, body, discussion or comment text, also when
   they hold a fake closing line), `test/integrations/github-poller.test.ts` (a comment by an author without write
   access dropped and counted; a thread by such an author withheld; a public, an unknown and a private repository's
   terminal comment; a scan hit withheld; a branch other than the claim's own omitted), `test/cli/github.test.ts` (`github show`
   wraps, cuts at the limit and refuses a missing claim; `github status` with a malformed `job`),
   `test/structure.test.ts`, `test/registry.test.ts`, `test/help.test.ts`.

## Out of scope

- The Herdr pane as the doorbell's way in (R-131 Decision 1); a wake as a custom message (R-051).
- The job's task's wording beyond the dropped text (Change 3).

## Acceptance

- AC-1: `node --test test/integrations/secret-scan.test.ts test/integrations/github-claims.test.ts test/integrations/github-poller.test.ts` → exit 0.
- AC-2: `node --test test/cli/github.test.ts test/structure.test.ts test/registry.test.ts test/help.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-058.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-058.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n '"src/commands/github.ts", "R-058"' -- test/structure.test.ts` → exit 1.
- AC-7 (judgment): no text written on GitHub reaches the coordinator's turn except through `github show`'s tool
  result; nothing a job wrote reaches a public thread; a secret pattern is never posted.

## Migration

No file changes form: claims written before the deployment keep their fields and `github show` reads them; their text
from authors without write access stays until the claim ends. The CLI gains a command and changes none.

## Risk

- A coordinator that answers from the pointer alone, without `github show`, answers without the request; the pointer
  names the command first.
- A pattern list misses a credential form; the private repository is the only place a fragment goes.

## Rollback

`git revert $(git log --format=%H --grep='^R-058:' adrian-rebuild --)`; nothing on disk changes.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-62`), each by the session under D-183 (D-184 (6)):
1. No secret scanner exists; A-026's "B2c secret scanner" is built here as one pattern module, since the decision needs
   one now and the research queue scanner of stage 8 is another thing.
2. The coordinator's `github resolve` answer goes through the same scan, since it is posted to the same threads.
3. `github show` cuts at 24,000 characters, above the sum of the claim's bounded fields (22,500), so a whole claim fits.

Settled at protocol step 2 (2026-12-02, by day, `limen-rebuild-67`, at `c2dbe44`), each by the session under D-183
and D-186:
4. The cited files moved places since `f96689d` (R-131, R-132, R-051, R-052 and R-053 changed them) without changing
   what the facts say; the Problem's facts are those of `c2dbe44`, with three the ticket did not cite: the job's task
   (`githubJobInstruction`), the two replies that carry only the poller's text, and the texts of Change 8.
5. The two notes on R-058 in `## Tickets` are Changes 6 and 7 (D-080, R-099 Open point 9; D-116 (2)). Change 6's
   reason at `c2dbe44`: since R-057 the readable copy lies in the poller's state at 0640, which a job cannot write, but
   its `job` is the id `matchedGithubJob` found in `.limen/jobs/`, which a job can write; so the field is still printed
   only in the form of a job id. Change 7: the ratchet's entry goes (AC-6), and every wait the read commands of
   `src/commands/github-read.ts` reach is listed in `READ_WAITS` with its reason or cut.
6. Change 4's module is `src/integrations/github-outbound.ts`; it and the ticket's other new files
   (`src/integrations/secret-scan.ts`, `src/commands/github-read.ts`, `test/integrations/secret-scan.test.ts`) are free
   basenames in the tree at `c2dbe44` (D-189). The outbound rules are tested through the poller, in
   `test/integrations/github-poller.test.ts` (Change 9), so no second test file names the module.
7. The coordinator's `github resolve` answer is posted in a public repository too, after the scan, as in a private
   one: it is the coordinator's own reply to the request, not a job's output (AC-7 names what a job wrote), and
   withholding it would leave `resolve` silent in every public repository; a scan hit posts the Limen fields and
   "content withheld" instead. The refusal reply and the pending notice keep their text.
8. `GithubClaim` gains no field: the visibility is read once per pass and kept with the pass in memory, and the
   withheld text replaces the claim's existing fields, so a revert reads every claim written after the deployment (the
   lesson of R-051 Decision 7). `githubJobInstruction` keeps its four fields (Out of scope), which since Change 3 hold
   the same filtered text.
9. `github show` reads only the poller's readable copy through `readableClaim` (no lock, no write), so the T-04 read
   test of `test/registry.test.ts` holds for it; it is not a coordinator-only command, since a job of the same account
   already gets the same text in its task.

After the implementer's first `DONE` (2026-12-02, by day, `limen-rebuild-67`), each by the session under D-183 and
D-186:
10. (a) The start comment names the branch only when it equals `githubBranch(claim)`
    (`src/integrations/github-review.ts:147-148`), the branch with which `github review` and `github work` spawn every
    job of the claim (`src/integrations/github-claims.ts:296`), built from the poller's claim and not from the record.
    Change 4's `limen/<job id>` is never a GitHub job's branch, so the literal rule would name none; A-026's "a branch
    name must match `limen/<id>`" asks for a name of Limen's own form, which this is. A record whose branch differs
    gets no branch in the comment. (b) The command is `limen github show <root> <claim-id>`, the root first as in
    `github review`, `github work` and `github resolve`: the manual tells the coordinator to name the registered root
    even when its tab is in another repository, and an `issue-<number>` claim id repeats across projects, so a claim
    read from the working directory's project could be another project's. The pointer names the command with the
    root filled in; Change 2, the help, the docs and the tests follow. (c) The implementer's deviations are accepted:
    `github ensure` moves to `src/commands/github-read.ts` with the other read commands; the two new modules
    `src/integrations/github-copy.ts` and `src/integrations/github-coordinator.ts` (free basenames, D-189) take the read
    commands' code out of `github-claims.ts`; the cut counts only the request's four texts; the scan reads the whole
    text the fragment is cut from; a failed visibility read is named on the poll's stderr.
11. The main session's gate after Decision 10 failed on one test outside Change 9's list (2302 of 2303):
    `test/s10-doorbell.test.ts:250`, whose fake GitHub gave no visibility, so the repository counted as public and
    the terminal reply rightly carried no fragment. Caused by the change, not a flaky test (z. 17): the fake GitHub
    answers the repository read with `private: true`, and the end-to-end keeps asserting the fragment; the assertion
    is unchanged. The gate after it: 2303 of 2303.

Review round 1 (2026-12-02, `limen-rebuild-67`): `PASS` with five notes (`review.md`); the fixes, by the session under
D-183 and D-186:
12. F1: the three terminal-reply tests of `test/integrations/github-poller.test.ts` (public, unknown visibility,
    private with a secret) each fail at `HEAD` only on the fragment: the `Request:` line is asserted in a test of its
    own, not in `limenFields` of those three. F2: a test that a failed visibility read prints its line on the poll's
    stderr (`<root>: the visibility of <repo> is unknown, …`) and the pass goes on with the repository as public. F3:
    `github show` splits the request's text on every line terminator (`\r\n`, `\r`, `\n`, U+2028, U+2029) and
    compares each line with the block lines after removing format characters (`\p{Cf}`) and trimming, so a forged
    closing line after a lone `\r` or with a zero-width character is marked too; tested. F4: the `github show` golden
    test is split into the blocks and the marking of a forged closing line. Note 4 (bot accounts dropped and counted)
    no change: it fails safe, as A-007 asks; `outcome.md` → Open points.

Review round 2 (2026-12-02, `limen-rebuild-67`): `PASS` with two notes (`review.md`); the last round of fixes, by the
session under D-183 and D-186:
13. F5: F2's test in `test/cli/github.test.ts` asserts only the stderr line of the unknown visibility and that the
    poll goes on (exit 0, the terminal reply posted with the job's state), not the missing fragment, which
    `test/integrations/github-poller.test.ts` tests alone; so it fails at `HEAD` on the stderr line only. F6:
    `github show` on a poller's state this account cannot enter exits 4 with `GITHUB_STATE`, as `docs/remote.md`
    says, tested beside the other commands' `GITHUB_STATE` tests (R-057 Decision 12).
