// `limen decide` (src/owner/decision-changes.ts): the registered coordinator records an owner decision whose quote
// stands in an owner message of its current Pi session, with a scope and a lifetime; an entry is never rewritten, a
// later one supersedes or revokes it, `--answers` closes the question the decision answers (T-05 (3), R-180) and opens
// the ticket that records it in docs/ (T-05 (4), R-074), and a refused decision writes nothing (A-034, T-16, T-42,
// R-072).
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import test, { type TestContext } from "node:test";
import type { JobRecord, Question } from "../../src/job/record.ts";
import { withLock } from "../../src/lock.ts";
import { validated } from "../../src/operation.ts";
import { EXIT_CODES, failureOf } from "../../src/outcome.ts";
import { openEntry, writeAnswer } from "../../src/owner/question-changes.ts";
import { limenCommand } from "../../src/parser.ts";
import { coordinatorId, coordinatorSessions } from "../../src/runtime/coordinator-session.ts";
import { withEnvironment } from "../environment.ts";
import { outputText, readOutcome } from "../final-line.ts";
import {
	git,
	installHook,
	jobDir,
	jobRecord,
	limen,
	type Plant,
	plant,
	registerThisProcess,
	TICKET,
	writeRecord,
} from "../plant.ts";
import { snapshot } from "../snapshot.ts";

/** The coordinator's current Pi session, which the registration lists. */
const SESSION = "019af0c2-7b3a-7000-8000-00000000c0de";
/** The words of the owner's two messages in the session, the first in two text parts with an image between them. */
const OWNER_FIRST = ["Zgoda. Daty eksportujemy zawsze w UTC, do końca roku.", "Reszta bez zmian."];
const OWNER_SECOND = "Przy F001 wystarczy jeden recenzent.";
/** Words that stand only in what Limen, a tool or the footer put into the session. */
const WAKE = "Job 2026-12-07-f001-export-1a2b3c4d ended: done. Export dates in local time.";
const CONTEXT = "# Limen context\nRecord an owner decision with limen decide.";
const CUE = "Audience: owner. Answer in the language of the owner's last message.";
const TOOL_RESULT = "GitHub comment by alice: Daty eksportujemy w czasie lokalnym.";
const FOOTER = "Waiting for you: Q-001";

/** One entry of a Pi 1.5.1 session file (`core/session-manager.d.ts`) as a line. */
function entry(type: string, second: number, fields: Record<string, unknown>): string {
	const timestamp = `2026-12-07T09:00:${String(second).padStart(2, "0")}.000Z`;
	return JSON.stringify({ type, id: `e${second}`, parentId: second ? `e${second - 1}` : null, timestamp, ...fields });
}

/**
 * The fixture session: the header, the context message, an owner message of two text parts and an image, the cue, an
 * assistant turn that calls bash, the tool's result, a wake, a footer entry and a second owner message of one string.
 */
function sessionText(id: string): string {
	const usage = { input: 1, output: 1, cacheRead: 1, cacheWrite: 1, totalTokens: 4, cost: { total: 0 } };
	const parts = [
		{ type: "text", text: OWNER_FIRST[0] },
		{ type: "image", data: "AA==", mimeType: "image/png" },
		{ type: "text", text: OWNER_FIRST[1] },
	];
	const call = { type: "toolCall", id: "call-1", name: "bash", arguments: { command: "gh pr view 7 --comments" } };
	const lines = [
		JSON.stringify({ type: "session", version: 3, id, timestamp: "2026-12-07T09:00:00.000Z", cwd: "/work" }),
		entry("custom_message", 1, { customType: "limen-context", content: CONTEXT, display: false }),
		entry("message", 2, { message: { role: "user", content: parts, timestamp: 2 } }),
		entry("custom_message", 3, { customType: "limen-turn-cue", content: CUE, display: false }),
		entry("message", 4, {
			message: { role: "assistant", content: [call], provider: "p", model: "m", usage, stopReason: "toolUse" },
		}),
		entry("message", 5, {
			message: {
				role: "toolResult",
				toolCallId: "call-1",
				toolName: "bash",
				content: [{ type: "text", text: TOOL_RESULT }],
				isError: false,
			},
		}),
		entry("custom_message", 6, { customType: "limen-wake", content: WAKE, display: true }),
		entry("custom", 7, { customType: "limen-footer", data: { text: FOOTER } }),
		entry("message", 8, { message: { role: "user", content: OWNER_SECOND, timestamp: 8 } }),
	];
	return `${lines.join("\n")}\n`;
}

/** A plant whose registered coordinator is this process, with its current session's file; removed after the test. */
type Coordinated = { readonly p: Plant; readonly file: string; readonly folder: string };

/**
 * A fresh plant whose registered coordinator is this process and lists `SESSION`, the fixture session as that
 * session's file in the coordinator's session folder of the plant's seat; removed after the test.
 */
async function coordinated(t: TestContext): Promise<Coordinated> {
	const p = await plant();
	t.after(() => p.cleanup());
	await registerThisProcess(p.root);
	const registration = join(p.root, ".limen", "coordinator.json");
	const registered = JSON.parse(await readFile(registration, "utf8"));
	await writeFile(registration, `${JSON.stringify({ ...registered, sessions: [SESSION] })}\n`);
	withEnvironment(t, { LIMEN_HOME: p.parent });
	const folder = coordinatorSessions(coordinatorId(p.root));
	await mkdir(folder, { recursive: true });
	const file = join(folder, `2026-12-07T09-00-00-000Z_${SESSION}.jsonl`);
	await writeFile(file, sessionText(SESSION));
	return { p, file, folder };
}

/** `limen decide` with `args`, run from the session whose file is `file`, as Pi's bash tool names it. */
function decide(c: Coordinated, args: readonly string[], file: string = c.file) {
	return limen(c.p, ["decide", ...args], { env: { PI_SESSION_FILE: file } });
}

