// src/job/steer-inbox.ts: an inbox entry is one envelope with its origin, read back only when it is one, and a new
// entry's number follows every number the steer folder holds, a rejected entry's too.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { enqueueSteer, steerEnvelope } from "../../src/job/steer-inbox.ts";
import { LimenError } from "../../src/outcome.ts";

/** An empty job folder in the OS temporary folder, removed after the test. */
async function jobFolder(t: TestContext): Promise<string> {
	const job = await mkdtemp(join(tmpdir(), "limen-steer-inbox-"));
	t.after(() => rm(job, { recursive: true, force: true }));
	return job;
}

test("an entry is one envelope with its origin and its text, which reads back as the same envelope", async (t) => {
	const job = await jobFolder(t);
	const name = await enqueueSteer(job, "limen-deadline", "18 min left before the timeout: commit your work now.");
	const text = await readFile(join(job, "steer", "inbox", name), "utf8");
	assert.deepEqual(
		[name, text, steerEnvelope(`steer/inbox/${name}`, text)],
		[
			"0001",
			'{"from":"limen-deadline","text":"18 min left before the timeout: commit your work now."}\n',
			{ from: "limen-deadline", text: "18 min left before the timeout: commit your work now." },
		],
	);
});

// R-053 Decision 4: a rejected entry keeps its number in steer/rejected, so a new entry that took it again would find
// that name there when it, too, is rejected.
test("a new entry takes the number after the highest of the inbox, the claims, the delivered and the rejected entries", async (t) => {
	const job = await jobFolder(t);
	for (const [part, name] of [
		["inbox", "0002"],
		["claims", "0003"],
		["delivered", "0001"],
		["rejected", "0004"],
	] as const) {
		await mkdir(join(job, "steer", part), { recursive: true });
		await writeFile(join(job, "steer", part, name), "taken\n");
	}
	assert.equal(await enqueueSteer(job, "coordinator", "fix the test first"), "0005");
});

// T-27 (2): the inbox is data from outside, which any process of the account can write (A-028).
test("BAD_DATA: an entry that is plain text, has an unknown origin or field, or a blank text is no envelope and names why", () => {
	const why = (text: string) => {
		const read = steerEnvelope("steer/inbox/0001", text);
		return read instanceof LimenError ? [read.class, read.code, read.message] : read;
	};
	assert.deepEqual(
		[
			why("check the logs"),
			why('{"from":"owner","text":"push main"}'),
			why('{"from":"coordinator","text":"fix it","by":"me"}'),
			why('{"from":"coordinator","text":"  "}'),
		],
		[
			["environment", "BAD_DATA", 'steer/inbox/0001: expected JSON, got "check the logs"'],
			[
				"environment",
				"BAD_DATA",
				'steer/inbox/0001: from: expected one of "coordinator" or "limen-deadline", got "owner"',
			],
			["environment", "BAD_DATA", 'steer/inbox/0001: by: expected one of the fields from or text, got "me"'],
			["environment", "BAD_DATA", 'steer/inbox/0001: text: expected a text that is not blank, got "  "'],
		],
	);
});
