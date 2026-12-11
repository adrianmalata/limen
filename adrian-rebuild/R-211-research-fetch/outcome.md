<!-- PL: Wynik ticketu R-211 (szkic implementera): skaner konta research, który nie uruchamia modelu, pobiera każde
cytowane źródło raportu zebranego, zakończonego przebiegu badacza do folderu `sources/` tego przebiegu, tworzonego raz,
i zapisuje na końcu indeks `sources.json` obok `end.json`; brak indeksu uruchamia pobranie, więc przerwany skan wznawia
je w następnym, zanim powstanie kolejne przekazanie. Klucz i nazwa pliku pochodzą tylko z `normalSource`, przekierowania
tylko w obrębie pokrycia, pliki repozytoriów przez `git clone --filter=blob:none` i `git cat-file blob` po https, a
cztery limity są w rejestrze i w nich egzekwowane. Runda 2 (Decyzja 9) zmienia tylko testy: pięć testów łączących
dwa mechanizmy rozdzielono, każdy nowy pada tylko przy zepsuciu swojego mechanizmu, a nowy test trybu 0700 folderu
klonów pada przy każdym innym trybie. Stan: zamknięty 11.12 przy `368084c1`: bramka sesji głównej zielona (4063/4063), recenzja PASS w rundzie 2, dwie
uwagi o sile testów w otwartych punktach. -->

# R-211 outcome

## What was done

- **Change 1, the fetch** (`src/research/fetch.ts`, new, `fetchSources(end, question, keyMs = KEY_MS)`):
  - **Keys.** The report's citations through `citationsIn`, each keyed by `normalSource` against `namedSources` of the
    queued question, each key once, in the report's order. A citation with no key is not fetched and has no index line.
    Keys past `research-sources` (20) are `failed`, "beyond the 20 sources a report may have fetched". A run with no
    report or no key gets an index with no line.
  - **The folder.** `makeSourcesFolder` (`src/research/runs.ts`) runs `mkdir` of `results/<project>.<folder>/<n>/sources/`
    (mode 0755, not recursive), then syncs the run's folder. When anything stands at that name, nothing is fetched and
    every key is `failed`: "a fetch was cut" for a folder (Decision 2), "a symbolic link stands where the sources folder
    goes" (or "a file …") for anything else.
  - **A URL.** Node's `fetch` with `redirect: "manual"`. A 301, 302, 303, 307 or 308 is followed only while its
    `location`, resolved against the request and put through `normalSource` against the same named sources, gives a
    URL form (not a repository file's form), at most `research-fetch-hops` (5) times. Failures: "more than the 5
    redirects a source may take", "a redirect leads outside the sources the question names" (a target with user info
    included), "the server answered <status>" for any other non-2xx, "a body of more than the 5,242,880 bytes a source
    may have" by the declared `content-length` or as the body streams in (Decision 6), "the request failed (<code>)" for
    a network error. Any other thrown error goes on (T-01).
  - **A repository's file.** Split by `repositoryFile(key)`, the path checked by `isRepositoryPath`. The repository is
    cloned once in the run's fetch, `git clone --quiet --filter=blob:none --no-checkout -- <url> <folder>`, into
    `clones/<SHA-256 of the repository's URL>` of the scan's state (the clones' folder made with mode 0700). Then
    `git cat-file blob <revision>:<path>`, so a folder or a missing path fails with "the revision holds no file at that
    path" (Decision 7). A clone that failed fails each later file of its repository: "the clone of its repository
    failed: <reason>". Git's environment is only `PATH` (the scan's), `HOME` (the clones' folder),
    `GIT_TERMINAL_PROMPT=0`, `GIT_CONFIG_NOSYSTEM=1`, `GIT_CONFIG_GLOBAL=/dev/null` and `GIT_ALLOW_PROTOCOL=https`. In
    test mode the knob `LIMEN_RESEARCH_FILE_REPOSITORIES` makes it `https:file` (Deviation 3). Git runs `detached`,
    in a process group of its own; its output is read within `research-source-bytes`.
  - **Time.** One `AbortController` per key with a timer of `research-fetch-seconds` (60 s). Its signal aborts the
    request and the body's read, and kills git's process group with SIGKILL through `platform.signalProcessGroup`. The
    call ends only after git's `close`. The time covers the key's redirects, or its clone when it is the first file of
    its repository, and its `cat-file` (Decision 5). Past it the key is `failed`, "the fetch did not end within 60 s".
  - **Files.** `keepSource` writes `sources/<SHA-256 hex of the key>`, mode 0644, the bytes as Node's fetch gives them
    or as git prints them. It uses the atomic-write module's exclusive write (Deviation 2). `writeSourcesIndex` writes
    the index last, exclusively, mode 0644. The clones' folder is removed before the fetch starts (one a cut fetch
    left) and when it ends, also after a failure (`cleanedUp`, T-01) (Decision 8).
  - **The scan** (`seat/research-account.ts`):
    - `sourcesSettled` fetches a collected run whose role is `researcher`, whose state is `done` and whose folder holds
      no index. It runs in `advance` for a run an earlier scan run collected, and in `advanceRun` right after
      `collectRun` and the hand-off's removal, before hand-off 2 (Decision 4). A `failed` run gets none.
    - A `FetchSlot` per scan run allows one fetch. A second run that needs a fetch returns `false`, so its question
      waits, with no later hand-off, for the next scan run (Change 4).
    - Journal: `fetched the sources of run <n> of a question of project <id>: <k> fetched, <m> failed`.
