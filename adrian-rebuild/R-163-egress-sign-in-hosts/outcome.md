<!-- PL: Wynik R-163: `EGRESS_HOSTS` w `seat/egress.ts` dostaje `platform.claude.com` i `claude.ai` po
`api.anthropic.com`, z komentarzem z D-223; komentarze modułu i listy mówią o kroku 6.6 zamiast 5.16, a
`docs/seat/README.md` → Egress wymienia oba hosty w kolejności listy. Test listy pada na HEAD (fails-before: 1 z 20)
i przechodzi po zmianie. Decyzja 2: `seat-check.mjs` cytuje teraz nowe linie `api.github.com` (49) i `/usr/sbin/nft`
(131), więc test F10 narzędzi przechodzi. Stan: zamknięty 5.12; bramka sesji głównej 2937/2937 i 745/745, recenzja PASS w rundzie 1, przebieg przyjęty po Q-158. -->

# R-163 outcome

## What was done

1. **Test first** (Change 1): in `test/seat/egress.test.ts` the list test expects nine names, `platform.claude.com`
   and `claude.ai` after `api.anthropic.com`, and its title says the starting list holds B2c's categories and Claude
   Code's sign-in hosts; a comment above it names D-223 as the reason.
2. **The list** (Change 2): `EGRESS_HOSTS` (`seat/egress.ts`) gains `platform.claude.com` and `claude.ai` after
   `api.anthropic.com`, under one comment line: "A claude.ai login (D-223, Claude Code's network requirements): its
   OAuth token exchange and refresh; its sign-in." The comment above the list says that the starting list holds B2c's
   categories, the one Anthropic host Limen's code names and Claude Code's documented sign-in hosts (D-223), and that
   every other name comes from the measurement of the install (step 6.6 of the plan's `## Deployment`, D-223) and is
   added by a commit (R-056 Decision 1).
3. **The docs** (Change 3): `docs/seat/README.md` → Egress, first paragraph: the list of hosts reads `api.anthropic.com`;
   `platform.claude.com` and `claude.ai`, "the sign-in hosts of a claude.ai login that Claude Code's network
   requirements name"; then GitHub, npm and Maven as before. Step 4 of the install order is unchanged.
4. **Two citations** (Change 5, Decision 2): in `adrian-rebuild/tools/seat-check.mjs` the comment above `LISTED_HOST`
   cites `seat/egress.ts:49` (was `:44`) and the comment above `ROOT_NFT` cites `seat/egress.ts:131` (was `:126`), the
   lines on which `"api.github.com"` and `/usr/sbin/nft` now stand, checked with `grep -n` after the change. Nothing
   else in that file changed; its Polish summary names no line, so it stays.
5. Nothing else changed: the proxy, the rules, the units and `install` are as at HEAD (Change 4).

## Proof

All from the repository root, on 2026-12-05.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/seat/egress.test.ts test/seat/egress-proxy.test.ts` (AC-1) | 0 | 34 pass, 0 fail |
| `node --test adrian-rebuild/tools/test-seat-check.mjs` (AC-2) | 0 | 300 pass, 0 fail |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-163.fails` (AC-3) | 0 | 20 tests, 19 pass, 1 fail at HEAD |
| `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-163.gate` (AC-4) | 0 | product 2937 of 2937 pass; tools 745 of 745 pass |
| `npx biome check --error-on-warnings .` (AC-5) | 0 | 430 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |
| `node adrian-rebuild/tools/check.mjs` (AC-5) | 0 | 0 errors |

Before Decision 2, the first gate run exited 1: the product's tests passed 2937 of 2937, and the tools' tests 744 of
745, with one failure:

```
test at adrian-rebuild/tools/test-seat-check.mjs:3030:1
✖ F10: a literal the module copies from another file stands on the line its comment cites there (7.314517ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

  + [
  +   'LISTED_HOST cites seat/egress.ts:44'
  + ]
  - []
```

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-163.fails` → exit 0:
"test/seat/egress.test.ts fail at HEAD (exit 1)"; tests 20, pass 19, fail 1. The one failure is the list test, for the
expected reason, the two names missing:

```
✖ the starting list holds B2c's categories and Claude Code's sign-in hosts: Anthropic's API, Claude's sign-in hosts, GitHub's web, API and archive hosts, npm and Maven Central
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected

    {
      hosts: [
        'api.anthropic.com',
  -     'platform.claude.com',
  -     'claude.ai',
        'github.com',
```

Before the change, `node --test test/seat/egress.test.ts` in the working tree gave the same failure (20 tests, 19 pass,
1 fail). Change 5 adds no test: F10 is the existing test that the citations pass again.

## Deviations

1. **The module's head comment.** Change 2 names the comment above the list; the head comment of `seat/egress.ts`
   (lines 5–6 at HEAD) also said "The list starts from B2c's categories and grows only by step 5.16's measurement", which
   this change makes false (AC-6: no text says Claude Code's names come only from the measurement). It now says the list
   starts from B2c's categories and Claude Code's documented sign-in hosts and grows by the install's measurement (step
   6.6, D-223), each name by a commit. It adds one of the five lines that move the literals of Decision 2. The main
   session kept it on 2026-12-05.

## Unmeasured

- `unmeasured`, no M-NN (`plan.md` → `## Measurement` has no metric of egress): that Claude Code under the bridge
  reaches `platform.claude.com` and `claude.ai` through the proxy and that the Max login survives a token refresh with
  the proxy in place. Seat step 6.6 of `## Deployment` shows it: the proxy's journal (`allowed` and `refused` lines)
  after one job and one coordinator turn, and block `egress`.

## Open points

1. Outside the scope by the main session's answer of 2026-12-05: text that still names step 5.16, which D-223 moved
   to 6.6: `docs/seat/README.md:126` ("Install in this order (seat step 5.16 …)"), `seat/egress.ts:332` (the refusal
   text "as root, create the account (step 5.16 of the seat), then …"), `seat/egress-proxy.ts:6`,
   `test/config.test.ts:554`, and the block `egress` checks of `seat-check.mjs`, which report under step "5.16".
