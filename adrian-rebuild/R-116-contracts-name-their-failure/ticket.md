<!-- PL: Ticket R-116 (T-31, T-32, T-02, T-25, D-119, D-146 (1)): kontrakty mostu i Pi z etapu 4 mają nazywać swoją
porażkę i testować to, co deklarują. Kontrakt mostu kończy się kodem klasy błędu z nazwą kodu w linii (obraz w pierwszym
wywołaniu: 4 zamiast 5), ma test kształtu pierwszej tury nowej sesji koordynatora, a kształt wiadomości Pi deklaruje
tylko adapter (`src/runtime/pi-api.ts`), sprawdzany przez kontrakt typów także w częściach wiadomości. Stan: napisany
30.11 przy `8b4a2b3`, do realizacji przez `rebuild-implementer`. -->

# R-116 The bridge and Pi contracts name their failure and test what they claim; Pi's message is declared once

## Problem

D-146 (`plan.md` → `## Decisions`, gate 5.4, Adrian: "zgodnie z rekomendacjami") placed stage 4's open points of the
two contracts here (`evidence/gate-5.4-placement.md` → New fix tickets: "Items: R-038 OP 5, 6 and 8; R-047 OP 3; R-038
OP 3 if Adrian picks (a) (question 1), which adds `src/runtime/pi-api.ts` and `src/runtime/bridge-view.ts` and makes it
M"), with (1): "Pi's message shape is declared once, in the adapter (`src/runtime/pi-api.ts`), and the bridge view
imports it, in R-116, which is M (T-32 (1))", and (8): "R-115, R-116, R-117, R-118 and R-119 come first in stage 5".
`## Tickets` notes add R-120's review note 3. The points, quoted:
- R-038 `outcome.md` → Open point 3: "`PiCallMessage` and `PiCallPart` (`src/runtime/bridge-view.ts`) declare Pi's
  message shape beside the adapter's `PiMessage` and `PiMessagePart` (`src/runtime/pi-api.ts:25-32`)." Question 1's
  option (a), which D-146 took: "the adapter's two types gain the optional fields the view reads (`summary`,
  `toolCallId`, `toolName`; a part's `id` and `name`) and the view imports them".
- R-038 `outcome.md` → Open point 5: "a Pi first call whose user message holds an image block makes `bridgeView` throw
  `BRIDGE_UNMAPPED` (class environment), so `seat/bridge-contract.ts` exits 5, not 4; no pass, but the wrong class".
- R-038 `outcome.md` → Open point 6: "the contract's exit-4 lines carry the boundary's message but not the code name
  `BAD_DATA` that item 5 and D-119 use, and its Pi-file exit 4 and a record whose content is neither a string nor an
  array have no test".
- R-038 `outcome.md` → Open point 8: "`test/fake-engine.test.ts`'s `lines` and `views` repeat `test/plant.ts`'s
  `engineLines` and `engineViews` (T-25 (2))".
- R-047 `outcome.md` → Open point 3: "Not run: Decision 11 says a change of the custom member's `input` still fails the
  contract through `eventsFit`. […] the ticket's fixture test does not cover the case." R-047 Decision 11 (confirmed by
  D-140): "`eventsFit` keeps assigning Pi's payloads to the adapter's events, so a change of the custom member's `input`
  still fails the contract."
