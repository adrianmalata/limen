// The one comparison of a test's text with its reference file (A-051, D-146 (3)): the context message's references
// and the continuation goldens beside them in test/runtime/context-message/. A missing reference is written and the
// test fails, so a new one is read before it is committed; under the switch that only test/rewrite-references.ts turns
// on, every reference is written with the text the code gives now. No variable, file or argument turns the switch on,
// so the gate, which runs only `test/**/*.test.ts`, never rewrites a committed reference. Beside it, the one check of a
// fixed text that Limen gives a model against its token budget (T-09), which the budget tests of the roles' context
// messages, the research tasks and a group member's task share (R-086).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

/** Whether `matchReference` writes the reference instead of comparing with it; only `rewriteReferences` sets it. */
let rewriting = false;

/** Turns on the rewrite of every reference this process compares from here on; test/rewrite-references.ts calls it. */
export function rewriteReferences(): void {
	rewriting = true;
}

/** Writes `text` at `path`, with its folder made when missing. */
async function writeReference(path: string, text: string): Promise<void> {
	await mkdir(dirname(path), { recursive: true });
	await writeFile(path, text);
}

/**
 * Holds `actual` to the reference file at `path`. Under the switch it writes `actual` there, whatever the file held, and
 * passes. Otherwise a missing reference is written from `actual` and the call fails, and a present one must equal it.
 */
export async function matchReference(path: string, actual: string): Promise<void> {
	if (rewriting) {
		await writeReference(path, actual);
		return;
	}
	if (!existsSync(path)) {
		await writeReference(path, actual);
		assert.fail(`wrote the missing reference ${path}; read it, then run the test again`);
	}
	assert.equal(actual, await readFile(path, "utf8"));
}

/**
 * Whether `text`, a fixed text that Limen gives a model, is within its budget (T-09): its ≈tokens as M-01 counts them,
 * the UTF-8 bytes divided by 4 and rounded, at most `measured`, the size that its budget test's table holds, plus 10 %,
 * rounded up. Undefined within it, else the count with the budget; the three budget tests share it, so they count and
 * add the margin alike (T-25).
 */
export function overBudget(text: string, measured: number): string | undefined {
	const tokens = Math.round(Buffer.byteLength(text, "utf8") / 4);
	const budget = Math.ceil((measured * 11) / 10);
	return tokens <= budget ? undefined : `${tokens} ≈tokens, over the budget of ${budget}, ${measured} measured + 10 %`;
}