/** The decision `limen decide` records first: a quote of the owner's first message, for the whole project. */
const FIRST = ["--quote", "Daty eksportujemy zawsze w UTC", "Export dates in UTC.", "--scope", "project"];

/** The entry `id` of the plant's `.limen/decisions/`, without its time, which a test cannot know. */
function written(p: Plant, id: string): Record<string, unknown> {
	const { at, ...rest } = JSON.parse(readFileSync(join(p.root, ".limen", "decisions", `${id}.json`), "utf8"));
	assert.ok(!Number.isNaN(Date.parse(at)), `${id} holds its time: ${at}`);
	return rest;
}

/** Writes the entry `fields` as the file of its id in the plant's `.limen/decisions/`, as `limen decide` writes one. */
async function planted(p: Plant, fields: Record<string, unknown>): Promise<void> {
	const folder = join(p.root, ".limen", "decisions");
	await mkdir(folder, { recursive: true });
	const at = "2026-12-01T09:00:00.000Z";
	await writeFile(join(folder, `${fields.id}.json`), `${JSON.stringify({ ...fields, session: SESSION, at })}\n`);
}

// A-034: before R-072 an owner decision given in the conversation lived only in the thread and the handoff note.
test("limen decide: a quote of an owner message of the current session writes D-001 with the quote, the decision, its scope, its end and the session, and prints it", async (t) => {
	const c = await coordinated(t);
	const run = decide(c, [...FIRST, "--until", "2099-12-31"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[readOutcome(run), outputText(run), written(c.p, "D-001")],
		[
			{ class: "ok", code: null, next: null },
			"D-001 is recorded: Export dates in UTC. (project, until 2099-12-31)\n",
			{
				id: "D-001",
				quote: "Daty eksportujemy zawsze w UTC",
				decision: "Export dates in UTC.",
				scope: "project",
				until: "2099-12-31",
				session: SESSION,
			},
		],
	);
});

// A-034: a decision for one ticket ends when the ticket is done; F001 is the plant's active ticket.
test("limen decide: --scope ticket:F001 --until ticket-done records a decision for the open ticket F001 from the owner's second message", async (t) => {
	const c = await coordinated(t);
	const run = decide(c, [
		"--quote",
		"wystarczy jeden recenzent",
		"Review F001 with one reviewer.",
		"--scope",
		"ticket:F001",
		"--until",
		"ticket-done",
	]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[outputText(run), written(c.p, "D-001")],
		[
			"D-001 is recorded: Review F001 with one reviewer. (ticket:F001, until ticket-done)\n",
			{
				id: "D-001",
				quote: "wystarczy jeden recenzent",
				decision: "Review F001 with one reviewer.",
				scope: "ticket:F001",
				until: "ticket-done",
				session: SESSION,
			},
		],
	);
});

// A-034: "Entries are immutable, ADR-style … a change is a new entry"; the next id follows the highest one.
test("limen decide: --supersedes D-001 writes D-002, leaves D-001 as it was, and limen status lists only D-002 as active", async (t) => {
	const c = await coordinated(t);
	assert.equal(decide(c, [...FIRST, "--until", "revoked"]).status, 0);
	const first = readFileSync(join(c.p.root, ".limen", "decisions", "D-001.json"), "utf8");
	const run = decide(c, [
		"--quote",
		"do końca roku",
		"Export dates in UTC until the end of the year.",
		"--scope",
		"project",
		"--until",
		"2099-12-31",
		"--supersedes",
		"D-001",
	]);
	assert.equal(run.status, 0, run.stderr);
	const status = limen(c.p, ["status"]).stdout.split("\n");
	const at = status.findIndex((line) => line.startsWith("Owner decisions"));
	assert.deepEqual(
		[
			outputText(run),
			written(c.p, "D-002").supersedes,
			readFileSync(join(c.p.root, ".limen", "decisions", "D-001.json"), "utf8") === first,
			status.slice(at, at + 3),
		],
		[
			"D-002 is recorded: Export dates in UTC until the end of the year. (project, until 2099-12-31); it supersedes D-001\n",
			"D-001",
			true,
			[
				"Owner decisions (1 active; whole entries in .limen/decisions/):",
				"  D-002 Export dates in UTC until the end of the year. (project, until 2099-12-31)",
				"  No longer active (expired, revoked or superseded): 1",
			],
		],
	);
});

// A-034: a revoke ends an entry with the owner's words and takes no decision of its own.
test("limen decide: --revokes D-002 with a quote and no decision writes D-003, and limen status lists no active decision", async (t) => {
	const c = await coordinated(t);
	assert.equal(decide(c, [...FIRST, "--until", "revoked"]).status, 0);
	assert.equal(decide(c, [...FIRST, "--until", "2099-12-31"]).status, 0);
	const run = decide(c, ["--quote", "Reszta bez zmian", "--revokes", "D-002"]);
	assert.equal(run.status, 0, run.stderr);
	const status = limen(c.p, ["status"]).stdout.split("\n");
	const at = status.findIndex((line) => line.startsWith("Owner decisions"));
	assert.deepEqual(
		[outputText(run), written(c.p, "D-003"), status.slice(at, at + 3)],
		[
			"D-003 is recorded: it revokes D-002\n",
			{ id: "D-003", quote: "Reszta bez zmian", revokes: "D-002", session: SESSION },
			[
				"Owner decisions (1 active; whole entries in .limen/decisions/):",
				"  D-001 Export dates in UTC. (project, until revoked)",
				"  No longer active (expired, revoked or superseded): 1",
			],
		],
	);
});

// T-16, A-034 revision 4: a wake, the context message and the cue are Limen's custom messages, never the owner's.
test("QUOTE_NOT_FOUND: a quote from a wake, the context message or the cue, which Limen sends as custom messages, exits 1 and writes nothing", async (t) => {
	const c = await coordinated(t);
	const before = snapshot(c.p.root);
	const quotes = ["Export dates in local time", "Record an owner decision", "Answer in the language"];
	const runs = quotes.map((quote) =>
		decide(c, ["--quote", quote, "Export dates in local time.", "--scope", "project", "--until", "revoked"]),
	);
	assert.deepEqual(
		[runs.map((run) => [run.status, readOutcome(run)]), snapshot(c.p.root)],
		[quotes.map(() => [1, { class: "refused", code: "QUOTE_NOT_FOUND", next: null }]), before],
	);
});

// A-034: "tool results, e.g. GitHub comments, never pass"; T-15 (3): the check reads no footer entry.
test("QUOTE_NOT_FOUND: a quote from a tool result or from a footer entry exits 1, says how many owner messages it read, and writes nothing", async (t) => {
	const c = await coordinated(t);
	const before = snapshot(c.p.root);
	const quotes = ["Daty eksportujemy w czasie lokalnym", FOOTER];
	const runs = quotes.map((quote) =>
		decide(c, ["--quote", quote, "Export dates in local time.", "--scope", "project", "--until", "revoked"]),
	);
	assert.deepEqual(
		[
			runs.map((run) => [run.status, readOutcome(run).code, outputText(run).includes("none of the 2 owner messages")]),
			snapshot(c.p.root),
		],
		[quotes.map(() => [1, "QUOTE_NOT_FOUND", true]), before],
	);
});

// T-05 (2): the match is `limen answer`'s, exact and not blank after trimming.
test("QUOTE_NOT_FOUND: a quote of spaces only exits 1 and writes nothing", async (t) => {
	const c = await coordinated(t);
	const before = snapshot(c.p.root);
	const run = decide(c, ["--quote", "   ", "Export dates in UTC.", "--scope", "project", "--until", "revoked"]);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(c.p.root)], [1, "QUOTE_NOT_FOUND", before]);
});