- **Change 2, the reader and the layout** (`src/research/runs.ts`):
  - The folder `sources`, the index `sources.json` (beside `end.json`, Deviation 1) and `clones` are named only here.
    The file name `sha256(key)` is made only here. Writers: `makeSourcesFolder`, `keepSource`, `failedSource`,
    `writeSourcesIndex`; readers: `hasSourcesIndex`, `clonesFolder`.
  - Index: `{ version: 1, sources: [{ form, file, status, bytes, reason }] }`. A `fetched` line has its file and bytes
    and `reason: null`; a `failed` line has `file: null`, `bytes: null` and the reason. Its boundary validator is
    `indexOf`/`indexedSourceOf`.
  - `fetchedSources(run)` gives a `Fetched` (`src/research/sources.ts`). It reads the index and each `fetched` file
    through `researchFileText` (`O_NOFOLLOW|O_NONBLOCK`, regular files only, within `research-source-bytes`). An index
    that is missing, does not read, or names a file that is not `sha256(form)` gives a `Fetched` that finds nothing.
    So does a missing, linked or oversized source file for its key.
- **Change 3, the sources module** (`src/research/sources.ts`):
  - `repositoryFile(text)` → `{ repository, revision, path } | undefined` is exported. It is the one split of the form
    (`REPOSITORY_FILE` stays module-local), which `sourceCoverage` and the fetch both use.
  - `sourceCoverage` refuses a cited URL or a cited repository's URL with a user name or a password (`holdsUserInfo`).
    The result is `guessed`, with "a cited URL holds a user name or a password, which the fetch never sends" or "a
    cited repository's URL holds …". The reason names neither the user name nor the password, so it does not echo the
    source.
  - The header and the comments name R-211's fetch instead of R-201's.
- **Change 4, limits** (`src/limit-registry.ts`; units `sources` and `redirects` added to `Unit`):
  - `research-sources` 20 (`fetch.ts` `SOURCES`).
  - `research-source-bytes` 5 MiB (`fetch.ts` `SOURCE_BYTES`, `runs.ts` `SOURCE_BYTES`).
  - `research-fetch-seconds` 60 (`fetch.ts` `KEY_MS`).
  - `research-fetch-hops` 5 (`fetch.ts` `HOPS`).
  - Each has a test in `test/research/fetch.test.ts`. The scan unit's `TimeoutStartSec=` is `SCAN_BOUND_SECONDS` =
    120 + 20 × 60 = 1,320 (`seat/units.ts`, from the registry). The table in `docs/setup.md` is regenerated from
    `limitTable()`.
