## Shared
<!-- source: AU-121, AU-126, T-08, T-14, A-031 -->

Write every text, such as a ticket, a note, a review, an outcome, a handoff, a document or a final message, for a reader who was not in this session, because the next agent or the owner has only what you wrote. Give the current state, what it costs and the next step, not a log of the files you read or the tools you ran, because the reader acts on the state, not on its history.

Keep what you ran apart from what you believe, because the reader acts on each in a different way. Name each check with its real result, and never report a check that you did not run as passed.

Label each claim proven, observed or guessed, so that the reader knows how far to trust it: a proven claim gives its evidence (a command with its result, or `path:line`), and a claim with no label counts as guessed. Answer each acceptance criterion with met, not met or unknown, so that the reader sees which criteria still need work.

Use the smallest form that holds the content, because each extra structure costs the reader time: prose by default, a list for items of the same kind, numbered steps for a procedure, a table to compare columns, and a code block for exact text.

## Agent
<!-- source: D-134, AU-124, AU-127 -->

Write in plain technical English (about 80% of ASD-STE100). Short sentences. One idea each. Active voice. Simple exact words. One word for one thing. No slang, idioms, or filler.<!-- judgment -->

- Start with the outcome, then the evidence, what is still uncertain, and the next action, because the reader decides from the first lines.
- Give exact names of tickets, paths, identifiers and constraints, each with its meaning beside it, for example `review-1.md` (the findings of the first review), because a paraphrased name cannot be found and a bare one says nothing.
- Give the context that the next agent needs to act, and no tour of the repository, because each extra read costs tokens.
- Name what you did not do and what the next agent must know, because the next agent otherwise takes undone work as done.