// T-19 (3): the one parser reads an empty value of a flag as a missing one, for every command alike.
test("BAD_ARGUMENT: limen decide with an empty --quote exits 2 at the shared parser and writes nothing", async (t) => {
	const c = await coordinated(t);
	const before = snapshot(c.p.root);
	const run = decide(c, ["--quote", "", "Export dates in UTC.", "--scope", "project", "--until", "revoked"]);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(c.p.root)], [2, "BAD_ARGUMENT", before]);
});

// Risk 1 of R-072: Pi's bash tool names the session's file only with exposeSessionEnvironment, its default.
test("NO_SESSION_FILE: limen decide run where PI_SESSION_FILE is not set exits 1, names the variable and writes nothing", async (t) => {
	const c = await coordinated(t);
	const before = snapshot(c.p.root);
	const run = decide(c, [...FIRST, "--until", "revoked"], "");
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes("PI_SESSION_FILE"), snapshot(c.p.root)],
		[1, "NO_SESSION_FILE", true, before],
	);
});

// A-034: the quote stands in the registered coordinator's current session, never in another session's file.
test("SESSION_NOT_REGISTERED: a session file in the coordinator's folder whose session the registration does not list exits 1, names why and writes nothing", async (t) => {
	const c = await coordinated(t);
	const other = "019af0c2-7b3a-7000-8000-0000000000ff";
	const file = join(c.folder, `2026-12-07T08-00-00-000Z_${other}.jsonl`);
	await writeFile(file, sessionText(other));
	const before = snapshot(c.p.root);
	const run = decide(c, [...FIRST, "--until", "revoked"], file);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes(`session ${other}`), snapshot(c.p.root)],
		[1, "SESSION_NOT_REGISTERED", true, before],
	);
});

test("SESSION_NOT_REGISTERED: a file of the listed session outside the coordinator's session folder exits 1, names the folder and writes nothing", async (t) => {
	const c = await coordinated(t);
	const elsewhere = join(c.p.parent, "elsewhere");
	await mkdir(elsewhere);
	const file = join(elsewhere, `2026-12-07T09-00-00-000Z_${SESSION}.jsonl`);
	await copyFile(c.file, file);
	const before = snapshot(c.p.root);
	const run = decide(c, [...FIRST, "--until", "revoked"], file);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes(c.folder), snapshot(c.p.root)],
		[1, "SESSION_NOT_REGISTERED", true, before],
	);
});

// Gate 2 §2: limen decide is a registered-coordinator command, as answer is.
test("NOT_COORDINATOR: limen decide by a process that is no registered coordinator exits 1 and writes nothing", async (t) => {
	const c = await coordinated(t);
	await writeFile(
		join(c.p.root, ".limen", "coordinator.json"),
		`${JSON.stringify({ root: c.p.root, pid: 2_147_483_646, startedAt: "2026-12-04T08:00:00.000Z", sessions: [SESSION] })}\n`,
	);
	const before = snapshot(c.p.root);
	const run = decide(c, [...FIRST, "--until", "revoked"]);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(c.p.root)], [1, "NOT_COORDINATOR", before]);
});

test("BAD_SCOPE: a scope that is neither project nor ticket:FNNN exits 2 and writes nothing", async (t) => {
	const c = await coordinated(t);
	const before = snapshot(c.p.root);
	const scopes = ["team", "ticket:1", "ticket:F01", "ticket:f001"];
	const runs = scopes.map((scope) =>
		decide(c, ["--quote", "Daty eksportujemy", "Export dates in UTC.", "--scope", scope, "--until", "revoked"]),
	);
	assert.deepEqual(
		[runs.map((run) => [run.status, readOutcome(run).code]), snapshot(c.p.root)],
		[scopes.map(() => [2, "BAD_SCOPE"]), before],
	);
});

