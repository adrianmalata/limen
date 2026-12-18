// The test dataset of test/picture/picture-model.test.ts: map files that reach each check of the model's reader, with
// the tickets and the board that join them. `dataset-model.json` beside it holds the model that R-080's starting commit
// built from them, less its bodies, its schema and the status mark of its board entry, which R-167 removed, so the
// split of the builder is checked on every other field (R-080 Decision 7 (1)).
import type { PictureFile } from "../../../src/picture/picture-model.ts";
import { withOutcome } from "../../../src/picture/picture-model.ts";
import type { BoardEntry } from "../../../src/spec/board.ts";
import { ticketRecords } from "../../../src/spec/tickets.ts";

/** A map file at `source` whose front matter is `fields`, one line each, and whose body is `body`. */
function file(source: string, fields: readonly string[], body = ""): PictureFile {
	return { source, text: ["---", ...fields, "---", body].join("\n") };
}

/** The common fields of a ready file of the `demo` project, with `kind` and `id`. */
const common = (kind: string, id: string) => [
	"schema: architecture-map/1",
	`kind: ${kind}`,
	`id: ${id}`,
	"project: demo",
];

/** An edge of the `demo` project from `from` to `to` by `relation`. */
const edge = (id: string, from: string, to: string, relation: string, body = "") =>
	file(
		`edges/${id}.md`,
		[...common("edge", id), `title: ${id}`, "status: ready", `from: ${from}`, `to: ${to}`, `relation: ${relation}`],
		body,
	);

/** The map's files, in no particular order: the builder sorts them by path. */
export const MAP_FILES: readonly PictureFile[] = [
	file(
		"nodes/demo.md",
		[
			...common("project", "demo"),
			"title: Demo",
			"status: ready",
			"parent: null",
			"revision: 0123456789abcdef0123456789ABCDEF01234567",
			"sources:",
			"  - README.md",
			"  - gone.md",
		],
		"The demo project holds **two** modules. It has a [guide](docs/guide.md).\n\n- item one\n\nowner: team-a\n",
	),
	file(
		"nodes/demo.core.md",
		[
			...common("module", "demo.core"),
			"title: Core",
			"status: partial",
			"parent: demo",
			"sources: src/core.ts",
			"extra: kept",
		],
		"Core reads `config` and writes *state*. A second sentence.\n\n## Notes\n\n```ts\nconst x = 1;\n```\n",
	),
	file(
		"nodes/demo.core.parser.md",
		["kind: module", "id: demo.core.parser", "project: demo", "title: Parser", "status: done", "parent: demo.core"],
		"The parser reads <tags> & entities.\n",
	),
	file(
		"nodes/demo.ui.md",
		[...common("module", "demo.ui"), "title: UI", "status: stub", "parent: demo.nowhere", "sources:", "  - path: x"],
		"The UI draws [a link](javascript:alert) and [another](https://example.com).\n",
	),
	file("nodes/demo.loop-a.md", [
		...common("module", "demo.loop-a"),
		"title: Loop A",
		"status: ready",
		"parent: demo.loop-b",
	]),
	file("nodes/demo.loop-b.md", [
		...common("module", "demo.loop-b"),
		"title: Loop B",
		"status: ready",
		"parent: demo.loop-a",
	]),
	file(
		"nodes/demo.other.md",
		["schema: architecture-map/2", "kind: service", "id: demo.other", "project: other", "parent: demo"],
		"",
	),
	file("nodes/misnamed.md", [...common("module", "demo.misnamed"), "title: Misnamed", "status: ready", "parent: demo"]),
	file("nodes/Bad_Id.md", [...common("module", "Bad_Id"), "title: Bad", "status: ready", "parent: demo"]),
	file("nodes/dup.md", [...common("module", "demo.core"), "title: Duplicate", "status: ready", "parent: demo"]),
	file("nodes/noid.md", [
		"schema: architecture-map/1",
		"kind: module",
		"project: demo",
		"title: No id",
		"status: ready",
	]),
	{ source: "nodes/broken.md", text: "No front matter here.\n" },
	file(
		"nodes/demo.badline.md",
		[...common("module", "demo.badline"), "title: Bad line", "status: ready", "parent: demo", "weird: [a, [b]]"],
		"Body after a bad line.\n",
	),
	file("nodes/demo.edge-in-nodes.md", [...common("edge", "demo.edge-in-nodes"), "title: Lost", "status: ready"]),
	file("nodes/demo.nokind.md", ["schema: architecture-map/1", "id: demo.nokind", "project: demo", "title: No kind"]),
	file("nodes/demo.orphan.md", [...common("module", "demo.orphan"), "title:", "  - one", "status: ready"]),
	file("nodes/demo.project2.md", [
		...common("project", "demo.project2"),
		"title: Two",
		"status: ready",
		"parent: demo",
		"revision: abc",
	]),
	file("nodes/demo.project3.md", [...common("project", "demo.project3"), "title: Three", "status: ready"]),
	file("nodes/sub/deep.md", [...common("module", "demo.deep"), "title: Deep", "status: ready", "parent: demo"]),
	{ source: "README.md", text: "A survey, not a graph file.\n" },
	file("edges/nokind.md", ["schema: architecture-map/1", "id: nokind", "project: demo"]),
	edge("demo.core-calls-ui", "demo.core", "demo.ui", "calls", "Core calls the UI over **HTTP**.\n"),
	edge("demo.contains", "demo.core", "demo.ui", "contains"),
	edge("demo.to-project", "demo.core", "demo", "reads"),
	edge("demo.dangling", "demo.core", "demo.missing", "calls"),
	edge("demo.self", "demo.core", "demo.core", "calls"),
	edge("demo.odd", "demo.ui", "demo.core", "pokes"),
	edge("demo.to-feature", "demo.core", "limen.feature.f002", "calls"),
	file("edges/demo.incomplete.md", [
		...common("edge", "demo.incomplete"),
		"title: Half",
		"status: ready",
		"from: demo.core",
	]),
	file(
		"features/limen.feature.f002.md",
		[
			...common("feature", "limen.feature.f002"),
			"title: Beta",
			"status: ready",
			"touches:",
			"  - demo.core",
			"  - demo.nowhere",
		],
		"Beta crosses the core.\n",
	),
	file("features/demo.badfeature.md", [
		...common("feature", "demo.badfeature"),
		"title: Bad",
		"status: ready",
		"touches: x",
	]),
	file("features/demo.nofeature.md", [...common("feature", "demo.nofeature"), "title: None", "status: ready"]),
	file(
		"journeys/demo.flow.md",
		[
			...common("journey", "demo.flow"),
			"title: Flow",
			"status: ready",
			"steps:",
			"  - demo",
			"  - demo.core",
			"  - demo.gone",
		],
		"1. Start.\n2. Read the core.\n",
	),
	file("journeys/demo.short.md", [
		...common("journey", "demo.short"),
		"title: Short",
		"status: ready",
		"steps:",
		"  - demo",
	]),
];

