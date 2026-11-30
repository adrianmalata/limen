<!-- PL: Wynik R-116 (30.11, przy `f246b78`; recenzja PASS w rundach 1 i 2, poprawki F1–F2 po rundzie 1): kontrakt
mostu kończy się na `LimenError` z czytników albo widoku kodem wyjścia jego klasy i linią `bridge contract: <kod>:
<komunikat>` (obraz w pierwszym wywołaniu daje 4 z `BRIDGE_UNMAPPED` i własnym `next` o znalezisku D-119, nie 5), a
nagłówek i komentarz funkcji nazywają porównywany rekord. Kształt wiadomości Pi deklaruje tylko adapter (`PiMessage`,
`PiMessagePart` z nowymi polami, sprawdzanymi też przez strażnika i jego test), widok mostu go importuje, a kontrakt
typów sprawdza części wiadomości (`partFields`). Bramka sesji głównej po poprawkach 1630/1630, a `## Fails before`
pochodzi z jej przebiegu `fails-before.mjs`; otwarty zostaje Open point 2. -->

# R-116 outcome

## Done

1. `seat/bridge-contract.ts` (Change 1):
   - A new class `FileFailure` (`:36`) carries a `LimenError` of one of the two files together with the contract's next
     step for it. `runBridgeContract` (`:51`) turns it into the error's class's exit code (`EXIT_CODES`, T-02) and the
     line `bridge contract: <code>: <message>` (`:60`), followed by `next: …`, through one helper `failed` (`:67`) that
     the `SeatFailure` path uses too. An error that is neither a `SeatFailure` nor a `FileFailure` stays `internal
     error: …`, exit 5.
   - The first unread line of the Pi file (`:108`) and the first unread line of the Claude Code file (`:129`) each throw
     a `FileFailure` with the `next` the contract gave before for that file ("check that <file> is a whole Pi session,
     then run …" and "check that <file> is a whole Claude Code session file, then run …").
   - A `LimenError` thrown by `bridgeView` (`:115-116`, so `BRIDGE_UNMAPPED` exits 4, not 5) throws a `FileFailure` with
     its own `next` (review round 1, F2, `ticket.md` → Decision 4): `record the call the view does not declare as a
     finding (plan.md D-119), then run node seat/bridge-contract.ts <pi> <claude>`, since such a call comes from a whole
     file. The function's comment says why.
   - The header (`:1-12`) and the comment of the function that computes the expected text (`:96-103`) say what is
     compared: the first user record of the view of the Pi session's first call, which is the context message alone
     when that message stands before Pi's `system` entry (D-148, E-23), else the call's prompt (E-14). The function is
     renamed from `viewPrompt` to `viewFirstRecord` (see Deviations 3).
2. `src/runtime/pi-api.ts` and `src/runtime/bridge-view.ts` (Change 2, D-146 (1)):
   - `PiMessagePart` (`:25`) gains the optional `id` and `name`, and `PiMessage` (`:37`) the optional `summary`,
     `toolCallId` and `toolName`, each with a comment that names the Pi message that carries it and its line in the
     Pi 1.5.1 type files (`ToolCall`, `ToolResultMessage`, `CompactionSummaryMessage`, `BranchSummaryMessage`).
   - The adapter's guards check the new fields as optional strings: `otherPart` (`:353`) for a part that is no text
     part, and `message` (`:356-364`). `shape<T>` requires a check for every field of `T`, so this follows from the
     types (see Deviations 2).
   - Review round 1, F1 (`ticket.md` → Decision 3): a new test in `test/runtime/pi-api.test.ts` (`:125`), "piEvent
     returns a message_end whose summary, toolCallId, toolName and part id and name are strings, and refuses each that
     is not, naming the field", goes through `piEvent("message_end", …)`, the guard a hook uses for a message. A
     `toolResult` message with all five fields as strings is returned as it is; each of five copies with one field a
     number is refused with `BAD_DATA` (the file's `refusal` helper asserts class and code), naming `message.summary`,
     `message.toolCallId`, `message.toolName`, `message.content.0.id` and `message.content.0.name`.
   - `src/runtime/bridge-view.ts` imports `PiMessage` and `PiMessagePart` (`:11`) and declares neither `PiCallMessage`
     nor `PiCallPart`; `PiCall` (`:67`) holds `readonly PiMessage[]`, and every function of the view takes the adapter's
     types. `PiCall`'s comment names the roles the view reads and T-32 (1).
   - `test/runtime/bridge-view.test.ts` imports `type PiMessage` from `src/runtime/pi-api.ts`. No other file used the
     two removed types. `src/job/usage.ts`'s `CallMessage` and `CallPart` are unchanged (Out of scope).
3. `test/runtime/pi-contract.ts` (Change 3): `declare const part` (`:58`), every kind of part of the content of Pi's
   `message_end` message (a string content left out), and the one-statement check `partFields` (`:76`), which names
   each field of `PiMessagePart` that no member of `part` declares with a type that checks something, prefixed
   `message.content.`. The comment above the checks names the parts and D-146 (1). `described` (`:122`) now writes the
   identifier the diagnostic marks after the line number (see Deviations 1).
4. `test/runtime/pi-contract.test.ts` (Change 4):
   - The fixture gains a `ToolCall` part (`id`, `name`, `arguments`) in `AssistantMessage`'s content (`:23`), a
     `ToolResultMessage` with `toolCallId` and `toolName` (`:31`), and a `CompactionSummaryMessage` with `summary` added
     to pi-agent-core's `CustomAgentMessages` by module augmentation in the pi-coding-agent fixture (`:49-52`), as
     Pi 1.5.1 declares it (`core/messages.d.ts:52-59`). "the contract passes Pi types that fit the adapter" passes.
   - New test (`:259`): "the contract fails Pi types whose message parts lack name, and names the field" removes `name`
     from the fixture's `ToolCall` and expects a line with `message.content.name checks nothing`.
   - New test (`:300`), R-047 Open point 3: "the contract fails a union payload whose custom member's input is a
     string, on eventsFit" runs `toolCallUnion("string")` and expects a line that names `eventsFit`.
   - "the contract passes the real types of Pi 1.5.1 in the vendor copy" passes (it ran in the gate: 0 skipped).
5. `test/seat/bridge-contract.test.ts` (Change 5). The Pi session is built from shared parts (`PI_HEADER`, `PI_CUE`,
   `PI_REPLY`, `piUser`), and `contract` takes the Pi lines as an optional third argument and returns both paths; a
   helper `failure` gives the first stderr line.
   - R-038 Open point 6: the existing test (`:112`) now asserts the line starts with `bridge contract: BAD_DATA:
     <claude>:2: expected JSON`; a new test (`:121`) gives a Pi file whose fifth line is not JSON and expects exit 4 and
     `bridge contract: BAD_DATA: <pi>:5: expected JSON`; a new test (`:130`) gives a Claude Code `user` record whose
     `message.content` is an object and expects exit 4 and `bridge contract: BAD_DATA: <claude>:1: message.content:
     expected`.
   - R-038 Open point 5 (`:141`): a Pi first call whose user message holds a text block and an image block ends with
     exit 4 and `bridge contract: BRIDGE_UNMAPPED: the bridge view: a prompt run with an image…`; since review round 1
     (F2) the test also asserts the second stderr line, `next: record the call the view does not declare as a finding
     (plan.md D-119), then run node seat/bridge-contract.ts <pi> <claude>`, and its name ends "naming the code and the
     finding to record".
   - R-120 review note 3: `COORDINATOR_SESSION` is a new coordinator session's first turn as step 4.1 met it (fact 6):
     the `limen-context` custom message, Pi's `message` entry of role `system` with content `""`, the prompt, the cue
     and the reply. One test (`:172`) passes the contract with exit 0 and `<n> bytes compared` for the context message's
     length when the Claude Code file holds the context message, `No response requested.` and the prompt; another
     (`:188`) fails it with exit 1 at the byte where the context message ends when the first user record joins the
     context message and the prompt.
6. `test/plant.ts` exports `engineLines` (`:802`; its comment now names the files a test's extension writes too), and
   `test/fake-engine.test.ts` imports it and `engineViews` and declares neither `lines` nor `views` (Change 6); the
   unused `BridgeView` import left with them.

## Proof

All commands run from the repository root on the final tree.

- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-116.gate` (AC-9), after the fixes of
  review round 1: exit 0; `ℹ tests 1630`, `ℹ pass 1630`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 0` (382.1 s). One
  run; it includes `tsc --noEmit` and `biome check --error-on-warnings .` (AC-10). The implementer's run before the
  fixes: exit 0, 1629/1629 (365.5 s).
- `node adrian-rebuild/tools/check.mjs` (AC-10): exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild`: exit 0 (36 files).
- `node --test test/seat/bridge-contract.test.ts` (AC-1): exit 0, tests 10, pass 10.
- `node --test test/runtime/pi-contract.test.ts` (AC-2): exit 0, tests 16, pass 16, skipped 0.
- `node --test test/runtime/bridge-view.test.ts` (AC-3): exit 0, tests 22, pass 22.
- `node --test test/fake-engine.test.ts` (AC-4): exit 0, tests 28, pass 28.
- Also run: `node --test test/runtime/pi-api.test.ts`: exit 0, tests 39, pass 39 (the guards, F1's test included);
  `node --test test/job/usage.test.ts`: exit 0, tests 11, pass 11.
- `git grep -q 'PiCallMessage' -- src test seat` (AC-5): exit 1 (`PiCallPart` likewise: exit 1).
- `git grep -q 'partFields' -- test/runtime/pi-contract.ts` (AC-6): exit 0.
- `git grep -q 'BRIDGE_UNMAPPED' -- test/seat/bridge-contract.test.ts` (AC-7): exit 0.
- AC-8 (`fails-before.mjs`) is the main session's run (see `## Fails before`).
- AC-11 (judgment), for the reviewer: `PiMessage` and `PiMessagePart` are declared only in `src/runtime/pi-api.ts`;
  every contract line that comes from a `LimenError` is `bridge contract: <code>: <message>` with
  `EXIT_CODES[class]`; the touched comments are the contract's header, `viewFirstRecord`'s, `FileFailure`'s,
  `runBridgeContract`'s, `PiCall`'s, the adapter's two types and guards, the contract's checks and `described`.

## Fails before

The main session's run after the fixes of review round 1 (AC-8), `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-116.fails` → exit 0; from the file: `ℹ tests 115`, `ℹ pass 108`, `ℹ fail 6`, the
failing tests: the five of round 1 below (the `BRIDGE_UNMAPPED` test now named "… naming the code and the finding to
record") and F1's "piEvent returns a message_end whose summary, toolCallId, toolName and part id and name are strings,
and refuses each that is not, naming the field". The main session's gate after the fixes: exit 0, `ℹ tests 1630`,
`ℹ pass 1630`, `ℹ fail 0` (380.3 s).

The main session's run of round 1, `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-116.fails` → exit 0, "fails-before: test/fake-engine.test.ts,
test/runtime/bridge-view.test.ts, test/runtime/pi-contract.test.ts, test/seat/bridge-contract.test.ts fail at HEAD (exit
1)"; from the file: `ℹ tests 76`, `ℹ pass 70`, `ℹ fail 5`, the failing tests:

```
✖ BAD_DATA: a Claude Code user record whose content is neither a string nor a list ends the contract with exit 4, naming the field
✖ BAD_DATA: a line of the Claude Code file that is not JSON ends the contract with exit 4, naming the code and the line
✖ BAD_DATA: a line of the Pi session file that is not JSON ends the contract with exit 4, naming the code and the line
✖ BRIDGE_UNMAPPED: a Pi first call whose user message holds an image ends the contract with exit 4, naming the code
✖ the contract fails Pi types whose message parts lack name, and names the field
```

The main session's gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-116.gate` → exit 0,
`ℹ tests 1629`, `ℹ pass 1629`, `ℹ fail 0` (377.9 s).

As the implementer expected: `test/seat/bridge-contract.test.ts` fails 4 of 10 and `test/runtime/pi-contract.test.ts`
fails 1 of 16 (the `name` test). The `eventsFit` test passes at
`HEAD` in that run, because `fails-before.mjs` lays the changed `test/runtime/pi-contract.ts` (with the new
`described`) over `HEAD`, and `HEAD`'s adapter already fails a string `input` through `eventsFit` (R-047 Decision 11).
The two coordinator first-turn tests pass at `HEAD` too: they hold the view that R-120 already gives.
`test/runtime/bridge-view.test.ts` and `test/fake-engine.test.ts` change only their imports and pass at `HEAD`.

The implementer's runs with the tests changed and `src/`, `seat/` and `test/runtime/pi-contract.ts` as at `HEAD`:

```
$ node --test test/seat/bridge-contract.test.ts
exit 1
✖ BAD_DATA: a line of the Claude Code file that is not JSON ends the contract with exit 4, naming the code and the line
  AssertionError [ERR_ASSERTION]: bridge contract: /tmp/limen-bridge-contract-n5tnhI/claude.jsonl:2: expected JSON, got "{ not json"
  actual: [ 4, false ], expected: [ 4, true ]
✖ BAD_DATA: a line of the Pi session file that is not JSON ends the contract with exit 4, naming the code and the line
  AssertionError [ERR_ASSERTION]: bridge contract: /tmp/limen-bridge-contract-gpZBGN/pi.jsonl:5: expected JSON, got "{ not json"
  actual: [ 4, false ], expected: [ 4, true ]
✖ BAD_DATA: a Claude Code user record whose content is neither a string nor a list ends the contract with exit 4, naming the field
  AssertionError [ERR_ASSERTION]: bridge contract: /tmp/limen-bridge-contract-y3uPeR/claude.jsonl:1: message.content: expected a string or an array, got {"text":"Do the task.\n\n<limen-turn-cue…
  actual: [ 4, false ], expected: [ 4, true ]
✖ BRIDGE_UNMAPPED: a Pi first call whose user message holds an image ends the contract with exit 4, naming the code
  AssertionError [ERR_ASSERTION]: internal error: LimenError: the bridge view: a prompt run with an image takes the bridge's block path, which the view does not declare
  actual: [ 5, false ], expected: [ 4, true ]
ℹ tests 10
ℹ pass 6
ℹ fail 4

$ node --test test/runtime/pi-contract.test.ts
exit 1
✖ the contract fails Pi types whose message parts lack name, and names the field
  AssertionError [ERR_ASSERTION]
✖ the contract fails a union payload whose custom member's input is a string, on eventsFit
  AssertionError [ERR_ASSERTION]: contract.mts:56: TS2322: Type '{ readonly session_start: SessionStartEvent; … }' is not assignable to type 'PiEvents'.
    Types of property 'tool_call' are incompatible. … Type 'string' is not assignable to type 'Readonly<Record<string, unknown>>'.
ℹ tests 16
ℹ pass 14
ℹ fail 2
```

Each failed for the reason the ticket names: the three `BAD_DATA` lines lacked the code name; the image call exited 5
as an internal error; the `name` test got no diagnostic (no `partFields` and no `name` in `PiMessagePart`); the
`eventsFit` failure existed but its line named no check.

The implementer's runs for the fixes of review round 1, each test written before its fix:

```
$ node adrian-rebuild/tools/fails-before.mjs test/runtime/pi-api.test.ts
fails-before exit 0
fails-before: test/runtime/pi-api.test.ts fail at HEAD (exit 1)
ℹ tests 39
ℹ pass 38
ℹ fail 1
✖ piEvent returns a message_end whose summary, toolCallId, toolName and part id and name are strings, and refuses each that is not, naming the field
  AssertionError [ERR_ASSERTION]: the guard accepted the value

$ node --test --test-name-pattern="BRIDGE_UNMAPPED" test/seat/bridge-contract.test.ts
exit 1
✖ BRIDGE_UNMAPPED: a Pi first call whose user message holds an image ends the contract with exit 4, naming the code and the finding to record
  actual: [ 4, true, 'next: check that /tmp/limen-bridge-contract-laxkEf/pi.jsonl is a whole Pi session, then run node seat/bridge-contract.ts /tmp/limen-bridge-contract-laxkEf/pi.jsonl /tmp/limen-bridge-contract-laxkEf/claude.jsonl' ]
  expected: [ 4, true, 'next: record the call the view does not declare as a finding (plan.md D-119), then run node seat/bridge-contract.ts /tmp/limen-bridge-contract-laxkEf/pi.jsonl /tmp/limen-bridge-contract-laxkEf/claude.jsonl' ]
ℹ tests 1
ℹ pass 0
ℹ fail 1
```

F1's test failed at `HEAD`'s adapter on its first refusal (`summary: 1` was accepted); F2's test failed on the round-1
tree, where the view's error still took the Pi file's `next`. At `HEAD` itself F2's test fails earlier, on exit 5.

## Deviations from the ticket

1. `described` (`test/runtime/pi-contract.ts:122`) writes the identifier a diagnostic marks after its line number
   (`contract.mts:60: eventsFit: TS2322: …`; a diagnostic that marks no single identifier gets none). Change 4 asks for
   a line that names `eventsFit`, but at `HEAD` the `eventsFit` failure's line names only the types it compares (see
   `## Fails before`), so the test of Change 4 needs the line to name its check. The change is in the file of Change 3;
   the existing tests assert with `includes` and pass unchanged.
2. The adapter's runtime guards check the new optional fields as strings (`otherPart`, `message`). Change 2 names only
   the types, but `shape<T>` compiles only with a check for every field of `T`. So a Pi message whose `summary`,
   `toolCallId` or `toolName`, or a non-text part whose `id` or `name`, is present and not a string is now refused with
   `BAD_DATA`; Pi 1.5.1 types all five as `string`. Review round 1 kept it and added its test (F1, `ticket.md` →
   Decision 3; `test/runtime/pi-api.test.ts:125`).
3. `viewPrompt` is renamed `viewFirstRecord`: its name called the record the call's prompt, which R-120 review note 3
   finds wrong in the comment, and T-18 holds identifiers to one word per thing.
4. The coordinator first-turn case of Change 5 is two tests, one per result (T-29 (3)).
5. Not a deviation since review round 1: the view's `BRIDGE_UNMAPPED` takes its own `next` (`record the call the view
   does not declare as a finding (plan.md D-119), then run …`), not the Pi file's, as `ticket.md` → Decision 4 amends
   Change 1 for the view's error only (F2). The unread lines of both files keep the `next` they had.

## Unmeasured

None with an M-NN: every change is checked by tests here. The contract's run on real session files is a seat step,
`## Deployment` 0.5 and 4.1, which already names this change ("From the tag with R-116, …").

## Open points

1. Closed in review round 1 (F1, `ticket.md` → Decision 3): `test/runtime/pi-api.test.ts:125` covers the guard's
   refusal of each of the five new fields and its pass when all are strings, and fails at `HEAD` (see `## Fails
   before`).
2. A file the contract cannot read at all still ends with exit 4 and `cannot read <path>: …` with no code name, since
   `requiredText` (`seat/tool-outcome.ts`) throws a `SeatFailure`, not a `LimenError` (seat code gets Limen's error
   type with R-059, per that file's header). The ticket covers only `LimenError`s.
3. Closed in review round 1 (F2, `ticket.md` → Decision 4): the view's `BRIDGE_UNMAPPED` names the finding to record
   (D-119) and the same contract as its `next`, and its test in `test/seat/bridge-contract.test.ts` (`:141`) asserts
   that line.
