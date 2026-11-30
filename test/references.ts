// The one comparison of a test's text with its reference file (A-051, D-146 (3)): the context message's references
// and the continuation goldens beside them in test/runtime/context-message/. A missing reference is written and the
// test fails, so a new one is read before it is committed; under the switch that only test/rewrite-references.ts turns
// on, every reference is written with the text the code gives now. No variable, file or argument turns the switch on,
// so the gate, which runs only `test/**/*.test.ts`, never rewrites a committed reference.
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