// A-034: `ticket-done` ends a decision with its ticket, so a project has none; a date is a day of the calendar to come.
test("BAD_UNTIL: ticket-done with --scope project, a malformed date, a day that does not exist and a past day exit 2 and write nothing", async (t) => {
	const c = await coordinated(t);
	const before = snapshot(c.p.root);
	const ends = ["ticket-done", "2099-13-01", "2099-02-30", "tomorrow", "2020-01-01"];
	const runs = ends.map((until) =>
		decide(c, ["--quote", "Daty eksportujemy", "Export dates in UTC.", "--scope", "project", "--until", until]),
	);
	assert.deepEqual(
		[runs.map((run) => [run.status, readOutcome(run).code]), snapshot(c.p.root)],
		[ends.map(() => [2, "BAD_UNTIL"]), before],
	);
});

// R-072 Change 4: a decision needs its text, --scope and --until; a revoke takes none of them.
test("DECISION_FORM: a decision with no --until, one of spaces only, a revoke with a decision and both --supersedes and --revokes exit 2 and write nothing", async (t) => {
	const c = await coordinated(t);
	await planted(c.p, {
		id: "D-001",
		quote: "w UTC",
		decision: "Export dates in UTC.",
		scope: "project",
		until: "revoked",
	});
	const before = snapshot(c.p.root);
	const forms = [
		["--quote", "w UTC", "Export dates in UTC.", "--scope", "project"],
		["--quote", "w UTC", "   ", "--scope", "project", "--until", "revoked"],
		["--quote", "w UTC", "Export dates in UTC.", "--revokes", "D-001"],
		["--quote", "w UTC", "--revokes", "D-001", "--scope", "project"],
		[
			"--quote",
			"w UTC",
			"Export.",
			"--scope",
			"project",
			"--until",
			"revoked",
			"--supersedes",
			"D-001",
			"--revokes",
			"D-001",
		],
	];
	const runs = forms.map((args) => decide(c, args));
	assert.deepEqual(
		[runs.map((run) => [run.status, readOutcome(run).code]), snapshot(c.p.root)],
		[forms.map(() => [2, "DECISION_FORM"]), before],
	);
});

test("BAD_DECISION_ID: --supersedes or --revokes with a word that is no entry id such as D-001 exits 2 and writes nothing", async (t) => {
	const c = await coordinated(t);
	const before = snapshot(c.p.root);
	const runs = [
		decide(c, ["--quote", "w UTC", "--revokes", "D-1"]),
		decide(c, [...FIRST, "--until", "revoked", "--supersedes", "001"]),
	];
	assert.deepEqual(
		[runs.map((run) => [run.status, readOutcome(run).code]), snapshot(c.p.root)],
		[
			[
				[2, "BAD_DECISION_ID"],
				[2, "BAD_DECISION_ID"],
			],
			before,
		],
	);
});

test("DECISION_NOT_FOUND: a supersede or a revoke of an id no entry holds exits 1, names limen status and writes nothing", async (t) => {
	const c = await coordinated(t);
	const before = snapshot(c.p.root);
	const runs = [
		decide(c, [...FIRST, "--until", "revoked", "--supersedes", "D-009"]),
		decide(c, ["--quote", "w UTC", "--revokes", "D-009"]),
	];
	assert.deepEqual(
		[runs.map((run) => [run.status, readOutcome(run)]), snapshot(c.p.root)],
		[runs.map(() => [1, { class: "refused", code: "DECISION_NOT_FOUND", next: "limen status" }]), before],
	);
});

// A-034: an expired, revoked or superseded entry is history, so only an active one is replaced or ended.
test("DECISION_NOT_ACTIVE: a revoke of an expired entry, of a superseded one and a supersede of a revoked one exit 1, name the state and write nothing", async (t) => {
	const c = await coordinated(t);
	const decision = { quote: "w UTC", decision: "Export dates in UTC.", scope: "project" };
	await planted(c.p, { id: "D-001", ...decision, until: "2020-01-01" });
	await planted(c.p, { id: "D-002", ...decision, until: "revoked" });
	await planted(c.p, { id: "D-003", ...decision, until: "revoked", supersedes: "D-002" });
	await planted(c.p, { id: "D-004", ...decision, until: "revoked" });
	await planted(c.p, { id: "D-005", quote: "w UTC", revokes: "D-004" });
	const before = snapshot(c.p.root);
	const runs = [
		decide(c, ["--quote", "w UTC", "--revokes", "D-001"]),
		decide(c, ["--quote", "w UTC", "--revokes", "D-002"]),
		decide(c, [...FIRST, "--until", "revoked", "--supersedes", "D-004"]),
	];
	assert.deepEqual(
		[runs.map((run) => [run.status, readOutcome(run).code, outputText(run).split("\n")[0]]), snapshot(c.p.root)],
		[
			[
				[1, "DECISION_NOT_ACTIVE", "D-001 is expired, so it holds no more; record a new decision instead"],
				[1, "DECISION_NOT_ACTIVE", "D-002 is superseded by D-003, so it holds no more; name D-003 instead"],
				[1, "DECISION_NOT_ACTIVE", "D-004 is revoked by D-005, so it holds no more; record a new decision instead"],
			],
			before,
		],
	);
});

test("NO_TICKET: a ticket scope that names no ticket of the project exits 1 and writes nothing", async (t) => {
	const c = await coordinated(t);
	const before = snapshot(c.p.root);
	const run = decide(c, [
		"--quote",
		"jeden recenzent",
		"One reviewer.",
		"--scope",
		"ticket:F099",
		"--until",
		"ticket-done",
	]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, existsSync(join(c.p.root, ".limen", "decisions")), snapshot(c.p.root)],
		[1, "NO_TICKET", false, before],
	);
});

// A-034: a ticket's decisions end with it, so one for a ticket in done/ or dropped/ would end before it holds.
test("TICKET_CLOSED: a ticket scope that names a ticket in done/ exits 1 and writes nothing", async (t) => {
	const c = await coordinated(t);
	const done = join(c.p.root, "spec", "features", "done", "2026-11", "F002-old");
	await mkdir(done, { recursive: true });
	await writeFile(join(done, "ticket.md"), "# F002 · An old ticket\n");
	const before = snapshot(c.p.root);
	const run = decide(c, [
		"--quote",
		"jeden recenzent",
		"One reviewer.",
		"--scope",
		"ticket:F002",
		"--until",
		"ticket-done",
	]);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(c.p.root)], [1, "TICKET_CLOSED", before]);
});