/** The ticket files that join the map, by their path from the project's root. */
const TICKET_FILES: ReadonlyArray<{ readonly path: string; readonly text: string }> = [
	{
		path: "spec/features/active/F001-alpha/ticket.md",
		text: [
			"---",
			"touches:",
			"  - demo.core",
			"  - demo.missing",
			"opened: 2026-10-01",
			"wrong: The parser drops a comment.",
			"wrong-on: 2026-10-03",
			"---",
			"# F001 · Alpha reads the core",
			"",
			"## Outcome",
			"",
			"The core is read **once**. A second sentence.",
			"",
		].join("\n"),
	},
	{
		path: "spec/features/active/F002-beta/ticket.md",
		text: "---\nopened: 2026-10-02\n---\n# F002 · Beta has no places\n",
	},
	{
		path: "spec/features/done/2026-10/F003-gamma/ticket.md",
		text: "---\ntouches:\n  - demo.core\n  - demo.ui\nopened: 2026-09-20\nlanded: 2026-10-04\n---\n# F003 · Gamma crosses two modules\n",
	},
	{
		path: "spec/features/done/2026-10/F004-delta/ticket.md",
		text: "---\ntouches:\n  - demo.core\n  - demo.core.parser\nlanded: 2026-10-04\n---\n# F004 · Delta stays in the core\n",
	},
	{
		path: "spec/features/planned/F005-epsilon/ticket.md",
		text: "---\nopened: 2026-10-05\n---\n# F005 · Epsilon is planned\n",
	},
	{
		path: "spec/features/active/F006-zeta/ticket.md",
		text: "---\nopened: 2026-10-06\ntouches: demo.core\n---\n# F006 · Zeta writes touches on one line\n",
	},
	{
		path: "spec/features/active/F007-eta/ticket.md",
		text: "---\ntouches:\n  - demo\nopened: 2026-10-07\n---\n# F007 · Eta touches the project\n",
	},
];

/** The board's entries of the tickets, by lower-case number. */
const BOARD: ReadonlyMap<string, BoardEntry> = new Map([["f001", { section: "NOW", line: 5 }]]);

/** The cited paths that exist in the test project's root. */
const EXISTING: ReadonlySet<string> = new Set(["README.md", "src/core.ts"]);

/**
 * What `readPicture` gives the builder for the test dataset with a project root: the map's files, the ticket reader's
 * diagnostics, the tickets with their outcome, the board, and the check of a cited path.
 */
export function mapInput() {
	const read = ticketRecords(TICKET_FILES);
	return {
		files: MAP_FILES,
		diagnostics: read.diagnostics,
		tickets: read.tickets.map(withOutcome),
		board: BOARD,
		exists: (path: string) => EXISTING.has(path),
	};
}

/** A map with no project node: one module of the project `solo`, so the model's project falls back to it. */
export const NO_ROOT_FILES: readonly PictureFile[] = [
	file("nodes/solo.core.md", [
		"schema: architecture-map/1",
		"kind: module",
		"id: solo.core",
		"project: solo",
		"title: Solo",
	]),
];
