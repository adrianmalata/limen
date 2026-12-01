<!-- PL: Ticket R-056: allow-lista ruchu wychodzącego konta agentów (B2c, D-175). Własne proxy `seat/egress-proxy.ts`
przepuszcza tylko `CONNECT <host>:443` do hostów z typowanej listy, reguła nftables dla UID konta agentów puszcza ruch
tylko na loopback (bez DNS), narzędzie roota `seat/egress.ts` instaluje regułę i proxy, deploy sprawdza regułę `nft -c`,
a nazwy proxy przechodzą do jobów i jednostek użytkownika. Stan: w nocy 1.12 zaimplementowany przy `bd9c431` (bez
commitu, w drzewie roboczym); bramka sesji głównej dwa razy przerwana limitem 10 minut narzędzia, więc `blocked`
z pytaniem Q-131. -->
# R-056 Egress allow-list templates for the agents' account

## Problem

Every process of the agents' account, jobs included, reaches any host on the network, so a job that follows an
injection can send what it reads anywhere (A-004).

Sources (each quoted as decided):
- A-004 Decision: "fix — T1: the job environment is an allow-list, not a deny-list; … Seat side: G2."
- G2, B2c (`input/gate-2-decisions.md` §2): "the agents' account has outbound traffic only to an allow-list of domains
  (nftables per UID + proxy: Claude and Anthropic, GitHub read, npm, Maven Central and whatever Claude Code under the
  bridge needs; the list is set by measurement). It does not talk to the DNS resolver; the proxy resolves names."
- Decision S: "network-rule and proxy templates … all under the same checks (tsc, biome, tests). The rebuild writes
  them; I deploy them. No secrets in tracked files."
- D-175: "the agents' account's outbound traffic goes through Limen's own tunnelling proxy, `seat/egress-proxy.ts`
  (Node, no dependency), run by a typed system unit under its own system user: it accepts only `CONNECT <host>:443`
  for a host on a typed list of exact names, resolves the name itself, and writes one log line per connection (host,
  allowed or refused) for step 5.16's measurement; the nftables rule per UID lets the agents' account reach only that
  proxy on loopback, no resolver."
- D-010: "Systemd units and nftables rules are generated from typed definitions, with golden tests in `npm run check`;
  the deployment script runs `systemd-analyze verify` and `nft -c -f` on the seat before it enables them, and on an
  error returns to the previous SHA with code 4 (no test is skipped silently when a tool is missing)."
- Step 5.16: "Install the nftables rule and the proxy for the agents' account from the templates; the domain list starts
  from the template and grows only by measurement: run one job and one coordinator turn, read the proxy log, add the
  domains Claude Code under the bridge needs (B2c; R-056)."
- D-174 and R-059's `ticket.md` → Decision 5: R-056 depends on R-059, so it sees the usage poller's unit.
- T-02 (exit classes), T-25 (1) (one module per policy), T-13 (English code and comments).

Engine facts and facts at `cb5fee1`:
- Pi 1.5.1 sends through `HTTP_PROXY`/`HTTPS_PROXY` with undici's `EnvHttpProxyAgent` and `proxyTunnel: true`
  (`pi-coding-agent/dist/core/http-dispatcher.js:73-76`, `docs/environment-variables.md:101`, vendor copy); Claude Code
  under the bridge gets Pi's environment (E-4, `src/config.ts`'s comment on `JOB_PASSES`).
- Node's own `fetch` follows `HTTPS_PROXY` only with `NODE_USE_ENV_PROXY=1`: on Node 26.13.1, `NODE_USE_ENV_PROXY=1
  HTTPS_PROXY=http://127.0.0.1:9 node -e "fetch('https://example.invalid/')…"` failed with `ECONNREFUSED` (the proxy's
  port), checked by the main session on 2026-12-01; the usage poller of R-059 uses that `fetch`.
- The job environment is the allow-list `JOB_PASSES` (`src/config.ts`), applied by `wrapperEnvironment`
  (`src/config.ts:420`); no proxy name is on it.
