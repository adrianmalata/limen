<!-- PL: Ticket R-163 (D-223): lista hostów proxy egress (`EGRESS_HOSTS`) nie ma `platform.claude.com`, przez który
Claude Code odświeża token OAuth konta claude.ai, więc instalacja kroku 5.16 zerwałaby logowanie Max przy pierwszym
odświeżeniu. Ticket dopisuje `platform.claude.com` i `claude.ai` na podstawie dokumentacji Claude Code, z testem, który
pada przed zmianą, oraz poprawia opis listy w kodzie i w `docs/seat/README.md`. Krok 5.16 przechodzi na wdrożenie
a0.6.0 (krok 6.6). Stan: `ready` (`limen-rebuild-81`, 2026-12-05). -->

# R-163 The egress list holds Claude Code's sign-in hosts

## Problem

D-223: step 5.16 installs the egress proxy, which tunnels only to the names of `EGRESS_HOSTS`, and the list lacks the
host through which Claude Code renews the seat's Max login, so the login would break at the first token refresh after
the install.

Facts at `93fad7f3`:
1. `EGRESS_HOSTS` (`seat/egress.ts:39-51`) holds seven names: `api.anthropic.com`; `github.com`, `api.github.com`,
   `codeload.github.com`; `registry.npmjs.org`; `repo.maven.apache.org`, `repo1.maven.org`. Its comment
   (`seat/egress.ts:34-38`) says every other name, "Claude Code's own among them, comes from step 5.16's measurement and
   is added here by a commit (R-056 Decision 1)".
2. Claude Code's network requirements (code.claude.com/docs/en/network-config, section "Network access requirements",
   read 2026-12-05) name `platform.claude.com`: "Anthropic Console account authentication. OAuth token exchange,
   refresh, and revocation also go to this host for claude.ai accounts, so both Console and claude.ai sign-ins require
   it"; and `claude.ai`: "claude.ai account authentication".
3. Pi 1.5.1 refreshes its own Anthropic login at the same host: `const TOKEN_URL =
   "https://platform.claude.com/v1/oauth/token";` (`@earendil-works/pi-ai` 1.5.1, line 13 of
   `adrian-rebuild/input/vendor/pi-ai/package/dist/auth/oauth/anthropic.js`).
4. `test/seat/egress.test.ts:30-46` pins the list and the port: "the starting list holds B2c's categories …".
5. `docs/seat/README.md:109` (section Egress) names the seven hosts in prose.
6. The proxy and block `egress` read the list from the module: `seat/egress-proxy.ts:413` (`hosts: EGRESS_HOSTS`) and
   `adrian-rebuild/tools/seat-check.mjs:2599` (each host through the proxy, judged by the `CONNECT` answer
   `%{http_connect}` alone); `adrian-rebuild/tools/test-seat-check.mjs:841` iterates the list. Neither names a host.

Rules: z. 1 (a hard failure, not a silent one), B2c ("whatever Claude Code under the bridge needs; the list is set by
measurement"), D-010 (typed definitions), D-175, D-223.

## Change

1. Test first, failing at `93fad7f3`: in `test/seat/egress.test.ts`, the list test expects the nine names, the two new
   ones after `api.anthropic.com` in the order `platform.claude.com`, `claude.ai`, and its title says the list holds
   B2c's categories and Claude Code's sign-in hosts.
2. `seat/egress.ts`: `EGRESS_HOSTS` gains `platform.claude.com` and `claude.ai` after `api.anthropic.com`, under one
   comment line saying what each serves (the OAuth token exchange and refresh of a claude.ai login; the claude.ai
   account's authentication) and that Claude Code's network requirements name them (D-223). The comment above the
   list says that the starting list holds B2c's categories and Claude Code's documented sign-in hosts, and that every
   other name comes from the measurement of the install (step 6.6 of `## Deployment`, D-223) and is added by a commit.
3. `docs/seat/README.md` → Egress: the first paragraph's list of hosts names the two new ones, in the list's order and
   grouping (Anthropic's API and Claude's sign-in hosts first); step 4 of its install order stays.
4. No other change: the proxy, the rules, the units, `install` and `seat-check.mjs` stay as they are, but for 5.
5. `adrian-rebuild/tools/seat-check.mjs` (Decision 2): only its two citations of `seat/egress.ts` lines that the change
   moves, `seat/egress.ts:44` above `LISTED_HOST` and `seat/egress.ts:126` above `ROOT_NFT`, name the literals' new
   lines.

## Out of scope

- `mcp-proxy.anthropic.com`, the Datadog hosts and every other optional host of Claude Code's list: the measurement of
  step 6.6 decides them (D-175).
- Environment switches that turn off Claude Code's optional traffic (`CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`,
  `ENABLE_CLAUDEAI_MCP_SERVERS`) in the job's or the coordinator's environment.
- Ledger's Maven proxy setting (`~/.m2/settings.xml`): a seat step of 6.6, no code.

## Acceptance

- AC-1: `node --test test/seat/egress.test.ts test/seat/egress-proxy.test.ts` → exit 0.
- AC-2: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-163.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-163.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): the comment of `EGRESS_HOSTS` and the docs name the same hosts in the same order, and neither says
  Claude Code's own names come only from the measurement.

## Migration

None in the repository: no file on disk changes its form. On the seat, the list reaches the proxy with the install of
step 6.6, which renders the units and starts the proxy from the deployed release.

## Risk

- A wider list: `claude.ai` and `platform.claude.com` serve more than the sign-in, and the agents' account can reach
  them over HTTPS. Both belong to the same provider whose API the account already reaches, and the subscription's
  login is the account's own; the address policy of the proxy still applies.
- The documentation may name a host that Claude Code under the bridge never calls on the seat; step 6.6's journal shows
  which names were used, and an unused one stays only as long as the measurement does not say otherwise.

## Rollback

`git revert` of the R-163 commit; on the seat, the install again and
`systemctl restart limen-egress-rules.service limen-egress.service`.

## Decisions

- Decision 1 (2026-12-05, Adrian, D-223 (1)): the two hosts come from Claude Code's documented network requirements,
  not from a measurement, since the token refresh follows the token's expiry, which no short measurement window
  reaches; the measurement of step 6.6 confirms the rest.
- Decision 2 (2026-12-05, the main session on the implementer's `BLOCKED`, settled by D-222 (3), as R-150's Decision 1,
  R-153's Decision 7 and R-159's Decision 15 (a)): the new list lines move two literals that `seat-check.mjs` cites by
  line (`api.github.com` from line 44 to 49, `/usr/sbin/nft` from 126 to 131), and F10 of `test-seat-check.mjs` fails on
  the first; the ticket fixes both citations in its own commit (Change 5) and nothing else of that file. Fact 6 was
  wrong: `seat-check.mjs` names two hosts, `LISTED_HOST` (`api.github.com`) and `OFF_LIST_HOST`; neither changes.
- Decision 3 (2026-12-05, Adrian: "zgodnie z rekomendacjami", Q-158 (a), D-224 (5)): `compare --git` voided the
  implementer's resumed run because the main session wrote Decision 2 and Change 5 into this file while the implementer
  stood at `BLOCKED` and took no new snapshot before resuming it, against D-035's rule; the file's diff holds only those
  two entries, and HEAD, the refs, the index and git's config and hooks were unchanged. The run is accepted as D-035
  accepted R-007's: a new `snapshot --git`, `compare --git` exit 0, then the gate, the review and the commit.
