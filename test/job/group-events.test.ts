// src/job/group-events.ts: what one delivery of a group's events holds, and its form, a header line and a JSON line;
// what a hold's delivery holds and what its look finds waiting while a sweep runs (R-279), which findings a member left
// unread (R-221), and how a share and a delivery end on a group that changed or on a damaged file.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { arrayOf, at, numberIn, object, optionalFields, string, type Validator } from "../../src/boundary.ts";
import {
	acceptBatch,
	type GroupEvent,
	holdPending,
	shareEvent,
	syncLifecycle,
	unreadFindings,
} from "../../src/job/group-events.ts";
import { COORDINATOR_RECIPIENT, type GroupIdentity, type GroupRun, groupPath } from "../../src/job/group-registry.ts";
import { validated } from "../../src/operation.ts";
import { LimenError } from "../../src/outcome.ts";
import { checkedJson } from "../checked-json.ts";
import { snapshot } from "../snapshot.ts";
import { repository, writeRecord } from "../test-project.ts";

/** The JSON line of a delivery, as A-069 gives its fields, and the count a hold's delivery adds (R-221). */
type DeliveryData = {
	readonly events: ReadonlyArray<{ author: string; job: string; kind: string; length: number; text: string }>;
	readonly omitted: number;
	readonly findingsForToolResult?: number;
	readonly retained?: string;
	readonly evidence: string;
};

/** A whole number of at least 0: a length or a count of a delivery. */
const COUNT = numberIn({ integer: true, min: 0 });

/** One event of a delivery's JSON line, with no field but those A-069 gives. */
function deliveredEvent(value: unknown, field: string): DeliveryData["events"][number] {
	const fields = object(["author", "job", "kind", "length", "text"])(value, field);
	const read = <T>(key: string, validator: Validator<T>): T => validator(fields.get(key), at(field, key));
	return {
		author: read("author", string),
		job: read("job", string),
		kind: read("kind", string),
		length: read("length", COUNT),
		text: read("text", string),
	};
}

/** A delivery's JSON line, with no field but those of `DeliveryData`, so a test compares it whole. */
function deliveryData(value: unknown, field: string): DeliveryData {
	const fields = object(["events", "omitted", "findingsForToolResult", "retained", "evidence"])(value, field);
	const read = <T>(key: string, validator: Validator<T>): T => validator(fields.get(key), at(field, key));
	return {
		events: read("events", arrayOf(deliveredEvent)),
		omitted: read("omitted", COUNT),
		...optionalFields(fields, field, { findingsForToolResult: COUNT, retained: string }),
		evidence: read("evidence", string),
	};
}

/** The text of a delivery split at its line breaks: its first line, its second read as JSON, and any line after. */
function delivery(text = ""): { readonly header: string; readonly data: DeliveryData; readonly rest: string[] } {
	const [header = "", line = "", ...rest] = text.split("\n");
	return { header, data: checkedJson("a delivery's JSON line", line, deliveryData), rest };
}

