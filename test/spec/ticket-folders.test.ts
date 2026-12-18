// src/spec/ticket-folders.ts: the operation of `limen ticket new` reads the number it holds again under the lock.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { validated } from "../../src/operation.ts";
import { withEnvironment } from "../environment.ts";
import { snapshot } from "../snapshot.ts";
import { testProject } from "../test-project.ts";

// T-38 (2): validate holds the next free number, and apply reads it again under the ticket-number lock (A-055), so a
// number another ticket took in between ends the run before it writes, where before R-232 the lock gave the next one.
test("STATE_CHANGED: a ticket new whose number another ticket took between validate and apply exits 3, names the same ticket new and leaves the snapshot identical", async (t) => {
	// Imported here, so that a tree without the operation fails this test by what it checks.
	const { newTicketOperation } = await import("../../src/spec/ticket-folders.ts");
	const p = await testProject();
	t.after(() => p.cleanup());
	withEnvironment(t, p.env);
	const title = "Exports run in UTC";
	const again = `limen ticket new '${title}'`;
	const request = { title, touches: [], milestone: undefined, survey: false, estimate: undefined };
	const checked = await validated(newTicketOperation(request, p.root, { whole: undefined, again }));
	const other = join(p.root, "spec/features/planned/F002-another/ticket.md");
	await mkdir(dirname(other), { recursive: true });
	await writeFile(other, "# F002 · Another ticket took the number\n");
	const changed = snapshot(p.root);
	await assert.rejects(checked.apply(), { class: "transient", code: "STATE_CHANGED", next: again });
	assert.deepEqual(snapshot(p.root), changed);
});
