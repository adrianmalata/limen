<!-- PL: Recenzja R-199 (parser wyniku syntezy i sprawdzanie cytatów w pobranym źródle). Runda 1 (10.12, w dzień):
PASS, AC-1–AC-7 spełnione, pięć uwag bez blokujących; cztery poprawia świeży implementer (szersza reguła „prawie
formy”, ścieżka pliku repozytorium bez `%`, `\` i segmentów kropkowych, URL z domkniętym nawiasem, rozdzielenie testu
dwóch mechanizmów), jedna przyjęta jako notatka dla R-077 i R-202. Runda 2: PASS, cztery uwagi; trzy poprawia druga
(ostatnia) runda poprawek (normalna postać źródła dla pobrania, test z niewidoczną spacją, nazwy funkcji), jedna
przyjęta. Runda 3: PASS; uwaga o danych logowania w URL trafia do notatki R-201 (D-092). Stan: recenzja
zamknięta w rundzie 3. -->

# Review of R-199

## Round 1 (2026-12-10, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits"; the gate → exit 0 (3768/3768, tools
  836/836); `fails-before.mjs` → exit 0 (3 test files, 3 fail at HEAD), put into `outcome.md` → Fails before;
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-7 met; five notes, none blocking; T-29
  and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the near-form rule tests only `: resolved:` / `: open:`, so `x:open: a / b`, `x: resolved : a` and `x:\tresolved: a` pass as free text and count zero open divergences | to fix: `ticket.md` → Decisions 10 (Change 2 names "a missing blank" as a near form) |
| 2 | note · proven: a repository file's path passes with `%2e%2e`, a backslash or a `.` segment | to fix: `ticket.md` → Decisions 11 (the module owns what a repository path may be, T-25; R-201 fetches by it) |
| 3 | note · observed: a reason holds model text, a divergence's ID or a citation's source, with no length limit | accepted: Change 2 and Change 3 ask the reason to name them; the wakes that carry a reason are R-077's and R-202's, so a note in `## Tickets` asks each to cap or leave out these values (A-008, T-10) |
| 4 | note · observed: a URL that ends in a balanced `)` loses it, so a citation of that page is `guessed` | to fix: `ticket.md` → Decisions 12 (it fails safe, but a named Wikipedia-style page would never prove) |
| 5 | note · observed: one test asserts both a query's coverage and the ignored fragment | to fix: `ticket.md` → Decisions 13 (T-29: one mechanism per test) |

## Round 2 (2026-12-10, by day)

- Before: a fresh `rebuild-implementer` made Decisions 10–13 (D-220 (4)) → `DONE`, each fix with a test that failed on
  round 1's code; `compare --git` → "within its limits"; the gate → exit 0 (3773/3773, tools 836/836); no new
  `fails-before.mjs`, since at `HEAD` the modules do not exist and every test fails at its import; `review-guard.mjs`
  `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-7 met; Decisions 10–13 made; four notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `fetched` gets the cited string as written, so a source with `..` segments under a named URL is proven and looked up by its unnormalised text | to fix: `ticket.md` → Decisions 14 (the module that decides what counts also decides what is fetched, T-25; R-201 never builds a key itself) |
| 2 | note · proven: a test holds an invisible no-break space in a literal, and one of its cases checks another mechanism | to fix: `ticket.md` → Decisions 15 (T-29 (3)) |
| 3 | note · observed: the new local names `lineRead` and `closes` exist in other files too | to fix: `ticket.md` → Decisions 16 (T-25's planned scan of names defined twice) |
| 4 | note · observed: a URL under a named URL whose path holds `@<hex>:` reads as a repository file and is `guessed` | accepted: it fails safe (`outcome.md` → Deviations 3); a named page with such a path is rare |

## Round 3 (2026-12-10, by day)

- Before: a fresh `rebuild-implementer` made Decisions 14–16 (D-220 (4)) → `DONE`, Decision 14 with tests that failed
  on round 2's code; `compare --git` → "within its limits"; the main session wrote the escape of Decision 15 in
  `ticket.md`, where the tool input had put the character itself; the gate → exit 0 (3778/3778, tools 836/836);
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-7 met; Decisions 14–16 made; one note, not blocking, and one confirmation; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: a cited URL with user info under a named URL is covered, and its normal form keeps the user info, which the fetch would send to the named host | accepted (D-092, both fix rounds spent): `## Tickets` → R-201's note asks R-201, which changes this module for its fetch, to refuse such a URL in `sourceCoverage` with a test; `outcome.md` → Open points |
| 2 | note · observed: Decisions 14–16 are made, with the tests named | — (a confirmation) |

The review is closed in round 3.
