/* PL: Test modułu course.mjs (kontrola kursu, D-259 (1)) na napisach i wierszach, bez repozytorium; jeden test
   sprawdza jeden mechanizm (T-29). Pokrywa numerowane zdania `## Vision` (kolejność, luka, powtórzenie, pusta
   sekcja), linię `Vision:` w ticket.md ticketu, który nie jest `done` ani `dropped` (brak, dwie linie, nieznana
   etykieta, `none` bez powodu, linia w bloku kodu; lista etykiet i `none — <powód>` przechodzą, ta druga trafia na
   listę), oraz linię `course:`: znaleziska `fix` zamknięte i otwarte, wpisy `unmeasured` na etap i tickety etapu
   według pierwszego pasującego rodzaju źródeł. Stan: działa. */
// Usage: node --test adrian-rebuild/tools/test-course.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkVisionLines, distance, isFix, visionIds } from "./course.mjs";

const plan = (vision) => `# Plan\n\n## Vision\n\nDerived from taste.md.\n\n${vision}\n\n## Terms\n\nText.\n`;
const NINE = Array.from({ length: 9 }, (_, index) => `- V-${index + 1}: Sentence ${index + 1}.`).join("\n");
const IDS = Array.from({ length: 9 }, (_, index) => `V-${index + 1}`);

const row = (fields) => ({ ID: "R-077", Stage: "8", Sources: "A-045", Status: "planned", ...fields });
const ticketText = (head) => `<!-- PL: Streszczenie. -->\n# R-077 Title\n${head}\n## Problem\nText.\n## Change\n`;
const files = (text, id = "R-077") => new Map([[id, { path: `adrian-rebuild/${id}-x/ticket.md`, text }]]);
const vision = (status, head) => checkVisionLines([row({ Status: status })], files(ticketText(head)), IDS);

const finding = (id, decision) => ({ id, fields: new Map([["Decision", decision]]) });
const entry = (id, measurement) => ({ heading: `2026-12-11 ${id} Title`, id, fields: { Measurement: measurement } });
const UNMEASURED = "unmeasured (plan.md → Measurement: M-02)";
const course = (input) => distance({ tickets: [], findings: [], entries: [], ...input });

test("The numbered sentences of ## Vision are read in order", () => {
	assert.deepEqual(visionIds(plan(NINE)), { ids: IDS, errors: [] });
});

test("A gap in the labels of ## Vision is an error", () => {
	const { errors } = visionIds(plan("- V-1: One.\n- V-3: Three."));
	assert.equal(errors.length, 1);
	assert.match(errors[0], /V-3.*expected V-2.*D-259 \(1\)/);
});

test("A repeated label of ## Vision is an error", () => {
	const { errors } = visionIds(plan("- V-1: One.\n- V-2: Two.\n- V-2: Two again."));
	assert.equal(errors.length, 1);
	assert.match(errors[0], /V-2.*expected V-3.*repeat/);
});

test("A ## Vision without a numbered sentence is an error", () => {
	const { ids, errors } = visionIds(plan("Limen after the rebuild is a harness."));
	assert.deepEqual(ids, []);
	assert.equal(errors.length, 1);
	assert.match(errors[0], /no numbered sentence/);
});

test("A ticket that is not done and has no Vision line is an error that names its file", () => {
	const { errors } = vision("planned", "");
	assert.equal(errors.length, 1);
	assert.match(errors[0], /^adrian-rebuild\/R-077-x\/ticket\.md: .*D-259 \(1\)/);
});