/** The worker that asked `QUESTION` about the plant's ticket F001 (`TICKET`). */
const JOB = "2026-12-07-f001-export-5e6f7a8b";
/** A worker's question, as `limen ask` writes it into its record. */
const QUESTION: Question = {
	id: "Q-001",
	kind: "decision",
	asked: "2026-12-07T08:00:00.000Z",
	question: "Export dates in UTC or in local time?",
	know: "the ticket names no time zone",
	options: ["UTC", "local time"],
	recommend: "a",
	because: "the files are compared across machines",
	committed: "the export",
	blocked: "the date format",
};

/** The job that asked `QUESTION`, planted in `state` with the record's `fields`. */
async function askingJob(
	p: Plant,
	state: "needs-decision" | "running",
	fields: Partial<JobRecord> = {},
): Promise<void> {
	await writeRecord(jobDir(p, JOB), {
		state,
		role: "worker",
		label: "export · F001",
		ticket: TICKET,
		question: QUESTION,
		...fields,
	});
}

/** The coordinator's question `fields` as its file in `.limen/questions/`, as `limen ask` writes it; the file's path. */
async function askedFile(p: Plant, fields: Record<string, unknown>): Promise<string> {
	const folder = join(p.root, ".limen", "questions");
	await mkdir(folder, { recursive: true });
	const file = join(folder, `${fields.id}.json`);
	await writeFile(file, `${JSON.stringify(fields, null, 2)}\n`);
	return file;
}

/** The coordinator's request Q-001, about no ticket. */
const REQUEST = {
	id: "Q-001",
	kind: "request",
	asked: "2026-12-07T08:00:00.000Z",
	question: "Which time zone do the exports use?",
	need: "the time zone of the exports",
	without: "the export waits",
};

/** The owner's answer to Q-001 that `limen decide --answers` records first, from the owner's first message. */
const ANSWERS = ["--answers", "Q-001", "--quote", "Daty eksportujemy zawsze w UTC", "Export dates in UTC."];
/** The answer the question's record holds, without its time, which a test cannot know. */
function ownerAnswer(answer: unknown): unknown {
	return typeof answer === "object" && answer !== null ? { ...answer, at: "" } : answer;
}

/** The ticket the owner's answer to Q-001 opens, with the plant's next free number (T-05 (4), R-074). */
const RECORDING = "spec/features/planned/F002-record-decision-q-001-in-docs/ticket.md";
/** The line of `limen decide --answers` that names the ticket it opened, committed at HEAD of the plant `p`. */
function opened(p: Plant): string {
	const commit = git(p.root, "rev-parse", "--short", "HEAD");
	return `F002 is opened to record D-001 in docs/: ${RECORDING}, committed in ${commit}.`;
}

/** The lines of the section `heading` of a ticket's `text` up to the next section, blank lines left out. */
function section(text: string, heading: string): string[] {
	const lines = text.split("\n");
	const start = lines.indexOf(`## ${heading}`);
	const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
	return lines.slice(start + 1, end < 0 ? undefined : end).filter((line) => line.trim() !== "");
}

// T-05 (3): before R-180 a decision the owner gave in the conversation closed no question, so the asking job waited.
test("limen decide: --answers of a job's question after the job ended records the decision for the job's ticket until ticket-done, closes the question with it, and next continues the job", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "needs-decision");
	const run = decide(c, ANSWERS);
	assert.equal(run.status, 0, run.stderr);
	const task =
		'Your question Q-001 is answered by the owner. Question: Export dates in UTC or in local time? Answer: decision D-001: "Export dates in UTC.". Continue the work with this answer.';
	assert.deepEqual(
		[readOutcome(run), outputText(run), written(c.p, "D-001"), ownerAnswer(jobRecord(c.p, JOB)?.question?.answer)],
		[
			{
				class: "ok",
				code: null,
				next: limenCommand("continue", { positionals: [JOB, task] }),
				ids: { question: "Q-001", ticket: "F002" },
			},
			[
				"D-001 is recorded: Export dates in UTC. (ticket:F001, until ticket-done)",
				"Q-001 is closed by D-001.",
				opened(c.p),
				`Job ${JOB} asked it; the next command continues the job with the answer.`,
				"",
			].join("\n"),
			{
				id: "D-001",
				quote: "Daty eksportujemy zawsze w UTC",
				decision: "Export dates in UTC.",
				scope: "ticket:F001",
				until: "ticket-done",
				answers: "Q-001",
				session: SESSION,
			},
			{ decision: "D-001", quote: "Daty eksportujemy zawsze w UTC", at: "" },
		],
	);
});

// D-242 (1): the coordinator's question names its ticket, so its answer defaults to that ticket too; no job waits.
test("limen decide: --answers of the coordinator's question about F001 records the decision for F001 until ticket-done, closes the question in its file, and next is null", async (t) => {
	const c = await coordinated(t);
	const file = await askedFile(c.p, { ...REQUEST, ticket: "F001" });
	const run = decide(c, ANSWERS);
	assert.equal(run.status, 0, run.stderr);
	const { scope, until } = written(c.p, "D-001");
	assert.deepEqual(
		[readOutcome(run), outputText(run), [scope, until], ownerAnswer(JSON.parse(readFileSync(file, "utf8")).answer)],
		[
			{ class: "ok", code: null, next: null, ids: { question: "Q-001", ticket: "F002" } },
			`D-001 is recorded: Export dates in UTC. (ticket:F001, until ticket-done)\nQ-001 is closed by D-001.\n${opened(c.p)}\n`,
			["ticket:F001", "ticket-done"],
			{ decision: "D-001", quote: "Daty eksportujemy zawsze w UTC", at: "" },
		],
	);
});

