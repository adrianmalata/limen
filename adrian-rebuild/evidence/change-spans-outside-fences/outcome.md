<!-- PL: Wynik zmiany narzędzi D-264 (12.12): skan spanów `## Change` w ticket-rules.mjs i odczyt ścieżek strażnika
review-guard.mjs pomijają bloki kodu (`withoutFences`), więc zapis `git rm` ze spacjami za cytowanym tekstem jest
wykrywany, a ścieżki z cytowanych tekstów nie poszerzają tego, co implementer może usunąć. Trzy testy padały przed
zmianą; recenzja PASS w rundach 1 i 2; jeden otwarty punkt (niezamknięty blok kodu). -->

# Outcome of the tools change of D-264

## What was done

- `adrian-rebuild/tools/review-guard.mjs`: `withoutFences(text)`, exported, the text without its fenced blocks (a
  backtick fence opens only on a line with no other backtick; tilde fences; the closing mark at least as long);
  `changePaths` reads `## Change` through it.
- `adrian-rebuild/tools/ticket-rules.mjs`: `changeFormErrors` (D-099 (2)) reads `## Change` through it.
- Tests: `test-ticket-rules.mjs` "D-264: a git rm span after a fenced text of ## Change is found";
  `test-review-guard.mjs` "D-264: a path that only a fenced text of ## Change holds is no path ## Change names" and
  "D-264: a line that starts with an inline span of three backticks opens no fence". `PL:` summaries of the four files.

## Proof

| Command | Exit | Result |
|---|---|---|
| `node --test adrian-rebuild/tools/test-ticket-rules.mjs` (AC-1) | 0 | 44/44 |
| `node --test adrian-rebuild/tools/test-review-guard.mjs` (AC-2) | 0 | 27/27 |
| `node adrian-rebuild/tools/check.mjs` (AC-3) | 0 | 0 errors, R-077 `ready` |
| `npx biome check --error-on-warnings adrian-rebuild` (AC-4) | 0 | no fixes |

## Fails before

The main session ran each new test before its change: `test-ticket-rules.mjs` → 43 pass, 1 fail (the D-264 test:
`actual: 0, expected: 1`, no span found); `test-review-guard.mjs` → 25 pass, 1 fail (the `changePaths` test: the
fenced `docs/z.md` read), then, before round 1's fix, 26 pass, 1 fail (the inline-span test). At HEAD as a whole
`test-review-guard.mjs` fails at its import of `withoutFences`; review round 2 ran it with a stub export and saw only
the `changePaths` test fail (note 1).

## Deviations

None from `ticket.md` as amended in round 2 (the opening rule and the third test of round 1).

## Open points

1. Review round 2, note 2: a fence that never closes makes `withoutFences` drop the rest of `## Change`, so a later
   one-span `git rm` goes unchecked; CommonMark ends such a fence with its list item. An unclosed fence is a malformed
   ticket, which no `ready` or `active` ticket has (AC-3), and the guard's own reading fails closed on it. No ticket
   rewrites these tools; a later change of `tools/` that meets such a ticket takes it (D-092).

## Measurement

`measured`: the tools' own tests; no model behaviour.
