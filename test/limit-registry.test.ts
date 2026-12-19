// src/limit-registry.ts: T-10's one registry of limits, its generated section of docs/setup.md (A-084), and the places
// and the test each limit names.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { LIMITS, type Proof } from "../src/limit-registry.ts";
import { importsOf } from "./imports.ts";

const PACKAGE = fileURLToPath(new URL("..", import.meta.url));
/** The page whose section the registry generates, and the markers around that section. */
const SETUP = "docs/setup.md";
const BEGIN = "<!-- limits:begin -->\n";
const END = "<!-- limits:end -->";

/** The text of the file at `path` in the package. */
function packageFile(path: string): string {
	return readFileSync(join(PACKAGE, path), "utf8");
}

// A-084: test/doc-sections.test.ts compares the limits section with the list the registry generates, laid out within
// the line width (src/doc-sections.ts); this file keeps its place and the list's items.
test("the limits section of docs/setup.md holds one item per limit of the registry, in its order", () => {
	const docs = packageFile(SETUP);
	const section = docs.slice(docs.indexOf(BEGIN) + BEGIN.length, docs.indexOf(END));
	const items = section.split("\n").filter((line) => line.startsWith("- "));
	assert.deepEqual(
		items.map((line) => /^- `([^`]+)`/.exec(line)?.[1]),
		LIMITS.map(({ id }) => id),
	);
});

test("the limits section of docs/setup.md stands under ### Limit registry, the heading after ### Limits file", () => {
	const headings = packageFile(SETUP)
		.split("\n")
		.filter((line) => line.startsWith("#") || line === END.trim());
	const file = headings.indexOf("### Limits file");
	assert.deepEqual(headings.slice(file, file + 3), ["### Limits file", "### Limit registry", END]);
});

test("the ids of the limits are unique and in the form a template's limit mark names", () => {
	const ids = LIMITS.map(({ id }) => id);
	assert.deepEqual(
		{
			repeated: ids.filter((id, index) => ids.indexOf(id) !== index),
			malformed: ids.filter((id) => !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id)),
		},
		{ repeated: [], malformed: [] },
	);
});

/** The titles of the tests of the test file at `path`: the quoted or template first argument of each `test(` call. */
function testTitles(path: string): string[] {
	return [...packageFile(path).matchAll(/\btest\(\s*(["'`])((?:\\.|(?!\1)[^\\])*)\1/g)].map((found) => found[2] ?? "");
}

/** Each test a limit names: its one, or each of its places' own. */
const proofsOf = (proof: Proof | readonly Proof[]): readonly Proof[] => ("file" in proof ? [proof] : proof);

// T-10 Check: "a test per registry limit (exit code 1 with a message)".
test("T-10: every limit names a test file that holds a test whose title holds the limit's fragment", () => {
	const missing = LIMITS.flatMap(({ id, test: proof }) =>
		proofsOf(proof)
			.filter(
				({ file, title }) => !existsSync(join(PACKAGE, file)) || !testTitles(file).some((one) => one.includes(title)),
			)
			.map(({ file, title }) => `${id}: ${file}: ${title}`),
	);
	assert.deepEqual(missing, []);
});

/** The module path of src/limit-registry.ts, as a file of src/, hook/ or seat/ imports it. */
const REGISTRY_MODULE = /^(?:\.\.?\/)+(?:src\/)?limit-registry\.ts$/;
/** The registry's functions that read a limit's value by its id. */
const READERS = new Set(["limitValue", "limitMilliseconds"]);

/**
 * What the code of a place's file holds, read through its syntax tree, so that a comment holds none of it: the modules
 * it imports, the ids its calls of the registry's readers give, the functions and constants it declares, and its
 * string literals.
 */
type PlaceCode = {
	readonly modules: readonly string[];
	readonly reads: ReadonlySet<string>;
	readonly declared: ReadonlySet<string>;
	readonly strings: ReadonlySet<string>;
};

/** The code of the file `path` whose text is `text`. */
function placeCode(path: string, text: string): PlaceCode {
	const reads = new Set<string>();
	const declared = new Set<string>();
	const strings = new Set<string>();
	const visit = (node: ts.Node): void => {
		if (ts.isStringLiteral(node)) {
			strings.add(node.text);
		} else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && READERS.has(node.expression.text)) {
			const [first] = node.arguments;
			if (first !== undefined && ts.isStringLiteral(first)) {
				reads.add(first.text);
			}
		} else if (
			(ts.isFunctionDeclaration(node) || ts.isVariableDeclaration(node)) &&
			node.name &&
			ts.isIdentifier(node.name)
		) {
			declared.add(node.name.text);
		}
		ts.forEachChild(node, visit);
	};
	visit(ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS));
	return { modules: importsOf(path, text).map(({ module }) => module ?? ""), reads, declared, strings };
}

const PARSED = new Map<string, PlaceCode>();
/** The code of the package's file `path`, parsed once for every limit that names it. */
function packageCode(path: string): PlaceCode {
	const code = PARSED.get(path) ?? placeCode(path, packageFile(path));
	PARSED.set(path, code);
	return code;
}

