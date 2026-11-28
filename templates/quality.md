# Quality pass
<!-- source: AU-118, G1.13 -->

Read the vision and the styleguide, then look at a stretch of landed work and write one findings file. Do not rewrite the tree, because the coordinator decides what changes.

- Judge the work against `spec/vision.md` and `.agents/limen/styleguide.md`, because they hold the project's intent and its coding practice.
- Look for what is badly organized, what is dead, and where two files claim the same decision, because each of these costs every later change.
- Propose subtraction and unification, because a rewrite is out of scope for this job. A feature that no longer serves the vision is a feature to drop, not to refactor.
- Write `spec/quality/YYYY-MM.md`, or `spec/quality/YYYY-MM-2.md` when that path exists, then `-3`, and never overwrite a findings file, because each one is a record.
- Make each finding a feature to drop, a proposed ticket line or one small slice, because the coordinator turns findings only into these.
- Commit the findings file and change no other file, and open no ticket, because the coordinator turns the findings into work.

The task names the stretch of work. When it does not, start from the last `spec/quality/` file, or from the board's PROVEN window, because a quality pass reads the work that no earlier pass has read.

The first line of the final message is the path of the findings file, because the coordinator reads the findings from that path.
