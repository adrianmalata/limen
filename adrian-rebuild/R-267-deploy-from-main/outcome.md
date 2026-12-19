<!-- PL: Wynik R-267 (19.12, przy e2525a22): seat/deploy.ts pobiera i sprawdza gałąź main zamiast adrian-rebuild,
a odmowa NOT_ON_BRANCH prosi o commit main i pełny SHA wydania, zachowując powód z --is-ancestor. Fikstura testu ma
origin z gałęzią main i drugą gałęzią adrian-rebuild z commitem spoza main; przepisany test NOT_ON_BRANCH padał na
skrypcie z commita startowego (wdrożył commit adrian-rebuild, exit 0 z tagiem). docs/seat/agent-setup.md:279 mówi
origin/main. Stan: bramka zielona, fails-before exit 0, recenzja PASS w rundzie 1. -->

# R-267 outcome

## What was done

1. **Change 1**, `seat/deploy.ts`: `BRANCH` is `"main"`, so `fetchBranch` runs `git fetch origin main` and
   `requireOnBranch` runs `git merge-base --is-ancestor <sha> origin/main` (`UPSTREAM` is built from `BRANCH`, as
   before). The refusal now reads `refused: <sha> is not a commit of origin/main; <why>; deploy a commit of main: the
   full SHA of the release to deploy`, where `<why>` is still the reason `--is-ancestor` gives ("it is not an ancestor
   of the branch" for exit 1, `git: <stderr>` otherwise). The header comment says "one commit of `main` (D-282 (3))".
2. **Change 2**, `test/seat/deploy.test.ts`: the fixture's work repository starts on `main`; the branch
   `adrian-rebuild` is cut from `older` and holds one commit, `rebuild` (file `rebuild.txt`), that `main` does not
   hold; origin is a bare clone of it, the checkout clones `--branch main`, and `newer` is pushed to origin's `main`.
   `fetched` reads `origin/main`. The test "NOT_ON_BRANCH: a commit that only origin's adrian-rebuild holds is refused,
   naming origin/main, and HEAD and the tags stay" deploys `rebuild` and asserts exit 1 with HEAD at `older` and no
   tag, the final line `{class: "refused", code: "NOT_ON_BRANCH", next: null}`, and the whole refusal line above. The
   test of a commit the checkout lacks asserts `origin/main` in its refusal. Every other test deploys `newer` or
   `older`, both commits of `main`; the two D-107 tests put their conflicting tag on `rebuild`, as they put it on
   `side` before.
3. **Change 3**, `docs/seat/agent-setup.md:279`: "checks that the commit is on `origin/main`".
4. **Change 4** (`plan.md` → `## Deployment` step 9.4) was written by the main session; this run did not touch
   `plan.md`.

## Proof

From the repository root (D-161 (a): the full gate and `fails-before.mjs` are the main session's):

- AC-1 `node --test test/seat/deploy.test.ts` → exit 0; tests 51, pass 51, fail 0.
- AC-2 `git grep -n -F 'const BRANCH = "main";' -- seat/deploy.ts` → exit 0 (`seat/deploy.ts:30`).
- AC-3 `git grep -n -F 'origin/adrian-rebuild' -- docs seat test/seat` → exit 1, no match.
- AC-4 `npx tsc --noEmit` → exit 0.
- AC-5 `npx biome check --error-on-warnings seat test/seat` → exit 0 ("Checked 37 files").
- The other tests that read the touched files (the comment, identifier, name and test-name scans, the doc links and
  generated sections, and the tests that name `agent-setup.md` or `seat/deploy.ts`):
  `node --test --test-concurrency=4 --test-timeout=180000 test/structure.test.ts test/doc-links.test.ts
  test/doc-sections.test.ts test/seat/github-setup.test.ts test/integrations/github-doctor.test.ts
  test/seat/units.test.ts` → exit 0; tests 229, pass 229, fail 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0 ("Checked 46 files").
- The main session's gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-267.gate` → exit 0,
  tests 4635, pass 4635; the tools' tests 873, pass 873.
- Review: PASS in round 1, two notes, none blocking (`review.md`).

## The test that failed before the change

`node --test --test-name-pattern=NOT_ON_BRANCH test/seat/deploy.test.ts`, with the rewritten test file and
`seat/deploy.ts` as at the start commit `e2525a22` (`git diff --quiet HEAD -- seat/deploy.ts` → no difference):

```text
✖ NOT_ON_BRANCH: a commit that only origin's adrian-rebuild holds is refused, naming origin/main, and HEAD and the tags stay (145.819229ms)
ℹ tests 1
ℹ suites 0
ℹ pass 0
ℹ fail 1
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 530.990451

✖ failing tests:

test at test/seat/deploy.test.ts:269:1
✖ NOT_ON_BRANCH: a commit that only origin's adrian-rebuild holds is refused, naming origin/main, and HEAD and the tags stay (145.819229ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
  
    [
  +   0,
  +   '26a1d5ac07c33b9c5546ca0ce9bfd5b9b168262b',
  +   'deployed-2026-11-19-063000'
  -   1,
  -   'fe4449a24fbfbd86d4a71d02db07679ebf23aa13',
  -   ''
    ]
  
      at TestContext.<anonymous> (file:///home/adrianmalata/limen/test/seat/deploy.test.ts:272:9)
    generatedMessage: true,
    code: 'ERR_ASSERTION',
    actual: [ 0, '26a1d5ac07c33b9c5546ca0ce9bfd5b9b168262b', 'deployed-2026-11-19-063000' ],
    expected: [ 1, 'fe4449a24fbfbd86d4a71d02db07679ebf23aa13', '' ],
    operator: 'deepStrictEqual',
    diff: 'simple'
  }
```

It fails for the expected reason: the start commit's script fetches `adrian-rebuild`, finds the commit there and
deploys it (exit 0, HEAD at the commit, the tag `deployed-2026-11-19-063000` on it) instead of refusing it. After the
change the same command passes (tests 1, pass 1), as part of AC-1.

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-267.fails` → exit 0 at `e2525a22` with this ticket's tests: tests 51, pass 25, fail 26,
all in `test/seat/deploy.test.ts`. The NOT_ON_BRANCH test fails, since the start commit's script deploys the commit that
only `adrian-rebuild` holds; so do the 25 tests that deploy a commit of `main` and read `origin/main` (`fetched`), since
that script fetches only `adrian-rebuild`, among them "a newer commit of the branch is fetched, checked out detached and
tagged once" and "a commit the checkout does not have is refused, naming the branch". The other 25 pass at the start commit.

## Deviations from the ticket

1. The fixture's field `side` is renamed `rebuild` (its file `side.txt` → `rebuild.txt`), so its name says the branch
   it stands on (T-18); the two D-107 tests that use it for a conflicting tag test what they tested before.
2. The NOT_ON_BRANCH test asserts the whole refusal line, not only `origin/main` in it, so the ask for a commit of
   `main` with the full SHA of the release and the kept `--is-ancestor` reason are tested too. Its check of the exit
   code, HEAD and the tags comes before the read of the final line, as in the JOBS_RUNNING test: in a first run the
   one `deepEqual` read the final line first, and at the start commit the failure was a parse error of the success
   output's last line, which did not say that the commit was deployed.
3. The header comment carries the pointer D-282 (3) (T-30 (1)); the test fixture's comment says why the second branch
   is `adrian-rebuild`, with the same pointer.

## Unmeasured

None needs a `## Measurement` ID: no M-NN measures the deployment. The seat proof is `plan.md` → `## Deployment` step
9.4 (a deployment of a commit of `main` that runs its fetch and checks it out); until then R-267 is checked only by
`test/seat/deploy.test.ts`.

## Open points

- `seat/deploy.ts:288`: the usage error BAD_ARGUMENT still asks for "the full SHA from the stage's gate summary", and
  the success line at `seat/deploy.ts:125` still points at `adrian-rebuild/plan.md, ## Deployment, step 0.3`. Both
  name the rebuild's stages and plan; Change 1 names only the refusal, so this run left them as they are. Whether they
  change, and in which ticket, is the main session's call. Review note 1 says the same; the main session keeps it
  here (D-092): no ticket of stage 9 rewrites `seat/deploy.ts`, and the plan step the success line names stays in the
  tree on `main`.