- The sweep's user service takes the installing shell's `PATH` (`sweepUnits(packageRoot, path)`,
  `src/platform/systemd-units.ts:54`; R-034 Decision 2); resumed jobs start from that service (`docs/jobs.md`,
  "Where the tools come from").
- Deploy's verifications are `VERIFICATIONS` (`seat/deploy.ts:69-76`), "R-056 adds the nftables check" (`:72`); each runs
  in the new checkout, and any failure returns the checkout to the previous commit with exit 4 (`seat/deploy.ts:374-425`).
- Root's install of system units follows `seat/alerts.ts` (`install`, `:617`; `refreshUnits`, `:652`): `refuseUnlessRoot`,
  typed units rendered by `renderUnit` (`src/platform/systemd-units.ts:111`), placed by `placeUnitFiles` (`:145`) with
  `systemd-analyze verify` and put back on failure, then `systemctl daemon-reload`.
- The only host Limen's code names for the agents' account is `api.anthropic.com` (`docs/seat/statusline.ts:18`).

## Change

1. `seat/egress-proxy.ts` (new), the proxy, subcommand `run`: listens on `127.0.0.1:<EGRESS_PORT>` (3128); reads one
   request head of at most 8 KiB within 10 s; accepts only `CONNECT <host>:443 HTTP/1.x` with `<host>`, lowercased and
   without one trailing dot, exactly equal to a name of `EGRESS_HOSTS`; resolves it itself and refuses an address that
   is loopback, private, link-local, unspecified or multicast; connects within 10 s, answers `HTTP/1.1 200 Connection
   Established`, passes the bytes both ways (bytes the client sent after the head included) and closes a tunnel idle
   for 15 minutes. Anything else gets `HTTP/1.1 403` (a refused host, port or address) or `405` (another method) and
   the connection ends. One line per connection on stdout, its text made safe for the journal: `allowed <host>` or
   `refused <host>:<port>: <reason>`. The resolver, the address policy and the clock are inputs, so a test runs it
   against a fake upstream.
2. `seat/egress.ts` (new), root's tool and the typed definitions (D-010):
   - `EGRESS_PORT`, `EGRESS_HOSTS`, the starting list from B2c's categories: `api.anthropic.com`; `github.com`,
     `api.github.com`, `codeload.github.com`; `registry.npmjs.org`; `repo.maven.apache.org`, `repo1.maven.org`; each
     further name is step 5.16's measurement, added by a commit.
   - `egressRules(uid)`: the nftables ruleset text, table `inet limen_egress` replaced whole on each load, chain
     `output` (hook output): for `meta skuid <uid>`, TCP and UDP to port 53 rejected, then every packet through `lo`
     accepted, then every other packet rejected (so a client fails at once, not after a timeout); other accounts pass.
   - `egressUnits(proxyAccount)`: `limen-egress-rules.service` (oneshot, `RemainAfterExit=yes`, loads the installed
     rules with `nft -f` before `network-pre.target`, `WantedBy=multi-user.target`) and `limen-egress.service`
     (`User=<proxyAccount>`, `ExecStart=/usr/bin/node /opt/limen/seat/egress-proxy.ts run`, `Restart=always`,
     `NoNewPrivileges=yes`, `ProtectSystem=strict`, `ProtectHome=yes`, `PrivateTmp=yes`).
   - `install --account <agents> --proxy-account <name>`: refuses unless root, a missing account, the same account
     twice or uid 0; renders the rules for the agents' uid, checks them with `nft -c -f`, writes
     `/etc/limen-egress/rules.nft` (root, 0644) atomically, places both units, reloads, and enables both with `--now`,
     the rules first; a failed step names what is in place and the command to run again.
   - `uninstall`: disables both units with `--now`, removes them and the rules file, deletes the table, reloads; every
     step runs again on a rerun.
   - `rules`: deploy's verification: renders the new checkout's rules for uid 65534 into a temporary file and checks
     them with `nft -c -f`; writes nothing else and loads nothing.
