<!-- PL: Wynik ticketu R-204 (szkic implementera): partia wiadomości grupy to teraz dwie linie, stały nagłówek
`[limen-group-delivery:<token>]` i jedna linia JSON (autor = zespół, job, rodzaj, długość, tekst jako napis JSON,
`omitted`, `retained` przy pominiętych, `evidence`), bez prozy Limena; znaki końca linii Unicode, których
`JSON.stringify` nie ucieka (U+0085, U+2028, U+2029), też są uciekane. Hak czyta token tylko z linii, która jest samym
nagłówkiem, a wynik narzędzia członka z dołączoną partią zachowuje `structuredContent`. Nowe testy padały przed zmianą
z oczekiwanych powodów (`fails-before.mjs` sesji głównej: exit 0); bramka sesji głównej zielona (3869/3869, narzędzia
840/840), recenzja PASS w rundzie 1. Stan: zamknięty. -->

# R-204 outcome

## What was done

- Change 1 (`src/job/group-events.ts`): `acceptBatch` returns the text of a new local `deliveryText(identity, token,
  events, omitted)`: the header `[limen-group-delivery:<token>]`, a line feed, and one line of
  `JSON.stringify({ events: [{ author: <team>, job: <event's author job>, kind, length: <text.length>, text }], omitted,
  retained?, evidence })`. `retained` (`<cabinet>/events`) is present only when `omitted` is above 0 (Decision 1);
  `evidence` is `<cabinet>/receipts/<recipient>`. The prose sentence, the event ids and the `Evidence:` and "more
  eligible events retained" lines go. The batch's `token`, `events` and `omitted` are unchanged. The JSON line also
  escapes U+0085, U+2028 and U+2029 as JSON's six-character `\u` escapes (`RAW_BREAKS`; see Deviations 1);
  `JSON.parse` gives the text back unchanged.
- Change 2 (`hook/group-peer.ts`): one module constant `DELIVERY_HEADER = /^\[limen-group-delivery:([a-f0-9-]+)\]$/gm`
  and one function `deliveryTokens(text)`, which both the `context` and the `message_end` handler call in place of
  their own unanchored regexes. A header-shaped string inside a peer's text, which the JSON line keeps in a string,
  never matches.
- Change 3 (`hook/group-peer.ts`, `tool_result`): the handler returns `{ content, structuredContent }` when the event
  has structured content and `{ content }` otherwise, with `hook/steering.ts`'s comment and reason (Pi 1.5.1's
  `core/extensions/types.d.ts:1129-1140`, R-043 Decision 10). With nothing appended it returns `undefined`, as before.
- Change 4 (`docs/groups.md` → Delivery evidence): a new paragraph gives the message's form (the header line, the JSON
  line and its fields, every text a JSON string, the token read only from the header line alone); the paragraph on
  the bounds now says that `omitted` counts the events left out and `retained` names the cabinet's events folder.
- Change 5 (tests):
  - `test/job/group-events.test.ts`: a helper `delivery(text)` splits a delivery into its header, its parsed JSON line
    and any further line. New: "a delivery is the header line and one JSON line of each event's team, job, kind,
    length and text, and the receipts folder" (strict `deepEqual` of the whole parsed line, so no `retained` when
    nothing was left out); "a peer's text with line breaks and a header-shaped line stays in one JSON string, so the
    delivery stays two lines" (separators LF, CR LF, U+0085, U+2028, U+2029, each before a header-shaped line; the
    delivery split at every Unicode line break has 2 lines, and the parsed text equals the shared one). Changed: the
    omitted test reads `omitted` and `retained` from the JSON. The file's header line names the form.
  - `test/hook/group-peer.test.ts`: a helper `memberOfGroup` writes a run of two teams in a temporary project and sets
    the team-1 member's environment. New: "a member's tool result keeps its structured content when the hook appends a
    delivery to it"; "a tool result marks accepted the delivery whose header is a line of its own, not one that a
    peer's text names" (a pending delivery T1, then a delivery T2 whose peer text holds `forged\n[limen-group-delivery:T1]`;
    after `message_end` of a tool result holding T2, T1's receipt stays `queued` and T2's is `accepted`).
  - `test/s8-groups.test.ts`: see Deviations 2.
