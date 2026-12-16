<!-- PL: Wynik R-229 (16.12, przy `2c769b52`, PASS w rundzie 1): pliki pollera GitHuba czytają JSON przez
walidatory granicy (`githubData`, `githubClaimOf`, walidatory powiązania, odpowiedzi bez joba, kursorów i odpowiedzi
GitHuba), uszkodzony plik lub odpowiedź daje BAD_DATA z plikiem i polem (N7), nieoczekiwany status to nowy kod
GITHUB_API, a uprzywilejowany koordynator w pollerze to GITHUB_PRIVILEGED. Zapadki spadają: UNTYPED 36→31, JSON.parse
17→9, rzutowania 26→15, handlery pollera 7→5, review 1→0, ERRNO_TYPED bez linii review. `## Fails before` to przebieg
sesji głównej. Stan: zamknięty. -->

# R-229 outcome

## What was done

1. **Validators** (Change 1). `src/integrations/github-review.ts` holds the validators of the GitHub module's data,
   beside the types they check, each a function so the load order of `src/boundary.ts` does not matter:
   `githubData(file, text, validator)` (parse through `parseJson`, throw the `BadData`, the main path's read),
   `githubNumber`, `repositoryName`, `commitId`, `pullRef` (the former `/^[\w./-]+$/`, now `PULL_REF`), `claimIdOf`,
   `bindingOf` and `githubClaimOf`. `src/integrations/github-poller.ts` holds the validators of the no-job answer
   (`noJobAnswerOf`, `answererOf`), the two cursors (`issueCursorOf`, `commentCursorOf`) and of GitHub's answers
   (`commentOf`, `pullOf`, `issueOf`, `discussionEntryOf`, `receiptOf`, `permissionOf`, `tokenOf`, `numberedOf`,
   `accountOf`, `repositoryOf`), each beside its type. `api(path, token, validator, method?, body?)` reads every
   successful answer through its validator (`response.text()` into `githubData`), so both casts of `api` go; the
   repository's visibility keeps its own reader (`anyAnswer`, judged by `readVisibility`). `src/integrations/github-copy.ts`
   `claimOf(root, id, text)` reads a readable copy through `githubClaimOf` and names the copy's path; its two callers in
   `src/integrations/github-claims.ts` pass the root and the claim id. `src/boundary.ts` gains `optionalFields(fields,
   field, readers)`: the optional fields present, in the order the object holds them, none holding undefined
   (`exactOptionalPropertyTypes`), so a claim read and written again keeps the text the poller wrote.
2. **N7** (Change 2). `noJobAnswer(root, claim)` reads the answer with `readJobFile`, takes its empty text (no file, or
   a file `readJobFile` does not take) as no answer with an explicit check, and reads any other text through
   `noJobAnswerOf`: a damaged answer throws BAD_DATA naming `.limen/github/outcomes/<id>.json` and the field. The
   `.catch(() => undefined)` of `takeAnswer` is gone; an older Limen's answer, whose `coordinator` is a Herdr pane,
   still reads and is still not taken (the test "takes no no-job answer that … names a pane" passes).
3. **Typed throws** (Change 3, Decision 1). `:239` is `statusFailure` → `apiFailure`: `GITHUB_API`, class
   `environment`, message `GitHub <METHOD> <path> returned HTTP <status>`, `next` `limen github doctor`. `:609` is
   `pinnedRefs`: `checkValue` of `head.sha`, `base.sha` (`commitId`) and `base.ref` (`pullRef`) against the request's
   name, at the same place as before (after the open and same-base-repository checks). `:647` and `:683` go: the
   comment's `id` and the issue's `number` are `githubNumber` in `commentOf` and `issueOf`, so a listing with a bad one
   is BAD_DATA naming `<index>.id` or `<index>.number`. `:1177` is `refused("GITHUB_PRIVILEGED", …)` with its old
   message. `found` asks `answer()` for the response and returns undefined on status 404 itself; it has no handler.
4. **`readBinding`** (Change 4) reads the file, gives undefined on `missingPath` (`ENOENT` or `ENOTDIR`), and reads the
   text through `bindingOf`; its cast, its `ERRNO_TYPED` line and its handler go.
5. **Tests** (Change 5), below. Fixtures that wrote readable copies no writer writes (`{ repo, id }` and the like) now
   write whole claims: `CLAIM_104` in `test/cli/github.test.ts` (8 sites) and in
   `test/integrations/github-claims.test.ts` (2 sites); what each test asserts is unchanged.
6. **Docs and registry.** `docs/commands.md`, exit code 4, names `GITHUB_API` and the GitHub files' and answers'
   `BAD_DATA`. `src/registry.ts`: `GITHUB_BINDING` leaves `GITHUB_SEAT`, `github status`, `github doctor` and
   `github poll` (no site throws it any more: a binding that does not read is BAD_DATA, Decision 1); `github poll`
   declares `GITHUB_PRIVILEGED`.

## Validators and the fields each requires (Risk)

Limen's own files refuse an unknown field (`object(known)`); GitHub's answers read only the fields the poller uses and
ignore the rest.

| Validator | File or answer | Required | Optional (read when present) |
|---|---|---|---|
| `githubClaimOf` | private claim `claims/<id>.json`, readable copy `readable/<id>.json` | `repo` (owner/repo), `id` (integer ≥ 1 or `issue-<n>`), `pr` (integer ≥ 1), `actor`, `url`; a pull request's claim `base`, `head` (full SHA-1) and `baseRef` (`PULL_REF`); an issue's claim `kind: "issue"` and none of the three | `title`, `body`, `discussion`, `command`, `answer`, `receipt`, `job`, `branch` (texts), `outcomeNonce` (48 hex), `attemptedAt` (ISO time), `startComment`, `terminalComment`, `noticeComment` (integer ≥ 1) |
| `bindingOf` | `.limen/github/binding.json` | `repo` (owner/repo), `user` (no white space), `connectedAt` (RFC 3339 time, given back as its ISO time) | `coordinator` (an older connect's Herdr pane), known and not read |
| `noJobAnswerOf` | `.limen/github/outcomes/<id>.json` | `repo` (owner/repo), `id` (claim id), `coordinator` (`{pid ≥ 1, startedAt ISO time}`, or a text: an older Limen's pane), `nonce` (48 hex), `answer` (text) | none |
| `issueCursorOf`, `commentCursorOf` | `issue-cursor.json`, `cursor.json` | `number` or `id` (integer ≥ 0), `createdAt` (RFC 3339 time) | none |
| `commentOf` | the repository's comment listing | `id` ≥ 1, `created_at` (RFC 3339), `html_url`, `issue_url`, `user` (`{login}` or null) | `body` (text or null) |
| `issueOf` | issue listing, one issue | `number` ≥ 1, `state`, `repository_url`, `created_at`, `html_url`, `user` | `title`, `body` (or null), `pull_request` (object) |
| `pullOf` | one pull request | `number` ≥ 1, `state`, `user`, `base.sha`, `base.ref`, `base.repo.full_name` (owner/repo), `head.sha`, `head.repo` (`{full_name}` or null); `pinnedRefs` then checks the refs of a pull the poller hands on | `title`, `body` (or null) |
| `discussionEntryOf` | a thread's comments, review comments, reviews | `id` ≥ 1, `user` | `body` (or null) |
| `receiptOf` | a thread's comments, read for the App's receipt | `id` ≥ 1 | `body` (or null), `performed_via_github_app` (`{id ≥ 1}` or null) |
| `permissionOf`, `numberedOf`, `tokenOf` | collaborator permission; installation, posted comment; access token | `permission`; `id` ≥ 1; nothing | `token` (its absence stays `GITHUB_CONFIG`, as before) |

Does a writer of today, or one of an older Limen, omit a required field? None found:

- Claims: `newClaim` writes `repo`, `id`, `pr`, `actor`, `url` and `base`/`baseRef`/`head` since the first poller
  (`1ffb7c40`), `kind: "issue"` since F760 (`6d783a00`); `git log -p` of `GithubClaim` shows only fields added, none
  removed; `attemptedAt` was always `toISOString()`; the readable copy is the claim without its nonce.
- Bindings: every connect wrote `repo`, `user` and `connectedAt` (`toISOString()`); before R-131 also
  `coordinator`, which the validator knows. The first `readBinding` required `coordinator` too.
- Answers: `github resolve` wrote the five fields since `bc151f81`; before R-131 `coordinator` was the binding's pane,
  which that version's binding had to hold, and which the validator reads as a text that decides nothing.
- Cursors: both fields always, from GitHub's own comment and issue; an older cursor's `createdAt` in GitHub's form
  (`…T01:00:00Z`) reads, and the poller now writes the same instant as an ISO time.

## Codes

| Code | Class, exit | Where | `next` |
|---|---|---|---|
| `GITHUB_API` (new) | environment, 4 | `github poll`: a status that is not 429, a 5xx, a rate-limit 403, 401 or another 403, such as 422, or 404 outside `found` | `limen github doctor` |
| `BAD_DATA` | environment, 4 | a claim, a readable copy, the binding, a no-job answer, a cursor, an answer of GitHub that does not read; `github poll`, `show`, `status`, `review`, `work`, `deliver`, `resolve`, `connect`, `doctor` through `readBinding` and `claimOf` | null |
| `GITHUB_PRIVILEGED` | refused, 1 | `github poll` for a bound account in a sudo, wheel or admin group (was `UNTYPED`, also exit 1) | null |
| `GITHUB_BINDING` (gone) | — | a binding that does not read is `BAD_DATA` | — |

## Ratchets (`test/structure.test.ts`, `test/registry.test.ts`)

| Ratchet | Before | After | Sites removed |
|---|---|---|---|
| `UNTYPED_THROWS` | 36 | 31 | poller `:239`, `:609`, `:647`, `:683`, `:1177` |
| `JSON_PARSE` | 17 | 9 | poller `:405`, `:487`, `:712`, `:913`, `:943`, `:1152`; copy `:49`; review `:120` |
| `CASTS.runtime` | 26 | 15 | poller 8 (`:241` twice, and the six parses), copy `:49`, review `:120`, `:126` |
| `CASTS.test` | 6 | 6 | none added |
| `THROWLESS_HANDLERS` poller | 7 | 5 | `found` `:246`, `takeAnswer` `:489`; the five left (`discussionOf`, the two cursor `.then` handlers, `planned`, `pollProjects`) are R-237's and R-238's |
| `THROWLESS_HANDLERS` review | 1 | entry gone | `readBinding` |
| `ERRNO_TYPED` | 3 lines | 2 lines | `github-review.ts` `(error as NodeJS.ErrnoException).code === "ENOENT"` |
| `WITHOUT_CODE_TEST` | 41 | 40 | `GITHUB_BINDING`, a code no longer declared |

No ratchet rose.

## Tests of Change 5

Written first and run against the tree whose `src/` held only the additive `optionalFields`, through the gate's
private TMPDIR (`adrian-rebuild/tools/gate-env.mjs`):
`node --test --test-name-pattern='BAD_DATA|GITHUB_API|HTTP 404 for' test/integrations/github-poller.test.ts
test/integrations/github-review.test.ts test/cli/github.test.ts` → exit 1, 7 tests, 1 pass, 6 fail.

| Test | Before the change |
|---|---|
| `BAD_DATA: a no-job answer whose coordinator's pid is no number fails the reconcile, naming the answer's file and the field` (N7) | `Missing expected rejection.` |
| `BAD_DATA: a claim file of the poller whose pr is no number fails the reconcile, naming the file and the field` | `['refused', 'GITHUB_CONFLICT', undefined, undefined]`: the damaged claim read as another claim |
| `BAD_DATA: a pull request whose head is no full commit id fails the comment's accept, naming the request and the field, and makes no claim` | `GitHub returned invalid PR refs`, no class, code, file or field |
| `BAD_DATA: a binding whose user is no account name reads as the typed error that names the file and the field` | `Missing expected rejection.` |
| `BAD_DATA: github show of a claim copy whose pr is no number exits 4, names the copy and the field, and prints none of its text` | `[0, null, false, true]`: exit 0, the text printed |
| `GITHUB_API: github poll exits 4 when GitHub answers HTTP 422, naming the status and the request on the project's line` | `[1, {class: 'refused', code: 'UNTYPED', next: null}, true]` |
| `a comment on a thread GitHub answers HTTP 404 for, as a pull request and as an issue, ends with no claim, no reply and no failure` | passes: it guards that a 404 still ends quietly now that `found` reads the status (Deviation 5) |

`test/boundary.test.ts` gains two tests of `optionalFields` (order kept, absent left out; the whole path of a
refused field).

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-229.fails` →
exit 0: the new and changed test files run against `2c769b52`'s code (under the gate's private `TMPDIR`), and
`test/boundary.test.ts`, `test/cli/github.test.ts`, `test/integrations/github-claims.test.ts`,
`test/integrations/github-poller.test.ts`, `test/integrations/github-review.test.ts`, `test/registry.test.ts` and
`test/structure.test.ts` fail there (tests 268, pass 255, fail 13). The failing tests:

```
✖ test/boundary.test.ts (1388.796312ms)
✖ GITHUB_API: github poll exits 4 when GitHub answers HTTP 422, naming the status and the request on the project's line (2382.637718ms)
✖ BAD_DATA: github show of a claim copy whose pr is no number exits 4, names the copy and the field, and prints none of its text (2413.978284ms)
✖ BAD_DATA: a no-job answer whose coordinator's pid is no number fails the reconcile, naming the answer's file and the field (46.382033ms)
✖ BAD_DATA: a claim file of the poller whose pr is no number fails the reconcile, naming the file and the field (41.811513ms)
✖ BAD_DATA: a pull request whose head is no full commit id fails the comment's accept, naming the request and the field, and makes no claim (18.477927ms)
✖ BAD_DATA: a binding whose user is no account name reads as the typed error that names the file and the field (11.215271ms)
✖ T-28 (1): every declared code has a test named CODE: …, except the listed ones, and no listed one has (1810.847019ms)
✖ T-01: the untyped throw new Error( sites in src/ and hook/ are as many as their baseline count (56.736636ms)
✖ T-27: JSON.parse appears in src/, hook/, bin/ and seat/ outside src/boundary.ts as often as its baseline count (69.963553ms)
✖ T-27: the casts in src/, hook/, bin/ and seat/ other than as const are as many as their baseline count (727.769586ms)
✖ T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are, file by file, the baseline's (905.718877ms)
✖ T-25: outside src/system-error.ts no file of src/, hook/, bin/ or seat/ checks an error's code by hand, beyond the listed lines (73.335238ms)
```

## Proof

All `node --test` runs use the gate's environment (`gateEnv` of `adrian-rebuild/tools/gate-env.mjs`, a private
mode-700 TMPDIR), with `--test-concurrency=4 --test-timeout=180000`. The full gate was not run (D-161 (a)).

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/integrations/github-poller.test.ts test/integrations/github-review.test.ts test/cli/github.test.ts` | 0 | 114, 114 pass |
| AC-2 `node --test test/structure.test.ts test/registry.test.ts` | 0 | 143, 143 pass |
| AC-1 and AC-2 files with `test/integrations/github-claims.test.ts`, `test/boundary.test.ts`, `test/help.test.ts` | 0 | 328, 328 pass |
| `node --test test/integrations/github-doctor.test.ts test/seat/github-setup.test.ts test/cli/migrate.test.ts test/project/leftovers.test.ts test/integrations/secret-scan.test.ts test/integrations/github-outbound.test.ts test/integrations/coordinator-refusals.test.ts` | 0 | 164, 164 pass |
| AC-3 `git grep -n -e 'JSON.parse' -e 'new Error(' -e 'ErrnoException' -- src/integrations/github-poller.ts src/integrations/github-copy.ts src/integrations/github-review.ts` | 1 | — |
| AC-4 `npx tsc --noEmit` | 0 | — |
| AC-5 `npx biome check --error-on-warnings src test docs` | 0 | 435 files |
| `node adrian-rebuild/tools/check.mjs` | 0 | — |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | — |

## Deviations

1. **Every GitHub answer passes a validator**, not only the three fields the ticket names: `api` takes the validator
   that types its answer, which is how its two casts go (the inventory's "≈9 casts" of the poller counted them). Each
   validator reads only the fields the poller uses, so a valid answer reads as before.
2. **`optionalFields` in `src/boundary.ts`**, a combinator the ticket does not name, so the claim's thirteen optional
   fields need no casts and keep their written order.
3. **`GITHUB_BINDING` is gone**: Change 5 and Decision 1 make a damaged binding BAD_DATA (exit 4 where it was 1), so
   no site throws the code, and the registry's declaration check requires its entries to go.
4. **Fixtures** that wrote readable copies without `pr`, `actor`, `url` or refs were completed (What was done, 5).
5. **The 404 test** cannot fail at `2c769b52`: that commit already ended a 404 quietly, by the error's text.
6. **Times**: `connectedAt`, the cursors' `createdAt` and GitHub's `created_at` read as RFC 3339 times and are given
   back as the ISO time of the same instant (`zonedTime`); the cursors are now written in that form.
7. A 204 answer is no longer read as undefined: no request of the poller gets one, and one would be BAD_DATA.
8. `readBinding`'s `missingPath` also takes `ENOTDIR` as no binding (Change 4 asks for it).

## Unmeasured

- Real GitHub answers on the seat (the validators against GitHub's live REST API): no network here, and
  `plan.md` → `## Measurement` holds no metric for it; the seat's `github poll` timer shows a refusal as BAD_DATA
  naming the request and the field.

## Open points

- R-230: `github-coordinator.ts` `currentBinding` and `github-claims.ts` keep their `throw new Error` sites; their
  callers now also meet BAD_DATA from `readBinding` and `claimOf`.
