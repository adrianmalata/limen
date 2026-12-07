<!-- PL: Wynik R-173 (A-104, D-234 (5)), zamknięty 7.12 przez `limen-rebuild-87` (bramka zielona, recenzja PASS): proxy egress przepuszcza teraz hosty, z których
GitHub podaje logi przebiegu Actions. `results-receiver.actions.githubusercontent.com` jest na liście dokładnych nazw,
a `productionresultssa<N>.blob.core.windows.net` (N to 1–3 cyfry) przechodzi przez jedyny wzorzec nowej listy
`EGRESS_HOST_PATTERNS`; jedna funkcja `listedHost` rozstrzyga dla proxy i testów, a słowa odmowy się nie zmieniły.
Nowe testy padają na HEAD i przechodzą po zmianie; zachowanie na seacie pozostaje niezmierzone do kroku 7.7. -->

# R-173 outcome

## Done

1. **Tests first** (Change 1).
   - `test/seat/egress.test.ts` (31 tests at `6f4942b8`, 32 now: one test changed, one added):
     - The golden test of the list, renamed to `the list holds B2c's categories, Claude Code's sign-in hosts and the
       hosts of Actions' logs: …, and one pattern for the logs' storage hosts`, now compares
       `{ port, hosts, patterns }`. `hosts` gains `results-receiver.actions.githubusercontent.com` after
       `codeload.github.com`, and `patterns` is `[/^productionresultssa\d{1,3}\.blob\.core\.windows\.net$/]`.
       `assert.deepEqual` compares a RegExp by its source and flags, so the test pins the anchors and the absence
       of a flag.
     - New: `listedHost accepts productionresultssa and one to three digits under blob.core.windows.net, and refuses
       every other form of that name`. It accepts `productionresultssa0`, `…17` and `…999`, and refuses
       `productionresultssa`, `productionresultssa1x`, `xproductionresultssa1`,
       `productionresultssa1.blob.core.windows.net.evil.example`, `evil` and `productionresultssa1000`, each under
       `.blob.core.windows.net`. `…999` is the upper bound of `\d{1,3}`; the ticket names the rest.
     - The new names `EGRESS_HOST_PATTERNS` and `listedHost` are read through a namespace import
       (`import * as egress`), with a comment above it that says why. A named import of a name HEAD lacks stops the
       whole file from loading at HEAD. Through the namespace, the file loads there, and each of the two tests
       fails on its own: the golden test at its assertion, and the `listedHost` test with
       `TypeError: egress.listedHost is not a function` at its call.
   - `test/seat/egress-proxy.test.ts` (15 tests at `6f4942b8`, 17 now):
     - New: `a CONNECT to port 443 of a host the list's pattern matches tunnels to the address it resolved`:
       `CONNECT productionresultssa3.blob.core.windows.net:443` gets `200 Connection Established`; the name is
       resolved, the fake address is connected, and the line is `allowed productionresultssa3.blob.core.windows.net`.
       It reads no byte from the upstream, so at HEAD it fails at its assertion instead of waiting.
     - New: `a CONNECT to another storage account under blob.core.windows.net is refused with 403 and its log line,
       and nothing is resolved`: `other.blob.core.windows.net` gets `403` and `refused
       other.blob.core.windows.net:443: the host is not on the list`. It passes at HEAD as well. It guards the bound
       of the pattern and that the refusal words did not change (AC-6).
     - The helpers `proxy()` and `unlistened()` pass no `hosts` any more (see 3), and the import of `EGRESS_HOSTS`
       goes.
2. **`seat/egress.ts`** (Change 2):
   - `results-receiver.actions.githubusercontent.com` joins `EGRESS_HOSTS` after the GitHub hosts. Its comment
     names GitHub Actions' logs and A-104.
   - The new `EGRESS_HOST_PATTERNS: readonly RegExp[]` holds one pattern,
     `/^productionresultssa\d{1,3}\.blob\.core\.windows\.net$/`. Its doc comment says that each pattern is anchored
     at both ends and has no flag: a `g` or `y` flag would make `test` keep `lastIndex` between calls. The comment
     on the pattern says why there is a pattern (the number in the name varies, and the journal at step 6.6 named
     one host of this form). It also says why the pattern is so narrow: GitHub's documented
     `*.blob.core.windows.net` would admit every Azure storage account, anyone's (z. 14).
   - The new `listedHost(host)` takes a host in lower case without a trailing dot. It is
     `EGRESS_HOSTS.includes(host) || EGRESS_HOST_PATTERNS.some((pattern) => pattern.test(host))`.
   - The module header names `listedHost` and both lists, and says that the list grows "each name or pattern by a
     commit". The comment is re-wrapped to 120 columns.