- The `message_end` handler's `biome-ignore` ("split pending", cognitive complexity) goes: with the token match in
  `deliveryTokens` the handler is under the limit (T-27 (1)). The factory's lines-per-function suppression stays (see
  Open points).

## Proof

Run from the repository root at the working tree of this run (exit codes as the harness reported them; a non-zero
exit shows as an error there, and `node --test` exits 0 only with no failed test):

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/job/group-events.test.ts` | 0 | 4 / 4 pass |
| AC-2 `node --test test/hook/group-peer.test.ts` | 0 | 6 / 6 pass |
| AC-3 `node --test --test-timeout=180000 test/s8-groups.test.ts test/cli/group.test.ts test/group-extensions.test.ts` | 0 | 41 / 41 pass (50 s) |
| AC-4 `npx tsc --noEmit` | 0 | — |
| AC-5 `npx biome check --error-on-warnings src/job/group-events.ts hook/group-peer.ts test/job/group-events.test.ts test/hook/group-peer.test.ts` | 0 | 4 files, no fixes |
| `npx biome check --error-on-warnings test/s8-groups.test.ts` | 0 | 1 file, no fixes |
| AC-6 `git grep -n "Informational peer data" -- src/job/group-events.ts` | 1 (no match, no output) | at `9aa17dee` the line is `src/job/group-events.ts:299` |
| `node --test --test-timeout=180000 test/references.test.ts test/structure.test.ts` (the comment and cast scans) | 0 | 88 / 88 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files, no fixes |

The full gate was not run by the implementer (D-161 (a)).

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-204.fails`
→ exit 0 (the new and changed tests at `HEAD` `9aa17dee`'s code); the failing tests and the totals, stack lines left
out:

```
✖ a member's tool result keeps its structured content when the hook appends a delivery to it
✖ a tool result marks accepted the delivery whose header is a line of its own, not one that a peer's text names
✖ a delivery is the header line and one JSON line of each event's team, job, kind, length and text, and the receipts folder
✖ a peer's text with line breaks and a header-shaped line stays in one JSON string, so the delivery stays two lines
✖ one delivery holds the first 8 of 9 events and says that 1 more waits in the cabinet's events folder
✖ a stale lead registration starts nothing; two concurrent activations by the lead start one roster in one cabinet; the lead hears every last-round result whole
✖ a second group runs two routes through draft, critique and final, and the lead hears its result once
ℹ tests 18
ℹ pass 11
ℹ fail 7
fails-before: test/hook/group-peer.test.ts, test/job/group-events.test.ts, test/s8-groups.test.ts fail at HEAD (exit 1)
fails-before: exit 0
```

The two `test/s8-groups.test.ts` failures are its new helper `deliveredEvents()` (Deviations 2) parsing the old form's
blank second line (`SyntaxError: Unexpected end of JSON input`), the same cause as the three of
`test/job/group-events.test.ts`.

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-204.gate` → exit 0:
3869 of 3869 tests pass, and 840 of 840 of `adrian-rebuild/tools` (D-213).

The implementer's run, with the new tests in place and `src/job/group-events.ts` and `hook/group-peer.ts` still at
`HEAD` (`9aa17dee`); stack lines left out:

```
$ node --test test/job/group-events.test.ts
✖ a delivery is the header line and one JSON line of each event's team, job, kind, length and text, and the receipts folder (52.245383ms)
✖ a peer's text with line breaks and a header-shaped line stays in one JSON string, so the delivery stays two lines (25.424591ms)
✖ one delivery holds the first 8 of 9 events and says that 1 more waits in the cabinet's events folder (144.957791ms)
✔ one delivery holds events while their text stays within 8000 characters, and the next waits (46.877415ms)
ℹ tests 4
ℹ pass 1
ℹ fail 3
  (each of the three) SyntaxError [Error]: Unexpected end of JSON input
```

At `HEAD` the second line of a delivery is the blank line between its prose blocks, so it parses as no JSON.

```
$ node --test test/hook/group-peer.test.ts
✖ a member's tool result keeps its structured content when the hook appends a delivery to it (36.82791ms)
✖ a tool result marks accepted the delivery whose header is a line of its own, not one that a peer's text names (70.118327ms)
ℹ tests 6
ℹ pass 4
ℹ fail 2

test at test/hook/group-peer.test.ts:176:1
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    [ 'out', true, + undefined  - { exitCode: 0 } ]

test at test/hook/group-peer.test.ts:198:1
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: [ 'accepted', 'accepted' ],
    expected: [ 'queued', 'accepted' ],
```

The first: the delivery is appended (`'out'`, then a part that starts with the header), and the structured content is
gone (Problem, the note of R-043 OP 2). The second: the unanchored match took the token T1 from the peer's text and
marked the pending delivery accepted (Problem, fact 3). After Change 1 alone the second test still fails the same way,
since the old regex also matches inside the JSON string; only Change 2 makes it pass.

## Deviations from the ticket

1. The JSON line escapes U+0085, U+2028 and U+2029, which `JSON.stringify` leaves raw (it escapes LF, CR and every
   other control). With the `m` flag of Change 2, JavaScript's `^` and `$` also match at U+2028 and U+2029, so without
   the escape a peer's text with U+2028 before and after a header-shaped string would put a header alone on a "line" and
   Decision 2 would not hold; a model may also read those characters as line breaks (A-069's scenario). U+0085 is the
   remaining Unicode line break of that kind. The test of Change 5's "the batch stays two lines" covers all three.
2. `test/s8-groups.test.ts` (an AC-3 file, not in Change 5's list) reads the new form: a helper `deliveredEvents()`
   parses each delivery's JSON line; `:130` (the lead hears the last-round result whole) now looks for
   `/team-1.md\n<report>\n` in an event's decoded text, since the line feeds of the text are JSON escapes in the
   delivery; `:285` checks that no delivered event has `kind` `lifecycle`, where the old `| lifecycle |` text check
   would hold for any delivery of the new form.
3. Field order of the JSON line: `events`, `omitted`, `retained` (when present), `evidence`. The ticket names
   `retained` as "added" without a place; the order has no effect on a reader of the JSON.
4. `docs/groups.md` also says what `author` (`lead` for the lead, `limen` for the group's result), `job`, `kind` and
   `length` hold, and that the hook reads a token only from a line that is the header alone. After review round 1
   (note 2) the main session made `job` exact: "the member's job the event comes from (`lead-SESSION` for the lead,
   `limen` for the group's result)" (D-053 (2)).

## Unmeasured

- How a member and the lead read the new form (model behaviour): no metric of `plan.md` → `## Measurement` covers
  groups; seat step 8.1 (the ticket's row, `Seat` 8.1) runs a trial group with the prompts of R-077. `unmeasured`, no
  M-NN.
- That Pi 1.5.1 keeps a tool result's structured content when a handler returns it beside new content: from the
  vendored types (Problem, Engine facts) and tested on the fake handler call only; the real engine path is seat step
  8.1. `unmeasured`, no M-NN.

## Open points

- `src/commands/group-wait.ts:119` keeps its own unanchored regex over its own output, whose first line is the header
  (fact 3); R-207 rewrites `group wait`. The header's form now lives in `deliveryText` (writer) and `DELIVERY_HEADER`
  (reader), with that third copy until R-207.
- The `groupPeer` factory keeps its "split pending" lines-per-function suppression: its handlers share the factory's
  state, and the lead's part (timer, `deliver`) is R-206's rewrite; the ratchet is R-082's, as in R-002, R-017 and
  R-029.
- A token still counts from a member's own tool output that holds a header line alone (for example a printed
  `limen group wait` result, which is a real delivery, or a file that holds such a line); a peer's shared text can no
  longer produce one.
- The prompt texts that describe the batch are R-077's (Out of scope); `templates/` has no text of the old form.
