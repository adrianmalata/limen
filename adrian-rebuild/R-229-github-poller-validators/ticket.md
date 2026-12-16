<!-- PL: Ticket R-229 (etap 9, część R-082 według D-269): pliki pollera GitHuba (`github-poller.ts`,
`github-copy.ts`, `github-review.ts`) czytają JSON przez walidatory granicy z `src/boundary.ts` zamiast `JSON.parse(…)
as …`, odpowiedzi GitHuba przechodzą przez walidatory, a pięć gołych `throw new Error` dostaje typ błędu Limena z kodem.
Zamyka notatkę N7 (uszkodzony plik odpowiedzi bez joba daje typowany błąd z plikiem i polem). Stan: napisany 16.12
przy `2c769b52`; zamknięty 16.12, PASS w rundzie 1. -->

# R-229 The GitHub poller's files pass boundary validators
Vision: V-3

## Problem

- T-27 (2) (`taste.md`): data from outside crosses one boundary, `src/boundary.ts`, through validators; the scans
  `JSON_PARSE` and `CASTS` of `test/structure.test.ts` are ratchets to zero (D-269 (3): "Each part lowers the baselines
  of the sites it removes; R-082 asserts zero"). T-01: one error type (class, code, message, next command).
- D-269, quoted from `plan.md`: (1) the R-082 inventory's R-225–R-239 "with its titles, scopes and dependencies, each
  also on R-240"; (5) "The inventory's technical choices §4 1–9 stand as recommended"; open point 7: "the session names
  the codes, as earlier tickets did".
- `evidence/inventories/R-082.md` §7, row R-229: "`github-poller.ts` (6 parses, ≈9 casts, 5 throws, handler `:477`),
  `github-copy.ts`, `github-review.ts` (parse, 3 casts, `ERRNO_TYPED`), `src/boundary.ts` | N7 | R-228 (poller)". §6:
  "a damaged no-job answer file gives a typed error with file and field (N7)".
- The note of `## Tickets` this ticket takes, N7: "the GitHub poller reads the no-job answer file through an
  unvalidated `JSON.parse(text) as {…}`, now holding `coordinator: {pid, startedAt}`; its shape moves to a boundary
  validator with the other casts (T-27 (2))."
- At `2c769b52` (`JSON_PARSE` = 17, `CASTS` = `{ runtime: 26, test: 6 }`; `THROWLESS_HANDLERS`:
  `src/integrations/github-poller.ts` 7, `src/integrations/github-review.ts` 1; `ERRNO_TYPED` lists
  `github-review.ts`'s `(error as NodeJS.ErrnoException).code === "ENOENT"`):
  - `src/integrations/github-poller.ts`: `JSON.parse(…) as …` at `:405` (a claim), `:487` (the no-job answer, in
    `takeAnswer` `:485`, whose `.catch(() => undefined)` `:490` reads a damaged file as no answer; `readJobFile` gives
    `""` for a missing one), `:712` (a held claim), `:913` and `:943` (the last-seen issue and comment), `:1152` (a
    claim file); `throw new Error` at `:239` (an unexpected HTTP status of `api`), `:609` (invalid PR refs), `:647` (an
    invalid comment id), `:683` (an invalid issue number), `:1177` (a coordinator with sudo rights); `found` `:246`
    reads GitHub's 404 from the error's text (`String(error).includes("HTTP 404")`).
  - `src/integrations/github-copy.ts:49` `claimOf`: `JSON.parse(text) as GithubClaim`.
  - `src/integrations/github-review.ts:118` `readBinding`: `JSON.parse(…) as GithubBinding` (`:120`), its check of
    `repo`, `user` and `connectedAt` (`GITHUB_BINDING`), and `(error as NodeJS.ErrnoException).code === "ENOENT"`
    (`:126`).
  - `src/boundary.ts`: `parseJson(file, text, validator)` `:165` returns `BadData` (class `environment`, code
    `BAD_DATA`, "`<file>: <field>: expected <expected>, got <value>`", `:124`).
  - Codes: `GITHUB_PRIVILEGED` refuses a privileged coordinator in `src/integrations/github-coordinator.ts:15`, `:20`;
    `configFailure` gives `GITHUB_CONFIG` for 401 and 403; no code names another unexpected status.
  - Tests: `test/integrations/github-poller.test.ts`, `test/integrations/github-review.test.ts`,
    `test/cli/github.test.ts`.

## Change

1. **Validators.** Every `JSON.parse(…) as …` of the three files goes through `parseJson` with a validator of
   `src/boundary.ts`'s kind, one per shape (a claim, the no-job answer with its `coordinator`, the binding, the
   last-seen issue and comment), beside the type it checks; a `BadData` is thrown where the file is the main path. The
   fields GitHub's answers hand on (a PR's refs, a comment's id, an issue's number) pass a validator too, so a bad answer
   is `BAD_DATA` naming the field.