- `## Tickets` → notes, R-116 (R-120 `review.md` → Round 1, note 3; D-092): "`test/seat/bridge-contract.test.ts` line
  27-34 at R-120 runs the contract on a synthetic Pi session with no context message and no `system` entry, so no test
  holds the first-turn shape that failed in step 4.1 (`limen-context`, Pi's empty `system` entry, the prompt); and
  `seat/bridge-contract.ts` line 2-4 and 67-69 at R-120 still call the view's first user record the call's "prompt",
  which after R-120 is the context message alone (T-30)."

D-119, quoted: "a line it cannot read ends it with `BAD_DATA` (exit 4), never a pass". D-148 (the shape of step 4.1):
"Pi 1.5.1 puts an empty `system` entry between the session's `limen-context` message and the first prompt, the bridge's
trailing user run stops at it […], so the context message is imported as its own history record (REBUILD), and Claude
Code adds `No response requested.` as the assistant record after it on resume". `## Deployment` 0.5: "From the tag with
R-116, a line the contract cannot read ends it with `BAD_DATA` (exit 4), its code named in the line (D-146 (1))".
T-02: the exit code is the failure class (`EXIT_CODES`, `src/outcome.ts:9`: environment 4, internal 5), and the line
carries the detail. T-25 (2): a helper a second module needs moves to the module that owns the concept. T-32 (1): "The
Pi API that Limen uses is declared only in the adapter of T-27 […], with no local declarations"; (2): the type contract
"fails on a mismatch". T-30: a comment says what the code does.

Facts at `8b4a2b3`:
1. `seat/bridge-contract.ts`: `runBridgeContract` (`:30-40`) turns a `SeatFailure` into its exit code and any other
   error into `internal error: …` with exit 5 (`:38`). `viewPrompt` (`:67-84`) ends with exit 4 and `bridge contract:
   <message>` on the first unread line of the Pi file (`:73-80`) and calls `bridgeView` (`:82`), which throws a
   `LimenError` of class environment with the code `BRIDGE_UNMAPPED` for a prompt run with an image
   (`src/runtime/bridge-view.ts:412`, `unmapped` at `:530-532`) or a message of a role it has no mapping for (`:457`).
   `codeRecords` (`:86-104`) ends with exit 4 and `bridge contract: <message>` on a line of the Claude Code file that
   does not parse (`:93-99`); neither line names the code. The header (`:1-9`) and `viewPrompt`'s comment (`:67-70`)
   call the view's first user record the first call's "prompt".
2. `src/runtime/bridge-view.ts:60-77` declares `PiCallPart` (`type`, `text`, `id`, `name`) and `PiCallMessage`
   (`role`, `content`, `summary`, `toolCallId`, `toolName`); `src/runtime/pi-api.ts:24-32` declares `PiMessagePart`
   (`type`, `text`) and `PiMessage` (`role`, `content`, `stopReason`, `errorMessage`). `test/runtime/bridge-view.test.ts`
   imports `PiCallMessage`.
3. `test/runtime/pi-contract.ts:72` checks each field of `PiMessage` against the message of Pi's `message_end` payload
   (`messageFields`); no check covers the fields of a message part. `test/runtime/pi-contract.test.ts` gives fixture
   types of Pi (`PI_AI`, `PI_AGENT_CORE`, `PI_CODING_AGENT`) and a union helper `toolCallUnion` (`:252-261`) used by the
   test of R-047 Decision 11 (`:263-274`) with `Record<string, unknown>` and `any` only; the test "the contract passes
   the real types of Pi 1.5.1 in the vendor copy" (`:301`) runs on `adrian-rebuild/input/vendor/`.
4. `test/seat/bridge-contract.test.ts:26-34`: the one Pi session of the tests holds the task, the cue and the reply,
   with no `limen-context` message and no `system` entry; `:94-97` is the one exit-4 test (a Claude Code line that is
   not JSON), asserting the code and the line's place, not a code name.
5. `test/fake-engine.test.ts:66-72` declares `lines` and `views`, the same reads as `engineLines` (private) and
   `engineViews` (exported) of `test/plant.ts:790-802`.
6. A Pi session file holds the context message as a `custom_message` entry with `customType` `limen-context`, Pi's
   empty system entry as a `message` entry of role `system` and content `""`, and the prompt as a `message` of role
   `user`; `firstCallOf` (`src/job/usage.ts:145-150`) reads them, and the fake engine writes the same shape
   (`test/fake-engine.mjs:400-403`, `systemEntry`).

## Change

1. `seat/bridge-contract.ts`: a `LimenError` from the readers or the view ends the contract with its class's exit code
   (`EXIT_CODES`, T-02) and a line `bridge contract: <code>: <message>`, with the `next` the contract gives today for
   that file; an unread line of either file is `BAD_DATA` (exit 4, D-119), and the view's `BRIDGE_UNMAPPED` exits 4,
   not 5 (R-038 Open point 5). Only an error that is no `LimenError` stays `internal error`, exit 5. The header and
   `viewPrompt`'s comment name what is compared: the first user record of the view of the Pi session's first call, which
   for a new session with a context message is that message alone (D-148), else the prompt (E-14).
2. `src/runtime/pi-api.ts` and `src/runtime/bridge-view.ts` (D-146 (1)): `PiMessagePart` gains the optional `id` and
   `name`, and `PiMessage` the optional `summary`, `toolCallId` and `toolName`, each with a comment naming the Pi
   message that carries it; the bridge view imports `PiMessage` and `PiMessagePart` and declares neither `PiCallMessage`
   nor `PiCallPart`; `test/runtime/bridge-view.test.ts` and every other user follow. `src/job/usage.ts`'s `CallMessage`
   and `CallPart` (the session file's form, R-038 Decision 3) stay.
3. `test/runtime/pi-contract.ts`: a check `partFields` (one statement, as the others) names each field of
   `PiMessagePart` that no member of the parts of Pi's `message_end` message declares with a type that checks
   something, so the part fields of Change 2 are checked too (T-32 (2)).
4. `test/runtime/pi-contract.test.ts`: the fixture types gain what Change 2 and 3 compare (a tool call part with `id`
   and `name`, a tool result message with `toolCallId` and `toolName`, a compaction summary with `summary`), so "the
   contract passes Pi types that fit the adapter" stays true; a test that Pi types whose message parts lack `name` fail
   and name `name` (fails at `HEAD`, which has no `partFields`); and a test for R-047 Open point 3: a `tool_call` union
   whose custom member's `input` is `string` (`toolCallUnion("string")`) fails the contract, and one of its lines names
   `eventsFit`. "the contract passes the real types of Pi 1.5.1 in the vendor copy" passes.
5. `test/seat/bridge-contract.test.ts`:
   - (R-038 Open point 5) a Pi session whose first user message holds an image block ends the contract with exit 4 and a
     line that names `BRIDGE_UNMAPPED` (fails at `HEAD`: exit 5).
   - (R-038 Open point 6) the exit-4 line of a Claude Code line that is not JSON names `BAD_DATA` (the test at `:94-97`
     asserts it too); a Pi file line that is not JSON ends with exit 4 and a line that names `BAD_DATA` and the Pi file's
     line; a Claude Code `user` record whose `message.content` is neither a string nor an array ends with exit 4 and a
     line that names `BAD_DATA` and the field.
   - (R-120 review note 3) a new coordinator session's first turn as step 4.1 met it (fact 6: `limen-context`, Pi's
     empty `system` entry, the prompt, the cue): the contract passes when the Claude Code file's first user record is
     the context message alone, and fails with exit 1 when it is the context message and the prompt joined.
6. `test/plant.ts` exports `engineLines`; `test/fake-engine.test.ts` uses it and `engineViews` and declares neither
   `lines` nor `views` (T-25 (2), R-038 Open point 8).

## Out of scope

- `src/job/usage.ts`'s own types of the session file (`CallMessage`, `CallPart`): Pi's session form, not the extension
  API (R-038 Decision 3).
- The bridge's block path for a prompt run with an image: the view still does not declare it (`BRIDGE_UNMAPPED`).
- `agentsPath`'s walk above the test's folder (R-038 Open point 7): not placed by D-146.

## Acceptance

- AC-1: `node --test test/seat/bridge-contract.test.ts` → exit 0.
- AC-2: `node --test test/runtime/pi-contract.test.ts` → exit 0.
- AC-3: `node --test test/runtime/bridge-view.test.ts` → exit 0.
- AC-4: `node --test test/fake-engine.test.ts` → exit 0.
- AC-5: `git grep -q 'PiCallMessage' -- src test seat` → exit 1.
- AC-6: `git grep -q 'partFields' -- test/runtime/pi-contract.ts` → exit 0.
- AC-7: `git grep -q 'BRIDGE_UNMAPPED' -- test/seat/bridge-contract.test.ts` → exit 0.
- AC-8: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-116.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-9: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-116.gate` → exit 0.
- AC-10: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-11 (judgment): Pi's message and its parts are declared only in `src/runtime/pi-api.ts`; every failure line of the
  contract that comes from a `LimenError` names its code and exits with its class's code; the comments touched say what
  the code does (T-30).

## Migration

None: no format on disk and no CLI changes. The seat step that reads the contract's exit (`## Deployment` 0.5) already
names the change from this tag.

## Risk

- A Pi 1.5.1 member that types a new adapter field as `any` (a `typebox` type under `skipLibCheck`, R-047 Decision 11)
  would make the vendor test fail on that field; the field then is no check, and the implementer stops with `BLOCKED`
  rather than drop it.

## Rollback

`git revert $(git log --format=%H --grep='^R-116:' adrian-rebuild --)`; no migration to reverse.

## Decisions

Settled when the ticket was written (2026-11-30, by day; the main session's reading of D-146 and the open points, not a
night default):
1. The contract's line names the error's own code (`BAD_DATA` for an unread line, `BRIDGE_UNMAPPED` for a call the view
   does not declare) and exits with its class's code, both 4 (T-02), rather than turning every failure into
   `BAD_DATA`: the code says which side stopped the comparison.
2. Change 3 adds the part check, since D-146 (1) puts the part fields into the adapter and T-32 (2) requires the contract
   to check what the adapter declares.

Review round 1 (2026-11-30, by day; `review.md` → Round 1): PASS with three notes. To fix, by the resumed implementer,
then the gate and round 2:
3. F1 (note 1): the adapter's guards now refuse a message whose `summary`, `toolCallId` or `toolName`, or a non-text
   part whose `id` or `name`, is present and not a string (Deviation 2), with no test (T-28 (4)). A test in
   `test/runtime/pi-api.test.ts`, through the guard a hook uses for a message (as that file tests the other guards):
   each of the five fields present with a non-string value is refused with `BAD_DATA` naming the field, and the same
   message with each field a string passes. It fails at `HEAD` for the refusals.
4. F2 (note 2): the view's `BRIDGE_UNMAPPED` gets its own `next`, not the Pi file's ("check that <pi> is a whole Pi
   session" points at the wrong cause for a whole file the view does not declare): `record the call the view does not
   declare as a finding (plan.md D-119), then run <the same contract>`; the `BRIDGE_UNMAPPED` test of
   `test/seat/bridge-contract.test.ts` asserts that `next`. This amends Change 1's "with the `next` the contract gives
   today for that file" for the view's error only.
5. Not fixed (note 3): `described` in `test/runtime/pi-contract.ts` names the check a diagnostic points at (Deviation 1);
   Change 4's line that names `eventsFit` needs it, and its only callers are tests.
