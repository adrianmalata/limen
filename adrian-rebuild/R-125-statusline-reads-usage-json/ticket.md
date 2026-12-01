<!-- PL: Ticket R-125 (z podziału R-059 decyzją D-174, kształt z D-178 (5), (6)): polski status line staje się hookiem
koordynatora w `hookSet`, ładowanym przez skrypt startowy R-050, czyta `usage.json` z R-059 zamiast pytać endpoint
zużycia, nie ma części „Koszt”, a drugi wiersz pokazuje statusy rozszerzeń, gdy jakiś jest ustawiony; bez importu
pakietów Pi. Napisany 1.12 w dzień (`limen-rebuild-60`) z faktów `docs/seat/statusline.ts`, R-059 i R-050; odczytania
sesji w `## Decisions`. Stan: `ready` (D-178), za R-050. -->
# R-125 The status line reads `usage.json` and loads only in coordinators

## Problem

Adrian's Polish status line is a seat extension outside the checks, loaded from the account's extensions folder into
every Pi session; it reads the Claude login and polls the usage endpoint itself, sharing a cache in the account's Pi
folder, and imports three Pi packages, although R-059's timer now writes the reading to `usage.json` and Limen loads no
Pi package (A-047, D-174, D-178).

Sources (each quoted as decided):
- A-047 Decision: "`statusline.ts` (my Polish status line) moves there with a test on a recorded usage-endpoint
  response. One shared poller of the usage endpoint serves the status line and A-016 (4) … The status line loads only
  in coordinators."
- D-174: R-125 "The status line reads `usage.json` and loads only in coordinators" (A-047, A-067; deps R-059; steps 5.5
  and 5.18's status-line half); Limen loads no Pi package.
- D-178 (2): "R-125 depends on R-050 and adds its hook to `hookSet`"; (5): "the status line drops 'Koszt'"; (6): "the
  status line keeps today's line first and adds a second line with the extension statuses when any is set".
- T-32 (1): the Pi API is declared only in the adapter (`src/runtime/pi-api.ts`).

Facts at `65a0719`:
- `docs/seat/statusline.ts` (254 lines) imports `calculateCost` and `getModels` from `@earendil-works/pi-ai`,
  `ExtensionAPI` from `@earendil-works/pi-coding-agent` and `truncateToWidth` from `@earendil-works/pi-tui`
  (`:13-16`); it reads `~/.claude/.credentials.json` and polls `https://api.anthropic.com/api/oauth/usage` every
  60 s, sharing `~/.pi/agent/statusline-limits.json` under a lock (`:18-31`, `:157-170`); at `session_start` it sets
  a footer (`:181-200`) built from `ctx.model`, `ctx.thinkingLevel`, the session branch's times, `ctx.getContextUsage()`
  and the cost (`:212-249`), as one line "Opus 5.5 (xhigh), Czas: …, Koszt: $…, Sesja: …%, 5h (…): …%, 7d: …%" (`:3`).
- `src/project/provider-usage.ts` is the one module of `usage.json` (path, format, writer, reader and its age check);
  `seat/usage-poll.ts:6`, `src/project/provider-usage.ts:4` and `src/platform/systemd-units.ts:111` say the status line
  keeps its own poll until R-125.
- Pi 1.5.1's `setFooter(factory: (tui, theme, footerData) => …)` (`pi-coding-agent@1.5.1/dist/core/extensions/types.d.ts:122`),
  whose `footerData.getExtensionStatuses()` returns the statuses Pi's default footer shows
  (`dist/core/footer-data-provider.d.ts:38`, `:63`).
- `hookSet` lists the coordinator's hooks `wake`, `communication`, `group-peer` (`src/runtime/hook-set.ts:20-25`);
  R-050's start tool passes every coordinator hook by absolute path; `docs/seat/README.md` describes the seat
  extensions linked into `~/.pi/agent/extensions/`.

## Change

1. `hook/statusline.ts` (new) takes the status line's place: a coordinator hook, added to `hookSet`'s coordinator list,
   so only R-050's coordinators load it; `docs/seat/statusline.ts` is removed.
2. The limits come from `usage.json` through `src/project/provider-usage.ts`'s reader: no credentials read, no request,
   no shared cache or lock; a missing, unreadable or stale reading shows its parts as `?` (Decision 1).
3. The first line is today's without "Koszt" (model and level, Czas, Sesja, 5h with its reset time, 7d), in Polish; a
   second line holds the extension statuses from `footerData.getExtensionStatuses()` when any is set (D-178 (6)).
4. No Pi package is imported: `setFooter`, the footer data and the parts of `ctx` the line reads are declared in
   `src/runtime/pi-api.ts` and covered by its type contract; the cut to the terminal's width is Limen's own.
5. Texts: `seat/usage-poll.ts`, `src/project/provider-usage.ts` and `src/platform/systemd-units.ts` stop naming a second
   poll; `docs/seat/README.md` names the hook, and step 5.5 removes the old link and the shared cache.
6. Tests: `test/hook/statusline.test.ts` (new): golden lines from a recorded `usage.json` and a fake `ctx` (both lines,
   no second line without statuses, `?` for a missing or stale reading, the width cut); `test/runtime/hook-set.test.ts`
   (the coordinator's list); `test/runtime/pi-contract.test.ts` (the new declarations); `test/structure.test.ts` (no Pi
   package import).

## Out of scope

- The usage poller and its timer (R-059, done); each run's API-equivalent cost (R-129); the handoff extension (R-052).

## Acceptance

- AC-1: `node --test test/hook/statusline.test.ts` → exit 0.
- AC-2: `node --test test/runtime/hook-set.test.ts test/runtime/pi-contract.test.ts test/structure.test.ts` → exit 0.
- AC-3: `node --test test/project/provider-usage.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-125.fails` → exit 0, its run in
  `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-125.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7: `git grep -n 'R-125\|statusline-limits\|@earendil-works/pi-tui' -- src seat hook docs` → exit 1.
- AC-8 (judgment): the line reads only `usage.json` for the limits, loads only in a coordinator started by the start
  tool, and keeps Adrian's Polish wording apart from the removed cost.

## Migration

On the seat, step 5.5 removes the link `~/.pi/agent/extensions/statusline.ts` and the shared
`~/.pi/agent/statusline-limits.json`; a coordinator started through R-050's tool loads the hook, and step 5.18 shows
the line moving with `usage.json`. No Limen file changes format.

## Risk

- Between two polls the reading is up to 2 minutes old, where the old line read it every 60 s; the line shows the
  reading's time through the reset, as before.

## Rollback

`git revert $(git log --format=%H --grep='^R-125:' adrian-rebuild --)`; on the seat the old link can be restored from
the checkout of the previous tag.

## Decisions

Settled when the ticket was written (2026-12-01, by day, `limen-rebuild-60`; the main session's readings, none of them
taste):
1. A reading older than the reader's age check in `src/project/provider-usage.ts` counts as stale, the same rule the
   quota resume uses, so the line and A-016 (4) never disagree about whether a reading holds.
2. The hook is a coordinator hook only, gating nothing itself: A-047's "loads only in coordinators" is met by
   `hookSet`'s coordinator list and R-050's start, the one path that loads coordinator hooks.