3. `seat/deploy.ts`: `VERIFICATIONS` gains `{ name: "egress rules", argv: [node, seat/egress.ts, rules] }`, its comment
   says so.
4. The proxy's names reach the account's network users: `JOB_PASSES` (`src/config.ts`) passes `HTTPS_PROXY`,
   `https_proxy`, `HTTP_PROXY`, `http_proxy`, `NO_PROXY`, `no_proxy` and `NODE_USE_ENV_PROXY` into a job; `sweepUnits`
   and R-059's usage units take each of these names that the installing shell holds, as `PATH` is taken (one
   `Environment=` line each, none when the shell holds none), so `limen seat sweep --install` run from the profile of
   step 5.16 writes them.
5. Docs: `docs/seat/README.md`, a section "Egress" (what the rule and the proxy allow, the profile lines of the agents'
   account, `install`, reading the journal's `refused` lines for the measurement, adding a name by a commit,
   `uninstall`); `docs/jobs.md` where it lists the job environment's allow-list.
6. Tests: `test/seat/egress-proxy.test.ts` (new): a listed host tunnels bytes both ways to a fake upstream; an unlisted
   host, a port other than 443, another method, a host resolving to a private address, an oversized and a slow head
   are each refused with their status and log line; `test/seat/egress.test.ts` (new): the golden ruleset and unit
   texts, install and uninstall with a fake runner (each refusal, a failing `nft -c` writes nothing, the order of the
   steps), `rules` with a fake `nft`; `test/seat/deploy.test.ts`: a failing egress check returns the checkout with exit
   4; `test/config.test.ts`: the seven names pass into a job; `test/platform/systemd-units.test.ts`: the sweep and usage
   services carry the installing shell's proxy names, and none without them.

## Out of scope

- The account names and creating the proxy's system account (root, step 5.16; account names, step 3.3).
- Inspecting TLS: a client can name an allowed host in `CONNECT` and another in its TLS handshake on a shared front;
  the rule limits it to the listed names' addresses, which B2c accepts.
- Maven's own proxy setting for the project that builds with Maven (a seat step in `docs/seat/README.md`).
- The research account's open network (R-078) and the doorbell's poller account, which nftables does not restrict.

## Acceptance

- AC-1: `node --test test/seat/egress-proxy.test.ts` → exit 0.
- AC-2: `node --test test/seat/egress.test.ts` → exit 0.
- AC-3: `node --test test/seat/deploy.test.ts` → exit 0.
- AC-4: `node --test test/config.test.ts` → exit 0.
- AC-5: `node --test test/platform/systemd-units.test.ts` → exit 0.
- AC-6: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-056.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-7: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-056.gate` → exit 0.
- AC-8: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-9: `git grep -n 'R-056 adds the nftables check' -- seat/deploy.ts` → exit 1.
- AC-10 (judgment): the proxy tunnels only `CONNECT` to a listed host on port 443 and to a public address, and every
  other request is refused with a log line; the rule leaves the agents' account only loopback and no resolver; the
  rules and units are generated from typed definitions with golden tests; no secret, host of the seat or account name
  is in a tracked file.

## Migration

None on disk: no record, job folder or project file changes. On the seat (step 5.16, in this order): root creates the
proxy's system account and runs `node /opt/limen/seat/egress.ts install --account <agents> --proxy-account <name>`; the
agents' account's profile exports the seven names for `http://127.0.0.1:3128`, and that account runs `limen seat sweep
--install` again from a new login shell; then one job and one coordinator turn, and the journal's `refused` lines name
the hosts to add.

## Risk

- Until the measurement adds every host Claude Code under the bridge and Pi need, a job or a coordinator turn that
  needs one fails; step 5.16 measures on the seat before regular work.
- A process that ignores the proxy names (Maven without its setting, a tool with its own resolver) fails with the
  rule's reject, which names no host; the proxy's log does not show it.
- The proxy is on every model call's path: if it stops, `Restart=always` brings it back; until then every call fails.
- Deploy runs the verification of the previous tag (`## Deployment` → 0.2), so the `nft -c -f` check first runs at the
  deployment after the one that brings it.

