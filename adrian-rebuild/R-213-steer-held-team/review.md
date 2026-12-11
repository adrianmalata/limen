<!-- PL: Recenzja R-213 (hook sterowania podaje wpis skrzynki wstrzymanego joba zespołu do Pi jako steer). Runda 1
(11.12, noc): PASS, kryteria AC-1–AC-4 spełnione, dwie uwagi bez blokady, obie bez zmian z powodem: błędny wynik
`finish` nie dociera do hooka w Pi 1.5.1 poza złamaniem kontraktu silnika, a limity czasu nowej historii na fałszywym
silniku idą za istniejącym wzorcem. Stan: zamknięta w rundzie 1. -->

# Review of R-213

## Round 1 (2026-12-11, night)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". The gate → exit 0 (4073/4073, tools
  869/869); `fails-before.mjs` → exit 0: 3 of 46 tests of the 2 changed files fail at HEAD. Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-4 met; two notes, none blocking; T-29, T-30 and T-01 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `finished` is set by any `finish` tool result, an error result included, for the whole session, while the ticket's rule is per turn; a team job whose `finish` came back as an error and that carries on gets no held end, so a steer during its hold waits as at HEAD (`hook/steering.ts:193-195`; `hook/finish.ts:40`) | no change: in Pi 1.5.1 a call whose arguments fail validation, that no tool matches, that `beforeToolCall` blocks or that is aborted gets an `immediate` result, which skips `afterToolCall` (`adrian-rebuild/input/vendor/pi-agent-core/package/dist/agent-loop.js:392-398`, `:487-546`), and only `afterToolCall` emits the extension's `tool_result` (`core/agent-session.js:378`, `:403-407`); so an error result of `finish` reaches the hook only when its `execute` throws, which `hook/finish.ts` does only on a `BAD_DATA` of `piToolInput` or `piContext` (it catches the write's error), an engine contract break; then nothing is lost against HEAD; `outcome.md` → Deviations 2 names the case |
| 2 | note · observed: the fake-engine story waits for real, up to 30 s for the run's end and 10 s for the steered turn; at HEAD it fails after about 10 s (`test/hook/group-peer.test.ts`) | no change: it follows the file's `within` pattern and passed the gate's scans; it passes in about 0.5 s after the change |