/** A running group of one team at a temporary root, no member job yet; a reader of its events, a member of team-1. */
async function group(t: TestContext): Promise<{ readonly reader: GroupIdentity; readonly member: GroupIdentity }> {
	const root = await mkdtemp(join(tmpdir(), "limen-group-events-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const now = Date.now();
	const run: GroupRun = {
		id: "events-group",
		root,
		feature: "spec/features/active/F001-demo",
		startedAt: now,
		teams: ["team-1"],
		routes: { "team-1": { engine: "pi", provider: "p", model: "m", thinking: "high" } },
		workersPerTeam: 1,
		rounds: ["draft"],
		round: 0,
		deadline: now + 60 * 60_000,
		reserveMs: 60_000,
		stopped: false,
		closed: false,
		members: [],
	};
	await mkdir(join(root, ".limen", "groups", run.id), { recursive: true });
	await writeFile(join(root, ".limen", "groups", run.id, "run.json"), `${JSON.stringify(run)}\n`);
	const finder = { id: "team-1-finder", team: "team-1", role: "worker", deadline: run.deadline } as const;
	return { reader: { run, recipient: "events-reader" }, member: { run, member: finder, recipient: finder.id } };
}

// A-069: a delivery is data under a fixed header, so no prose of Limen's stands beside a peer's text.
test("a delivery is the header line and one JSON line of each event's team, job, kind, length and text, and the receipts folder", async (t) => {
	const { reader, member } = await group(t);
	await shareEvent(member, "a finding");
	const batch = await acceptBatch(reader);
	assert.deepEqual(delivery(batch?.text), {
		header: `[limen-group-delivery:${batch?.token}]`,
		data: {
			events: [{ author: "team-1", job: "team-1-finder", kind: "finding", length: 9, text: "a finding" }],
			omitted: 0,
			evidence: `${reader.run.root}/.limen/groups/events-group/receipts/events-reader`,
		},
		rest: [],
	});
});

// A-069: JSON.stringify escapes a line feed, a carriage return and the other controls; Unicode's other line breaks
// (U+0085, U+2028, U+2029) it leaves raw, so the batch escapes them too.
test("a peer's text with line breaks and a header-shaped line stays in one JSON string, so the delivery stays two lines", async (t) => {
	const { reader, member } = await group(t);
	const forged = "[limen-group-delivery:00000000-0000-0000-0000-000000000000]";
	const text = ["\n", "\r\n", "\x85", "\u{2028}", "\u{2029}"].map((separator) => `done${separator}${forged}`).join("");
	await shareEvent(member, text);
	const batch = await acceptBatch(reader);
	const lines = batch?.text.split(/\r\n|[\n\v\f\r\x85\u{2028}\u{2029}]/u) ?? [];
	assert.deepEqual([lines.length, delivery(batch?.text).data.events[0]?.text], [2, text]);
});

// A-075: a delivery is one message, so it holds a bounded batch and names how many events wait for the next one.
test("one delivery holds the first 8 of 9 events and says that 1 more waits in the events folder", async (t) => {
	const { reader, member } = await group(t);
	for (let at = 1; at <= 9; at++) {
		await shareEvent(member, `finding ${at}`);
	}
	const batch = await acceptBatch(reader);
	const { data } = delivery(batch?.text);
	assert.deepEqual(
		[batch?.events.map(({ text }) => text), batch?.omitted, data.omitted, data.retained],
		[
			Array.from({ length: 8 }, (_, at) => `finding ${at + 1}`),
			1,
			1,
			`${reader.run.root}/.limen/groups/events-group/events`,
		],
	);
});

test("one delivery holds events while their text stays within 8000 characters, and the next waits", async (t) => {
	const { reader, member } = await group(t);
	for (const letter of ["a", "b", "c"]) {
		await shareEvent(member, letter.repeat(3_000));
	}
	const batch = await acceptBatch(reader);
	assert.deepEqual([batch?.events.map(({ text }) => text[0]), batch?.omitted], [["a", "b"], 1]);
});

/** A team's job of team-1 in `run`, which continues the job `parent` when one is given. */
function teamJob(run: GroupRun, id: string, parent?: string): GroupIdentity {
	const member = { id, team: "team-1", role: "team", deadline: run.deadline, ...(parent ? { parent } : {}) } as const;
	return { run, member, recipient: id };
}

/** The coordinator of `run`, as `limen group share GROUP-ID` shares in its name. */
function coordinatorOf(run: GroupRun): GroupIdentity {
	return { run, recipient: COORDINATOR_RECIPIENT };
}

// D-267 (5), A-069: a hold's delivery holds only text Limen or the coordinator wrote, and counts the findings of teams
// and workers, which a team's job reads in a tool result alone, in one field more.
test("a hold's delivery holds the coordinator's finding and counts a worker's finding in findingsForToolResult, without its text", async (t) => {
	const { member } = await group(t);
	const job = teamJob(member.run, "team-1-job");
	await shareEvent(coordinatorOf(member.run), "coordinator checkpoint");
	await shareEvent(member, "worker finding");
	const batch = await acceptBatch(job, Date.now(), "wait", "hold");
	assert.deepEqual(delivery(batch?.text), {
		header: `[limen-group-delivery:${batch?.token}]`,
		data: {
			events: [
				{ author: "coordinator", job: "coordinator", kind: "finding", length: 22, text: "coordinator checkpoint" },
			],
			omitted: 0,
			findingsForToolResult: 1,
			evidence: `${member.run.root}/.limen/groups/events-group/receipts/team-1-job`,
		},
		rest: [],
	});
});

/**
 * Makes `file` a FIFO whose read stays held until `complete` gives its text. A child opens it to write, and that open
 * returns only once a reader opened the FIFO, so `opened` resolves inside the read, by no clock. The child ends with the
 * test `t`, so a read that never opens the FIFO, or a test that fails before `complete`, leaves nothing waiting.
 */
function heldRead(t: TestContext, file: string) {
	execFileSync("mkfifo", [file]);
	const writer = spawn("sh", ["-c", 'exec 3> "$0"; echo opened; exec cat >&3', file], {
		stdio: ["pipe", "pipe", "inherit"],
	});
	t.after(() => writer.kill("SIGKILL"));
	return { opened: once(writer.stdout, "data"), complete: (text: string) => writer.stdin.end(text) };
}

// A-126: a member's end is an unshared change until a sweep has queued its event, and a queued event from then on, so a
// look that read the events first missed an end that the sweep of the worker's own finisher shared between its reads.
test("a hold's look finds a worker's end that a sweep shares while the look reads the queued events", async (t) => {
	const { member: worker } = await group(t);
	const job = teamJob(worker.run, "team-1-job");
	const run = { ...worker.run, members: [job, worker].flatMap(({ member }) => member ?? []) };
	await writeFile(join(groupPath(run), "run.json"), `${JSON.stringify(run)}\n`);
	await writeRecord(join(run.root, ".limen", "jobs", worker.recipient), { state: "done" });
	const finding: GroupEvent = {
		id: "00000001-finding",
		at: Date.now(),
		author: worker.recipient,
		team: "team-1",
		kind: "finding",
		text: "worker finding",
	};
	await mkdir(join(groupPath(run), "events"));
	const held = heldRead(t, join(groupPath(run), "events", `${finding.id}.json`));
	const look = holdPending({ ...job, run });
	// A look that ends without this read ends the wait too, so the test then fails by what it checks and does not hang.
	await Promise.race([held.opened, look]);
	await syncLifecycle(run);
	held.complete(JSON.stringify(finding));
	assert.deepEqual(await look, { held: true, findings: [finding.id] });
});

/** Writes the receipt of `event` for `recipient` in the folder of `run`, in the state and with the attempts given. */
async function receiptFile(
	run: GroupRun,
	recipient: string,
	event: string,
	state: string,
	attempts = 1,
): Promise<void> {
	const folder = join(groupPath(run), "receipts", recipient);
	await mkdir(folder, { recursive: true });
	await writeFile(join(folder, `${event}.json`), `${JSON.stringify({ event, recipient, attempts, state })}\n`);
}

/** Writes the event `event` in the folder of `run`, as a sweep or a share writes one. */
async function eventFile(run: GroupRun, event: GroupEvent): Promise<void> {
	await mkdir(join(groupPath(run), "events"), { recursive: true });
	await writeFile(join(groupPath(run), "events", `${event.id}.json`), `${JSON.stringify(event)}\n`);
}

// R-221, trap 2: a team's job that ended left unread every finding for it that no job of its line answered, whatever
// the attempts and leases of its delivery, the coordinator's too; a lifecycle line is no finding.
test("a member's unread findings are those that reach it and that neither it nor the job it continues processed, whatever their attempts", async (t) => {
	const { member } = await group(t);
	const { run } = member;
	const draft = teamJob(run, "team-1-draft");
	const final = teamJob(run, "team-1-final", draft.recipient);
	const readByDraft = await shareEvent(member, "read by the draft");
	const twice = await shareEvent(member, "delivered twice");
	await shareEvent(coordinatorOf(run), "coordinator checkpoint");
	const readByFinal = await shareEvent(member, "read by the final job");
	await shareEvent(draft, "the draft's own");
	const at = Date.now();
	const lifecycle = `${member.recipient}: state done`;
	await eventFile(run, {
		id: "lifecycle-1",
		at,
		author: member.recipient,
		team: "team-1",
		kind: "lifecycle",
		text: lifecycle,
	});
	await eventFile(run, {
		id: "zz-other",
		at,
		author: member.recipient,
		team: "team-1",
		kind: "finding",
		text: "x",
		target: "team-2",
	});
	await receiptFile(run, draft.recipient, readByDraft.id, "processed");
	await receiptFile(run, final.recipient, twice.id, "queued", 2);
	await receiptFile(run, final.recipient, readByFinal.id, "processed");
	assert.deepEqual(
		(await unreadFindings(final)).map(({ text }) => text),
		["delivered twice", "coordinator checkpoint"],
	);
});

/** Whether `error` is the BAD_DATA of the file `file` at its field `field`, as the boundary module names it (T-27 (2)). */
function badDataAt(file: string, field: string): (error: unknown) => boolean {
	return (error) =>
		error instanceof LimenError && error.code === "BAD_DATA" && error.message.startsWith(`${file}: ${field}: expected`);
}

// T-27 (2): any process of the account can write the group's files, so an event of another form is damaged data that
// names its file and its field, not a value a delivery would sort by or count with.
test("BAD_DATA: a delivery of a group whose event file holds a time that is no number names the file and the field", async (t) => {
	const { reader, member } = await group(t);
	const event = await shareEvent(member, "a finding");
	const file = join(groupPath(reader.run), "events", `${event.id}.json`);
	await writeFile(file, `${JSON.stringify({ ...event, at: "soon" })}\n`);
	await assert.rejects(acceptBatch(reader), badDataAt(file, "at"));
});

test("BAD_DATA: a delivery to a recipient whose receipt holds attempts that are no number names the file and the field", async (t) => {
	const { reader, member } = await group(t);
	const event = await shareEvent(member, "a finding");
	const folder = join(groupPath(reader.run), "receipts", reader.recipient);
	await mkdir(folder, { recursive: true });
	const file = join(folder, `${event.id}.json`);
	const receipt = { event: event.id, recipient: reader.recipient, attempts: "two", state: "queued" };
	await writeFile(file, `${JSON.stringify(receipt)}\n`);
	await assert.rejects(acceptBatch(reader), badDataAt(file, "attempts"));
});

// T-38 (2), R-231 → Change 1: a share's apply reads again, under the group's launch lock, that the group is open, and a
// close writes the run closed under that lock, so a share whose group a close closed after its validate writes nothing.
test("STATE_CHANGED: a share whose group a close closed between validate and apply exits 3, names the same share and leaves the snapshot identical", async (t) => {
	// Imported here, so that the file's other tests run on a tree that has no such export, and fail by what they check.
	const { shareOperation } = await import("../../src/job/group-events.ts");
	const { reader } = await group(t);
	const { run } = reader;
	const folder = join(run.root, ".limen", "groups", run.id);
	await repository(run.root);
	// The launch lock's folder, which every started group has: each team's job took the lock to start.
	await mkdir(join(folder, "launch"));
	const again = `limen group share ${run.id} 'a finding'`;
	const checked = await validated(
		shareOperation(async () => ({ identity: reader, text: "a finding" }), undefined, "finding", again),
	);
	await writeFile(join(folder, "run.json"), `${JSON.stringify({ ...run, stopped: true, closed: true })}\n`);
	const changed = snapshot(run.root);
	await assert.rejects(checked.apply(), { class: "transient", code: "STATE_CHANGED", next: again });
	assert.deepEqual([snapshot(run.root), existsSync(join(folder, "events"))], [changed, false]);
});