/** What is wrong with the place `path` and `at` that the limit `id` names, whose code is `code`: none, or each fault. */
function placeFaults(id: string, path: string, at: string, code: PlaceCode): string[] {
	return [
		code.modules.some((module) => REGISTRY_MODULE.test(module)) ? "" : "imports no src/limit-registry.ts",
		code.reads.has(id) ? "" : `reads no limit "${id}"`,
		code.declared.has(at) ? "" : `declares no ${at}`,
	]
		.filter(Boolean)
		.map((fault) => `${id}: ${path}: ${fault}`);
}

// T-25: a value exists once, so each place reads it from its entry.
test("T-10: every place a limit names exists, imports src/limit-registry.ts, reads the limit by its id and declares the named function or constant", () => {
	const faults = LIMITS.flatMap(({ id, enforcedAt }) =>
		enforcedAt.flatMap(({ path, at }) =>
			existsSync(join(PACKAGE, path))
				? placeFaults(id, path, at, packageCode(path))
				: [`${id}: ${path} does not exist`],
		),
	);
	assert.deepEqual(faults, []);
});

// R-160 review round 2: a comment that names the id is no read, so a place whose code lost its read still fails.
test("a place whose file names a limit's id only in comments, and its import and its constant only there, has three faults", () => {
	const text = [
		'// import { limitValue } from "../limit-registry.ts";',
		'/** Was `limitValue("demo-lines")`; const LINES = 20 is the bound now. */',
		"const lines = 20;",
		"",
	].join("\n");
	assert.deepEqual(placeFaults("demo-lines", "src/demo.ts", "LINES", placeCode("src/demo.ts", text)), [
		"demo-lines: src/demo.ts: imports no src/limit-registry.ts",
		'demo-lines: src/demo.ts: reads no limit "demo-lines"',
		"demo-lines: src/demo.ts: declares no LINES",
	]);
});

test("each limit's source is a rule of taste or a finding of the audit", () => {
	const faults = LIMITS.filter(({ source }) => !/^(?:T-\d{2}|A-\d{3})$/.test(source)).map(
		({ id, source }) => `${id}: source ${source}`,
	);
	assert.deepEqual(faults, []);
});

// A-015 L1, R-069: the review rounds of a ticket are a limit of the registry, 3 by default, which the owner's
// maxReviewRounds sets, enforced where a review, a repair or a continue of the ticket starts.
test("the registry holds review-rounds, 3 rounds, enforced by requireRoundLeft of src/job/rounds.ts, set by maxReviewRounds", () => {
	const entry = LIMITS.find(({ id }) => id === "review-rounds");
	assert.deepEqual(
		[entry?.value, entry?.unit, entry?.enforcedAt, entry?.source, entry?.ownerKey],
		[3, "rounds", [{ path: "src/job/rounds.ts", at: "requireRoundLeft" }], "A-015", "maxReviewRounds"],
	);
});

// T-24, T-10: the label is cut where it is built, the one builder of src/job/label.ts, to 40 characters (R-067).
test("the registry holds label-characters, 40 characters, enforced by jobLabel of src/job/label.ts", () => {
	const entry = LIMITS.find(({ id }) => id === "label-characters");
	assert.deepEqual(
		[entry?.value, entry?.unit, entry?.enforcedAt, entry?.source],
		[40, "characters", [{ path: "src/job/label.ts", at: "jobLabel" }], "T-24"],
	);
});

// R-219 Decision 3: ticket new --estimate lists as many closed tickets as the board's Proven names (T-23).
test("the registry holds estimate-tickets, 10 tickets, enforced by ESTIMATE_TICKETS of src/spec/ticket-folders.ts", () => {
	const entry = LIMITS.find(({ id }) => id === "estimate-tickets");
	assert.deepEqual(
		[entry?.value, entry?.unit, entry?.enforcedAt, entry?.source],
		[10, "tickets", [{ path: "src/spec/ticket-folders.ts", at: "ESTIMATE_TICKETS" }], "T-10"],
	);
});

// R-200 Change 3, Decision 9: the research question's limits, each where the scanner or the folder's name applies it.
test("the registry holds the research question's four limits, each with its value, unit and place in src/research/", () => {
	const ids = ["research-question-characters", "research-random-characters", "research-random-bits"];
	const entries = [...ids, "research-slug-characters"].map((id) => LIMITS.find((limit) => limit.id === id));
	assert.deepEqual(
		entries.map((entry) => [entry?.value, entry?.unit, entry?.enforcedAt.map(({ path }) => path)]),
		[
			[2000, "characters", ["src/research/scanner.ts"]],
			[20, "characters", ["src/research/scanner.ts"]],
			[3.5, "bits", ["src/research/scanner.ts"]],
			[40, "characters", ["src/research/requests.ts"]],
		],
	);
});

