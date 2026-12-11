<!-- PL: Ticket R-211 (etap 8, czwarta część podziału R-201 według D-255): usługa skanera konta research, która nie
uruchamia modelu, pobiera każde cytowane źródło raportu zebranego przebiegu badacza, objęte źródłami nazwanymi
w pytaniu, do folderu `sources/` tego przebiegu, który tworzy dopiero wtedy; brak indeksu `sources.json` uruchamia
pobranie, więc przerwany skan wznawia się w następnym. Klucz i nazwa pliku pochodzą tylko z `normalSource`,
przekierowania tylko w obrębie pokrycia, limity w rejestrze, pliki repozytoriów przez `git` po https. Stan: napisany
11.12 ze szkicu, sprawdzony przy `368084c1` (Decyzje 4–8 sesji `limen-rebuild-109`), aktywny. -->

# R-211 Code fetches each cited source of a report into a folder it makes after the engine ended
Vision: V-1, V-3

## Problem

- D-251 (4): "After the researcher's engine has ended, code fetches every cited source into a folder it creates then,
  following no symbolic link, and checks each quote there as an exact, non-blank substring (A-034's `checkQuote`); any
  other citation is unsupported. So a page the model published during its run, or a file it left in its results
  folder, never counts as a source. Remaining risk: the content of a named source is what the question asked about."
  T-35: "a claim is supported only when its quote appears in the saved source file in the results directory (B2c),
  checked by code as in A-034".
- D-255 (1): "R-211 (M, after R-210) code fetches each cited source of a report into a folder it makes after the engine
  ended (R-199's note)". (2), B7, B13–B15 of `evidence/inventories/R-201.md` §4(b) as it recommends: "the scanner's
  service, which runs no model, collects a finished run into the results folder and fetches its sources there, so the
  next engine cannot change a report already collected"; B13 "Follow a redirect only while its target is still covered
  (`normalSource` again), with a hop cap. Caps for bytes, time and sources per report go to the limit registry (T-10).
  Keep the bytes as fetched. For a repository file: (a) `git clone --filter=blob:none --no-checkout` of the named
  repository once per question, then `git show <rev>:<path>`, https only, with git declared (T-12) and, in test mode
  only, a knob that allows a local `file://` repository (T-03)"; B14 "The SHA-256 hex of the normal form, plus an index
  `sources.json` (form → file, status, bytes, reason). The reader for R-202 (`Fetched`) lives in the one layout module
  (R-199 Decision 9). Make the folder with `mkdir` (it fails if it exists) and write files exclusively
  (`O_EXCL|O_NOFOLLOW`)"; B15 "`sourceCoverage` refuses a cited URL or a repository URL with a user name or password
  (`guessed`, a reason)."
- The note of `## Tickets` (from R-201 by D-255; R-199 `review.md` → Round 3, note 1, and `outcome.md` → Open points;
  D-092): "the fetch takes each source's key only from `normalSource` (`src/research/sources.ts`) and derives its file
  names from it, never a path; it exports the split of a repository file's form from that module rather than writing
  `REPOSITORY_FILE` again (T-25); and `sourceCoverage` refuses a cited URL that holds user info
  (`https://user:secret@host/…`), `guessed` with a reason, with its test, since its normal form would carry what the
  model wrote to the named host." R-199 Decision 9: "the folder's layout is […] written and read in its one module
  (T-25)"; Decision 11: the fetch "takes the path only through this module's rule"; Decision 14: it "fetches and keys
  its files only by it".
- V-3 (`## Vision`): "No work is lost […] a limit, a timeout or a restart ends in an automatic resume or a visible
  alert" (Decision 4).
- R-210 (`ticket.md`, done): the scan collects a run into `results/<project>.<folder>/<n>/end.json` through the layout
  module `src/research/runs.ts`, then writes the next run's hand-off; "R-211 adds the fetched sources beside it".
- Today at `368084c1` (no change of `src`, `seat` or `test` since R-210's `763a83e0`):
  - `src/research/sources.ts` (pure): `Fetched` (line 24), the module-local `REPOSITORY_FILE` (48), `namedSources`
    (55), `citationsIn` (79), `checkCitation` (94), `normalSource` (118), `isRepositoryPath` (128) and
    `sourceCoverage` (163), whose `covers` (190) compares scheme and host and keeps a cited URL's user info in its
    `href`; its header (lines 7–8) still names "R-201's fetch".
  - `seat/research-account.ts`: `advance` (452) walks runs 1 and 2 and passes a collected run; `advanceRun` (486)
    collects an end through `collectRun`, removes the hand-off and, after a `done` run 1, hands run 2 at once
    (lines 508–515). The collected end holds the report (`RunEnd.report`, `src/research/runs.ts:102`); the question
    is the queued request's (`queued.question`).
  - `src/research/runs.ts`: `collectedPath` (293), `collectRun` (307, folders 0755 and the file 0644, so the agents'
    side reads them).
  - `seat/units.ts`: the scan's service has `TimeoutStartSec=120` (line 315), `ProtectSystem=strict`,
    `ProtectHome=yes`, `PrivateTmp=yes`, and writes only its state folder and the spool.
  - `docs/seat/README.md` → `## Research`: "stopped after 120 s" (the scan) and the runner "reads the scan's state,
    `results/` included, and cannot write it".
  - `## System requirements` of the plan declares git (≥ 2.36, R-020); a partial clone needs no newer git.

## Change

1. **The fetch** (`src/research/fetch.ts`, new), called by the scan in `seat/research-account.ts`:
   - **When.** A collected run whose role is `researcher` and whose state is `done` and whose folder holds no index
     `sources.json` gets its sources fetched before the scan writes any later hand-off of its question: in `advance`
     for a run collected by an earlier scan run, and right after `collectRun` in `advanceRun`, before run 2's hand-off
     (Decision 4). A collected `failed` run gets none.
   - **What.** The run's report through `citationsIn`, each citation's key through `normalSource` against
     `namedSources` of the queued question, each key once, in the report's order; a citation with no key is not
     fetched; at most `research-sources` keys, the rest recorded `failed` with a reason that names the cap; a run with
     no report or no key gets an index with no entry.
   - **The folder.** `mkdir` of `results/<project>.<folder>/<n>/sources/` (mode 0755), which fails when anything is
     at that name: a folder there with no index means a fetch was cut, so every key is recorded `failed`, reason "a
     fetch was cut", and nothing is fetched (Decision 2); a link or a file there is refused the same way.
   - **A URL** by Node's `fetch` with `redirect: "manual"`: a redirect is followed only while its target, through
     `normalSource` again against the same named sources, is covered, at most `research-fetch-hops` times; a status
     other than 2xx, a redirect out of coverage or past the cap, and a body longer than `research-source-bytes` are
     `failed`, with a reason in Limen's words (A-008); a body within the cap is kept byte for byte (Decision 6).
   - **A repository's file** by the split that `src/research/sources.ts` exports (Change 3): a
     `git clone --filter=blob:none --no-checkout` of the repository, once for each repository in the run's fetch, into
     a folder of the scan's state of mode 0700, then `git cat-file blob <revision>:<path>`, so only a file's bytes are
     kept and a folder or a missing path is `failed` (Decision 7); the path only by `isRepositoryPath`. Git runs with
     no prompt (`GIT_TERMINAL_PROMPT=0`), no system or global config (`GIT_CONFIG_NOSYSTEM=1`,
     `GIT_CONFIG_GLOBAL=/dev/null`) and only the `https` protocol allowed (`GIT_ALLOW_PROTOCOL`); in test mode only, a
     knob `LIMEN_RESEARCH_FILE_REPOSITORIES` (kind `test`, `src/config.ts`) adds `file`. The clones' folder is removed
     when the run's fetch ends, and a folder a cut fetch left is removed when the next fetch starts (Decision 8).
   - **Time.** Each key's fetch, its redirects included, or a repository file's clone (when it is the first of its
     repository) and its `git cat-file`, ends within `research-fetch-seconds` together; past it the key is `failed`
     and its process ended (Decision 5).
   - **Files.** Each kept source is `sources/<SHA-256 hex of the key>`, written with `O_EXCL|O_NOFOLLOW`, mode 0644;
     the index `sources.json` is written last and atomically: for each key its file, `status` (`fetched` or
     `failed`), bytes and a reason for a failure; the index's presence is what marks a run's fetch as ended.
   - **Journal.** One line for each run's fetch: the project's id, the run's number and the counts fetched and failed,
     never a URL, a path or a quote.
2. **The reader** (`src/research/runs.ts`): `fetchedSources(<collected run>)` gives a `Fetched` over the index and its
   files, read with `O_NOFOLLOW` within `research-source-bytes`, so R-202's `checkCitation` looks a text up by the same
   key (R-199 Decision 9); a run whose index is missing or does not read gives a `Fetched` that finds nothing. The
   folder's and the index's names live in this module alone (T-25).
3. **The sources module** (`src/research/sources.ts`): `sourceCoverage` refuses a cited URL, and the repository URL of
   a repository file's form, that holds a user name or a password, `guessed` with a reason that names neither; the
   split of a repository file's form is exported (`repositoryFile(form)` → repository, revision, path, or none), and
   both `sourceCoverage` and the fetch use it; the header names R-211's fetch instead of R-201's.
4. **Limits** (`src/limit-registry.ts`, T-10), each enforced in `src/research/fetch.ts` and each with its test:
   `research-sources` 20 keys a report, `research-source-bytes` 5,242,880, `research-fetch-seconds` 60 a key,
   `research-fetch-hops` 5. A scan run fetches the sources of at most one collected run, so the scan unit's
   `TimeoutStartSec=` (`seat/units.ts`) is 120 seconds plus `research-sources` × `research-fetch-seconds` (1,320 s),
   computed from the registry; the registry's table in `docs/setup.md` follows.
5. **Docs**, each sentence true at this commit (D-121): `docs/seat/README.md` → `## Research` (the fetch, its folder,
   the index, the clones, what is never fetched, and the scan's new bound).
6. **Tests first**, failing at `HEAD` (T-28 (4)), each named after its subject (T-29):
   `test/research/fetch.test.ts` (new, with a local HTTP server, as `test/seat/ntfy.ts` makes one: a covered URL kept
   byte for byte and keyed by its hash; a redirect inside coverage followed and one outside not; the hop, byte, time
   and count caps; a citation with no key not fetched; a repository file from a local repository at a revision through
   the test knob, a folder's path and a path the rule refuses; the folder there already with no index; a link at the
   folder's place refused; the clones' folder gone after the fetch and a leftover one removed);
   `test/research/sources.test.ts` (user info refused in both forms; the exported split); `test/research/runs.test.ts`
   (the reader by key, a link refused, a missing index); `test/seat/research-account.test.ts` (the scan fetches before
   it writes hand-off 2; a scan cut after the collection fetches in the next scan run); `test/seat/units.test.ts` (the
   scan unit's bound); `test/limit-registry.test.ts`; `test/config.test.ts` (the knob).

## Out of scope

- The quote check and its outcome in the filed reports and the judgment's wake (R-202); the judge's run and the
  sources its judgment cites (R-202).
- A quote from a page's rendered text that does not stand in the fetched HTML bytes (R-199's remaining risk, kept).
- A question that names a URL with user info (`evidence/inventories/R-201.md` → Open points 9); only cited URLs here.

## Acceptance

- AC-1: `node --test test/research/fetch.test.ts test/research/sources.test.ts test/research/runs.test.ts` → exit 0.
- AC-2: `node --test test/seat/research-account.test.ts test/seat/units.test.ts test/limit-registry.test.ts test/config.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings seat src/research src/config.ts src/limit-registry.ts test/research test/seat` → exit 0.
- AC-5: `git grep -n -F "[0-9a-f]{7,40}" -- src/research/fetch.ts src/research/runs.ts` → exit 1.
- AC-6 (judgment): no file name, URL or path of the fetch comes from a model's text but through `normalSource`,
  `repositoryFile` and `isRepositoryPath`; the folder is made after the engine ended and never reused; no redirect
  leaves the named sources' coverage; a journal line or a reason holds no URL's user info and no quote.
- AC-7 (judgment): a scan cut at any point between a run's collection and its index's write ends, at the next scan
  run, in an index for that run before any later hand-off of its question (V-3).

## Migration

None: research is off by default (G1.11), nothing of it runs on the seat before step 8.2, and the collected run's
`end.json` keeps R-210's form; `sources/` is new beside it.

## Risk

- A named source's content is what the question asked about (D-251 (4)'s remaining risk), and a named host may serve
  other text to the fetch than it showed the researcher: the check compares what Limen fetched.
- The fetch runs on the research account with an open network (B2c), outside the engine's unit, so no model steers it;
  it reaches only the hosts and repositories the question names, which the researcher's engine on the same account can
  reach already.
- Git's and the scan unit's behaviour under `ProtectHome=yes` is checked here only by tests; one question at seat step
  8.2 runs it there.

## Rollback

`git revert $(git log --format=%H --grep='^R-211:' adrian-rebuild)`.

## Decisions

Settled by `limen-rebuild-106` on 2026-12-11 under D-183, D-186 and D-255, each Adrian's to overturn:
1. The fetch lives in its own module, `src/research/fetch.ts`, which the scan calls, since it reads the network and the
   disk and `src/research/sources.ts` stays pure (its header, R-199 Decision 9).
2. A scan run again after a cut fetch does not fetch again into the same run: the folder's `mkdir` fails, so the run's
   sources are recorded `failed` (the folder is made once, after the engine ended, D-251 (4)).
3. The limits' values (Change 4): 20 sources a report and 5 MiB a source keep a report's folder below 100 MiB; 60 s
   bounds a slow host and a blobless clone; 5 hops is more than a site's usual redirect chain. One fetched run per scan
   run keeps the unit's bound finite (1,320 s) while spool requests still wait at most one run.

Settled by `limen-rebuild-109` on 2026-12-11 under D-183 and D-186 when checking the draft at `368084c1`, each
Adrian's to overturn:
4. The missing index starts the fetch, not the step of the collection: the draft fetched only right after
   `collectRun`, so a scan cut between the collection and the fetch would pass the collected run in `advance` and never
   fetch it, and R-202 would count every citation of that report `guessed` with no visible cause (V-3).
5. One key's time covers its redirects, or its clone and its `git cat-file`, together: with a separate 60 s for the
   clone, 20 files of 20 repositories would take 2,400 s and pass the unit's bound of 1,320 s (Decision 3).
6. A body over `research-source-bytes` is `failed`, not cut to the cap: a cut page would hold a quote check to a prefix
   with no sign of it (z. 17 against a silent partial result; B13 "keep the bytes as fetched").
7. `git cat-file blob` instead of B13's `git show`: `git show` of a folder prints its listing, which would become the
   "source" of a quote; `cat-file blob` refuses anything but a file.
8. Clones live for one run's fetch, not for the question (B13 "once per question"): run 2 may clone a repository
   again, and the scan's state does not grow with each question's clones; a blobless clone downloads every commit and
   tree, so a kept one could be large.
9. **Review round 1's notes to fix** (`review.md` → Round 1, notes 3 and 7; the round-2 fixes, by a fresh
   `rebuild-implementer`, tests only): (1) T-29 (3): split each of the five tests that checks two mechanisms into one
   test a mechanism, each named after its own behaviour: coverage apart from de-duplication; a repository's folder
   apart from a path the rule refuses; a body's cap by its stream apart from its declared length; a clone past its
   key's time apart from the repository's next file failing with it; a sources folder made once apart from
   `keepSource`'s `EEXIST` (`test/research/fetch.test.ts`, `test/research/runs.test.ts`); (2) a test that the clones'
   folder is made with mode 0700 (Change 1). Note 1 goes to R-202's note in `## Tickets` (D-092); notes 2, 4, 5 and 6
   need no change (`review.md`).
