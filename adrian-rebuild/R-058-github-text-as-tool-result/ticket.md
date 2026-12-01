<!-- PL: Ticket R-058: dzwonek GitHuba wpisuje koordynatorowi tylko wskaźnik (repo, numer, claim, autor `@limen` z prawem
zapisu, SHA, polecenia), a treść wątku koordynator czyta poleceniem `limen github show <claim>` jako wynik narzędzia,
w oznaczonym bloku i z limitem długości; tekst autorów bez prawa zapisu wypada z claimu; komentarze App na GitHubie
niosą pola Limena, a fragment wyniku trafia tylko do repo prywatnego i tylko po skanie sekretów (A-026). Napisany 1.12
w dzień (`limen-rebuild-62`) z faktów zebranych przez sesję główną. Stan: `ready (D-184)`, po R-051 i R-057. -->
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

Facts at `f96689d`:
- `doorbellPrompt` (`src/integrations/github-claims.ts:615-633`) puts `claim.title`, `claim.body`, `claim.discussion`
  and `claim.command` into the text that `promptCoordinator` types with `herdr agent prompt` (`:585-613`); the readable
  claim copy is read by `readableClaim` (`:570-576`) from the poller's state (R-057).
- The claim's bounded fields: title 500, body 6,000, discussion 12,000, triggering comment 4,000 characters
  (`src/integrations/github-poller.ts:676-684`); `discussionOf` keeps every entry, whoever wrote it, each cut at 1,200
  (`:695-738`, `:726`); `authorized` checks a login through the collaborator permission (`:512-521`), used today
  only for the trigger's author.
- The start comment embeds the record's `branch` unchecked; the terminal comment posts `result` or the log's last 10
  lines, cut at 1,600 (`src/integrations/github-poller.ts:447-466`); `reply` posts through the App (`:302-330`); the
  coordinator's `github resolve` answer is posted by `answerReply` (`:353`, `:435`).
- No secret scanner exists in `src`, `seat`, `hook` or `bin` (`git grep -i 'scanner\|redact'`); "B2c" names the
  agents' egress list (`seat/egress.ts:2`).
- `MIXED_COMMAND_FILES` holds `src/commands/github.ts` → R-058 (`test/structure.test.ts:1266-1269`); `READ_WAITS`
  (`:1277-1299`).

## Change

1. The pointer: `doorbellPrompt` gives only Limen's fields: the registered root, the repository, pull request or
   issue, its number, the claim id, the `@limen` author (who passed the write check), the base and head SHAs of a pull
   request, the thread's URL, and the commands: `limen github show <claim>` to read the request, then `github review`,
   `github work` or `github resolve` as today. No title, body, discussion or comment text.
2. `limen github show <claim>`, a read command: prints the readable copy's title, body, discussion and triggering
   comment, each in a block that opens and closes with a fixed line naming it untrusted GitHub data, a line inside the
   text equal to a closing line neutralised; the whole cut at 24,000 characters with the cut marked and the thread's URL
   named; a claim the poller wrote none of refuses as `readableClaim` does. It reads only the poller's copy.
3. Authors without write access: `discussionOf` keeps an entry only when its author passes the write check (one check
   per login per pass), and replaces the others with one line counting them; a thread whose author fails the check
   keeps neither title nor body, each replaced with a fixed line saying it is withheld. The job's task, built from the
   same claim, gets the same text.
4. Outbound (A-026), in a module of its own: the repository's visibility read once per pass (`private` of the
   repository from the API; any failure or other value counts as public); the start comment names the branch only when
   it is `limen/<job id>` of that job; the terminal comment carries the state, the job id, the head SHA when the record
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
8. Texts: `docs/commands.md` and `docs/remote.md` name `github show` and the pointer; the manual's doorbell line says
   the request is read with `github show`; the golden help.
9. Tests: `test/integrations/secret-scan.test.ts` (new; each pattern found, ordinary text and job ids not),
   `test/integrations/github-claims.test.ts` (the pointer holds no title, body, discussion or comment text, also when
   they hold a fake closing line), `test/integrations/github-poller.test.ts` (a comment by an author without write
   access dropped and counted; a thread by such an author withheld; a public, an unknown and a private repository's
   terminal comment; a scan hit withheld; a branch not `limen/<id>` omitted), `test/cli/github.test.ts` (`github show`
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
