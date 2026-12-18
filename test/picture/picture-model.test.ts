// src/picture/picture-model.ts: the map's model holds record data only, with its summaries, its pins of the owner's open
// requests, and the warning of an active ticket that names no place.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { buildModel, checkTickets } from "../../src/picture/picture-model.ts";
import { ticketRecords } from "../../src/spec/tickets.ts";
import { MAP_FILES, mapInput, NO_ROOT_FILES } from "./picture-model/map-dataset.ts";

/** A place of kind module whose body is `body`. */
function place(body: string) {
	const text = ["---", "id: long", "kind: module", "project: p", "title: Long", "status: stub", "---", body, ""];
	return { source: "nodes/long.md", text: text.join("\n") };
}

/** The words word0 to word<count - 1>, one space between each two. */
const words = (count: number) => Array.from({ length: count }, (_, index) => `word${index}`).join(" ");

// word0 to word29 take 199 characters, so the cut ends at the space before word29.
test("a place's summary is its body's first sentence, cut at a word to at most 200 characters with an ellipsis", () => {
	const [node] = buildModel({ files: [place(`${words(60)}. A second sentence.`)] }).nodes;
	assert.equal(node?.summary, `${words(29)}…`);
});

test("a node's, an edge's and the project node's body hold their Markdown, and no key of the model names HTML", () => {
	const model = buildModel({ files: MAP_FILES });
	const core = model.nodes.find((node) => node.id === "demo.core");
	const calls = model.edges.find((edge) => edge.id === "demo.core-calls-ui");
	assert.deepEqual(
		[core?.body, calls?.body, model.project.description],
		[
			"Core reads `config` and writes *state*. A second sentence.\n\n## Notes\n\n```ts\nconst x = 1;\n```\n",
			"Core calls the UI over **HTTP**.\n",
			"The demo project holds **two** modules. It has a [guide](docs/guide.md).\n\n- item one\n",
		],
	);
	assert.doesNotMatch(JSON.stringify(model), /html":/i);
});

// R-167: the generated board holds no status mark, so a work item's board entry is its section and line alone.
test("the model's schema is architecture-map-model/5, the shape whose board entries hold no status mark", () => {
	assert.equal(buildModel({ files: MAP_FILES }).schema, "architecture-map-model/5");
});

test("each open request that names a ticket of the model gives a requests pin, newest first, and a requested day item", () => {
	const requests = [
		{ ticket: "F001", asked: "2026-10-08T07:00:00.000Z", question: "Does the core keep comments?" },
		{ ticket: "F003", asked: "2026-10-09T08:00:00.000Z", question: "Which port does the UI use?" },
	];
	const model = buildModel({ ...mapInput(), requests });
	assert.deepEqual(model.pins.requests, [
		{ work: "f003", date: "2026-10-09", text: "Which port does the UI use?", scope: "2 places in 2 modules" },
		{ work: "f001", date: "2026-10-08", text: "Does the core keep comments?", scope: "Core" },
	]);
	assert.deepEqual(
		model.days.filter((day) => day.date >= "2026-10-08"),
		[
			{ date: "2026-10-09", items: [{ work: "f003", kind: "requested", text: "Which port does the UI use?" }] },
			{ date: "2026-10-08", items: [{ work: "f001", kind: "requested", text: "Does the core keep comments?" }] },
		],
	);
});

test("an open request that names no ticket of the model gives no pin and no day item", () => {
	const requests = [{ ticket: "F999", asked: "2026-10-09T08:00:00.000Z", question: "Is this kept?" }];
	const model = buildModel({ ...mapInput(), requests });
	assert.deepEqual([model.pins.requests, model.days.some((day) => day.date === "2026-10-09")], [[], false]);
});

/** The tickets of the checks below: two active ones without places, a planned one, and an active one with a place. */
const CHECKED = ticketRecords([
	{ path: "spec/features/active/F010-bare/ticket.md", text: "---\nopened: 2026-10-06\n---\n# F010 · Bare\n" },
	{
		path: "spec/features/active/F011-inline/ticket.md",
		text: "---\nopened: 2026-10-06\ntouches: demo.core\n---\n# F011 · Inline\n",
	},
	{ path: "spec/features/planned/F012-later/ticket.md", text: "---\nopened: 2026-10-06\n---\n# F012 · Later\n" },
	{
		path: "spec/features/active/F013-placed/ticket.md",
		text: "---\ntouches:\n  - demo.core\n  - demo.gone\n---\n# F013 · Placed\n",
	},
]).tickets;

test("checkTickets warns ticket.no-touches for an active ticket without touches, at its touches key or line 1, and not for a planned one", () => {
	const message = 'active ticket has no touches; fix: add a "touches:" block with verified map place ids when known';
	const found = checkTickets(CHECKED, new Set(["demo.core", "demo.gone"]));
	assert.deepEqual(
		found.map((d) => [d.level, d.code, d.source, d.line, d.message]),
		[
			["warn", "ticket.no-touches", "spec/features/active/F010-bare/ticket.md", 1, message],
			["warn", "ticket.no-touches", "spec/features/active/F011-inline/ticket.md", 3, message],
		],
	);
});

test("checkTickets reports a place the map lacks as ticket.unknown-touch at its list item", () => {
	const found = checkTickets(CHECKED, new Set(["demo.core"])).filter((d) => d.code === "ticket.unknown-touch");
	assert.deepEqual(
		found.map((d) => [d.level, d.source, d.line]),
		[["error", "spec/features/active/F013-placed/ticket.md", 4]],
	);
});

/**
 * A key of the model that R-080 changed, none of which the golden holds: a body or the project's description, under the
 * name R-080's starting commit gave it or the one it has now, the schema, and the requests.
 */
const CHANGED = /^(?:body|description)|^(?:schema|requests)$/;

/** `value` as plain data, without each key `CHANGED` matches at any depth. */
function unchanged(value: unknown): unknown {
	return JSON.parse(JSON.stringify(value, (key, field) => (CHANGED.test(key) ? undefined : field)));
}

// R-080 Decision 7 (1): the builder and the record reader were split, so their models of the test datasets stay those
// of R-080's starting commit, which `dataset-model.json` holds, on every field R-080 did not change; R-167 took the
// status mark out of its board entry, as out of the model's, and R-260 renamed the root node's kind and its diagnostics
// after T-18's word, project.
test("the models of the test datasets hold what R-080's starting commit built, on every field but the bodies, the schema, the requests and the board's status mark", async () => {
	const golden: unknown = JSON.parse(
		await readFile(new URL("picture-model/dataset-model.json", import.meta.url), "utf8"),
	);
	const models = {
		mapped: buildModel(mapInput()),
		rootless: buildModel({ files: NO_ROOT_FILES, now: new Date("2026-10-08T12:34:56.789Z") }),
	};
	assert.deepEqual(unchanged(models), golden);
});
