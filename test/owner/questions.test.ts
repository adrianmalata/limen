// src/owner/questions.ts: the read of the coordinator's question files, which refuses a file that does not parse
// unless its caller collects such files (R-138 Decision (6), R-189).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { LimenError } from "../../src/outcome.ts";
import { coordinatorQuestions } from "../../src/owner/questions.ts";

/** A request of the coordinator, as `limen ask --kind request` writes its file. */
const REQUEST = {
	id: "Q-001",
	kind: "request",
	asked: "2026-12-05T08:00:00.000Z",
	question: "Do you give a GitHub token?",
	need: "a GitHub token with read access",
	without: "the poller stays off",
} as const;

/** A project folder whose `.limen/questions/` holds the request Q-001 and a file Q-002.json that does not parse. */
async function damagedQuestions(t: TestContext): Promise<{ readonly root: string; readonly damaged: string }> {
	const root = await mkdtemp(join(tmpdir(), "limen-questions-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const folder = join(root, ".limen", "questions");
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, "Q-001.json"), `${JSON.stringify(REQUEST)}\n`);
	await writeFile(join(folder, "Q-002.json"), "{ not json\n");
	return { root, damaged: join(folder, "Q-002.json") };
}

// R-138 Change 3 relies on it: every reader of the questions but limen stats refuses a file that does not parse.
test("BAD_DATA: coordinatorQuestions without unread refuses a question file that does not parse, naming the file", async (t) => {
	const { root, damaged } = await damagedQuestions(t);
	assert.throws(
		() => coordinatorQuestions(root),
		(error: unknown) => error instanceof LimenError && error.code === "BAD_DATA" && error.message.includes(damaged),
	);
});

test("coordinatorQuestions given unread returns the questions that parse and puts the path of the one that does not there", async (t) => {
	const { root, damaged } = await damagedQuestions(t);
	const unread: string[] = [];
	const entries = coordinatorQuestions(root, unread);
	assert.deepEqual(
		[entries.map(({ question, file }) => [question.id, file]), unread],
		[[["Q-001", join(root, ".limen", "questions", "Q-001.json")]], [damaged]],
	);
});