// D-242 (1): "either given to widen".
test("limen decide: --answers with --scope project --until 2099-12-31 records the answer for the whole project through that day", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "needs-decision");
	const run = decide(c, [...ANSWERS, "--scope", "project", "--until", "2099-12-31"]);
	assert.equal(run.status, 0, run.stderr);
	const { scope, until, answers } = written(c.p, "D-001");
	assert.deepEqual(
		[[scope, until, answers], jobRecord(c.p, JOB)?.question?.answer?.quote],
		[["project", "2099-12-31", "Q-001"], "Daty eksportujemy zawsze w UTC"],
	);
});

// T-38 (3): the entry and the question's answer are two writes, so the same command run again finishes a cut run.
test("limen decide: a run cut after its entry's write and before the answer is completed by the same command run again, with that entry and no second one", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "needs-decision");
	await planted(c.p, {
		id: "D-001",
		quote: "Daty eksportujemy zawsze w UTC",
		decision: "Export dates in UTC.",
		scope: "ticket:F001",
		until: "ticket-done",
		answers: "Q-001",
	});
	const run = decide(c, ANSWERS);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			outputText(run).split("\n")[1],
			ownerAnswer(jobRecord(c.p, JOB)?.question?.answer),
			existsSync(join(c.p.root, ".limen", "decisions", "D-002.json")),
		],
		["Q-001 is closed by D-001.", { decision: "D-001", quote: "Daty eksportujemy zawsze w UTC", at: "" }, false],
	);
});

// R-180 Decision (6): the cut run's entry superseded its target already, so the run again does not check that target.
test("limen decide: a cut run whose entry supersedes D-001 is completed when run again, though D-001 is superseded by then", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "needs-decision");
	const decision = { quote: "Daty eksportujemy zawsze w UTC", decision: "Export dates in UTC." };
	await planted(c.p, { id: "D-001", ...decision, scope: "project", until: "revoked" });
	await planted(c.p, {
		id: "D-002",
		...decision,
		scope: "ticket:F001",
		until: "ticket-done",
		supersedes: "D-001",
		answers: "Q-001",
	});
	const run = decide(c, [...ANSWERS, "--supersedes", "D-001"]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			ownerAnswer(jobRecord(c.p, JOB)?.question?.answer),
			existsSync(join(c.p.root, ".limen", "decisions", "D-003.json")),
		],
		[{ decision: "D-002", quote: "Daty eksportujemy zawsze w UTC", at: "" }, false],
	);
});

// R-180's review, note 1: an entry revoked after its run was cut holds no more, so it answers no question.
test("limen decide: a run again after a cut run whose entry was revoked since writes a new entry and closes the question with it, not with the revoked one", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "needs-decision");
	await planted(c.p, {
		id: "D-001",
		quote: "Daty eksportujemy zawsze w UTC",
		decision: "Export dates in UTC.",
		scope: "ticket:F001",
		until: "ticket-done",
		answers: "Q-001",
	});
	await planted(c.p, { id: "D-002", quote: "Reszta bez zmian", revokes: "D-001" });
	const run = decide(c, ANSWERS);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[
			outputText(run).split("\n")[1],
			ownerAnswer(jobRecord(c.p, JOB)?.question?.answer),
			existsSync(join(c.p.root, ".limen", "decisions", "D-003.json")),
		],
		["Q-001 is closed by D-003.", { decision: "D-003", quote: "Daty eksportujemy zawsze w UTC", at: "" }, true],
	);
	assert.equal(written(c.p, "D-003").answers, "Q-001");
});

// T-05 (4): before R-074 the owner's answer lived only in `.limen/`, and nothing opened the work that records it in
// docs/; its criteria are written up front, so the job that works it needs no read of `.limen/`.
test("T-05: decide --answers opens and commits a planned ticket whose Outcome names the decision, the question and its text, and whose criteria ask docs/ and the register for it", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "needs-decision");
	const run = decide(c, ANSWERS);
	assert.equal(run.status, 0, run.stderr);
	const text = git(c.p.root, "show", `HEAD:${RECORDING}`);
	assert.deepEqual(
		[
			git(c.p.root, "log", "-1", "--format=%B"),
			text.split("\n").find((line) => line.startsWith("# ")),
			section(text, "Outcome"),
			section(text, "Acceptance"),
			git(c.p.root, "status", "--porcelain", "--untracked-files=all"),
		],
		[
			"Ticket F002: Record decision Q-001 in docs/\n\nLimen-Command: ticket commit F002",
			"# F002 · Record decision Q-001 in docs/",
			[
				"docs/ describes decision D-001, the owner's answer to question Q-001, and the decision register docs/decisions.md names Q-001. Question: `Export dates in UTC or in local time?` Decision: `Export dates in UTC.`",
			],
			[
				"- AC-1 Judgment: docs/ describes decision D-001, the owner's answer to Q-001.",
				"- AC-2 Check: `grep -qw Q-001 docs/decisions.md`",
			],
			"",
		],
	);
});

// T-22's patterns skip inline code, so the Outcome's quotes of the record, each a code span whose backticks outrun the
// ones inside it, refuse no commit for a ticket number or a branch the owner's words name.
test("limen decide: --answers of a question whose words name a ticket, a branch and a backtick commits its ticket, the question and the decision quoted as code spans", async (t) => {
	const c = await coordinated(t);
	await askedFile(c.p, {
		...REQUEST,
		ticket: "F001",
		question: "Does F001 keep the dates of limen/export-utc in UTC?",
	});
	const decision = "F001 exports dates with `toISOString`, in UTC.";
	const run = decide(c, ["--answers", "Q-001", "--quote", "Daty eksportujemy zawsze w UTC", decision]);
	assert.equal(run.status, 0, run.stderr);
	assert.deepEqual(
		[git(c.p.root, "log", "-1", "--format=%s"), section(git(c.p.root, "show", `HEAD:${RECORDING}`), "Outcome")],
		[
			"Ticket F002: Record decision Q-001 in docs/",
			[
				"docs/ describes decision D-001, the owner's answer to question Q-001, and the decision register docs/decisions.md names Q-001. Question: `Does F001 keep the dates of limen/export-utc in UTC?` Decision: ``F001 exports dates with `toISOString`, in UTC.``",
			],
		],
	);
});

