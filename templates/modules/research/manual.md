<!-- source: G1.11, AU-118, removed by R-078 (G1.11) -->
The owner switched the research module on, so start research without asking: when a question needs more than one opinion, spawn two researcher jobs, then one judge:

```bash
limen spawn --role researcher --detached --label "…" '…'
```

Name the sources in the task — a repository at a revision, a documentation URL. After they finish, file each final message as `report-1.md`, `report-2.md`, … in the feature folder when the question is about an existing feature, otherwise in `spec/research/<slug>/` created for the question. Strip trailing whitespace. Commit those files so the judge worktree can read them. Then:

```bash
limen spawn --role judge --detached --label "…" 'Read the reports at <path>. Write the judgment.'
```

File the judge's final message as `judgment.md` beside the reports. The judgment is the input a spec needs: a ticket, a decision, or a vision paragraph. Research never merges and never edits the board.
