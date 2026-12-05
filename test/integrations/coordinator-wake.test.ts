// src/integrations/coordinator-wake.ts: the prompt of one Herdr pane, which a group's lead gets, tried again only when
// Herdr sent nothing, with one receipt line per attempt; a prompt too large for one Herdr request is refused first.
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { herdrPrompt, promptPane } from "../../src/integrations/coordinator-wake.ts";

// Herdr reads at most 1 MiB in one request, so a larger prompt is refused before any connection, as Herdr would.
test("a prompt whose request would pass 1 MiB is refused as prompt_too_large before Herdr is asked", async () => {
	const outcome = await herdrPrompt("/nonexistent/herdr", "w1:p1", "x".repeat(1024 * 1024), 10_000);
	assert.deepEqual(
		[outcome.ok, /^prompt_too_large: \d+ bytes; Herdr takes at most 1048576 in one request$/.test(outcome.detail)],
		[false, true],
		outcome.detail,
	);
});

// A text that may have reached the pane is never sent again; one Herdr refused before any input is, once.
test("promptPane sends a prompt Herdr refused before any input once more, then stops, with one receipt line per attempt", async (t) => {
	const dir = await mkdtemp(join(tmpdir(), "limen-coordinator-wake-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	// A Herdr that refuses every prompt with the pane's absence, an error it gives before it sends any input.
	const herdr = join(dir, "herdr");
	await writeFile(herdr, `#!/bin/sh\necho '{"error":{"code":"pane_not_found"}}'\nexit 1\n`, { mode: 0o755 });
	const receipt = join(dir, "herdr-prompt");
	const ok = await promptPane(herdr, "w1:p1", "the group's result", Date.now() + 60_000, receipt);
	const lines = (await readFile(receipt, "utf8")).trimEnd().split("\n");
	const refused = 'not sent to w1:p1: {"error":{"code":"pane_not_found"}}';
	assert.deepEqual(
		[ok, lines.map((line) => line.replace(/ \d{4}-\d{2}-\d{2}T[\d:.]+Z$/, ""))],
		[
			false,
			[
				`attempt 1: ${refused}`,
				`attempt 2: ${refused}`,
				"automatic delivery stopped after 2 attempts Herdr did not send; deliver this text to the pane deliberately",
			],
		],
	);
});