// R-201 Decision 2: a file of the spool larger than this is no request of the submit, so the research scan's reader
// takes no more of it.
test("the registry holds research-request-bytes, 16,384 bytes, enforced by REQUEST_BYTES of src/research/requests.ts", () => {
	const entry = LIMITS.find(({ id }) => id === "research-request-bytes");
	assert.deepEqual(
		[entry?.value, entry?.unit, entry?.enforcedAt, entry?.source],
		[16_384, "bytes", [{ path: "src/research/requests.ts", at: "REQUEST_BYTES" }], "T-10"],
	);
});

// R-210 Decision 5: a route's timeout has no upper bound, so the runner unit's bound is a limit that the unit and the
// runner's launch refusal read alike; an end file the engine's unit can write is read no further than its cap.
test("the registry holds research-run-minutes, 180 minutes, for the runner's unit and its launch, and research-end-bytes, 1 MiB, for its end file", () => {
	const entries = ["research-run-minutes", "research-end-bytes"].map((id) => LIMITS.find((limit) => limit.id === id));
	assert.deepEqual(
		entries.map((entry) => [entry?.value, entry?.unit, entry?.enforcedAt]),
		[
			[
				180,
				"minutes",
				[
					{ path: "seat/units.ts", at: "RUN_BOUND_SECONDS" },
					{ path: "src/research/engine-run.ts", at: "RUN_BOUND_MS" },
				],
			],
			[1_048_576, "bytes", [{ path: "src/research/runs.ts", at: "RUN_FILE_BYTES" }]],
		],
	);
});

// R-211 Change 4, Decision 3: the research fetch's four caps, each enforced where the fetch keeps a source, and the
// byte cap where the reader reads one too.
test("the registry holds the research fetch's four limits, each with its value, unit and place in src/research/", () => {
	const ids = ["research-sources", "research-source-bytes", "research-fetch-seconds", "research-fetch-hops"];
	const entries = ids.map((id) => LIMITS.find((limit) => limit.id === id));
	const fetch = (at: string) => ({ path: "src/research/fetch.ts", at });
	assert.deepEqual(
		entries.map((entry) => [entry?.value, entry?.unit, entry?.enforcedAt, entry?.source]),
		[
			[20, "sources", [fetch("SOURCES")], "T-10"],
			[5_242_880, "bytes", [fetch("SOURCE_BYTES"), { path: "src/research/runs.ts", at: "SOURCE_BYTES" }], "T-10"],
			[60, "seconds", [fetch("KEY_MS")], "T-10"],
			[5, "redirects", [fetch("HOPS")], "T-10"],
		],
	);
});

// R-210 Decision 6, D-251 (13): the runner's unit hides the published copy's limits file, so the runner reads the
// registry's tool cap and its 80 % steer.
// R-202 Change 9, B10 (a), B14: a guessed citation's reason in a filed header, and how long the research state keeps a
// question's results and refusal.
test("the registry holds research-reason-characters, 200 characters, for the filed headers, and research-results-days, 14 days, for the scan's prune", () => {
	const entries = ["research-reason-characters", "research-results-days"].map((id) =>
		LIMITS.find((limit) => limit.id === id),
	);
	assert.deepEqual(
		entries.map((entry) => [entry?.value, entry?.unit, entry?.enforcedAt]),
		[
			[200, "characters", [{ path: "src/job/filing.ts", at: "REASON_CHARACTERS" }]],
			[14, "days", [{ path: "seat/research-account.ts", at: "RESULTS_MS" }]],
		],
	);
});

test("deadline-steer-percent and tool-calls name the research runner as a place beside the job's wrapper", () => {
	const places = ["deadline-steer-percent", "tool-calls"].map((id) =>
		LIMITS.find((limit) => limit.id === id)?.enforcedAt.map(({ path }) => path),
	);
	assert.deepEqual(places, [
		["src/runtime/wrapper.ts", "src/research/engine-run.ts"],
		["src/runtime/wrapper.ts", "src/research/engine-run.ts"],
	]);
});

// R-206 Change 5, T-16: the lead hears a group by the project's wake, a custom message, so no Herdr prompt reaches it,
// and no limit of such a prompt's request is left.
test("the registry holds no herdr-request-bytes, since no Herdr prompt reaches a group's lead", () => {
	assert.equal(
		LIMITS.find(({ id }) => id === "herdr-request-bytes"),
		undefined,
	);
});

// R-207, D-042: a team's job holds its run open while a worker of its team runs, bounded by its deadline, so no command
// waits and no limit of a member's wait is left.
test("the registry holds no limit of a member's group wait, which went with the command", () => {
	assert.deepEqual(
		LIMITS.filter(({ id }) => id.startsWith("group-wait")).map(({ id }) => id),
		[],
	);
});

test("a limit with an owner key has a place that reads that key of the project's limits file", () => {
	const faults = LIMITS.filter(
		({ ownerKey, enforcedAt }) =>
			ownerKey !== undefined && !enforcedAt.some(({ path }) => packageCode(path).strings.has(ownerKey)),
	).map(({ id, ownerKey }) => `${id}: no place reads ${ownerKey}`);
	assert.deepEqual(faults, []);
});
