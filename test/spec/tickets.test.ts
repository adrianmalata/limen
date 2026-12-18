// src/spec/tickets.ts: the ticket reader's faults, each at its file and line with a fix, and the fields it loads.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { withOutcome } from "../../src/picture/picture-model.ts";
import { readTickets } from "../../src/spec/tickets.ts";

const tickets: Record<string, string> = {
	"active/F780-place":
		"---\ntouches:\n  - project.viewer\n  - project.misspelled\nopened: 2026-10-06\n---\n# F780 · Place\n\n" +
		"## Outcome\n\nAdam reads **one** page. It stays current.\n",
	"active/F781-fields": `---
touch: project.viewer
touches: project.viewer
opened: 2026-02-30
wrong: "First line\\nsecond line"
wrong: This is wrong.
wrong-on: 2026-10-06
---
# F781 · Fields
`,
	"active/F782-flags": "---\nopened: 2026-10-06\nwrong: Decide today.\n---\n# F782 · Flags\n",
	"active/F789-dated": "---\nopened: 2026-10-06\nwrong-on: 2026-10-05\n---\n# F789 · Dated\n",
	"active/F783-legacy": "# F783 Legacy ticket\n",
	"active/F785-duplicate": `---
touches:
  - project.viewer
  - project.viewer
opened: 2026-10-06
wrong: The context is lost.
wrong-on: 2026-10-04
---
# F785 · Duplicate place
`,
	"active/F786-unclosed": "---\ntouches:\n  - project.viewer\n",
	"active/F778-finish-signal": "---\ntouches:\n  - project.viewer\nopened: 2026-10-06\n---\n# F778 · Finish signal\n",
	"active/F778-job-done": "# F778 · Job done\n",
	"done/2026-10/F778-older": "# F778 · Older\n",
	// R-140 Change 4: planned/ needs front matter as active/ does; dropped/, as done/, is history and needs none.
	"planned/F787-bare": "# F787 · Bare planned ticket\n",
	"dropped/2026-10/F788-gone": "# F788 · Dropped ticket\n",
};

/** A folder below the OS temporary folder that holds `tickets` in their lanes, removed after the test `t`. */
async function ticketRoot(t: TestContext): Promise<string> {
	const root = await mkdtemp(join(tmpdir(), "u1-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	for (const [folder, text] of Object.entries(tickets)) {
		await mkdir(join(root, "spec/features", folder), { recursive: true });
		await writeFile(join(root, "spec/features", folder, "ticket.md"), text);
	}
	return root;
}

// `limen ticket check` and land read these faults, so each names the ticket file, its line and a fix. The places of
// `touches:` are the Picture module's to check (A-048), so the core reader names no unknown place.
test("each ticket fault is reported at its own file and line with a fix, and the valid fields still load", async (t) => {
	const read = await readTickets(await ticketRoot(t));
	const found = read.diagnostics.map((d) => `${d.level} ${d.code} ${d.source}:${d.line}`).sort();
	const at = (level: string, code: string, folder: string, line: number) =>
		`${level} ${code} spec/features/${folder}/ticket.md:${line}`;
	assert.deepEqual(
		found,
		[
			at("error", "ticket.bad-field", "active/F781-fields", 2),
			at("error", "ticket.bad-field", "active/F781-fields", 3),
			at("error", "ticket.bad-field", "active/F781-fields", 4),
			at("error", "ticket.bad-field", "active/F781-fields", 5),
			at("error", "ticket.bad-field", "active/F782-flags", 3),
			at("error", "ticket.bad-field", "active/F789-dated", 3),
			at("error", "ticket.no-front-matter", "active/F783-legacy", 1),
			at("error", "ticket.bad-field", "active/F785-duplicate", 4),
			at("error", "ticket.bad-field", "active/F786-unclosed", 1),
			at("error", "ticket.no-front-matter", "active/F778-job-done", 1),
			at("error", "ticket.no-front-matter", "planned/F787-bare", 1),
			at("warn", "ticket.duplicate-id", "active/F778-job-done", 1),
			at("warn", "ticket.duplicate-id", "done/2026-10/F778-older", 1),
		].sort(),
	);
	for (const item of read.diagnostics) {
		assert.match(item.message, /; fix: \S/);
	}

	const byId = new Map(read.tickets.map((ticket) => [ticket.id, ticket]));
	assert.equal(byId.get("f778")?.path, "spec/features/active/F778-finish-signal/ticket.md");
	// R-061 Decision 11: Picture computes the purpose from the ticket's `## Outcome` itself.
	const f780 = byId.get("f780");
	assert.equal(f780 && withOutcome(f780).purpose, "Adam reads one page.");
	assert.deepEqual(byId.get("f780")?.touches, ["project.viewer", "project.misspelled"]);
	assert.deepEqual(byId.get("f781")?.wrong, { problem: "This is wrong.", on: "2026-10-06" });
	assert.deepEqual([byId.get("f782")?.wrong, byId.get("f783")?.title], [null, "Legacy ticket"]);
	assert.deepEqual(byId.get("f785")?.wrong, { problem: "The context is lost.", on: "2026-10-04" });
});

// A-048: `touches:` is optional and only the Picture module warns of its absence, so a project with Picture off gets no
// warning for it (R-080 Decision 5).
test("the core reader gives no ticket.no-touches for an active ticket without touches", async (t) => {
	const read = await readTickets(await ticketRoot(t));
	assert.deepEqual(
		read.diagnostics.filter((d) => d.code === "ticket.no-touches").map((d) => d.source),
		[],
	);
});

// T-21 (2), R-075 Change 3: a question for the owner is an open request record, so the reader knows no key for it, and
// `limen ticket check` names the keys a ticket may hold instead.
test("T-21: needs-adam and needs-adam-on are unknown ticket fields, each reported at its line with the fix that lists the keys", async (t) => {
	const root = await mkdtemp(join(tmpdir(), "u1-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const folder = join(root, "spec/features/active/F790-asked");
	await mkdir(folder, { recursive: true });
	const ticket =
		"---\nopened: 2026-10-06\nneeds-adam: Keep the atlas?\nneeds-adam-on: 2026-10-05\n---\n# F790 · Asked\n";
	await writeFile(join(folder, "ticket.md"), ticket);
	const read = await readTickets(root);
	const fix = "a ticket's keys are touches, milestone, opened, estimate, started, landed, dropped, wrong, wrong-on";
	assert.deepEqual(
		read.diagnostics.filter(({ level }) => level === "error").map(({ code, line, message }) => [code, line, message]),
		[
			["ticket.bad-field", 3, `unknown ticket field "needs-adam"; fix: remove "needs-adam"; ${fix}`],
			["ticket.bad-field", 4, `unknown ticket field "needs-adam-on"; fix: remove "needs-adam-on"; ${fix}`],
		],
	);
});
