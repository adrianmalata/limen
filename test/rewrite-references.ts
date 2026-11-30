// Rewrites every reference file of the context message and every continuation golden beside them, in
// test/runtime/context-message/, with the text the code gives now: `node --test test/rewrite-references.ts`. Run it
// after a change of the text of a context message part (a package text, a part's heading or its place), then read the
// rewritten files in `git diff`, and a new one that `git status` lists, before they are committed: the run passes
// whatever the files held, so the diff is the only check of the new text. The gate runs only `test/**/*.test.ts`, so it never runs this file (D-146 (3)).
import { rewriteReferences } from "./references.ts";

// The switch is on before the first test file loads. A file's tests run one at a time in the order they are declared,
// so the context message's references are rewritten before the continuations, which read them, run.
rewriteReferences();
await import("./runtime/context-message.test.ts");
await import("./cli/continue.test.ts");
