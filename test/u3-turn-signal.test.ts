// U3: a Herdr prompt past one request, which is not sent (src/integrations/coordinator-wake.ts). The test of what a
// completion wake tells a coordinator is in test/job/wake-text.test.ts (T-29 (6)).
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { promptPane } from "../src/integrations/coordinator-wake.ts";

test("a Herdr prompt past one request is not sent", async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "u12-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	await promptPane("/usr/bin/true", "w1:p1", "x".repeat(1_200_000), Date.now() + 60_000, join(dir, "p")); // 1.2 MB
	assert.match(await readFile(join(dir, "p"), "utf8"), /^attempt 1: not sent to w1:p1: prompt_too_large: \d{7} /);
});