## Rollback

`git revert $(git log --format=%H --grep='^R-056:' adrian-rebuild --)`; on the seat first `node
/opt/limen/seat/egress.ts uninstall` as root (it removes the rule and the proxy), then the profile lines and `limen seat
sweep --install` again.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-58`; the main session's readings within D-175):
1. The starting list holds B2c's categories by the default host of each tool (npm's registry, Maven Central's two
   names, GitHub's web, API and archive hosts) and the one Anthropic host Limen's code names; every other name, Claude
   Code's own among them, comes from step 5.16's measurement, as B2c says, and is added by a commit, since D-175 puts
   the list in typed code.
2. The account's network users take the proxy from one place on the seat, the agents' profile: the coordinator's shell
   reads it, and the user units copy it at install as they copy `PATH` (R-034 Decision 2), so before step 5.16 the
   units hold none and still reach the network directly; jobs inherit it through the allow-list.
3. The rule rejects instead of dropping, and refuses the resolver even on loopback, so "does not talk to the DNS
   resolver" holds for a local stub resolver too.
4. The proxy refuses a private or loopback address of a listed name, so a changed DNS answer cannot turn the proxy,
   which runs outside the rule, into a way to the seat's own services.

At `bd9c431` (2026-12-01, night run, protocol step 2): of the cited files `src/config.ts`, `src/platform/systemd-units.ts`,
`docs/jobs.md`, `docs/seat/README.md` and their tests changed since `cb5fee1`, by R-048 and R-059, moving the places
without changing what the facts say: `wrapperEnvironment` is at `src/config.ts:462` and takes the job's `JobEngine`
as its second argument (R-048), `sweepUnits` at `src/platform/systemd-units.ts:62`, `renderUnit` at `:178`,
`placeUnitFiles` at `:212`; R-059 added `usageUnits(packageRoot)` (`:111`), whose service sets no `PATH`, so Change 4
gives it the proxy names as a parameter of its own. `seat/deploy.ts` and `seat/alerts.ts` did not change. Besides
`docs/seat/statusline.ts:18`, R-059's `seat/usage-poll.ts` names the same host, `api.anthropic.com`, through Node's
`fetch`, which needs `NODE_USE_ENV_PROXY=1` (Engine facts above).

5. 2026-12-01, by day (D-176; Adrian: "zgodnie z rekomendacjami", Q-131 option 1): the night's two gate runs were cut by
   the session's 600 s tool limit with no failed test; the day session found no leftover `node` process and ran the
   gate again on the quiet machine (exit 0, 1804/1804, 435.2 s). D-175's "reach only that proxy on loopback" was the
   main session's summary of B2c (Q-130 asked only which proxy), so Change 2's "every packet through `lo` accepted"
   stands, with a seat check of the loopback listeners at step 5.16 (review round 1, note 2).
6. Review round 1 (`review.md` → Round 1), findings to fix, for a fresh `rebuild-implementer`:
   - F1 (note 3, T-25 (2)): the passwd lookup of `accountUid` (`seat/egress.ts`) and `accountEntry` (`seat/alerts.ts`),
     with its "does not exist" refusal, moves to one module that both tools use; its tests move with it, and both
     tools keep their refusal texts and exit classes.
   - F2 (note 4): an address in `64:ff9b::/96` (NAT64) is judged by the IPv4 address it embeds, as an IPv4-mapped one
     is; a test for a private and a public embedded address.
   - F3 (note 5): an error of the proxy's server before it listens ends the run as today; an error after it (an accept
     error such as EMFILE) is logged as one line made safe for the journal and the server keeps serving; a test.