- **Change 5, docs** (`docs/seat/README.md` → `## Research`): the intro names the fetch. "The scan" gives the bound of
  1,320 s and its parts. "The journal" gives the fetch's line. "A question's runs" fetches before run 2. A new bullet,
  "A run's sources", covers when, what, the folder, a URL, a repository's file, git's environment, the time, the files,
  the index, the clones, what is never fetched, and the reader. "What a run can read" now includes run 1's fetched
  sources.
- **Change 6, tests** (written first):
  - `test/research/fetch.test.ts` (new, 21 tests after round 2: local HTTP server, local repositories through the
    knob, a `git` on PATH that logs its first word, or sleeps for the clone's time test, or reads the clones'
    folder's mode).
  - `test/research/sources.test.ts` (+3).
  - `test/research/runs.test.ts` (+6 after round 2).
  - `test/seat/research-account.test.ts`: +4, and the two `done`-run tests now expect the fetch line (0 fetched,
    0 failed).
  - `test/seat/units.test.ts`: golden 1320, +1 computed bound.
  - `test/limit-registry.test.ts` (+1).
  - `test/config.test.ts`: the inventory, +1 for the knob.

## Round 2 (Decision 9; `review.md` → Round 1, notes 3 and 7)

Tests only; no file of `src`, `seat` or `docs` changed in this round.

- **(1) Five tests split, one mechanism each** (T-29 (3)). Each split test keeps every check of the combined one:
  - Coverage apart from de-duplication (`test/research/fetch.test.ts`):
    - "a citation the named sources do not cover gets no key and is not fetched": two uncovered citations and one
      covered citation as the control.
    - "a key cited twice, once with a fragment, is fetched once and has one index line".
  - A repository's folder apart from a path the rule refuses:
    - "a repository's folder at its revision fails the key, as no file stands at its path".
    - "a repository's file whose path the rule refuses gets no key": the question names the repository at the cited
      revision, so only the `..` segment keeps the citation from a key, and no git runs.
  - A body's cap by its stream apart from its declared length:
    - "T-10: a body of 5,242,880 bytes is kept, and one of 5,242,881 bytes fails with no file, as its bytes stream
      in": both bodies are written after the headers, so neither declares a length.
    - "T-10: a body that declares 5,242,880 bytes is kept, and one that declares 5,242,881 bytes fails with no file":
      the larger body sends 16 bytes and never ends, so only its declared length fails it as too large.
    - The stream test keeps the fragment that `src/limit-registry.ts` names for `research-source-bytes`. It is the
      check that holds for every body, since a declared length may be missing or false.
  - A clone past its key's time apart from the repository's next file:
    - "a clone that passes its key's time fails the key, and its git is ended": one file.
    - "a repository whose clone failed fails its next file with the clone's reason": the knob's folder holds no such
      repository, so git's clone fails with exit 128 and no key's time is involved.
  - A sources folder made once apart from `keepSource`'s `EEXIST` (`test/research/runs.test.ts`):
    - "a run's sources folder is made once, mode 0755, and a second make gives what stands there".
    - "a kept source is never replaced: a second keep of its key fails with EEXIST and leaves the first". It also
      checks that the first file's bytes stay.
- **(2) The clones' folder's mode**:
  - New test: "a repository is cloned into a clones' folder of mode 0700".
  - The wrapped `git` reads the folder's mode with `stat -c %a` while the clone runs, because the fetch removes the
    folder when it ends. The same `stat -c %a` probe is in `test/cli/github.test.ts`.
  - The test sets the umask to 0 for the fetch, so any other mode the fetch gives the folder shows in the result.

## Proof

All commands were run from the repository root on this run's working tree, base `368084c1`. Round 2's runs:

- AC-1: `node --test test/research/fetch.test.ts test/research/sources.test.ts test/research/runs.test.ts`: exit 0,
  74/74 (round 1: 68/68).
- AC-2: `node --test test/seat/research-account.test.ts test/seat/units.test.ts test/limit-registry.test.ts
  test/config.test.ts`: exit 0, 108/108.
  - Its first round-2 run exited 1, 107/108. "T-10: every limit names a test file that holds a test whose title holds
    the limit's fragment" failed with `research-source-bytes: test/research/fetch.test.ts: T-10: a body of 5,242,880
    bytes is kept, and one of 5,242,881 bytes fails with no file`.
  - Cause: that test reads the titles of `test/research/fetch.test.ts`, which this round changes, and the first
    title of the stream test no longer held the registry's fragment.
  - The stream test's title now holds it (Round 2 (1)), and the run after that is the one above.
- AC-3: `npx tsc --noEmit`: exit 0.
- AC-4: `npx biome check --error-on-warnings seat src/research src/config.ts src/limit-registry.ts test/research
  test/seat`: exit 0 (52 files).
- AC-5: `git grep -n -F "[0-9a-f]{7,40}" -- src/research/fetch.ts src/research/runs.ts`: exit 1. `fetch.ts` is not
  tracked yet, so this was also run as `git grep --untracked …`: exit 1.
- Further suites, which read the test files this round changes:
  - `node --test test/structure.test.ts`: exit 0, 84/84.
  - `node --test test/references.test.ts test/registry.test.ts test/final-line.test.ts`: exit 0, 74/74.
- Round 1 also ran these suites, which read the changed source files: `test/research/engine-run.test.ts` 20/20,
  `test/research/requests.test.ts` 10/10, `test/research/scanner.test.ts` 13/13, `test/seat/deploy.test.ts` 47/47.
  Round 2 changes no file they read, so they were not run again.
- Repeats (z. 17):
  - `node --test test/research/fetch.test.ts test/research/runs.test.ts` three times: exit 0, 38/38 each time.
  - With the gate's temporary folder, `TMPDIR="$HOME/.cache/limen-rebuild-gate" node --test
    test/research/fetch.test.ts test/research/runs.test.ts`: exit 0, 38/38.
- `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- The full gate was not run (D-161 (a)); the main session runs it.

## Fails before

The main session's runs after review round 1's fixes (Decision 9):
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-211.gate` → exit 0, 4063 / 4063, tools
  869 / 869.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-211.fails` → exit 0, the same 7
  files with the code of `HEAD` (`368084c1`): 111 tests, 98 pass, 13 fail; `test/research/fetch.test.ts` and
  `test/research/runs.test.ts`, where the round's tests sit, fail to load at `HEAD`, so their own failures before the
  fix are the implementer's mutation runs (`## Round 2` above).

The main session's runs (protocol step 4, D-146 (7)), round 1:
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-211.gate` → exit 0, 4057 / 4057, tools
  869 / 869.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-211.fails` → exit 0. It ran the 7
  new and changed test files with the code of `HEAD` (`368084c1`): 111 tests, 98 pass, 13 fail. The tool names every
  file as failing: `test/config.test.ts`, `test/limit-registry.test.ts`, `test/research/runs.test.ts`,
  `test/research/sources.test.ts`, `test/seat/research-account.test.ts`, `test/seat/units.test.ts`,
  `test/research/fetch.test.ts`. `test/research/fetch.test.ts`, `test/research/runs.test.ts` and
  `test/research/sources.test.ts` fail to load; the others fail on single tests, among them "a scan cut after it
  collected a run fetches the run's sources at its next run, before it hands run 2" and "the research scan's unit is
  stopped after 120 s plus research-sources times research-fetch-seconds, 1,320 s".

The implementer's runs against the code at `368084c1`, with the outputs kept in the session's scratchpad:

- `node --test test/research/fetch.test.ts`: exit 1. `Error [ERR_MODULE_NOT_FOUND]: Cannot find module
  '…/src/research/fetch.ts' imported from …/test/research/fetch.test.ts`.
- `node --test test/research/sources.test.ts`: exit 1. `SyntaxError: The requested module
  '../../src/research/sources.ts' does not provide an export named 'repositoryFile'`.
  - The user-info behaviour at HEAD, from a script that imports HEAD's `sources.ts`: `normalSource` of
    `https://someone:hunter2@example.com/docs/y` gives `https://someone:hunter2@example.com/docs/y`. The reason is
    `https://someone:hunter2@example.com/docs/y was not fetched`. The repository form is the same:
    `https://someone:hunter2@github.com/example/repo@0123abc:docs/setup.md`. So the form would carry the password to
    the host, and the reason names it.
- `node --test test/research/runs.test.ts`: exit 1. `SyntaxError: The requested module '../../src/research/runs.ts'
  does not provide an export named 'failedSource'`.
- `node --test test/seat/research-account.test.ts`: exit 1, 32/37. Failing:
  - "a scan collects a run whose work folder holds an end file, removes its hand-off and, after a done run 1, hands
    run 2 at once";
  - "a scan collects run 2 and then waits: a question with both runs collected gets no hand-off";
  - "a scan fetches a done run's cited sources before it hands run 2, with one journal line of the counts";
  - "a scan cut after it collected a run fetches the run's sources at its next run, before it hands run 2";
  - "a scan fetches the sources of one collected run a run, and another question's run waits for the next scan with
    no hand-off".

  For example:

  ```
  ✖ a scan cut after it collected a run fetches the run's sources at its next run, before it hands run 2
    AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
      'removed the hand-off of run 1 of a question of project 16ab0d1946ce, which is collected\n' +
    -     'fetched the sources of run 1 of a question of project 16ab0d1946ce: 1 fetched, 0 failed\n' +
          'handed run 2 of a question of project 16ab0d1946ce to the runner\n'
  ```

  "a scan fetches nothing for a collected failed run: it writes no index" passes at HEAD, which writes no index at
  all. It guards the new code.
- `node --test test/seat/units.test.ts`: exit 1, 20/22. The golden test fails (`+ 'TimeoutStartSec=120\n'`,
  `- 'TimeoutStartSec=1320\n'`), and so does "the research scan's unit is stopped after 120 s plus research-sources
  times research-fetch-seconds, 1,320 s".
- `node --test test/limit-registry.test.ts`: exit 1, 16/17. "the registry holds the research fetch's four limits, …"
  fails.
- `node --test test/config.test.ts`: exit 1, 30/32. The inventory test fails, and so does "LIMEN_RESEARCH_FILE_REPOSITORIES
  is a test knob, …".

Round 2. At `HEAD` the new and the split tests do not run: `test/research/fetch.test.ts` and
`test/research/runs.test.ts` fail to load, as above. Each test was then run against a copy of `src`, `test`,
`package.json` and `tsconfig.json` in the session's scratchpad with one change to the code, so the working tree's code
never changed. Each command was
`node --test --test-name-pattern="<the two tests>" <copy>/test/research/<file>.test.ts`:

- The clones' folder made with mode 0o755 (`src/research/fetch.ts:294`): exit 1. "a repository is cloned into a
  clones' folder of mode 0700" fails with `'755\n' !== '700\n'`.
- The clones' folder made with no mode: exit 1. The same test fails with `'777\n' !== '700\n'`, because the test sets
  the umask to 0.
- No de-duplication of keys (`new Set` removed): exit 1, 1/2. "a key cited twice, once with a fragment, …" fails with
  `EEXIST` from `keepSource`. "a citation the named sources do not cover …" passes.
- The stream's cap doubled: exit 1, 1/2. The stream test fails with `actual: { fetched: 2, failed: 0 }`. The
  declared-length test passes.
- The declared length's cap doubled: exit 1, 1/2. The declared-length test fails after 60 s with `'the fetch did not
  end within 60 s'` instead of the cap's reason. The stream test passes.
- A failed clone tried again for the next file: exit 1, 1/2. "a repository whose clone failed …" fails with `actual:
  [ 'git clone of the repository failed (exit 128)', 'git clone of the repository failed (exit 128)' ]`. "a clone that
  passes its key's time …" passes.
- `isRepositoryPath` not applied in `sourceCoverage` (`src/research/sources.ts`): exit 1, 1/2. "a repository's file
  whose path the rule refuses gets no key" fails with `actual: { fetched: 0, failed: 1 }`. The folder test passes.
- `git show` instead of `git cat-file blob`: exit 1, 1/2. "a repository's folder at its revision fails the key, …" fails
  with `actual: { fetched: 1, failed: 0 }`. The refused-path test passes.
- `keepSource` without `exclusive`: exit 1, 2/3 (the pattern also matched the hand-off's test). "a kept source is never
  replaced: …" fails with `Missing expected rejection`. "a run's sources folder is made once, …" passes.

## Deviations from the ticket

1. **The index stands beside `end.json`**, `results/<project>.<folder>/<n>/sources.json`, not inside `sources/`. The
   ticket reads "whose folder holds no index `sources.json`", where the folder is the run's. In that place:
   - a link or a file at `sources/` still gets its index;
   - the index's atomic write syncs the run's folder, which keeps `sources/`'s name too.
2. **Exclusive writes through the atomic-write module.** A kept source and the index are written by `atomicWrite(…,
   { exclusive: true, mode: 0o644 })`, not by an own `open` with `O_EXCL|O_NOFOLLOW`. That write opens a temporary file
   `wx` (`O_CREAT|O_EXCL`, which follows no link at the name), then `link`s it to the name, which fails with EEXIST on
   any entry there, a dangling link included. So the guarantee is the same, and no partial file ever has the name. T-25
   and `test/structure.test.ts` ban write primitives outside `src/atomic-write.ts`.
3. **The knob's value is a folder.** In test mode the fetch clones a named `https://<host>/<path>` from
   `file://<knob>/<host>/<path>` and allows `https:file`. The ticket says the knob "adds `file`". But `namedSources`
   reads only `http(s)` URLs, so no question can name a `file://` repository, and adding the protocol alone would
   leave a test nothing to clone. This mapping is the least change that lets a test name a local repository. It
   exists only in test mode (T-03); the seat's git gets `https` alone.
4. **`fetchSources` takes the key's time as an optional parameter.** The default is the registry's 60 s. The scan
   passes none. The tests of the time cap pass 200 or 300 ms, so they wait less than a second, and no second knob was
   added.
5. **A failed clone is not retried in the same fetch.** "Once for each repository in the run's fetch" is read that
   way, so a later file of that repository fails with "the clone of its repository failed: <reason>".
6. **A redirect whose target's normal form is a repository file's form is not followed.** A URL fetch never fetches
   under a repository's key.
7. **The fetch's journal line has one form.** A run with no key and a cut fetch both get the same line, with their
   counts (0/0, or 0/N).

Round 2 adds no deviation. `## Round 2` gives its choices: the fixtures, the title that keeps the registry's fragment,
and the umask of the mode test.

## Unmeasured

- **The fetch on the seat.** Not measurable here, and no M-NN of `plan.md` → `## Measurement` covers it. It is seat
  step 8.2 (the ticket's Risk, T-28 (5)), and it covers:
  - git under the scan unit (`ProtectHome=yes`, `PrivateTmp=yes`, `HOME` set to the clones' folder);
  - a blobless clone and a lazy blob fetch over https from a real host;
  - Node's `fetch` from the research account;
  - the bound of 1,320 s on a slow host.

## Open points

- **The research install does not check that git runs.** Its `SEAT_TOOLS` list setfacl, systemd-analyze and
  systemctl. The plan's system requirements declare git (≥ 2.36), and the ticket's Change names no install probe.
  Without git, each repository key fails with "git could not start (ENOENT)", which shows in the index and in the
  journal's failed count.
- **Bytes as fetched.** Node's `fetch` decodes a `content-encoding`, so the kept bytes, and the cap, are the decoded
  body's. That bounds a compressed bomb at 5 MiB.
- **The remaining risks stay as the ticket keeps them.** A quote from a page's rendered text does not stand in its
  HTML bytes (R-199). A named host may serve the fetch other text than it served the researcher.
- **Two tests that do not pin what they name** (`review.md` → Round 2, notes 1 and 2; D-092, no ticket rewrites
  them): "a clone that passes its key's time fails the key, and its git is ended" still passes, only slower, with the
  process group's kill removed (an assertion that `fetchSources` returns well before the wrapped `sleep 30` ends would
  pin it); the sources folder's 0755 assertions run under umask 0022, so they would pass with no mode given to `mkdir`
  (the clones' test sets umask 0). The behaviour holds on the seat, whose scan runs with umask 0022.
