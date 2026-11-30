// test/references.ts: a reference file is compared, written when missing, and rewritten only under the switch that
// test/rewrite-references.ts turns on (D-146 (3)).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { fileURLToPath } from "node:url";
import { matchReference } from "./references.ts";

/** The reference as it was committed, and the text the code gives now. */
const COMMITTED = "## Role: worker\nthe committed text\n";
const NOW = "## Role: worker\nthe text the code gives now\n";

/** A new folder in the OS temporary folder, removed after `t`. */
async function newFolder(t: TestContext): Promise<string> {
	const folder = await mkdtemp(join(tmpdir(), "limen-references-"));
	t.after(() => rm(folder, { recursive: true, force: true }));
	return folder;
}

test("with the switch off, a reference that differs from the text fails the comparison and keeps its bytes", async (t) => {
	const path = join(await newFolder(t), "worker.md");
	await writeFile(path, COMMITTED);
	await assert.rejects(matchReference(path, NOW), { code: "ERR_ASSERTION", actual: NOW, expected: COMMITTED });
	assert.deepEqual(await readFile(path), Buffer.from(COMMITTED));
});

test("with the switch off, a missing reference is written from the text and the call fails, so it is read before a commit", async (t) => {
	const path = join(await newFolder(t), "worker.md");
	await assert.rejects(matchReference(path, NOW), {
		code: "ERR_ASSERTION",
		message: `wrote the missing reference ${path}; read it, then run the test again`,
	});
	assert.equal(await readFile(path, "utf8"), NOW);
});

/** The folder of test/references.ts and test/rewrite-references.ts, which a rewrite run copies. */
const TESTS = fileURLToPath(new URL(".", import.meta.url));

/** The text of a test file that holds the reference at `path` to `text`, as the rewrite command's test files do. */
function comparingFile(path: string, text: string): string {
	return [
		'import test from "node:test";',
		'import { matchReference } from "../references.ts";',
		"",
		`test("the reference", () => matchReference(${JSON.stringify(path)}, ${JSON.stringify(text)}));`,
		"",
	].join("\n");
}

/**
 * Runs `node --test` on a copy of test/rewrite-references.ts in `root`, beside a copy of test/references.ts, where the
 * two test files it imports are `context` and `continuation`. So the switch is on only as the rewrite command turns it
 * on, and only in that child process, whose references lie in `root`.
 */
async function rewriteRun(root: string, context: string, continuation: string) {
	await copyFile(join(TESTS, "references.ts"), join(root, "references.ts"));
	await copyFile(join(TESTS, "rewrite-references.ts"), join(root, "rewrite-references.ts"));
	await writeFile(join(root, "package.json"), '{ "type": "module" }\n');
	await mkdir(join(root, "runtime"));
	await writeFile(join(root, "runtime", "context-message.test.ts"), context);
	await mkdir(join(root, "cli"));
	await writeFile(join(root, "cli", "continue.test.ts"), continuation);
	// A parent `node --test` passes NODE_TEST_CONTEXT down, and an inner `node --test` that sees it runs no file.
	const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name !== "NODE_TEST_CONTEXT"));
	return spawnSync(process.execPath, ["--test", "rewrite-references.ts"], { cwd: root, env, encoding: "utf8" });
}

test("D-146 (3): the rewrite command rewrites a differing reference of each test file it runs with the text, and its calls pass", async (t) => {
	const root = await newFolder(t);
	const [context, continuation] = [join(root, "worker.md"), join(root, "worker-continuation.md")];
	const continued = `${NOW}the continuation's prompt\n`;
	await writeFile(context, COMMITTED);
	await writeFile(continuation, COMMITTED);
	const run = await rewriteRun(root, comparingFile(context, NOW), comparingFile(continuation, continued));
	assert.equal(run.status, 0, `${run.stdout}${run.stderr}`);
	assert.deepEqual([await readFile(context, "utf8"), await readFile(continuation, "utf8")], [NOW, continued]);
});

test("with the rewrite command's switch on, a missing reference is written in its new folder and the call passes", async (t) => {
	const root = await newFolder(t);
	const path = join(root, "context-message", "worker.md");
	const run = await rewriteRun(root, comparingFile(path, NOW), "export {};\n");
	assert.equal(run.status, 0, `${run.stdout}${run.stderr}`);
	assert.equal(await readFile(path, "utf8"), NOW);
});