// D-242 (4): the decision and the answer are written before the ticket's steps, so a commit that fails leaves them,
// and next is the call of identifiers that commits the ticket written already.
test("HOOK_REJECTED: decide --answers whose ticket commit the project's hook refuses keeps the decision and the answer, leaves the ticket uncommitted, exits 4, and its next commits the ticket", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "needs-decision");
	const head = git(c.p.root, "rev-parse", "HEAD");
	await installHook(c.p, "pre-commit", "echo 'lint: the ticket is not formatted'\nexit 1");
	const run = decide(c, ANSWERS);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).startsWith("D-001 is recorded and Q-001 is closed by it; ticket F002, which records it in docs/"),
			ownerAnswer(jobRecord(c.p, JOB)?.question?.answer),
			git(c.p.root, "rev-parse", "HEAD"),
			git(c.p.root, "status", "--porcelain", "--untracked-files=all"),
		],
		[
			4,
			{ class: "environment", code: "HOOK_REJECTED", next: "limen ticket commit F002" },
			true,
			{ decision: "D-001", quote: "Daty eksportujemy zawsze w UTC", at: "" },
			head,
			`?? ${RECORDING}`,
		],
		run.stderr,
	);
	await installHook(c.p, "pre-commit", "exit 0");
	const next = limen(c.p, ["ticket", "commit", "F002"]);
	assert.deepEqual(
		[next.status, git(c.p.root, "log", "-1", "--format=%s")],
		[0, "Ticket F002: Record decision Q-001 in docs/"],
		next.stderr,
	);
});

// N14 (R-237): the ticket's commit is made when a CHECKOUT_BEHIND ends it, and that error's message names git's two
// commands; decide put "but not committed" before it and limen ticket commit in next, which contradicted it.
test("CHECKOUT_BEHIND: decide --answers whose ticket commit the board's edit leaves behind keeps that failure's message and its next null after the decision's words, and names no limen ticket commit", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "needs-decision");
	const head = git(c.p.root, "rev-parse", "HEAD");
	await installHook(c.p, "pre-commit", `printf "another session's line\\n" >> spec/build.md`);
	const run = decide(c, ANSWERS);
	const tip = git(c.p.root, "rev-parse", "HEAD");
	const text = outputText(run);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			text.includes("D-001 is recorded and Q-001 is closed by it; ticket F002, which records it in docs/"),
			text.includes(`then git read-tree -m -u ${head} ${tip}`),
			text.includes("limen ticket commit"),
			git(c.p.root, "log", "-1", "--format=%s"),
		],
		[
			4,
			{ class: "environment", code: "CHECKOUT_BEHIND", next: null },
			true,
			true,
			false,
			"Ticket F002: Record decision Q-001 in docs/",
		],
		`${run.stdout}${run.stderr}`,
	);
});

// R-074 Change 3: before the ticket's file exists no command of identifiers opens it with its criteria, so next is
// null and the message says what was not done.
test("decide --answers while the ticket-number lock stays held past its wait keeps the decision and the answer, opens no ticket, exits 3 with no next, and says so", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "needs-decision");
	const head = git(c.p.root, "rev-parse", "HEAD");
	const env = { PI_SESSION_FILE: c.file, LIMEN_LOCK_WAIT_MS: "100" };
	const run = await withLock({ file: join(c.p.root, ".limen", "ticket-number") }, async () =>
		limen(c.p, ["decide", ...ANSWERS], { env }),
	);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).startsWith(
				"D-001 is recorded and Q-001 is closed by it; the ticket that records it in docs/ was not opened",
			),
			ownerAnswer(jobRecord(c.p, JOB)?.question?.answer),
			git(c.p.root, "rev-parse", "HEAD"),
			git(c.p.root, "status", "--porcelain", "--untracked-files=all"),
		],
		[
			3,
			{ class: "transient", code: "LOCK_TIMEOUT", next: null },
			true,
			{ decision: "D-001", quote: "Daty eksportujemy zawsze w UTC", at: "" },
			head,
			"",
		],
		run.stderr,
	);
});

// R-180's review, note 2, T-38's Check (a race test): apply reads the question again under the questions lock, so one
// another command closed after validate ends the run before its first write. The decisions folder exists, so its lock
// leaves no folder behind.
test("STATE_CHANGED: decide --answers of a question another command closed between validate and apply exits 3, and writes no entry, no answer and no ticket", async (t) => {
	// Imported here, so that the file's other tests run on a tree that has no such export, and fail by what they check.
	const { decideOperation } = await import("../../src/owner/decision-changes.ts");
	const c = await coordinated(t);
	withEnvironment(t, { PI_SESSION_FILE: c.file });
	const file = await askedFile(c.p, { ...REQUEST, ticket: "F001" });
	await planted(c.p, {
		id: "D-001",
		quote: "w UTC",
		decision: "Export dates in UTC.",
		scope: "project",
		until: "revoked",
	});
	const input = {
		quote: "Daty eksportujemy zawsze w UTC",
		decision: "Export dates in UTC.",
		scope: undefined,
		until: undefined,
		supersedes: undefined,
		revokes: undefined,
		answers: "Q-001",
	};
	const again = limenCommand("decide", { positionals: ["Export dates in UTC."], flags: ANSWERS.slice(0, 4) });
	const checked = await validated(decideOperation(input, c.p.root, again));
	const quoted = {
		source: "docs/decisions.md:2",
		quote: "UTC",
		commit: "0".repeat(40),
		at: "2026-12-08T09:00:00.000Z",
	};
	await writeAnswer(await openEntry(c.p.root, "Q-001"), quoted);
	const changed = snapshot(c.p.root);
	const failure = await checked.apply().then(
		() => undefined,
		(error: unknown) => failureOf(error),
	);
	assert.deepEqual(
		[
			failure && [EXIT_CODES[failure.class], failure.code, failure.next],
			snapshot(c.p.root),
			JSON.parse(readFileSync(file, "utf8")).answer,
		],
		[[3, "STATE_CHANGED", again], changed, quoted],
	);
});

