<!-- PL: Wynik R-276: `limen init` proponuje Opusa 5.6 z tymi samymi poziomami rozumowania i limitami czasu, a przykłady w
dokumentacji nazywają ten sam model. Zrobiła to sesja główna, test zmieniono najpierw. Praca na Opusie 5.6 na żywo
potwierdził próbny ticket kroku 10.3 (22.12); M-05 czeka na 9.1. Stan: zrobione. -->

# R-276 outcome

## What was done

1. `src/project/setup.ts`: `PROPOSED_MODEL` is `pi-claude` with `claude-opus-5-6`; no level and no time limit changed.
2. The examples of `docs/setup.md`, `docs/groups.md`, `docs/commands.md`, `docs/seat/README.md` and `docs/seat/agent-setup.md`
   name it.
3. `test/cli/init.test.ts` expects it.

## Proof

- AC-1 `node --test test/cli/init.test.ts test/project/routes.test.ts test/doc-sections.test.ts` → exit 0 (79 of 79)
- AC-2 `git grep -n -F 'claude-opus-5-5' -- src docs templates` → exit 1, no match
- AC-3 `npx tsc --noEmit` → exit 0
- Pi 1.11.0's catalogue (`pi-ai/package/dist/providers/data/anthropic.json`): the entries of `claude-opus-5-5` and
  `claude-opus-5-6` differ in their id and name alone, so levels, window and prices are the same.

## The test that failed before the change

With `test/cli/init.test.ts` changed and the code not, three tests failed: the two that compare the written `routes.json` and
its printed line, and the one that reads the three routes back.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-276.fails` → exit 0:
the new and changed test files over HEAD's code fail in

```text
✖ limen init in a new repository writes limits.json and routes.json with its proposals and prints each value after the styleguide's line
✖ limen init keeps a limits.json that is there and creates the routes.json that is not
✖ the limits and routes files limen init writes, read from a published copy, give maxJobs 1, no module on, the three routes and no ignored entry
```

The gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-276.gate` → exit 0: tests 4672, pass
4672; tool tests 876, pass 876.

## Deviations from the ticket

Done by the main session instead of the implementer: three lines of code and test.

## Unmeasured

Measured on the seat, 2026-12-22 (steps 10.1, 10.3): the four projects' routes name `claude-opus-5-6`, and the trial
ticket F014 went through worker, review and land on it. M-05 stays for 9.1. At the commit:

- `unmeasured`: work on Opus 5.6 with Limen's prompts, tuned on 5.5 (z. 18): the trial route of step 10.3; then M-05 at 9.1.

## Open points

1. The comment at `hook/statusline.ts:195` keeps "Opus 5.5 (xhigh)" as its example (from the review).