2. **N7.** `takeAnswer` reads an empty answer (no file) as none, with an explicit check, and a damaged one as
   `BAD_DATA` naming the file and the field, so its `.catch(() => undefined)` goes.
3. **Typed throws (D-269 open point 7).** `:239`'s unexpected status is a new code `GITHUB_API` (class
   `environment`, the status and the request in its message, `next` `limen github doctor`); `:609`, `:647` and `:683`
   are Change 1's `BAD_DATA`; `:1177` is `GITHUB_PRIVILEGED`, the code of the same refusal at `limen github connect`.
   `found` reads a 404 from the response, not from an error's text, so it has no handler. `GITHUB_API` is declared
   where the other codes are and in `docs/commands.md`, with its `CODE:` test.
4. **`readBinding`** reads a missing binding with `missingPath`, so its `ERRNO_TYPED` entry and its counted handler go.
5. **Tests**, each failing at the commit this ticket starts from: N7, a damaged no-job answer file gives `BAD_DATA`
   with the file and the field; a damaged claim copy, binding and claim file each give `BAD_DATA`; a GitHub answer with
   an invalid PR ref gives `BAD_DATA`; an unexpected status gives `GITHUB_API`; a 404 still ends a handoff quietly.
6. The ratchets fall by the sites removed (`JSON_PARSE`, `CASTS`, `THROWLESS_HANDLERS`, `ERRNO_TYPED`, the untyped
   throws); none rises.

## Out of scope

- The poller's other counted handlers, `readJobFile` itself and the record reader (R-237, R-238); the GitHub commands'
  runner and their refusals (R-230).
- What the poller does with a valid file or answer: no claim, reply, handoff or schedule changes.

## Acceptance

- AC-1: `node --test test/integrations/github-poller.test.ts test/integrations/github-review.test.ts test/cli/github.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-3: `git grep -n -e 'JSON.parse' -e 'new Error(' -e 'ErrnoException' -- src/integrations/github-poller.ts src/integrations/github-copy.ts src/integrations/github-review.ts` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src test docs` → exit 0.
- AC-6 (judgment): every new test of Change 5 fails at the commit this ticket starts from (`outcome.md` → `## Fails
  before`); no valid file or answer reads differently; each validator names the field it refuses.

## Migration

None: the files keep their shape; a file the validators refuse was one the poller misread before.

## Risk

- A claim, binding or answer file that an older Limen wrote and that lacks a field now fails as `BAD_DATA` where it
  passed unchecked; `outcome.md` lists the fields each validator requires and whether any writer of today omits one.

## Rollback

`git revert $(git log --format=%H --grep='^R-229:' adrian-rebuild --)`.

## Decisions

1. (2026-12-16, settled by `limen-rebuild-123` under D-183 and D-269 (5) open point 7, Adrian's to overturn) The codes:
   a GitHub answer of an unexpected status is `GITHUB_API`, new (environment, exit 4), since `GITHUB_CONFIG` names the
   App's configuration (401, 403) and a retry is `retryLater`'s; GitHub data that fails a validator is `BAD_DATA`, as
   every other boundary's; a coordinator with sudo rights is `GITHUB_PRIVILEGED`, the code `limen github connect`
   already gives the same refusal.