3. **`seat/egress-proxy.ts`** (Change 3, the ticket's first option: "the reader asks `listedHost`"):
   - `targetOf(text)` calls `listedHost(host)` after it lowercases the host and drops one trailing dot. The order of
     the checks and every refusal's status and words are as before: method, form, port 443, then "the host is not
     on the list".
   - `EgressProxyInput.hosts` goes, and with it the `Set` that `egressProxy` built and the `hosts` parameter of
     `serveConnection` and `targetOf`. One function decides, so no second copy of the decision exists that could
     drift from it.
   - The entry point's line is now `listening on 127.0.0.1:3128; tunnels CONNECT to port 443 of the listed hosts
     (names: 10, patterns: 1)`. The labelled counts avoid a "1 patterns".
   - The module header says "a host `listedHost` accepts (seat/egress.ts)" instead of "a name of `EGRESS_HOSTS`", and
     is re-wrapped.
4. **`docs/seat/README.md`** → Egress (Change 4):
   - The list's paragraph names `results-receiver.actions.githubusercontent.com` and the pattern
     `productionresultssa<N>.blob.core.windows.net`, `<N>` one to three digits.
   - It says why a pattern is used (the number varies; the journal at step 6.6 named such a host) and why it is so
     narrow (GitHub's `*.blob.core.windows.net` would admit every Azure storage account). It also says that the
     proxy asks `listedHost`.
   - The proxy's bullet says "is a listed name or matches a listed pattern" instead of "is a listed name" (see
     Deviations).

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-173.fails test/seat/egress.test.ts
test/seat/egress-proxy.test.ts` → exit 0, after 360 s. The run is copied from that file below. The gate's private
TMPDIR is shown as `<gate TMPDIR>`, and stack frames and long values are cut where `[…]` stands.

```
ℹ tests 49
ℹ pass 42
ℹ fail 5
ℹ cancelled 2
ℹ duration_ms 360289.658307

test at test/seat/egress-proxy.test.ts:149:1
✖ a CONNECT to port 443 of a listed host tunnels bytes both ways to the address it resolved, the bytes after the head included (180008.459731ms)
  'test timed out after 180000ms'

test at test/seat/egress-proxy.test.ts:170:1
✖ a listed host in upper case with one trailing dot is the listed name, and one with two trailing dots is not (7.34841ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: { one: 'HTTP/1.1 403 Forbidden', two: 'HTTP/1.1 403 Forbidden', resolved: [], lines: [ 'refused github.com:443: the host is not on the list', 'refused github.com.:443: the host is not on the list' ] },
    expected: { one: 'HTTP/1.1 200 Connection Established', two: 'HTTP/1.1 403 Forbidden', resolved: [ 'github.com' ], lines: [ 'allowed github.com', 'refused github.com.:443: the host is not on the list' ] },

test at test/seat/egress-proxy.test.ts:186:1
✖ a CONNECT to port 443 of a host the list's pattern matches tunnels to the address it resolved (2.741785ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: { status: 'HTTP/1.1 403 Forbidden', resolved: [], connected: [], lines: [ 'refused productionresultssa3.blob.core.windows.net:443: the host is not on the list' ] },
    expected: { status: 'HTTP/1.1 200 Connection Established', resolved: [ 'productionresultssa3.blob.core.windows.net' ], connected: [ '192.0.2.10:443' ], lines: [ 'allowed productionresultssa3.blob.core.windows.net' ] },

test at test/seat/egress-proxy.test.ts:274:1
✖ a listed host that resolves to a private address is refused with 403 and its log line, and nothing is connected (1.737284ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: { status: 'HTTP/1.1 403 Forbidden', resolved: [], connected: [], lines: [ 'refused registry.npmjs.org:443: the host is not on the list' ] },
    expected: { status: 'HTTP/1.1 403 Forbidden', resolved: [ 'registry.npmjs.org' ], connected: [], lines: [ 'refused registry.npmjs.org:443: it resolves to 10.1.2.3, a private address' ] },

test at test/seat/egress-proxy.test.ts:309:1
✖ a tunnel is closed after 15 minutes with no byte either way, counted from its last byte (180001.536085ms)
  'test timed out after 180000ms'

test at test/seat/egress.test.ts:42:1
✖ the list holds B2c's categories, Claude Code's sign-in hosts and the hosts of Actions' logs: Anthropic's API, Claude's sign-in hosts, GitHub's web, API, archive and results hosts, npm, Maven Central, and one pattern for the logs' storage hosts (2.342235ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: { port: 3128, hosts: [ 'api.anthropic.com', […], 'codeload.github.com', 'registry.npmjs.org', 'repo.maven.apache.org', 'repo1.maven.org' ], patterns: undefined },
    expected: { port: 3128, hosts: [ 'api.anthropic.com', […], 'codeload.github.com', 'results-receiver.actions.githubusercontent.com', 'registry.npmjs.org', 'repo.maven.apache.org', 'repo1.maven.org' ], patterns: [ /^productionresultssa\d{1,3}\.blob\.core\.windows\.net$/ ] },

test at test/seat/egress.test.ts:66:1
✖ listedHost accepts productionresultssa and one to three digits under blob.core.windows.net, and refuses every other form of that name (0.172171ms)
  TypeError [Error]: egress.listedHost is not a function
      at file://<gate TMPDIR>/fails-before-V0PBON/test/seat/egress.test.ts:78:72
      […]
fails-before: test/seat/egress.test.ts, test/seat/egress-proxy.test.ts fail at HEAD (exit 1)
fails-before: exit 0
```

Each test fails at HEAD for one of two reasons:

- **The change is missing (the three new tests that fail).** At HEAD the list lacks the results host and has no
  patterns, so the golden test fails at its assertion. `listedHost` does not exist, so its test fails at its call.
  The proxy refuses `productionresultssa3.blob.core.windows.net` with "the host is not on the list". The fourth new
  test, `a CONNECT to another storage account … is refused`, passes at HEAD, as it must: the refusal is today's
  behaviour, which the change keeps.
- **The test file changed its helpers (four old tests of `egress-proxy.test.ts`).** The helpers `proxy()` and
  `unlistened()` no longer pass `hosts`, because the input goes (Done 3). At HEAD, `egressProxy` builds
  `new Set(input.hosts)` from `undefined`, which is an empty set, so HEAD's proxy refuses every host:
  - `upper case …` and `private address` fail at their assertions on "the host is not on the list".
  - `tunnels bytes both ways …` and `a tunnel is closed after 15 minutes …` get the 403 and then wait for an
    upstream connection that never comes. They end at the 180 s test timeout, which node counts as `cancelled`.
    That wait is why the run takes 360 s.

  No other old test fails. The refusal tests pass at HEAD, because a refusal comes before the host check or is
  itself the host check.

The test shapes were chosen for this run:

- In `egress.test.ts`, the new names are read through the module's namespace, so the file loads at HEAD (see Done 1).
- The new tunnel test reads no upstream byte, so at HEAD it fails at once at its assertion instead of waiting.

## Proof

All commands ran from the repository root on the laptop, on the final tree. Under D-161 (a) the full gate (AC-4)
was not run, because the main session runs it.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/seat/egress.test.ts` (AC-1) | 0 | 32 / 32 pass |
| `node --test test/seat/egress-proxy.test.ts` (AC-2) | 0 | 17 / 17 pass |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-173.fails test/seat/egress.test.ts test/seat/egress-proxy.test.ts` (AC-3) | 0 | at `HEAD`: 49, 42 pass, 5 fail, 2 cancelled (timeouts); see `## Fails before` |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings seat/egress.ts seat/egress-proxy.ts test/seat/egress.test.ts test/seat/egress-proxy.test.ts` (AC-5) | 0 | 4 files |
| `node adrian-rebuild/tools/check.mjs` (AC-5) | 0 | "0 errors" |
| `node --test adrian-rebuild/tools/test-seat-check.mjs` (imports `EGRESS_HOSTS`) | 0 | 352 / 352 pass |
| `node --test test/structure.test.ts test/references.test.ts test/limit-registry.test.ts` (scans, identifiers in comments) | 0 | 96 / 96 pass |
| `node --test test/boundary.test.ts` (test names, comments) | 0 | 43 / 43 pass |
| `node --test test/cli/replay.test.ts` (reads `docs/seat/README.md`) | 0 | 16 / 16 pass |
| `node --test test/seat/coordinator.test.ts` (imports `seat/egress.ts`) | 0 | 43 / 43 pass |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |

`adrian-rebuild/tools/seat-check.mjs` does not read the proxy's `listening …` line: it imports `EGRESS_HOSTS`, and
its check "the proxy tunnels to each host of this release's list" curls each name. That check now also curls
`results-receiver.actions.githubusercontent.com` (see Open points 2).

## Deviations

- `docs/seat/README.md`: besides the list's paragraph that Change 4 names, the proxy's bullet of the same Egress
  section changed from "is a listed name" to "is a listed name or matches a listed pattern". Without that change,
  the sentence would be false for a pattern host.
- `listedHost` test: it adds `productionresultssa999` (accepted) to the hosts the ticket names, as the upper bound
  of `\d{1,3}`.

## Unmeasured

- `unmeasured`: on the seat, a coordinator asked to read a failed check's log reads it, and the proxy's journal holds
  no refused line of GitHub's log hosts for that read. `plan.md` → `## Deployment` 7.7 checks this, after the
  deployment's restart of `limen-egress.service` (ticket → Migration). No M-NN of `## Measurement` names it.
- `unmeasured`: whether GitHub serves the logs from other names, for example another storage name or another host
  of `actions.githubusercontent.com`. The journal of 7.7 names any such host, and a commit adds it (ticket → Risk).

## Open points

1. The install's line in `seat/egress.ts` (`enableEgress`) still says `… tunnels port 443 of ${EGRESS_HOSTS.length}
   hosts`, which counts only the names. The ticket names only the proxy's entry-point line, so this line is
   unchanged. One edit would make it count the patterns as well: for example, "of the listed hosts (names: 10,
   patterns: 1)". That line is already outside the T-10 width test (the `asAtHead` exception of R-172). Whether to
   change it is the main session's decision.
2. `seat-check.mjs` (a reserved path) checks that the proxy tunnels to each name of `EGRESS_HOSTS`, so at 7.7 it
   also curls `results-receiver.actions.githubusercontent.com` through the proxy and expects `200`. No check there
   covers `EGRESS_HOST_PATTERNS`. A check for one host of the pattern needs a name GitHub really serves, and only
   the journal of 7.7 shows such a name, so step 7.7 itself is the proof for the pattern.
3. At HEAD, four old tests of `egress-proxy.test.ts` fail only because their helpers pass no host list any more
   (`## Fails before`). Two of them take the 180 s test timeout, so every fails-before run of this ticket takes
   about 6 minutes. This follows from the ticket's first option, "the reader asks `listedHost`". The ticket's second
   option is "`egressProxy` takes the patterns beside the names", with `hosts` and a new `patterns` as inputs. It
   would keep the HEAD run clean, so that only the new pattern test failed. But the proxy would then decide from
   its own inputs, apart from `listedHost`, or `listedHost` would have to take both lists as arguments. That goes
   against Change 2's "one function `listedHost(host)` decides for the proxy and its tests". I built the first
   option. The main session can still ask for the second.
4. Review round 1, note 1: the proxy's start line, "listening on 127.0.0.1:3128; tunnels CONNECT to port 443 of the
   listed hosts (names: 10, patterns: 1)", is 101 characters; dropping "the " would fit 100. No test covers a journal
   line; it goes with R-172's install and uninstall lines over 100 (R-172 `outcome.md` → Open point 5) to R-085 or
   a ticket of the seat tools' output width (D-092).
5. Review round 1, note 4: `EGRESS_HOST_PATTERNS` is typed `readonly RegExp[]`, which does not ensure the anchoring;
   the doc comment's rule and the golden test (source and flags) hold it, and a later pattern must update both.

## Main session's runs

- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-173.fails test/seat/egress.test.ts
  test/seat/egress-proxy.test.ts` → exit 0 (at `HEAD` 49 tests: 42 pass, 5 fail, 2 cancelled, as above).
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-173.gate` → exit 0 (3162/3162, the tools'
  tests 797/797).
- Review: round 1 `PASS` (`review.md`); the README's sentence on how a host joins the list now names the patterns.
