<!-- PL: Ticket R-173 (A-104, medium; D-234 (5)): proxy egress odrzuca hosty, z których GitHub podaje logi przebiegu
Actions (`results-receiver.actions.githubusercontent.com` i `productionresultssa<N>.blob.core.windows.net` ze zmiennym
numerem), więc koordynator wie, że sprawdzenie na GitHubie padło, ale nie przeczyta dlaczego. Zmiana: pierwszy host
na liście dokładnych nazw, drugi przez wzorzec ograniczony do tej jednej formy; proxy porównuje host z nazwami i z
wzorcami; testy padają przed zmianą. Dowód na seacie w kroku 7.7. Stan: napisany 7.12 przez `limen-rebuild-87`, tryb
delegated. -->

# R-173 A coordinator reads a failed check's log through the proxy

## Problem

A-104 (medium), its Decision `fix — R-173 (D-234)`; its Evidence, quoted from `audit.md`: "the proxy's journal at
a0.6.0's seat window (2026-12-06, about 22:32 UTC, step 6.6) refused results-receiver.actions.githubusercontent.com and
a host of the form productionresultssa<N>.blob.core.windows.net, the hosts GitHub serves an Actions run's logs from,
the number varying; the same night the seat's check-run wake told synchronizer's coordinator that the checks of its
published board commit failed (D-233 (5)) … `EGRESS_HOSTS` (`seat/egress.ts` at HEAD) is a list of exact names, which
cannot hold a varying one." Its Direction: "a coordinator reads a failed check's log on the seat: the log hosts reach
the proxy's list with a rule for the varying name, bounded to that form, or the log comes another way the proxy
allows; the refused lines of a check-log read are gone from the journal (R-173, D-234)."

`## Deployment` → 7.7, quoted: "A-104's fix (R-173): a coordinator asked to read a failed check's log reads it, and the
proxy's journal holds no refused line of GitHub's log hosts for that read."

GitHub's documentation of a self-hosted runner's network (docs.github.com, "Self-hosted runners reference",
communication requirements, read 2026-12-07) lists for "uploading/downloading job summaries, logs, workflow artifacts,
and caches": `results-receiver.actions.githubusercontent.com` and `*.blob.core.windows.net`.

Facts at `6f4942b8`:
1. `seat/egress.ts`, `EGRESS_HOSTS`: exact names, "each compared exactly with the host of a `CONNECT` (B2c)"; names
   are added by a commit from the install's measurement (D-223, D-175's "only by measurement").
2. `seat/egress-proxy.ts`, the request reader: the host is lowercased and loses a trailing dot, the port must be 443,
   and `hosts.has(host)` decides; then the proxy resolves the name itself and refuses an address of a local or private
   network (`nonPublicAddress`). `egressProxy({ hosts, … })` takes the set; the entry point passes
   `EGRESS_HOSTS` and says "tunnels CONNECT to port 443 of <n> listed hosts".
3. The journal of the window named one storage host of the form `productionresultssa<N>.blob.core.windows.net`, `<N>`
   a number; `*.blob.core.windows.net` as GitHub documents it would let the account reach every Azure storage account,
   any person's included.
4. Tests: `test/seat/egress.test.ts` (the list), `test/seat/egress-proxy.test.ts` (the reader and the tunnel).

Rules: B2c and D-175 (the allow-list grows by measurement, each name by a commit), z. 14 (a rule bounded to what was
measured).

## Change

1. Tests first, failing at `6f4942b8`: `test/seat/egress.test.ts`, the list holds
   `results-receiver.actions.githubusercontent.com`, and the patterns accept `productionresultssa0.blob.core.windows.net`
   and `productionresultssa17.blob.core.windows.net` and refuse `productionresultssa.blob.core.windows.net`,
   `productionresultssa1x.blob.core.windows.net`, `xproductionresultssa1.blob.core.windows.net`,
   `productionresultssa1.blob.core.windows.net.evil.example`, `evil.blob.core.windows.net` and a number of more than
   three digits; `test/seat/egress-proxy.test.ts`, a `CONNECT productionresultssa3.blob.core.windows.net:443` tunnels
   and a `CONNECT other.blob.core.windows.net:443` is refused with "the host is not on the list".
2. `seat/egress.ts`: `results-receiver.actions.githubusercontent.com` joins `EGRESS_HOSTS` under a comment that names
   GitHub Actions' logs (A-104); a new `EGRESS_HOST_PATTERNS`, typed as a list of anchored regular expressions, holds
   one: `^productionresultssa\d{1,3}\.blob\.core\.windows\.net$`, with a comment that says why a pattern (the number
   varies, measured at 6.6) and why so narrow (GitHub's documented `*.blob.core.windows.net` would admit any storage
   account); one function `listedHost(host)` decides for the proxy and its tests.
3. `seat/egress-proxy.ts`: the reader asks `listedHost` (or `egressProxy` takes the patterns beside the names), with the
   same refusal words; the entry point's line counts the names and the patterns.
4. `docs/seat/README.md` → Egress: the list's paragraph names the pattern and why.

## Out of scope

- Artifacts and caches of Actions, which GitHub serves from the same kinds of hosts: no seat step reads them; a host
  measured later is added by a commit.
- `*.actions.githubusercontent.com` as a whole: only the one host the journal named.

## Acceptance

- AC-1: `node --test test/seat/egress.test.ts` → exit 0.
- AC-2: `node --test test/seat/egress-proxy.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-173.fails
  test/seat/egress.test.ts test/seat/egress-proxy.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-173.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings seat/egress.ts seat/egress-proxy.ts test/seat/egress.test.ts
  test/seat/egress-proxy.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): the pattern admits only the measured form and every refusal of the proxy stays as it was.

## Migration

None in a project. The proxy takes the list at its start, so step 7.7 follows the deployment's restart of
`limen-egress.service` (the unit runs the release's file).

## Risk

- GitHub serves a log from another storage name: the journal's refused line names it, and a commit adds it.
- A storage account of that name that GitHub does not hold could be someone else's; the account can already reach any
  GitHub account through `github.com`, so the pattern opens no new kind of way out.

## Rollback

`git revert $(git log --format=%H --grep='^R-173:' adrian-rebuild)`; the proxy takes the earlier list at its restart.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-87` under D-183, a new finding fixed in its decided direction): A-104's first
  direction, a name and a pattern bounded to the measured form (`\d{1,3}`), rather than another way to fetch the log
  (a root fetch into a folder the coordinator reads: a new seat mechanism for the same effect) or GitHub's documented
  `*.blob.core.windows.net` (every storage account of anyone).