// R-180 Decision (5): the question's record, not the flags, says that it is about no ticket, so this is a refusal.
test("DECISION_FORM: --answers of the coordinator's question about no ticket and no --scope exits 1, names --scope and writes nothing", async (t) => {
	const c = await coordinated(t);
	await askedFile(c.p, REQUEST);
	const before = snapshot(c.p.root);
	const run = decide(c, ANSWERS);
	assert.deepEqual(
		[run.status, readOutcome(run).code, outputText(run).includes("--scope"), snapshot(c.p.root)],
		[1, "DECISION_FORM", true, before],
	);
});

// R-180 Decision (5): the flags alone decide these forms, so each is a usage error before any state is read.
test("DECISION_FORM: --answers with --revokes, and --answers with --scope project and no --until, exit 2 and write nothing", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "needs-decision");
	await planted(c.p, {
		id: "D-001",
		quote: "w UTC",
		decision: "Export dates in UTC.",
		scope: "project",
		until: "revoked",
	});
	const before = snapshot(c.p.root);
	const runs = [
		decide(c, ["--answers", "Q-001", "--quote", "w UTC", "--revokes", "D-001"]),
		decide(c, [...ANSWERS, "--scope", "project"]),
	];
	assert.deepEqual(
		[runs.map((run) => [run.status, readOutcome(run).code]), snapshot(c.p.root)],
		[
			[
				[2, "DECISION_FORM"],
				[2, "DECISION_FORM"],
			],
			before,
		],
	);
});

test("QUESTION_CLOSED: --answers of a question that a quote from main answered exits 1 and writes nothing", async (t) => {
	const c = await coordinated(t);
	const answer = {
		source: "docs/decisions.md:2",
		quote: "UTC",
		commit: "0".repeat(40),
		at: "2026-12-07T09:30:00.000Z",
	};
	await askingJob(c.p, "needs-decision", { question: { ...QUESTION, answer } });
	const before = snapshot(c.p.root);
	const run = decide(c, ANSWERS);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(c.p.root)], [1, "QUESTION_CLOSED", before]);
});

/** The coordinator's open escalation Q-003 of the plant's ticket F001, as `limen escalate` writes its file (R-178). */
const ESCALATION = {
	id: "Q-003",
	kind: "escalation",
	asked: "2026-12-07T10:00:00.000Z",
	question: "F001 used its 3 review rounds: one more round, or abandon?",
	ticket: "F001",
	problem: "the export fails on DST days",
	tried: "two repairs of the date code",
	why: "the fixture holds no DST day",
	alternatives: "split the ticket",
};

// T-05 3a, R-178 Decision (9): only the owner channel's action closes an escalation; the owner runs it, so the text
// names both actions and next is null (T-37).
test("QUESTION_ESCALATION: --answers of an open escalation exits 1 with next null, names the owner channel's round and abandon of it, and writes nothing", async (t) => {
	const c = await coordinated(t);
	await askedFile(c.p, ESCALATION);
	const before = snapshot(c.p.root);
	const run = decide(c, ["--answers", "Q-003", "--quote", "Daty eksportujemy zawsze w UTC", "Export dates in UTC."]);
	const project = basename(c.p.root);
	assert.deepEqual(
		[
			run.status,
			readOutcome(run),
			outputText(run).includes(`round ${project} Q-003`),
			outputText(run).includes(`abandon ${project} Q-003`),
			snapshot(c.p.root),
		],
		[1, { class: "refused", code: "QUESTION_ESCALATION", next: null }, true, true, before],
	);
});

// R-068 Change 5: only the asking job's end puts its question in needs-decision, so a running job's waits.
test("JOB_NOT_FINISHED: --answers of the question of a job that still runs exits 1 and writes nothing", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "running");
	const before = snapshot(c.p.root);
	const run = decide(c, ANSWERS);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(c.p.root)], [1, "JOB_NOT_FINISHED", before]);
});

test("QUESTION_NOT_FOUND: --answers of a number no question holds exits 1, names limen status and writes nothing", async (t) => {
	const c = await coordinated(t);
	const before = snapshot(c.p.root);
	const run = decide(c, ANSWERS);
	assert.deepEqual(
		[run.status, readOutcome(run), snapshot(c.p.root)],
		[1, { class: "refused", code: "QUESTION_NOT_FOUND", next: "limen status" }, before],
	);
});

// T-16: the owner's answer rests on the owner's words as the other decisions do.
test("QUOTE_NOT_FOUND: --answers whose quote stands in no owner message exits 1, writes nothing, and the question stays open", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "needs-decision");
	const before = snapshot(c.p.root);
	const run = decide(c, ["--answers", "Q-001", "--quote", "Export dates in local time", "Export dates in local time."]);
	assert.deepEqual(
		[run.status, readOutcome(run).code, snapshot(c.p.root), jobRecord(c.p, JOB)?.question?.answer],
		[1, "QUOTE_NOT_FOUND", before, undefined],
	);
});

test("BAD_QUESTION_ID: --answers with a word that is no question number exits 2 and writes nothing", async (t) => {
	const c = await coordinated(t);
	await askingJob(c.p, "needs-decision");
	const before = snapshot(c.p.root);
	const run = decide(c, ["--answers", "Q-1", "--quote", "Daty eksportujemy zawsze w UTC", "Export dates in UTC."]);
	assert.deepEqual([run.status, readOutcome(run).code, snapshot(c.p.root)], [2, "BAD_QUESTION_ID", before]);
});