test("A ticket with two Vision lines is an error", () => {
	const { errors } = vision("ready", "Vision: V-1\nVision: V-2");
	assert.equal(errors.length, 1);
	assert.match(errors[0], /2 lines "Vision:/);
});

test("A Vision line with a label that ## Vision does not have is an error", () => {
	const { errors } = vision("active", "Vision: V-2, V-10");
	assert.equal(errors.length, 1);
	assert.match(errors[0], /"V-10"/);
});

test("A Vision line that names one sentence twice is an error", () => {
	const { errors } = vision("active", "Vision: V-1, V-1");
	assert.equal(errors.length, 1);
	assert.match(errors[0], /names "V-1" twice/);
});

test("A Vision line of none without a reason is an error", () => {
	assert.equal(vision("planned", "Vision: none —").errors.length, 1);
	assert.equal(vision("planned", "Vision: none").errors.length, 1);
});

test("A Vision line inside a fenced code block is not the ticket's line", () => {
	const { errors } = vision("planned", "```\nVision: V-N | none — <why>\n```");
	assert.equal(errors.length, 1);
	assert.match(errors[0], /no line/);
});

test("A done ticket without a Vision line is no error", () => {
	assert.deepEqual(vision("done", ""), { errors: [], none: [] });
});

test("A dropped ticket without a Vision line is no error", () => {
	assert.deepEqual(vision("dropped (D-150: cut)", ""), { errors: [], none: [] });
});

test("A ticket without a ticket.md is not checked", () => {
	assert.deepEqual(checkVisionLines([row({ ID: "R-078" })], files(ticketText("")), IDS), { errors: [], none: [] });
});

test("A Vision line that names two sentences passes", () => {
	assert.deepEqual(vision("planned", "Vision: V-2, V-5"), { errors: [], none: [] });
});

test("A Vision line of none with a reason passes and lists its ticket", () => {
	assert.deepEqual(vision("blocked", "Vision: none — the owner's D-204"), { errors: [], none: ["R-077"] });
});

test("A fix finding whose ticket is done is closed", () => {
	const line = course({
		findings: [finding("A-004", "fix — x")],
		tickets: [row({ Sources: "A-004", Status: "done" })],
	});
	assert.match(line, /fix findings 1 closed, 0 open;/);
});

test("A fix finding with a planned ticket is open and listed", () => {
	const tickets = [row({ ID: "R-210", Sources: "A-016", Status: "done" }), row({ ID: "R-202", Sources: "A-016" })];
	assert.match(
		course({ findings: [finding("A-016", "fix — x")], tickets }),
		/fix findings 0 closed, 1 open \(A-016\);/,
	);
});

test("A fix finding named only by a dropped ticket is open", () => {
	const tickets = [row({ Sources: "A-050", Status: "dropped (D-150: cut)" })];
	assert.match(course({ findings: [finding("A-050", "fix — x")], tickets }), /0 closed, 1 open \(A-050\);/);
});

test("A fix finding with a done ticket and a dropped one is closed", () => {
	const tickets = [
		row({ Sources: "A-050", Status: "done" }),
		row({ Sources: "A-050", Status: "dropped (D-150: cut)" }),
	];
	assert.match(course({ findings: [finding("A-050", "fix — x")], tickets }), /1 closed, 0 open;/);
});

test("A fix finding that no ticket names is open", () => {
	assert.match(course({ findings: [finding("A-084", "fix (via A-085) — x")] }), /0 closed, 1 open \(A-084\);/);
});

test("A Decision is a fix when it is fix, fix (via …), fix (removal) or rejected / fix", () => {
	for (const decision of ["fix — x", "fix (via G1) — x", "fix (removal) — x", "rejected / fix — x"]) {
		assert.equal(isFix(decision), true, decision);
	}
	for (const decision of ["accepted-risk (low) — x", "rejected (n/a) — x", undefined]) {
		assert.equal(isFix(decision), false, String(decision));
	}
});

test("An accepted-risk finding is not counted", () => {
	assert.match(course({ findings: [finding("A-090", "accepted-risk (low) — x")] }), /fix findings 0 closed, 0 open;/);
});

test("A rejected / fix finding is counted", () => {
	assert.match(course({ findings: [finding("A-046", "rejected / fix — x")] }), /0 closed, 1 open \(A-046\);/);
});

test("The unmeasured changes are counted in total and per stage of their ticket", () => {
	const tickets = [
		row({ ID: "R-001", Stage: "1" }),
		row({ ID: "R-002", Stage: "1" }),
		row({ ID: "R-150", Stage: "7" }),
	];
	const entries = [entry("R-150", UNMEASURED), entry("R-002", "measured"), entry("R-001", UNMEASURED)];
	assert.match(course({ tickets, entries }), /; unmeasured 2 of 3 changes \(S1 1\/2, S7 1\/1\);/);
});

test("Each kind of a ticket's sources wins over the kinds after it", () => {
	const tickets = [
		row({ ID: "R-001", Stage: "1", Sources: "D-001, T-01, A-090, A-086" }),
		row({ ID: "R-002", Stage: "2", Sources: "D-001, T-01, A-087" }),
		row({ ID: "R-003", Stage: "3", Sources: "E-1, T-01" }),
		row({ ID: "R-004", Stage: "4", Sources: "D-001, E-1" }),
	];
	const line = course({ tickets });
	assert.match(
		line,
		/; 4 tickets by source gate\/finding\/taste\/decision \(S1 1\/0\/0\/0, S2 0\/1\/0\/0, S3 0\/0\/1\/0, S4 0\/0\/0\/1\)$/,
	);
});

test("Every gate-2 source makes a ticket's kind gate", () => {
	const tickets = ["G1.4", "G2", "G4", "§6", "S1+", "H-21"].map((Sources) => row({ Stage: "5", Sources }));
	assert.match(course({ tickets }), /\(S5 6\/0\/0\/0\)$/);
});

test("The distance is one line that starts with course:", () => {
	const line = course({ findings: [finding("A-004", "fix — x")], tickets: [row({ Sources: "A-004" })] });
	assert.match(line, /^course: fix findings /);
	assert.doesNotMatch(line, /\n/);
});
